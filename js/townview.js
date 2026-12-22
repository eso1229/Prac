// 마을 화면 (content/town.md "마을 화면 구현 방식" ①: 글자 버튼 목록). 규칙은 js/runtown.js
function showTown() {
  showScreen("town");
  const root = document.getElementById("town"), T = TEXT.town, a = run.town.act;
  root.innerHTML = resBar(run.food, run.gold, 0, run.relics) + "<h2>" + T.title + "</h2>" +
    '<div class="tw-head"><b>' + TEXT.run.actTitle(a) + "</b> · " + T.arrive(GAME_ENEMIES[Run.bossKey(a)].name) + "</div>" +
    '<div class="ptrait tw-mood">' + T.mood + "<br>" + T.healed + "</div>" +
    '<div class="tw-list">' + TOWN_CONFIG.facilities.map(function (f) {
      return '<button class="tw-fac ' + f.key + '" data-f="' + f.key + '"' + (f.open ? "" : " disabled") + "><b>" + T.fac[f.key] + "</b><small>" + (f.open ? T.facDesc[f.key] : T.closed) + "</small></button>";
    }).join("") + "</div>" +
    '<div class="party">' + run.party.members.map(function (m) { return '<div class="chip">' + m.name + "<br>" + m.hp + "/" + m.maxHp + "</div>"; }).join("") + "</div>" +
    '<button class="end-turn cstart" id="town-party">' + TEXT.run.toParty + "</button>" +
    '<button class="end-turn cstart tw-go" id="town-go">' + T.go(run.act) + "</button>";
  root.querySelector('.tw-fac[data-f="board"]').onclick = showBoard;
  root.querySelector('.tw-fac[data-f="tavern"]').onclick = function () { showTavern(); };
  root.querySelector('.tw-fac[data-f="shop"]').onclick = function () { showShop(); };
  document.getElementById("town-party").onclick = function () { PartyView.open(run.party, "", function () { saveRun(); showTown(); }); };
  document.getElementById("town-go").onclick = showDepart;
}

// 게시판: 다음 막 보스와 그 기믹 한 줄
function showBoard() {
  const box = document.getElementById("result"), T = TEXT.town, b = Run.board();
  box.innerHTML = '<div class="popup room"><h3>' + T.fac.board + "</h3>" + (b.note ? '<div class="tw-note">' + b.note + "</div>" : "") +
    '<div class="ptrait">' + T.nextBoss(run.act, b.name) + "</div>" + (b.hint ? '<div class="ptrait">' + b.hint + "</div>" : "") +
    '<button class="punequip" id="board-ok">' + TEXT.run.back + "</button></div>";
  box.hidden = false;
  document.getElementById("board-ok").onclick = function () { box.hidden = true; };
}

// [출발]: 식량·대원 수를 한 번 보여 주고 다음 막으로
function showDepart() {
  const box = document.getElementById("result"), T = TEXT.town;
  box.innerHTML = '<div class="popup room"><h3>' + T.departTitle + '</h3><div class="ptrait">' + T.departText(run.act, run.food, run.party.members.length, GAME_RULES.partyMax) + "</div>" +
    '<button class="punequip" id="depart-ok">' + T.go(run.act) + '</button><button class="rchoice rest-go" id="depart-back">' + T.stay + "</button></div>";
  box.hidden = false;
  document.getElementById("depart-ok").onclick = function () { Run.leaveTown(); saveRun(); showMap(); };
  document.getElementById("depart-back").onclick = function () { box.hidden = true; };
}

// 선술집 (구현 48번): 매물 4명 (이름·스탯·정수·영입가), 영입, 새로고침. 정수 이름을 누르면 그 정수 설명
function showTavern(msg) {
  const box = document.getElementById("result"), T = TEXT.town, full = run.party.members.length >= GAME_RULES.partyMax;
  box.innerHTML = '<div class="popup room tw-tavern">' + resBar(run.food, run.gold, 0, run.relics) + "<h3>" + T.fac.tavern + '</h3><div class="ptrait">' + (full ? T.partyFull : T.tavernText(run.party.members.length, GAME_RULES.partyMax)) + "</div>" +
    run.tavern.offers.map(function (o, i) {
      const why = Run.hireWhy(i);
      return '<div class="tw-offer' + (o.hired ? " hired" : "") + (o.brother ? " brother" : "") + '"><div class="tw-oname"><b>' + o.title + " " + o.name + "</b>" + (o.cut ? ' <em class="tw-cut">-' + o.cut + "%</em>" : "") + "</div>" +
        '<div class="tw-ostat">' + T.stats(o) + "</div>" +
        '<div class="tw-oess">' + o.essences.map(function (k) { const d = GAME_ESSENCES[k]; return '<button class="tw-ess" data-k="' + k + '"><span class="g-' + d.grade + '">' + d.name + "</span></button>"; }).join("") + "</div>" +
        '<button class="punequip tw-hire" data-i="' + i + '"' + (why ? " disabled" : "") + ">" + (o.hired ? T.hired : T.hire(o.price)) + "</button></div>";
    }).join("") +
    '<div class="cnotice" id="tw-msg">' + (msg || "") + "</div>" +
    '<button class="rchoice rest-go" id="tw-refresh"' + (run.gold < Run.refreshPrice() ? " disabled" : "") + ">" + T.refresh(Run.refreshPrice()) + "</button>" +
    '<button class="rchoice rest-go" id="tw-back">' + TEXT.run.back + "</button></div>";
  box.hidden = false;
  box.querySelectorAll(".tw-hire").forEach(function (b) { b.onclick = function () { const m = Run.hire(Number(b.dataset.i)); saveRun(); showTown(); showTavern(m ? T.hiredMsg(Party.fullName(m)) : ""); }; });
  box.querySelectorAll(".tw-ess").forEach(function (b) { b.onclick = function () { showTavernEss(b.dataset.k); }; });
  document.getElementById("tw-refresh").onclick = function () { if (Run.refreshTavern()) { saveRun(); showTown(); showTavern(); } };
  document.getElementById("tw-back").onclick = function () { box.hidden = true; };
}
// 매물 정수 설명 (기본 스탯 기준)
function showTavernEss(key) {
  const box = document.getElementById("result"), d = GAME_ESSENCES[key];
  box.innerHTML = '<div class="popup room ci-box"><h3><span class="g-' + d.grade + '">' + d.name + "</span> <small>" + TEXT.grade[d.grade] + "</small></h3>" +
    CardInfo.essLines({ key: key, lv: 0 }, CardInfo.unitOf(run.party, null)).map(function (l) { return "<div>" + l + "</div>"; }).join("") +
    '<button class="rchoice rest-go" id="tw-essback">' + TEXT.run.back + "</button></div>";
  box.hidden = false;
  document.getElementById("tw-essback").onclick = function () { showTavern(); };
}
