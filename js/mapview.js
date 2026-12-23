// 시작 화면과 탐색 화면 (그리기와 입력). 규칙은 js/run.js
function showTitle() {
  showScreen("title");
  const root = document.getElementById("title");
  root.innerHTML = '<h2>' + TEXT.run.gameTitle + '</h2><div class="cempty">' + TEXT.run.tagline + "</div>";
  if (hasSave()) {
    const b = document.createElement("button");
    b.className = "end-turn cstart";
    b.textContent = TEXT.run.resume;
    b.onclick = function () { if (loadRun()) resumeRun(); else startNewRun(); };
    root.appendChild(b);
  }
  const n = document.createElement("button");
  n.className = "end-turn cstart";
  n.textContent = TEXT.run.newRun;
  n.onclick = function () { startNewRun(); };
  root.appendChild(n);
  const c = document.createElement("button"); // 도감 (구현 60번)
  c.className = "end-turn cstart codex-btn";
  c.textContent = TEXT.codex.title;
  c.onclick = CodexView.open;
  root.appendChild(c);
  const s = document.createElement("button"); // 설정 (구현 63번)
  s.className = "end-turn cstart title-set";
  s.textContent = TEXT.settings.title;
  s.onclick = Settings.open;
  root.appendChild(s);
}

function startNewRun(seed) {
  Run.create(seed);
  saveRun();
  showMap();
}

// 저장된 런을 이어서 시작한다 (전투 도중에 끝냈다면 그 전투를 처음부터 다시 한다)
function resumeRun() {
  if (run.pendingReward) { if (run.town) showTown(); showReward(); }
  else if (run.town) showTown(); // 마을에서 끝냈다
  else if (run.inNode) startNode(run.inNode);
  else showMap();
}

// 지도에서 칸을 눌렀을 때: 들어가며 식량을 먹고(굶주림이면 먼저 알린다), 그 칸을 연다
function startNode(id) {
  const n = Run.node(id), move = Run.enter(id);
  saveRun();
  const died = move && move.dead.length ? TEXT.party.died(move.dead.map(Party.fullName).join(", ")) : "";
  if (run.over === "lose") { showRunOver("lose", TEXT.run.hungerText(move.hunger) + "<br>" + died); return; }
  const go = function () {
    const room = n.chest ? showTreasure : { rest: showCamp, treasure: showTreasure, shop: showShop, event: showEvent }[n.type]; // 전투가 아닌 방의 창 (js/roomview.js), 도굴 가능(지형)의 상자
    if (room) { showMap(move && move.ate); room(); return; }
    BattleView.open(Object.assign(Run.battleSetup(id), { foodLoss: move && move.ate }), Run.battleSeed(), onBattleEnd);
  };
  if (move && move.hunger) showHunger(move, died, go); else go();
}

// 굶주림 알림 (economy.md 글 톤)
function showHunger(move, died, go) {
  showMap();
  const box = document.getElementById("result"), T = TEXT.run;
  box.innerHTML = '<div class="popup"><h3>' + T.hungerTitle + '</h3><div class="ptrait hunger">' + T.hungerText(move.hunger) + (died ? "<br>" + died : "") + "</div>" +
    '<button class="punequip" id="hunger-go">' + T.go + "</button></div>";
  box.hidden = false;
  document.getElementById("hunger-go").onclick = function () { box.hidden = true; go(); };
}

// 위쪽 고정 바: 식량·골드·유물 줄 (economy.md "화면 표시", U11). loss = 방금 먹은 식량 (U60: "-3"이 떠오른다, 0이면 붉게 깜빡)
function resBar(food, gold, loss, relics) {
  const T = TEXT.run;
  return '<div class="resbar"><span class="rb-food' + (food <= 0 ? " empty" : "") + '" data-i="note:food">' + T.food + " <b>" + food + "</b>" + (loss ? '<span class="rb-loss">-' + loss + "</span>" : "") + "</span>" +
    '<span class="rb-gold" data-i="note:gold">' + T.goldLabel + " <b>" + gold + "</b></span>" + RelicView.barHtml(relics) + "</div>";
}

// 파티·정비 화면 (닫으면 탐색 화면으로)
function openParty(msg) {
  PartyView.open(run.party, msg, function () { saveRun(); showMap(); });
}

