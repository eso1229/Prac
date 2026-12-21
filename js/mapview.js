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

// 지도에서 칸을 눌렀을 때
function startNode(id) {
  const n = Run.node(id);
  if (n.type === "rest") {
    const healed = Run.rest(id);
    saveRun();
    showMap();
    showRest(healed);
    return;
  }
  Run.enter(id);
  saveRun();
  BattleView.open(Run.battleSetup(id), Run.battleSeed(), onBattleEnd);
}

function showRest(healed) {
  const box = document.getElementById("result"), T = TEXT.run;
  box.innerHTML = '<div class="popup"><h3>' + T.restTitle + '</h3><div class="ptrait">' + T.restText(Math.round(MAP_CONFIG.restHeal * 100), healed) + "</div>" +
    '<button class="punequip" id="rest-camp">' + T.toParty + '</button><button class="rchoice rest-go" id="rest-go">' + T.toMap + "</button></div>";
  box.hidden = false;
  document.getElementById("rest-camp").onclick = function () { box.hidden = true; openParty(); };
  document.getElementById("rest-go").onclick = function () { box.hidden = true; };
}

// 파티·정비 화면 (닫으면 지도로)
function openParty(msg) {
  PartyView.open(run.party, msg, function () { saveRun(); showMap(); });
}

function showMap() {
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
  root.innerHTML = "<h2>" + T.act(act, MAP_CONFIG.acts) + '</h2><div class="mapbox"><svg viewBox="0 0 100 100" preserveAspectRatio="none">' + lines + "</svg></div>";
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
