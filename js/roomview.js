// 전투가 아닌 방의 창 (그리기와 입력): 야영지, 보물방, 방랑 상인 (이벤트방은 js/eventview.js). 규칙은 js/run.js (Run.camp, Run.openChest, Run.shop)
// 방 창은 방을 끝내기 전까지 다시 열린다 (끄고 이어하면 같은 창)

function roomPopup(html) {
  const box = document.getElementById("result");
  box.innerHTML = '<div class="popup room">' + html + "</div>";
  presentResult();
  return box;
}
function roomDone(box) { saveRun(); box.hidden = true; showMap(); }

// 야영지: 식량 3을 써서 쉬거나, 그냥 지나간다
function showCamp() {
  const T = TEXT.run, cost = MAP_CONFIG.campFood, can = run.food >= cost;
  const box = roomPopup(placeArt("camp") + "<h3>" + T.restTitle + '</h3><div class="ex-line">' + T.campLine + '</div><div class="ptrait">' + T.campText(Math.round(Run.restRate() * 100)) + "</div>" +
    '<button class="punequip" id="camp-rest"' + (can ? "" : " disabled") + ">" + T.campRest(cost) + "</button>" + (can ? "" : '<div class="cnotice">' + TEXT.battle.noFood + "</div>") +
    (Relic.has(run.relics, "censer") ? '<button class="rchoice" id="camp-censer">' + TEXT.relic.censerBtn + "<small>" + TEXT.relic.censerNote + "</small></button>" : "") +
    '<button class="rchoice rest-go" id="camp-pass">' + T.pass + "</button>");
  document.getElementById("camp-rest").onclick = function () { const r = Run.camp(true); if (!r) return; saveRun(); showMap(); showRest(r.healed); };
  const cen = document.getElementById("camp-censer");
  if (cen) cen.onclick = function () { showCenser(); };
  document.getElementById("camp-pass").onclick = function () { Run.camp(false); roomDone(box); };
}

// 재 묻은 향로: 회복 대신 장착 정수 1개 제거 (뒤로 가면 야영지로)
function showCenser() {
  let pick = null;
  const draw = function () {
    const box = roomPopup('<div class="rgold">' + TEXT.relic.censerTitle + "</div>" + essRemoveView(pick, TEXT.relic.censerOk));
    bindEssRemove(box, next => { pick = next; draw(); });
    const ok = document.getElementById("reward-ok");
    if (ok) ok.onclick = function () { if (Run.campRemove(pick[0], pick[1])) roomDone(box); };
    document.getElementById("reward-back").onclick = function () { showCamp(); };
  };
  draw();
}

// 쉰 뒤: 회복 결과, [정비] [탐색으로]
function showRest(healed) {
  const T = TEXT.run;
  const box = roomPopup(placeArt("camp") + "<h3>" + T.restTitle + '</h3><div class="ptrait">' + T.restText(Math.round(Run.restRate() * 100), healed) + "</div>" +
    '<button class="punequip" id="rest-camp">' + T.toParty + '</button><button class="rchoice rest-go" id="rest-go">' + T.toMap + "</button>");
  document.getElementById("rest-camp").onclick = function () { box.hidden = true; openParty(); };
  document.getElementById("rest-go").onclick = function () { box.hidden = true; };
}

// 보물방: 상자를 열거나 지나간다. 정수 상자는 보상 창(3개 중 1개)으로
function showTreasure() {
  const T = TEXT.run;
  const n = Run.node(run.inNode), dig = n && n.chest; // 도굴 가능 (지형): 전투 방의 상자
  const box = roomPopup(placeArt("chest") + "<h3>" + (dig ? GAME_TERRAIN.graverob.name : T.room.treasure) + '</h3><div class="ex-line">' + (dig ? TEXT.terrain.chestLine : T.chestLine) + '</div>' +
    '<button class="punequip" id="chest-open">' + T.chestOpen + '</button><button class="rchoice rest-go" id="chest-pass">' + T.pass + "</button>");
  document.getElementById("chest-pass").onclick = function () { Run.passChest(); roomDone(box); };
  document.getElementById("chest-open").onclick = function () {
    const r = Run.openChest();
    if (!r) return;
    GameAudio.fx(r.kind === "trap" ? "hit" : "gain");
    saveRun();
    showMap();
    if (gearOverflow(showMap)) return;
    if (r.kind === "essence") { showReward(); return; }
    const C = T.chest[r.kind];
    const b2 = roomPopup(placeArt("opened") + "<h3>" + C.title + (r.grade ? ' <span class="g-' + r.grade + '">(' + TEXT.grade[r.grade] + ")</span>" : "") + "</h3>" +
      (r.kind === "relic" ? RelicView.gotHtml(r.relic) : r.kind === "equip" ? '<div class="rgold rgear">' + TEXT.gear.drop(Explain.names('<span class="g-' + r.grade + '">' + Gear.data(r.gear.key).name + "</span>"), r.gear.got) +
        "<small>" + G2line(r.gear.key) + "</small></div>" : '<div class="ptrait' + (r.kind === "trap" ? " hunger" : "") + '">' + C.text(r.dmg) + "</div>") +
      '<button class="punequip" id="chest-ok">' + T.go + "</button>");
    document.getElementById("chest-ok").onclick = function () { b2.hidden = true; showMap(); };
  };
}

