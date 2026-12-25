// 첫 전투 안내 3개 (구현 63번, U70): 카드 → 대상, 행동력, 적 예고. 화면을 누르면 다음으로. 한 번 보면 다시 뜨지 않는다 (설정에서 다시 켤 수 있다)
const Tips = {
  // 원정의 전투이고 아직 안 봤을 때만 (시험 전투·개발자 메뉴·연출 끔에서는 뜨지 않는다)
  battle: function () {
    if (document.querySelector(".terrain-notice") || Settings.get("tips") || BattleFx.instant || BattleFx.busy || document.getElementById("battle2").hidden || !BattleView.onClose || BattleView.st.over || (typeof DEV !== "undefined" && DEV.on) || document.getElementById("tips")) return;
    Tips.show([["#battle2 .b2-hand", TEXT.tips.card], ["#battle2 .b2-ap", TEXT.tips.ap(GAME_RULES.apGain + BattleView.st.grow.ap, BattleView.st.apMax)], ["#battle2 .b2-row.enemy .b2-slot[data-uid] .b2-intent", TEXT.tips.intent]], 0);
  },
  show: function (list, i) {
    const old = document.getElementById("tips");
    if (old) old.remove();
    const el = i < list.length && document.querySelector(list[i][0]);
    if (!el) { Settings.set("tips", true); return; }
    const r = el.getBoundingClientRect(), box = document.createElement("div"), low = r.top > window.innerHeight / 2, pad = 5;
    box.id = "tips";
    box.innerHTML = '<div class="tip-hole" style="left:' + (r.left - pad) + "px;top:" + (r.top - pad) + "px;width:" + (r.width + pad * 2) + "px;height:" + (r.height + pad * 2) + 'px"></div>' +
      '<div class="tip-box" style="' + (low ? "bottom:" + (window.innerHeight - r.top + 16) : "top:" + (r.bottom + 16)) + 'px"><b>' + (i + 1) + "/" + list.length + "</b> " + list[i][1] +
      "<small>" + (i + 1 < list.length ? TEXT.tips.next : TEXT.tips.done) + '</small><button class="tip-skip">' + TEXT.tips.skip + "</button></div>";
    document.body.appendChild(box);
    box.onclick = function () { Tips.show(list, i + 1); };
    box.querySelector(".tip-skip").onclick = function (ev) { ev.stopPropagation(); Tips.show(list, list.length); };
  },
};
