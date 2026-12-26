// 전투가 끝난 뒤 화면: 승리(골드 + 정수 후보 3개 중 1개·넘기기, 엘리트·보스는 제거) / 패배(런 끝) / 마지막 보스 클리어. 규칙은 js/run.js

// 결과 창을 띄우기 전에 원정 종료 또는 미수령 보상까지 저장한다.
function settleBattle(st) {
  const r = Run.afterBattle(st);
  saveRun();
  return r;
}

// 닫기는 정산된 결과를 보여주기만 한다. 화면 시험은 전투 창을 거치지 않고 직접 부르기도 한다.
function onBattleEnd(st, outcome) {
  const r = outcome || settleBattle(st);
  if (r.nextBattle || r.result === "wearer") return startNode(run.inNode);
  if (r.result === "win") GameAudio.fx("gain");
  const died = (r.dead.length ? TEXT.party.died(r.dead.map(Party.fullName).join(", ")) : "") +
    (r.care && r.care.total ? (r.dead.length ? "<br>" : "") + TEXT.run.care(r.care.pct, r.care.total) : "");
  if (r.result === "win" && r.actClear) { showTown(); showReward(actNote(r.actClear) + (died ? "<br>" + died : "")); } // 막 돌파: 보스 보상을 받고 마을로
  else if (r.result === "win") { showMap(); showReward(died); }
  else showRunOver(r.result, died);
}

// ---- 정수 창 공용 조각 (보상 창·방랑 상인이 함께 쓴다) ----
function essBtn(cls, attrs, label, small, off) {
  return '<button class="rchoice ' + cls + '"' + attrs + (off ? " disabled" : "") + ">" + label + (small ? "<small>" + small + "</small>" : "") + "</button>";
}
// 정수 버튼 옆의 [카드 보기] (2026-12-23): 고르기 전에 특성과 카드 설명을 본다. 버튼이 흐려도(골드 부족 등) 볼 수 있다. e = { key, lv }, memberKey = 그 대원 스탯으로
function essRow(btnHtml, e, memberKey) {
  return '<div class="ess-row">' + btnHtml + '<button class="ess-see" type="button" data-see="' + e.key + '" data-lv="' + (e.lv || 0) + '"' + (memberKey ? ' data-who="' + memberKey + '"' : "") + ">" + TEXT.run.seeCards + "</button></div>";
}
function showEssCards(e, memberKey) {
  const d = GAME_ESSENCES[e.key], m = memberKey ? Party.member(run.party, memberKey) : null, old = document.getElementById("ess-pop"), el = document.createElement("div");
  if (old) old.remove();
  el.id = "ess-pop";
  el.className = "relic-pop";
  el.innerHTML = '<div class="popup ci-box"><h3><span class="g-' + d.grade + '">' + d.name + (e.lv ? "+" + e.lv : "") + "</span> <small>" + TEXT.grade[d.grade] + " · " + (m ? Party.fullName(m) : TEXT.party.baseStats) + "</small></h3>" +
    CardInfo.essLines(e, CardInfo.unitOf(run.party, m)).map(function (l) { return "<div>" + l + "</div>"; }).join("") +
    '<div class="ess-close"><button class="rchoice rest-go">' + TEXT.party.close + "</button></div></div>";
  el.onclick = function () { el.remove(); };
  document.getElementById("result").appendChild(el); // 창이 바뀌면 함께 사라진다
}
document.addEventListener("click", function (ev) {
  const b = ev.target.closest && ev.target.closest(".ess-see");
  if (b) showEssCards({ key: b.dataset.see, lv: +b.dataset.lv }, b.dataset.who || null);
});
// 정산과 상점에서 공유하는 자원 띠, 정수 정보판
function resourceStrip(gold, food, soul) {
  return '<div class="rgold resource-strip">' + [gold, food, soul].map((v, i) =>
    v ? '<span class="' + ["rb-gold", "rb-food", "rb-gold rb-soul"][i] + '">' + v + '</span>' : '').join("") + '</div>';
}
function essOffer(k, attrs, { priceTag = "", off } = {}) {
  const d = GAME_ESSENCES[k], grade = TEXT.grade[d.grade];
  const tag = (GAME_ENEMIES[k] ? TEXT.run.monster : TEXT.run.common) + ' · <b>' + grade + '</b>';
  const title = '<span class="offer-title">' + itemArt("ess", k) + '<span class="g-' + d.grade + '">' + d.name + '</span>' +
    '<span class="offer-meta"><em class="rkind">' + tag + '</em>' + priceTag + '</span></span>';
  const info = '<span class="offer-cards">' + TEXT.party.cardList(d.cards) + '</span>';
  return essRow(essBtn((!priceTag ? "rflip " : "") + "ess-offer g-" + d.grade, attrs, title, info, off), { key: k });
}
// 전투 보상과 상점 모두 카드명과 장수를 한 줄에 표시한다. 넘치는 줄만 실제 폭에 맞춘다.
function fitOfferCards() {
  const rows = Array.from(document.querySelectorAll("#result:not([hidden]) .offer-cards"));
  rows.forEach(row => { row.style.fontSize = ""; });
  const sizes = rows.map(row => {
    const width = row.clientWidth, full = row.scrollWidth;
    return width && full > width ? (width - 1) / full : 1;
  });
  rows.forEach((row, i) => { if (sizes[i] < 1) row.style.fontSize = sizes[i] + "em"; });
}
window.addEventListener("resize", fitOfferCards);
document.fonts?.addEventListener("loadingdone", fitOfferCards);

