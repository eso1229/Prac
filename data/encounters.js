// 적 조합표와 막 보정 (구현 18번~, content/enemies.md "적 조합 규칙"·"막 보정", content/enemies-act1-combos.md)
// 조합 하나: { id, name, w: 가중치, enemies: [적 키...] (앞부터 1번 칸) }
// 풀: solo 원정의 처음 몇 전투 (적 1마리, ENCOUNTER_RULES.soloFights번) / first 막의 첫 전투 (solo가 있으면 그다음 전투) / two 일반 2마리 / three 일반 3마리 / elite 엘리트 { id, name, base: [...], strong: [...] }
const GAME_ENCOUNTERS = {
  1: {
    // 기본 카드뿐인 극초반이 지루하지 않게 빨리 끝나는 적만 (시뮬레이션 평균 2.3~4.4턴. 부푼 시체·흐느끼는 원혼은 5턴쯤이라 뺐다)
    solo: [
      { id: "soloKeeper", name: "홀로 선 무덤지기", w: 1, enemies: ["graveKeeper"] },
      { id: "soloGhoul", name: "굶주린 하나", w: 1, enemies: ["ghoul"] },
      { id: "soloCrusher", name: "뼈 부수는 자", w: 1, enemies: ["crusher"] },
      { id: "soloArcher", name: "길 잃은 궁수", w: 1, enemies: ["archer"] },
      { id: "soloPriest", name: "홀로 남은 사제", w: 1, enemies: ["corpsePriest"] },
      { id: "soloWitch", name: "무덤가의 마녀", w: 1, enemies: ["graveWitch"] },
    ],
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
    // 엘리트: 3종 중 하나(같은 확률). 지도 조각 2개 미만이면 base, 이상이면 strong
    elite: [
      { id: "gatekeeper", name: "녹슨 수문장", base: ["gatekeeper", "archer"], strong: ["gatekeeper", "archer", "graveWitch"] },
      { id: "executioner", name: "목 없는 처형인", base: ["executioner", "weeper"], strong: ["executioner", "weeper", "graveWitch"] },
      { id: "necromancer", name: "뼈를 엮는 강령술사", base: ["graveKeeper", "necromancer"], strong: ["ghoul", "necromancer", "corpsePriest"] },
    ],
  },
  // 2막 (구현 52번, content/enemies-act2-combos.md). 엘리트는 53번
  2: {
    first: [
      { id: "guardSpear", name: "호위받는 창", w: 40, enemies: ["cryptKnight", "skelSpear"] },
      { id: "madPile", name: "쌓이는 광기", w: 35, enemies: ["bonePile", "bloodZealot"] },
      { id: "wallGap", name: "성벽의 틈", w: 25, enemies: ["cryptKnight", "cursedXbow"] },
    ],
    two: [
      { id: "guardSong", name: "호위받는 노래", w: 22, enemies: ["cryptKnight", "choirWraith"] },
      { id: "bloodMass", name: "피의 미사", w: 20, enemies: ["bloodZealot", "embalmer"] },
      { id: "gapHunt", name: "빈틈 사냥", w: 20, enemies: ["skelSpear", "cursedXbow"] },
      { id: "endlessBone", name: "무너지지 않는 뼈", w: 18, enemies: ["bonePile", "embalmer"] },
      { id: "stolenBless", name: "빼앗긴 축복", w: 20, enemies: ["cryptKnight", "inquisitor"] },
    ],
    three: [
      { id: "wallChoir", name: "성벽 뒤의 합창", w: 16, enemies: ["cryptKnight", "choirWraith", "cursedXbow"] },
      { id: "bloodConfess", name: "피의 고해", w: 15, enemies: ["bloodZealot", "inquisitor", "embalmer"] },
      { id: "spearMarch", name: "꿰뚫는 행진", w: 15, enemies: ["cryptKnight", "skelSpear", "choirWraith"] },
      { id: "boneFort", name: "뼈의 성채", w: 14, enemies: ["bonePile", "embalmer", "cursedXbow"] },
      { id: "silentTrial", name: "침묵의 재판", w: 14, enemies: ["bonePile", "inquisitor", "choirWraith"] },
      { id: "madPilgrim", name: "광란의 순례", w: 13, enemies: ["bloodZealot", "skelSpear", "embalmer"] },
      { id: "seizeTarget", name: "몰수와 표적", w: 13, enemies: ["skelSpear", "inquisitor", "cursedXbow"] },
    ],
    elite: [
      { id: "deathCommander", name: "망자 기사단장", base: ["deathCommander", "cursedXbow"], strong: ["deathCommander", "choirWraith", "cursedXbow"] },
      { id: "wraithRider", name: "망령 기병", base: ["wraithRider", "bloodZealot"], strong: ["wraithRider", "skelSpear", "inquisitor"] },
      { id: "archbishop", name: "납골당 대주교", base: ["bonePile", "archbishop"], strong: ["cryptKnight", "cursedXbow", "archbishop"] },
    ],
  },
  // 3막 (content/enemies-act3-combos.md). 빙결을 거는 적을 그것을 쓰는 적보다 앞에 세운다 (적은 1열부터 움직인다)
  3: {
    first: [
      { id: "iceGate", name: "얼음 문지기", w: 40, enemies: ["frostWarden", "glacierButcher"] },
      { id: "hanging", name: "매달린 것들", w: 35, enemies: ["frostWarden", "icicleThrower"] },
      { id: "hungrySteps", name: "굶주린 발자국", w: 25, enemies: ["iceGorger", "snowHound"] },
    ],
    two: [
      { id: "freezeBreak", name: "얼리고 깨기", w: 22, enemies: ["frostBreath", "glacierButcher"] },
      { id: "frozenScent", name: "언 냄새", w: 20, enemies: ["frostBreath", "snowHound"] },
      { id: "hookTeeth", name: "갈고리와 이빨", w: 20, enemies: ["glacierButcher", "snowHound"] },
      { id: "hungryCold", name: "배고픈 추위", w: 20, enemies: ["iceGorger", "breathThief"] },
      { id: "numbFingers", name: "언 손끝", w: 18, enemies: ["frostWarden", "breathThief"] },
    ],
    three: [
      { id: "iceAbattoir", name: "얼음 도살장", w: 16, enemies: ["frostWarden", "frostBreath", "glacierButcher"] },
      { id: "thickCold", name: "두꺼운 추위", w: 15, enemies: ["frostBreath", "iceGorger", "snowHound"] },
      { id: "carvedBeast", name: "깎아 만든 짐승", w: 15, enemies: ["iceCarver", "iceGorger", "icicleThrower"] },
      { id: "frozenHands", name: "언 손", w: 14, enemies: ["frostWarden", "breathThief", "icicleThrower"] },
      { id: "carvedTeeth", name: "깎아 세운 이빨", w: 14, enemies: ["iceCarver", "glacierButcher", "snowHound"] },
      { id: "driveSlaughter", name: "몰이와 도살", w: 13, enemies: ["glacierButcher", "snowHound", "breathThief"] },
      { id: "unmeltingWall", name: "녹지 않는 성벽", w: 13, enemies: ["frostWarden", "iceCarver", "icicleThrower"] },
    ],
    elite: [
      { id: "frozenCaptain", name: "얼어붙은 근위대장", base: ["frozenCaptain", "glacierButcher"], strong: ["frozenCaptain", "iceCarver", "glacierButcher"] },
      { id: "blizzardHunter", name: "눈보라 사냥꾼", base: ["frostWarden", "blizzardHunter"], strong: ["frostWarden", "breathThief", "blizzardHunter"] },
      { id: "frostMidwife", name: "서리 산파", base: ["iceGorger", "frostMidwife"], strong: ["iceGorger", "frostBreath", "frostMidwife"] }, // 네 번째 칸은 서리 아이의 자리
    ],
  },
  // 4막 (content/enemies-act4-combos.md). 도발하는 적과 가마꾼을 앞에, 돕는 적을 뒤에 세운다.
  4: {
    first: [
      { id: "gateLine", name: "성문 앞의 줄", w: 40, enemies: ["crestKnight", "kneeler"] },
      { id: "emptyThrone", name: "빈 왕좌", w: 35, enemies: ["throneBearer", "kneeler"] },
      { id: "closedBarber", name: "문 닫은 이발소", w: 25, enemies: ["hollowBody", "bloodBarber"] },
    ],
    two: [
      { id: "hurriedKnee", name: "앞당긴 무릎", w: 22, enemies: ["crestKnight", "barefootPilgrim"] },
      { id: "badBlood", name: "나쁜 피", w: 20, enemies: ["barefootPilgrim", "bloodBarber"] },
      { id: "throneShade", name: "왕좌의 그늘", w: 20, enemies: ["throneBearer", "bloodBarber"] },
      { id: "smokeLine", name: "연기 속의 줄", w: 20, enemies: ["kneeler", "censerBearer"] },
      { id: "borrowedVoice", name: "빌린 목소리", w: 18, enemies: ["hollowBody", "mutePreacher"] },
    ],
    three: [
      { id: "crownMarch", name: "대관 행렬", w: 16, enemies: ["crestKnight", "throneBearer", "barefootPilgrim"] },
      { id: "kneelTogether", name: "한꺼번에 무릎 꿇기", w: 15, enemies: ["crestKnight", "kneeler", "barefootPilgrim"] },
      { id: "silentSermon", name: "소리 없는 설교", w: 15, enemies: ["crestKnight", "kneeler", "mutePreacher"] },
      { id: "roomToLend", name: "빌려 줄 자리", w: 14, enemies: ["hollowBody", "bloodBarber", "kneeler"] },
      { id: "fillThrone", name: "빈 왕좌를 채우는 것", w: 15, enemies: ["throneBearer", "hollowBody", "kneeler"] },
      { id: "smokeThrone", name: "향 연기 속의 왕좌", w: 15, enemies: ["throneBearer", "censerBearer", "bloodBarber"] },
      { id: "threeWhispers", name: "세 가지 귓속말", w: 10, enemies: ["hollowBody", "censerBearer", "mutePreacher"] },
    ],
    elite: [
      { id: "twoFaced", name: "두 얼굴의 기사", base: ["twoFaced", "bloodBarber"], strong: ["twoFaced", "barefootPilgrim", "bloodBarber"] },
      { id: "secretKeeper", name: "비밀을 듣는 자", base: ["hollowBody", "secretKeeper"], strong: ["hollowBody", "censerBearer", "secretKeeper"] },
      { id: "fleshTailor", name: "살을 꿰매는 재봉사", base: ["kneeler", "fleshTailor"], strong: ["throneBearer", "kneeler", "fleshTailor"] },
    ],
  },
  5: {
    first: [
      { id: "courtGate", name: "문 앞의 근위", w: 40, enemies: ["redGuard", "hornedServant"] },
      { id: "emptyDish", name: "빈 접시", w: 35, enemies: ["hornedServant", "fireCook"] },
      { id: "lateMessage", name: "늦은 전갈", w: 25, enemies: ["hornedServant", "tornHerald"] },
    ],
    two: [
      { id: "ashLaugh", name: "재와 웃음", w: 22, enemies: ["laughingJester", "ashMaid"] },
      { id: "debtAsh", name: "빚과 재", w: 20, enemies: ["ashMaid", "courtTreasurer"] },
      { id: "beforeCold", name: "식기 전에", w: 20, enemies: ["fireCook", "tornHerald"] },
      { id: "redVault", name: "붉은 금고", w: 20, enemies: ["redGuard", "courtTreasurer"] },
      { id: "waxService", name: "밀랍 시중", w: 18, enemies: ["hornedServant", "waxSculptor"] },
    ],
    three: [
      { id: "risenGuard", name: "다시 서는 근위", w: 15, enemies: ["redGuard", "hornedServant", "tornHerald"] },
      { id: "burningLedger", name: "타는 장부", w: 15, enemies: ["redGuard", "ashMaid", "courtTreasurer"] },
      { id: "hallLaugh", name: "복도의 웃음", w: 15, enemies: ["hornedServant", "laughingJester", "ashMaid"] },
      { id: "endlessFeast", name: "끝나지 않는 연회", w: 14, enemies: ["fireCook", "laughingJester", "tornHerald"] },
      { id: "waxFace", name: "본뜬 얼굴", w: 14, enemies: ["redGuard", "tornHerald", "waxSculptor"] },
      { id: "salaryDay", name: "녹봉 받는 날", w: 13, enemies: ["hornedServant", "courtTreasurer", "waxSculptor"] },
      { id: "kitchenFire", name: "부엌의 불", w: 14, enemies: ["hornedServant", "fireCook", "ashMaid"] },
    ],
    elite: [
      { id: "redChancellor", name: "붉은 재상", base: ["redGuard", "redChancellor"], strong: ["hornedServant", "redChancellor", "tornHerald"] },
      { id: "burningScribe", name: "불타는 서기관", base: ["laughingJester", "burningScribe"], strong: ["hornedServant", "ashMaid", "burningScribe"] },
      { id: "throneSword", name: "옥좌의 검", base: ["throneSword", "courtTreasurer"], strong: ["throneSword", "hornedServant", "waxSculptor"] },
    ],
  },
};

