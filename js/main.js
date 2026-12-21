// 화면 전환과 시작. 화면마다 파일이 따로 있다: 지도 mapview.js, 전투 battleview.js(+battlefx.js), 파티 partyview.js, 결과 result.js

// 한 번에 한 화면만 보인다 (겹쳐 뜨는 팝업/결과 창은 닫는다)
function showScreen(name) {
  ["title", "map", "battle2", "party2"].forEach(function (id) {
    document.getElementById(id).hidden = id !== name;
  });
  document.getElementById("result").hidden = true;
}
showTitle();
