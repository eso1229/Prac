// 탐색 (content/rooms.md): 막마다 [탐색] → 후보 방 2~4개 → 지도 조각(data/pieces.js)을 모두 모으면 보스방. 수치는 여기서 고친다
// 방 종류: battle(전투) / elite(엘리트) / event(이벤트방) / rest(야영지) / treasure(보물방) / shop(방랑 상인) / boss(보스)
const MAP_CONFIG = {
  acts: 2,                       // 막 수 (제작은 2막까지. 마지막 막 보스를 쓰러뜨리면 원정 완료)
  roomCount: [[2, 35], [3, 45], [4, 20]], // 후보 방 수 [개수, 확률 %]
  reveal: 0.6,                   // 방마다 탐색 성공 확률: 성공한 방만 종류가 보인다 (실패하면 "？")
  typeWeights: { battle: 42, elite: 8, event: 10, rest: 12, treasure: 18, shop: 10 }, // 방 비율 (막의 첫 방은 전투만)
  ready: ["battle", "elite", "event", "rest", "treasure", "shop"], // 만든 방만 후보에 나온다 (이벤트방은 42번 전까지 빈 방)
  restNearBoss: 2,               // 마지막 지도 조각만 남으면 야영지 비율 2배
  shopNearBoss: 2,               // 방랑 상인도 2배 (보스 전에 골드를 쓸 기회)
  restHeal: 0.3,                 // 야영지: 식량을 쓰면 살아 있는 대원이 최대 체력의 30% 회복 (요리사 45%)
  campFood: 3,                   // 야영지에서 쉬는 데 드는 식량
};
// 보물방 상자 (rooms.md "보물방과 상자"): 열기 전에는 종류를 모른다. 열거나 지나칠 수 있다
const TREASURE_CONFIG = {
  chests: { equip: 45, essence: 30, relic: 15, trap: 10 }, // 상자 종류 확률 %
  grades: { equip: [55, 30, 12, 3], essence: [50, 32, 14, 4], relic: [40, 36, 18, 6] }, // 1막 등급 확률 (일반/희귀/에픽/레전더리 %)
  actShift: { 2: [-10, 4, 4, 2], 3: [-20, 6, 9, 5] }, // 막 보정 %p (4막부터는 3막 값)
  essenceChoices: 3,             // 정수 상자: 공용 정수 3개 중 1개 (넘길 수 있다)
  trapDmg: 20,                   // 함정 상자: 살아 있는 대원 전원 피해 (체력 1은 남는다)
  // 장비 상자는 공용 장비 1개 (41번), 유물 상자는 유물 1개 (39번)
};
// 일반 전투·엘리트의 적은 data/encounters.js의 조합표, 보스는 data/game_bosses.js의 BOSS_POOL에서 정한다.
