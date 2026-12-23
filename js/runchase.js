// 뒤쫓는 것 (2026-12-23, content/rooms.md "뒤쫓는 것"): 방을 끝낼 때마다 한 걸음 다가온다. 화면을 모른다. 수치는 data/map.js의 CHASE_CONFIG
// run.chase = { act, n: 다가온 정도 (max면 따라잡힌다), up: 이번 막에 물리친 횟수 }
// 가까울수록 전투의 골드·장비 확률과 적 공격이 함께 오른다 (보스 전투는 빼고). 따라잡히면 다른 방에 갈 수 없고 싸워야 한다 (방의 chase: true, 보상은 엘리트와 같다)
Object.assign(Run, {
  chase: function () { // 막이 바뀌었거나 옛 저장이면 새로
    if (!run.chase || run.chase.act !== run.act) run.chase = { act: run.act, n: 0, up: 0 };
    return run.chase;
  },
  // 지금 단계 0(멀다) ~ stages 수
  chaseLevel: function () { const n = Run.chase().n; return CHASE_CONFIG.stages.filter(function (s) { return n >= s.at; }).length; },
  // 지금 단계의 효과 { gold, gear, atk } (0단계는 모두 0)
  chaseFx: function () { return CHASE_CONFIG.stages[Run.chaseLevel() - 1] || { gold: 0, gear: 0, atk: 0 }; },
  caught: function () { return Run.chase().n >= CHASE_CONFIG.max; },
  // 방을 끝냈다: 한 걸음. 뒤쫓는 것을 물리쳤으면 멀어지고, 다음에는 더 세다
  chaseStep: function (n) {
    const c = Run.chase();
    if (n.chase) { c.n = CHASE_CONFIG.back; c.up++; } else c.n = Math.min(CHASE_CONFIG.max, c.n + 1);
  },
  // 따라잡혔을 때 싸우는 방 (지도에 없는 방이라 자리는 그대로다. 식량도 들지 않는다)
  chaseRoom: function () { const r = Run.addRoom("elite", true); r.chase = true; r.terrain = []; run.rooms = [r]; return r; },
  // 전투의 적 하나에 곱하는 배율: 단계의 공격, 뒤쫓는 것은 물리칠 때마다 세진다
  chaseScale: function (e, n) {
    const A = CHASE_CONFIG.act, up = n.chase ? (A[n.act] || A[Math.max.apply(null, Object.keys(A).map(Number))]) * (1 + CHASE_CONFIG.up * Run.chase().up) : 1, atk = up * (n.chase || n.type === "boss" ? 1 : 1 + Run.chaseFx().atk);
    if (e.hp) e.hp = Math.floor(e.hp * up);
    if (e.atk) e.atk = Math.round(e.atk * atk);
    if (e.mag) e.mag = Math.round(e.mag * atk);
    return e;
  },
  // 지도에서 뒤쫓는 것이 있는 방 (걸어온 길을 따라온다). 아직 지도 밖이면 null
  chaseAt: function () {
    const t = (run.map && run.map.trail) || [], i = t.length - 1 - (CHASE_CONFIG.max - Run.chase().n);
    return i >= 0 ? t[i] : null;
  },
});
