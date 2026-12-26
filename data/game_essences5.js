// 해 뜨지 않는 궁정 (content/essences-list-12.md). 왕과 인형은 정수를 주지 않는다.
Object.assign(GAME_ESSENCES, {
  hornedServant: { name: "은쟁반의 정수", grade: "rare",
    trait: { name: "받쳐 드는 손", desc: "아군 턴이 시작될 때, 체력 비율이 가장 낮은 아군 1명(자신도 센다)에게 방어막 방어력×1.0.", tray: 1 },
    cards: [{ id: "hsHorn", n: 2 }, { id: "hsHelp", n: 1 }, { id: "hsBow", n: 1 }] },
  ashMaid: { name: "재의 정수", grade: "epic",
    trait: { name: "쓸어 담은 재", desc: "아군 턴이 끝날 때 손에 남은 카드 1장을 골라 태울 수 있다 (이번 전투에서 제외). 이 정수로 태울 때마다 전투가 끝날 때까지 원정대 모두가 주는 피해 +5% (최대 +50%).", sweepAsh: { per: 5, max: 50 } },
    cards: [{ id: "amBroom", n: 2 }, { id: "amDust", n: 1 }, { id: "amFire", n: 1 }] },
  redGuard: { name: "붉은 갑옷의 정수", grade: "rare",
    trait: { name: "앞을 막는 몸", desc: "다른 아군이 적에게 받는 피해의 30%를 덜어 낸다. 이 대원은 덜어 낸 피해의 절반만 대신 받는다 (자기 방어막으로 막을 수 있다).", redArmor: { part: 0.3, take: 0.5 } },
    cards: [{ id: "rgPush", n: 1 }, { id: "rgRed", n: 2 }, { id: "rgRoll", n: 1 }] },
  laughingJester: { name: "웃음의 정수", grade: "epic",
    trait: { name: "거짓 사본", desc: "턴마다 이 대원이 처음 쓴 공격 카드의 거짓 사본을 손에 넣는다. 거짓 사본은 비용 0, 피해 -50%인 임시 카드다. 상태 이상은 그대로 건다.", falseCopy: 0.5 },
    cards: [{ id: "ljBall", n: 2 }, { id: "ljStab", n: 1 }, { id: "ljTear", n: 1 }] },
  courtTreasurer: { name: "셈의 정수", grade: "rare",
    trait: { name: "거스름돈", desc: "전투 동안 원정대가 낸 행동력을 모두 더해, 100이 될 때마다 행동력 +5, 카드 1장 뽑기. 남은 셈은 다음 턴으로 이어지고, 얼마나 남았는지 늘 보인다.", changeAp: { every: 100, ap: 5, draw: 1 } },
    cards: [{ id: "ctLedger", n: 2 }, { id: "ctPay", n: 1 }, { id: "ctTax", n: 1 }] },
  tornHerald: { name: "찢긴 날개의 정수", grade: "rare",
    trait: { name: "내리꽂기", desc: "체력 비율이 가장 낮은 적이 원정대 모두에게 받는 피해 +15% (적이 하나면 늘 그 적이다. 비율이 같으면 앞 칸).", diveWing: 15 },
    cards: [{ id: "trFeather", n: 2 }, { id: "trDive", n: 1 }, { id: "trNews", n: 1 }] },
  fireCook: { name: "불 먹는 입의 정수", grade: "epic",
    trait: { name: "불을 삼킨 배", desc: "적이 화상과 중독으로 잃은 체력의 60%만큼, 체력 비율이 가장 낮은 아군이 회복한다. 누가 건 것이든 된다.", eatFlame: 0.6 },
    cards: [{ id: "fkKnife", n: 2 }, { id: "fkOil", n: 1 }, { id: "fkSoup", n: 1 }] },
  waxSculptor: { name: "밀랍의 정수", grade: "epic",
    trait: { name: "본뜨기", desc: "이 대원의 카드가 아군에게 방어막을 주면, 그 카드의 대상이 아닌 아군 가운데 방어막이 가장 적은 1명도 똑같은 양을 얻는다. 아군 전원에게 주는 카드에는 듣지 않는다.", waxCopy: 1 },
    cards: [{ id: "wsPour", n: 1 }, { id: "wsCast", n: 2 }, { id: "wsPot", n: 1 }] },
  redChancellor: { name: "붉은 인장의 정수", grade: "legend",
    trait: { name: "거듭 내리는 명", desc: "다른 대원이 한 턴에 두 번째로 쓰는 카드의 비용 -15 (대원마다 턴에 한 번, 0 아래로는 줄지 않는다).", sealCut: 15 },
    cards: [{ id: "rcStamp", n: 2 }, { id: "rcHurry", n: 1 }, { id: "rcBlade", n: 1 }, { id: "rcOrder", n: 1 }] },
  burningScribe: { name: "타는 글의 정수", grade: "epic",
    trait: { name: "되읽기", desc: "아군 턴이 시작될 때, 지난 아군 턴에 원정대가 마지막으로 쓴 공격 카드의 임시 사본을 손에 넣는다 (비용 -15. 임시 카드는 베끼지 않는다). 사본은 원래 카드의 주인이 쓴다.", readAgain: 15 },
    cards: [{ id: "bsLine", n: 2 }, { id: "bsWrite", n: 1 }, { id: "bsRead", n: 1 }] },
  throneSword: { name: "빈 옥좌의 정수", grade: "legend",
    trait: { name: "세 걸음", desc: "전투의 세 번째 아군 턴마다(3, 6, 9…) 이 대원이 주는 피해 +100%, 다른 아군이 주는 피해 +40%. 나머지 아군 턴이 시작될 때는 이 대원이 방어막 방어력×1.6을 얻는다. 남은 걸음이 늘 보인다.", threeSteps: { every: 3, self: 100, others: 40, k: 1.6 } },
    cards: [{ id: "tsAim", n: 2 }, { id: "tsLift", n: 1 }, { id: "tsJudge", n: 1 }, { id: "tsSlash", n: 1 }] }
});
ESSENCE_GROUPS.act5 = ["hornedServant", "ashMaid", "redGuard", "laughingJester", "courtTreasurer", "tornHerald", "fireCook", "waxSculptor"];
ESSENCE_GROUPS.act5Elite = ["redChancellor", "burningScribe", "throneSword"];