function essName(k) { const d = GAME_ESSENCES[k]; return itemArt("ess", k) + '<span class="g-' + d.grade + '">' + d.name + "</span>"; }
// 받을 대원 고르기 (U62): 대원 버튼(미리보기, 안 되는 이유) + 보유 칸 + 확인(#reward-ok) + 뒤로(#reward-back). pick = 고른 대원 키 또는 "inv"
function essMemberView(key, pick, okLabel) {
  const T = TEXT.run, P = TEXT.party, party = run.party, inv = T.toInv(party.inv.length, GAME_RULES.essInvMax);
  return '<div class="ess-head">' + essRow("<h3>" + essName(key) + "</h3>", { key: key }, Party.member(party, pick) ? pick : null) + '</div>' + essReviewBar(T.pickMember) +
    party.members.map(function (m) {
      const why = Party.blockFor(m, key), pv = why ? null : Party.equipPreview(party, m.key, key);
      return essBtn(pick === m.key ? "sel" : "", ' data-m="' + m.key + '"', partyPortrait(m.name) + Party.fullName(m) + ' <em class="rkind">' + T.slots(m.essences.length, Level.slots(m)) + "</em>", why || P.equipChange(pv), !!why);
    }).join("") +
    essBtn("rest-go" + (pick === "inv" ? " sel" : ""), ' data-m="inv"', inv, null, party.inv.length >= GAME_RULES.essInvMax) +
    (pick && pick !== "inv" ? PartyView.deckPreview(party, pick, { key: key, lv: 0 }) :
      pick === "inv" ? '<div class="ptrait">' + P.burnValue(Level.burnValue({ key: key, lv: 0 })) + '</div>' : "") +
    (pick ? '<button class="punequip" id="reward-ok">' + (okLabel || (pick === "inv" ? inv : T.equipOk)) + "</button>" : "") +
    essBtn("rest-go", ' id="reward-back"', T.back);
}
// 정수 현황과 제거 창은 정비와 같은 순서로 대원을 표시한다. 보유 칸은 해당 이벤트에서만 연다.
function essRoster(active, inventory) {
  const tabs = run.party.members.map(m =>
    '<button type="button" data-roster="' + m.key + '" aria-pressed="' + (m.key === active) + '">' +
    partyPortrait(m.name) + '<b>' + m.name + '</b><small>' + m.essences.length + '/' + Level.slots(m) + '</small></button>');
  if (inventory) tabs.push('<button type="button" data-roster="inv" aria-pressed="' + (active === "inv") + '">' +
    TEXT.event.invLabel + '<small>' + run.party.inv.length + '</small></button>');
  return '<div class="ess-roster">' + tabs.join("") + '</div>';
}
function rosterMember(key) {
  const p = run.party;
  return Party.member(p, key) || p.members.find(m => m.essences.length) || p.members[0];
}
function bindRoster(box, change) {
  box.querySelectorAll("[data-roster]").forEach(b => {
    b.onclick = () => { if (b.getAttribute("aria-pressed") !== "true") change(b.dataset.roster); };
  });
}
function essReviewBar(label) {
  return '<div class="reward-pick review-bar"><span class="ptrait">' + label + '</span><button type="button" id="ess-review">' +
    TEXT.run.review + '</button></div>';
}
// 기존 보상 창은 숨기기만 한다. 돌아올 때 선택·스크롤·공동묘지의 남은 보상 횟수를 그대로 둔다.
function reviewEquipped(box, key) {
  const origin = box.querySelector(".popup"), y = origin.scrollTop, T = TEXT.run;
  const panel = document.createElement("div");
  panel.className = "popup reward ess-review";
  origin.hidden = true;
  box.appendChild(panel);
  function draw(active) {
    const m = rosterMember(active);
    panel.innerHTML = '<h3>' + T.review + '</h3>' + essRoster(m.key) +
      '<div class="roster-name">' + Party.fullName(m) + '</div><div class="roster-list">' +
      (m.essences.map((e, i) => {
        const trait = EssUp.trait(e);
        return '<button type="button" class="rchoice owned-ess" data-owned="' + i + '">' +
          essName(e.key) + (e.lv ? ' +' + e.lv : '') + '<small>' + (trait?.name || TEXT.party.cardList(EssUp.cards(e))) + '</small></button>';
      }).join("") || '<div class="cempty">' + T.noEquipped + '</div>') +
      '</div>' + essBtn("rest-go", ' id="ess-return"', T.reviewBack);
    bindRoster(panel, draw);
    panel.querySelectorAll("[data-owned]").forEach(b => {
      b.onclick = () => showEssCards(m.essences[+b.dataset.owned], m.key);
    });
    panel.querySelector("#ess-return").onclick = () => {
      panel.remove();
      origin.hidden = false;
      fitOfferCards();
      origin.scrollTop = y;
    };
  }
  draw(key);
}

