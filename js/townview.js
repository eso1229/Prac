// 마을 화면 (content/town.md "마을 화면 구현 방식" ②: SVG 실루엣 풍경). 그림은 js/townart.js, 규칙은 js/runtown.js
function waitingGuest() {
  return run.tavern?.offers.find(o => o.guest && !o.hired);
}
function townDiscount() {
  return run.town?.guild ? '<small class="guild-cut">' + TEXT.town.guildShort() + '</small>' : "";
}
function showTown() {
  showScreen("town");
  const root = document.getElementById("town"), T = TEXT.town, a = run.town.act;
  const guest = waitingGuest();
  root.innerHTML = resBar(run.food, run.gold, 0, run.relics) + "<h2>" + T.title + Settings.btnHtml() + "</h2>" +
    '<div class="tw-head"><b>' + TEXT.run.actTitle(a) + "</b> · " + T.arrive(Run.bossName(a)) + "</div>" +
    '<div class="ptrait tw-mood">' + (run.town.guild ? '<b class="guild-cut">' + T.guild() + '</b>' : T.mood) + "<br>" + T.healed + "</div>" +
    townScene(TOWN_CONFIG.facilities.map(function (f) { return { key: f.key, open: f.open, name: T.fac[f.key], desc: f.key === "tavern" && guest ? T.guestWait(guest.name) : f.key === "smith" && Run.hasSmithChest() ? T.smithChest : f.open ? T.facDesc[f.key] : T.closed }; })) +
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
    (waitingGuest() ? '<div class="cnotice">' + T.guestLeave(waitingGuest().name) + '</div>' : "") +
    '<button class="punequip" id="depart-ok">' + T.go(run.act) + '</button><button class="rchoice rest-go" id="depart-back">' + T.stay + "</button></div>";
  box.hidden = false;
  document.getElementById("depart-ok").onclick = function () { Run.leaveTown(); saveRun(); showMap(); };
  document.getElementById("depart-back").onclick = function () { box.hidden = true; };
}

