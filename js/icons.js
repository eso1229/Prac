// 방 아이콘 (U59·U75, 구현 63번): 기기마다 달라 보이는 이모지 대신 직접 그린 SVG. 색은 글자색을 따른다
const ROOM_ICONS = {
  battle: '<path d="M2.5 2.5l4.5 1L17 14l-2.5 2.5L4 6zM21.5 2.5l-4.5 1L7 14l2.5 2.5L20 6z"/><path class="ln" d="M13 18l5-5M6 13l5 5M17 17l3 3M7 17l-3 3"/>', // 엇갈린 칼
  elite: '<path d="M5 8l-1-6 4 3 4-4 4 4 4-3-1 6z"/><path fill-rule="evenodd" d="M12 9c-4.5 0-7 2.5-7 6 0 2 .9 3.2 2.2 4V22h9.6v-3c1.3-.8 2.2-2 2.2-4 0-3.5-2.5-6-7-6zM9.2 13.5a1.7 1.7 0 110 3.4 1.7 1.7 0 010-3.4zm5.6 0a1.7 1.7 0 110 3.4 1.7 1.7 0 010-3.4z"/>', // 왕관 쓴 해골
  rest: '<path d="M12 2c1 4 5 5.5 5 10a5 5 0 01-10 0c0-2 1-3 2-4.5.4 1.3 1 2 1.8 2.3C10.5 7 11 4.5 12 2z"/><path class="ln" d="M4 21l16-4M4 17l16 4"/>', // 모닥불
  treasure: '<path fill-rule="evenodd" d="M4 5h16a2 2 0 012 2v4h-7v-1H9v1H2V7a2 2 0 012-2zM2 12.5h7V15h6v-2.5h7V20H2z"/><path d="M10.5 11.5h3v2h-3z"/>', // 상자
  shop: '<path class="ln" d="M12 3v17M7 21h10M4 7l8-2 8 2M4 7l-3 7M4 7l3 7M20 7l-3 7M20 7l3 7"/><path d="M1 14h6a3 3 0 01-6 0zM17 14h6a3 3 0 01-6 0z"/>', // 저울
  boss: '<path d="M4 10C1 8 1 4 2 1c1 3 3 4 5 5zM20 10c3-2 3-6 2-9-1 3-3 4-5 5z"/><path fill-rule="evenodd" d="M12 4c-5 0-8 3-8 7.5 0 2.5 1 4 2.7 5V21h2.5v-2h1.6v3h2.4v-3h1.6v2h2.5v-4.5c1.7-1 2.7-2.5 2.7-5C20 7 17 4 12 4zM8.7 9.5l2.6 2.2-2.6 1.9-1.9-2zm6.6 0l-2.6 2.2 2.6 1.9 1.9-2zM12 14l1.2 2h-2.4z"/>', // 뿔 달린 큰 해골
  piece: '<path fill-rule="evenodd" d="M3 5l6-2 6 2 6-2v9l-3 2 2 4-5 3-6-2-6 2zM8 7v2h2V7zm3 4v2h2v-2zm3 3v2h2v-2z"/>', // 찢어진 지도
};
// 방 종류의 아이콘 HTML (이벤트·모르는 방은 글자 물음표)
function roomIcon(k) {
  if (k === "keepsake") return KeepView.icon(5);
  return ROOM_ICONS[k] ? '<svg viewBox="0 0 24 24">' + ROOM_ICONS[k] + "</svg>" : k === "event" ? "?" : "？";
}

// 지형 표식. 전투 중앙 알림·환경 띠·정찰 설명에서 같은 문양을 쓴다.
const TERRAIN_SIGNS = {
  graveyard: "M10 2h4v4h5v4h-5v8l6 1 3 3H1l4-3 5-1v-8H5V6h5z",
  graverob: "M14 1h8l-1 5-4 2-7 8 2 3-10 4 1-10 4 1 8-8zM16 3l2 3 2-3z",
  dark: "M1 12Q11 0 23 12 11 24 1 12M5 12Q12 5 19 12 12 19 5 12M4 22 2 20 20 2l2 2z",
  wail: "M4 10C4-1 20-1 20 10l2 12-6-4-4 5-5-5-5 4zM6 7l4 3-1 3-3-2zm12 0-4 3 1 3 3-2zm-8 11q2-10 4 0z",
  stench: "M5 4q8 3 3 8t0 10q-9-3-4-9t1-9M12 1q7 3 3 9t0 11q-9-3-4-10t1-10m6 3q7 5 3 9t-1 9q-7-3-3-9t1-9",
  mud: "M7 2h9l-2 8 7 4-1 3-16-1zm-6 15 22 2-5 2H5z",
  mutation: "M2 5l7 4 3-8 3 8 7-4-4 9 4 7-10-4-10 4 4-7zm8 8 2 3 2-3-2-3z",
  forage: "M2 22 8 14Q6 3 22 2q-1 16-12 14l9-11L3 23z",
  shortcut: "M2 22Q11 17 9 10L5 9l11-8 5 11-5-1Q15 22 2 22",
  maze: "M1 1h22v15h-3V4H4v16h10v-5H9v-3h8v11H1zM6 6h11v3H9v8H6z",
  blizzard: "M11 1h2v9l7-5 2 3-8 4 8 4-2 3-7-5v9h-2v-9l-7 5-2-3 8-4-8-4 2-3 7 5z",
  iceRoad: "M9 2h7l7 19h-9l2-6-6-3 4-8-7 9 6 3-3 5H1z",
  icicle: "M1 2h22l-4 14-3-10-4 17L8 6 5 16z",
  iceFishing: "M1 12Q10 1 18 10l5-4-2 6 2 6-5-4Q10 23 1 12M6 11h2v2H6z",
  prayer: "M11 1 8 5 6 14l-6 5 6 4 5-9zm2 0 3 4 2 9 6 5-6 4-5-9z",
  stainedAltar: "M12 1Q4 12 12 12 20 12 12 1M2 13h20v3h-4l2 6H4l2-6H2z",
  market: "M5 2h14l4 8q-2 4-5 1-3 3-6 0-3 3-6 0-3 3-5-1zM4 14h3v5h10v-5h3v8H4z",
  hiddenFolk: "M2 22 4 9Q5 2 12 1q7 1 8 8l2 13-7-2 3-7-6-7-6 7 3 7zM8 12l3 2v2l-3-1zm8 0-3 2v2l3-1z",
  fallingAsh: "M2 3 9 1 5 9H2zm9 8 9-9-2 7zM3 21l2-7 5-2-4 8zm10 1 4-8 6-2-6 9z",
  throneGaze: "M1 4l7 5 4-7 4 7 7-5-3 16H4zm4 10q7-7 14 0-7 8-14 0m5 0 2 3 2-3-2-3z",
  warmFeast: "M1 12h22q-2 7-8 7l2 3H7l2-3q-6 0-8-7M6 10q5-1 1-8 8 7-1 8m7 0q5-1 1-8 8 7-1 8",
  sealedVault: "M3 10h3V7a6 6 0 0112 0v3h3v12H3zm6 0h6V7a3 3 0 00-6 0zm1 4 1 5h2l1-5-2-2z"
};
function terrainSign(k) {
  return '<svg class="terrain-sign" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="' + TERRAIN_SIGNS[k] + '"/></svg>';
}
