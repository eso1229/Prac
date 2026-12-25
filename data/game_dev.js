// 개발용 적 (진짜 1막 적은 18번에서 data/game_enemies.js에 들어온다)
const DEV_ENEMIES = {
  dummy: { name: "허수아비", hp: 40, atk: 6, def: 8, acts: [
    { id: "swing", name: "내려치기", w: 60, target: "ally", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.0 }] },
    { id: "crouch", name: "웅크리기", w: 40, target: "self", fx: [{ op: "shield", stat: "def", k: 1.0 }] },
  ] },
  straw: { name: "짚단", hp: 30, atk: 5, acts: [
    { id: "poke", name: "찌르기", w: 70, target: "ally", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.0 }] },
    { id: "scatter", name: "짚 흩뿌리기", w: 30, target: "allyAll", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 0.6 }] },
  ] },
  smasher: { name: "망치 해골", hp: 50, atk: 8, def: 5, acts: [
    { id: "bash", name: "휘두르기", w: 60, target: "allyFront", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.0 }] },
    { id: "gather", name: "힘 모으기", w: 40, target: "self", kind: "charge", fx: [{ op: "shield", stat: "def", k: 1.0 }], next: "smash" },
    { id: "smash", name: "분쇄", w: 0, target: "ally", telegraph: true, fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.0 }] },
  ] },
};
DEV_ENEMIES.hexer = { name: "저주 인형", hp: 45, atk: 6, mag: 10, acts: [
  { id: "hex", name: "저주", w: 35, target: "ally", kind: "debuff", fx: [{ op: "status", key: "weak", n: 2 }] },
  { id: "fume", name: "독 연기", w: 35, target: "allyAll", kind: "debuff", fx: [{ op: "status", key: "poison", stat: "mag", k: 0.3 }] },
  { id: "mend", name: "실 꿰매기", w: 30, target: "self", kind: "buff", fx: [{ op: "status", key: "regen", n: 2 }] },
] };
DEV_ENEMIES.wraith = { name: "서리 망령", hp: 40, atk: 5, mag: 8, acts: [
  { id: "drain", name: "기운 빨기", w: 30, target: "ally", kind: "debuff", fx: [{ op: "status", key: "exhaust", n: 2 }] },
  { id: "dread", name: "절망의 속삭임", w: 20, target: "ally", kind: "debuff", fx: [{ op: "status", key: "despair", n: 1 }] },
  { id: "crack", name: "뼈 금 가게", w: 25, target: "ally", kind: "debuff", fx: [{ op: "status", key: "fracture", n: 2 }] },
  { id: "frost", name: "서리 손톱", w: 25, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.5 }, { op: "status", key: "freeze", n: 2 }] },
] };
DEV_ENEMIES.devJailer = { name: "옥졸", hp: 45, atk: 8, acts: [
  { id: "bash", name: "방패 밀치기", w: 50, target: "allyFront", fx: [{ op: "dmg", stat: "atk", k: 1 }, { op: "push", n: 1 }] },
  { id: "chain", name: "사슬 끌기", w: 50, target: "allyBack", fx: [{ op: "dmg", stat: "atk", k: 0.6 }, { op: "pull", n: 2 }] },
] };
Object.assign(GAME_ENEMIES, DEV_ENEMIES);

// 개발용 시험 전투 (개발자 메뉴에서만 연다)
const DEV_SETUPS = {
  small: {
    allies: [{ key: "a1", name: "가렌" }, { key: "a2", name: "리아" }],
    enemies: [{ key: "dummy" }, { key: "dummy" }, { key: "straw" }],
  },
  full: {
    allies: [{ key: "a1", name: "가렌" }, { key: "a2", name: "리아" }, { key: "a3", name: "토비" }, { key: "a4", name: "세라" }],
    enemies: [{ key: "smasher" }, { key: "dummy" }, { key: "straw" }, { key: "straw" }],
  },
};

