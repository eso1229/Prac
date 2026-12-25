// 마을 화면 (content/town.md "마을 화면 구현 방식" ②: SVG 실루엣 풍경). 그림은 js/townart.js, 규칙은 js/runtown.js
function showTown() {
  showScreen("town");
  const root = document.getElementById("town"), T = TEXT.town, a = run.town.act;
  root.innerHTML = resBar(run.food, run.gold, 0, run.relics) + "<h2>" + T.title + Settings.btnHtml() + "</h2>" +
    '<div class="tw-head"><b>' + TEXT.run.actTitle(a) + "</b> · " + T.arrive(Run.bossName(a)) + "</div>" +
    '<div class="ptrait tw-mood">' + T.mood + "<br>" + T.healed + "</div>" +
    townScene(TOWN_CONFIG.facilities.map(function (f) { return { key: f.key, open: f.open, name: T.fac[f.key], desc: f.open ? T.facDesc[f.key] : T.closed }; })) +
    '<div class="party">' + run.party.members.map(function (m) { return '<div class="chip">' + partyPortrait(m.name) + '<span class="chip-name">' + m.name + "</span><br>" + m.hp + "/" + m.maxHp + "</div>"; }).join("") + "</div>" +
    '<button class="end-turn cstart" id="town-party">' + TEXT.run.toParty + "</button>" +
    '<button class="end-turn cstart tw-go" id="town-go">' + T.go(run.act) + "</button>";
  Settings.bind(root);
  root.querySelector('.tw-fac[data-f="board"]').onclick = showBoard;
  root.querySelector('.tw-fac[data-f="tavern"]').onclick = function () { showTavern(); };
  root.querySelector('.tw-fac[data-f="shop"]').onclick = function () { showShop(); };
  root.querySelector('.tw-fac[data-f="smith"]').onclick = function () { showSmith(); };
  root.querySelector('.tw-fac[data-f="temple"]').onclick = function () { showTemple(); };
  document.getElementById("town-party").onclick = function () { PartyView.open(run.party, "", function () { saveRun(); showTown(); }); };
  document.getElementById("town-go").onclick = showDepart;
}

// 게시판: 다음 막 보스와 그 기믹 한 줄
function showBoard() {
  const box = document.getElementById("result"), T = TEXT.town, b = Run.board();
  box.innerHTML = '<div class="popup room">' + placeArt("board") + "<h3>" + T.fac.board + "</h3>" + (b.note ? '<div class="tw-note">' + b.note + "</div>" : "") +
    '<div class="ptrait">' + T.nextBoss(run.act, b.name) + "</div>" + (b.hint ? '<div class="ptrait">' + Kw.mark(b.hint) + "</div>" : "") +
    (b.key === "lateKing" ? KingView.board(run.bosses) : "") +
    '<button class="punequip" id="board-ok">' + TEXT.run.back + "</button></div>";
  box.hidden = false;
  document.getElementById("board-ok").onclick = function () { box.hidden = true; };
}

// [출발]: 식량·대원 수를 한 번 보여 주고 다음 막으로
function showDepart() {
  const box = document.getElementById("result"), T = TEXT.town;
  box.innerHTML = '<div class="popup room"><h3>' + T.departTitle + '</h3><div class="ptrait">' + T.departText(run.act, run.food, run.party.members.length, GAME_RULES.partyMax) + "</div>" +
    FoodView.depart() +
    '<button class="punequip" id="depart-ok">' + T.go(run.act) + '</button><button class="rchoice rest-go" id="depart-back">' + T.stay + "</button></div>";
  box.hidden = false;
  document.getElementById("depart-ok").onclick = function () { Run.leaveTown(); saveRun(); showMap(); };
  document.getElementById("depart-back").onclick = function () { box.hidden = true; };
}

