// 보스 규칙 (구현 21번~, content/bosses.md "보스 공통 규칙", bosses-act1.md). 화면을 모른다. 데이터는 data/game_bosses.js.
// 보스 데이터 (GAME_ENEMIES에 함께 들어간다):
//   boss: true, size: 2(큰 보스: 연속 2칸), intro: 등장 문구, companions: [함께 나오는 적 키...] (보스 뒤 칸부터)
//   phases: [{ below: 체력 비율(이하가 되면 이 페이즈), line: 전환 문구, enter: [전환 효과], actions: 한 턴 행동 수(없으면 1), acts: [...], 기믹 수치 }]
//   extraActs: [확률표에 없는 행동 (기믹이 고정하는 행동)]   gimmick: 기믹 종류 ('bell' = 장송의 종, 'grave' = 왕의 묘혈꾼, 'vow' = 재의 신부, 'twin' = 해와 달의 성상, 'judge' = 이단 재판장, 'conductor' = 성가대장)
//   title: 보스방·게시판에 보일 이름 (둘이 한 보스인 해와 달의 성상), twin: 짝 보스 키, balance: 체력 비율 차이 문턱, verdict { per, max }: 판결 1당 주는 피해 %·최대 스택
// 유닛: u.phase(0부터), u.gimmick = { 기믹 값 }, u.turnDmg(이번 아군 턴에 깎인 체력), u.phaseDue(적 턴 중이라 미뤄 둔 페이즈 전환)
const Boss = {
  is: function (u) { return !!Mon.data(u).boss; },
  phaseData: function (u) { const d = Mon.data(u); return d.phases ? d.phases[u.phase || 0] : {}; },
  // 한 턴에 고르는 행동 수 (다중 행동)
  actionCount: function (u) { if (u.parts) return Colossus.actions(u); return Math.max(Boss.phaseData(u).actions || 1, Boss.get(u, "alone") ? 2 : 1); }, // 홀로 남은 성상: 2개
  // 기믹 값
  get: function (u, key) { return (u.gimmick && u.gimmick[key]) || 0; },
  set: function (st, u, key, v) {
    u.gimmick = u.gimmick || {};
    v = Math.max(0, v);
    if (u.gimmick[key] === v) return;
    u.gimmick[key] = v;
    Events.emit(st, "gimmick", { unit: u.uid, key: key, value: v });
  },

  // 전투 시작: 등장 문구
  intro: function (st) {
    st.enemies.forEach(function (u) { if (Boss.is(u) && Mon.data(u).intro !== null) Events.emit(st, "boss_intro", { unit: u.uid, line: Mon.data(u).intro || "" }); }); // intro: null = 배너 없음 (달의 성상)
  },
  // 피해를 받은 뒤 (Combat.damage): 이번 아군 턴 피해를 세고, 페이즈 문턱을 본다
  onDamage: function (st, u, hpLoss) {
    if (!Boss.is(u)) return;
    if (st.phase === "player" || st.phase === "choose") u.turnDmg = (u.turnDmg || 0) + hpLoss;
    if (!u.king && st.phase === "enemy") u.phaseDue = true; // 적 턴이면 지금 행동이 끝난 뒤
    else Boss.advance(st, u);
    const h = Boss.gimmicks[Mon.data(u).gimmick];
    if (h && h.onDamage && u.hp > 0) h.onDamage(st, u, hpLoss); // 의식 끊기·떨어져 나온 사람 (4막)
  },
  // 문턱을 넘었으면 다음 페이즈로 (여러 문턱이면 차례로 모두). 전환 효과를 바로 실행한다
  advance: function (st, u) {
    const ph = Mon.data(u).phases;
    u.phaseDue = false;
    if (!ph) return;
    while (u.hp > 0 && !st.over && (u.phase || 0) + 1 < ph.length && u.hp / u.maxHp <= ph[(u.phase || 0) + 1].below) {
      u.phase = (u.phase || 0) + 1;
      const p = ph[u.phase];
      Events.emit(st, "phase", { unit: u.uid, phase: u.phase + 1, line: p.line || "" });
      if (u.king) King.enter(st,u);
      if (p.enter) Fx.run(st, { owner: u, targets: [], kills: 0, noWait: true }, p.enter);
    }
  },
  // 적 턴 중에 미뤄 둔 페이즈 전환
  flush: function (st) { st.enemies.forEach(function (u) { if (u.phaseDue) Boss.advance(st, u); }); },

  // 보스가 모두 쓰러졌는가 (보스가 없는 전투면 false)
  allDown: function (st) {
    const b = st.enemies.filter(Boss.is);
    return b.length > 0 && b.every(function (u) { return u.hp <= 0; });
  },
  // 보스가 쓰러지면 남은 동반 적·소환체는 함께 사라진다
  vanishRest: function (st) {
    st.enemies.forEach(function (u) { const o = Boss.is(u) && Mon.data(u).outro; if (o) Events.emit(st, "boss_down", { unit: u.uid, line: o }); }); // 쓰러질 때 문구 (3막)
    st.enemies.forEach(function (u) {
      if (u.hp <= 0) return;
      u.hp = 0;
      u.vanished = true; // 쓰러뜨린 적 수에 넣지 않는다
      Events.emit(st, "death", { unit: u.uid, vanish: true });
    });
  },
  // 기절 내성: 보스가 기절에서 풀리면 (Status.turnEnd)
  onStunEnd: function (st, u) {
    if (!Boss.is(u)) return;
    u.status.stunGuard = GAME_RULES.bossStunGuard;
    Events.emit(st, "status", { unit: u.uid, key: "stunGuard", from: 0, value: u.status.stunGuard });
  },

  // ---- 기믹: 턴 시작·끝 훅 ----
  // 아군 턴 시작 (Combat.startTurn, 적 행동 공개 뒤)
  allyTurnStart: function (st) {
    BattleState.living(st, "enemy").forEach(function (u) {
      const h = Boss.gimmicks[Mon.data(u).gimmick];
      if (h && h.allyTurnStart) h.allyTurnStart(st, u);
    });
  },
  // 아군 턴 끝, 손패를 버리기 전 (죄목 처벌)
  handEnd: function (st) {
    BattleState.living(st, "enemy").forEach(function (u) {
      const h = Boss.gimmicks[Mon.data(u).gimmick];
      if (h && h.handEnd) h.handEnd(st, u);
    });
  },
  // 아군 턴 끝 (Combat.endTurn, 적 차례 전)
  allyTurnEnd: function (st) {
    BattleState.living(st, "enemy").forEach(function (u) {
      const h = Boss.gimmicks[Mon.data(u).gimmick];
      if (h && h.allyTurnEnd) h.allyTurnEnd(st, u);
      u.turnDmg = 0;
    });
  },
  // 적 턴 끝 (Combat.enemyTurn 마지막)
  enemyTurnEnd: function (st) {
    BattleState.living(st, "enemy").forEach(function (u) {
      const h = Boss.gimmicks[Mon.data(u).gimmick];
      if (h && h.enemyTurnEnd) h.enemyTurnEnd(st, u);
    });
  },
  // 칸 위에 늘 보여 줄 기믹 수치: [{ key, value, max }] (max가 없으면 값만). 빈 관은 열릴 때까지 남은 턴
  gauges: function (u) {
    if (u.side === "ally") return (u.riteLeft ? [{ key: "chosen", value: u.riteLeft }] : []).concat(Trait.gauges(u), GearFx.gauges(u)); // 타종 (조종의 정수), 종추 (장비)
    if (u.openIn) return [{ key: "open", value: u.openIn }];
    const h = Boss.gimmicks[Mon.data(u).gimmick], fr = Frost.gauges(u);
    if (fr.length) return fr; // 3막 엘리트
    if (u.joinIn) return [{ key: "join", value: u.joinIn }]; // 떨어져 나온 사람 (4막)
    const ho = Host.gauges(u).concat(Crown.gauges(u));
    if (ho.length) return ho; // 깃듦까지 (4막)
    return h && h.gauges ? h.gauges(u) : [];
  },

  // ---- 왕의 묘혈꾼: 묘혈(아군 칸 번호, 0 = 없음) ----
  // 묘혈 파기: 아군 칸 하나 (모두 같은 확률로 고른 대원의 칸)
  markGrave: function (st, u) {
    const A = BattleState.living(st, "ally");
    if (!A.length) return;
    const t = Rng.pick(st.rng, A);
    Boss.set(st, u, "grave", t.pos);
  },
  // 지금 표시된 묘혈 칸 (살아 있는 보스 중) { boss, pos } 또는 null
  grave: function (st) {
    const b = BattleState.living(st, "enemy").find(function (u) { return Mon.data(u).gimmick === "grave" && Boss.get(u, "grave"); });
    return b ? { boss: b, pos: Boss.get(b, "grave") } : null;
  },
  // 구덩이에서 끌어내기 (보스 전용 행동): 묘혈 칸 대원과 자리를 바꿀 수 있는 옆 칸 대원 uid 목록
  pullOptions: function (st) {
    const g = Boss.grave(st), at = g && BattleState.unitAt(st, "ally", g.pos);
    if (!at || !Pos.movable(at)) return [];
    return [g.pos - 1, g.pos + 1].map(function (p) { return BattleState.unitAt(st, "ally", p); })
      .filter(function (x) { return x && x !== at && Pos.movable(x); }).map(function (x) { return x.uid; });
  },
  // 못 쓰는 이유 (쓸 수 있으면 null). 묘혈이 없으면 TEXT.boss.noGrave
  pullBlock: function (st) {
    const g = Boss.grave(st), T = TEXT.boss;
    if (!g) return T.noGrave;
    if (st.phase !== "player") return T.notNow;
    if (st.pulled) return T.pulledAlready;
    const cost = Mon.data(g.boss).pullOut.cost;
    if (st.ap < cost) return TEXT.battle.apShort(cost - st.ap);
    if (!Boss.pullOptions(st).length) return T.cannotPull;
    return null;
  },
  pullCost: function (st) { const g = Boss.grave(st); return g ? Mon.data(g.boss).pullOut.cost : 0; },
  // 끌어내기: 행동력을 내고 묘혈 칸 대원과 옆 칸 대원(otherUid)의 자리를 바꾼다. 턴당 1번. 성공하면 true
  pullOut: function (st, otherUid) {
    if (Boss.pullBlock(st) || Boss.pullOptions(st).indexOf(otherUid) < 0) return false;
    const g = Boss.grave(st), at = BattleState.unitAt(st, "ally", g.pos), cost = Boss.pullCost(st);
    st.ap -= cost;
    Trait.checkEmber(st); // 마지막 불씨
    st.pulled = true;
    Events.emit(st, "pull_out", { unit: at.uid, other: otherUid, cost: cost, ap: st.ap });
    Pos.swap(st, at, BattleState.unitById(st, otherUid));
    return true;
  },

  // ---- 재의 신부 (서약 판정은 js/engine/vow.js) ----
  vowBoss: function (st) {
    return BattleState.living(st, "enemy").find(function (u) { return Mon.data(u).gimmick === "vow" && (u.vows || []).length; }) || null;
  },
  // 배신자의 벌의 대상: 이번 전투 위반이 가장 많은 살아 있는 대원 (동점이면 앞 칸). 없으면 null
  mostBroken: function (st) {
    return BattleState.living(st, "ally").filter(function (a) { return a.vowBreaks > 0; })
      .sort(function (x, y) { return y.vowBreaks - x.vowBreaks || x.pos - y.pos; })[0] || null;
  },
  // 면사포 ±n (max가 있으면 그 이하까지만). 3페이즈(veilGone) 뒤에는 생기지 않는다
  addVeil: function (st, u, n, max) {
    if (max) n = Math.min(n, max - (u.status.veil || 0));
    if (n > 0) { if (!u.veilGone) Status.apply(st, u, "veil", n); return; }
    if (n === 0) return;
    const cur = u.status.veil || 0, v = Math.max(0, cur + n);
    if (cur === v) return;
    if (v) u.status.veil = v; else delete u.status.veil;
    Events.emit(st, "status", { unit: u.uid, key: "veil", from: cur, value: v });
  },
  // 서약이 끝난다 (3페이즈): 면사포가 모두 사라지고 다시 생기지 않는다
  endVows: function (st, u) {
    u.vows = [];
    u.veilGone = true;
    Boss.addVeil(st, u, -(u.status.veil || 0));
    Events.emit(st, "vow", { unit: u.uid, vows: [] });
  },

  // ---- 해와 달의 성상 ----
  partner: function (st, u) { const k = Mon.data(u).twin; return k ? st.enemies.find(function (x) { return x.key === k; }) || null : null; },
  // 짝이 쓰러지면 (쓰러진 성상의 onDeath): 남은 성상은 격앙 2턴 + 이후 한 턴에 행동 2개
  alone: function (st, dead) {
    const p = Boss.partner(st, dead);
    if (!p || p.hp <= 0 || Boss.get(p, "alone")) return;
    Boss.set(st, p, "alone", 1);
    Events.emit(st, "alone", { unit: p.uid });
    Status.apply(st, p, "rage", 2, p);
  },
  // ---- 이단 재판장: 죄목 카드 ----
  // 죄목 n장 (지목된 대원은 무작위). where = deck(뽑을 더미 맨 위) | hand(손패, 가득이면 덱 맨 위)
  sins: function (st, u, n, where) {
    for (let i = 0; i < n; i++) {
      const A = BattleState.living(st, "ally");
      if (!A.length) return;
      const c = { uid: st.nextUid++, id: Mon.data(u).sinCard, owner: Rng.pick(st.rng, A).uid, sin: u.uid };
      if (where === "hand" && st.hand.length < GAME_RULES.handMax) st.hand.push(c); else st.deck.unshift(c);
      Events.emit(st, "sin", { unit: u.uid, card: c.uid, owner: c.owner, where: where === "hand" && st.hand.indexOf(c) >= 0 ? "hand" : "deck" });
    }
  },

  gimmicks: {
    // 해와 달의 성상: 아군 턴 끝에 두 성상의 체력 비율 차이가 balance를 넘으면 낮은 쪽이 회복해 차이를 balance로
    pact: { allyTurnStart: function (st, u) { Pact.offer(st, u); }, allyTurnEnd: function (st, u) { Pact.close(st, u); } }, // 서리 계약자 (boss3.js)
    lake: { allyTurnStart: function (st, u) { Lake.reveal(st, u); } }, // 거울 호수의 여인 (boss3.js)
    twin: {
      allyTurnEnd: function (st, u) {
        const p = Boss.partner(st, u), lim = Mon.data(u).balance;
        if (!p || p.hp <= 0 || Boss.get(u, "alone")) return;
        const mine = u.hp / u.maxHp, other = p.hp / p.maxHp;
        if (other - mine <= lim + 1e-9) return; // 낮은 쪽만 회복한다
        const n = Math.ceil((other - lim) * u.maxHp) - u.hp;
        if (n <= 0) return;
        Events.emit(st, "balance", { unit: u.uid, amount: n });
        Fx.heal(st, u, n, true);
      },
    },
    // 이단 재판장: 손패에 남은 죄목마다 지목된 대원이 마법 피해(방어막 무시), 판결 +1. 판결은 칸 위에 보인다
    judge: {
      handEnd: function (st, u) {
        const d = Mon.data(u), k = Boss.phaseData(u).sinK;
        st.hand.filter(function (c) { return c.id === d.sinCard; }).forEach(function (c) {
          const t = BattleState.unitById(st, c.owner);
          if (!t || t.hp <= 0 || u.hp <= 0) return;
          Events.emit(st, "sin_punish", { unit: u.uid, target: t.uid, card: c.uid });
          Combat.damage(st, u, t, Fx.calc(u, t, { op: "dmg", kind: "mag", stat: "mag", k: k }), "mag", true);
          Boss.set(st, u, "verdict", Math.min(d.verdict.max, Boss.get(u, "verdict") + 1));
        });
      },
      gauges: function (u) { return [{ key: "verdict", value: Boss.get(u, "verdict"), max: Mon.data(u).verdict.max }]; },
    },
    // 재의 신부: 아군 턴 시작에 서약 공개 (바로 앞 서약은 빼고), 아군 턴 끝에 한 번도 어기지 않았으면 면사포 -2 · 방어막 사라짐
    vow: {
      allyTurnStart: function (st, u) { Vow.reveal(st, u, st.turn <= Boss.get(u, "vowDelay") ? 0 : Boss.phaseData(u).vows || 0); }, // 참회한 아버지: 처음 n턴 서약 없음
      allyTurnEnd: function (st, u) {
        if (!(u.vows || []).length || (u.vowTurn && u.vowTurn.broke)) return;
        Events.emit(st, "vow_kept", { unit: u.uid });
        Boss.addVeil(st, u, -Mon.data(u).vow.keepVeil);
        if (u.shield > 0) { Events.emit(st, "shield", { unit: u.uid, amount: -u.shield, value: 0 }); u.shield = 0; }
      },
    },
    // 장송의 종: 타종(toll)이 문턱이 되면 장송 고정. 한 아군 턴에 stopNeed 이상 깎으면 타종 -1, 장송 예고 중이면 취소(비틀거림, 타종 = 문턱 - 2)
    bell: {
      enemyTurnEnd: function (st, u) {
        const p = Boss.phaseData(u);
        Boss.set(st, u, "toll", Boss.get(u, "toll") + 1);
        if (Boss.get(u, "toll") >= p.tollMax) u.nextAct = "knell";
      },
      allyTurnEnd: function (st, u) {
        const p = Boss.phaseData(u);
        if ((u.turnDmg || 0) < p.stopNeed) return;
        const cancel = u.intent && u.intent.act === "knell";
        Events.emit(st, "bell_stop", { unit: u.uid, cancel: cancel });
        if (cancel) {
          u.intent = { act: "stagger", target: null };
          Events.emit(st, "intent", { unit: u.uid, act: "stagger", kind: "charge", target: null });
          Boss.set(st, u, "toll", p.tollMax - 2);
        } else Boss.set(st, u, "toll", Boss.get(u, "toll") - 1);
      },
      gauges: function (u) {
        const p = Boss.phaseData(u);
        return [{ key: "toll", value: Boss.get(u, "toll"), max: p.tollMax }, { key: "stop", value: u.turnDmg || 0, max: p.stopNeed }];
      },
    },
  },
};
