// 런(한 판)의 지도와 전투 구성. 길이·확률·적 조합은 여기서 고친다. (28번에서 탐색 화면으로 바뀐다)
// 칸 종류: battle(전투) / elite(강한 적) / rest(휴식) / boss(보스)
const MAP_CONFIG = {
  acts: 3,                       // 막 수
  floorsPerAct: 4,               // 막마다 보스 전 층 수
  nodesPerFloor: [2, 3],         // 층마다 갈림길 칸 수 (최소, 최대)
  typeWeights: { battle: 6, elite: 2, rest: 2 }, // 2층부터 칸 종류 확률 가중치 (1층은 전투만)
  hpMult: [1, 1.25, 1.5],        // 막마다 적 체력 배율
  restHeal: 0.3,                 // 휴식: 살아 있는 대원이 최대 체력의 30% 회복 (임시, 29번 야영지에서 바뀐다)
  rewardChoices: 3,              // 승리 보상: 정수 후보 수 (임시, 26번 보상 화면에서 바뀐다)
};

// 적 조합: 적 키 목록 (앞부터 1번 칸). 칸 종류마다 여러 개 중 하나가 뽑힌다. 임시 적은 data/game_temp.js (18번에서 바꾼다)
const ENCOUNTERS = {
  battle: [
    ["tempSoldier", "tempCultist", "tempArcher"],
    ["tempSoldier", "tempSoldier", "tempArcher"],
    ["tempCultist", "tempArcher", "tempArcher"],
    ["tempSoldier", "tempCultist"],
  ],
  elite: [
    ["tempKnight", "tempArcher"],
    ["tempKnight", "tempCultist", "tempArcher"],
  ],
  boss: [["tempBoss"], ["tempBoss"], ["tempBoss"]], // 막 번호 순서
};
