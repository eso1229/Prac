// 탐색 (content/rooms.md): 막마다 [탐색] → 후보 방 2~4개 → 방을 끝내면 탐색도가 오르고, 필요치에 닿으면 보스방. 수치는 여기서 고친다
// 방 종류: battle(전투) / elite(엘리트) / event(이벤트방) / rest(야영지) / treasure(보물방) / shop(방랑 상인) / boss(보스)
const MAP_CONFIG = {
  acts: 2,                       // 막 수 (제작은 2막까지. 마지막 막 보스를 쓰러뜨리면 원정 완료)
  roomCount: [[2, 35], [3, 45], [4, 20]], // 후보 방 수 [개수, 확률 %]
  reveal: 0.6,                   // 방마다 탐색 성공 확률: 성공한 방만 종류가 보인다 (실패하면 "？")
  gain: [12, 22],                // 방을 끝낼 때 오르는 탐색도 (보스방 제외)
  need: { 1: 120, 2: 130, 3: 140 }, needPerAct: 10, // 필요 탐색도: 4막부터 막마다 +10
  typeWeights: { battle: 34, elite: 8, event: 18, rest: 12, treasure: 18, shop: 10 }, // 방 비율 (막의 첫 방은 전투만)
  ready: ["battle", "elite", "rest"], // 만든 방만 후보에 나온다 (보물방 29번, 상인 30번, 이벤트 31번(빈 방)·42번~에서 더한다)
  restNearBoss: { at: 0.85, mul: 2 }, // 탐색도가 필요치의 85%를 넘으면 야영지 비율 2배
  restHeal: 0.3,                 // 야영지: 살아 있는 대원이 최대 체력의 30% 회복 (임시, 29번에서 식량을 쓰게 바뀐다)
};
// 일반 전투·엘리트의 적은 data/encounters.js의 조합표, 보스는 data/game_bosses.js의 BOSS_POOL에서 정한다.
