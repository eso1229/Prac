// 유물 화면 (구현 39번): 위쪽 바의 유물 줄, 누르면 보유 유물 목록, 장의사의 집게(얻을 때 정수 제거). 규칙은 js/engine/relic.js·js/run.js
const RelicView = {
  // 정비·상점에서는 수량을 표시하고 같은 유물 목록을 연다.
  countButton: function (keys, cls = "") {
    return '<button type="button" class="rb-relics relic-count ' + cls + '">' +
      TEXT.relic.title + ' ' + (keys || []).length + '</button>';
  },
  // 위쪽 바에 넣을 유물 줄: 그림이 없으면 이름 첫 글자 (6개를 넘으면 +n). 없으면 빈 글
  barHtml: function (keys, max) { // max = 보여 줄 개수 (전투 위쪽 줄은 좁아서 적게)
    if (!keys || !keys.length) return "";
    const show = max || 6;
    return '<button class="rb-relics" type="button" aria-label="' + TEXT.relic.title + '">' + keys.slice(0, show).map(function (k) {
      const d = GAME_RELICS[k];
      return d ? '<span class="rb-relic g-' + d.grade + '">' + (itemArt("relic", k) || d.name.charAt(0)) + "</span>" : "";
    }).join("") + (keys.length > show ? '<span class="rb-more">+' + (keys.length - show) + "</span>" : "") + "</button>";
  },
  // 보유 유물 목록 창 (화면 위에 띄우고, 누르면 닫힌다)
  show: function (keys) {
    const T = TEXT.relic, old = document.getElementById("relic-pop");
    if (old) old.remove();
    const el = document.createElement("div");
    el.id = "relic-pop";
    el.className = "relic-pop";
    el.innerHTML = '<div class="popup relic-list"><h3>' + T.title + " " + keys.length + "</h3>" + (keys.length ? keys.map(function (k) {
      const d = GAME_RELICS[k];
      return '<div class="relic-row g-' + d.grade + '">' + itemArt("relic", k) + '<b>' + d.name + '</b> <span class="g-tag">' + TEXT.grade[d.grade] + "</span><div>" + Kw.mark(d.desc) + "</div>" + Explain.flavor(d.line) + "</div>";
    }).join("") : '<div class="ptrait">' + T.none + "</div>") + '<button class="rchoice rest-go">' + TEXT.party.close + "</button></div>";
    el.onclick = function (ev) { ev.stopPropagation(); el.remove(); };
    document.body.appendChild(el);
  },
  // 보상·상자 창의 한 줄: 얻은 유물 이름(등급 색), 모두 가졌으면 골드
  gotHtml: function (r) {
    if (!r) return "";
    const d = r.key && GAME_RELICS[r.key];
    return '<div class="rgold rgear">' + (d ? itemArt("relic", r.key) + TEXT.relic.got('<span class="g-' + d.grade + '">' + d.name + "</span>", Kw.mark(d.desc)) : TEXT.relic.allGold(r.gold)) + "</div>";
  },
};
// 위쪽 바의 유물 줄을 누르면 목록 (지도·전투 어디서나)
document.addEventListener("click", function (ev) {
  const b = ev.target.closest && ev.target.closest(".rb-relics");
  if (!b) return;
  ev.stopPropagation();
  const keys = typeof BattleView !== "undefined" && BattleView.st && !document.getElementById("battle2").hidden ? BattleView.st.relics || [] : (run && run.relics) || [];
  RelicView.show(keys);
}, true);

// 장의사의 집게: 장착 정수 1개를 골라 제거하거나 넘긴다 (지도가 뜰 때 기다리는 제거가 있으면)
function showTongs() {
  const box = document.getElementById("result"), T = TEXT.relic;
  let pick = null;
  const draw = function () {
    box.innerHTML = '<div class="popup reward"><div class="rgold">' + T.tongsTitle + "</div>" + essRemoveView(pick, T.tongsOk, null, T.skip) + "</div>";
    presentResult();
    bindEssRemove(box, next => { pick = next; draw(); });
    const ok = document.getElementById("reward-ok");
    if (ok) ok.onclick = function () { Run.tongsRemove(pick[0], pick[1]); done(); };
    document.getElementById("reward-back").onclick = function () { Run.tongsRemove(null); done(); };
  };
  const done = function () { saveRun(); box.hidden = true; showMap(); };
  draw();
}