// 원정과 별개로 호위 해제, 이동 위력 감소와 범위 연계를 시험한다.
DEV_SETUPS.movement = {
  title: "이동 연습",
  allies: DEV_SETUPS.full.allies,
  enemies: [{ key: "cryptKnight" }, { key: "cursedXbow" }, { key: "skelSpear" }, { key: "icicleThrower" }],
  deck: ["chainPull", "chainWhip", "shieldBash", "formation", "basicAttack"].map(function (id, i) {
    return { id: id, owner: "a" + (1 + i % 4) };
  }),
};

// 대상 종류 시험용 카드 (개발자 메뉴 "대상 시험"에서만 덱에 들어간다)
const DEV_CARDS = {
  devStab: { name: "찌르기", type: "attack", cost: 10, target: "enemy1", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.5 }] },
  devSnipe: { name: "저격", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.2 }] },
  devFan: { name: "부채 투척", type: "attack", cost: 20, target: "enemyN", n: 2, fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 0.9 }] },
  devCleave: { name: "휩쓸기", type: "attack", cost: 20, target: "enemy12All", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 0.8 }] },
  devStorm: { name: "폭풍", type: "attack", cost: 30, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.8 }] },
  devBack: { name: "뒤치기", type: "attack", cost: 15, target: "enemyBack", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.2 }] },
  devRandom: { name: "난사", type: "attack", cost: 10, target: "enemyRandom", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.0 }] },
  devStance: { name: "자세 바꾸기", type: "attack", cost: 10, target: "byPos", byPos: { 1: "enemy1", 2: "enemy12", 3: "enemyAny", 4: "enemyAny" },
    fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.0 }] },
  devBrace: { name: "버티기", type: "defense", cost: 10, target: "self", fx: [{ op: "shield", stat: "def", k: 1.5 }] },
  devCover: { name: "엄호", type: "defense", cost: 10, target: "allyOther", fx: [{ op: "shield", stat: "def", k: 1.4 }] },
  devPair: { name: "둘을 지킨다", type: "defense", cost: 15, target: "allyN", n: 2, fx: [{ op: "shield", stat: "def", k: 1.0 }] },
  devRally: { name: "함께 막기", type: "defense", cost: 20, target: "allyAll", fx: [{ op: "shield", stat: "def", k: 0.6 }] },
  // 효과 시험 (11번)
  devTwin: { name: "세 번 베기", type: "attack", cost: 15, target: "enemy12", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 0.5, hits: 3 }] },
  devLeech: { name: "피 빨기", type: "attack", cost: 15, target: "enemy12", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.0, drain: 0.5 }] },
  devMend: { name: "붕대", type: "skill", cost: 10, target: "ally", fx: [{ op: "heal", stat: "mag", k: 1.5 }] },
  devBlood: { name: "피의 일격", type: "attack", cost: 10, target: "enemyAny", fx: [{ op: "sacrifice", k: 0.1 }, { op: "dmg", kind: "phys", stat: "atk", k: 2.5 }] },
  devBreak: { name: "방패 깨기", type: "attack", cost: 15, target: "enemy12", fx: [{ op: "breakShield" }, { op: "dmg", kind: "phys", stat: "atk", k: 1.0 }] },
  devReap: { name: "거두기", type: "attack", cost: 20, target: "enemy12", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.2 }, { op: "onKill", fx: [{ op: "ap", n: 20 }] }] },
  devAura: { name: "치유의 빛", type: "skill", cost: 30, target: "allyAll", fx: [{ op: "heal", stat: "mag", k: 0.8 }] },
  // 카드 더미 시험 (12번)
  devDraw: { name: "숨 고르기", type: "skill", cost: 10, target: "none", fx: [{ op: "draw", n: 2 }] },
  devSift: { name: "골라내기", type: "skill", cost: 5, target: "none", fx: [{ op: "draw", n: 2 }, { op: "discard", n: 1 }] },
  devToss: { name: "내던지기", type: "attack", cost: 10, target: "enemy12", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.5 }, { op: "discard", n: 1, random: true }] },
  devSeek: { name: "무기 찾기", type: "skill", cost: 10, target: "none", fx: [{ op: "search", filter: { type: "attack" } }] },
  devOnce: { name: "마지막 불꽃", type: "attack", cost: 20, target: "enemyAll", once: true, fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.5 }] },
  devSpark: { name: "불씨 만들기", type: "skill", cost: 10, target: "none", fx: [{ op: "makeTemp", id: "devEmber", n: 2 }] },
  devEmber: { name: "불씨", type: "attack", cost: 0, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.6 }] },
  devHold: { name: "버티는 자세", type: "defense", cost: 10, target: "ally", retain: true, fx: [{ op: "shield", stat: "def", k: 1.5 }] },
  devReserve: { name: "숨 아끼기", type: "skill", cost: 10, target: "self", fx: [{ op: "shield", stat: "def", k: 0.5 }, { op: "reserve", n: 20 }] },
  devOil: { name: "기름 붓기", type: "attack", cost: 10, target: "enemy12", onDrawn: [{ op: "ap", n: 10 }], fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 0.8 }] },
  // 상태 시험 (13번)
  devWeak: { name: "힘 빼기", type: "attack", cost: 10, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 0.5 }, { op: "status", key: "weak", n: 2 }] },
  devBurn: { name: "불붙이기", type: "attack", cost: 10, target: "enemyAny", fx: [{ op: "status", key: "burn", n: 3 }] },
  devPoison: { name: "독 뿌리기", type: "skill", cost: 15, target: "enemyAll", fx: [{ op: "status", key: "poison", stat: "mag", k: 0.5 }] },
  devStun: { name: "머리 치기", type: "attack", cost: 30, target: "enemy12", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 0.5 }, { op: "status", key: "stun", n: 1 }] },
  devRage: { name: "분노", type: "skill", cost: 10, target: "self", fx: [{ op: "status", key: "rage", n: 2 }] },
  devRegen: { name: "약초", type: "skill", cost: 10, target: "ally", fx: [{ op: "status", key: "regen", n: 3 }] },
  devTaunt: { name: "도발", type: "defense", cost: 10, target: "self", fx: [{ op: "shield", stat: "def", k: 0.5 }, { op: "status", key: "taunt", n: 2 }] },
  devCounter: { name: "가시 갑옷", type: "defense", cost: 10, target: "self", fx: [{ op: "status", key: "counter", n: 2 }] },
  devWard: { name: "가호", type: "skill", cost: 10, target: "ally", fx: [{ op: "status", key: "ward", n: 2 }] },
  // 상태 시험 2 (14번)
  devFreeze: { name: "서리 화살", type: "attack", cost: 10, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.5 }, { op: "status", key: "freeze", n: 2 }] },
  devShock: { name: "번개", type: "attack", cost: 10, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.5 }, { op: "status", key: "shock", n: 2 }] },
  devRot: { name: "썩은 손길", type: "skill", cost: 10, target: "enemyAny", fx: [{ op: "status", key: "rot", n: 2 }] },
  devBrand: { name: "낙인 찍기", type: "skill", cost: 10, target: "enemyAny", fx: [{ op: "status", key: "brand", n: 2 }] },
  devCleanse: { name: "정화", type: "skill", cost: 40, target: "ally", fx: [{ op: "cleanse" }] },
  devCure: { name: "해독제", type: "skill", cost: 10, target: "ally", fx: [{ op: "cure", key: "poison" }] },
  devReduce: { name: "찬물", type: "skill", cost: 5, target: "ally", fx: [{ op: "reduce", key: "exhaust", n: 1 }, { op: "reduce", key: "fracture", n: 1 }] },
  // 위치 시험 (15번)
  devShove: { name: "밀치기", type: "attack", cost: 20, target: "enemy1", fx: [{ op: "dmg", stat: "atk", k: 1 }, { op: "push", n: 1 }] },
  devHook: { name: "갈고리", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", stat: "atk", k: 0.6 }, { op: "pull", n: 2 }] },
  devSwap: { name: "자리 교환", type: "skill", cost: 10, target: "allyN", n: 2, fx: [{ op: "swap" }] },
  devRetreat: { name: "후퇴", type: "skill", cost: 10, target: "self", fx: [{ op: "shield", stat: "def", k: 1 }, { op: "push", n: 1 }] },
  devVanguard: { name: "선봉의 방패", type: "defense", cost: 20, target: "self", fx: [{ op: "shield", stat: "def", k: 1 }, { op: "shield", stat: "def", k: 1, ownerPos: [1] }] },
  devSniper: { name: "저격", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", stat: "atk", k: 1 }, { op: "dmg", stat: "atk", k: 1, ownerPos: [3, 4] }] },
  devJunk: { name: "고철", type: "attack", cost: 5, target: "enemy12", onDiscard: [{ op: "draw", n: 1 }], fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 0.6 }] },
};
Object.assign(GAME_CARDS, DEV_CARDS);

