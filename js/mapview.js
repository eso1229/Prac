// 시작 화면과 지도 화면 (그리기와 입력). 규칙은 js/run.js
const NODE_ICON = { battle: "⚔", elite: "☠", rest: "🔥", boss: "👑" };
const NODE_NAME = { battle: "전투", elite: "강적", rest: "휴식", boss: "보스" };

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

function showMap(loss) {
  showScreen("map");
  const root = document.getElementById("map"), T = TEXT.run;
  const act = Run.viewAct(), data = run.map.acts[act - 1], reach = Run.reachable(), rows = MAP_CONFIG.floorsPerAct;
  const pos = function (n) { return { x: (n.idx + 0.5) / n.count * 100, y: 90 - (n.floor - 1) * (80 / rows) }; }; // 아래가 1층, 위가 보스
  const nodes = [];
  data.floors.forEach(function (row) { row.forEach(function (n) { nodes.push(n); }); });
  nodes.push(data.boss);

  let lines = "";
  nodes.forEach(function (n) {
    n.next.forEach(function (tid) {
      const t = Run.node(tid);
      if (t.act !== n.act) return;
      const a = pos(n), b = pos(t), hot = run.current === n.id && reach.indexOf(tid) >= 0;
      lines += '<line x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '" class="' + (hot ? "hot" : "") + '"/>';
    });
  });
  root.innerHTML = resBar(run.food, run.gold, loss) + "<h2>" + T.act(act, MAP_CONFIG.acts) + '</h2><div class="mapbox"><svg viewBox="0 0 100 100" preserveAspectRatio="none">' + lines + "</svg></div>";
  const box = root.querySelector(".mapbox");
  nodes.forEach(function (n) {
    const p = pos(n), b = document.createElement("button"), can = reach.indexOf(n.id) >= 0;
    b.className = "node " + n.type + (can ? " can" : "") + (run.visited.indexOf(n.id) >= 0 ? " done" : "") + (run.current === n.id ? " here" : "");
    b.style.left = p.x + "%";
    b.style.top = p.y + "%";
    // 보스방은 후보가 되면(또는 지난 뒤) 보스 이름을 공개한다 (bosses.md)
    const label = n.type === "boss" && (can || run.visited.indexOf(n.id) >= 0) ? GAME_ENEMIES[Run.bossKey(n.act)].name : NODE_NAME[n.type];
    b.innerHTML = NODE_ICON[n.type] + "<small>" + label + "</small>";
    b.disabled = !can;
    b.onclick = function () { startNode(n.id); };
    box.appendChild(b);
  });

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
  camp.textContent = T.toParty;
  camp.onclick = function () { openParty(); };
  root.appendChild(camp);
}