// 탐색 화면 (rooms.md, U58): 막 · 지도 조각 게이지 · 후보 방 카드(차례로 뒤집힌다) 또는 [탐색] · 원정대 · 정비
let mapShown = { act: 0, pieces: 0 }; // 게이지가 지난 값에서 차오르게
function showMap(loss) {
  showScreen("map");
  const root = document.getElementById("map"), T = TEXT.run, act = Run.viewAct(), need = Run.need();
  const from = mapShown.act === act ? Math.min(mapShown.pieces, run.pieces) : 0, pct = function (v) { return Math.min(100, v / need * 100); };
  mapShown = { act: act, pieces: run.pieces };
  const rooms = run.rooms.map(function (r) { return Run.node(r.id); }), scout = Run.seesTerrain();
  let body;
  if (rooms.length) {
    body = '<div class="ex-line">' + (rooms[0].type === "boss" ? T.bossNear : rooms.some(function (r) { return r.piece; }) ? TEXT.piece.line : T.forkLine) + '</div><div class="ex-rooms n' + rooms.length + '">' +
      rooms.map(function (r, i) {
        const k = r.piece ? "piece" : r.known ? r.type : "unknown";
        const label = r.type === "boss" ? Run.bossName(r.act) : r.piece ? TEXT.piece.room : r.series ? EVENT_SERIES[GAME_EVENTS[r.series].series.key].name : T.room[k]; // 보스방은 이름을 공개한다 (bosses.md), 시리즈 다음 편은 시리즈 이름
        const tr = r.piece ? Explain.tag("note", "piece_" + r.piece, TEXT.piece.kind[r.piece], "ex-terrain") : scout && r.known && TERRAIN_CONFIG.rooms.indexOf(r.type) >= 0 ? (Run.terrainOf(r).length ? Explain.tag("terrain", Run.terrainOf(r).join(","), Run.terrainOf(r).map(function (t) { return GAME_TERRAIN[t].name; }).join("<br>"), "ex-terrain") : '<em class="ex-terrain none">' + TEXT.terrain.none + "</em>") : ""; // 정밀 정찰 (지형). 누르면 방에 들어가지 않고 설명
        return '<div class="ex-cell' + (r.type === "boss" ? " boss" : "") + '"><button class="ex-room ' + k + '" data-id="' + r.id + '" style="animation-delay:calc(' + i * 0.18 + 's / var(--fx, 1))"><span class="ex-ic">' + roomIcon(k) + "</span><small>" + label + "</small></button>" + tr + "</div>";
      }).join("") + "</div>";
  } else body = '<div class="ex-line">' + T.exploreLine + '</div><button class="end-turn cstart ex-go" id="ex-go">' + T.explore + "</button>";
  root.innerHTML = resBar(run.food, run.gold, loss, run.relics) + "<h2>" + T.act(act, MAP_CONFIG.acts) + Settings.btnHtml() + "</h2>" +
    '<div class="ex-gauge" data-i="note:piece"><div class="ex-fill" style="width:' + pct(from) + '%"></div>' + Array.from({ length: need - 1 }, function (x, i) { return '<i style="left:' + pct(i + 1) + '%"></i>'; }).join("") + '<span>' + TEXT.piece.gauge(run.pieces, need, run.keys) + "</span></div>" +
    '<div class="ex-box">' + body + "</div>";
  requestAnimationFrame(function () { const f = root.querySelector(".ex-fill"); if (f) f.style.width = pct(run.pieces) + "%"; });
  root.querySelectorAll(".ex-room").forEach(function (b) { b.onclick = function () { startNode(b.dataset.id); }; });
  Settings.bind(root);
  const go = document.getElementById("ex-go");
  if (go) go.onclick = function () { Run.explore(); saveRun(); showMap(); };

  const party = document.createElement("div");
  party.className = "party";
  party.innerHTML = run.party.members.map(function (m) {
    return '<div class="chip">' + m.name + "<br>" + m.hp + "/" + m.maxHp + "</div>";
  }).join("");
  root.appendChild(party);
  if (run.party.inv.length) {
    const w = document.createElement("div");
    w.className = "cnotice";
    w.textContent = T.invNotice(run.party.inv.length);
    root.appendChild(w);
  }
  const camp = document.createElement("button");
  camp.className = "end-turn cstart";
  camp.id = "map-camp";
  camp.textContent = T.toParty;
  camp.onclick = function () { openParty(); };
  root.appendChild(camp);
  if (run.tongs && document.getElementById("result").hidden) showTongs(); // 장의사의 집게: 기다리는 정수 제거
}
