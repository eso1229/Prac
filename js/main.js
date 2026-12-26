// 화면 전환과 시작. 화면마다 파일이 따로 있다: 지도 mapview.js, 전투 battleview.js(+battlefx.js), 파티 partyview.js, 도감 codexview.js, 결과 result.js

// 지도·마을 갱신은 화면 이동과 다르다. 같은 보상을 처리하는 동안 선택과 스크롤을 유지한다.
const resultBox = document.getElementById("result");
function resultOwner() {
  if (!run || run.over) return null;
  // 상자를 연 뒤 획득 내역을 읽을 때는 방 처리가 끝났으므로 현재 원정에 연결한다.
  return run.gearOffers?.[0] || run.pendingReward || Run.node(run.inNode) || run;
}
function presentResult() {
  resultBox.firstElementChild.resultOwner = resultOwner();
  resultBox.hidden = false;
}

// 덮인 지도·마을의 버튼은 키보드와 접근성 탐색에서도 제외한다. 늦게 전달된 클릭도 막는다.
for (const id of ["map", "town"]) {
  const root = document.getElementById(id);
  root.addEventListener("click", e => {
    if (!resultBox.hidden) { e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
  new MutationObserver(() => { root.inert = !resultBox.hidden; })
    .observe(resultBox, { attributes: true, attributeFilter: ["hidden"] });
}

function showScreen(name) {
  const same = (name === "map" || name === "town") && !document.getElementById(name).hidden;
  const owner = resultBox.firstElementChild?.resultOwner;
  if (!same || !owner || owner !== resultOwner()) resultBox.hidden = true;
  GameAudio.scene(name);
  ["title", "map", "town", "battle2", "party2", "codex"].forEach(function (id) {
    document.getElementById(id).hidden = id !== name;
  });
  const rp = document.getElementById("relic-pop"); // 유물 목록 창은 화면이 바뀌면 닫는다
  if (rp) rp.remove();
  document.querySelectorAll("#settings-pop, .ask-pop").forEach(function (x) { x.remove(); }); // 떠 있던 설정·확인 창
  const sm = document.getElementById("save-mark"); // 저장 표시는 탐색·마을에서만
  if (sm && name !== "map" && name !== "town") sm.remove();
}
showTitle();
