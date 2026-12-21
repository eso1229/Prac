// 전투가 끝난 뒤 화면: 승리(골드 + 정수 후보 3개 중 1개·넘기기, 엘리트·보스는 제거) / 패배(런 끝) / 마지막 보스 클리어. 규칙은 js/run.js

// BattleView 결과 창의 [닫기]에서 부른다
function onBattleEnd(st) {
  const r = Run.afterBattle(st);
  saveRun();
  const died = (r.dead.length ? TEXT.party.died(r.dead.map(Party.fullName).join(", ")) : "") +
    (r.care && r.care.total ? (r.dead.length ? "<br>" : "") + TEXT.run.care(r.care.pct, r.care.total) : "");
  if (r.result === "win") { showMap(); showReward(died); }
  else showRunOver(r.result, died);
}

// 보상 창 (U61·U62): 후보 3개 → 받을 대원 고르기(미리보기) → 장착. 엘리트·보스는 후보 대신 정수 제거
function showReward(note) {
  const box = document.getElementById("result"), T = TEXT.run, P = TEXT.party, R = run.pendingReward, party = run.party;
  let view = "list", key = null, pick = null; // pick = 고른 대원 키 또는 [대원 키, 정수 번호]
  const btn = function (cls, attrs, label, small, off) {
    return '<button class="rchoice ' + cls + '"' + attrs + (off ? " disabled" : "") + ">" + label + (small ? "<small>" + small + "</small>" : "") + "</button>";
  };
  const essName = function (k) { const d = GAME_ESSENCES[k]; return '<span class="g-' + d.grade + '">' + d.name + "</span>"; };
  const draw = function () {
    let h = "";
    if (view === "list") {
      h = "<h3>" + (R.src === "chest" ? T.chestEssTitle : T.winTitle) + "</h3>" + (note ? '<div class="ptrait">' + note + "</div>" : "") +
        (R.gold || R.loot ? '<div class="rgold">' + T.gold(R.gold, R.loot) + "</div>" : "") + '<div class="ptrait">' + T.rewardPick + "</div>" +
        R.choices.map(function (k, i) {
          const d = GAME_ESSENCES[k];
          return btn("rflip g-" + d.grade, ' data-id="' + k + '" style="animation-delay:' + i * 0.15 + 's"', essName(k) + ' <em class="rkind">' + (GAME_ENEMIES[k] ? T.monster : T.common) + "</em>",
            TEXT.grade[d.grade] + " · " + d.trait.name + " · " + P.cardList(d.cards));
        }).join("") +
        (R.remove ? btn("rest-go", ' id="reward-remove"', T.removeBtn) : "") + btn("rest-go", ' id="reward-skip"', T.skip);
    } else if (view === "member") {
      h = "<h3>" + essName(key) + '</h3><div class="ptrait">' + T.pickMember + "</div>" +
        party.members.map(function (m) {
          const why = Party.blockFor(m, key), pv = why ? null : Party.equipPreview(party, m.key, key);
          return btn(pick === m.key ? "sel" : "", ' data-m="' + m.key + '"', Party.fullName(m) + ' <em class="rkind">' + T.slots(m.essences.length, GAME_RULES.slots) + "</em>", why || P.equipChange(pv), !!why);
        }).join("") +
        btn("rest-go" + (pick === "inv" ? " sel" : ""), ' data-m="inv"', T.toInv(party.inv.length, GAME_RULES.essInvMax), null, party.inv.length >= GAME_RULES.essInvMax) +
        (pick ? '<button class="punequip" id="reward-ok">' + (pick === "inv" ? T.toInv(party.inv.length, GAME_RULES.essInvMax) : T.equipOk) + "</button>" : "") +
        btn("rest-go", ' id="reward-back"', T.back);
    } else {
      const list = [];
      party.members.forEach(function (m) { m.essences.forEach(function (e, i) { list.push([m, e, i]); }); });
      h = "<h3>" + T.removeTitle + '</h3><div class="ptrait">' + T.removeText + "</div>" +
        (list.length ? list.map(function (x) {
          const on = pick && pick[0] === x[0].key && pick[1] === x[2];
          return btn(on ? "sel" : "", ' data-rm="' + x[0].key + '" data-i="' + x[2] + '"', Party.fullName(x[0]) + " · " + essName(x[1].key), P.cardList(GAME_ESSENCES[x[1].key].cards));
        }).join("") : '<div class="cempty">' + T.noEquipped + "</div>") +
        (pick ? '<button class="punequip" id="reward-ok">' + T.removeOk + "</button>" : "") + btn("rest-go", ' id="reward-back"', T.back);
    }
    box.innerHTML = '<div class="popup reward">' + h + '<div class="cnotice" id="reward-msg"></div></div>';
    wire();
  };
  const finish = function () { saveRun(); box.hidden = true; showMap(); };
  const wire = function () {
    const on = function (sel, f) { box.querySelectorAll(sel).forEach(function (b) { b.onclick = function () { f(b); }; }); };
    on(".rchoice[data-id]", function (b) { key = b.dataset.id; pick = null; view = "member"; draw(); });
    on("#reward-skip", function () { Run.takeReward(null); finish(); });
    on("#reward-remove", function () { pick = null; view = "remove"; draw(); });
    on("#reward-back", function () { pick = null; view = "list"; draw(); });
    on(".rchoice[data-m]", function (b) { pick = b.dataset.m; draw(); });
    on(".rchoice[data-rm]", function (b) { pick = [b.dataset.rm, Number(b.dataset.i)]; draw(); });
    on("#reward-ok", function () {
      const ok = view === "remove" ? Run.removeReward(pick[0], pick[1]) : Run.takeReward(key, pick);
      if (ok) finish(); else document.getElementById("reward-msg").textContent = P.invFull;
    });
  };
  draw();
  box.hidden = false;
}

function showRunOver(kind, note) {
  const box = document.getElementById("result"), T = TEXT.run, clear = kind === "clear";
  showTitle();
  box.innerHTML = '<div class="popup"><h3>' + (clear ? T.clearTitle : T.loseTitle) + "</h3>" + (note ? '<div class="ptrait">' + note + "</div>" : "") +
    '<div class="ptrait">' + (clear ? T.clearText : T.loseText) + '</div><button class="punequip" id="new-run-btn">' + T.again + "</button></div>";
  box.hidden = false;
  document.getElementById("new-run-btn").onclick = function () { box.hidden = true; startNewRun(); };
}
