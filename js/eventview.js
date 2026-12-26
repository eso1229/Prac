// 이벤트방 화면 (구현 42번): 상황 글 + 선택지(조건이 안 되면 흐리게) → 대원 고르기(필요하면) → 결과 → 다음 장면·이벤트 전투·정수 고르기·방 끝
// 규칙은 js/runevent.js. 방을 끝내기 전까지는 다시 열린다 (끄고 이어하면 같은 장면)
function showEvent(devKey) {
  const e = RunEvent.start(devKey), T = TEXT.event;
  if (!e) return;
  if (e.battle) { eventBattle(); return; } // 이벤트 전투 도중에 끝냈다면 그 전투를 처음부터
  if (!e.key) { // 빈 방
    const box = roomPopup("<h3>" + TEXT.run.room.event + '</h3><div class="ex-line">' + T.emptyLine + '</div><button class="punequip" id="event-pass">' + T.emptyGo(EVENT_CONFIG.emptyFood) + "</button>");
    document.getElementById("event-pass").onclick = function () { Run.passEvent(); roomDone(box); };
    return;
  }
  eventScene();
}
// 선택지 미리보기: 확실한 거래는 결과를, 도박은 "무언가 일어난다" (events.md "미리 보여 주기")
function eventHint(c) {
  const T = TEXT.event;
  if (c.hint !== undefined) return c.hint;
  if (c.leave) return "";
  if (c.roll) return T.unknown;
  return (c.fx || []).map(function (f) { return T.hint[f.op] ? T.hint[f.op](f) : ""; }).filter(Boolean).join(", ");
}
// 미리보기에 이름이 나온 축복·저주 (옆에 [설명]을 붙인다). 미리보기에 이름이 없으면 숨긴다
function eventMarks(c) {
  if (c.leave || (c.roll && c.hint === undefined)) return [];
  const fx = (c.fx || []).concat.apply(c.fx || [], (c.roll || []).map(function (r) { return r.fx || []; }));
  return fx.filter(function (f) { return f.op === "mark" && (c.hint === undefined || c.hint.indexOf("'" + MARK_DATA[f.key].name + "'") >= 0); }).map(function (f) { return f.key; }); // 따로 쓴 미리보기는 이름이 적힌 것만
}
// 선택지 이름: 앞에 값과 조건 (도감도 같이 쓴다)
function eventLabel(c) {
  const T = TEXT.event;
  return (c.cost ? "[" + [c.cost.gold ? T.costGold(c.cost.gold) : "", c.cost.food ? T.costFood(c.cost.food) : "", c.cost.key ? T.costKey(c.cost.key) : "", c.cost.soul ? TEXT.level.soul + " " + c.cost.soul : ""].filter(Boolean).join(" · ") + "] " : "") +
    (c.need && c.need.members ? "[" + T.needMembers(c.need.members) + "] " : "") + (c.pick === "member" ? "[" + (c.pickNeed && c.pickNeed.stat ? T.needStat(c.pickNeed.stat, c.pickNeed.n) : c.pickNeed && c.pickNeed.epi ? TEXT.epi.need[c.pickNeed.epi] : c.pickNeed && c.pickNeed.has ? GAME_ESSENCES[c.pickNeed.has].name : T.oneMember) + "] " : "") + c.label;
}
// 대가가 있는 장면에서만 현재 잔액을 보여 준다. 확률 선택의 결과는 미리 밝히지 않는다.
function eventFunds() {
  const T = TEXT.run;
  return '<div class="ev-funds">' + resourceStrip(T.goldLabel + " " + run.gold, T.food + " " + run.food) + '</div>';
}
function eventSpends(c) {
  const spends = f => f.op === "foodPct" || f.op === "payBack" || (f.op === "gold" || f.op === "food") && f.n < 0;
  return c.cost?.gold || c.cost?.food || c.need?.gold || c.need?.food ||
    c.fx?.some(spends) || c.roll?.some(r => r.fx?.some(spends));
}
function eventScene() {
  const T = TEXT.event, d = RunEvent.data(RunEvent.node().event.key), sc = RunEvent.scene();
  const past = RunEvent.node().event.past;
  const reminder = past && GAME_EVENTS[past.from] ? '<div class="ev-recall">' + T.recall(GAME_EVENTS[past.from].name, past.label) + '</div>' : "";
  const box = roomPopup(eventArt(RunEvent.node().event.key) + '<h3 class="ev-title tone-' + d.tone + '">' + d.name + '</h3>' + reminder + eventText(RunEvent.fill(sc.text, { front: RunEvent.front(), pick: RunEvent.chosen(), deed: RunEvent.topDeed() })) +
    (sc.choices.some(eventSpends) ? eventFunds() : "") + sc.choices.map(function (c, i) {
      const why = RunEvent.why(c);
      if (c.gearKey) return Explain.row(essBtn("ev-choice", ' data-ev="' + i + '"', '<span class="g-' + GAME_EQUIPMENT[c.gearKey].grade + '">' + c.label + "</span>", G2line(c.gearKey), false), "gear", c.gearKey); // 장비 고르기 장면
      if (c.epiKey) return essBtn("ev-choice", ' data-ev="' + i + '"', epiName(EPITHETS[c.epiKey]), epiDesc(EPITHETS[c.epiKey]), false); // 수식어 고르기 장면
      const b = essBtn(c.leave ? "rest-go" : "ev-choice", ' data-ev="' + i + '"', eventLabel(c), why || eventHint(c), !!why), marks = eventMarks(c);
      const guest = (c.fx || []).find(f => f.op === "town" && f.key === "guest");
      if (guest) return Explain.row(b, "guest", guest.n);
      return marks.length ? Explain.row(b, "mark", marks.join(",")) : b;
    }).join(""));
  eventScroll(box);
  eventReveal(box.firstChild, run.inNode + "/" + RunEvent.node().event.key + "/" + (RunEvent.node().event.page || ""));
  box.querySelectorAll(".rchoice[data-ev]").forEach(function (b) {
    b.onclick = function () {
      const c = sc.choices[+b.dataset.ev];
      if (c.pick === "member") eventPickMember(+b.dataset.ev, c);
      else if (c.pick) eventPickThing(+b.dataset.ev, c, []);
      else eventResult(RunEvent.choose(+b.dataset.ev));
    };
  });
}
// 안내는 선택지 밖에 둔다. 마지막 줄에 닿아도 높이를 유지해서 스크롤이 튀지 않게 한다.
function eventScroll(box) {
  const pop = box.firstChild, art = pop.querySelector(".ev-art");
  const choices = Array.from(pop.querySelectorAll("[data-ev]"));
  const more = document.createElement("button");
  more.type = "button";
  more.className = "ev-more";
  box.appendChild(more);
  function countBelow() {
    const bottom = pop.getBoundingClientRect().bottom;
    return choices.filter(b => b.getBoundingClientRect().bottom > bottom + 1).length;
  }
  function update() {
    const count = countBelow();
    more.hidden = !count;
    if (count) more.textContent = "아래 선택지 " + count + "개 ↓";
  }
  function layout() {
    pop.classList.remove("ev-long");
    if (countBelow()) pop.classList.add("ev-long");
    update();
  }
  pop.onscroll = update;
  more.onclick = function () {
    if (pop.classList.contains("ev-reveal")) pop.click();
    pop.scrollTop += pop.clientHeight * .8;
  };
  if (art) {
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "ev-fold";
    art.before(toggle);
    toggle.appendChild(art);
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-label", "그림 접기");
    toggle.onclick = function () {
      toggle.setAttribute("aria-expanded", toggle.getAttribute("aria-expanded") === "false");
      toggle.setAttribute("aria-label", toggle.getAttribute("aria-expanded") === "true" ? "그림 접기" : "그림 펼치기");
      layout();
    };
    art.onload = layout;
  }
  const observer = new ResizeObserver(function () {
    if (!pop.isConnected) observer.disconnect();
    else if (pop.clientHeight) layout();
  });
  observer.observe(pop);
  layout();
}
// 원래 문단 단위로 등장하되, 문장 끝의 닫는 따옴표와 대사 태그 뒤에서 줄을 바꾼다.
function sentenceLines(text) {
  return text.replace(/([.!?…]+(?:[”’」』)]|<\/span>)*)[ \t]+(?=\S)/g, "$1<br>");
}
function eventText(t) {
  return '<div class="ev-text">' + t.split("<br>").map(function (line) {
    const html = sentenceLines(Explain.dialogue(line));
    return '<div class="ev-ln">' + html + '</div>';
  }).join("") + '</div>';
}
// 글이 한 줄씩 나타나고 그다음 선택지가 보인다 (U64). 보이는 동안 아무 곳이나 누르면 바로 전부. 이미 본 장면(id)은 바로 보인다
let eventShown = "";
function eventReveal(pop, id) {
  if (BattleFx.instant || eventShown === id) return;
  eventShown = id;
  const parts = Array.from(pop.querySelectorAll(".ev-ln")), n = parts.length, step = 550 / Settings.get("speed");
  parts.forEach(function (x, i) { x.style.animationDelay = i * step + "ms"; });
  pop.querySelectorAll(".rchoice, .ex-see").forEach(function (x) { x.style.animationDelay = n * step + "ms"; });
  pop.classList.add("ev-reveal");
  const all = function () { pop.classList.remove("ev-reveal"); };
  const timer = setTimeout(all, n * step + 500);
  pop.addEventListener("click", function (ev) {
    if (!pop.classList.contains("ev-reveal")) return;
    ev.stopPropagation(); ev.preventDefault(); clearTimeout(timer); all();
  }, true);
}
// 대원 1명 고르기 (피를 바친다 등): 살아 있는 대원 버튼 + 뒤로. 정수를 잃는 선택은 고른 뒤 [확인] (U71). pick = 고른 대원 키
function eventPickMember(i, c, pick) {
  const T = TEXT.event, epi = (c.fx || []).some(function (f) { return /^epi/.test(f.op); }), ask = (c.fx || []).some(function (f) { return f.op === "remove" || f.op === "loseEss"; });
  const box = roomPopup("<h3>" + c.label + "</h3>" + (eventSpends(c) ? eventFunds() : "") + '<div class="ptrait">' + T.pickMember + "</div>" +
    run.party.members.map(function (m) { const ok = RunEvent.memberOk(c, m), has = Mark.list(m).map(function (it) { return it.key; }), b = essBtn(pick === m.key ? "ev-on" : "", ' data-m="' + m.key + '"', Party.fullName(m) + ' <em class="rkind">' + m.hp + "/" + m.maxHp + "</em>", (ok ? "" : T.noTarget) + (epi && Epithet.of(m) ? (ok ? "" : "<br>") + epiDesc(Epithet.of(m)) : ok ? markLine(m) : ""), !ok); return has.length ? Explain.row(b, "mark", has.join(",")) : b; }).join("") +
    (ask ? '<div class="ptrait">' + eventHint(c) + '</div><button class="punequip" id="ev-pick-ok"' + (pick ? "" : " disabled") + ">" + TEXT.event.pickSure + "</button>" : "") +
    essBtn("rest-go", ' id="ev-back"', TEXT.run.back));
  box.querySelectorAll(".rchoice[data-m]").forEach(function (b) { b.onclick = function () { if (ask) eventPickMember(i, c, b.dataset.m); else eventResult(RunEvent.choose(i, b.dataset.m)); }; });
  if (ask) document.getElementById("ev-pick-ok").onclick = function () { eventResult(RunEvent.choose(i, pick)); };
  document.getElementById("ev-back").onclick = eventScene;
}
// 정수·장비 고르기 (화덕·거래상·메아리 등): 대상 버튼을 눌러 고르고, n개가 되면 [확인] (되돌릴 수 없어서 1개도 확인한다, U71). sel = 지금 고른 ref 목록
function eventPickThing(i, c, sel, member) {
  const T = TEXT.event, need = c.pick.n || 1, list = RunEvent.targets(c.pick);
  // 정수를 내주는 이벤트에서도 대원별로 표시한다. 두 개를 바칠 때는 대원을 바꿔도 선택을 유지한다.
  const grouped = list.some(x => x.e && x.m) && (c.fx || []).some(f => f.op === "remove" || f.op === "sell");
  const owner = x => x.m ? x.m.key : "inv";
  const active = member || (grouped && owner(list[0]));
  const visible = grouped ? list.filter(x => owner(x) === active) : list;
  const label = function (x) {
    if (x.it) return '<span class="g-' + GAME_EQUIPMENT[x.it.key].grade + '">' + GAME_EQUIPMENT[x.it.key].name + (x.it.lv ? "+" + x.it.lv : "") + "</span>";
    const d = GAME_ESSENCES[x.e.key];
    return '<span class="g-' + d.grade + '">' + d.name + (x.e.lv ? "+" + x.e.lv : "") + "</span>";
  };
  const box = roomPopup("<h3>" + c.label + "</h3>" + (eventSpends(c) ? eventFunds() : "") + '<div class="ptrait">' + (c.pick.gear ? T.pickGear : T.pickEss(need)) + "</div>" +
    (grouped ? essRoster(active, list.some(x => !x.m)) : "") +
    (!visible.length ? '<div class="cempty">' + TEXT.run.noEquipped + '</div>' : '') +
    visible.map(function (x) {
      const sell = x.e && (c.fx || []).some(function (f) { return f.op === "sell"; }) ? " · " + T.gold(Math.floor(SHOP_CONFIG.essPrice[GAME_ESSENCES[x.e.key].grade] * EVENT_CONFIG.sellPct / 100)) : "";
      const on = sel.indexOf(x.ref) >= 0, sub = (x.m ? Party.fullName(x.m) : T.invLabel) + (x.e && c.pick.up ? " · " + EssUp.next(x.e) : "") + sell;
      const b = essBtn(on ? "ev-on" : "", ' data-ref="' + x.ref + '"', (on ? "✓ " : "") + label(x), sub);
      return x.e ? essRow(b, x.e, x.m ? x.m.key : null) : Explain.row(b, "gear", x.it.key + ":" + (x.it.lv || 0));
    }).join("") +
    (grouped && need > 1 ? list.filter(x => sel.includes(x.ref)).map(x =>
      '<div class="roster-name">' + (x.m ? x.m.name : T.invLabel) + ' · ' + label(x) + '</div>').join("") : "") +
    '<div class="ptrait">' + eventHint(c) + '</div><button class="punequip" id="ev-pick-ok"' + (sel.length === need ? "" : " disabled") + ">" + (need > 1 ? T.pickOk(sel.length, need) : T.pickSure) + "</button>" +
    essBtn("rest-go", ' id="ev-back"', TEXT.run.back));
  if (grouped) bindRoster(box, key => eventPickThing(i, c, need > 1 ? sel : [], key));
  box.querySelectorAll(".rchoice[data-ref]").forEach(function (b) {
    b.onclick = function () {
      const r = b.dataset.ref;
      const next = sel.indexOf(r) >= 0 ? sel.filter(function (x) { return x !== r; }) : need === 1 ? [r] : sel.length < need ? sel.concat([r]) : sel;
      eventPickThing(i, c, next, active);
    };
  });
  document.getElementById("ev-pick-ok").onclick = function () { eventResult(RunEvent.choose(i, sel)); };
  document.getElementById("ev-back").onclick = eventScene;
}
// 결과: 글 + 바뀐 것들 + [계속]
function eventResult(out) {
  if (!out) return;
  saveRun();
  if (gearOverflow(function () { eventResult(out); })) return;
  showMap();
  if (out.done && !out.text && !out.lines.length && !out.reward) { document.getElementById("result").hidden = true; return; } // 떠난다
  const box = roomPopup((out.text ? eventText(out.text) : "") + (out.lines.length ? '<div class="ev-lines">' + out.lines.map(function (l) { return "<div>" + Explain.names(l) + "</div>"; }).join("") + "</div>" : "") +
    '<button class="punequip" id="ev-go">' + (out.battle ? TEXT.event.toBattle : TEXT.run.go) + "</button>");
  document.getElementById("ev-go").onclick = function () {
    if (out.battle) eventBattle();
    else if (run.pendingReward) showReward();
    else if (out.next) eventScene();
    else { box.hidden = true; showMap(); }
  };
}
// 이벤트 전투: 이기면 보상 창(일반 전투와 같다) → 다음 장면이 있으면 이벤트로 돌아온다 (showReward의 끝에서 startNode)
function eventBattle() {
  BattleView.open(RunEvent.battleSetup(), Run.battleSeed(), onBattleEnd, settleBattle);
}
// 대원의 각인 한 줄 (축복은 초록, 저주는 보라): 이름(남은 지속)
// 수식어: 색으로 긍정·중립·부정을 나눈 이름, 특성 한 줄 (버튼 안에 쓰는 글이라 키워드를 누를 수 없게 그대로 둔다)
function epiName(d) { return '<span class="epi-' + d.type + '">' + d.name + "</span>"; }
function epiDesc(d) { return d.desc; }
// 대원 이름: 수식어를 누르면 그 특성이 보인다
function epiFull(m) { const k = Epithet.keyOf(m.title); return k ? '<span class="epi-' + EPITHETS[k].type + ' epi-tap" data-i="epi:' + k + '">' + m.title + "</span> " + m.name : Party.fullName(m); }
function markLine(m) {
  return Mark.list(m).map(function (it) { const d = Mark.data(it.key); return '<span class="mk-' + d.type + '" data-i="mark:' + it.key + '">' + signArt(it.key, true) + d.name + "(" + TEXT.event.dur(it.left) + ")</span>"; }).join(" ");
}