// 개발용 정수 (개발자 메뉴 "정수 받기 (새)"에서만)
const DEV_ESSENCES = {
  devBlade: { name: "시험 칼날", grade: "common", cards: [{ id: "devStab", n: 2 }, { id: "devCleave", n: 1 }] },
  devWall: { name: "시험 방벽", grade: "rare", cards: [{ id: "devBrace", n: 2 }, { id: "devCover", n: 1 }, { id: "devRally", n: 1 }] },
  devStar: { name: "시험 별", grade: "epic", cards: [{ id: "devStorm", n: 2 }, { id: "devSnipe", n: 2 }, { id: "devFan", n: 1 }] },
  devCrown: { name: "시험 왕관", grade: "legend", cards: [{ id: "devRandom", n: 3 }, { id: "devBack", n: 2 }] },
};
Object.assign(GAME_ESSENCES, DEV_ESSENCES);
DEV_SETUPS.fx = {
  allies: [{ key: "a1", name: "가렌", hp: 60, maxHp: 100 }, { key: "a2", name: "리아" }, { key: "a3", name: "토비", hp: 70, maxHp: 100 }],
  enemies: [{ key: "dummy", hp: 25 }, { key: "smasher" }, { key: "straw" }],
  deck: ["devTwin", "devLeech", "devMend", "devBlood", "devBreak", "devReap", "devAura", "devTwin", "devLeech", "devMend", "devBlood", "devBreak", "devReap", "basicDefense", "basicDefense"]
    .map(function (id, i) { return { id: id, owner: ["a1", "a2", "a3"][i % 3] }; }),
};
DEV_SETUPS.piles = {
  allies: [{ key: "a1", name: "가렌" }, { key: "a2", name: "리아" }, { key: "a3", name: "토비" }],
  enemies: [{ key: "dummy" }, { key: "straw" }, { key: "straw" }],
  deck: ["devDraw", "devSift", "devToss", "devSeek", "devOnce", "devSpark", "devHold", "devReserve", "devOil", "devOil", "devJunk", "devJunk",
    "basicAttack", "basicAttack", "basicDefense", "devDraw", "devSift", "basicAttack"].map(function (id, i) { return { id: id, owner: ["a1", "a2", "a3"][i % 3] }; }),
};
DEV_SETUPS.status = {
  allies: [{ key: "a1", name: "가렌" }, { key: "a2", name: "리아" }, { key: "a3", name: "토비" }],
  enemies: [{ key: "dummy" }, { key: "hexer" }, { key: "straw" }],
  deck: ["devWeak", "devBurn", "devPoison", "devStun", "devRage", "devRegen", "devTaunt", "devCounter", "devWard", "devWeak", "devStun", "devTaunt",
    "basicAttack", "basicAttack", "basicDefense"].map(function (id, i) { return { id: id, owner: ["a1", "a2", "a3"][i % 3] }; }),
};
DEV_SETUPS.status2 = {
  allies: [{ key: "a1", name: "가렌" }, { key: "a2", name: "리아" }, { key: "a3", name: "토비" }],
  enemies: [{ key: "dummy" }, { key: "wraith" }, { key: "hexer" }],
  deck: ["devFreeze", "devShock", "devRot", "devBrand", "devCleanse", "devCure", "devReduce", "devFreeze", "devShock", "devFreeze", "devShock", "devBrand",
    "basicAttack", "basicAttack", "basicDefense"].map(function (id, i) { return { id: id, owner: ["a1", "a2", "a3"][i % 3] }; }),
};
DEV_SETUPS.pos = {
  allies: [{ key: "a1", name: "가렌" }, { key: "a2", name: "리아" }, { key: "a3", name: "토비" }, { key: "a4", name: "미라" }],
  enemies: [{ key: "straw" }, { key: "devJailer" }, { key: "dummy" }, { key: "straw" }],
  deck: ["devShove", "devHook", "devSwap", "devRetreat", "devVanguard", "devSniper", "devShove", "devHook", "devSwap", "devVanguard", "devSniper", "devRetreat",
    "basicAttack", "basicAttack", "basicDefense", "basicDefense"].map(function (id, i) { return { id: id, owner: ["a1", "a2", "a3", "a4"][i % 4] }; }),
};
DEV_SETUPS.targets = {
  allies: [{ key: "a1", name: "가렌" }, { key: "a2", name: "리아" }, { key: "a3", name: "토비" }],
  enemies: DEV_SETUPS.full.enemies,
  deck: ["devStab", "devSnipe", "devFan", "devCleave", "devStorm", "devBack", "devRandom", "devStance", "devBrace", "devCover", "devPair", "devRally"]
    .map(function (id, i) { return { id: id, owner: ["a1", "a2", "a3"][i % 3] }; }),
};
// 1막 몬스터 정수 시험 (20번): 대원마다 정수 2개 (덱은 정수 카드만). 부푼 몸(+35)은 장착할 때 더하는 특성이라 여기서는 체력을 직접 적는다
DEV_SETUPS.ess1 = {
  allies: [{ key: "a1", name: "가렌", essences: ["graveKeeper", "crusher"] }, { key: "a2", name: "리아", hp: 135, maxHp: 135, essences: ["ghoul", "bloated"] },
    { key: "a3", name: "토비", essences: ["archer", "graveWitch"] }, { key: "a4", name: "미라", essences: ["weeper", "corpsePriest"] }],
  enemies: [{ key: "graveKeeper" }, { key: "ghoul" }, { key: "archer" }, { key: "weeper" }],
};
// 2막 몬스터 정수 시험 (구현 54번): 대원마다 정수 2개, 적은 2막 일반 적
DEV_SETUPS.ess2a = {
  allies: [{ key: "a1", name: "가렌", essences: ["cryptKnight", "bonePile"] }, { key: "a2", name: "리아", essences: ["skelSpear", "cursedXbow"] },
    { key: "a3", name: "토비", essences: ["bloodZealot", "inquisitor"] }, { key: "a4", name: "미라", essences: ["choirWraith", "embalmer"] }],
  enemies: [{ key: "cryptKnight" }, { key: "choirWraith" }, { key: "embalmer" }, { key: "cursedXbow" }],
};
// 2막 엘리트 정수 3 (구현 56번): 결속·질풍·성물함
DEV_SETUPS.ess2b = {
  allies: [{ key: "a1", name: "가렌", essences: ["deathCommander"] }, { key: "a2", name: "리아", essences: ["wraithRider"] }, { key: "a3", name: "토비", essences: ["archbishop"] }],
  enemies: [{ key: "cryptKnight" }, { key: "choirWraith" }, { key: "embalmer" }, { key: "cursedXbow" }],
};
// 2막 보스 정수 3 (구현 56번): 일월·판결·지휘 (지휘는 3열에서 시작)
DEV_SETUPS.ess3a = {
  allies: [{ key: "a1", name: "가렌", essences: ["frostWarden", "iceGorger"] }, { key: "a2", name: "리아", essences: ["snowHound", "glacierButcher"] },
    { key: "a3", name: "토비", essences: ["icicleThrower", "breathThief"] }, { key: "a4", name: "미라", essences: ["frostBreath", "iceCarver"] }],
  enemies: [{ key: "frostWarden" }, { key: "snowHound" }, { key: "iceCarver" }, { key: "breathThief" }],
};
DEV_SETUPS.ess3b = { // 3막 엘리트·보스 정수 6
  allies: [{ key: "a1", name: "가렌", essences: ["frozenCaptain", "frozenColossus"] }, { key: "a2", name: "리아", essences: ["blizzardHunter"] },
    { key: "a3", name: "토비", essences: ["frostMidwife", "mirrorLady"] }, { key: "a4", name: "미라", essences: ["frostBroker"] }],
  enemies: [{ key: "frostWarden" }, { key: "snowHound" }, { key: "iceCarver" }, { key: "breathThief" }],
};
DEV_SETUPS.ess2c = {
  allies: [{ key: "a1", name: "가렌", essences: ["sunStatue"] }, { key: "a2", name: "리아", essences: ["heresyJudge"] }, { key: "a3", name: "토비", essences: ["choirMaster"] }],
  enemies: [{ key: "cryptKnight" }, { key: "choirWraith" }, { key: "embalmer" }, { key: "cursedXbow" }],
};
// 1막 엘리트·보스 정수 시험 (구현 24번): 3명이 2개씩 (수문장+조종, 처형인+묘혈, 강령+서약)
DEV_SETUPS.ess2 = {
  allies: [{ key: "a1", name: "가렌", essences: ["gatekeeper", "funeralBell"] }, { key: "a2", name: "리아", essences: ["executioner", "graveDigger"] },
    { key: "a3", name: "토비", essences: ["necromancer", "ashBride"] }],
  enemies: [{ key: "graveKeeper" }, { key: "ghoul" }, { key: "archer" }, { key: "weeper" }],
};
// 공용 일반 정수 시험 (구현 25번): 13개를 4명에게 나눠 장착
DEV_SETUPS.common1 = {
  allies: [{ key: "a1", name: "가렌", essences: ["wanderSoldier", "sentinel", "porter"] }, { key: "a2", name: "리아", essences: ["hunter", "jailer", "thief"] },
    { key: "a3", name: "토비", essences: ["herald", "pilgrim", "torchbearer"] }, { key: "a4", name: "미라", essences: ["herbalist", "apprentice", "wanderPriest", "cook"] }],
  enemies: [{ key: "graveKeeper" }, { key: "ghoul" }, { key: "archer" }, { key: "weeper" }],
  food: 2,
};
// 공용 희귀 정수 1차 7 시험 (구현 32번): 중독·화상·감전·빙결·기절
DEV_SETUPS.rare1 = {
  allies: [{ key: "a1", name: "가렌", essences: ["hammerMonk", "flameMonk"] }, { key: "a2", name: "리아", essences: ["thunderKnight", "frostHunter"] },
    { key: "a3", name: "토비", essences: ["stormMage", "viperTamer"] }, { key: "a4", name: "미라", essences: ["frostMage"] }],
  enemies: [{ key: "graveKeeper" }, { key: "ghoul" }, { key: "archer" }, { key: "weeper" }],
};
// 공용 희귀 정수 2차 7 시험 (구현 33번): 방어·버프·유틸. 금화 뿌리기용 골드 100, 거한은 최대 체력 115로
DEV_SETUPS.rare2 = {
  allies: [{ key: "a1", name: "가렌", hp: 115, maxHp: 115, essences: ["giant", "shieldKnight"] }, { key: "a2", name: "리아", essences: ["warSmith", "moneyChanger"] },
    { key: "a3", name: "토비", essences: ["alchemist", "silentMonk"] }, { key: "a4", name: "미라", essences: ["drummer"] }],
  enemies: [{ key: "graveKeeper" }, { key: "ghoul" }, { key: "archer" }, { key: "weeper" }],
  gold: 100,
};
// 공용 에픽 정수 시험 (구현 34번): 9개를 4명에게 나눠 장착
DEV_SETUPS.epic1 = {
  allies: [{ key: "a1", name: "가렌", essences: ["bloodKnight", "duelist"] }, { key: "a2", name: "리아", essences: ["tactician", "archivist"] },
    { key: "a3", name: "토비", essences: ["ashMage", "astrologer", "curseWeaver"] }, { key: "a4", name: "미라", essences: ["mercySaint", "wraithHunter"] }],
  enemies: [{ key: "graveKeeper" }, { key: "ghoul" }, { key: "archer" }, { key: "weeper" }],
};
// 공용 레전더리 정수 시험 (구현 35번): 4명에게 1개씩
DEV_SETUPS.legend1 = {
  allies: [{ key: "a1", name: "가렌", essences: ["oldCommander"] }, { key: "a2", name: "리아", essences: ["timeThief"] },
    { key: "a3", name: "토비", essences: ["ashProphet"] }, { key: "a4", name: "미라", essences: ["atoningSaint"] }],
  enemies: [{ key: "graveKeeper" }, { key: "ghoul" }, { key: "archer" }, { key: "weeper" }],
};
// 공용 장비 시험 (구현 37번): 특수효과 장비를 4명에게 (시험 전투는 장비 스탯을 더하지 않는다. 효과와 카드만)
DEV_SETUPS.gear1 = {
  allies: [{ key: "a1", name: "가렌", essences: ["hammerMonk"], gear: ["heavyBlade", "citadelHelm", "thornArmor", "oathBoots"] },
    { key: "a2", name: "리아", essences: ["flameMonk"], gear: ["dawnBlade", "scorchedHood", "chainShirt", "knightGreaves"] },
    { key: "a3", name: "토비", essences: ["frostMage"], gear: ["witchStaff", "frostCrown", "lifeTreeArmor", "stokerBoots"] },
    { key: "a4", name: "미라", essences: ["stormMage"], gear: ["stillScepter", "rodHelm", "raggedCloak", "gamblerPants"] }],
  enemies: [{ key: "graveKeeper" }, { key: "ghoul" }, { key: "archer" }, { key: "weeper" }],
};
// 1막 고유 장비 시험 (구현 38번): 엘리트·보스 장비를 4명에게 (장비 스탯은 더하지 않는다)
// 2막 고유 장비 시험 (구현 57번): 엘리트 6 + 보스 일부 (나머지 보스 장비는 "2막 고유 모두"로 정비에서)
DEV_SETUPS.gear3 = {
  allies: [{ key: "a1", name: "가렌", essences: ["deathCommander"], gear: ["bondShield", "cmHelm", "eclipsePlate"] },
    { key: "a2", name: "리아", essences: ["wraithRider"], gear: ["riderLance", "hoofBoots", "judgeHood"] },
    { key: "a3", name: "토비", essences: ["archbishop"], gear: ["bishopStaff", "sealedRobe", "moonShard"] },
    { key: "a4", name: "미라", essences: ["heresyJudge"], gear: ["judgeLedger", "choirBoots", "inqRobe"] }],
  enemies: [{ key: "cryptKnight" }, { key: "choirWraith" }, { key: "embalmer" }, { key: "cursedXbow" }],
};
DEV_SETUPS.gear2 = {
  allies: [{ key: "a1", name: "가렌", essences: ["gatekeeper"], gear: ["gateSpear", "gateHelm", "gatePlate", "muddyBoots"] },
    { key: "a2", name: "리아", essences: ["executioner"], gear: ["execAxe", "bloodHood", "necroShroud", "boneBoots"] },
    { key: "a3", name: "토비", essences: ["funeralBell"], gear: ["bellMace", "ringerHood", "belfryMail"] },
    { key: "a4", name: "미라", essences: ["necromancer"], gear: ["diggerSpade", "ashVeil", "weddingGown"] }],
  enemies: [{ key: "graveKeeper" }, { key: "ghoul" }, { key: "archer" }, { key: "weeper" }],
};
// 유물 시험 (구현 39~40번): 유물을 모두 가진 파티 (희생·밀기·버리기·회복·빙결 정수)
DEV_SETUPS.relic1 = {
  allies: [{ key: "a1", name: "가렌", essences: ["jailer", "bloodKnight"] }, { key: "a2", name: "리아", essences: ["herald", "frostMage"] },
    { key: "a3", name: "토비", essences: ["drummer", "alchemist"] }, { key: "a4", name: "미라", hp: 70, essences: ["herbalist", "wanderPriest"] }],
  enemies: [{ key: "graveKeeper" }, { key: "ghoul" }, { key: "archer" }, { key: "weeper" }],
  relics: Object.keys(GAME_RELICS),
};
// 이벤트 전용 정수 6종 시험 (구현 45번)
DEV_SETUPS.event1 = {
  allies: [{ key: "a1", name: "가렌", essences: ["arena", "stolenMap"] }, { key: "a2", name: "리아", essences: ["lantern", "herald"] },
    { key: "a3", name: "토비", essences: ["bridalHost"] }, { key: "a4", name: "미라", hp: 80, essences: ["lateLetter", "surveyor"] }],
  enemies: [{ key: "graveKeeper" }, { key: "ghoul" }, { key: "archer" }, { key: "weeper" }],
};
// 시험 장비 (구현 36번): 칸마다 1개, 등급마다 1개. 진짜 장비는 37번부터
Object.assign(GAME_EQUIPMENT, {
  devSword: { name: "시험용 검", slot: "weapon", grade: "common", stats: { atk: 2 }, desc: "날이 무디다." },
  devHood: { name: "시험용 두건", slot: "head", grade: "rare", stats: { mag: 4, def: 2 }, desc: "재 냄새가 밴 두건." },
  devMail: { name: "시험용 사슬옷", slot: "body", grade: "epic", stats: { hp: 60, def: 3 }, cards: [{ id: "bodyBlock", n: 1 }], desc: "고리 몇 개가 빠졌다." },
  devBoots: { name: "시험용 장화", slot: "legs", grade: "legend", stats: { hp: 110, atk: 5 }, desc: "한 번도 젖은 적이 없다." },
});
const DEV_GEAR_KEYS = ["devSword", "devHood", "devMail", "devBoots"];

