// 런(한 판)의 지도와 전투 구성. 길이·확률·적 조합은 여기서 고친다. (28번에서 탐색 화면으로 바뀐다)
// 칸 종류: battle(전투) / elite(강한 적) / rest(휴식) / boss(보스)
const MAP_CONFIG = {
  acts: 2,                       // 막 수 (제작은 2막까지)
  floorsPerAct: 4,               // 막마다 보스 전 층 수
  nodesPerFloor: [2, 3],         // 층마다 갈림길 칸 수 (최소, 최대)
  typeWeights: { battle: 6, elite: 2, rest: 2 }, // 2층부터 칸 종류 확률 가중치 (1층은 전투만)
  restHeal: 0.3,                 // 휴식: 살아 있는 대원이 최대 체력의 30% 회복 (임시, 29번 야영지에서 바뀐다)
  rewardChoices: 3,              // 승리 보상: 정수 후보 수 (임시, 26번 보상 화면에서 바뀐다)
};

// 일반 전투·엘리트의 적은 data/encounters.js의 조합표(18·19번), 보스는 data/game_bosses.js의 BOSS_POOL(21번)에서 정한다.
// ENCOUNTERS: 그 밖의 칸 종류가 쓸 고정 조합 (지금은 없다)
const ENCOUNTERS = {};