// 선술집 (구현 48번): 매물 4명 (이름·스탯·정수·영입가), 영입, 새로고침. 정수 이름을 누르면 그 정수 설명
function showTavern(msg) {
  const box = document.getElementById("result"), T = TEXT.town, full = run.party.members.length >= GAME_RULES.partyMax;
  box.innerHTML = '<div class="popup room tw-tavern">' + resBar(run.food, run.gold, 0, run.relics) + placeArt("tavern") + "<h3>" + T.fac.tavern + townDiscount() + '</h3><div class="ptrait">' + (full ? T.partyFull : T.tavernText(run.party.members.length, GAME_RULES.partyMax) + '<small class="food-note">' + TEXT.foodPreview.note + '</small>') + "</div>" +
    run.tavern.offers.map(function (o, i) {
      const why = Run.hireWhy(i);
      return '<div class="tw-offer' + (o.hired ? " hired" : "") + (o.guest ? " guest" : o.brother ? " brother" : "") + '">' + partyPortrait(o.name) + '<div class="tw-oname"><b>' + epiFull(o) + "</b> <small>" + TEXT.level.lv(o.lv || 1) + "</small>" + (o.cut ? ' <em class="tw-cut">-' + o.cut + "%</em>" : "") + "</div>" +
        (o.guest ? '<div class="guest-origin">' + GAME_EVENTS[o.guest].name + '</div>' : "") +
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

// 대장간. 목록만 스크롤하고 선택한 장비의 결제 금액과 뒤로 가기는 하단에 유지한다.
function smithOffer(x, selected, left) {
  const T = TEXT.town, G = TEXT.gear, it = x.it, d = Gear.data(it.key), lv = it.lv || 0;
  const name = '<span class="g-' + d.grade + '">' + d.name + (lv ? "+" + lv : "") + '</span>';
  const price = left ? '<strong class="shop-price">' + Run.smithPrice(it) + '</strong>' : "";
  return Explain.row(essBtn((selected ? "sel " : "") + "g-" + d.grade, ' data-ref="' + x.ref + '"',
    itemArt("gear", it.key) + name + price, (x.m ? Party.fullName(x.m) : T.invGear) + " · " + G.slot[d.slot] +
    " · " + G.statList(Gear.stats(it)), !left), "gear", it.key + ":" + lv + ":" + (it.act || 1));
}

function smithQuote(x) {
  const it = x.it, d = Gear.data(it.key), T = TEXT.town, G = TEXT.gear, lv = it.lv || 0;
  const before = Gear.stats(it), after = Gear.stats({...it, lv:lv + 1}), price = Run.smithPrice(it);
  const diff = Object.keys(after).filter(k => after[k] !== before[k]).map(k =>
    G.stat[k] + " " + before[k] + " → " + after[k]).join(" · ");
  const special = lv+1 === GEAR_CONFIG.upMax && d.up3Text ? '<small>' + G.fxUp3 + " · " + d.up3Text + '</small>' : "";
  return '<div class="smith-quote"><strong>' + d.name + " +" + lv + " → +" + (lv+1) + '</strong>' +
    '<div>' + diff + '</div>' + special + '<div class="smith-total">' +
    '<span>' + T.smithCost(Run.smithBase(it), Run.smithRate(), price) + '</span>' +
    '<span' + (price > run.gold ? ' class="short"' : '') + '>' + T.smithGold(run.gold-price) + '</span></div></div>';
}

function smithChestHtml() {
  const C = SMITH_CONFIG.chest, T = TEXT.town, key = run.town.chestGear;
  if (key) {
    const d = Gear.data(key), stats = Gear.stats({key, act:run.act, lv:0});
    return '<h3>' + T.chestGot + '</h3><div class="smith-loot">' + itemArt("gear", key) +
      '<strong class="g-' + d.grade + '">' + d.name + '</strong><div>' + TEXT.grade[d.grade] + " · " +
      TEXT.gear.slot[d.slot] + " · " + TEXT.gear.statList(stats) + '</div>' +
      Explain.tag("gear",key + ":0:" + run.act,TEXT.explain.see) + '</div><div class="ptrait">' + T.chestUsed + '</div>';
  }
  const why = Run.smithChestWhy();
  return '<h3>' + T.chestTitle + '</h3><div class="smith-quote">' + T.chestInfo(run.act, C.grades) +
    '<strong>' + T.chestKeys(run.keys || 0, C.keys) + '</strong></div><div class="ptrait">' + T.chestNote + '</div>' +
    (why ? '<div class="cnotice">' + why + '</div>' : '') +
    '<button id="smith-open" class="punequip"' + (why ? ' disabled' : '') + '>' + T.chestOpen(C.keys) + '</button>';
}

function showSmith(msg, pick, chest) {
  const T = TEXT.town, list = Run.smithTargets(), left = Run.smithLeft(), limit = Run.smithLimit();
  const current = left && list.find(x => x.ref === pick);
  const tabs = Run.hasSmithChest();
  const tab = tabs && chest;
  const head = tabs ? '<div class="smith-tabs"><button id="smith-gear" aria-pressed="' + !tab + '">' + T.smithTab + townDiscount() +
    '</button><button id="smith-chest" aria-pressed="' + !!tab + '">' + roomIcon("treasure") + T.chestTab + '</button></div>' :
    '<h3>' + T.fac.smith + townDiscount() + '</h3>';
  const content = tab ? smithChestHtml() :
    '<div class="smith-count">' + (left ? T.smithCount(left, limit, Run.smithRate()) : limit === 1 ? T.smithUsed : T.smithSpent) + '</div>' +
    (list.length ? '<div class="smith-list">' + list.map(x => smithOffer(x, x === current, left)).join("") + '</div>' :
      '<div class="ptrait">' + T.smithNone + '</div>') +
    (current ? smithQuote(current) : '') + (msg ? '<div class="smith-msg" role="status">' + msg + '</div>' : '');
  const box = document.getElementById("result");
  box.innerHTML = '<div class="popup room smith-panel">' + resBar(run.food, run.gold, 0, run.relics) +
    placeArt(tab ? run.town.chestGear ? "opened" : "chest" : "smith") + head + content +
    '<div class="smith-actions">' + essBtn("rest-go", ' id="smith-back"', TEXT.run.back) +
    (current ? '<button class="punequip" id="smith-ok"' + (Run.smithWhy(pick) ? " disabled" : "") + ">" + T.smithOk + "</button>" : "") +
    '</div></div>';
  box.hidden = false;
  box.querySelectorAll(".rchoice[data-ref]").forEach(function (b) {
    b.onclick = function () { showSmith("", b.dataset.ref === pick ? null : b.dataset.ref); };
  });
  const chosen = box.querySelector(".smith-list .sel");
  if (chosen) chosen.scrollIntoView({block:"nearest"});
  if (tabs) {
    box.querySelector("#smith-gear").onclick = () => showSmith();
    box.querySelector("#smith-chest").onclick = () => showSmith("", null, true);
  }
  const open = box.querySelector("#smith-open");
  if (open) open.onclick = function () {
    if (!open.isConnected || !Run.openSmithChest()) return;
    saveRun(); showTown(); showSmith("", null, true);
  };
  const ok = box.querySelector("#smith-ok");
  if (ok) ok.onclick = function () {
    if (!ok.isConnected) return;
    const it = Run.smithUp(pick);
    if (it) { saveRun(); showTown(); }
    showSmith(it ? T.smithDone(Gear.data(it.key).name, it.lv) : Run.smithWhy(pick) || "");
  };
  box.querySelector("#smith-back").onclick = function () { box.hidden = true; };
}

// 신전 (구현 50번): 정수 제거 (남은 횟수) / 저주 지우기
function showTemple(msg) {
  const box = document.getElementById("result"), T = TEXT.town, C = TEMPLE_CONFIG, curses = [];
  run.party.members.forEach(function (m) { Mark.list(m).forEach(function (it, i) { if (Mark.data(it.key).type === "curse") curses.push([m, it, i]); }); });
  box.innerHTML = '<div class="popup room">' + resBar(run.food, run.gold, 0, run.relics) + placeArt("temple") + "<h3>" + T.fac.temple + townDiscount() + '</h3><div class="ex-line">' + T.templeLine + "</div>" +
    '<div class="shop-h">' + T.removeH(Run.templeLeft(), C.removeMax) + "</div>" + essBtn("", ' id="temple-remove"', T.removeBtn, T.removeNote(Relic.fxOf(run.relics || []).tongs), !Run.templeLeft()) +
    '<div class="shop-h">' + T.curseH(Run.cursePrice()) + "</div>" +
    (curses.length ? curses.map(function (x) {
      const d = Mark.data(x[1].key);
      return essBtn("", ' data-cm="' + x[0].key + '" data-ci="' + x[2] + '"', Party.fullName(x[0]) + ' · <span class="mk-curse">' + d.name + '</span> <em class="rkind">' + TEXT.run.shop.price(Run.cursePrice()) + "</em>",
        d.desc + " · " + TEXT.event.dur(x[1].left), run.gold < Run.cursePrice());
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
function showTempleRemove(pick, msg) {
  const box = document.getElementById("result"), T = TEXT.town, e = pick && Party.member(run.party, pick[0]).essences[pick[1]];
  const left = Run.templeLeft(), price = e && Run.templePrice(e.key);
  const note = msg || (price > run.gold ? TEXT.event.noGold : "");
  box.innerHTML = '<div class="popup reward">' + resourceStrip(TEXT.run.goldLabel + " " + run.gold) +
    (note ? '<div class="cnotice" role="status">' + note + '</div>' : '') +
    essRemoveView(pick, e ? T.removeOk(price) : "", k => TEXT.run.shop.price(Run.templePrice(k)),
      null, T.removeH(left, TEMPLE_CONFIG.removeMax)) + "</div>";
  box.hidden = false;
  bindEssRemove(box, showTempleRemove);
  const ok = document.getElementById("reward-ok");
  if (!left) box.querySelectorAll("[data-rm]").forEach(b => { b.disabled = true; });
  if (ok) {
    ok.disabled = !left || price > run.gold;
    ok.onclick = function () {
      const gone = Run.templeRemove(pick[0], pick[1]);
      if (gone) { saveRun(); showTown(); }
      // 제거된 칸의 다음 정수가 자동으로 선택되지 않게 대원만 유지한다.
      showTempleRemove([pick[0]], gone ? T.removed(GAME_ESSENCES[e.key].name) : TEXT.event.noGold);
    };
  }
  document.getElementById("reward-back").onclick = function () { showTemple(); };
}
