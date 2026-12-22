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
function eventScene() {
  const T = TEXT.event, d = RunEvent.data(RunEvent.node().event.key), sc = RunEvent.scene();
  const box = roomPopup('<h3 class="ev-title tone-' + d.tone + '">' + d.name + '</h3><div class="ev-text">' + sc.text + "</div>" +
    sc.choices.map(function (c, i) {
      const why = RunEvent.why(c), cost = c.cost ? "[" + [c.cost.gold ? T.costGold(c.cost.gold) : "", c.cost.food ? T.costFood(c.cost.food) : ""].filter(Boolean).join(" · ") + "] " : "";
      const need = c.need && c.need.members ? "[" + T.needMembers(c.need.members) + "] " : "", pick = c.pick === "member" ? "[" + T.oneMember + "] " : "";
      return essBtn(c.leave ? "rest-go" : "ev-choice", ' data-ev="' + i + '"', cost + need + pick + c.label, why || eventHint(c), !!why);
    }).join(""));
  box.querySelectorAll(".rchoice[data-ev]").forEach(function (b) {
    b.onclick = function () {
      const c = sc.choices[+b.dataset.ev];
      if (c.pick === "member") eventPickMember(+b.dataset.ev, c); else eventResult(RunEvent.choose(+b.dataset.ev));
    };
  });
}
// 대원 1명 고르기 (피를 바친다 등): 살아 있는 대원 버튼 + 뒤로
function eventPickMember(i, c) {
  const T = TEXT.event;
  const box = roomPopup("<h3>" + c.label + '</h3><div class="ptrait">' + T.pickMember + "</div>" +
    run.party.members.map(function (m) { return essBtn("", ' data-m="' + m.key + '"', Party.fullName(m) + ' <em class="rkind">' + m.hp + "/" + m.maxHp + "</em>", markLine(m)); }).join("") +
    essBtn("rest-go", ' id="ev-back"', TEXT.run.back));
  box.querySelectorAll(".rchoice[data-m]").forEach(function (b) { b.onclick = function () { eventResult(RunEvent.choose(i, b.dataset.m)); }; });
  document.getElementById("ev-back").onclick = eventScene;
}
// 결과: 글 + 바뀐 것들 + [계속]
function eventResult(out) {
  if (!out) return;
  saveRun();
  showMap();
  if (out.done && !out.text && !out.lines.length && !out.reward) { document.getElementById("result").hidden = true; return; } // 떠난다
  const box = roomPopup((out.text ? '<div class="ev-text">' + out.text + "</div>" : "") + (out.lines.length ? '<div class="ev-lines">' + out.lines.map(function (l) { return "<div>" + l + "</div>"; }).join("") + "</div>" : "") +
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
  BattleView.open(RunEvent.battleSetup(), Run.battleSeed(), onBattleEnd);
}
// 대원의 각인 한 줄 (축복은 초록, 저주는 보라): 이름(남은 지속)
function markLine(m) {
  return Mark.list(m).map(function (it) { const d = Mark.data(it.key); return '<span class="mk-' + d.type + '">' + d.name + "(" + TEXT.event.dur(it.left) + ")</span>"; }).join(" ");
}
