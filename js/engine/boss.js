// 보스 규칙 (구현 21번~, content/bosses.md "보스 공통 규칙", bosses-act1.md). 화면을 모른다. 데이터는 data/game_bosses.js.
// 보스 데이터 (GAME_ENEMIES에 함께 들어간다):
//   boss: true, size: 2(큰 보스: 연속 2칸), intro: 등장 문구, companions: [함께 나오는 적 키...] (보스 뒤 칸부터)
//   phases: [{ below: 체력 비율(이하가 되면 이 페이즈), line: 전환 문구, enter: [전환 효과], actions: 한 턴 행동 수(없으면 1), acts: [...], 기믹 수치 }]
//   extraActs: [확률표에 없는 행동 (기믹이 고정하는 행동)]   gimmick: 기믹 종류 ('bell' = 장송의 종)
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

  // ---- 기믹: 턴 끝 훅 ----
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
  // 칸 위에 늘 보여 줄 기믹 수치: [{ label, value, max }] (없으면 빈 목록)
  gauges: function (u) {
    const h = Boss.gimmicks[Mon.data(u).gimmick];
    return h && h.gauges ? h.gauges(u) : [];
  },

  gimmicks: {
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
