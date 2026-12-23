// 뒤쫓는 것 (2026-12-23, content/rooms.md "뒤쫓는 것"): 몇 방 뒤에 깨어나 지도를 돌아다닌다. 화면을 모른다. 수치는 data/map.js의 CHASE_CONFIG
// run.chase = { act, left: 깨어나기까지 남은 방 수 (깨어났으면 0), at: 지금 있는 방 id (지도에 없으면 null), hunt: 원정대를 쫓는 중, met: 이번 방에서 마주친다, up: 이번 막에 물리친 횟수 }
// 방을 끝낼 때마다 길을 따라 한 걸음. 멀면 떠돌고 가까우면 쫓아온다. 같은 방에 서면 다른 방에 갈 수 없고 싸워야 한다 (방의 chase: true, 보상은 엘리트와 같다)
// 가까이 있을수록 전투의 골드·장비 확률과 적 공격이 함께 오른다 (보스 전투는 빼고)
Object.assign(Run, {
  chase: function () { // 막이 바뀌었거나 옛 저장(다가온 정도 n)이면 새로
    if (!run.chase || run.chase.act !== run.act || run.chase.left === undefined) run.chase = { act: run.act, left: CHASE_CONFIG.wake, at: null, hunt: false, met: false, up: 0 };
    return run.chase;
  },
  // 지도에서 뒤쫓는 것이 있는 방 (없으면 null)
  chaseAt: function () { const c = Run.chase(); return run.map && run.map.act === run.act && Run.node(c.at) ? c.at : null; },
  // 원정대에서 몇 걸음인가 (지도에 없으면 null)
  chaseDist: function () { const at = Run.chaseAt(); return at ? Run.mapDist(run.map.cells, run.map.at)[at] : null; },
  // 지금 단계 0(멀다) ~ near 수
  chaseLevel: function () { const d = Run.chaseDist(); return d === null ? 0 : CHASE_CONFIG.near.filter(function (s) { return d <= s.within; }).length; },
  // 지금 단계의 효과 { gold, gear, atk } (0단계는 모두 0)
  chaseFx: function () { return CHASE_CONFIG.near[Run.chaseLevel() - 1] || { gold: 0, gear: 0, atk: 0 }; },
  caught: function () { const c = Run.chase(); return !!Run.chaseAt() && (c.met || c.at === run.map.at); },
  // 이 방에 가면 마주치나: 그 방에 있거나, 되돌아가는 길을 막고 있어 피할 수 없다
  chaseMeets: function (n) {
    const at = Run.chaseAt();
    if (!at || !Run.inMap(n)) return false;
    if (run.map.goto === n.id) return at === n.id; // 옮겨진 방은 길을 지나지 않는다
    return at === n.id || Run.mapDist(run.map.cells, run.map.at, function (c) { return c.done && c.id !== at; })[n.id] === undefined;
  },
  // 난수는 런의 난수와 따로 (전투·방 뽑기가 바뀌지 않게)
  chaseRng: function () { const c = Run.chase(); return Rng.make((run.seed + run.act * 6151 + run.done * 7919 + c.up * 389 + 31) >>> 0); },
  // 방을 끝냈다. 물리쳤으면 흩어졌다가 몇 방 뒤에 더 세게 돌아온다
  chaseStep: function (n) {
    const c = Run.chase();
    if (n.chase) { c.at = null; c.hunt = c.met = false; c.left = CHASE_CONFIG.rest; c.up++; return; }
    if (!run.map || Run.caught()) return;
    if (Run.chaseAt()) return Run.chaseMove(Run.chaseRng());
    c.left = Math.max(0, c.left - 1);
    if (!c.left) Run.chaseWake();
  },
  // 깨어난다: 원정대에서 먼 방에 나타난다
  chaseWake: function () {
    const c = Run.chase(), D = Run.mapDist(run.map.cells, run.map.at), L = run.map.cells.filter(function (x) { return x.goal !== "boss" && D[x.id] > 0; });
    const top = Math.max.apply(null, L.map(function (x) { return D[x.id]; })), far = Math.min(CHASE_CONFIG.far, top);
    c.left = 0; c.met = false; c.hunt = false;
    c.at = Rng.pick(Run.chaseRng(), L.filter(function (x) { return D[x.id] >= far; })).id;
  },
  // 한 걸음: sense 안이면 쫓아오고, 멀면 떠돈다 (toward 확률로 원정대 쪽)
  chaseMove: function (rng) {
    const C = CHASE_CONFIG, c = Run.chase(), D = Run.mapDist(run.map.cells, run.map.at);
    const near = D[c.at] <= C.sense, to = Run.node(c.at).to.filter(function (i) { return Run.node(i).goal !== "boss"; });
    if (!to.length) return;
    const back = c.from, best = to.slice().sort(function (a, b) { return D[a] - D[b]; })[0], roam = to.filter(function (i) { return i !== back; });
    c.from = c.at;
    c.at = near || Rng.next(rng) < C.toward ? best : Rng.pick(rng, roam.length ? roam : to);
    c.hunt = D[c.at] <= C.sense;
  },
  // 흩어진다: 방 n개 동안 지도에서 사라진다 (이벤트)
  chaseGone: function (n) { const c = Run.chase(); c.at = null; c.hunt = c.met = false; c.left = Math.max(c.left, n); },
  // 이벤트·길 위의 일: n걸음 다가온다 (음수면 멀어진다). 바로 옆까지만 온다. 아직 깨어나지 않았으면 깨어나는 때가 당겨지거나 밀린다. 실제로 움직인 걸음
  chaseBy: function (n) {
    const c = Run.chase();
    if (!Run.chaseAt()) { const b = c.left; c.left = Math.max(1, Math.min(CHASE_CONFIG.wake * 2, c.left - n)); return b - c.left; }
    const D = Run.mapDist(run.map.cells, run.map.at), s = n > 0 ? 1 : -1;
    let k = 0;
    for (; k < Math.abs(n); k++) {
      const next = Run.node(c.at).to.filter(function (i) { return Run.node(i).goal !== "boss" && (D[i] - D[c.at]) * s < 0 && D[i] > 0; })[0];
      if (!next) break;
      c.at = next;
    }
    c.hunt = D[c.at] <= CHASE_CONFIG.sense;
    return k * s;
  },
  // 마주쳤을 때 싸우는 방 (지도에 없는 방이라 자리는 그대로다. 식량도 들지 않는다)
  chaseRoom: function () { const r = Run.addRoom("elite", true); r.chase = true; r.terrain = []; run.rooms = [r]; return r; },
  // 바로 마주치게 한다 (개발자 메뉴·테스트)
  chaseNow: function () { if (!run.map || run.map.act !== run.act) Run.makeMap(Math.max(0, Run.need() - run.pieces)); const c = Run.chase(); c.left = 0; c.at = run.map.at; run.rooms = []; },
  // 전투의 적 하나에 곱하는 배율: 단계의 공격, 뒤쫓는 것은 물리칠 때마다 세진다
  chaseScale: function (e, n) {
    const A = CHASE_CONFIG.act, up = n.chase ? (A[n.act] || A[Math.max.apply(null, Object.keys(A).map(Number))]) * (1 + CHASE_CONFIG.up * Run.chase().up) : 1, atk = up * (n.chase || n.type === "boss" ? 1 : 1 + Run.chaseFx().atk);
    if (e.hp) e.hp = Math.floor(e.hp * up);
    if (e.atk) e.atk = Math.round(e.atk * atk);
    if (e.mag) e.mag = Math.round(e.mag * atk);
    return e;
  },
});