Object.assign(GAME_CARDS, {
  // 은쟁반의 정수
  hsHorn: { name: "뿔로 받기", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.7 }, { op: "courtBreak", n: 1 }] },
  hsHelp: { name: "부축", type: "defense", cost: 15, target: "ally", fx: [{ op: "shield", stat: "def", k: 2 }, { op: "cure", key: "longest" }] },
  hsBow: { name: "깊은 절", type: "skill", cost: 10, target: "ally", fx: [{ op: "status", key: "rage", n: 1 }, { op: "draw", n: 1 }] },
  // 재의 정수
  amBroom: { name: "재투성이 빗자루", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.9 }, { op: "status", key: "burn", n: 1 }] },
  amDust: { name: "먼지 털기", type: "attack", cost: 25, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.6 }] },
  amFire: { name: "아궁이에 넣기", type: "skill", cost: 5, target: "none", fx: [{ op: "burnPick", n: 1 }, { op: "ap", n: 10 }, { op: "draw", n: 1 }] },
  // 붉은 갑옷의 정수
  rgPush: { name: "방패로 밀기", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.4 }] },
  rgRed: { name: "붉은 방패", type: "defense", cost: 15, target: "ally", fx: [{ op: "shield", stat: "def", k: 3 }] },
  rgRoll: { name: "갑옷째 구르기", type: "attack", cost: 25, target: "enemyAll", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.5 }] },
  // 웃음의 정수
  ljBall: { name: "공 던지기", type: "attack", cost: 20, target: "enemyRandom", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 0.68, randomHits: 4 }] },
  ljStab: { name: "웃으며 찌르기", type: "attack", cost: 25, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 3.3 }] },
  ljTear: { name: "찢은 대본", type: "skill", cost: 15, target: "enemyAll", fx: [{ op: "status", key: "weak", n: 1 }, { op: "draw", n: 1 }] },
  // 셈의 정수
  ctLedger: { name: "장부로 치기", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 2 }] },
  ctPay: { name: "밀린 녹봉", type: "defense", cost: 20, target: "allyAll", fx: [{ op: "shield", stat: "def", k: 0.9 }] },
  ctTax: { name: "세금 걷기", type: "skill", cost: 10, target: "none", fx: [{ op: "reserve", n: 15 }, { op: "draw", n: 1 }] },
  // 찢긴 날개의 정수
  trFeather: { name: "깃 던지기", type: "attack", cost: 10, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.4 }] },
  trDive: { name: "곤두박질", type: "attack", cost: 25, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 3.4 }] },
  trNews: { name: "늦은 소식", type: "skill", cost: 10, target: "enemyAny", fx: [{ op: "status", key: "brand", n: 1 }, { op: "draw", n: 1 }] },
  // 불 먹는 입의 정수
  fkKnife: { name: "달군 식칼", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.3 }, { op: "status", key: "burn", n: 2 }] },
  fkOil: { name: "끓는 기름", type: "attack", cost: 25, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1 }, { op: "status", key: "burn", n: 2 }] },
  fkSoup: { name: "한 국자", type: "skill", cost: 15, target: "ally", fx: [{ op: "heal", stat: "maxHp", k: 0.15 }] },
  // 밀랍의 정수
  wsPour: { name: "밀랍 붓기", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.8 }, { op: "status", key: "weak", n: 1 }] },
  wsCast: { name: "틀 씌우기", type: "defense", cost: 15, target: "ally", fx: [{ op: "shield", stat: "def", k: 2.9 }] },
  wsPot: { name: "끓는 솥", type: "attack", cost: 25, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.6 }] },
  // 붉은 인장의 정수
  rcStamp: { name: "붉은 인장 찍기", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.4 }, { op: "status", key: "brand", n: 1 }, { op: "courtBreak", n: 1 }] },
  rcHurry: { name: "재촉", type: "skill", cost: 15, target: "allyAll", fx: [{ op: "status", key: "rage", n: 1 }, { op: "draw", n: 1 }] },
  rcBlade: { name: "붉은 칼", type: "attack", cost: 30, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 4.8 }] },
  rcOrder: { name: "어명", type: "skill", cost: 5, target: "none", fx: [{ op: "nextCut", n: 15 }, { op: "draw", n: 1 }] },
  // 타는 글의 정수
  bsLine: { name: "불붙은 줄 긋기", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.9 }, { op: "status", key: "burn", n: 1 }] },
  bsWrite: { name: "옮겨 적기", type: "attack", cost: 25, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.6 }] },
  bsRead: { name: "탄 자리 읽기", type: "skill", cost: 15, target: "none", fx: [{ op: "fromExile", normalCost: true }, { op: "draw", n: 1 }] },
  // 빈 옥좌의 정수
  tsAim: { name: "겨누기", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.1 }] },
  tsLift: { name: "칼 들어 올리기", type: "defense", cost: 20, target: "ally", fx: [{ op: "shield", stat: "def", k: 2.6 }, { op: "status", key: "rage", n: 1 }] },
  tsJudge: { name: "옥좌의 심판", type: "attack", cost: 45, target: "enemyAll", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 3 }] },
  tsSlash: { name: "내려치기", type: "attack", cost: 30, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 4.6 }, { op: "courtBreak", n: 1 }] },
});
