// 전투가 끝난 뒤 화면: 승리(정수 보상 3개 중 1개) / 패배(런 끝) / 마지막 보스 클리어. 규칙은 js/run.js
// (26번에서 골드·넘기기 규칙을 갖춘 보상 화면으로 바뀐다)

// BattleView 결과 창의 [닫기]에서 부른다
function onBattleEnd(st) {
  const r = Run.afterBattle(st);
  saveRun();
  const died = (r.dead.length ? TEXT.party.died(r.dead.map(Party.fullName).join(", ")) : "") +
    (r.care && r.care.total ? (r.dead.length ? "<br>" : "") + TEXT.run.care(r.care.pct, r.care.total) : "");
  if (r.result === "win") { showMap(); showReward(died); }
  else showRunOver(r.result, died);
}

function showReward(note) {
  const box = document.getElementById("result"), T = TEXT.run;
  const items = run.pendingReward.map(function (k) {
    const d = GAME_ESSENCES[k];
    return '<button class="rchoice" data-id="' + k + '"><span class="g-' + d.grade + '">' + d.name + "</span> <small>" + TEXT.grade[d.grade] + " · " + TEXT.party.cardList(d.cards) + "</small></button>";
  }).join("");
  box.innerHTML = '<div class="popup"><h3>' + T.winTitle + "</h3>" + (note ? '<div class="ptrait">' + note + "</div>" : "") +
    '<div class="ptrait">' + T.rewardPick + "</div>" + items + '<button class="rchoice rest-go" id="reward-skip">' + T.skip + "</button>" +
    '<div class="cnotice" id="reward-msg"></div></div>';
  box.hidden = false;
  const done = function (key) {
    if (!Run.takeReward(key)) { document.getElementById("reward-msg").textContent = TEXT.party.invFull; return; }
    saveRun();
    box.hidden = true;
    showMap();
  };
  box.querySelectorAll(".rchoice[data-id]").forEach(function (b) { b.onclick = function () { done(b.dataset.id); }; });
  document.getElementById("reward-skip").onclick = function () { done(null); };
}

function showRunOver(kind, note) {
  const box = document.getElementById("result"), T = TEXT.run, clear = kind === "clear";
  showTitle();
  box.innerHTML = '<div class="popup"><h3>' + (clear ? T.clearTitle : T.loseTitle) + "</h3>" + (note ? '<div class="ptrait">' + note + "</div>" : "") +
    '<div class="ptrait">' + (clear ? T.clearText : T.loseText) + '</div><button class="punequip" id="new-run-btn">' + T.again + "</button></div>";
  box.hidden = false;
  document.getElementById("new-run-btn").onclick = function () { box.hidden = true; startNewRun(); };
}
