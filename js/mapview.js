// 시작 화면과 탐색 화면 (그리기와 입력). 규칙은 js/run.js
// 방 아이콘 (U59): 전투 = 칼, 엘리트 = 해골, 이벤트 = 물음표, 야영지 = 모닥불, 보물 = 상자, 상인 = 저울, 보스 = 큰 해골
const NODE_ICON = { battle: "⚔", elite: "☠", event: "?", rest: "🔥", treasure: "▣", shop: "⚖", boss: "💀", unknown: "？" };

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
}

function startNewRun(seed) {
  Run.create(seed);
  saveRun();
  showMap();
}

// 저장된 런을 이어서 시작한다 (전투 도중에 끝냈다면 그 전투를 처음부터 다시 한다)
function resumeRun() {
  if (run.pendingReward) showReward();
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
    if (n.type === "rest") {
      const healed = Run.rest(id);
      saveRun();
      showMap(move && move.ate);
      showRest(healed);
      return;
    }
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

// 위쪽 고정 바: 식량·골드 (economy.md "화면 표시"). loss = 방금 먹은 식량 (U60: "-3"이 떠오른다, 0이면 붉게 깜빡)
function resBar(food, gold, loss) {
  const T = TEXT.run;
  return '<div class="resbar"><span class="rb-food' + (food <= 0 ? " empty" : "") + '">' + T.food + " <b>" + food + "</b>" + (loss ? '<span class="rb-loss">-' + loss + "</span>" : "") + "</span>" +
    '<span class="rb-gold">' + T.goldLabel + " <b>" + gold + "</b></span></div>";
}

function showRest(healed) {
  const box = document.getElementById("result"), T = TEXT.run;
  box.innerHTML = '<div class="popup"><h3>' + T.restTitle + '</h3><div class="ptrait">' + T.restText(Math.round(Run.restRate() * 100), healed) + "</div>" +
    '<button class="punequip" id="rest-camp">' + T.toParty + '</button><button class="rchoice rest-go" id="rest-go">' + T.toMap + "</button></div>";
  box.hidden = false;
  document.getElementById("rest-camp").onclick = function () { box.hidden = true; openParty(); };
  document.getElementById("rest-go").onclick = function () { box.hidden = true; };
}

// 파티·정비 화면 (닫으면 지도로)
function openParty(msg) {
  PartyView.open(run.party, msg, function () { saveRun(); showMap(); });
}

// 탐색 화면 (rooms.md, U58): 막 · 탐색도 게이지 · 후보 방 카드(차례로 뒤집힌다) 또는 [탐색] · 원정대 · 정비
let mapShown = { act: 0, progress: 0 }; // 게이지가 지난 값에서 차오르게
function showMap(loss) {
  showScreen("map");
  const root = document.getElementById("map"), T = TEXT.run, act = Run.viewAct(), need = Run.need(act);
  const from = mapShown.act === act ? Math.min(mapShown.progress, run.progress) : 0, pct = function (v) { return Math.min(100, v / need * 100); };
  mapShown = { act: act, progress: run.progress };
  const rooms = run.rooms.map(function (r) { return Run.node(r.id); });
  let body;
  if (rooms.length) {
    body = '<div class="ex-line">' + (rooms[0].type === "boss" ? T.bossNear : T.forkLine) + '</div><div class="ex-rooms n' + rooms.length + '">' +
      rooms.map(function (r, i) {
        const k = r.known ? r.type : "unknown";
        const label = r.type === "boss" ? GAME_ENEMIES[Run.bossKey(r.act)].name : T.room[k]; // 보스방은 이름을 공개한다 (bosses.md)
        return '<button class="ex-room ' + k + '" data-id="' + r.id + '" style="animation-delay:' + i * 0.18 + 's"><span class="ex-ic">' + NODE_ICON[k] + "</span><small>" + label + "</small></button>";
      }).join("") + "</div>";
  } else body = '<div class="ex-line">' + T.exploreLine + '</div><button class="end-turn cstart ex-go" id="ex-go">' + T.explore + "</button>";
  root.innerHTML = resBar(run.food, run.gold, loss) + "<h2>" + T.act(act, MAP_CONFIG.acts) + "</h2>" +
    '<div class="ex-gauge"><div class="ex-fill" style="width:' + pct(from) + '%"></div><span>' + T.progress(run.progress, need) + "</span></div>" +
    '<div class="ex-box">' + body + "</div>";
  requestAnimationFrame(function () { const f = root.querySelector(".ex-fill"); if (f) f.style.width = pct(run.progress) + "%"; });
  root.querySelectorAll(".ex-room").forEach(function (b) { b.onclick = function () { startNode(b.dataset.id); }; });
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
}
