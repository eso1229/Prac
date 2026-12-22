// 지도 조각 (2026-12-22): 막의 진행. 화면을 모른다. 수치·이벤트는 data/pieces.js
// 런: pieces 모은 조각, since 마지막 조각 뒤 끝낸 방 수, pieceOpen 조각 방이 이미 나왔다(얻을 때까지 탐색마다 나온다), pieceLast 앞에 나온 종류, keys 열쇠(막이 바뀌어도 남는다)
// 방: piece = "toll" | "lock" | "guard", pieceEv = 그 방의 이벤트 키 (guard는 엘리트 전투방), got = 이 방에서 조각을 얻었다
Object.assign(Run, {
  need: function () { return PIECE_CONFIG.need; },
  // 막을 시작할 때 (새 런·보스를 이긴 뒤)
  pieceReset: function () { run.pieces = 0; run.since = 0; run.pieceOpen = false; run.pieceLast = null; },
  mapDone: function () { return run.pieces >= Run.need(); },
  // 지금 후보에 조각 방이 나올 확률
  pieceChance: function () { const C = PIECE_CONFIG.chance; return run.pieceOpen ? 1 : C[Math.min(run.since, C.length - 1)]; },
  // 조각 방 종류: 앞에 나온 종류는 빼고, 1마리 전투가 끝나기 전에는 파수꾼이 없다
  rollPiece: function () {
    const K = PIECE_CONFIG.kinds, solo = Run.soloLeft();
    return Rng.weighted(run.rng, Object.keys(K).filter(function (k) { return k !== run.pieceLast && !(solo && k === "guard"); }).map(function (k) { return [k, K[k]]; }));
  },
  // 후보 방 하나를 조각 방으로 바꾼다 (종류는 늘 보인다, 지형은 없다)
  makePiece: function (room, kind) {
    kind = kind || Run.rollPiece();
    run.pieceOpen = true; run.pieceLast = kind;
    room.piece = kind; room.known = true; room.terrain = [];
    room.type = kind === "guard" ? "elite" : "event";
    if (kind !== "guard") room.pieceEv = Rng.pick(run.rng, PIECE_CONFIG.events[kind]);
    return room;
  },
  // 이 방에서 조각을 얻었다 (방이 끝날 때 센다). 화면 글
  gainPiece: function (n) {
    const f = Math.min(PIECE_CONFIG.food, ECONOMY.maxFood - run.food);
    n.got = true; run.food += f;
    return TEXT.piece.got(run.pieces + 1, Run.need(), f);
  },
  // 방이 끝날 때 (Run.resolve). step = 지형 보정 (지름길 +1, 미로 -1). 조각을 얻었으면 1
  pieceStep: function (n, step) {
    if (n.got) { run.pieces++; run.since = 0; if (n.piece) run.pieceOpen = false; return 1; }
    run.since = Math.max(0, run.since + 1 + step);
    return 0;
  },
  // 열쇠: kind = battle | elite | event 확률로 1개. 화면 글 또는 null
  rollKey: function (kind) {
    if (!(Run.r() < (PIECE_CONFIG.keys[kind] || 0))) return null;
    run.keys = (run.keys || 0) + 1;
    return TEXT.piece.key(run.keys);
  },
});
