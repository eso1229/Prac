// 탐색 (content/rooms.md): 막마다 [탐색] → 후보 방 2~4개 → 방을 끝내면 탐색도가 오르고, 필요치에 닿으면 보스방. 수치는 여기서 고친다
// 방 종류: battle(전투) / elite(엘리트) / event(이벤트방) / rest(야영지) / treasure(보물방) / shop(방랑 상인) / boss(보스)
const MAP_CONFIG = {
  acts: 2,                       // 막 수 (제작은 2막까지. 마지막 막 보스를 쓰러뜨리면 원정 완료)
  roomCount: [[2, 35], [3, 45], [4, 20]], // 후보 방 수 [개수, 확률 %]
  reveal: 0.6,                   // 방마다 탐색 성공 확률: 성공한 방만 종류가 보인다 (실패하면 "？")
  gain: [12, 22],                // 방을 끝낼 때 오르는 탐색도 (보스방 제외)
  need: { 1: 120, 2: 130, 3: 140 }, needPerAct: 10, // 필요 탐색도: 4막부터 막마다 +10
  typeWeights: { battle: 34, elite: 8, event: 18, rest: 12, treasure: 18, shop: 10 }, // 방 비율 (막의 첫 방은 전투만)
  ready: ["battle", "elite", "event", "rest", "treasure", "shop"], // 만든 방만 후보에 나온다 (이벤트방은 42번 전까지 빈 방)
  restNearBoss: { at: 0.85, mul: 2 }, // 탐색도가 필요치의 85%를 넘으면 야영지 비율 2배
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
  // 장비·유물이 생기기 전에는 그 등급에 맞는 골드를 대신 준다 (임시, 41번에서 상자에 연결)
  tempGold: { equip: [25, 50, 90, 150], relic: [40, 70, 110, 170] },
};
// 일반 전투·엘리트의 적은 data/encounters.js의 조합표, 보스는 data/game_bosses.js의 BOSS_POOL에서 정한다.
