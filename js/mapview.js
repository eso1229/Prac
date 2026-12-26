// 시작 화면과 탐색 화면 (그리기와 입력). 규칙은 js/run.js
function showTitle() {
  showScreen("title");
  const root = document.getElementById("title");
  root.innerHTML = '<h2>' + TEXT.run.gameTitle + '</h2>';
  if (hasSave()) {
    const b = document.createElement("button");
    b.className = "end-turn cstart";
    b.textContent = TEXT.run.resume;
    b.onclick = function () { tryResume(false); };
    root.appendChild(b);
  }
  const n = document.createElement("button");
  n.className = "end-turn cstart";
  n.textContent = TEXT.run.newRun;
  n.onclick = function () { if (hasSave()) askNewRun(); else startNewRun(); }; // 하던 원정이 있으면 먼저 묻는다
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

function tryResume(backup) {
  if (loadRun(backup)) { resumeRun(); return; }
  const T = TEXT.run, pop = document.createElement("div");
  pop.className = "ask-pop";
  pop.id = "load-error";
  pop.innerHTML = '<div class="popup"><h3>' + T.loadFailed + '</h3><p>' + T.loadHelp + '</p></div>';
  function button(label, fn) {
    const b = document.createElement("button");
    b.className = "punequip";
    b.textContent = label;
    b.onclick = function () { pop.remove(); fn(); };
    pop.firstElementChild.appendChild(b);
  }
  button(T.readAgain, function () { tryResume(false); });
  if (hasBackup()) button(T.restore, function () { tryResume(true); });
  button(T.newNo, showTitle);
  document.body.appendChild(pop);
}

// 새 원정 확인: 하던 원정이 지워지므로 한 번 더 묻는다
function askNewRun() {
  const T = TEXT.run, pop = document.createElement("div");
  pop.id = "ask-new";
  pop.className = "ask-pop";
  pop.innerHTML = '<div class="popup"><h3>' + T.newRun + "</h3><p>" + T.newAsk + '</p><button class="punequip" id="ask-new-no">' + T.newNo + '</button><button class="punequip ask-bad" id="ask-new-ok">' + T.newOk + "</button></div>";
  document.body.appendChild(pop);
  pop.onclick = function (ev) { if (ev.target === pop) pop.remove(); };
  document.getElementById("ask-new-no").onclick = function () { pop.remove(); };
  document.getElementById("ask-new-ok").onclick = function () { pop.remove(); startNewRun(); };
}

function startNewRun(seed) {
  MapBoard.sel = null;
  Run.create(seed);
  Run.explore();
  saveRun(true);
  showMap();
}

// 저장된 런을 이어서 시작한다 (전투 도중에 끝냈다면 그 전투를 처음부터 다시 한다)
function resumeRun() {
  MapBoard.sel = null;
  if (gearOverflow(resumeRun)) return;
  if (run.pendingReward) { if (run.town) showTown(); else showMap(); showReward(); }
  else if (run.town) showTown(); // 마을에서 끝냈다
  else if (run.inNode) startNode(run.inNode);
  else showMap();
}

// 지도에서 칸을 눌렀을 때: 들어가며 식량을 먹고(굶주림이면 먼저 알린다), 그 칸을 연다
function startNode(id) {
  // 이어하기·연전·상자 확인은 이미 들어온 방이다. 이동이나 식량 계산을 반복하지 않는다.
  const n = Run.node(id), move = run.inNode === id ? null : Run.walk(id);
  if (!move && run.inNode !== id) return;
  MapBoard.sel = move && move.revisit && run.map.at !== id && !Run.caught() ? id : null;
  saveRun();
  const died = move && move.dead.length ? TEXT.party.died(move.dead.map(Party.fullName).join(", ")) : "";
  if (run.over === "lose") { showRunOver("lose", TEXT.run.hungerText(move.hunger) + "<br>" + died); return; }
  const go = function () {
    if (move && move.revisit) { showMap(move.ate); return; }
    const room = n.chest ? showTreasure : { rest: showCamp, treasure: showTreasure, shop: showShop, event: showEvent, keepsake: showKeep }[n.type]; // 전투가 아닌 방의 창 (js/roomview.js), 도굴 가능(지형)의 상자
    if (room) { showMap(move && move.ate); room(); return; }
    BattleView.open(Object.assign(Run.battleSetup(id), { foodLoss: move && move.ate }), n.remnant ? n.seed : n.wearer ? n.wearer.seed : Run.battleSeed(), onBattleEnd, settleBattle);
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
function resBar(food, gold, loss, relics, maxRelics) {
  const T = TEXT.run;
  return '<div class="resbar"><span class="rb-food' + (food <= 0 ? " empty" : "") + '" data-i="note:food">' + T.food + " <b>" + food + "</b>" + (loss ? '<span class="rb-loss">-' + loss + "</span>" : "") + "</span>" +
    '<span class="rb-gold" data-i="note:gold">' + T.goldLabel + " <b>" + gold + "</b></span>" +
    '<span class="rb-gold rb-soul" data-i="note:soul">' + TEXT.level.soul + " <b>" + ((run && run.party.soul) || 0) + "</b></span>" + RelicView.barHtml(relics, maxRelics) + "</div>";
}

// 파티·정비 화면 (닫으면 탐색 화면으로)
function openParty(msg) {
  PartyView.open(run.party, msg || (RunEvent.num("debt3") ? TEXT.event.flag.debt3(RunEvent.num("debt3")) : msg), function () { saveRun(); showMap(); });
}

// 탐색 화면 (rooms.md, U58): 막 · 지도 조각 게이지 · 어둠 속 지도와 고른 방 설명(js/mapboard.js) · 원정대 · 정비
let mapShown = { act: 0, pieces: 0 }; // 게이지가 지난 값에서 차오르게
function showMap(loss) {
  showScreen("map");
  const root = document.getElementById("map"), T = TEXT.run, act = Run.viewAct(), need = Run.need();
  const from = mapShown.act === act ? Math.min(mapShown.pieces, run.pieces) : 0, pct = function (v) { return Math.min(100, v / need * 100); };
  mapShown = { act: act, pieces: run.pieces };
  if (!run.rooms.length && Run.explore().length) saveRun(); // 막에 처음 들어왔거나 방을 끝냈다: 가까운 방이 드러난다
  if (!Run.node(MapBoard.sel) || run.inNode || (MapBoard.look(Run.node(MapBoard.sel)) === "done" && !Run.canRevisit(Run.node(MapBoard.sel)))) MapBoard.sel = null;
  root.innerHTML = resBar(run.food, run.gold, loss, run.relics) + "<h2>" + T.act(act, MAP_CONFIG.acts) + KeepView.badge() + Settings.btnHtml() + "</h2>" +
    '<div class="ex-gauge" data-i="note:piece"><div class="ex-fill" style="width:' + pct(from) + '%"></div>' + Array.from({ length: need - 1 }, function (x, i) { return '<i style="left:' + pct(i + 1) + '%"></i>'; }).join("") + '<span>' + TEXT.piece.gauge(run.pieces, need, run.keys) + "</span></div>" +
    '<div class="mb-chase lv' + Run.chaseLevel() + '" data-i="note:chase"><i style="width:' + Math.round((Run.chaseAt() ? 1 / Math.max(1, Run.chaseDist()) : 0) * 100) + '%"></i><span>' + TEXT.map.chase(Run.chaseDist(), Run.chase()) + (Run.chaseLevel() ? TEXT.map.chaseFx(Run.chaseFx()) : "") + "</span></div>" +
    '<div class="mb-box"></div><div class="mb-info"></div>';
  if (run.map) MapBoard.draw(root);
  requestAnimationFrame(function () { const f = root.querySelector(".ex-fill"); if (f) f.style.width = pct(run.pieces) + "%"; });
  Settings.bind(root);

  const party = document.createElement("div");
  party.className = "party";
  party.innerHTML = run.party.members.map(function (m) {
    return '<div class="chip">' + partyPortrait(m.name) + '<span class="chip-name">' + m.name + "</span><br>" + m.hp + "/" + m.maxHp + "</div>";
  }).join("");
  root.appendChild(party);
  const owe = RunEvent.num("debt3"); // 책상의 빚 (3막 이벤트): 한 줄만 들어가므로 정수 알림보다 먼저
  if (run.party.inv.length || owe) {
    const w = document.createElement("div");
    w.className = "cnotice";
    w.textContent = owe ? TEXT.event.debt3s(owe) : T.invNotice(run.party.inv.length);
    root.appendChild(w);
  }
  const camp = document.createElement("button");
  camp.className = "end-turn cstart";
  camp.id = "map-camp";
  camp.textContent = T.toParty + (run.party.members.some(function (m) { return Level.can(run.party, m); }) ? TEXT.level.ready : ""); // 레벨을 올릴 수 있다
  camp.onclick = function () { openParty(); };
  root.appendChild(camp);
  if (!document.getElementById("result").hidden || run.inNode || run.pendingReward || run.gearOffers?.length) return;
  if (run.tongs) showTongs(); // 장의사의 집게: 기다리는 정수 제거
  else if (run.rooms[0] && run.rooms[0].chase) showCaught(run.rooms[0]);
  else if (run.map && run.map.returnStory) showReturnStory();
}

function showReturnStory() {
  const box = document.getElementById("result"), T = TEXT.map, r = run.map.returnStory;
  const cfg = ROAD_CONFIG.remnant, cost = cfg.evadeFood;
  let info = "", action = "leave", label = TEXT.run.go, second = "";
  if (r.enemies) {
    info = r.enemies.map(k => GAME_ENEMIES[k].name).join(" · ") + "<br>" + T.prize(Run.remnantGold());
    action = "fight"; label = T.fight;
    if (r.evade) second = '<button class="rchoice rest-go" data-return="evade"' + (run.food < cost ? ' disabled' : '') + '>' + T.evade(cost) + '</button>';
  } else if (r.offer) {
    info = T.exchange(r.cost, Party.member(run.party, r.member));
    action = "accept"; label = r.offer;
    second = '<button class="rchoice rest-go" data-return="leave">' + T.leave + '</button>';
  }
  const art = r.enemies ? '<div class="remnant-art">' + r.enemies.map(k => itemArt("enemy", k)).join("") + '</div>' : "";
  box.innerHTML = '<div class="popup room">' + art + '<h3>' + (r.enemies ? T.remnant : T.returnTitle) + '</h3><p class="return-story">' +
    T.road(r) + '</p>' + (info ? '<div class="ptrait">' + info + '</div>' : '') +
    (r.offer || r.evade ? eventFunds() : "") + '<button class="punequip" id="return-go" data-return="' + action + '">' + label + '</button>' + second + '</div>';
  box.hidden = false;
  box.querySelectorAll("[data-return]").forEach(function (b) {
    b.onclick = function () {
      if (!Run.returnAction(b.dataset.return)) return;
      box.hidden = true;
      if (run.inNode) startNode(run.inNode);
      else { saveRun(); showMap(); }
    };
  });
}

// 뒤쫓는 것과 마주쳤다: 싸우거나, 먼저 정비한다 (js/runchase.js)
function showCaught(n) {
  const box = document.getElementById("result"), T = TEXT.map, up = Run.chase().up;
  box.innerHTML = '<div class="popup room"><h3>' + T.caughtTitle + '</h3><div class="ex-line">' + T.caughtLines[up ? 1 : 0] + '</div><div class="ptrait">' + T.caughtNote(up * CHASE_CONFIG.up) + "</div>" +
    '<button class="punequip" id="chase-go">' + T.fight + '</button><button class="rchoice rest-go" id="chase-ready">' + T.ready + "</button></div>";
  box.hidden = false;
  document.getElementById("chase-go").onclick = function () { box.hidden = true; startNode(n.id); };
  document.getElementById("chase-ready").onclick = function () { box.hidden = true; openParty(); };
}
