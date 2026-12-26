// 어둠 속 지도 그리기 (2026-12-23): 방과 길, 고른 방의 설명 줄. 규칙은 js/runmap.js, 탐색 화면의 나머지는 js/mapview.js
const MapBoard = {
  sel: null, // 고른 방 id
  // 방이 화면에서 어떻게 보이나: done 다녀온 방 / go 갈 수 있는 방 / seen 정체가 보이는 먼 방 / goal 어둠 속의 조각·보스방 / dim 길만 보이는 방 / 없음(어둠)
  look: function (c) {
    if (c.goal === "keepsake" && !c.known) return "";
    if (c.done && !c.keepLeft) return "done";
    if (run.rooms.indexOf(c) >= 0) return "go";
    if (c.known && !c.goal) return "seen";
    if (c.goal) return "goal";
    return c.to.some(function (i) { return Run.node(i).known; }) ? "dim" : "";
  },
  kind: function (c) { return c.goal === "boss" ? "boss" : c.goal === "piece" || c.piece ? "piece" : c.known ? c.type : "unknown"; },
  echo: function (c) { return !!c.series && GAME_EVENTS[c.series].pool === "later"; }, // 앞에서 한 일이 돌아온 방
  name: function (c) {
    if (c.start) return TEXT.map.entrance;
    if (c.goal === "boss" || c.type === "boss") return Run.mapDone() ? Run.bossName(c.act) : TEXT.run.room.boss; // 보스 이름은 지도가 완성되면 공개한다 (bosses.md)
    if (c.series && GAME_EVENTS[c.series].series) return EVENT_SERIES[GAME_EVENTS[c.series].series.key].name;
    if (MapBoard.echo(c)) return TEXT.map.echo;
    return c.goal === "piece" || c.piece ? TEXT.piece.room : TEXT.run.room[MapBoard.kind(c)];
  },
  // 자리 (%): 격자 가운데
  px: function (c) { return (c.x + 0.5 + c.dx / 100) / MAP_GRID.cols * 100; },
  py: function (c) { return (c.y + 0.5 + c.dy / 100) / MAP_GRID.rows * 100; },
  spot: function (c) { return "left:" + MapBoard.px(c) + "%;top:" + MapBoard.py(c) + "%"; },

  html: function () {
    const C = run.map.cells, at = run.inNode && Run.inMap(Run.node(run.inNode)) ? run.inNode : run.map.at, seen = {};
    let roads = "", rooms = "";
    const target = Run.node(MapBoard.sel), route = new Set(), stops = new Set();
    if (target && (run.rooms.includes(target) || Run.canRevisit(target))) {
      let prev = at;
      Run.walkPath(target).forEach(function (c) {
        route.add([prev, c.id].sort().join());
        stops.add(c.id);
        prev = c.id;
      });
    }
    C.forEach(function (a) {
      a.to.forEach(function (i) {
        const b = Run.node(i), key = [a.id, b.id].sort().join();
        if (seen[key] || !(a.known || b.known) || (!a.done && !b.done && !(MapBoard.look(a) && MapBoard.look(b)))) return;
        if ((a.goal === "boss" && !b.known) || (b.goal === "boss" && !a.known) || (a.goal === "piece" && !a.known && !b.known)) return;
        seen[key] = true;
        const secret = (a.cut || []).indexOf(b.id) >= 0 || (b.cut || []).indexOf(a.id) >= 0;
        roads += '<line x1="' + MapBoard.px(a) + '%" y1="' + MapBoard.py(a) + '%" x2="' + MapBoard.px(b) + '%" y2="' + MapBoard.py(b) + '%" class="' + (a.done && b.done ? "walked" : a.done || b.done ? "near" : "far") + (secret ? " cut" : "") + (route.has(key) ? " route" : "") + '"/>';
      });
      const v = MapBoard.look(a), k = MapBoard.kind(a);
      if (!v) return;
      const near = v === "go" ? a.to.map(Run.node).some(function (b) { return b.done; }) : false;
      rooms += '<button type="button" class="mb-room ' + v + " " + k +
        (v === "done" && Run.canRevisit(a) ? " revisit" : "") + (stops.has(a.id) ? " trail" : "") + (a.id === at ? " at" : "") + (a.id === MapBoard.sel ? " sel" : "") + (near ? " near" : "") + '" data-id="' + a.id + '" style="' + MapBoard.spot(a) + '" aria-label="' + (v === "done" ? TEXT.map.done + " · " + MapBoard.name(a) : MapBoard.name(a)) + '">' +
        (v === "done" ? "" : roomIcon(k)) + "</button>";
    });
    const foe = Run.chaseAt() && Run.node(Run.chaseAt()); // 뒤쫓는 것: 어둠 속에서도 눈이 보인다. 방은 눈 아래로 눌러 고른다
    if (foe) rooms += '<div class="mb-foe' + (Run.chase().hunt ? " hunt" : "") + '" style="' + MapBoard.spot(foe) + '"><i></i><i></i></div>';
    return '<div class="mb-map"><svg class="mb-roads">' + roads + "</svg>" + rooms + "</div>";
  },
  // 방 안이나 정산 중에는 이동 후보가 비어 있다. 창이 사라져도 지도에서 미완료 절차를 다시 연다.
  pending: function () {
    if (run.over || run.town) return null;
    const T = TEXT.map, n = Run.node(run.inNode);
    if (run.gearOffers?.length) return T.resumeGear;
    if (run.pendingReward) return T.resumeReward;
    if (n) return n.chest || n.type === "treasure" ? T.resumeChest : T.resumeRoom;
    if (run.map.returnStory || run.rooms[0]?.chase || run.tongs) return T.resumeRoom;
    return null;
  },
  // 아래 설명 줄: 고른 방의 이름, 대가·환경, 드는 식량, [들어간다]. 고르지 않았으면 안내와 [멀리 살펴보기]
  infoHtml: function () {
    const T = TEXT.map, n = MapBoard.sel && Run.node(MapBoard.sel), v = n && MapBoard.look(n);
    const pending = MapBoard.pending();
    if (pending) return '<div class="mb-txt">' + T.unfinished + '</div><button type="button" class="mb-btn go" id="mb-resume">' + pending + '</button>';
    if (!v || (v === "done" && !Run.canRevisit(n))) {
      const why = Run.lookWhy();
      const road = run.road && run.road.at === run.done && run.road.act === run.act && !run.inNode ? run.road.line : null;
      return '<div class="mb-txt' + (road ? " road" : "") + '">' + (road ? T.road(road) : run.map.goto ? T.warped : run.rooms.some(function (r) { return r.goal === "boss"; }) ? T.bossOpen : Run.mapDone() ? T.done4 : run.done ? T.line : T.first) + "</div>" +
        '<button type="button" class="mb-btn" id="mb-look"' + (why ? " disabled" : "") + ">" + T.look + "<small>" + (why === "none" ? T.lookNone : T.food(MAP_GRID.lookFood)) + "</small></button>";
    }
    if (v === "done" || (v === "go" && Run.backSteps(n))) {
      const food = Run.walkFood(n), blocked = Run.chaseMeets(n);
      const line = blocked ? T.blocked : T.route(Run.walkPath(n).length, food, run.food);
      return '<div class="mb-txt"><b>' + MapBoard.name(n) + '</b><span' + (blocked || food > run.food ? ' class="foe"' : "") + '>' + line + '</span></div>' +
        '<button type="button" class="mb-btn go" id="mb-go">' + T.step + '<small' + (run.food ? ">" + T.food(MAP_GRID.backFood) : ' class="low">' + T.hungry) + '</small></button>';
    }
    const sub = n.goal === "boss" ? (Run.mapDone() ? (RunKeep.missing(n.act) ? TEXT.keep.missed : T.bossGo) : T.bossShut(Run.need() - run.pieces)) :
      n.goal === "keepsake" ? TEXT.keep.hint : n.goal === "piece" && !n.known ? T.pieceFar : n.piece ? Explain.tag("note", "piece_" + n.piece, TEXT.piece.kind[n.piece]) :
      !n.known ? T.dark : MapBoard.echo(n) ? T.echoLine : T.kind[n.type] || "";
    return '<div class="mb-txt"><b>' + MapBoard.name(n) + "</b><span" + (v === "go" && Run.chaseMeets(n) ? ' class="foe">' + (Run.chaseAt() === n.id ? T.foeHere : T.foeWay) : ">" + sub) + "</span></div>" +
      (v === "go" ? '<button type="button" class="mb-btn go" id="mb-go">' + T.go + "<small" + (run.food <= 0 ? ' class="low">' + T.hungry : run.food < Run.walkFood(n) ? ' class="low">' + T.food(run.food) : ">" + T.food(Run.walkFood(n))) + "</small></button>" : '<span class="mb-far">' + T.far + "</span>");
  },
  bind: function (root) {
    root.querySelectorAll(".mb-room").forEach(function (b) {
      b.onclick = function () {
        const n = Run.node(b.dataset.id);
        MapBoard.sel = MapBoard.sel === n.id || (MapBoard.look(n) === "done" && !Run.canRevisit(n)) ? null : n.id;
        MapBoard.draw(root);
      };
    });
    const resume = root.querySelector("#mb-resume");
    if (resume) resume.onclick = function () {
      if (resume.isConnected && MapBoard.pending()) resumeRun();
    };
    const go = root.querySelector("#mb-go"), look = root.querySelector("#mb-look");
    if (go) go.onclick = function () { startNode(MapBoard.sel); };
    if (look) look.onclick = function () { if (Run.lookFar()) { saveRun(); showMap(MAP_GRID.lookFood); } };
  },
  draw: function (root) {
    root.querySelector(".mb-box").innerHTML = MapBoard.html();
    root.querySelector(".mb-info").innerHTML = MapBoard.infoHtml();
    MapBoard.bind(root);
  },
};
