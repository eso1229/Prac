// 턴 제한 (잿바람): 전투가 너무 길어지면 아군 턴 시작마다 아군 전원이 최대 체력의 일부를 잃는다. 단계가 오를수록 커져서 끝나지 않는 전투가 없다.
// 수치는 data/game_rules.js의 turnLimit. 화면을 모른다
const Limit = {
  // 피해 없이 싸울 수 있는 마지막 턴 (보스 전투는 더 길다)
  start: function (st) {
    const L = GAME_RULES.turnLimit;
    return st.enemies.some(function (u) { return Mon.data(u).boss; }) ? L.boss : L.start;
  },
  // 그 턴의 단계 (0 = 아직)
  stage: function (st, turn) { return Math.max(0, Math.ceil((turn - Limit.start(st)) / GAME_RULES.turnLimit.step)); },
  pct: function (stage) { return Math.min(1, GAME_RULES.turnLimit.pct * stage); },
  // 화면 표시: null 또는 { stage, pct, left } (left = 첫 피해까지 남은 턴, 시작됐으면 0). 다음 아군 턴에 받을 피해를 알려 준다
  info: function (st) {
    const left = Limit.start(st) + 1 - st.turn;
    if (left > GAME_RULES.turnLimit.warn) return null;
    const stage = Limit.stage(st, st.turn + Math.max(1, left));
    return { stage: stage, pct: Limit.pct(stage), left: Math.max(0, left) };
  },
  // 아군 턴 시작 (지속 피해 뒤): 방어막을 무시한다
  turnStart: function (st) {
    const s = Limit.stage(st, st.turn);
    if (!s || Combat.result(st)) return;
    Events.emit(st, "limit", { stage: s, pct: Limit.pct(s) });
    BattleState.living(st, "ally").forEach(function (u) { Combat.damage(st, null, u, Math.max(1, Math.floor(u.maxHp * Limit.pct(s))), "ash", true); });
  },
};
