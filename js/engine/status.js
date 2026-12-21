// 상태 이상·버프 규칙 (구현 13번~, content/status.md). 화면을 모른다. 데이터는 data/game_status.js.
// 유닛의 u.status = { 키: 남은 턴 (중독은 X, 스택형은 스택) }, u.fresh = { 키: true } 이번 자기 턴에 새로 걸리거나 늘어난 것 (그 턴 끝에는 줄지 않는다)
const Status = {
  data: function (key) { return GAME_STATUS[key]; },
  has: function (u, key) { return !!(u && u.status && u.status[key] > 0); },
  // 지금이 그 유닛 편의 턴인가 (아군 턴 = player·choose, 적 턴 = enemy)
  ownTurn: function (st, u) { return u.side === "ally" ? (st.phase === "player" || st.phase === "choose" || st.phase === "start") : st.phase === "enemy"; },

  // 걸기. n = 턴 수(중독은 X, 스택형은 스택). 걸리면 true
  apply: function (st, u, key, n) {
    const d = Status.data(key);
    if (!d || !u || u.hp <= 0 || n <= 0) return false;
    if (d.playerOnly && u.side !== "ally") return false;
    if (d.type === "debuff" && Status.has(u, "ward")) { Events.emit(st, "status_resist", { unit: u.uid, key: key }); return false; }
    const cur = u.status[key] || 0;
    let next;
    if (d.stack === "longer") next = Math.max(cur, n);
    else if (d.stack === "stacks") next = Math.min(d.max || 99, cur + n);
    else next = cur + n; // turns, amount
    u.status[key] = next;
    if (next > cur && Status.ownTurn(st, u)) { u.fresh = u.fresh || {}; u.fresh[key] = true; }
    Events.emit(st, "status", { unit: u.uid, key: key, from: cur, value: next });
    Status.afterStack(st, u, key);
    return true;
  },
  afterStack: function (st, u, key) { /* 스택이 가득 찼을 때 (14번 빙결·감전) */ },
  remove: function (st, u, key) {
    if (!u.status[key]) return;
    delete u.status[key];
    if (u.fresh) delete u.fresh[key];
    Events.emit(st, "status", { unit: u.uid, key: key, value: 0 });
  },

  // 피해·방어막 계산에 더할 % (효과의 pct에서 부른다). field = dmgOut | dmgIn | shield
  mod: function (u, field) {
    if (!u || !u.status) return 0;
    let p = 0;
    Object.keys(u.status).forEach(function (k) {
      const d = GAME_STATUS[k], v = u.status[k];
      if (!d || !(v > 0)) return;
      if (d[field]) p += d[field];
      if (field === "dmgIn" && d.allyDmgIn && u.side === "ally") p += d.allyDmgIn;
      if (d.at && v >= d.at.stacks && d.at[field]) p += d.at[field]; // 스택형: 일정 스택 이상일 때
    });
    return p;
  },

  // 턴 시작 ②: 그 편 유닛의 지속 피해·회복 (화상 → 중독 → 재생)
  tick: function (st, side) {
    BattleState.living(st, side).forEach(function (u) {
      STATUS_TICK_ORDER.forEach(function (k) {
        if (u.hp <= 0 || !Status.has(u, k)) return;
        const d = GAME_STATUS[k];
        if (d.dot) Combat.damage(st, null, u, Math.floor(u.maxHp * d.dot), k, true);
        else if (k === "poison") Combat.damage(st, null, u, u.status.poison, k, true);
        else if (d.regen) Fx.heal(st, u, Math.floor(u.maxHp * d.regen));
      });
    });
  },
  // 턴 끝: 그 편 유닛의 지속 턴·스택 1 감소 (이번 턴에 새로 걸린 것은 빼고). 중독(X)은 줄지 않는다
  turnEnd: function (st, side) {
    st[side === "ally" ? "allies" : "enemies"].forEach(function (u) {
      Object.keys(u.status).forEach(function (k) {
        const d = GAME_STATUS[k];
        if (!d || d.stack === "amount" || (u.fresh && u.fresh[k]) || !(u.status[k] > 0)) return;
        u.status[k]--;
        Events.emit(st, "status", { unit: u.uid, key: k, from: u.status[k] + 1, value: u.status[k], tick: true });
        if (u.status[k] <= 0) delete u.status[k];
      });
      u.fresh = {};
    });
  },
  // 반격: 상대 유닛에게 공격받으면 공격자에게 물리 피해 (반격으로는 반격하지 않는다)
  counter: function (st, src, t) {
    if (!src || src.side === t.side || t.hp <= 0 || src.hp <= 0 || !Status.has(t, "counter")) return;
    const n = Fx.calc(t, src, { op: "dmg", stat: "atk", k: GAME_STATUS.counter.counterK });
    Events.emit(st, "counter", { unit: t.uid, target: src.uid });
    Combat.damage(st, t, src, n, "phys");
  },
  canAct: function (u) { return !Status.has(u, "stun"); },
  // 칸에 보여 줄 목록: [{ key, value, data }] 버프 먼저
  list: function (u) {
    return Object.keys(u.status || {}).filter(function (k) { return u.status[k] > 0 && GAME_STATUS[k]; })
      .map(function (k) { return { key: k, value: u.status[k], data: GAME_STATUS[k] }; })
      .sort(function (a, b) { return (a.data.type === "buff" ? 0 : 1) - (b.data.type === "buff" ? 0 : 1); });
  },
};