// 뽑는 규칙: 일반 전투의 3마리 풀 확률. 지도 조각 2개부터 deep(PIECE_CONFIG.deep) (엘리트는 강화 조합)
const ENCOUNTER_RULES = { threeChance: 0.4, threeChanceDeep: 0.6, seenWeight: 0.5, soloFights: 3,
  act: { 3: { threeChance: 0.6, threeChanceDeep: 0.75 }, 4: { threeChance: 0.6, threeChanceDeep: 0.75 }, 5: { threeChance: 0.6, threeChanceDeep: 0.75 } } }; // 막마다 다른 값 // soloFights: solo 풀이 있는 막(1막)의 처음 n번은 적 1마리, 그동안 엘리트 방도 나오지 않는다

// 막 보정 × 전투 종류 보정. 체력은 버림, 공격·마법은 반올림. 방어(DEF)는 그대로. 소환체는 보정하지 않는다
// 보스 전투(함께 나오는 적 포함)에는 종류 보정을 곱하지 않는다 (boss: 1)
const ENEMY_SCALE = {
  act: { 1: { hp: 1.2, atk: 1.75 }, 2: { hp: 1.8, atk: 2.15, kind: { elite: { hp: 1.25, atk: 1.7 } } }, 3: { hp: 2.75, atk: 3.0, kind: { boss: { hp: 1.2, atk: 1.35 } } },
    4: { hp: 4.1, atk: 4.0, kind: { boss: { hp: 1.2, atk: 1.35 } } }, // 4막은 4막에 들어오는 원정대로 끝까지 돌려 맞춘 값 (돌파 약 70%). kind = 그 막에서만 다른 종류 보정 (3막 보스, 2026-12-24 content/balance.md)
    5: { hp: 7, atk: 10, kind: { boss: { hp: 1.2, atk: 1.35 } } } }, // 5막도 같은 방법으로 맞춘 값 (돌파 약 70%, 2026-12-25 content/balance.md)
  kind: { battle: { hp: 1.25, atk: 1.65 }, elite: { hp: 1.15, atk: 1.6 }, boss: { hp: 1.12, atk: 1.12 } },
};
