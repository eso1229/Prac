// 보스 규칙 (구현 21번~, content/bosses.md "보스 공통 규칙", bosses-act1.md). 화면을 모른다. 데이터는 data/game_bosses.js.
// 보스 데이터 (GAME_ENEMIES에 함께 들어간다):
//   boss: true, size: 2(큰 보스: 연속 2칸), intro: 등장 문구, companions: [함께 나오는 적 키...] (보스 뒤 칸부터)
//   phases: [{ below: 체력 비율(이하가 되면 이 페이즈), line: 전환 문구, enter: [전환 효과], actions: 한 턴 행동 수(없으면 1), acts: [...], 기믹 수치 }]
//   extraActs: [확률표에 없는 행동 (기믹이 고정하는 행동)]   gimmick: 기믹 종류 ('bell' = 장송의 종, 'grave' = 왕의 묘혈꾼, 'vow' = 재의 신부)
// 유닛: u.phase(0부터), u.gimmick = { 기믹 값 }, u.turnDmg(이번 아군 턴에 깎인 체력), u.phaseDue(적 턴 중이라 미뤄 둔 페이즈 전환)
const Boss = {
  is: function (u) { return !!Mon.data(u).boss; },
  phaseData: function (u) { const d = Mon.data(u); return d.phases ? d.phases[u.phase || 0] : {}; },
  // 한 턴에 고르는 행동 수 (다중 행동)
  actionCount: function (u) { return Boss.phaseData(u).actions || 1; },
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
    st.enemies.forEach(function (u) { if (Boss.is(u)) Events.emit(st, "boss_intro", { unit: u.uid, line: Mon.data(u).intro || "" }); });
  },
  // 피해를 받은 뒤 (Combat.damage): 이번 아군 턴 피해를 세고, 페이즈 문턱을 본다
  onDamage: function (st, u, hpLoss) {
    if (!Boss.is(u)) return;
    if (st.phase === "player" || st.phase === "choose") u.turnDmg = (u.turnDmg || 0) + hpLoss;
    if (st.phase === "enemy") u.phaseDue = true; // 적 턴이면 지금 행동이 끝난 뒤
    else Boss.advance(st, u);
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
    st.enemies.forEach(function (u) {
      if (u.hp <= 0) return;
      u.hp = 0;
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
    if (u.openIn) return [{ key: "open", value: u.openIn }];
    const h = Boss.gimmicks[Mon.data(u).gimmick];
    return h && h.gauges ? h.gauges(u) : [];
  },

  // ---- 왕의 묘혈꾼: 묘혈(아군 칸 번호, 0 = 없음) ----
  // 묘혈 파기: 아군 칸 하나 (피격 편향 확률로 고른 대원의 칸)
  markGrave: function (st, u) {
    const A = BattleState.living(st, "ally");
    if (!A.length) return;
    const bias = GAME_RULES.hitBias[Math.min(A.length, 4)];
    const t = Rng.weighted(st.rng, A.map(function (a, i) { return [a, bias[i] || 0]; }));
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
    st.pulled = true;
    Events.emit(st, "pull_out", { unit: at.uid, other: otherUid, cost: cost, ap: st.ap });
    Pos.swap(st, at, BattleState.unitById(st, otherUid));
    return true;
  },

  // ---- 재의 신부: 서약 (u.vows = 이번 아군 턴 서약 키 목록, u.vowTurn = { attack, cost, broke } 이번 턴 기록) ----
  // 서약을 건 살아 있는 보스 (없으면 null)
  vowBoss: function (st) {
    return BattleState.living(st, "enemy").find(function (u) { return Mon.data(u).gimmick === "vow" && (u.vows || []).length; }) || null;
  },
  // 이 카드가 아군의 자리를 바꾸는가 (밀기·당기기·자리 교환이 아군에게 들어간다)
  movesAllies: function (st, c) {
    const d = Combat.data(c), t = Combat.spec(st, c).type;
    const allyCard = t === "self" || t.indexOf("ally") === 0;
    return d.fx.some(function (f) {
      if (["push", "pull", "swap", "toFront"].indexOf(f.op) < 0) return false;
      return f.to ? (f.to === "self" || f.to === "allies") : allyCard;
    });
  },
  // 지금 이 카드를 쓰면 어기는 서약 키 목록 (어기지 않으면 빈 목록)
  vowBreaks: function (st, c) {
    const b = Boss.vowBoss(st);
    if (!b) return [];
    const d = Combat.data(c), V = Mon.data(b).vows, cost = Combat.cost(st, c), t = b.vowTurn || {};
    return b.vows.filter(function (k) {
      if (k === "silence") return d.type === "skill";
      if (k === "peace") return d.type === "attack" && (t.attack || 0) >= 1;
      if (k === "obey") return Boss.movesAllies(st, c);
      if (k === "temper") return cost > 0 && (t.cost || 0) + cost > V.temper.costMax;
      return false;
    });
  },
  // 카드를 쓸 때 (Combat.play, 비용을 낸 뒤): 어겼는지 보고 이번 턴 기록을 더한다. 한 카드가 서약 둘을 어겨도 위반 1번
  onPlay: function (st, c, owner, cost) {
    const b = Boss.vowBoss(st);
    if (!b) return;
    const broke = Boss.vowBreaks(st, c), t = b.vowTurn = b.vowTurn || { attack: 0, cost: 0, broke: 0 };
    if (Combat.data(c).type === "attack") t.attack++;
    t.cost += cost;
    if (!broke.length) return;
    t.broke++;
    st.vowDue = { boss: b.uid, owner: owner.uid, keys: broke };
  },
  // 카드 효과가 끝난 뒤 (Piles.finishPlay): 어긴 대원이 마법 피해(방어막 무시), 신부 면사포 +1. 그 사이 서약이 끝났으면 없던 일로
  afterPlay: function (st) {
    const due = st.vowDue;
    st.vowDue = null;
    if (!due) return;
    const b = BattleState.unitById(st, due.boss), a = BattleState.unitById(st, due.owner);
    if (!b || b.hp <= 0 || !(b.vows || []).length || !a) return;
    const V = Mon.data(b).vow;
    a.vowBreaks = (a.vowBreaks || 0) + 1;
    Events.emit(st, "vow_break", { unit: a.uid, boss: b.uid, keys: due.keys });
    if (a.hp > 0) Combat.damage(st, b, a, Fx.calc(b, a, V.dmg), "mag", true);
    Boss.addVeil(st, b, V.breakVeil);
  },
  // 배신자의 벌의 대상: 이번 전투 위반이 가장 많은 살아 있는 대원 (동점이면 앞 칸). 없으면 null
  mostBroken: function (st) {
    return BattleState.living(st, "ally").filter(function (a) { return a.vowBreaks > 0; })
      .sort(function (x, y) { return y.vowBreaks - x.vowBreaks || x.pos - y.pos; })[0] || null;
  },
  // 면사포 ±n. 3페이즈(veilGone) 뒤에는 생기지 않는다
  addVeil: function (st, u, n) {
    if (n > 0) { if (!u.veilGone) Status.apply(st, u, "veil", n); return; }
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

  gimmicks: {
    // 재의 신부: 아군 턴 시작에 서약 공개 (바로 앞 서약은 빼고), 아군 턴 끝에 한 번도 어기지 않았으면 면사포 -2 · 방어막 사라짐
    vow: {
      allyTurnStart: function (st, u) {
        const n = Boss.phaseData(u).vows || 0, all = Object.keys(Mon.data(u).vows), prev = u.vows || [];
        let pool = all.filter(function (k) { return prev.indexOf(k) < 0; });
        if (pool.length < n) pool = all.slice();
        const pick = [];
        while (pick.length < n && pool.length) { const k = Rng.pick(st.rng, pool); pick.push(k); pool = pool.filter(function (x) { return x !== k; }); }
        u.vows = all.filter(function (k) { return pick.indexOf(k) >= 0; }); // 데이터 순서로
        u.vowTurn = { attack: 0, cost: 0, broke: 0 };
        if (n) Events.emit(st, "vow", { unit: u.uid, vows: u.vows.slice() });
      },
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
