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
