// 어둠 속 지도 (2026-12-23, content/rooms.md "지도"): 막마다 이어진 방들의 지도 한 장. 화면을 모른다 (화면은 js/mapboard.js). 수치는 data/map.js의 MAP_GRID
// run.map = { act, at: 지금 있는 방, cells: [방] }
// 지도의 방 = { id, act, x, y, dx, dy(그림의 흔들림), to: [이어진 방 id], type(처음 보일 때 정한다, 그 전에는 null), known 종류가 보이나, done 다녀온 방, luck 멀리서 보일 운, goal: "piece" | "boss", terrain … }
// run.map.warp = 방이 끝나면 옮겨질 곳, goto = 옮겨져서 바로 들어가야 하는 방 id (이벤트, js/runmemory.js)
// run.rooms = 새로 들어갈 수 있는 방과 남긴 유품 방. 완료한 방으로의 이동은 canRevisit에서 따로 본다. Run.addRoom으로 만든 방은 지도에 없는 방이다 (개발자 메뉴·테스트)
Object.assign(Run, {
  // ---- 만들기 (막마다 따로 난수를 써서 런 난수는 그대로) ----
  // pieces = 놓을 조각 방 수 (옛 저장에서 이어 할 때는 남은 만큼)
  makeMap: function (pieces) {
    const G = MAP_GRID, rng = Rng.make((run.seed + run.act * 104729 + 17) >>> 0);
    const min = Math.max(1, G.walk[0] - (Run.need() - pieces) * G.perPiece), max = Math.max(3, G.walk[1] - (Run.need() - pieces) * G.perPiece);
    let best = null;
    for (let t = 0; t < 60 && !(best && !best.off); t++) {
      const cells = Run.mapCells(rng), far = Run.mapDist(cells, cells[0].id);
      const pool = cells.filter(function (c) { return !c.start && c.goal !== "boss" && far[c.id] >= G.pieceFrom; });
      for (let k = 0; k < 12; k++) {
        const pick = Rng.shuffle(rng, pool.slice()).reduce(function (a, c) { // 조각 방끼리는 붙지 않는다
          return a.length < pieces && a.every(function (o) { return Math.abs(o.x - c.x) + Math.abs(o.y - c.y) >= G.pieceGap; }) ? a.concat(c) : a;
        }, []);
        if (pick.length < pieces) continue;
        const n = Run.mapTour(cells, cells[0].id, pick.map(function (c) { return c.id; })), off = Math.max(0, min - n, n - max);
        if (!best || off < best.off) best = { off: off, cells: cells, pick: pick.map(function (c) { return c.id; }) };
        if (!off) break;
      }
    }
    best.cells.forEach(function (c) { if (best.pick.indexOf(c.id) >= 0) c.goal = "piece"; });
    run.map = { act: run.act, at: best.cells[0].id, cells: best.cells };
    RunKeep.place(run.map);
    run.roomNo += best.cells.length;
    Run.buildIndex();
    return run.map;
  },
  // 방의 자리와 길: 격자에서 몇 칸을 비우고 길 몇 개를 막는다 (모든 방은 이어져 있다). cells[0] = 입구, 보스방은 맨 위
  mapCells: function (rng) {
    const G = MAP_GRID, mid = Math.floor(G.cols / 2);
    for (;;) {
      const all = [];
      for (let y = G.rows - 1; y >= 0; y--) for (let x = 0; x < G.cols; x++) all.push({ x: x, y: y });
      const is = function (c, y) { return c.x === mid && c.y === y; }, drop = Rng.shuffle(rng, all.filter(function (c) { return !is(c, 0) && !is(c, G.rows - 1); })).slice(0, G.holes);
      const cells = all.filter(function (c) { return drop.indexOf(c) < 0; });
      cells.sort(function (a, b) { return is(b, G.rows - 1) - is(a, G.rows - 1); });
      cells.forEach(function (c, i) { c.id = "a" + run.act + "r" + (run.roomNo + i); c.act = run.act; c.to = []; c.type = null; c.known = false; c.luck = Rng.next(rng); c.dx = Rng.int(rng, -G.shake, G.shake); c.dy = Rng.int(rng, -G.shake, G.shake); });
      cells[0].start = true; cells[0].type = "start"; cells[0].known = cells[0].done = true;
      cells.forEach(function (c) { if (is(c, 0)) { c.goal = "boss"; c.type = "boss"; c.terrain = []; } });
      const roads = [];
      cells.forEach(function (a) { cells.forEach(function (b) { if ((b.x === a.x + 1 && b.y === a.y) || (b.y === a.y + 1 && b.x === a.x)) { roads.push([a, b]); a.to.push(b.id); b.to.push(a.id); } }); });
      if (!Run.mapWhole(cells)) continue;
      const cut = function (a, b) { a.to = a.to.filter(function (i) { return i !== b.id; }); b.to = b.to.filter(function (i) { return i !== a.id; }); };
      let left = Math.round(roads.length * G.cut);
      Rng.shuffle(rng, roads).forEach(function (r) {
        if (!left || r[0].start || r[1].start) return;
        cut(r[0], r[1]);
        if (Run.mapWhole(cells)) left--; else { r[0].to.push(r[1].id); r[1].to.push(r[0].id); }
      });
      return cells;
    }
  },
  mapWhole: function (cells) { const d = Run.mapDist(cells, cells[0].id); return cells.every(function (c) { return d[c.id] !== undefined; }); },
  // from에서 방마다 몇 걸음인가 { id: 걸음 }. 보스방은 지나갈 수 없다. pass(방) = 지나갈 수 있는 방 (없으면 모두)
  mapDist: function (cells, from, pass) {
    const by = {}, d = {}, q = [from];
    cells.forEach(function (c) { by[c.id] = c; });
    d[from] = 0;
    while (q.length) {
      const c = by[q.shift()];
      if (c.id !== from && (c.goal === "boss" || (pass && !pass(c)))) continue;
      c.to.forEach(function (i) { if (d[i] === undefined) { d[i] = d[c.id] + 1; q.push(i); } });
    }
    return d;
  },
  // from에서 goals를 모두 들르고 보스방까지 가는 가장 짧은 걸음 수
  mapTour: function (cells, from, goals) {
    const D = {}, boss = cells.find(function (c) { return c.goal === "boss"; }).id;
    [from].concat(goals).forEach(function (g) { D[g] = Run.mapDist(cells, g); });
    const go = function (at, left) {
      if (!left.length) return D[at][boss];
      return Math.min.apply(null, left.map(function (g) { return D[at][g] + go(g, left.filter(function (x) { return x !== g; })); }));
    };
    return go(from, goals);
  },
  // 이 방에서 남은 조각을 모두 모으고 보스방까지 가는 가장 짧은 걸음 수 (시뮬레이션용)
  tourFrom: function (id) { return Run.mapTour(run.map.cells, id, run.map.cells.filter(function (c) { return c.goal === "piece" && !c.done && c.id !== id; }).map(function (c) { return c.id; })); },

  // ---- 보기 ----
  // 멀리서(두 칸 앞) 방의 정체가 보일 확률: 기본 + 길잡이·측량사 같은 효과. 지도 한 장(rooms)·측량사의 지도(revealAct)는 꼭 보인다
  sight: function () {
    if (RunEvent.flag("revealAct") || RunEvent.num("rooms")) return 1;
    return MAP_GRID.sight + (Mark.partySum(run.party, "scout") + RunEvent.num("scout") + run.party.members.reduce(function (s, m) { return s + (Epithet.traits(m).scout || 0) + (Gear.fxOf(Gear.worn(m)).scout || 0); }, 0)) / 100;
  },
  // 방의 정체가 드러난다: 이때 종류를 정한다 (1마리 전투가 끝나기 전에는 엘리트가 없고, 마지막 조각만 남으면 야영지·상인이 늘어난다)
  seeRoom: function (c) {
    if (c.known || (c.goal === "keepsake" && !RunKeep.visible(c))) return c;
    c.known = true;
    if (c.goal === "piece") return Run.makePiece(c);
    if (c.type) return c;
    c.type = run.done || RunEvent.flag("revealAct") ? Run.rollType() : "battle"; // 막의 첫 방은 전투
    c.terrain = Terrain.roll(Rng.make((run.seed + Number(c.id.split("r")[1]) * 7919) >>> 0), run.act, c.type);
    return c;
  },
  // 다녀온 방에서 n걸음 안의 방
  mapNear: function (n) {
    const C = run.map.cells, out = [];
    C.forEach(function (c) { if (c.done) { const d = Run.mapDist(C, c.id); C.forEach(function (x) { if (d[x.id] <= n && out.indexOf(x) < 0) out.push(x); }); } });
    return out;
  },
  // 지금 자리에서 드러날 방을 드러내고, 갈 수 있는 방을 정한다
  mapLook: function () {
    const M = run.map, E = RunEvent.ev(), p = Run.sight();
    const near = Run.mapNear(1), before = M.cells.filter(function (c) { return c.known; }), first = !run.done;
    near.forEach(Run.seeRoom);
    M.cells.filter(c => c.goal === "keepsake").forEach(Run.seeRoom);
    if (!first) { // 첫 방 앞에서는 바로 옆만 보인다
      Run.mapNear(2).forEach(function (c) { if (c.luck < p) Run.seeRoom(c); });
      if (E.reveal) { E.reveal = false; Run.mapNear(MAP_GRID.lookDist).forEach(Run.seeRoom); } // 도굴꾼이 길을 알려 줬다
      if (RunEvent.flag("revealAct")) M.cells.forEach(Run.seeRoom);
      Run.mapSeries(before);
    }
    if (M.goto && Run.node(M.goto) && !Run.node(M.goto).done) { run.rooms = [Run.seeRoom(Run.node(M.goto))]; return; } // 이벤트가 데려온 방 앞이다
    const D = Run.mapDist(M.cells, M.at, function (c) { return c.done; }); // 옮겨져서 다녀온 방이 두 무리로 갈라지면 이어진 방에만 갈 수 있다
    run.rooms = near.filter(function (c) { return (!c.done || c.keepLeft) && D[c.id] !== undefined && (c.goal !== "boss" || Run.mapDone()); }).sort(function (a, b) { return (b.goal === "boss") - (a.goal === "boss"); });
  },
  // 시리즈 다음 편: 아직 정체를 못 본 가까운 방 하나가 그 편의 방이 된다 (들를 때까지 지도에 남는다)
  mapSeries: function (before) {
    const M = run.map;
    M.cells.forEach(function (c) { if (c.series && !c.done && RunEvent.ev().seen[c.series]) c.series = null; }); // 이미 본 편
    const d = Run.mapDist(M.cells, M.at), by = function (a, b) { return d[a.id] - d[b.id]; };
    [RunEvent.nextSeries()].concat(RunEvent.dueKeys()).forEach(function (sk) { // 시리즈 다음 편, 이벤트의 뒷일
      if (!sk || M.cells.some(function (c) { return c.series === sk && !c.done; })) return;
      const free = M.cells.filter(function (c) { return !c.done && !c.goal && !c.series && c.id !== M.goto; });
      const c = free.filter(function (x) { return before.indexOf(x) < 0; }).sort(by)[0] || free.sort(by)[0];
      if (c) { c.known = true; c.type = "event"; c.series = sk; c.terrain = []; }
    });
  },
  // [멀리 살펴보기]: 식량을 써서 지금 있는 방에서 몇 걸음 안을 모두 본다. 새로 볼 것이 없으면 false
  lookWhy: function () {
    const G = MAP_GRID, d = run.map && Run.mapDist(run.map.cells, run.map.at);
    if (!d || run.inNode || !run.done) return "none";
    if (!run.map.cells.some(function (c) { return !c.known && c.goal !== "boss" && d[c.id] <= G.lookDist; })) return "none";
    return run.food < G.lookFood ? "food" : null;
  },
  lookFar: function () {
    if (Run.lookWhy()) return false;
    const d = Run.mapDist(run.map.cells, run.map.at);
    run.food -= MAP_GRID.lookFood;
    run.map.cells.forEach(function (c) { if (c.goal !== "boss" && d[c.id] <= MAP_GRID.lookDist) Run.seeRoom(c); });
    return true;
  },
  // 가장 가까운 조각까지의 길 [방 …] (지금 자리는 빼고, 조각 방 포함). 조각이 없으면 보스방까지
  mapPath: function (from) {
    const C = run.map.cells, d = Run.mapDist(C, from), goal = C.filter(function (c) { return c.goal === "piece" && !c.done && c.id !== from; }).sort(function (a, b) { return d[a.id] - d[b.id]; })[0] || C.find(function (c) { return c.goal === "boss"; });
    const back = Run.mapDist(C, goal.id), out = [];
    let at = Run.node(from);
    while (at !== goal) { at = at.to.map(Run.node).filter(function (c) { return c === goal || c.goal !== "boss"; }).sort(function (a, b) { return back[a.id] - back[b.id]; })[0]; out.push(at); }
    return out;
  },
  // 가장 가까운 조각까지 길이 드러난다 (측량사 이벤트)
  showPath: function () { if (run.map) Run.mapPath(run.map.at).forEach(function (c) { if (c.goal !== "boss") Run.seeRoom(c); }); },
  // 지름길 (지형): 이 방에서 가장 가까운 조각 쪽으로 방 하나를 건너뛰는 샛길이 열린다
  openPath: function (n) {
    const p = Run.mapPath(n.id), c = p.length > 2 ? p[1] : null;
    if (!c || n.to.indexOf(c.id) >= 0) return false;
    n.to.push(c.id); c.to.push(n.id); n.cut = (n.cut || []).concat(c.id);
    return true;
  },

  // ---- 걷기 ----
  inMap: function (n) { return !!(run.map && n && run.map.cells.indexOf(n) >= 0); },
  // 이동할 방을 순서대로 돌려준다. 다녀온 방만 통과하며, 추적자가 막으면 먼저 우회로를 찾는다.
  walkPath: function (n) {
    if (!Run.inMap(n)) return [];
    const M = run.map, foe = Run.chaseAt();
    if (M.goto) return M.goto === n.id ? [n] : [];
    if (M.at === n.id) return n.keepLeft ? [n] : [];
    function path(avoid) {
      const pass = function (c) { return c.done && c.id !== avoid && c.goal !== "boss"; };
      const d = Run.mapDist(M.cells, n.id, pass), out = [];
      let c = Run.node(M.at);
      if (d[M.at] === undefined) return [];
      while (c !== n) {
        c = c.to.map(Run.node).find(function (b) { return d[b.id] === d[c.id] - 1 && (b === n || pass(b)); });
        out.push(c);
      }
      return out;
    }
    const route = path(foe);
    return route.length || !foe ? route : path(null);
  },
  canRevisit: function (n) {
    return !!(n && n.done && !n.keepLeft && !run.inNode && !run.over && !run.pendingReward && !run.town &&
      run.map && !run.map.goto && !run.map.returnStory && !Run.caught() && Run.walkPath(n).length);
  },
  backSteps: function (n) {
    return Math.max(0, Run.walkPath(n).length - (n && n.done && !n.keepLeft ? 0 : 1));
  },
  walkFood: function (n) { return (n.done && !n.keepLeft ? 0 : Run.eatNeed()) + Run.backSteps(n) * MAP_GRID.backFood; },
  // 방을 끝냈다: 그 자리에 선다. 조각을 얻지 않고 지나친 조각 방은 그대로 남는다 (다시 갈 수 있다)
  mapStep: function (n) {
    if (!Run.inMap(n)) return;
    run.map.goto = null;
    if (n.piece && !n.got) { n.event = null; return; }
    n.done = true;
    run.map.at = n.id;
    if (run.map.warp) Run.warpGo();
  },
  // 이벤트가 옮기는 곳: piece 가장 가까운 조각 방 / boss 보스방에 가장 가까운 방 / dark 멀리 있는 아무 방. 갈 곳이 없으면 null
  warpTo: function (to, from) {
    if (!run.map || run.map.act !== run.act) return null;
    const C = run.map.cells, at = from || run.map.at, D = Run.mapDist(C, at), B = Run.mapDist(C, C.find(function (c) { return c.goal === "boss"; }).id);
    const L = C.filter(function (c) { return !c.done && c.id !== run.inNode && c.id !== at && (to === "piece" ? c.goal === "piece" : !c.goal); });
    if (to === "piece") return L.sort(function (a, b) { return D[a.id] - D[b.id]; })[0] || null;
    if (to === "boss") return L.sort(function (a, b) { return B[a.id] - B[b.id]; })[0] || null;
    const far = L.filter(function (c) { return D[c.id] >= MAP_GRID.warpFar; });
    return L.length ? Rng.pick(Rng.make((run.seed + run.act * 31 + run.done * 977) >>> 0), far.length ? far : L) : null;
  },
  warpGo: function () {
    const M = run.map, to = M.warp;
    M.warp = null;
    const c = Run.warpTo(to);
    if (c) M.goto = c.id;
  },
  // 보스방 바로 앞으로 (개발자 메뉴·테스트): 조각을 모두 모으고 길을 다 걸은 것으로
  nearBoss: function () {
    if (!run.map || run.map.act !== run.act) Run.makeMap(Run.need());
    run.pieces = Run.need(); run.rooms = []; run.done = run.done || 1;
    const C = run.map.cells, boss = C.find(function (c) { return c.goal === "boss"; }), d = Run.mapDist(C, boss.id);
    let c = C[0];
    while (c !== boss) { c.done = c.known = true; c.type = c.type || "battle"; run.map.at = c.id; c = c.to.map(Run.node).sort(function (a, b) { return d[a.id] - d[b.id]; })[0]; }
  },
});
