// 전투가 아닌 방의 창 (그리기와 입력): 야영지, 보물방. 규칙은 js/run.js (Run.camp, Run.openChest)
// 방 창은 방을 끝내기 전까지 다시 열린다 (끄고 이어하면 같은 창)

function roomPopup(html) {
  const box = document.getElementById("result");
  box.innerHTML = '<div class="popup room">' + html + "</div>";
  box.hidden = false;
  return box;
}
function roomDone(box) { saveRun(); box.hidden = true; showMap(); }

// 야영지: 식량 3을 써서 쉬거나, 그냥 지나간다
function showCamp() {
  const T = TEXT.run, cost = MAP_CONFIG.campFood, can = run.food >= cost;
  const box = roomPopup("<h3>" + T.restTitle + '</h3><div class="ex-line">' + T.campLine + '</div><div class="ptrait">' + T.campText(cost, Math.round(Run.restRate() * 100)) + "</div>" +
    '<button class="punequip" id="camp-rest"' + (can ? "" : " disabled") + ">" + T.campRest(cost) + "</button>" + (can ? "" : '<div class="cnotice">' + TEXT.battle.noFood + "</div>") +
    '<button class="rchoice rest-go" id="camp-pass">' + T.pass + "</button>");
  document.getElementById("camp-rest").onclick = function () { const r = Run.camp(true); if (!r) return; saveRun(); showMap(); showRest(r.healed); };
  document.getElementById("camp-pass").onclick = function () { Run.camp(false); roomDone(box); };
}

// 쉰 뒤: 회복 결과, [정비] [탐색으로]
function showRest(healed) {
  const T = TEXT.run;
  const box = roomPopup("<h3>" + T.restTitle + '</h3><div class="ptrait">' + T.restText(Math.round(Run.restRate() * 100), healed) + "</div>" +
    '<button class="punequip" id="rest-camp">' + T.toParty + '</button><button class="rchoice rest-go" id="rest-go">' + T.toMap + "</button>");
  document.getElementById("rest-camp").onclick = function () { box.hidden = true; openParty(); };
  document.getElementById("rest-go").onclick = function () { box.hidden = true; };
}

// 보물방: 상자를 열거나 지나간다. 정수 상자는 보상 창(3개 중 1개)으로
function showTreasure() {
  const T = TEXT.run;
  const box = roomPopup("<h3>" + T.room.treasure + '</h3><div class="ex-line">' + T.chestLine + '</div><div class="chest-ic">▣</div>' +
    '<button class="punequip" id="chest-open">' + T.chestOpen + '</button><button class="rchoice rest-go" id="chest-pass">' + T.pass + "</button>");
  document.getElementById("chest-pass").onclick = function () { Run.passChest(); roomDone(box); };
  document.getElementById("chest-open").onclick = function () {
    const r = Run.openChest();
    if (!r) return;
    saveRun();
    showMap();
    if (r.kind === "essence") { showReward(); return; }
    const C = T.chest[r.kind];
    const b2 = roomPopup("<h3>" + C.title + (r.grade ? ' <span class="g-' + r.grade + '">(' + TEXT.grade[r.grade] + ")</span>" : "") + '</h3><div class="ptrait' + (r.kind === "trap" ? " hunger" : "") + '">' +
      (r.kind === "trap" ? C.text(r.dmg) : C.text(r.gold)) + '</div><button class="punequip" id="chest-ok">' + T.go + "</button>");
    document.getElementById("chest-ok").onclick = function () { b2.hidden = true; showMap(); };
  };
}