// 제거할 정수 고르기. [대원 키]는 대원만 선택한 상태라 확인 버튼을 열지 않는다.
function essRemoveView(pick, okLabel, price, backLabel) {
  const T = TEXT.run, m = rosterMember(pick?.[0]);
  const selected = pick && m.essences[pick[1]];
  const rows = m.essences.map((e, i) => {
    const label = essName(e.key) + (e.lv ? ' +' + e.lv : '') +
      (price ? ' <em class="rkind">' + price(e.key) + '</em>' : '');
    return essRow(essBtn(pick?.[1] === i ? "sel" : "", ' data-rm="' + m.key + '" data-i="' + i + '"',
      label, TEXT.party.cardList(EssUp.cards(e))), e, m.key);
  });
  return '<h3>' + T.removeTitle + '</h3>' + essRoster(m.key) +
    '<div class="roster-name">' + Party.fullName(m) + '</div><div class="roster-list">' +
    (rows.join("") || '<div class="cempty">' + T.noEquipped + '</div>') + '</div>' +
    (selected ? '<div class="roster-confirm">' + T.removeText(GAME_ESSENCES[selected.key].name) + '</div><button class="punequip" id="reward-ok">' + okLabel + '</button>' : '') +
    essBtn("rest-go", ' id="reward-back"', backLabel || T.back);
}
function bindEssRemove(box, choose) {
  bindRoster(box, key => choose([key]));
  box.querySelector("[data-rm].sel")?.scrollIntoView({block:"nearest"});
  box.querySelectorAll(".rchoice[data-rm]").forEach(b => {
    b.onclick = () => choose([b.dataset.rm, Number(b.dataset.i)]);
  });
}
// 보상 창 (U61·U62): 후보 3개 → 받을 대원 고르기(미리보기) → 장착. 엘리트·보스는 후보 대신 정수 제거
function showReward(note) {
  if (gearOverflow(function () { showReward(note); })) return;
  const box = document.getElementById("result"), T = TEXT.run, P = TEXT.party, R = run.pendingReward;
  if (R.src === "remnant") {
    box.innerHTML = '<div class="popup room"><h3>' + TEXT.map.remnantWin + '</h3>' +
      (note ? '<div class="ptrait">' + note + '</div>' : '') + '<div class="rgold">' + TEXT.event.gold(R.gold + R.loot) +
      '</div><button class="punequip" id="remnant-ok">' + T.go + '</button></div>';
    box.hidden = false;
    document.getElementById("remnant-ok").onclick = function () {
      Run.takeReward(); saveRun(); box.hidden = true; showMap();
    };
    return;
  }
  let view = "list", key = null, pick = null; // pick = 고른 대원 키 또는 [대원 키, 정수 번호]
  const btn = essBtn;
  const draw = function () {
    let h = "";
    if (view === "list") {
      h = (R.src === "chest" ? placeArt("opened") : "") + "<h3>" + (R.src === "chest" ? T.chestEssTitle : R.src === "event" ? TEXT.event.essTitle : R.picks ? T.graveTitle : T.winTitle) + "</h3>" + (note ? '<div class="ptrait">' + note + "</div>" : "") +
        (R.keepAct ? '<h3>' + KeepView.icon(R.keepAct) + EVENT_CONFIG.keep.rooms[R.keepAct].name + '</h3>' : "") +
        (R.ev ? '<div class="ev-lines">' + R.ev.map(function (l) { return "<div>" + Explain.names(l) + "</div>"; }).join("") + "</div>" : "") +
        (R.gold || R.loot ? resourceStrip(T.gold(R.gold, R.loot), R.food && T.gotFood(R.food), R.soul && TEXT.level.got(R.soul)) : "") +
        RelicView.gotHtml(R.relic) +
        [R.firstGear, R.gear].filter(Boolean).map(function (g) {
          const d = Gear.data(g.key);
          return '<div class="rgold rgear">' + TEXT.gear.drop(Explain.names('<span class="g-' + d.grade + '">' + d.name + "</span>"), g.got) + "</div>";
        }).join("") + essReviewBar(R.picks ? T.gravePick(R.picks) : T.rewardPick) +
        '<div class="reward-list">' + R.choices.map(k => essOffer(k, ' data-id="' + k + '"')).join("") + "</div>" +
        (R.remove ? btn("rest-go", ' id="reward-remove"', T.removeBtn) : "") + btn("rest-go", ' id="reward-skip"', R.picks ? T.graveSkip : T.skip);
    } else if (view === "member") h = essMemberView(key, pick);
    else if (view === "skip") h = "<h3>" + T.skipTitle + '</h3><div class="ptrait">' + T.skipAsk + '</div><button class="punequip" id="reward-skip-ok">' + T.skipOk + "</button>" + btn("rest-go", ' id="reward-back"', T.back);
    else h = essRemoveView(pick, T.removeOk);
    box.innerHTML = '<div class="popup reward">' + h + '<div class="cnotice" id="reward-msg"></div></div>';
    box.hidden = false;
    if (view === "list") fitOfferCards();
    wire();
  };
  const finish = function () { saveRun(); box.hidden = true; if (run.town) { showTown(); return; } showMap(); if (run.inNode && !run.over) startNode(run.inNode); }; // 보스 보상 뒤에는 마을로 // 이벤트가 이어지면 (이벤트 전투 뒤 장면) 그 방으로
  const wire = function () {
    const on = function (sel, f) { box.querySelectorAll(sel).forEach(function (b) { b.onclick = function () { f(b); }; }); };
    on(".rchoice[data-id]", function (b) { key = b.dataset.id; pick = null; view = "member"; draw(); });
    on("#reward-skip", function () { view = "skip"; draw(); }); // 실수로 넘기지 않게 한 번 묻는다
    on("#reward-skip-ok", function () { Run.takeReward(null); finish(); });
    on("#reward-remove", function () { pick = null; view = "remove"; draw(); });
    on("#reward-back", function () { pick = null; view = "list"; draw(); });
    on(".rchoice[data-m]", function (b) { pick = b.dataset.m; draw(); });
    if (view === "remove") bindEssRemove(box, next => { pick = next; draw(); });
    on("#ess-review", () => reviewEquipped(box, pick));
    on("#reward-ok", function () {
      const ok = view === "remove" ? Run.removeReward(pick[0], pick[1]) : Run.takeReward(key, pick);
      if (ok && view !== "remove") GameAudio.fx(pick === "inv" ? "gain" : "equip");
      if (ok && run.pendingReward) { saveRun(); pick = key = null; view = "list"; draw(); }
      else if (ok) finish(); else document.getElementById("reward-msg").textContent = P.invFull;
    });
  };
  draw();
}