// 장비 한 줄 설명: 등급 · 칸 · 스탯 (상자·상인)
function G2line(key) { const d = Gear.data(key), G = TEXT.gear; return TEXT.grade[d.grade] + " · " + G.slot[d.slot] + " · " + G.statList(Gear.stats({ key: key, lv: 0 })); }

// 방랑 상인: 공용 정수 3개(사면 받을 대원 고르기), 공용 장비 2개(보유 칸으로), 식량, 정수 제거(1번), 장비 팔기, [떠난다]
// 장비 팔기 목록 (구현 36번): 보유 장비 버튼 + 판다(#reward-ok) + 뒤로(#reward-back). pick = 고른 보유 칸 번호
function gearSellView(pick) {
  const G = TEXT.gear, list = run.party.gear;
  return "<h3>" + G.sellH + '</h3><div class="ptrait">' + G.sellNote + "</div>" +
    (list.length ? list.map(function (g, i) {
      const d = Gear.data(g.key);
      return Explain.row(essBtn((pick === i ? "sel " : "") + "g-" + d.grade, ' data-sell="' + i + '"', itemArt("gear", g.key) + '<span class="g-' + d.grade + '">' + d.name + (g.lv ? "+" + g.lv : "") + '</span> <em class="rkind">' + TEXT.run.shop.price(Gear.sellPrice(g)) + "</em>",
        TEXT.grade[d.grade] + " · " + G.slot[d.slot] + " · " + G.statList(Gear.stats(g))), "gear", g.key + ":" + (g.lv || 0));
    }).join("") : '<div class="ptrait">' + G.sellNone + "</div>") +
    (pick !== null && list[pick] ? '<button class="punequip" id="reward-ok">' + G.sellOk(Gear.sellPrice(list[pick])) + "</button>" : "") +
    essBtn("rest-go", ' id="reward-back"', TEXT.run.back);
}
// 식량이 조금이라도 남아 있으면 그 방까지는 굶지 않는다. 되돌아가는 비용은 지도에서 따로 보여 준다.
const FoodView = {
  rooms: function (food, need) { return Math.ceil(food / need); },
  // 매물을 합친 임시 명단으로 Run.eatNeed와 같은 보정을 적용한다. 지팡이 할인 뒤에 최소 1개를 적용해야 한다.
  hire: function (offer) {
    const p = { members: run.party.members.concat(offer) }, T = TEXT.foodPreview, now = Run.eatNeed();
    const cost = p.members.length + Mark.partySum(p, "hunger") + Epithet.partySum(p, "hunger") +
      (RunEvent.flag("ash") ? EVENT_CONFIG.ashFood : 0) - (Relic.fxOf(run.relics).walker || 0);
    const next = Math.max(1, cost);
    return '<div class="food-hint food-hire"><span>' + T.per + ' <b>' + now + ' → ' + next + '</b></span><span>' +
      T.range + ' <b>' + FoodView.rooms(run.food, now) + ' → ' + T.rooms(FoodView.rooms(run.food, next)) + '</b></span></div>';
  },
  depart: function () {
    const T = TEXT.foodPreview, need = Run.eatNeed(), n = FoodView.rooms(run.food, need);
    return '<div class="food-hint food-depart"><span>' + T.per + ' <b>' + need + '</b></span><span>' +
      T.range + ' <b>' + T.rooms(n) + '</b></span><div' + (n ? "" : ' class="hunger"') + '>' +
      T.first(n + 1, ECONOMY.hunger) + '</div><small>' + T.note + '</small></div>';
  },
  shop: function (town) {
    const T = TEXT.foodPreview, S = TEXT.run.shop, price = Run.foodPrice(), room = ECONOMY.maxFood - run.food;
    const limit = Math.min(room, Math.floor(run.gold / price)), need = Run.eatNeed();
    const title = '<div class="shop-h">' + S.foodH(price) + '</div>';
    if (limit <= 0) return title + '<div class="food-hint food-none">' + (room <= 0 ? T.full : T.noGold) + '</div>';
    const amounts = [...new Set((town ? [1, 5, 10] : [1, 5]).map(n => Math.min(limit, n)))];
    const largest = amounts[amounts.length - 1];
    return title + '<div class="food-hint"><span>' + T.stock(run.food) + '</span><span>' + T.after(largest) +
      ' <b>' + FoodView.rooms(run.food, need) + ' → ' + T.rooms(FoodView.rooms(run.food + largest, need)) +
      '</b></span><small>' + T.note + '</small></div><div class="shop-row">' +
      amounts.map(n => '<button class="rchoice" data-food="' + n + '">' + S.buyFood(n, n * price) + '</button>').join("") + '</div>';
  },
};