// 5막 미리보기는 진행 중인 원정을 건드리지 않는다. 4막 도달 표본에 맞춘 시험 대원 4명, 정수 21개.
DEV_SETUPS.court = {
  grow: { hand: 2, ap: 15 },
  allies: [
    ["베른", "crestKnight", "cryptKnight", "graveKeeper", "sentinel", "crusher", "wanderSoldier"],
    ["아델", "archer", "hunter", "cursedXbow", "herald", "snowHound"],
    ["소른", "flameMonk", "torchbearer", "stormMage", "frostMage", "weeper"],
    ["로즈", "herbalist", "pilgrim", "wanderPriest", "bloodBarber", "corpsePriest"],
  ].map((row, i) => ({ key: "court" + i, seat: i, name: row[0], hp: 320, atk: 22, def: 21, mag: 20, lv: 6, essences: row.slice(1) })),
};

// 일반 원정과 독립된 궁정 정수 11종 시험
DEV_SETUPS.courtEss = {
  title: "궁정 정수 11종",
  grow: DEV_SETUPS.court.grow,
  allies: DEV_SETUPS.court.allies.map((u, i) => ({ ...u, essences: [
    ["throneSword", "redGuard", "hornedServant"],
    ["courtTreasurer", "tornHerald", "laughingJester"],
    ["ashMaid", "burningScribe", "fireCook"],
    ["redChancellor", "waxSculptor"]
  ][i] }))
};
