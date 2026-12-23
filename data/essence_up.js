// 정수 강화 ①②③ (구현 43번 전, content/essences-list-3·7·8.md "강화 ①②③"). 규칙은 js/engine/essup.js
// 공용 정수와 이벤트 전용 정수만 강화한다 (몬스터·보스 정수는 강화하지 않는다). 강화 n단계 = 앞에서부터 n개를 차례로 적용
// 한 단계: { d: 화면에 보일 글, c: 카드 id, i: 카드 효과 번호, set: { 그 효과에 덮어쓸 값 }, cost: 새 비용, fx: [효과 전체를 바꿈], add: [효과를 뒤에 더함], n: 장수 +n, t: { 특성 값 바꿈 } }
// 문서의 수치가 지금 기본값보다 낮으면(개편 뒤 기본값이 오른 카드) 기본값의 약 +25%로 정했다: 약초 찜질 2.0, 짧은 기도 1.75, 치유의 손 2.5, 손을 얹다 2.2
const ESSENCE_UP_MAX = 3;
const ESSENCE_UP = {
  // ---- 일반 ----
  wanderSoldier: [{ d: "베기 ATK×1.5", c: "slash", i: 0, set: { k: 1.5 } }, { d: "선제공격 +30%", t: { firstAttack: 30 } }, { d: "방패 올리기 +1장", c: "raiseShield", n: 1 }],
  hunter: [{ d: "조준 사격 ATK×1.5", c: "aimShot", i: 0, set: { k: 1.5 } }, { d: "원거리 +30%", t: { backRow: { from: 3, dmgOut: 30 } } }, { d: "후퇴에 카드 1장 뽑기", c: "fallBack", add: [{ op: "draw", n: 1 }] }],
  herbalist: [{ d: "약초 찜질 MAG×2.0", c: "herbPack", i: 0, set: { k: 2 } }, { d: "약초 지식 +35%", t: { healOut: 35 } }, { d: "해독제 비용 0", c: "antidote", cost: 0 }],
  jailer: [{ d: "갈고리 ATK×1.3", c: "chainHook", i: 0, set: { k: 1.3 } }, { d: "쇠사슬 추가 피해 ×0.7", t: { pushHit: 0.7 } }, { d: "걷어차기 +1장", c: "kick", n: 1 }],
  herald: [{ d: "급보 3장 뽑기", c: "dispatch", i: 0, set: { n: 3 } }, { d: "빠른 발 시작 드로우 +2", t: { startDraw: 2 } }, { d: "단검 던지기 +1장", c: "throwDagger", n: 1 }],
  pilgrim: [{ d: "순례길 다음 턴 빚 없음", c: "pilgrimage", fx: [{ op: "draw", n: 2 }] }, { d: "고행 +20", t: { lowAp: { at: 20, ap: 20 } } }, { d: "지팡이 짚기 +1장", c: "staffStrike", n: 1 }],
  apprentice: [{ d: "마력 화살 MAG×1.5", c: "manaBolt", i: 0, set: { k: 1.5 } }, { d: "마력 집중 +30%", t: { firstMag: 30 } }, { d: "마력 방벽 +1장", c: "manaWard", n: 1 }],
  sentinel: [{ d: "방패 내밀기 DEF×2.2", c: "shieldPush", i: 0, set: { k: 2.2 } }, { d: "버팀목 -25%", t: { tauntGuard: -25 } }, { d: "외침 비용 0", c: "sentinelShout", cost: 0 }],
  wanderPriest: [{ d: "짧은 기도 MAG×1.75", c: "shortPrayer", i: 0, set: { k: 1.75 } }, { d: "깊은 재생 8%", t: { regenRate: 0.08 } }, { d: "축복의 물 +1장", c: "holyWater", n: 1 }],
  thief: [{ d: "기습 단검 ATK×2.8", c: "ambush", i: 0, set: { k: 2.8 } }, { d: "첫 일격 +90%", t: { fullHp: 90 } }, { d: "연막 비용 0", c: "smokeBomb", cost: 0 }],
  porter: [{ d: "나눠 먹기 MAG×1.4", c: "shareMeal", i: 0, set: { k: 1.4 } }, { d: "든든한 등에 골절 추가", t: { sturdyFracture: true } }, { d: "짐 내려놓기 비축 20", c: "dropLoad", i: 1, set: { n: 20 } }],
  torchbearer: [{ d: "기름 붓기 행동력 +20", c: "pourOil", i: 0, set: { n: 20 } }, { d: "마지막 불씨 25", t: { lastEmber: 25 } }, { d: "기름 붓기 +1장", c: "pourOil", n: 1 }],
  cook: [{ d: "보존식 만들기 식량 +3", c: "preserveFood", i: 0, set: { n: 3 } }, { d: "푸짐한 스튜 회복 MAG×1.2", c: "heartyStew", i: 1, set: { k: 1.2 } }, { d: "든든한 한 끼 55%", t: { camp: 0.55 } }],
  // ---- 희귀 ----
  viperTamer: [{ d: "독 묻은 칼 ATK×1.0", c: "poisonBlade", i: 0, set: { k: 1 } }, { d: "독샘 MAG×0.3", t: { statusStat: { poison: { stat: "mag", k: 0.3 } } } }, { d: "맹독 비용 10", c: "venom", cost: 10 }],
  flameMonk: [{ d: "불꽃 주먹 ATK×1.4", c: "flameFist", i: 0, set: { k: 1.4 } }, { d: "불의 수행 +30%", t: { vs: { burn: { at: 1, dmgOut: 30 } } } }, { d: "내면의 불 대가 없음 (화상 없음)", c: "innerFire", fx: [{ op: "status", key: "rage", n: 2 }] }],
  stormMage: [{ d: "번개 MAG×1.6", c: "lightning", i: 0, set: { k: 1.6 } }, { d: "연쇄 번개 비용 30", c: "chainLightning", cost: 30 }, { d: "방전 스택당 ×1.4", c: "discharge", i: 0, set: { perStatus: { key: "shock", k: 1.4 } } }],
  frostHunter: [{ d: "서리 화살 ATK×1.4", c: "frostArrow", i: 0, set: { k: 1.4 } }, { d: "얼음 사냥 +55%", t: { vs: { freeze: { at: 4, dmgOut: 55 } } } }, { d: "얼음 감옥 빙결 4", c: "iceJail", i: 0, set: { n: 4 } }],
  frostMage: [{ d: "냉기 화살 MAG×2.1", c: "coldBolt", i: 0, set: { k: 2.1 } }, { d: "눈보라 빙결 2", c: "blizzard", i: 1, set: { n: 2 } }, { d: "얼음 방패 +1장", c: "iceShield", n: 1 }],
  hammerMonk: [{ d: "흔들기 ATK×1.6", c: "rattle", i: 0, set: { k: 1.6 } }, { d: "내려치기 +45%", t: { vs: { stun: { at: 1, dmgOut: 45 } } } }, { d: "정수리 치기 비용 25", c: "crownStrike", cost: 25 }],
  thunderKnight: [{ d: "전류 창 ATK×1.5", c: "shockSpear", i: 0, set: { k: 1.5 } }, { d: "도체 턴당 3번", t: { conduct: { n: 1, perTurn: 3 } } }, { d: "낙뢰 비용 35", c: "thunderbolt", cost: 35 }],
  shieldKnight: [{ d: "막아서기 DEF×1.8", c: "stepIn", i: 0, set: { k: 1.8 } }, { d: "방패 돌진 최대 DEF×4.0", c: "shieldCharge", i: 0, set: { fromShield: 4 } }, { d: "굳건함 비용 10", c: "steadfast", cost: 10 }],
  alchemist: [{ d: "물약 조제: 2장 중 골라 만들기", c: "brewPotion", i: 0, set: { op: "makeTempPick", n: 2 } }, { d: "활력 물약 MAG×1.6", c: "brewPotion", i: 0, set: { ids: ["potionVitalUp", "potionAwaken", "potionCatalyst"] } }, { d: "증류 최대 +45", c: "distill", i: 0, set: { apHalf: 45 } }],
  giant: [{ d: "몸으로 막기 최대 체력 8%", c: "bodyBlock", i: 0, set: { plus: { stat: "maxHp", k: 0.08 } } }, { d: "큰 몸집 +25%", t: { maxHpPct: 0.25 } }, { d: "버티는 몸 비용 15", c: "endureBody", cost: 15 }],
  warSmith: [{ d: "날 갈기 +70%", c: "honeBlade", i: 0, set: { pct: 70 } }, { d: "손질 턴당 2번", t: { smithMax: 2 } }, { d: "급조 망치 +1장", c: "makeshiftHammer", n: 1 }],
  drummer: [{ d: "진군 북 비용 5", c: "marchDrum", cost: 5 }, { d: "북소리 +2턴", t: { buffPlus: 2 } }, { d: "결전의 북 +1장", c: "warDrum", n: 1 }],
  silentMonk: [{ d: "명상 비축 15", c: "meditate", i: 0, set: { n: 15 } }, { d: "묵언 비축 +15", t: { quiet: { max: 2, reserve: 15 } } }, { d: "묵직한 일격 ATK×3.8", c: "heavyBlow", i: 0, set: { k: 3.8 } }],
  moneyChanger: [{ d: "금화 뿌리기 골드 -9", c: "scatterCoins", i: 0, set: { n: -9 } }, { d: "넉넉한 지갑 +12", t: { winGold: 12 } }, { d: "동전 주머니 ATK×1.8", c: "coinPurse", i: 0, set: { k: 1.8 } }],
  // ---- 에픽 ----
  bloodKnight: [{ d: "피의 일격 ATK×2.6", c: "bloodStrike", i: 1, set: { k: 2.6 } }, { d: "피의 갈망 문턱 60%", t: { lowHp: { below: 0.6, dmgOut: 30, healIn: 30 } } }, { d: "피의 서약 +1장", c: "bloodOath", n: 1 }],
  tactician: [{ d: "작전 회의 3장", c: "warCouncil", i: 0, set: { n: 3 } }, { d: "다음 수 최대 +3", t: { handPlus: { per: 20, max: 3 } } }, { d: "명령 비용 10", c: "command", cost: 10 }],
  wraithHunter: [{ d: "은 화살 ATK×2.1", c: "silverArrow", i: 0, set: { k: 2.1 } }, { d: "약점 추적 1종당 +15%", t: { perDebuff: 15 } }, { d: "심판 비용 30", c: "judgment", cost: 30 }],
  archivist: [{ d: "무거운 책 ATK×3.2", c: "heavyTome", i: 0, set: { k: 3.2 } }, { d: "기록 보존 2장", t: { keepOne: 2 } }, { d: "필사 비용 0", c: "transcribe", cost: 0 }],
  mercySaint: [{ d: "치유의 손 MAG×2.5", c: "healingHand", i: 0, set: { k: 2.5 } }, { d: "성역 비용 30", c: "sanctuary", cost: 30 }, { d: "대신 아파하기 +1장", c: "sufferFor", n: 1 }],
  curseWeaver: [{ d: "저주 엮기 비용 10", c: "weaveCurse", cost: 10 }, { d: "쇠약 -35%", t: { weakAura: -35 } }, { d: "저주 터뜨리기 후 디버프 유지", c: "curseBurst", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.5, perDebuffK: 1.2 }] }],
  duelist: [{ d: "찌르고 빠지기 ATK×2.2", c: "thrustRetreat", i: 1, set: { k: 2.2 } }, { d: "일대일 1번당 +20%", t: { duel: { per: 20, max: 3 } } }, { d: "결판 비용 40", c: "showdown", cost: 40 }],
  ashMage: [{ d: "마력탄 MAG×1.6", c: "manaShot", i: 0, set: { k: 1.6 } }, { d: "여파 비축 15", t: { aftermath: { cost: 30, reserve: 15 } } }, { d: "재 폭풍 비용 40", c: "ashStorm", cost: 40 }],
  astrologer: [{ d: "유성 MAG×1.6", c: "meteor", i: 0, set: { k: 1.6 } }, { d: "별의 주기 +30", t: { starCycle: { every: 3, ap: 30 } } }, { d: "별자리 읽기 +1장", c: "readStars", n: 1 }],
  // ---- 레전더리 ----
  oldCommander: [{ d: "기사단의 검 ATK×2.4", c: "knightSword", i: 0, set: { k: 2.4 } }, { d: "진격 명령 비용 20", c: "advanceOrder", cost: 20 }, { d: "지휘 +15", t: { apPlus: 15 } }],
  ashProphet: [{ d: "예지 4장 보기", c: "foresight", i: 0, set: { n: 4 } }, { d: "재의 비 비용 30", c: "ashRain", cost: 30 }, { d: "예견 손패 7장", t: { handSize: 2 } }],
  timeThief: [{ d: "빌린 시간 빚 최대 40", t: { debt: 40 } }, { d: "시간의 칼날 1장당 ×0.6", c: "timeBlade", i: 0, set: { perPlayed: 0.6 } }, { d: "멈춘 순간 비용 10", c: "stoppedMoment", cost: 10 }],
  atoningSaint: [{ d: "대속 3번", t: { atone: { k: 0.15, max: 3 } } }, { d: "손을 얹다 MAG×2.2", c: "layHands", i: 0, set: { k: 2.2 } }, { d: "수호의 빛 비용 20", c: "guardLight", cost: 20 }],
  // ---- 이벤트 전용 (구현 45번, essences-list-4.md) ----
  arena: [{ d: "검투 ATK×2.3", c: "gladiator", i: 0, set: { k: 2.3 } }, { d: "함성 +30", t: { killAp: { n: 30, max: 3 } } }, { d: "그물 던지기 비용 10", c: "throwNet", cost: 10 }],
  lantern: [{ d: "꺼진 등불 MAG×1.0", t: { lantern: 1.0 } }, { d: "부르짖음 비용 25", c: "wail", cost: 25 }, { d: "손 뻗기 ATK×1.8", c: "reachOut", i: 0, set: { k: 1.8 } }],
  stolenMap: [{ d: "쇠줄 휘감기 ATK×1.3", c: "chainWhip", i: 0, set: { k: 1.3 } }, { d: "얼어붙은 손 빙결 3", c: "frozenHand", i: 1, set: { n: 3 } }, { d: "지름길 +1장", c: "shortcut", n: 1 }],
  bridalHost: [{ d: "가마 메기 DEF×2.4", c: "carryPalanquin", i: 0, set: { k: 2.4 } }, { d: "짐 지기 1종당 -10% (최대 -40%)", t: { bearer: { per: 10, max: 40 } } }, { d: "늦은 배웅 1종당 MAG×1.9", c: "lateFarewell", i: 0, set: { perOwnDebuff: 1.9 } }],
  lateLetter: [{ d: "대가 75%", t: { sacShare: 0.75 } }, { d: "늦은 참회 최대 ATK×4.0", c: "latePenance", i: 0, set: { plusSac: { k: 0.5, max: 4 } } }, { d: "아버지의 손 비용 15", c: "fatherHand", cost: 15 }],
  surveyor: [{ d: "두 칸 앞이 보일 확률 +40%p", t: { scout: 40 } }, { d: "지도 그리기 비용 0", c: "drawMap", cost: 0 }, { d: "줄자 던지기 ATK×1.3", c: "tapeThrow", i: 0, set: { k: 1.3 } }],
};
