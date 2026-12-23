// 지도 조각 (2026-12-22): 막의 진행. 화면을 모른다. 수치·이벤트는 data/pieces.js
// 조각 방의 자리는 지도를 만들 때 정하고(js/runmap.js), 종류는 가까이 가서 보일 때 정한다
// 런: pieces 모은 조각, pieceLast 앞에 나온 종류, keys 열쇠(막이 바뀌어도 남는다)
// 방: piece = "toll" | "lock" | "guard", pieceEv = 그 방의 이벤트 키 (guard는 엘리트 전투방), got = 이 방에서 조각을 얻었다
Object.assign(Run, {
  need: function () { return PIECE_CONFIG.need; },
  // 막을 시작할 때 (새 런·보스를 이긴 뒤)
  pieceReset: function () { run.pieces = 0; run.pieceLast = null; run.map = null; run.chase = null; run.rooms = []; },
  mapDone: function () { return run.pieces >= Run.need(); },
  // 조각 방 종류: 앞에 나온 종류는 빼고, 1마리 전투가 끝나기 전에는 파수꾼이 없다
  rollPiece: function () {
    const K = PIECE_CONFIG.kinds, solo = Run.soloLeft() || !!RunEvent.mem("debt"); // 빚이 있으면 서기를 만날 방이 나온다
    return Rng.weighted(run.rng, Object.keys(K).filter(function (k) { return k !== run.pieceLast && !(solo && k === "guard"); }).map(function (k) { return [k, K[k]]; }));
  },
  // 방 하나를 조각 방으로 바꾼다 (종류는 늘 보인다, 지형은 없다)
  makePiece: function (room, kind) {
    kind = kind || Run.rollPiece();
    run.pieceLast = kind;
    room.piece = kind; room.known = true; room.terrain = [];
    room.type = kind === "guard" ? "elite" : "event";
    if (kind !== "guard") room.pieceEv = Run.pickPieceEvent(kind);
    return room;
  },
  // 조각 방 이벤트: 이번 원정에 덜 나온 것부터 (E.piece = { 이벤트: 정해진 횟수 }). 앞의 일이 이어지는 이벤트(starts)가 있으면 그것부터
  pickPieceEvent: function (kind) {
    const E = RunEvent.ev(), C = E.piece || (E.piece = {}), L = PIECE_CONFIG.events[kind], n = function (k) { return C[k] || 0; };
    const low = Math.min.apply(null, L.map(n)), fresh = L.filter(function (k) { return n(k) === low; });
    const next = L.find(function (k) { return (GAME_EVENTS[k].starts || []).some(function (s) { return RunEvent.whenOk(s.when); }); });
    const key = next || Rng.pick(run.rng, fresh);
    C[key] = n(key) + 1;
    return key;
  },
  // 이 방에서 조각을 얻었다 (방이 끝날 때 센다). 화면 글
  gainPiece: function (n) {
    const f = Math.min(PIECE_CONFIG.food, ECONOMY.maxFood - run.food);
    n.got = true; run.food += f;
    return TEXT.piece.got(run.pieces + 1, Run.need(), f);
  },
  // 열쇠: kind = battle | elite | event 확률로 1개. 화면 글 또는 null
  rollKey: function (kind) {
    if (!(Run.r() < (PIECE_CONFIG.keys[kind] || 0))) return null;
    run.keys = (run.keys || 0) + 1;
    return TEXT.piece.key(run.keys);
  },
});
