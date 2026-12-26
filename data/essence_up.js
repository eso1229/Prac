// 정수 강화 ①②③ (구현 43번 전, content/essences-list-3·7·8.md "강화 ①②③"). 규칙은 js/engine/essup.js
// 공용 정수만 강화한다 (몬스터·보스 정수는 강화하지 않는다). 강화 n단계 = 앞에서부터 n개를 차례로 적용
// 한 단계: { d: 화면에 보일 글, c: 카드 id, i: 카드 효과 번호, set: { 그 효과에 덮어쓸 값 }, cost: 새 비용, fx: [효과 전체를 바꿈], add: [효과를 뒤에 더함], n: 장수 +n, t: { 특성 값 바꿈 } }
// 문서의 수치가 지금 기본값보다 낮으면(개편 뒤 기본값이 오른 카드) 기본값의 약 +25%로 정했다: 약초 찜질 2.0, 짧은 기도 1.75, 치유의 손 2.5, 손을 얹다 2.2
const ESSENCE_UP_MAX = 3;
const ESSENCE_UP = {
  // ---- 일반 ----
  wanderSoldier: [{ d: "'베기'의 피해가 공격력의 150%로 늘어난다", c: "slash", i: 0, set: { k: 1.5 } }, { d: "첫 공격 카드의 피해가 30% 늘어난다", t: { firstAttack: 30 } }, { d: "'방패 올리기' 카드를 1장 더 받는다", c: "raiseShield", n: 1 }],
  hunter: [{ d: "'조준 사격'의 피해가 공격력의 150%로 늘어난다", c: "aimShot", i: 0, set: { k: 1.5 } }, { d: "3·4열에서 공격 피해가 30% 늘어난다", t: { backRow: { from: 3, dmgOut: 30 } } }, { d: "'후퇴'를 쓰면 카드도 1장 뽑는다", c: "fallBack", add: [{ op: "draw", n: 1 }] }],
  herbalist: [{ d: "'약초 찜질'의 회복이 마력의 200%로 늘어난다", c: "herbPack", i: 0, set: { k: 2 } }, { d: "주는 회복이 35% 늘어난다", t: { healOut: 35 } }, { d: "'해독제'의 비용이 0으로 줄어든다", c: "antidote", cost: 0 }],
  jailer: [{ d: "'갈고리'의 피해가 공격력의 130%로 늘어난다", c: "chainHook", i: 0, set: { k: 1.3 } }, { d: "밀거나 당길 때 주는 피해가 공격력의 70%로 늘어난다", t: { pushHit: 0.7 } }, { d: "'걷어차기' 카드를 1장 더 받는다", c: "kick", n: 1 }],
  herald: [{ d: "'급보'로 카드를 3장 뽑는다", c: "dispatch", i: 0, set: { n: 3 } }, { d: "전투를 시작할 때 카드를 2장 더 뽑는다", t: { startDraw: 2 } }, { d: "'단검 던지기' 카드를 1장 더 받는다", c: "throwDagger", n: 1 }],
  pilgrim: [{ d: "'순례길'을 써도 다음 턴 카드가 줄지 않는다", c: "pilgrimage", fx: [{ op: "draw", n: 2 }] }, { d: "'고행'으로 받는 행동력이 20으로 늘어난다", t: { lowAp: { at: 20, ap: 20 } } }, { d: "'지팡이 짚기' 카드를 1장 더 받는다", c: "staffStrike", n: 1 }],
  apprentice: [{ d: "'마력 화살'의 피해가 마력의 150%로 늘어난다", c: "manaBolt", i: 0, set: { k: 1.5 } }, { d: "첫 마법 공격의 피해가 30% 늘어난다", t: { firstMag: 30 } }, { d: "'마력 방벽' 카드를 1장 더 받는다", c: "manaWard", n: 1 }],
  sentinel: [{ d: "'방패 내밀기'의 방어막이 방어력의 220%로 늘어난다", c: "shieldPush", i: 0, set: { k: 2.2 } }, { d: "도발하는 동안 받는 피해가 25% 더 줄어든다", t: { tauntGuard: -25 } }, { d: "'외침'의 비용이 0으로 줄어든다", c: "sentinelShout", cost: 0 }],
  wanderPriest: [{ d: "'짧은 기도'의 회복이 마력의 175%로 늘어난다", c: "shortPrayer", i: 0, set: { k: 1.75 } }, { d: "재생이 턴마다 최대 체력의 8%를 회복시킨다", t: { regenRate: 0.08 } }, { d: "'축복의 물' 카드를 1장 더 받는다", c: "holyWater", n: 1 }],
  thief: [{ d: "'기습 단검'의 피해가 공격력의 280%로 늘어난다", c: "ambush", i: 0, set: { k: 2.8 } }, { d: "체력이 가득 찬 적에게 주는 피해가 90% 늘어난다", t: { fullHp: 90 } }, { d: "'연막'의 비용이 0으로 줄어든다", c: "smokeBomb", cost: 0 }],
  porter: [{ d: "'나눠 먹기'의 회복이 마력의 140%로 늘어난다", c: "shareMeal", i: 0, set: { k: 1.4 } }, { d: "골절도 1턴 일찍 풀린다", t: { sturdyFracture: true } }, { d: "'짐 내려놓기'의 비축이 20으로 늘어난다", c: "dropLoad", i: 1, set: { n: 20 } }],
  torchbearer: [{ d: "'기름 붓기'로 얻는 행동력이 20으로 늘어난다", c: "pourOil", i: 0, set: { n: 20 } }, { d: "'마지막 불씨'로 돌려받는 행동력이 25로 늘어난다", t: { lastEmber: 25 } }, { d: "'기름 붓기' 카드를 1장 더 받는다", c: "pourOil", n: 1 }],
  cook: [{ d: "'보존식 만들기'로 얻는 식량이 3개로 늘어난다", c: "preserveFood", i: 0, set: { n: 3 } }, { d: "'푸짐한 스튜'의 회복이 마력의 120%로 늘어난다", c: "heartyStew", i: 1, set: { k: 1.2 } }, { d: "야영지 회복량이 55%로 늘어난다", t: { camp: 0.55 } }],
  // ---- 희귀 ----
  viperTamer: [{ d: "'독 묻은 칼'의 피해가 공격력의 100%로 늘어난다", c: "poisonBlade", i: 0, set: { k: 1 } }, { d: "중독이 마력의 30%만큼 강해진다", t: { statusStat: { poison: { stat: "mag", k: 0.3 } } } }, { d: "'맹독'의 비용이 10으로 줄어든다", c: "venom", cost: 10 }],
  flameMonk: [{ d: "'불꽃 주먹'의 피해가 공격력의 140%로 늘어난다", c: "flameFist", i: 0, set: { k: 1.4 } }, { d: "화상에 걸린 적에게 주는 피해가 30% 늘어난다", t: { vs: { burn: { at: 1, dmgOut: 30 } } } }, { d: "'내면의 불'을 써도 화상을 입지 않는다", c: "innerFire", fx: [{ op: "status", key: "rage", n: 2 }] }],
  stormMage: [{ d: "'번개'의 피해가 마력의 160%로 늘어난다", c: "lightning", i: 0, set: { k: 1.6 } }, { d: "'연쇄 번개'의 비용이 30으로 줄어든다", c: "chainLightning", cost: 30 }, { d: "'방전'이 감전 1스택마다 마력의 140%만큼 피해를 준다", c: "discharge", i: 0, set: { perStatus: { key: "shock", k: 1.4 } } }],
  frostHunter: [{ d: "'서리 화살'의 피해가 공격력의 140%로 늘어난다", c: "frostArrow", i: 0, set: { k: 1.4 } }, { d: "빙결 4스택 이상인 적에게 주는 피해가 55% 늘어난다", t: { vs: { freeze: { at: 4, dmgOut: 55 } } } }, { d: "'얼음 감옥'의 빙결이 4스택으로 늘어난다", c: "iceJail", i: 0, set: { n: 4 } }],
  frostMage: [{ d: "'냉기 화살'의 피해가 마력의 210%로 늘어난다", c: "coldBolt", i: 0, set: { k: 2.1 } }, { d: "'눈보라'의 빙결이 2스택으로 늘어난다", c: "blizzard", i: 1, set: { n: 2 } }, { d: "'얼음 방패' 카드를 1장 더 받는다", c: "iceShield", n: 1 }],
  hammerMonk: [{ d: "'흔들기'의 피해가 공격력의 160%로 늘어난다", c: "rattle", i: 0, set: { k: 1.6 } }, { d: "기절한 적에게 주는 피해가 45% 늘어난다", t: { vs: { stun: { at: 1, dmgOut: 45 } } } }, { d: "'정수리 치기'의 비용이 25로 줄어든다", c: "crownStrike", cost: 25 }],
  thunderKnight: [{ d: "'전류 창'의 피해가 공격력의 150%로 늘어난다", c: "shockSpear", i: 0, set: { k: 1.5 } }, { d: "'도체'가 한 턴에 3번까지 발동한다", t: { conduct: { n: 1, perTurn: 3 } } }, { d: "'낙뢰'의 비용이 35로 줄어든다", c: "thunderbolt", cost: 35 }],
  shieldKnight: [{ d: "'막아서기'의 방어막이 방어력의 180%로 늘어난다", c: "stepIn", i: 0, set: { k: 1.8 } }, { d: "'방패 돌진'의 최대 피해가 방어력의 400%로 늘어난다", c: "shieldCharge", i: 0, set: { fromShield: 4 } }, { d: "'굳건함'의 비용이 10으로 줄어든다", c: "steadfast", cost: 10 }],
  alchemist: [{ d: "'물약 조제'로 만들 물약을 2장 가운데서 고른다", c: "brewPotion", i: 0, set: { op: "makeTempPick", n: 2 } }, { d: "'활력 물약'의 회복이 마력의 160%로 늘어난다", c: "brewPotion", i: 0, set: { ids: ["potionVitalUp", "potionAwaken", "potionCatalyst"] } }, { d: "'증류'로 얻는 행동력이 최대 45로 늘어난다", c: "distill", i: 0, set: { apHalf: 45 } }],
  giant: [{ d: "'몸으로 막기'의 방어막에 최대 체력의 8%가 더해진다", c: "bodyBlock", i: 0, set: { plus: { stat: "maxHp", k: 0.08 } } }, { d: "최대 체력이 25% 늘어난다", t: { maxHpPct: 0.25 } }, { d: "'버티는 몸'의 비용이 15로 줄어든다", c: "endureBody", cost: 15 }],
  warSmith: [{ d: "'날 갈기'로 늘어나는 피해가 70%로 늘어난다", c: "honeBlade", i: 0, set: { pct: 70 } }, { d: "'손질'이 한 턴에 2번까지 발동한다", t: { smithMax: 2 } }, { d: "'급조 망치' 카드를 1장 더 받는다", c: "makeshiftHammer", n: 1 }],
  drummer: [{ d: "'진군 북'의 비용이 5로 줄어든다", c: "marchDrum", cost: 5 }, { d: "아군에게 거는 버프가 2턴 더 오래간다", t: { buffPlus: 2 } }, { d: "'결전의 북' 카드를 1장 더 받는다", c: "warDrum", n: 1 }],
  silentMonk: [{ d: "'명상'의 비축이 15로 늘어난다", c: "meditate", i: 0, set: { n: 15 } }, { d: "'묵언'으로 받는 행동력이 15로 늘어난다", t: { quiet: { max: 2, reserve: 15 } } }, { d: "'묵직한 일격'의 피해가 공격력의 380%로 늘어난다", c: "heavyBlow", i: 0, set: { k: 3.8 } }],
  moneyChanger: [{ d: "'금화 뿌리기'에 드는 골드가 9로 줄어든다", c: "scatterCoins", i: 0, set: { n: -9 } }, { d: "전투에서 이길 때 얻는 골드가 12로 늘어난다", t: { winGold: 12 } }, { d: "'동전 주머니'의 피해가 공격력의 180%로 늘어난다", c: "coinPurse", i: 0, set: { k: 1.8 } }],
  coachman: [{ d: "'바퀴로 치기'의 피해가 공격력의 210%로 늘어난다", c: "wheelRam", i: 0, set: { k: 2.1 } }, { d: "'밤길 재촉'의 비용이 5로 줄어든다", c: "nightHaste", cost: 5 }, { d: "정수 2개마다 행동력을 5 더 받는다", t: { perEss: { ap: { per: 2, n: 5 } } } }],
  // ---- 에픽 ----
  bloodKnight: [{ d: "'피의 일격'의 피해가 공격력의 260%로 늘어난다", c: "bloodStrike", i: 1, set: { k: 2.6 } }, { d: "'피의 갈망'이 체력 60% 이하부터 발동한다", t: { lowHp: { below: 0.6, dmgOut: 30, healIn: 30 } } }, { d: "'피의 서약' 카드를 1장 더 받는다", c: "bloodOath", n: 1 }],
  tactician: [{ d: "'작전 회의'로 카드를 3장 뽑는다", c: "warCouncil", i: 0, set: { n: 3 } }, { d: "'다음 수'로 카드를 3장까지 더 뽑는다", t: { handPlus: { per: 20, max: 3 } } }, { d: "'명령'의 비용이 10으로 줄어든다", c: "command", cost: 10 }],
  wraithHunter: [{ d: "'은 화살'의 피해가 공격력의 210%로 늘어난다", c: "silverArrow", i: 0, set: { k: 2.1 } }, { d: "디버프 하나마다 피해가 15% 늘어난다", t: { perDebuff: 15 } }, { d: "'심판'의 비용이 30으로 줄어든다", c: "judgment", cost: 30 }],
  archivist: [{ d: "'무거운 책'의 피해가 공격력의 320%로 늘어난다", c: "heavyTome", i: 0, set: { k: 3.2 } }, { d: "'기록'으로 손패를 최대 2장 보존할 수 있다", t: { keepOne: 2 } }, { d: "'필사'의 비용이 0으로 줄어든다", c: "transcribe", cost: 0 }],
  mercySaint: [{ d: "'치유의 손'의 회복이 마력의 250%로 늘어난다", c: "healingHand", i: 0, set: { k: 2.5 } }, { d: "'성역'의 비용이 30으로 줄어든다", c: "sanctuary", cost: 30 }, { d: "'대신 아파하기' 카드를 1장 더 받는다", c: "sufferFor", n: 1 }],
  curseWeaver: [{ d: "'저주 엮기'의 비용이 10으로 줄어든다", c: "weaveCurse", cost: 10 }, { d: "디버프가 둘 이상인 적이 주는 피해가 35% 줄어든다", t: { weakAura: -35 } }, { d: "'저주 터뜨리기'를 써도 디버프가 사라지지 않는다", c: "curseBurst", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.5, perDebuffK: 1.2 }] }],
  duelist: [{ d: "'찌르고 빠지기'의 피해가 공격력의 220%로 늘어난다", c: "thrustRetreat", i: 1, set: { k: 2.2 } }, { d: "같은 적을 이어서 공격할 때마다 피해가 20%씩 늘어난다", t: { duel: { per: 20, max: 3 } } }, { d: "'결판'의 비용이 40으로 줄어든다", c: "showdown", cost: 40 }],
  ashMage: [{ d: "'마력탄'의 피해가 마력의 160%로 늘어난다", c: "manaShot", i: 0, set: { k: 1.6 } }, { d: "'여파'로 받는 행동력이 15로 늘어난다", t: { aftermath: { cost: 30, reserve: 15 } } }, { d: "'재 폭풍'의 비용이 40으로 줄어든다", c: "ashStorm", cost: 40 }],
  astrologer: [{ d: "'유성'의 피해가 마력의 160%로 늘어난다", c: "meteor", i: 0, set: { k: 1.6 } }, { d: "3턴마다 받는 행동력이 30으로 늘어난다", t: { starCycle: { every: 3, ap: 30 } } }, { d: "'별자리 읽기' 카드를 1장 더 받는다", c: "readStars", n: 1 }],
  storyteller: [{ d: "'혀끝의 칼'의 피해가 마력의 280%로 늘어난다", c: "sharpTongue", i: 0, set: { k: 2.8 } }, { d: "'이야기 잇기'의 비용이 0으로 줄어든다", c: "nextTale", cost: 0 }, { d: "정수 2개마다 카드를 1장 더 뽑는다", t: { perEss: { hand: { per: 2, n: 1 } } } }],
  // ---- 레전더리 ----
  oldCommander: [{ d: "'기사단의 검'의 피해가 공격력의 240%로 늘어난다", c: "knightSword", i: 0, set: { k: 2.4 } }, { d: "'진격 명령'의 비용이 20으로 줄어든다", c: "advanceOrder", cost: 20 }, { d: "턴마다 더 받는 행동력이 15로 늘어난다", t: { apPlus: 15 } }],
  ashProphet: [{ d: "'예지'로 카드를 4장까지 본다", c: "foresight", i: 0, set: { n: 4 } }, { d: "'재의 비'의 비용이 30으로 줄어든다", c: "ashRain", cost: 30 }, { d: "턴마다 카드를 2장 더 뽑는다", t: { handSize: 2 } }],
  timeThief: [{ d: "빚을 40까지 낼 수 있다", t: { debt: 40 } }, { d: "'시간의 칼날'의 피해가 쓴 카드 1장마다 공격력의 60%씩 늘어난다", c: "timeBlade", i: 0, set: { perPlayed: 0.6 } }, { d: "'멈춘 순간'의 비용이 10으로 줄어든다", c: "stoppedMoment", cost: 10 }],
  atoningSaint: [{ d: "'대속'이 전투마다 3번까지 발동한다", t: { atone: { k: 0.15, max: 3 } } }, { d: "'손을 얹다'의 회복이 마력의 220%로 늘어난다", c: "layHands", i: 0, set: { k: 2.2 } }, { d: "'수호의 빛'의 비용이 20으로 줄어든다", c: "guardLight", cost: 20 }],
};
// 이미 강화한 옛 원정만 재현한다. 새 강화 목록에는 넣지 않는다.
const LEGACY_EVENT_UP = {
  arena: [{ d: "'검투'의 피해가 공격력의 230%로 늘어난다", c: "gladiator", i: 0, set: { k: 2.3 } }, { d: "'함성'으로 얻는 행동력이 30으로 늘어난다", t: { killAp: { n: 30, max: 3 } } }, { d: "'그물 던지기'의 비용이 10으로 줄어든다", c: "throwNet", cost: 10 }],
  lantern: [{ d: "'꺼진 등불'의 피해가 마력의 100%로 늘어난다", t: { lantern: 1.0 } }, { d: "'부르짖음'의 비용이 25로 줄어든다", c: "wail", cost: 25 }, { d: "'손 뻗기'의 피해가 공격력의 180%로 늘어난다", c: "reachOut", i: 0, set: { k: 1.8 } }],
  stolenMap: [{ d: "'쇠줄 휘감기'의 피해가 공격력의 130%로 늘어난다", c: "chainWhip", i: 0, set: { k: 1.3 } }, { d: "'얼어붙은 손'의 빙결이 3스택으로 늘어난다", c: "frozenHand", i: 1, set: { n: 3 } }, { d: "'지름길' 카드를 1장 더 받는다", c: "shortcut", n: 1 }],
  bridalHost: [{ d: "'가마 메기'의 방어막이 방어력의 240%로 늘어난다", c: "carryPalanquin", i: 0, set: { k: 2.4 } }, { d: "자기 디버프 하나마다 받는 피해가 10% 줄어든다 (최대 40%)", t: { bearer: { per: 10, max: 40 } } }, { d: "'늦은 배웅'이 디버프 하나마다 마력의 190%만큼 피해를 준다", c: "lateFarewell", i: 0, set: { perOwnDebuff: 1.9 } }],
  lateLetter: [{ d: "'대가'의 회복이 희생한 체력의 75%로 늘어난다", t: { sacShare: 0.75 } }, { d: "'늦은 참회'에 더해지는 피해가 최대 공격력의 400%로 늘어난다", c: "latePenance", i: 0, set: { plusSac: { k: 0.5, max: 4 } } }, { d: "'아버지의 손'의 비용이 15로 줄어든다", c: "fatherHand", cost: 15 }],
  surveyor: [{ d: "두 칸 앞 방이 보일 확률이 40%p 늘어난다", t: { scout: 40 } }, { d: "'지도 그리기'의 비용이 0으로 줄어든다", c: "drawMap", cost: 0 }, { d: "'줄자 던지기'의 피해가 공격력의 130%로 늘어난다", c: "tapeThrow", i: 0, set: { k: 1.3 } }],
};
