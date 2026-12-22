// 마을 (content/town.md, 구현 47번~): 막 보스를 쓰러뜨리면 마을로 귀환한다 (마지막 막은 마을 없이 클리어).
// 시설 목록은 이 순서로 그린다. open: 지금 문을 열었나 (선술집 48번, 상점 49번, 대장간·신전 50번에서 연다). 이름·설명 글은 data/text.js의 TEXT.town
const TOWN_CONFIG = {
  heal: true, // 귀환하면 살아 있는 대원 모두 체력 최대로 (병원 없음)
  facilities: [
    { key: "board", open: true },   // 게시판: 다음 막 보스와 기믹 한 줄 (무료)
    { key: "tavern", open: false }, // 선술집: 영입
    { key: "shop", open: false },   // 상점: 정수·장비·식량
    { key: "smith", open: false },  // 대장간: 장비 강화
    { key: "temple", open: false }, // 신전: 정수 제거·저주 지우기
  ],
};