// 선술집 (구현 48번): 매물 4명 (이름·스탯·정수·영입가), 영입, 새로고침. 정수 이름을 누르면 그 정수 설명
function showTavern(msg) {
  const box = document.getElementById("result"), T = TEXT.town, full = run.party.members.length >= GAME_RULES.partyMax;
  box.innerHTML = '<div class="popup room tw-tavern">' + resBar(run.food, run.gold, 0, run.relics) + placeArt("tavern") + "<h3>" + T.fac.tavern + '</h3><div class="ptrait">' + (full ? T.partyFull : T.tavernText(run.party.members.length, GAME_RULES.partyMax) + '<small class="food-note">' + TEXT.foodPreview.note + '</small>') + "</div>" +
    run.tavern.offers.map(function (o, i) {
      const why = Run.hireWhy(i);
      return '<div class="tw-offer' + (o.hired ? " hired" : "") + (o.brother ? " brother" : "") + '">' + partyPortrait(o.name) + '<div class="tw-oname"><b>' + epiFull(o) + "</b> <small>" + TEXT.level.lv(o.lv || 1) + "</small>" + (o.cut ? ' <em class="tw-cut">-' + o.cut + "%</em>" : "") + "</div>" +
        '<div class="tw-ostat">' + T.stats(o) + "</div>" +
        '<div class="tw-oess">' + o.essences.map(function (k) { const d = GAME_ESSENCES[k]; return '<button class="tw-ess" data-k="' + k + '">' + itemArt("ess", k) + '<span class="g-' + d.grade + '">' + d.name + "</span></button>"; }).join("") + "</div>" +
        (full || o.hired ? "" : FoodView.hire(o)) +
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
  box.innerHTML = '<div class="popup room ci-box"><h3>' + itemArt("ess", key) + '<span class="g-' + d.grade + '">' + d.name + "</span> <small>" + TEXT.grade[d.grade] + "</small></h3>" +
    CardInfo.essLines({ key: key, lv: 0 }, CardInfo.unitOf(run.party, null)).map(function (l) { return "<div>" + l + "</div>"; }).join("") +
    '<button class="rchoice rest-go" id="tw-essback">' + TEXT.run.back + "</button></div>";
  box.hidden = false;
  document.getElementById("tw-essback").onclick = function () { showTavern(); };
}

// 대장간 (구현 50번): 강화할 장비를 고르고 [강화]. 귀환마다 1번, 확정 성공
function showSmith(msg, pick) {
  const box = document.getElementById("result"), T = TEXT.town, G = TEXT.gear, list = Run.smithTargets(), left = Run.smithLeft();
  box.innerHTML = '<div class="popup room">' + resBar(run.food, run.gold, 0, run.relics) + placeArt("smith") + "<h3>" + T.fac.smith + '</h3><div class="ptrait">' + (left ? T.smithText : T.smithUsed) + "</div>" +
    (list.length ? list.map(function (x) {
      const d = Gear.data(x.it.key), lv = x.it.lv || 0, next = Gear.stats(Object.assign({}, x.it, { lv: lv + 1 }));
      return Explain.row(essBtn((pick === x.ref ? "sel " : "") + "g-" + d.grade, ' data-ref="' + x.ref + '"', itemArt("gear", x.it.key) + '<span class="g-' + d.grade + '">' + d.name + (lv ? "+" + lv : "") + '</span> <em class="rkind">' + T.smithPrice(lv + 1, Run.smithPrice(x.it)) + "</em>",
        (x.m ? Party.fullName(x.m) : T.invGear) + " · " + G.slot[d.slot] + " · " + G.statList(Gear.stats(x.it)) + " → " + G.statList(next), !left), "gear", x.it.key + ":" + lv);
    }).join("") : '<div class="ptrait">' + T.smithNone + "</div>") +
    (pick ? '<button class="punequip" id="smith-ok"' + (Run.smithWhy(pick) ? " disabled" : "") + ">" + T.smithOk + "</button>" : "") +
    '<div class="cnotice">' + (msg || "") + "</div>" + essBtn("rest-go", ' id="smith-back"', TEXT.run.back) + "</div>";
  box.hidden = false;
  box.querySelectorAll(".rchoice[data-ref]").forEach(function (b) { b.onclick = function () { showSmith("", b.dataset.ref); }; });
  const ok = document.getElementById("smith-ok");
  if (ok) ok.onclick = function () {
    const it = Run.smithUp(pick);
    saveRun(); showTown();
    showSmith(it ? T.smithDone(Gear.data(it.key).name, it.lv) : Run.smithWhy(pick) || "");
  };
  document.getElementById("smith-back").onclick = function () { box.hidden = true; };
}

// 신전 (구현 50번): 정수 제거 (남은 횟수) / 저주 지우기
function showTemple(msg) {
  const box = document.getElementById("result"), T = TEXT.town, C = TEMPLE_CONFIG, curses = [];
  run.party.members.forEach(function (m) { Mark.list(m).forEach(function (it, i) { if (Mark.data(it.key).type === "curse") curses.push([m, it, i]); }); });
  box.innerHTML = '<div class="popup room">' + resBar(run.food, run.gold, 0, run.relics) + placeArt("temple") + "<h3>" + T.fac.temple + '</h3><div class="ex-line">' + T.templeLine + "</div>" +
    '<div class="shop-h">' + T.removeH(Run.templeLeft(), C.removeMax) + "</div>" + essBtn("", ' id="temple-remove"', T.removeBtn, T.removeNote(Relic.fxOf(run.relics || []).tongs), !Run.templeLeft()) +
    '<div class="shop-h">' + T.curseH(C.cursePrice) + "</div>" +
    (curses.length ? curses.map(function (x) {
      const d = Mark.data(x[1].key);
      return essBtn("", ' data-cm="' + x[0].key + '" data-ci="' + x[2] + '"', Party.fullName(x[0]) + ' · <span class="mk-curse">' + d.name + '</span> <em class="rkind">' + TEXT.run.shop.price(C.cursePrice) + "</em>",
        d.desc + " · " + TEXT.event.dur(x[1].left), run.gold < C.cursePrice);
    }).join("") : '<div class="ptrait">' + T.noCurse + "</div>") +
    '<div class="cnotice">' + (msg || "") + "</div>" + essBtn("rest-go", ' id="temple-back"', TEXT.run.back) + "</div>";
  box.hidden = false;
  document.getElementById("temple-remove").onclick = function () { showTempleRemove(null); };
  box.querySelectorAll(".rchoice[data-cm]").forEach(function (b) { b.onclick = function () {
    const m = Party.member(run.party, b.dataset.cm), name = Mark.data(Mark.list(m)[Number(b.dataset.ci)].key).name, ok = Run.cureCurse(b.dataset.cm, Number(b.dataset.ci));
    saveRun(); showTown(); showTemple(ok ? T.cured(Party.fullName(m), name) : TEXT.event.noGold);
  }; });
  document.getElementById("temple-back").onclick = function () { box.hidden = true; };
}
// 신전 정수 제거: 장착 정수 1개를 고른다 (정수마다 가격)
function showTempleRemove(pick) {
  const box = document.getElementById("result"), T = TEXT.town, e = pick && Party.member(run.party, pick[0]).essences[pick[1]];
  box.innerHTML = '<div class="popup reward">' + essRemoveView(pick, e ? T.removeOk(Run.templePrice(e.key)) : "", function (k) { return TEXT.run.shop.price(Run.templePrice(k)); }) + "</div>";
  box.hidden = false;
  box.querySelectorAll(".rchoice[data-rm]").forEach(function (b) { b.onclick = function () { showTempleRemove([b.dataset.rm, Number(b.dataset.i)]); }; });
  const ok = document.getElementById("reward-ok");
  if (ok) ok.onclick = function () {
    const name = GAME_ESSENCES[e.key].name, gone = Run.templeRemove(pick[0], pick[1]);
    saveRun(); showTown(); showTemple(gone ? T.removed(name) : TEXT.event.noGold);
  };
  document.getElementById("reward-back").onclick = function () { showTemple(); };
}
