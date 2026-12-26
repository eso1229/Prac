// 화면 전환과 시작. 화면마다 파일이 따로 있다: 지도 mapview.js, 전투 battleview.js(+battlefx.js), 파티 partyview.js, 도감 codexview.js, 결과 result.js

// 한 번에 한 화면만 보인다 (겹쳐 뜨는 팝업/결과 창은 닫는다)
function showScreen(name) {
  GameAudio.scene(name);
  ["title", "map", "town", "battle2", "party2", "codex"].forEach(function (id) {
    document.getElementById(id).hidden = id !== name;
  });
  document.getElementById("result").hidden = true;
  const rp = document.getElementById("relic-pop"); // 유물 목록 창은 화면이 바뀌면 닫는다
  if (rp) rp.remove();
  document.querySelectorAll("#settings-pop, .ask-pop").forEach(function (x) { x.remove(); }); // 떠 있던 설정·확인 창
  const sm = document.getElementById("save-mark"); // 저장 표시는 탐색·마을에서만
  if (sm && name !== "map" && name !== "town") sm.remove();
}
showTitle();
