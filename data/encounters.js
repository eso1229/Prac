// 적 조합표와 막 보정 (구현 18번~, content/enemies.md "적 조합 규칙"·"막 보정", content/enemies-act1-combos.md)
// 조합 하나: { id, name, w: 가중치, enemies: [적 키...] (앞부터 1번 칸) }
// 풀: first 막의 첫 전투 / two 일반 2마리 / three 일반 3마리 / elite 엘리트 { id, name, base: [...], strong: [...] }
const GAME_ENCOUNTERS = {
  1: {
    first: [
      { id: "shieldArrow", name: "방패 뒤의 화살", w: 40, enemies: ["graveKeeper", "archer"] },
      { id: "pickPrey", name: "먹잇감 고르기", w: 35, enemies: ["ghoul", "crusher"] },
      { id: "rotEmber", name: "썩은 불씨", w: 25, enemies: ["bloated", "archer"] },
    ],
    two: [
      { id: "twiceBurst", name: "두 번 터지는 시체", w: 22, enemies: ["bloated", "corpsePriest"] },
      { id: "rotShield", name: "썩은 방패 깨기", w: 22, enemies: ["crusher", "graveWitch"] },
      { id: "huntWeak", name: "약한 자 사냥", w: 20, enemies: ["ghoul", "graveWitch"] },
      { id: "farWail", name: "닿지 않는 울음", w: 18, enemies: ["graveKeeper", "weeper"] },
      { id: "blessArrow", name: "축복받은 화살", w: 18, enemies: ["archer", "corpsePriest"] },
    ],
    three: [
      { id: "rotCrush", name: "부패한 분쇄", w: 16, enemies: ["crusher", "graveWitch", "corpsePriest"] },
      { id: "poisonFuneral", name: "독의 장례", w: 15, enemies: ["bloated", "graveWitch", "corpsePriest"] },
      { id: "boundHands", name: "묶인 손", w: 15, enemies: ["graveKeeper", "weeper", "archer"] },
      { id: "huntGround", name: "사냥터", w: 14, enemies: ["ghoul", "graveWitch", "weeper"] },
      { id: "wall", name: "쌓이는 성벽", w: 14, enemies: ["graveKeeper", "archer", "corpsePriest"] },
      { id: "frontHammer", name: "앞줄의 망치", w: 13, enemies: ["graveKeeper", "crusher", "graveWitch"] },
      { id: "endless", name: "끝나지 않는 시체", w: 13, enemies: ["bloated", "ghoul", "corpsePriest"] },
    ],
    // 엘리트: 3종 중 하나(같은 확률). 탐색도 60 미만이면 base, 이상이면 strong
    elite: [
      { id: "gatekeeper", name: "녹슨 수문장", base: ["gatekeeper", "archer"], strong: ["gatekeeper", "archer", "graveWitch"] },
      { id: "executioner", name: "목 없는 처형인", base: ["executioner", "weeper"], strong: ["executioner", "weeper", "graveWitch"] },
      { id: "necromancer", name: "뼈를 엮는 강령술사", base: ["graveKeeper", "necromancer"], strong: ["ghoul", "necromancer", "corpsePriest"] },
    ],
  },
};

// 뽑는 규칙: 일반 전투의 3마리 풀 확률. 탐색도 60 이상이면 deep. (탐색 화면 28번 전까지는 막의 3층 이상을 "탐색도 60 이상"으로 본다)
const ENCOUNTER_RULES = { threeChance: 0.4, threeChanceDeep: 0.6, deepFloor: 3, seenWeight: 0.5 };

// 막 보정 × 전투 종류 보정. 체력은 버림, 공격·마법은 반올림. 방어(DEF)는 그대로. 소환체는 보정하지 않는다
// 보스 전투(함께 나오는 적 포함)에는 종류 보정을 곱하지 않는다 (boss: 1)
const ENEMY_SCALE = {
  act: { 1: { hp: 1.12, atk: 1.3 }, 2: { hp: 1.36, atk: 1.65 } },
  kind: { battle: { hp: 1.25, atk: 1.65 }, elite: { hp: 1.15, atk: 1.6 }, boss: { hp: 1, atk: 1 } },
};
