// 전투 진행 규칙: 턴 시작·끝, 카드 쓰기, 대상, 승패. 화면을 모르고, 일어난 일은 Events로 남긴다.
// 수치는 data/game_rules.js, 카드는 data/game_cards.js. (GAME_DESIGN.md 2-5 처리 순서)
const Combat = {
  // ---- 덱 ----
  // 대원 목록 → 카드 재료 목록. 대원: { key, essences: [{ key }] }
  // 기본 공격·방어 4장씩에서 정수 1개당 2장씩 빠지고, 정수마다 data/game_essences.js의 카드가 들어간다
  buildDeck: function (party) {
    const deck = [];
    party.forEach(function (a) {
      const ess = a.essences || [], b = Combat.basicCount(ess.length);
      for (let i = 0; i < b.attack; i++) deck.push({ id: "basicAttack", owner: a.key });
      for (let i = 0; i < b.defense; i++) deck.push({ id: "basicDefense", owner: a.key });
      ess.forEach(function (e) {
        EssUp.inDeck(e, party.length).forEach(function (c) { for (let i = 0; i < c.n; i++) deck.push({ id: c.id, owner: a.key }); }); // 강화 반영 (essup.js)
      });
      (a.gear || []).forEach(function (g) { // 장비 카드: 기본 카드를 줄이지 않는다
        const d = GAME_EQUIPMENT[typeof g === "string" ? g : g.key];
        (d && d.cards || []).forEach(function (c) { for (let i = 0; i < c.n; i++) deck.push({ id: c.id, owner: a.key }); });
      });
    });
    return deck;
  },
  // 장착 미리보기와 실제 전투가 동일한 출전 명단 기준을 쓴다.
  redrawLimit: function (allies) {
    const n = allies.reduce((sum, u) => sum + (u.hp <= 0 ? 0 : (u.essences || []).length), 0);
    return GAME_RULES.redrawAt.filter(min => n >= min).length;
  },
  // 정수 n개일 때 기본 카드 장수
  basicCount: function (n) {
    const R = GAME_RULES;
    return { attack: Math.max(0, R.baseAttack - R.basePerEssence * n), defense: Math.max(0, R.baseDefense - R.basePerEssence * n) };
  },
  // 대원 목록과 적 목록으로 전투를 만들고 첫 턴을 시작한다 (opt.deck을 주면 그 덱으로)
  begin: function (opt) {
    // 적 재료: data/game_enemies.js의 스탯에 opt 값을 덮어쓴다 (적어 두지 않은 스탯은 0)
    const enemies = (opt.enemies || []).map(function (e) {
      return GAME_ENEMIES[e.key] ? Object.assign({ atk: 0, def: 0, mag: 0 }, GAME_ENEMIES[e.key], e) : e;
    });
    const st = BattleState.create({ seed: opt.seed, allies: opt.allies, enemies: enemies, deck: opt.deck || Combat.buildDeck(opt.allies) });
    st.scale = opt.scale || { hp: 1, atk: 1 }; // 이 전투의 막 보정 (전투 중에 바뀌어 나오는 적용, 예: 관 → 구울)
    st.food = opt.food || 0; st.gold = 0; // 식량(요리사 카드), 이 전투에서 더 얻은(쓴) 골드(도둑·환전상) — 전투 뒤 런에 돌려준다
    st.grow = opt.grow || { hand: 0, ap: 0 }; // 레벨을 올려 늘어난 손패·행동력 (level.js)
    // 전투 도중 대원이 쓰러져도 이번 전투의 한도는 유지한다.
    st.redrawMax = Combat.redrawLimit(opt.allies || []);
    st.purse = opt.gold || 0; // 전투 전 런 골드 (금화 뿌리기를 쓸 수 있나 볼 때만)
    st.owed = opt.owed || null; // 이벤트에서 진 빚 (이름을 맡기는 책상): { k, turn }
    st.enemies.forEach(Mon.prepare);
    King.prepare(st, opt);
    Wearer.prepare(st);
    Mon.refresh(st); // 결속·강령
    BattleState.start(st);
    Relic.begin(st, opt.relics); // 유물 (낡은 성의)
    GearFx.begin(st); // 날 세우기, 고립
    Boss.intro(st); // 보스 등장 문구
    Mark.beforeDraw(st); // 맑은 정신·흐린 눈 (각인): 첫 턴 손패
    Terrain.begin(st, opt.terrain); // 지형 환경 효과
    Combat.startTurn(st);
    Mark.begin(st); // 동행·역병 (각인)
    Epithet.begin(st); // 수식어
    Trait.battleStart(st); // 앞선 발 (훔친 지도의 정수)
    const extra = st.allies.reduce(function (n, u) { return n + (Trait.get(u).startDraw || 0); }, 0); // 빠른 발 (전령)
    if (extra) BattleState.draw(st, extra, true);
    if (extra && st.pending && st.pending.kind === "peek") { st.pending = null; st.phase = "player"; Trait.peekAsk(st); } // 눈금: 빠른 발로 더 뽑았으면 새 맨 위 카드를 본다
    return st;
  },

  // ---- 턴 ----
  // 아군 턴 시작: ① 아군 방어막 사라짐 → ② 지속 피해·회복 → ③ 행동력 +40과 비축(최대 100) → ⑤ 손패 5장 → ⑥ 적이 다음 행동을 고르고 공개 ④ 좌절이면 행동력 절반
  startTurn: function (st) {
    st.turn++;
    GuestBond.start(st);
    if (st.wearer) Wearer.start(st);
    GearFx5.start(st);
    Relic5.pay(st);
    st.phase = "player";
    st.turnPlays = 0;
    st.pulled = false; // 끌어내기 (턴당 1번)
    st.keepAsked = false; // 턴 종료 보존 창
    st.keepUsed = 0; // 책갈피와 함께 고른 기록 장수
    st.exileAsked = false; // 판결 (판결의 정수)
    st.redrawLeft = st.redrawMax;
    st.turnUids = []; // 이번 턴에 쓴 카드 (모래 뒤집기)
    Events.emit(st, "turn", { turn: st.turn, side: "ally" });
    if (st.owed && st.turn >= st.owed.turn) { // 책상의 빚: 방어막으로 막을 수 없고 체력 1은 남는다
      const k = st.owed.k;
      st.owed = null;
      Events.emit(st, "owed_pay", {});
      BattleState.living(st, "ally").forEach(function (u) { const n = Math.min(u.hp - 1, Math.floor(u.maxHp * k)); if (n > 0) { u.hp -= n; Events.emit(st, "sacrifice", { unit: u.uid, amount: n, left: u.hp }); } });
    }
    Pact.due(st); // 갚을 날 (서리 계약자): 방어막이 사라지기 전
    Trait4.noteShield(st); // 벗어 던진 방패 (문장의 정수)
    BattleState.living(st, "ally").forEach(function (u) {
      const left = Trait.shieldLeft(u, Relic.keepShield(st)); // 녹슨 방패 (무덤지기의 정수): 70%가 남는다, 빗장 걸린 문짝 30%
      if (u.shield > left) { Events.emit(st, "shield", { unit: u.uid, amount: left - u.shield, value: left }); u.shield = left; }
    });
    Status.clearTurnStart(st); // 연막
    Mon.allyTurnStart(st); // 질풍
    Status.tick(st, "ally"); // ② 화상 → 중독 → 재생
    Terrain.turnStart(st); // 시취 (지형)
    Limit.turnStart(st); // 잿바람 (턴 제한)
    if (Combat.result(st)) return;
    Relic.turnStart(st); // 약초 주머니
    Trait3.turnStart(st); // 갚을 날 (계약의 정수), 흐트러짐 없이: 방어막이 사라진 뒤라 갚으며 얻은 방어막은 남는다
    const before = st.ap;
    let gain = Status.apGain(st) + (st.reserve || 0) + Trait.lowApBonus(st) + Trait.starBonus(st) + Trait.apPlus(st) + GearFx.turnStart(st) + Terrain.apGain(st) + Relic.apTurn(st); // ③ 탈진이면 40의 절반. 비축·고행·별의 주기는 여기서 함께 들어온다
    if (st.pactAp) gain = Math.max(0, gain + st.pactAp); // 빌린 불의 대가 (서리 계약자)
    if (st.courtTax) { gain = Math.max(0, gain - st.courtTax); delete st.courtTax; }
    st.ap = Math.min(st.apMax, st.ap + gain);
    if (Status.partyHas(st, "despair")) st.ap = Math.floor(st.ap / 2); // ④ 좌절: 보유 행동력 절반
    Events.emit(st, "ap", { from: before, to: st.ap, gain: gain, reserve: st.reserve || 0 });
    st.reserve = 0;
    BattleState.draw(st, Math.max(0, GAME_RULES.handSize + st.grow.hand + Trait.handSize(st) + Relic.handTurn(st) + (st.handBonus || 0) + (st.handGear || 0) - (st.handDebt || 0) - Status.handCut(st) - (Relic.fullDraw(st) ? 0 : st.hand.length)), true); // 순례길의 빚: 손패 -n, 다음 수·끊어진 고리: +n
    st.handDebt = 0; st.handBonus = 0; st.handGear = 0;
    Frost.freezeHand(st); // 서리 (3막): 뽑은 뒤 언다
    Status.clearOblivion(st); // 망각: 뽑은 뒤 모두 사라진다
    GearFx.afterDraw(st); // 빈손 (도박꾼의 바지)
    Combat.chooseIntents(st);
    Boss.allyTurnStart(st); // 서약 공개 (행동 공개와 함께)
    Vow.allyTurnStart(st); // 서약의 정수
    Trait5.start(st);
    Relic5.start(st);
    Court.mark(st);
    Trait.allyTurnStart(st); // 묘혈 파기 (묘혈의 정수)
  },
  // 아군 턴 끝: 손패를 모두 버림 더미로 → 적 차례 → (승패가 안 났으면) 다음 아군 턴
  endTurn: function (st) {
    if (st.phase !== "player") return;
    if (Piles.askKeep(st)) return; // 기록과 봉인된 기록함을 한 번에 고른다
    if (Trait.exileAsk(st)) return; // 판결: 제외할 카드를 고른 뒤 (안 골라도 된다) 다시 끝낸다
    if (Trait5.ask(st)) return;
    Trait.debtCheck(st); // 빌린 시간: 빚이 남았으면 탈진 1턴 (다음 턴 행동력 절반, 빚은 음수 행동력으로 빠진다)
    Trait.handPlus(st); // 다음 수: 남은 행동력으로 다음 턴 손패
    GearFx.turnEnd(st); // 남은 기도·고요
    GearFx5.end(st);
    Relic5.end(st);
    Relic4.turnEnd(st); // 맨발의 흙
    Boss.handEnd(st); // 죄목 처벌 (손패를 버리기 전)
    if (Combat.result(st)) return;
    Frost.countLeft(st); // 온기 도둑 (3막): 남긴 언 카드
    Court.handEnd(st);
    Piles.endTurnHand(st);
    Status.minionTurn(st, "ally"); // 뼈 하수인 공격
    Vow.allyTurnEnd(st); // 서약의 정수: 지킨 보상
    Trait.quietCheck(st); // 묵언: 카드를 적게 쓴 턴이면 비축
    if (Combat.result(st)) return;
    Status.turnEnd(st, "ally");
    Trait.turnEnd(st);
    Host.allyTurnEnd(st); // 향 연기, 속삭임 (4막)
    if (Combat.result(st)) return;
    Boss.allyTurnEnd(st); // 종 멈추기 등
    Court.allyEnd(st);
    st.phase = "enemy";
    Combat.enemyTurn(st);
    if (Combat.result(st)) return;
    Terrain.turnEnd(st); // 고드름 (지형)
    if (Combat.result(st)) return;
    Combat.startTurn(st);
  },
  // 적 턴: ① 적 방어막 사라짐 → ② 지속 피해·회복 → ③ 1번 칸 적부터 예고한 행동 (기절이면 건너뜀) → 적 턴 끝: 지속 턴 감소
  enemyTurn: function (st) {
    Events.emit(st, "turn", { turn: st.turn, side: "enemy" });
    if (st.wearer) Wearer.boss(st).hungry = false;
    GearFx.enemyTurnStart(st);
    BattleState.living(st, "enemy").forEach(function (u) {
      const left = Mon.shieldLeft(u); // 녹슨 방패: 절반이 남는다
      if (u.shield > left) { Events.emit(st, "shield", { unit: u.uid, amount: left - u.shield, value: left }); u.shield = left; }
    });
    Mon.enemyTurnStart(st); // 빈 관: 남은 턴 -1, 0이면 열린다
    Frost.enemyTurnStart(st); // 온기 도둑 (3막)
    Court.enemyStart(st);
    Status.tick(st, "enemy");
    Boss.flush(st);
    if (Combat.result(st)) return;
    BattleState.living(st, "enemy").forEach(function (u) {
      if (u.hp <= 0 || st.over) return;
      if (st.wearer && u.uid === st.wearer.uid) return Wearer.act(st,u);
      if (!Status.canAct(u)) { Events.emit(st, "stunned", { unit: u.uid }); u.intent = null; u.intent2 = null; return; }
      if (Mon.avoidFront(st, u)) return; // 해골 궁수: 1열이면 뒤로 숨는다
      if (u.king) u.kingActed = st.turn;
      Combat.enemyAct(st, u);
      Boss.flush(st); // 적 턴 중의 페이즈 전환은 행동이 끝난 뒤
    });
    if (st.over) return;
    CourtElite.end(st);
    Status.minionTurn(st, "enemy");
    if (Combat.result(st)) return;
    Boss.enemyTurnEnd(st); // 타종 +1 등
    Frost.enemyTurnEnd(st); // 눈발 (3막)
    Host.enemyTurnEnd(st); // 깃듦 -1, 다 되면 악마로 변한다 (4막)
    GearFx.enemyTurnEnd(st); // 망루
    Status.turnEnd(st, "enemy");
  },

  // ---- 적 행동 (content/enemies.md "적 공통 규칙") ----
  // 지금 고를 수 있는 행동표 (보스는 지금 페이즈의 표)
  acts: function (u) {
    const d = GAME_ENEMIES[u.key];
    if (!d) return [];
    if (u.king) return King.acts(u);
    if (d.soloActs || u.ashCards) return CourtElite.acts(u, d);
    if (u.waxModel) return [GAME_ENEMIES[u.waxModel].acts[0]];
    if (d.posActs) return d.posActs[Math.min(u.pos, Math.max.apply(null, Object.keys(d.posActs).map(Number)))] || []; // 지휘대 (성가대장): 서 있는 칸의 행동표 (마지막 표는 그 뒤 칸 모두)
    if (u.demon && d.demonActs) return d.demonActs; // 악마가 된 적 (4막)
    return d.phases ? d.phases[u.phase || 0].acts : (d.acts || []);
  },
  // id로 행동 찾기 (보스는 모든 페이즈와 기믹 행동에서. 이미 공개한 행동은 페이즈가 바뀌어도 그대로 한다)
  act: function (u, id) {
    const d = GAME_ENEMIES[u.key];
    if (!d) return null;
    if (u.king) return King.acts(u).find(a => a.id === id) || null;
    if (u.waxModel) return Combat.acts(u).find(a => a.id === id) || null;
    let all = d.phases ? d.phases.reduce(function (l, p) { return l.concat(p.acts || []); }, []): (d.acts || []).concat(d.demonActs || []);
    if (d.soloActs) all = all.concat(d.soloActs);
    all = all.concat(d.extraActs || []);
    if (d.posActs) Object.keys(d.posActs).forEach(function (k) { all = all.concat(d.posActs[k]); });
    const a = all.find(function (a) { return a.id === id; }) || null;
    return u.ashCards ? CourtElite.read(u, a) : a;
  },
  // 예고 아이콘 종류: 적어 둔 kind, 없으면 효과로 (피해 = 공격, 방어막 = 방어)
  actKind: function (a) {
    if (a.kind) return a.kind;
    if (a.fx.some(function (f) { return f.op === "dmg"; })) return "attack";
    if (a.fx.some(function (f) { return f.op === "shield"; })) return "defense";
    return "buff";
  },
  // 아군 턴 시작 ⑥: 살아 있는 적마다 다음 행동을 고른다. 확정 연계가 있으면 그것, 없으면 확률표
  // 같은 행동은 actRepeatMax번까지만 연속 (다음은 그 행동을 빼고 다시 뽑는다, 연계는 예외)
  chooseIntents: function (st) {
    BattleState.living(st, "enemy").forEach(function (u) {
      if (u.king) { King.intent(st, u); return; }
      u.intent2 = null;
      if (!Combat.acts(u).length) { u.intent = null; return; }
      u.intent = Combat.pickIntent(st, u, null);
      if (Boss.actionCount(u) > 1 && u.intent) u.intent2 = Combat.pickIntent(st, u, u.intent.act); // 다중 행동: 서로 다른 행동 하나 더
      if (u.intent && !u.intent2) u.intent2 = Host.sewnIntent(st, u); // 꿰맨 기술 (4막 재봉사)
    });
  },
  // 행동 하나를 고르고 공개한다. skip = 이번 턴에 이미 고른 행동 (다중 행동의 두 번째)
  // again = 운명 비틀기 (skip = 지금 행동을 빼고 다시 뽑는다)
  pickIntent: function (st, u, skip, again) {
    const list = Combat.acts(u);
    let a = CourtElite.step(u) || Frost.sleepAct(u) || (!skip && u.nextAct ? Combat.act(u, u.nextAct) : null); // 언 자세 (근위대장)
    const chain = !!a; // 확정 연계 (운명 비틀기로 바꿀 수 없다)
    if (!a) {
      const hist = u.hist || [], max = GAME_RULES.actRepeatMax;
      const tired = hist.length >= max && hist.slice(-max).every(function (id) { return id === hist[hist.length - 1]; }) ? hist[hist.length - 1] : null;
      const part = skip && (Combat.act(u, skip) || {}).part; // 거신: 두 번째 행동은 다른 부위
      const other = function (x) { return x.id !== skip && (!part || x.part !== part) && (!skip || (Mon.resolve(st, u, x) || x).id !== skip); }; // 대체 행동까지 첫 행동과 다르게
      let pool = list.filter(function (x) { return x.w > 0 && x.id !== tired && other(x); });
      if (!pool.length) pool = list.filter(function (x) { return x.w > 0 && other(x); });
      if (!pool.length && skip) return null;
      const first = skip ? null : list.find(function (x) { return x.prefer && x.id !== tired && Mon.ok(st, u, x.prefer); }); // 깨뜨리기 (3막): 조건이 맞으면 이 확률로 먼저 고른다
      if (first && Rng.next(st.rng) < first.prefer.p) a = first;
      else a = pool.length ? Rng.weighted(st.rng, pool.map(function (x) { return [x, x.w]; })) : list[0];
    }
    if (u.ashCards) a = CourtElite.read(u, a);
    a = Mon.resolve(st, u, a) || a; // 조건이 맞지 않으면 대체 행동
    if (!skip) u.nextAct = null;
    u.hist = (u.hist || []).concat(a.id).slice(-GAME_RULES.actRepeatMax);
    // 예고형만 대상을 지금 정해서 공개한다 (바뀌지 않음). 앞 행동(preAim)이 미리 정한 대상이 있으면 그 대상
    let target = null;
    if (a.target === "allyPower") target = Combat.challengerTarget(st);
    else if (a.preAim) target = a.preAim === "lowHp" ? Mon.lowest(Combat.aimable(st)) : Combat.aimAlly(st, u);
    else if (a.telegraph && a.target === "ally") {
      const keep = u.nextTarget ? BattleState.unitById(st, u.nextTarget) : null;
      target = keep && keep.hp > 0 ? keep : a.aim === "frozen" ? Rng.pick(st.rng, Frost.mostFrozen(Combat.aimable(st))) : Combat.aimAlly(st, u);
      if (a.hold === "freeze" && target) target.freezeHold = true; // 예고한 대상의 빙결은 이번 턴에 줄지 않는다
    }
    if (!skip) u.nextTarget = null;
    const it = { act: a.id, target: target ? target.uid : null, chain: chain };
    if (!Court.disguise(st, u, it)) Events.emit(st, "intent", { unit: u.uid, act: a.id, kind: Combat.actKind(a), target: it.target, second: !!skip && !again });
    return it;
  },
  // 운명 비틀기: 공개된 첫 행동을 다른 행동으로 다시 뽑는다. 예고형·확정 연계·확률 0(기믹) 행동은 바뀌지 않는다
  reroll: function (st, u) {
    const it = u.intent, a = it && Combat.act(u, it.act);
    const n = a && (!a.telegraph || u.mask) && !it.chain && a.w > 0 ? Combat.pickIntent(st, u, it.act, true) : null;
    if (!n) { Events.emit(st, "reroll", { unit: u.uid, fail: true }); return false; }
    u.intent = n;
    if (!u.mask) Events.emit(st, "reroll", { unit: u.uid, act: n.act });
    return true;
  },
  // 결투는 결투를 건 유닛과 그 상대 사이에서만 도발보다 우선한다.
  challenged: function (st, u) {
    return Combat.aimable(st).find(a => a.status.challenge > 0 && a.challengeBy === u.uid);
  },
  // 공격력·마력 중 높은 수치가 같으면 도발하지 않은 대원, 뒤 칸 순이다.
  challengerTarget: function (st) {
    const power = a => Math.max(a.atk, a.mag);
    return Combat.aimable(st).sort((a,b) => power(b)-power(a) ||
      Number(!!a.status.taunt)-Number(!!b.status.taunt) || b.pos-a.pos)[0];
  },
  // 아군 1명 고르기 (GAME_DESIGN.md 2-5): 결투 → 도발 → 예고로 정한 대상 → 몬스터 패시브 → 살아 있는 아군 모두 같은 확률 (칸과 상관없다, 2026-12-23)
  aimAlly: function (st, u, fixedUid) {
    const A = Combat.aimable(st);
    if (!A.length) return null;
    const duel = Status.duelFilter(u, A); // 결투: 건 유닛만
    if (duel.length === 1 && duel !== A) return duel[0];
    const marked = Combat.challenged(st, u);
    if (marked) return marked;
    const taunt = A.filter(function (a) { return a.status.taunt > 0; });
    if (taunt.length && !Mon.passive(u).ignoreTaunt) return taunt[0]; // 높은 곳 (3막): 도발에 끌리지 않는다
    const fixed = fixedUid ? A.find(function (a) { return a.uid === fixedUid; }) : null;
    if (fixed) return fixed;
    const aim = Mon.passive(u).aim;
    if (aim === "lowHp") return Mon.lowest(A); // 피 냄새
    let pool = A;
    if (aim === "lowShield") { const m = Math.min.apply(null, A.map(function (a) { return a.shield; })); pool = A.filter(function (a) { return a.shield === m; }); } // 빈틈 노리기
    if (aim === "buffed" && A.some(Mon.hasBuff)) pool = A.filter(Mon.hasBuff); // 몰수
    if (aim === "frozen") { const l = Frost.mostFrozen(A); if (l.length) pool = l; } // 언 냄새 (3막)
    return Rng.pick(st.rng, pool);
  },
  // 적의 단일 대상 공격이 노릴 수 있는 아군: 묻힘은 빠진다 (모두 묻힘이면 모두)
  aimable: function (st) {
    const A = BattleState.living(st, "ally"), free = A.filter(function (a) { return !Status.has(a, "buried") && !Status.has(a, "vessel"); });
    return free.length ? free : A;
  },
  // 공개된 범위 연계만 미리 본다. 일반 공격은 미리 굴리지 않는다.
  zones: function (st) {
    const ids = new Set();
    if (Terrain.dark(st)) return ids;
    BattleState.living(st, "enemy").forEach(function (u) {
      if (!Status.canAct(u) || Mon.willHide(st, u)) return;
      [u.intent, u.intent2].forEach(function (it) {
        const a = it && Combat.act(u, it.act);
        if (a && a.telegraph && ["allyFront2", "allyRear"].includes(a.target)) {
          Combat.enemyTargets(st, u, a).forEach(function (t) { ids.add(t.uid); });
        }
      });
    });
    return ids;
  },
  // 적이 행동의 대상을 정한다 (실행 순간)
  enemyTargets: function (st, u, a) {
    const A = a.target === "allyAll" ? BattleState.living(st, "ally") : Combat.aimable(st);
    if (a.id === "kingGrave") {
      const target = BattleState.unitById(st, u.king.aim);
      return [target && target.hp > 0 ? target : Combat.aimAlly(st, u)];
    }
    switch (a.target) {
      case "ally": { const t = Combat.aimAlly(st, u, u.intent && u.intent.target); return t ? [t] : []; }
      case "allyFront": return A.length ? [A[0]] : [];
      case "allyFront2": return A.slice(0, 2); // 돌격: 아군 1·2열 둘 다
      case "allyPower": {
        const t = A.find(x => x.uid === u.intent?.target) || Combat.challengerTarget(st);
        return t ? [t] : [];
      }
      case "allyRear": { const l = A.filter(function (x) { return x.pos >= 3; }); return l.length ? l : A.slice(-1); } // 얼음 기둥 (거신): 3·4열, 없으면 맨 뒤
      case "allyBack": return A.length ? [A[A.length - 1]] : [];
      case "allyAll": return A;
      case "self": return [u];
      case "enemyAll": return BattleState.living(st, "enemy");
      case "enemyLow": { const t = Mon.lowest(BattleState.living(st, "enemy")); return t ? [t] : []; }
      case "enemyThin": { // 껍질 입히기 (3막): 껍질이 가장 적은 다른 적 (소환체 제외, 같으면 앞 칸). 혼자면 자신
        const l = BattleState.living(st, "enemy").filter(function (x) { return x !== u && !x.summon; }).sort(function (a, b) { return (a.status.iceShell || 0) - (b.status.iceShell || 0) || a.pos - b.pos; });
        return [l[0] || u];
      }
      case "enemyHost": { const t = Host.farthest(st, u); return t ? [t] : []; } // 살 베어 바치기 (4막): 깃듦이 가장 많이 남은 다른 사람
      case "enemyCrown": return [Crown.wearer(st) || u]; // 어명 (왕의 대역)
      case "vessel": { const t = Rite.vessel(st, u) || Combat.aimAlly(st, u); return t ? [t] : []; } // 이마 짚기 (대관식의 사제): 그릇, 없으면 아군 1명
      case "allyWhisper": return [Host.mostWhispered(st)]; // 소리 없는 말 (4막)
      case "enemyDebuffed": { // 방부 처리: 디버프가 가장 많은 적 (같으면 앞 칸)
        const t = BattleState.living(st, "enemy").slice().sort(function (a, b) { return Status.debuffs(b).length - Status.debuffs(a).length || a.pos - b.pos; })[0];
        return t ? [t] : [];
      }
      case "mostBroken": { const t = Boss.mostBroken(st); return t ? [t] : []; } // 배신자의 벌: 위반이 가장 많은 대원
      case "graveSlot": { const t = BattleState.unitAt(st, "ally", Boss.get(u, "grave")); return t ? [t] : []; } // 매장: 칸을 친다 (묻힘도 맞는다)
      default: return [];
    }
  },
  // 적 한 명의 차례: 공개한 행동을 차례로 (다중 행동이면 둘)
  enemyAct: function (st, u) {
    if (u.kneelUntil) return;
    if (u.intent) Court.beforeAct(st, u);
    const phase = u.phase;
    const list = [u.intent, u.intent2].filter(Boolean);
    u.intent2 = null;
    list.forEach(function (it, i) {
      if (u.king && phase !== u.phase) return;
      if (u.hp <= 0 || st.over || (i > 0 && !Status.canAct(u))) return;
      const chain = u.nextAct, aim = u.nextTarget; // 첫 행동이 정한 다음 턴 행동 (화형 선고 → 화형)은 두 번째 행동이 지우지 않는다
      u.intent = it;
      Combat.enemyActOne(st, u);
      if (i > 0 && chain && !u.nextAct) { u.nextAct = chain; u.nextTarget = aim; }
      if (i > 0) Boss.flush(st);
    });
  },
  // 행동 하나: 예고한 행동을 그대로 한다. next가 있으면 다음 턴 행동을 고정한다
  enemyActOne: function (st, u, repeat) {
    const a = repeat ? Combat.act(u, repeat) : u.intent ? Court.herald(st, u, Mon.resolve(st, u, Combat.act(u, u.intent.act))) : null;
    if (!a) return;
    if (a.once || a.limit) { u.used = u.used || {}; u.used[a.id] = (u.used[a.id] || 0) + 1; }
    const tl = Combat.enemyTargets(st, u, a);
    Events.emit(st, "enemy_act", { unit: u.uid, act: a.id, name: a.name, kind: Combat.actKind(a), targets: tl.map(function (t) { return t.uid; }) });
    if (a.target === "graveSlot" && !tl.length) Events.emit(st, "miss", { unit: u.uid }); // 매장: 칸이 비어 헛친다
    Host.recount(st); // 모인 비밀 (4막)
    u.aoeAct = a.target === "allyAll"; // 울림 막기 (장비)
    Frost.actStart(u);
    const ctx = { owner: u, targets: tl, kills: 0, single: Combat.SINGLE_ACT.indexOf(a.target) >= 0 };
    Fx.run(st, ctx, a.fx);
    if (u.king) King.acted(st, u, a, tl);
    if (u.tally && a.fx.some(f => f.op === "dmg")) u.tally = 0;
    u.aoeAct = false;
    Frost.actEnd(st, u); // 벼린 얼음 (3막)
    u.nextAct = a.needShift && !ctx.shifted ? null : a.next || null;
    u.nextTarget = u.nextAct && !a.needShift && u.intent && u.intent.target ? u.intent.target : null; // 예고 대상은 다음 행동까지 그대로
    u.intent = null;
    Combat.result(st);
    if (!repeat && (u.authority || u.waxModel)) CourtElite.acted(st, u, a);
  },

  // ---- 카드 ----
  card: function (st, cardUid) { return st.hand.find(function (c) { return c.uid === cardUid; }) || null; },
  data: function (c) { return GAME_CARDS[c.id]; },
  // 카드의 실제 비용: 흔들기(costCut)처럼 이번 턴 그 대원의 그 카드 비용이 줄었으면 뺀다 (0 아래로는 안 간다)
  // 기회 포착(st.nextCut)은 원래 비용이 0이 아닌 카드에, 명령(c.free)은 그 카드만 0
  cost: function (st, c) {
    const o = BattleState.unitById(st, c.owner), cut = o && o.costCut ? o.costCut[EssUp.baseId(c.id)] || 0 : 0, base = Combat.data(c).cost;
    if (c.free || c.falseRate) return 0;
    const after = Combat.data(c).freeAfter;
    if (o && after && (after === "defense" ? o.lastDefenseTurn : o.lastSacrificeTurn) === st.turn) return 0;
    if (c.temp && Trait.get(BattleState.unitById(st, c.by || c.owner)).tempFree) return 0; // 조제 (연금술사): 이 대원이 만든 임시 카드
    // 맨 앞만 골라 할인을 반복하지 않도록, 선택 가능한 적 중 당길 수 있는 적이 없는 경우만 적용한다.
    const discount = Combat.data(c).noPullCut;
    const blocked = discount && !Combat.targets(st, c).some(function (id) {
      const t = BattleState.unitById(st, id);
      return !GearFx.rooted(o, t) && Pos.neighbor(st, t, -1);
    });
    const n = Math.max(0, base - cut - (blocked ? discount : 0) - (base > 0 ? Relic.costCut(st) + Relic4.costCut(st, Combat.data(c)) + (st.nextCut || 0) + (Combat.data(c).type === "attack" ? st.nextAtkCut || 0 : 0) : 0) - (o && o.ringCut || 0) - (c.candle && c.candle.turn === st.turn ? c.candle.n : 0) - Trait5.cut(st, o) - Trait4.cut(st, o, base) - (c.cut && c.cut.turn === st.turn ? c.cut.n : 0)); // 지도 그리기: 이번 턴 그 카드 비용 -n
    const m = Trait3.cost(st, o, Combat.data(c), n + Terrain.costPlus(st, Combat.data(c)) + Frost.cost(st, c) + GearFx3.costPlus(st, c)); // 언 냄새 (3막 정수), 비친 얼굴, 진흙 (지형), 언 카드 (서리)
    return o ? GearFx.cost(st, o, Combat.data(c), Math.max(0, m - Trait.podiumCut(st, o, Combat.data(c)))) : m; // 새벽·빈 방 (장비), 지휘대 (3·4열 첫 스킬)
  },
  // 대상 종류 (content/cards.md "대상 표기"). choose = 플레이어가 고른다
  // 1명을 노리는 카드는 모두 enemyAny다 (2026-12-23). enemy1·enemy12·enemyBack과 적의 allyFront·allyBack은 시험용으로만 남아 있다
  //   enemy1 맨 앞 적 / enemy12 적 1·2열 중 1명(고름) / enemyAny 적 1명 모든 칸(고름) / enemyN 서로 다른 적 n명(고름)
  //   enemy12All 1·2열 둘 다 / enemyAll 적 전원 / enemyBack 맨 뒤 적 / enemyRandom 무작위 적
  //   self 자신 / ally 아군 1명(고름, 자신 포함) / allyOther 다른 아군 1명(고름) / allyN 아군 n명(고름) / allyAll 아군 전원 / none 없음
  //   byPos 칸에 따라: 카드의 byPos { 칸: 대상 종류 }에서 쓰는 대원의 칸으로 고른다
  //   allyThenEnemy 아군 1명을 고른 뒤 적 1명(모든 칸)을 고른다 (저주 옮기기)
  //   enemySlot 적 1명의 칸(고름, 도발과 상관없이) / graveEnemy 이 대원의 묘혈 칸에 선 적
  //   allyAdj 옆 칸 아군 1명(고름, 자리를 바꿀 수 있는)
  CHOOSE: { enemy12: 1, enemyAny: 1, enemyN: 1, ally: 1, allyOther: 1, allyN: 1, allyThenEnemy: 1, enemySlot: 1, allyAdj: 1 },
  // 단일 대상 공격 (뼈 하수인이 대신 맞는다): 카드 대상 종류, 적 행동 대상 종류
  SINGLE: { enemy1: 1, enemy12: 1, enemyAny: 1, enemyBack: 1, enemyRandom: 1, graveEnemy: 1, ally: 1, allyOther: 1 },
  SINGLE_ACT: ["ally", "vessel", "allyFront", "allyBack", "graveSlot", "mostBroken"],
  // 이 카드의 지금 대상 종류와 고를 수 { type, n }
  spec: function (st, c) {
    const d = Combat.data(c);
    let type = d.target;
    if (type === "byPos") {
      const owner = BattleState.unitById(st, c.owner);
      type = (d.byPos && owner && d.byPos[owner.pos]) || "none";
      if (owner && owner.finale && d.finaleTarget) type = d.finaleTarget; // 마지막 악장: 세 칸 효과를 모두 (대상은 3·4열 효과의 것)
    }
    return { type: type, n: d.n || 1 };
  },
  // 도발: 고르는 범위 안에 도발한 적이 있으면 그 적만 (status.md)
  tauntFilter: function (list) {
    const t = list.filter(function (u) { return u.status.taunt > 0; });
    return t.length ? t : list;
  },
  // 고를 수 있는 대상 (유닛 uid 목록). 고르지 않는 카드는 빈 목록. picks = 지금까지 고른 대상 (차례대로 고르는 카드용)
  targets: function (st, c, picks) {
    const sp = Combat.spec(st, c), owner = BattleState.unitById(st, c.owner);
    const E = BattleState.living(st, "enemy"), A = BattleState.living(st, "ally");
    const ids = function (l) { return l.map(function (u) { return u.uid; }); };
    const foes = list => ids(Combat.tauntFilter(Status.duelFilter(owner, list)));
    switch (sp.type) {
      case "enemy12": return foes(E.filter(u => u.pos <= 2)); // 결투: 건 유닛만
      case "enemyAny": case "enemyN": return foes(E);
      case "enemySlot": return ids(E);
      case "ally": case "allyN": return ids(A);
      case "allyOther": return ids(A.filter(function (u) { return u !== owner; }));
      case "allyAdj": return owner && Pos.movable(owner) ? ids(A.filter(function (u) { return Math.abs(u.pos - owner.pos) === 1 && Pos.movable(u); })) : [];
      case "allyThenEnemy": return (picks || []).length ? foes(E) : ids(A);
      default: return [];
    }
  },
  // 고르지 않는 카드가 맞힐 대상 (무작위는 쓸 때 정해지므로 빈 목록)
  autoTargets: function (st, c) {
    const sp = Combat.spec(st, c), owner = BattleState.unitById(st, c.owner);
    const E = BattleState.living(st, "enemy"), A = BattleState.living(st, "ally");
    switch (sp.type) {
      case "enemy1": return E.length ? [Combat.tauntFilter(E.filter(function (u) { return u.pos === E[0].pos; }))[0]] : [];
      case "enemy12All": return E.filter(function (u) { return u.pos <= 2; });
      case "enemyAll": return E;
      case "enemyBack": return E.length ? [E[E.length - 1]] : [];
      case "allyAll": return A;
      case "self": return owner && owner.hp > 0 ? [owner] : [];
      case "graveEnemy": { const t = owner && owner.graveMark ? BattleState.unitAt(st, "enemy", owner.graveMark) : null; return t ? [t] : []; }
      default: return [];
    }
  },
  // 대상을 직접 고르는 카드인가
  needsTarget: function (st, c) { return !!Combat.CHOOSE[Combat.spec(st, c).type]; },
  // 골라야 하는 수: n명 카드는 대상이 모자라면 있는 만큼
  pickCount: function (st, c) {
    if (!Combat.needsTarget(st, c)) return 0;
    if (Combat.spec(st, c).type === "allyThenEnemy") return 2;
    return Math.min(Combat.spec(st, c).n, Combat.targets(st, c).length);
  },
  // 못 쓰는 이유 (쓸 수 있으면 null)
  cannotPlay: function (st, c) {
    if (st.phase !== "player") return "아군 차례가 아니다";
    const owner = BattleState.unitById(st, c.owner);
    if (!owner || owner.hp <= 0) return "쓰러진 대원의 카드";
    if (st.wearer?.host === owner.uid) return TEXT.wearer.lock;
    if (!Status.canAct(owner)) return TEXT.battle.stunnedCard;
    if (Status.has(owner, "buried")) return TEXT.battle.buriedCard;
    if (Status.has(owner, "vessel")) return TEXT.host.vesselCard;
    if (owner.locked) return TEXT.battle.lockedCard; // 숨 고르기
    if (owner.noDefense && Combat.data(c).type === "defense") return TEXT.battle.noDefense; // 응축
    const cost = Combat.cost(st, c), debt = Trait.debt(st) + GearFx3.credit(owner); // 외상 (장화), 빌린 시간: 행동력 0 아래로 debt까지
    if (cost > st.ap + debt) return TEXT.battle.apShort(cost - st.ap - debt);
    const fxBlock = Fx.blocker(owner, Combat.data(c).fx, st);
    if (fxBlock) return fxBlock;
    const t = Combat.spec(st, c).type;
    if (Combat.needsTarget(st, c) ? !Combat.targets(st, c).length
      : (t !== "none" && t !== "enemyRandom" && !Combat.autoTargets(st, c).length)) return "대상이 없다";
    if ((t === "enemyRandom" || t === "allyThenEnemy") && !BattleState.living(st, "enemy").length) return "대상이 없다";
    return null;
  },
  // 실제로 맞힐 대상 목록. picks = 고른 uid 목록 (고르는 카드). 잘못 골랐으면 null
  resolveTargets: function (st, c, picks) {
    if (Combat.spec(st, c).type === "allyThenEnemy") { // 고른 순서대로 아군, 적
      picks = picks || [];
      if (picks.length !== 2 || Combat.targets(st, c, []).indexOf(picks[0]) < 0 || Combat.targets(st, c, [picks[0]]).indexOf(picks[1]) < 0) return null;
      return picks.map(function (id) { return BattleState.unitById(st, id); });
    }
    if (Combat.needsTarget(st, c)) {
      const cand = Combat.targets(st, c), need = Combat.pickCount(st, c);
      picks = (picks || []).filter(function (id, i, l) { return l.indexOf(id) === i; });
      if (picks.length !== need || picks.some(function (id) { return cand.indexOf(id) < 0; })) return null;
      return picks.map(function (id) { return BattleState.unitById(st, id); });
    }
    if (Combat.spec(st, c).type === "enemyRandom") return [Rng.pick(st.rng, BattleState.living(st, "enemy"))];
    return Combat.autoTargets(st, c);
  },
  // 미리보기 (U17): 상태를 복사해 효과를 적용해 보고, 유닛마다 바뀐 양을 돌려준다. 원래 상태는 그대로
  // 돌려주는 값: { uid: { hp: 잃는 체력, blocked: 방어막이 막은 양, shield: 얻는 방어막, heal: 회복, lethal: 쓰러짐 } }
  // 고르는 카드는 picks에 준 유닛만 맞힌 것으로 본다 (고르는 중에도 한 명씩 미리 볼 수 있게)
  preview: function (st, cardUid, picks) {
    const copy = JSON.parse(JSON.stringify(st));
    copy.events = [];
    const c = Combat.card(copy, cardUid);
    if (!c || Combat.spec(copy, c).type === "enemyRandom") return {};
    const tl = Combat.needsTarget(copy, c)
      ? (picks || []).map(function (id) { return BattleState.unitById(copy, id); }).filter(function (u) { return u && u.hp > 0; })
      : Combat.autoTargets(copy, c);
    const owner = BattleState.unitById(copy, c.owner), out = {};
    const full = Combat.needsTarget(copy, c) && Combat.pickCount(copy, c) >= 2 && tl.some(function (u) { return u.side !== owner.side; }) && Combat.spec(copy, c).type !== "allyThenEnemy";
    const cost = Combat.cost(copy, c);
    GearFx3.payCost(copy, owner, cost);
    Combat.lay(copy, c, owner, tl, cost);
    if (full) c.multi = true; // 여럿을 고르는 카드: 한 명씩 미리 볼 때도 다 고른 것으로 본다 (균형)
    Fx.run(copy, { owner: owner, targets: tl, kills: 0, noWait: true, preview: true, card: c, single: !!Combat.SINGLE[Combat.spec(copy, c).type] }, Trait3.echo(copy, c, owner));
    Trait4.settle(copy, owner); // 피 냄새
    copy.events.forEach(function (e) {
      if (!e.unit) return;
      const o = out[e.unit] || (out[e.unit] = { hp: 0, blocked: 0, shield: 0, heal: 0, lethal: false });
      if (e.type === "damage") { o.hp += e.hp; o.blocked += e.blocked; }
      else if (e.type === "sacrifice") o.hp += e.amount;
      else if (e.type === "shield" && e.amount > 0) o.shield += e.amount;
      else if (e.type === "heal") o.heal += e.amount;
      else if (e.type === "death") o.lethal = true;
    });
    const move = Combat.data(c).fx.find(Pos.isMove);
    if (move && (move.op !== "swap" || tl.length === 2)) {
      const movers = move.to === "self" ? [owner] : tl;
      movers.forEach(function (u) {
        const before = BattleState.unitById(st, u.uid);
        if (u.hp <= 0 || (move.tpos && !move.tpos.includes(before.pos))) return;
        const p = out[u.uid] || (out[u.uid] = {});
        if (move.op === "pushPull") p.chooseDirection = true;
        else p.move = Pos.forecast(st, copy, before, u);
      });
    }
    return out;
  },
  // 카드를 내는 순간, 효과가 나오기 전에 바뀌는 것 (장비·특성·유물·상태). 카드 쓰기와 미리보기가 함께 쓴다: 숫자가 어긋나지 않게
  lay: function (st, c, owner, tl, cost) {
    const d = Combat.data(c);
    if (d.type === "defense") owner.lastDefenseTurn = st.turn;
    // 방전은 고른 적의 공격 전 감전만 센다. 메아리로 효과가 반복돼도 환급은 한 번이다.
    if (d.refund && tl[0]) {
      const n = Math.min(d.refund.max, (tl[0].status[d.refund.key] || 0) * d.refund.per);
      if (n) Fx.addAp(st, n);
    }
    GearFx.onPlay(st, owner, d, c); // 새벽·타종·세 가지 맹세
    if (d.cost > 0 && st.nextCut) st.nextCut = 0; // 기회 포착은 이 카드로 끝
    if (d.cost > 0 && d.type === "attack") st.nextAtkCut = 0; // 흰 발자국
    Trait.checkEmber(st); // 마지막 불씨
    Frost.onPlay(st, d, c); // 화상을 거는 카드: 언 손패가 녹는다
    st.hand.splice(st.hand.indexOf(c), 1);
    delete c.retain; // 이번 손패에서만 지정한 보존은 카드 사용으로 끝난다
    st.played = st.played || {}; st.played[EssUp.baseId(c.id)] = (st.played[EssUp.baseId(c.id)] || 0) + 1; // 카드별 쓴 횟수 (원정 기록)
    st.turnPlays = (st.turnPlays || 0) + 1; // 이번 아군 턴에 쓴 카드 수 (묵언)
    st.turnUids = (st.turnUids || []).concat(c.uid);
    GearFx3.lay(st, c, owner, d); // 3막 고유 장비
    GearFx5.lay(st, c, owner, d, tl);
    Relic5.lay(st, c, d);
    GearFx4.lay(st, c, owner, d, tl); // 4막 고유 장비
    Trait.takeBoost(owner, c); // 날 갈기·갑옷 손질: 이 카드가 받는다
    st.playing = c; // 효과가 끝날 때까지(고르기 포함) 어느 더미에도 없다
    if (st.kingId) King.play(st, owner, d);
    c.multi = d.target === "enemyAny" && d.fx[0]?.to === "foes" ?
      BattleState.living(st, "enemy").length >= 2 : tl.filter(function (u) { return u.side !== owner.side; }).length >= 2; // 균형 (일월의 정수): 적 2명 이상
    if (owner.finale && d.finaleTarget) { owner.finale = false; owner.finaleOn = true; } // 마지막 악장: 이 지휘봉이 세 칸 효과를 모두
    Status.onCardPlayed(st, owner); // 골절
    Trait5.paid(st, owner, cost);
    Trait4.lay(st, owner, d, cost); // 무거운 왕좌, 바친 살 (4막 정수)
    Host.onPlay(st, owner); // 속삭임 -1 (4막)
    Relic.onPlay(st, cost); // 비뚤어진 저울
    Vow.onPlay(st, c, owner, cost); // 서약 위반 확인 (벌은 카드 효과가 끝난 뒤)
    Trait.onPlay(st, c, owner); // 타종 +1 (조종의 정수)
  },
  // 카드 쓰기. 성공하면 true
  // picks: 고른 대상 uid (하나면 숫자, 여럿이면 배열). 고르지 않는 카드는 비워 둔다
  play: function (st, cardUid, picks) {
    const c = Combat.card(st, cardUid);
    if (!c || Combat.cannotPlay(st, c)) return false;
    const d = Combat.data(c), owner = BattleState.unitById(st, c.owner);
    if (picks !== undefined && !Array.isArray(picks)) picks = [picks];
    const tl = Combat.resolveTargets(st, c, picks);
    if (!tl) return false;
    const cost = Combat.cost(st, c);
    GearFx3.payCost(st, owner, cost); // 외상 (장화)
    delete c.sootTurn;
    if (st.wearer) Wearer.played(st,owner);
    Combat.lay(st, c, owner, tl, cost);
    if (tl.some(t => t.authority) && Combat.needsTarget(st, c)) Court.touch(st, tl);
    Events.emit(st, "play", { card: c.uid, id: c.id, owner: owner.uid, targets: tl.map(function (u) { return u.uid; }), cost: cost, ap: st.ap,
      exile: !!(c.temp || d.once) });
    Frost.actStart(owner); // 벼린 얼음 (세공의 정수)
    Lake.begin(st, c); // 비치는 카드 (3막 보스)
    if (Fx.run(st, { owner: owner, targets: tl, kills: 0, card: c, single: !!Combat.SINGLE[Combat.spec(st, c).type] }, Trait3.echo(st, c, owner))) Piles.finishPlay(st);
    return true;
  },

  // ---- 피해·방어막 바탕 (효과는 js/engine/effects.js) ----
  // 피해: 방어막이 먼저 막고 남은 만큼 체력. pierce = 방어막 무시(상태 이상 피해). 돌려주는 값: 실제로 줄어든 체력
  // shieldMul = 방어막을 그 배로 깎는다 (얼음 송곳): 방어막이 막는 피해는 절반
  damage: function (st, src, t, n, kind, pierce, shieldMul, shared) {
    if (t.hp <= 0) return 0;
    if (st.wearer && src && st.wearer.uid === src.uid) n = Math.min(n, Math.floor(t.maxHp * WEARER.cap));
    if (!shared) n = Trait5.share(st, src, t, n, kind);
    n = Frost.hit(st, src, t, n); // 한기 가죽·얼음 껍질 (3막)
    n = Mon.capHit(t, n); // 흩어지는 뼈: 한 번에 받는 피해 상한
    const blocked = pierce ? 0 : Math.min(Math.ceil(t.shield / (shieldMul || 1)), n);
    t.shield = Math.max(0, t.shield - blocked * (shieldMul || 1));
    if (!pierce) n -= GuestBond.absorb(st, src, t, n - blocked);
    let hpLoss = Math.min(t.hp, n - blocked);
    const hold = hpLoss >= t.hp && hpLoss > 0 && (Mon.undying(t) ? Mon.passive(t).undying.k : GearFx.undying(t)); // 불굴(몬스터·장비): 체력 1로 버틴다, 값 = 방어막 계수
    const lethal = !hold && hpLoss >= t.hp && hpLoss > 0;
    const heart = lethal && (!src || Trait.boneCap(t, hpLoss) >= t.hp) ? Relic5.save(st, t) : 0;
    const saint = lethal && !heart ? Trait.atoner(st, t) : null; // 대속: 성인이 대신 희생하고 체력 1로
    if (src) hpLoss = Trait.boneCap(t, hpLoss); // 흩어지는 뼈 (뼈 무더기의 정수): 상태 이상 피해(src 없음)는 제외
    if (hold || saint || (hpLoss >= t.hp && hpLoss > 0 && Mon.reliquaryHold(st, t))) hpLoss = t.hp - 1; // 성물함: 체력 1 아래로 내려가지 않는다
    if (heart) hpLoss = Math.min(hpLoss, t.hp - 1);
    t.hp -= hpLoss;
    if (st.wearer) {
      if (t.uid === st.wearer.uid) Wearer.phase(st,t);
      if (!t.hp) Wearer.clean(st);
    }
    if (st.kingId) KingSide.lost(st,src,t,hpLoss);
    if (saint) Trait.atone(st, saint, t);
    if (src && (n > 0 || saint)) Relic.onGuard(st, src, t, saint); // 방패꾼의 맹세 (유물)
    Events.emit(st, "damage", { src: src ? src.uid : null, unit: t.uid, amount: n, blocked: blocked, hp: hpLoss, kind: kind, left: t.hp, shield: t.shield });
    Relic5.recover(st, t, heart);
    GearFx5.loss(st, t, hpLoss);
    GearFx.onDamage(st, src, t, blocked, hpLoss); // 끊어진 고리·버틴 만큼
    if (t.hp <= 0) {
      if (t.side === "enemy" && Relic.fx(st).plateHit) st.lastEnemyDeath = st.turn;
      if (t.side === "ally") Relic5.seats(st);
      t.diedAt = st.eventSeq;
      Events.emit(st, "death", { unit: t.uid });
      if (t.side === "ally") Combat.exileOwner(st, t);
      Mon.onDeath(st, t); // 쓰러질 때 효과는 당겨지기 전에
      GearFx.onDeath(st, t); // 불씨·고립
      Pos.fill(st, t.side);
      Mon.refresh(st);
    }
    if (src && src.side !== t.side) Lake.note(st, t, "dmg", n);
    GearFx3.onDamage(st, t); // 첫 울음 (얼음 배내옷)
    Trait3.onDamage(st, src, t, hpLoss); // 산파·근위 (3막 정수)
    Trait5.feed(st, t, kind, hpLoss);
    Trait4.onDamage(st, src, t); // 이번 턴에 맞은 적 (4막 정수)
    GearFx4.onDamage(st, src, t, hpLoss); // 채워진 자리·놀란 어깨 (4막 고유 장비)
    if (hpLoss > 0) Relic4.onLoss(st, t); // 무릎 닳은 방석
    Host.afterDamage(st, t, hpLoss); // 내주지 않은 반쪽 (4막 엘리트)
    Frost.afterDamage(st, src, t, hpLoss); // 받아 내는 손·울지 않는 아이 (3막)
    if (t.hp > 0 && hpLoss > 0) Boss.onDamage(st, t, hpLoss); // 종 멈추기 피해, 페이즈 문턱
    if (hold) {
      Events.emit(st, "undying", { unit: t.uid });
      Combat.gainShield(st, t, Math.floor(t.def * hold));
    }
    return hpLoss;
  },
  // 쓰러진 대원의 카드는 덱·손패·버림 더미에서 모두 제외된다 (cards.md)
  exileOwner: function (st, u) {
    const gone = [];
    ["deck", "hand", "discard"].forEach(function (k) {
      st[k] = st[k].filter(function (c) {
        if (c.owner !== u.uid) return true;
        st.exile.push(c);
        gone.push(c);
        return false;
      });
    });
    if (gone.length) Events.emit(st, "exile_owner", { unit: u.uid, count: gone.length });
    gone.forEach(function (c) { GearFx5.exile(st, c); }); // 더미를 다 옮긴 뒤에 (깃펜의 피해가 더미를 또 바꿀 수 있다)
  },
  gainShield: function (st, t, n) {
    if (Mon.passive(t).noShield) return; // 터지는 배: 방어막을 얻지 않는다
    t.shield += n;
    Lake.note(st, t, "guard", n);
    Events.emit(st, "shield", { unit: t.uid, amount: n, value: t.shield });
  },

  // ---- 승패 ----
  // 'win' / 'lose' / null. 처음 정해질 때 이벤트를 남긴다
  result: function (st) {
    if (st.over) return st.over;
    Host.recount(st); // 모인 비밀 (4막)
    Trait4.recount(st);
    GearFx4.recount(st);
    if (st.allies.some(function (u) { return u.hp < u.maxHp * 0.5; })) st.halfDown = true; // 사슬의 투기장: 누가 체력 50% 아래로 내려갔나
    if (Boss.allDown(st)) { Boss.vanishRest(st); st.over = "win"; } // 보스가 쓰러지면 승리, 남은 적은 사라진다
    else if (!BattleState.living(st, "enemy").length) st.over = "win";
    else if (!BattleState.living(st, "ally").length) st.over = "lose";
    if (st.over) { st.phase = "over"; Events.emit(st, "battle_end", { result: st.over }); }
    return st.over || null;
  },
};