// 원정 기록 (U66): 도달한 막, 지나온 방, 쓰러뜨린 적, 이긴 전투, 가장 많이 쓴 카드, 잃은 대원, 실패 원인(실패일 때)
function recordHtml(lose) {
  const R = Run.record(), T = TEXT.run.rec, row = function (k, v) { return '<div class="rec-row"><span>' + k + "</span><b>" + v + "</b></div>"; };
  const where = R.cause === "hunger" ? T.hunger : R.cause ? T.fell(R.act + "막 " + TEXT.run.room[R.cause]) : null;
  return '<div class="rec"><div class="shop-h">' + T.title + "</div>" + row(T.act, R.act + "막") + row(T.rooms, R.rooms) + row(T.kills, R.kills) + row(T.wins, R.wins) +
    (run.keep ? row(TEXT.keep.label, run.keep.length + "/4") : "") + (run.ending === "fallen" ? row(TEXT.wearer.last, TEXT.wearer.lost) : "") + row(T.top, R.top ? GAME_CARDS[R.top[0]].name + " · " + T.times(R.top[1]) : T.none) + row(T.lost, R.lost.length ? R.lost.join(", ") : T.none) +
    (lose && where ? row(T.cause, where) : "") + "</div>";
}
// 막 돌파 (보스를 이기고 다음 막이 있을 때): 기록을 보여 주고 [계속] → 보스 보상. 마을이 생기면(47번) 마을로 간다
// 막 돌파 한 줄 (보스 보상 창 위에)
function actNote(act) { return "<b>" + TEXT.run.actTitle(act) + "</b> · " + TEXT.run.actText(Run.bossName(act)) + "<br>" + TEXT.run.actSum(Run.actRecord()); }
function showRunOver(kind, note) {
  GameAudio.scene("title");
  const box = document.getElementById("result"), T = TEXT.run, clear = kind === "clear";
  const dawn = clear && run.ending === "true";
  showTitle();
  box.innerHTML = '<div class="popup room">' + (clear ? placeArt(dawn ? "daybreak" : "kingGrave") : "") + '<h3>' + (clear ? T.clearTitle : T.loseTitle) + "</h3>" + (note ? '<div class="ptrait">' + note + "</div>" : "") +
    (clear ? '<div class="epilogue">' + (dawn ? WEARER.lastLine + "<br>" + TEXT.wearer.ending : T.clearText) : '<div class="ptrait">' + T.loseText) + "</div>" + recordHtml(!clear) + '<button class="punequip" id="new-run-btn">' + T.again + "</button></div>";
  box.hidden = false;
  document.getElementById("new-run-btn").onclick = function () { box.hidden = true; startNewRun(); };
}