// 마을에 있으면 마을 상점 (구현 49번): 정수 제거 없음, 진열 새로고침, 닫으면 마을로
function showShop() {
  const T = TEXT.run, S = T.shop, G = TEXT.gear, box = document.getElementById("result"), town = !!run.town, W = TEXT.town;
  const priceTag = (price, sold) => sold ? '<strong class="shop-sold">' + S.sold + '</strong>' :
    '<strong class="shop-price">' + S.price(price) + '</strong>';
  let view = "list", idx = -1, pick = null, msg = "", listTop = 0;
  const draw = function () {
    const sh = Run.shop();
    let h;
    if (view === "list") {
      h = placeArt(town ? "shop" : "merchant") + "<h3>" + (town ? W.fac.shop + townDiscount() : T.room.shop) + '</h3><div class="ex-line">' + sentenceLines(town ? W.shopLine : S.line) + '</div>' +
        '<div class="shop-h">' + S.essences + "</div>" +
        sh.stock.map(function (it, i) {
          return essOffer(it.key, ' data-buy="' + i + '"', { priceTag: priceTag(it.price, it.sold), off: it.sold || run.gold < it.price });
        }).join("") +
        '<div class="shop-h">' + S.gearH + "</div>" +
        sh.gear.map(function (it, i) {
          const d = Gear.data(it.key);
          return Explain.row(essBtn("g-" + d.grade, ' data-gbuy="' + i + '"', itemArt("gear", it.key) + '<span class="g-' + d.grade + '">' + d.name + '</span> ' + priceTag(it.price, it.sold),
            G2line(it.key) + (d.fxText ? " · " + d.fxText.map(function (x) { return x[0]; }).join(", ") : ""), it.sold || run.gold < it.price), "gear", it.key);
        }).join("") +
        (sh.relic ? '<div class="shop-h">' + S.relicH + "</div>" + Explain.row(essBtn("g-" + GAME_RELICS[sh.relic.key].grade, ' id="shop-relic"', itemArt("relic", sh.relic.key) + '<span class="g-' + GAME_RELICS[sh.relic.key].grade + '">' + GAME_RELICS[sh.relic.key].name + '</span> ' + priceTag(sh.relic.price, sh.relic.sold),
          TEXT.grade[GAME_RELICS[sh.relic.key].grade] + " · " + GAME_RELICS[sh.relic.key].desc, sh.relic.sold || run.gold < sh.relic.price), "relic", sh.relic.key) : "") +
        (town ? "" : '<div class="shop-h">' + S.keyH(run.keys || 0) + "</div>" + essBtn("", ' id="shop-key"', S.keyBtn + ' ' + priceTag(SHOP_CONFIG.keyPrice, sh.key), S.keyNote, sh.key || run.gold < SHOP_CONFIG.keyPrice)) +
        FoodView.shop(town) +
        (town ? "" : '<div class="shop-h">' + S.removeH + "</div>" + essBtn("", ' id="shop-remove"', sh.removed ? S.removed : S.removeBtn, S.removeNote, sh.removed)) +
        '<div class="shop-h">' + G.sellH + "</div>" + essBtn("", ' id="shop-sell"', G.sellBtn(Gear.fix(run.party).gear.length), G.sellNote, !run.party.gear.length) +
        essBtn("rest-go", ' id="shop-refresh"', W.shopRefresh(Run.shopRefreshPrice()), null, run.gold < Run.shopRefreshPrice()) +
        '<button class="punequip" id="shop-leave">' + (town ? W.shopLeave : S.leave) + "</button>";
    } else if (view === "sell") h = gearSellView(pick);
    else if (view === "member") h = essMemberView(sh.stock[idx].key, pick, (pick === "inv" ? S.buyInv : S.buyOk)(sh.stock[idx].price));
    else h = essRemoveView(pick, pick?.length === 2 ? S.removeOk(Run.shopRemovePrice(Party.member(run.party, pick[0]).essences[pick[1]].key)) : "", function (k) { return S.price(Run.shopRemovePrice(k)); });
    const balances = '<div class="shop-balances resource-strip"><span class="rb-gold">' +
      T.goldLabel + ' ' + run.gold + '</span>' + RelicView.countButton(run.relics) +
      '<span class="rb-food">' + T.food + ' ' + run.food + '</span></div>';
    box.innerHTML = '<div class="popup room shop">' + balances + h + '<div class="cnotice" id="reward-msg">' + msg + "</div></div>";
    msg = "";
    box.hidden = false;
    if (view === "list") {
      fitOfferCards();
      // 구매·새로고침은 목록을 새로 만든다. 확인 화면으로 넘어가기 전의 위치도 기억한다.
      const list = box.firstElementChild;
      list.scrollTop = listTop;
      list.addEventListener("click", () => { listTop = list.scrollTop; }, true);
    }
    wire();
  };
  const bg = function () { if (town) showTown(); else showMap(); }; // 뒤 화면 (위쪽 바의 골드·식량도 새로)
  const back = function (sound = "cashier") { if (sound) GameAudio.fx(sound); saveRun(); bg(); view = "list"; pick = null; draw(); box.hidden = false; };
  const wire = function () {
    const on = function (sel, f) { box.querySelectorAll(sel).forEach(function (b) { b.onclick = function () { f(b); }; }); };
    on(".rchoice[data-buy]", function (b) { idx = Number(b.dataset.buy); pick = null; view = "member"; draw(); });
    on(".rchoice[data-gbuy]", function (b) { const it = Run.shop().gear[Number(b.dataset.gbuy)]; if (Gear.invFull(run.party)) {
      compareGear({ key: it.key, act: run.act }, function (idx) {
        if (idx === null) { draw(); return; }
        if (Run.buyGear(Number(b.dataset.gbuy), idx)) { msg = S.gotGear(Gear.data(it.key).name); back(); }
        else draw();
      }, it.price);
      return;
    }
    if (Run.buyGear(Number(b.dataset.gbuy))) { msg = S.gotGear(Gear.data(it.key).name); back(); } else { msg = Gear.invFull(run.party) ? G.full : S.noGold; draw(); } });
    on(".rchoice[data-food]", function (b) { const k = Run.buyFood(Number(b.dataset.food)); msg = k ? S.gotFood(k) : ""; back(k ? "cashier" : null); });
    on("#shop-relic", function () { const k = Run.shop().relic.key; if (Run.buyRelic()) { msg = S.gotRelic(GAME_RELICS[k].name); back(); } });
    on("#shop-key", function () { if (Run.buyKey()) { msg = S.gotKey(run.keys); back(); } });
    on("#shop-remove", function () { pick = null; view = "remove"; draw(); });
    on("#shop-sell", function () { pick = null; view = "sell"; draw(); });
    on(".rchoice[data-sell]", function (b) { pick = Number(b.dataset.sell); draw(); });
    on("#reward-back", function () { view = "list"; pick = null; draw(); });
    on(".rchoice[data-m]", function (b) { pick = b.dataset.m; draw(); });
    if (view === "remove") bindEssRemove(box, next => { pick = next; draw(); });
    on("#ess-review", () => reviewEquipped(box, pick));
    on("#reward-ok", function () {
      if (view === "sell") { // 장비 팔기: 판 뒤에도 목록에 남는다
        const it = run.party.gear[pick], name = it && Gear.data(it.key).name, g = Run.sellGear(pick);
        if (g) GameAudio.fx("coin");
        msg = g ? G.sold(name, g) : ""; pick = null;
        if (!run.party.gear.length) view = "list";
        saveRun(); bg(); draw(); box.hidden = false; // 위쪽 바의 골드도 새로
        return;
      }
      const ok = view === "remove" ? Run.shopRemove(pick[0], pick[1]) : Run.buyEssence(idx, pick);
      if (ok) back(view === "remove" ? "coin" : "cashier"); else { msg = view === "remove" ? S.noGold : (pick === "inv" ? TEXT.party.invFull : S.noGold); draw(); }
    });
    on("#shop-refresh", function () { if (Run.refreshShop()) back("coin"); });
    on("#shop-leave", function () { if (town) { box.hidden = true; saveRun(); showTown(); return; } Run.leaveShop(); roomDone(box); });
  };
  draw();
  box.hidden = false;
}

// 이벤트방은 js/eventview.js (구현 42번)
