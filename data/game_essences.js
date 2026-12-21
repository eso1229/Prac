// 정수 데이터 (content/essences.md, essences-list-*.md). 카드는 data/game_cards.js.
// 정수 하나: { name, grade: 'common'|'rare'|'epic'|'legend', trait: 특성, cards: [{ id: 카드 키, n: 장수 }] }
// 몬스터 정수의 키 = 그 몬스터의 키 (data/game_enemies.js). 몬스터·보스 정수는 강화할 수 없다.
// 특성 trait = { name, desc, 아래 값 중 하나 이상 } (규칙은 js/engine/trait.js)
//   maxHp 35            최대 체력 +N (장착할 때 대원에게 더한다)
//   keepShield 0.7      이 대원의 방어막이 아군 턴 시작에 이 비율만큼 남는다
//   killHeal 0.08       이 대원의 공격으로 적을 쓰러뜨리면 최대 체력 × k 회복
//   bigHit { cost, dmgOut }  이 대원의 비용 cost 이상 공격 카드 피해 +dmgOut%
//   burnBonus { stat, k }    이 대원이 건 화상은 턴마다 stat × k 추가 피해
//   physIn -35          이 대원이 받는 물리 피해 %
//   otherSupport 40     이 대원이 다른 아군에게 주는 방어막·회복 +%
//   statusPlus { 키: n }  이 대원이 거는 그 상태의 지속 +n턴
//   counterShield 2      방어막이 있는 동안 반격 피해 ×2       execute { below, dmgOut }  체력 비율 below 이하 적에게 피해 +%
//   bone { max, k, breakDraw }  뼈 하수인 최대·공격 계수·부서지면 뽑기   toll { max }  카드를 쓸 때마다 타종 +1
//   firstAttack 15 / firstMag 15  매 턴 처음 쓰는 공격 카드 / 마법 공격 피해 +%   backRow { from, dmgOut }  그 칸 이상이면 공격 피해 +%
//   healOut 20  회복 +%   care 0.06  전투 뒤 돌보기 (이기면 살아 있는 대원 전원 회복, 가장 높은 1개만)   camp 0.45  휴식 회복 비율
//   pushHit 0.5  적을 밀거나 당기면 ATK×k   startDraw 1  전투 시작 뽑기   lowAp { at, ap }  턴 시작 행동력이 at 이하면 +ap
//   tauntGuard -15  도발 중 받는 피해 %   regenRate 0.07  건 재생의 회복 비율   fullHp 30  체력이 가득한 적에게 +%   killGold 5  처치 골드
//   sturdyBack 1  파티의 탈진·좌절 지속 -n   lastEmber 15  처음 행동력 0이 되면 +n
//   statusStat { 키: { stat, k } }  이 대원이 거는 그 상태의 양 +stat×k   vs { 상태: { at, dmgOut } }  그 상태가 at 이상인 적에게 피해 +%
//   magShock 1  이 대원의 마법 공격은 대상에게 감전 +n   freezeHold  이 대원이 건 빙결은 그 적의 다음 턴 끝에 줄지 않는다   conduct { n, perTurn }  감전 걸린 적을 공격하면 감전 +n (턴당)
//   shareShield 0.5  다른 아군에게 방어막을 주면 자신도 그 비율   tempFree  이 대원이 만든 임시 카드 비용 0   maxHpPct 0.15  최대 체력 +% (장착할 때)
//   regenGuard -10  재생이 걸려 있으면 받는 피해 %   smithDraw 1  다른 아군의 다음 카드를 강화하면 뽑기 (턴당 1번)   buffPlus 1  아군에게 거는 버프 지속 +n (스택형 제외)
//   quiet { max, reserve }  아군 턴에 쓴 카드가 max장 이하면 비축   winGold 8  살아 있으면 이긴 전투 골드 +n
//   lowHp { below, dmgOut, healIn }  체력 비율 below 이하면 주는 피해·받는 회복 +%   handPlus { per, max }  턴 끝 남은 행동력 per마다 다음 턴 손패 +1
//   perDebuff 10  적의 디버프 1종당 피해 +%   keepOne 1  턴 끝에 손패 n장을 골라 보존   overflow  넘친 회복을 체력 비율이 가장 낮은 다른 아군에게
//   weakAura -25  살아 있으면 디버프 2종 이상인 적이 주는 피해 %   duel { per, max }  같은 적을 연달아 공격하면 +per% (max번까지)
//   aftermath { cost, reserve }  비용 cost 이상 마법 공격 카드를 쓰면 비축   starCycle { every, ap }  every번째 아군 턴마다 행동력 +ap
//   apPlus 10  살아 있으면 아군 턴 행동력 +n   handSize 1  아군 턴 손패 +n   debt 30  행동력 빚 최대   atone { k, max }  다른 아군이 쓰러질 때 최대 체력 k 희생으로 체력 1 (전투당 max번)
//   graveMark { dmgOut }  아군 턴 시작에 적 칸 하나에 묘혈, 그 칸의 적에게 피해 +%   vow { reserve, veil, veilMax, hpLoss }  서약 (지킴 보상·위반 체력 손실)
const GAME_ESSENCES = {
  // ---- 1막 일반 몬스터 정수 (구현 20번, essences-list-1.md) ----
  graveKeeper: { name: "무덤지기의 정수", grade: "rare",
    trait: { name: "녹슨 방패", desc: "이 대원의 방어막은 아군 턴 시작에 70%가 남는다", keepShield: 0.7 },
    cards: [{ id: "shieldUp", n: 2 }, { id: "keeperCry", n: 1 }, { id: "shieldBash", n: 1 }] },
  bloated: { name: "부패한 살의 정수", grade: "common",
    trait: { name: "부푼 몸", desc: "최대 체력 +35", maxHp: 35 },
    cards: [{ id: "rotBreath", n: 1 }, { id: "burst", n: 1 }, { id: "swell", n: 1 }] },
  ghoul: { name: "굶주림의 정수", grade: "common",
    trait: { name: "포식", desc: "이 대원의 공격으로 적을 쓰러뜨리면 최대 체력의 8% 회복", killHeal: 0.08 },
    cards: [{ id: "claw", n: 1 }, { id: "hunger", n: 1 }, { id: "bite", n: 1 }] },
  crusher: { name: "분쇄의 정수", grade: "rare",
    trait: { name: "힘 모으기", desc: "이 대원의 비용 40 이상 공격 카드 피해 +30%", bigHit: { cost: 40, dmgOut: 30 } },
    cards: [{ id: "breathe", n: 1 }, { id: "boneBreak", n: 1 }, { id: "crush", n: 2 }] },
  archer: { name: "불화살의 정수", grade: "common",
    trait: { name: "불붙은 화살촉", desc: "이 대원이 건 화상은 턴마다 MAG×0.5 추가 피해", burnBonus: { stat: "mag", k: 0.5 } },
    cards: [{ id: "fireArrow", n: 2 }, { id: "arrowRain", n: 1 }] },
  weeper: { name: "원한의 정수", grade: "rare",
    trait: { name: "실체 없음", desc: "이 대원이 받는 물리 피해 -35%", physIn: -35 },
    cards: [{ id: "sob", n: 2 }, { id: "grudgeWail", n: 1 }, { id: "netherHand", n: 1 }] },
  corpsePriest: { name: "검은 경전의 정수", grade: "rare",
    trait: { name: "망자의 축복", desc: "이 대원이 다른 아군에게 주는 방어막·회복 +40%", otherSupport: 40 },
    cards: [{ id: "blessing", n: 2 }, { id: "blackPrayer", n: 1 }, { id: "funeralPrayer", n: 1 }] },
  graveWitch: { name: "저주받은 흙의 정수", grade: "common",
    trait: { name: "저주 손길", desc: "이 대원이 거는 약화·부패의 지속 +2턴", statusPlus: { weak: 2, rot: 2 } },
    cards: [{ id: "witherTouch", n: 1 }, { id: "rotCurse", n: 1 }, { id: "curseShift", n: 1 }] },
  // ---- 1막 엘리트·보스 정수 (구현 24번, essences-list-2.md). 타종·묘혈·서약은 그 정수만의 표시 (전투가 끝나면 사라진다) ----
  gatekeeper: { name: "수문장의 정수", grade: "rare",
    trait: { name: "수문장의 의지", desc: "이 대원이 방어막을 가진 동안 반격 피해 2배", counterShield: 2 },
    cards: [{ id: "shieldWall", n: 2 }, { id: "counterStance", n: 1 }, { id: "spearThrust", n: 1 }] },
  executioner: { name: "처형인의 정수", grade: "epic",
    trait: { name: "처형자", desc: "체력 40% 이하인 적에게 주는 피해 +50%", execute: { below: 0.4, dmgOut: 50 } },
    cards: [{ id: "axeChop", n: 2 }, { id: "chainPull", n: 1 }, { id: "sentence", n: 1 }, { id: "behead", n: 1 }] },
  necromancer: { name: "강령의 정수", grade: "epic",
    trait: { name: "강령", desc: "이 대원의 뼈 하수인이 부서지면 카드 1장 뽑기. 뼈 하수인은 최대 4개, 공격 MAG×0.6", bone: { max: 4, k: 0.6, breakDraw: 1 } },
    cards: [{ id: "raiseBone", n: 2 }, { id: "lifeDrain", n: 1 }, { id: "boneBurst", n: 1 }, { id: "bloodPrice", n: 1 }] },
  funeralBell: { name: "조종의 정수", grade: "epic",
    trait: { name: "타종", desc: "이 대원의 카드를 쓸 때마다 타종 +1 (최대 7, 장송은 세지 않는다). 타종은 전투 동안 남는다", toll: { max: 7 } },
    cards: [{ id: "tollRing", n: 2 }, { id: "pullRope", n: 1 }, { id: "echo", n: 1 }, { id: "knellCard", n: 1 }] },
  graveDigger: { name: "묘혈의 정수", grade: "epic",
    trait: { name: "묘혈 파기", desc: "아군 턴 시작에 적이 있는 칸 하나(무작위)에 묘혈을 표시한다. 묘혈 칸의 적에게 주는 이 대원 피해 +50%. 표시는 칸에 남는다", graveMark: { dmgOut: 50 } },
    cards: [{ id: "digSwing", n: 2 }, { id: "moveGrave", n: 1 }, { id: "buryCard", n: 1 }, { id: "dirtCover", n: 1 }] },
  ashBride: { name: "서약의 정수", grade: "legend",
    trait: { name: "서약", desc: "아군 턴 시작에 서약 1개를 공개한다. 지키면 턴 끝에 비축 20, 이 대원 면사포 +1 (최대 3). 어기면 위반마다 이 대원 체력 5% 잃음",
      vow: { reserve: 20, veil: 1, veilMax: 3, hpLoss: 0.05 } },
    cards: [{ id: "ashKiss", n: 2 }, { id: "bouquetToss", n: 1 }, { id: "veilMend", n: 1 }, { id: "wedding", n: 1 }] },
  // ---- 공용 정수 일반 13 (구현 25번, essences-list-3.md·-7.md·-8.md). 상점·상자·선술집·보상에서 나온다 ----
  wanderSoldier: { name: "떠돌이 병사의 정수", grade: "common",
    trait: { name: "선제공격", desc: "이 대원이 매 턴 처음 쓰는 공격 카드 피해 +15%", firstAttack: 15 },
    cards: [{ id: "slash", n: 2 }, { id: "raiseShield", n: 1 }] },
  hunter: { name: "사냥꾼의 정수", grade: "common",
    trait: { name: "원거리", desc: "이 대원이 3·4열이면 공격 피해 +20%", backRow: { from: 3, dmgOut: 20 } },
    cards: [{ id: "aimShot", n: 2 }, { id: "fallBack", n: 1 }] },
  herbalist: { name: "약초꾼의 정수", grade: "common",
    trait: { name: "약초 지식", desc: "이 대원의 회복 +20%. 전투 뒤 돌보기 6%", healOut: 20, care: 0.06 },
    cards: [{ id: "herbPack", n: 2 }, { id: "antidote", n: 1 }] },
  jailer: { name: "쇠사슬 간수의 정수", grade: "common",
    trait: { name: "쇠사슬", desc: "이 대원이 적을 밀거나 당기면 그 적에게 물리 피해 ATK×0.5", pushHit: 0.5 },
    cards: [{ id: "chainHook", n: 2 }, { id: "kick", n: 1 }] },
  herald: { name: "전령의 정수", grade: "common",
    trait: { name: "빠른 발", desc: "전투 시작 때 카드 1장 더 뽑는다", startDraw: 1 },
    cards: [{ id: "dispatch", n: 1 }, { id: "dash", n: 1 }, { id: "throwDagger", n: 1 }] },
  pilgrim: { name: "순례자의 정수", grade: "common",
    trait: { name: "고행", desc: "아군 턴 시작에 (받기 전) 행동력이 20 이하이면 행동력 +15", lowAp: { at: 20, ap: 15 } },
    cards: [{ id: "pilgrimage", n: 1 }, { id: "staffStrike", n: 1 }, { id: "recitePrayer", n: 1 }] },
  apprentice: { name: "마도 견습생의 정수", grade: "common",
    trait: { name: "마력 집중", desc: "이 대원이 매 턴 처음 쓰는 마법 공격 피해 +15%", firstMag: 15 },
    cards: [{ id: "manaBolt", n: 2 }, { id: "manaWard", n: 1 }] },
  sentinel: { name: "파수꾼의 정수", grade: "common",
    trait: { name: "버팀목", desc: "이 대원이 도발 중이면 받는 피해 -15% (도발 -20%와 합쳐 -35%)", tauntGuard: -15 },
    cards: [{ id: "sentinelShout", n: 1 }, { id: "shieldPush", n: 1 }, { id: "holdFast", n: 1 }] },
  wanderPriest: { name: "떠돌이 사제의 정수", grade: "common",
    trait: { name: "깊은 재생", desc: "이 대원이 건 재생은 매 턴 최대 체력의 7%. 전투 뒤 돌보기 6%", regenRate: 0.07, care: 0.06 },
    cards: [{ id: "holyWater", n: 1 }, { id: "shortPrayer", n: 1 }, { id: "endureTogether", n: 1 }] },
  thief: { name: "도둑의 정수", grade: "common",
    trait: { name: "첫 일격", desc: "체력이 가득한 적에게 주는 이 대원 피해 +30%. 이 대원이 적을 처치하면 그 전투 골드 +5", fullHp: 30, killGold: 5 },
    cards: [{ id: "ambush", n: 1 }, { id: "pickpocket", n: 1 }, { id: "smokeBomb", n: 1 }] },
  porter: { name: "짐꾼의 정수", grade: "common",
    trait: { name: "든든한 등", desc: "이 대원이 살아 있으면 파티가 받는 탈진·좌절의 지속 -1 (0이면 걸리지 않는다)", sturdyBack: 1 },
    cards: [{ id: "dropLoad", n: 1 }, { id: "lendShoulder", n: 1 }, { id: "shareMeal", n: 1 }] },
  torchbearer: { name: "횃불지기의 정수", grade: "common",
    trait: { name: "마지막 불씨", desc: "전투마다 처음으로 행동력이 0이 되면 행동력 +15 (전투당 1번)", lastEmber: 15 },
    cards: [{ id: "pourOil", n: 1 }, { id: "torchSwing", n: 1 }, { id: "shareEmber", n: 1 }] },
  cook: { name: "요리사의 정수", grade: "common",
    trait: { name: "든든한 한 끼", desc: "이 대원이 살아 있으면 야영지(휴식) 회복 30% → 45%", camp: 0.45 },
    cards: [{ id: "preserveFood", n: 1 }, { id: "heartyStew", n: 1 }, { id: "kitchenKnife", n: 1 }] },
  // ---- 공용 정수 희귀 1차 7: 상태 이상 계열 (구현 32번, essences-list-3.md·-7.md) ----
  viperTamer: { name: "독사 조련사의 정수", grade: "rare",
    trait: { name: "독샘", desc: "이 대원이 거는 중독 X +MAG×0.2", statusStat: { poison: { stat: "mag", k: 0.2 } } },
    cards: [{ id: "poisonBlade", n: 2 }, { id: "poisonFog", n: 1 }, { id: "venom", n: 1 }] },
  flameMonk: { name: "불꽃 수도사의 정수", grade: "rare",
    trait: { name: "불의 수행", desc: "화상 걸린 적에게 주는 이 대원 피해 +20%", vs: { burn: { at: 1, dmgOut: 20 } } },
    cards: [{ id: "flameFist", n: 2 }, { id: "fireRing", n: 1 }, { id: "innerFire", n: 1 }] },
  stormMage: { name: "폭풍 술사의 정수", grade: "rare",
    trait: { name: "대전", desc: "이 대원의 마법 공격은 대상에게 감전 1스택을 더 건다", magShock: 1 },
    cards: [{ id: "lightning", n: 2 }, { id: "chainLightning", n: 1 }, { id: "discharge", n: 1 }] },
  frostHunter: { name: "서리 사냥꾼의 정수", grade: "rare",
    trait: { name: "얼음 사냥", desc: "빙결 4스택 이상인 적에게 주는 이 대원 피해 +40%", vs: { freeze: { at: 4, dmgOut: 40 } } },
    cards: [{ id: "frostArrow", n: 2 }, { id: "iceJail", n: 1 }, { id: "shatter", n: 1 }] },
  frostMage: { name: "서리 술사의 정수", grade: "rare",
    trait: { name: "혹한", desc: "이 대원이 빙결을 건 적은 그 적의 다음 턴 끝에 빙결이 줄지 않는다", freezeHold: true },
    cards: [{ id: "coldBolt", n: 2 }, { id: "blizzard", n: 1 }, { id: "iceShield", n: 1 }] },
  hammerMonk: { name: "망치 수도사의 정수", grade: "rare",
    trait: { name: "내려치기", desc: "기절한 적에게 주는 이 대원 피해 +30%", vs: { stun: { at: 1, dmgOut: 30 } } },
    cards: [{ id: "rattle", n: 2 }, { id: "crownStrike", n: 1 }, { id: "discipline", n: 1 }] },
  thunderKnight: { name: "벼락 기사의 정수", grade: "rare",
    trait: { name: "도체", desc: "이 대원이 감전 걸린 적을 공격하면 감전 +1 (턴당 2번)", conduct: { n: 1, perTurn: 2 } },
    cards: [{ id: "shockSpear", n: 2 }, { id: "thunderbolt", n: 1 }, { id: "conductArmor", n: 1 }] },
  // ---- 공용 정수 희귀 2차 7: 방어·버프·유틸 (구현 33번, essences-list-3.md·-7.md·-8.md) ----
  shieldKnight: { name: "방패 기사의 정수", grade: "rare",
    trait: { name: "나눠 막기", desc: "이 대원이 다른 아군에게 방어막을 주면 자신도 그 절반을 얻는다", shareShield: 0.5 },
    cards: [{ id: "stepIn", n: 2 }, { id: "shieldCharge", n: 1 }, { id: "steadfast", n: 1 }] },
  alchemist: { name: "연금술사의 정수", grade: "rare",
    trait: { name: "조제", desc: "이 대원이 만든 임시 카드는 비용 0", tempFree: true },
    cards: [{ id: "brewPotion", n: 2 }, { id: "acidFlask", n: 1 }, { id: "distill", n: 1 }] },
  giant: { name: "거한의 정수", grade: "rare",
    trait: { name: "큰 몸집", desc: "이 대원 최대 체력 +15%. 재생이 걸려 있으면 받는 피해 -10%", maxHpPct: 0.15, regenGuard: -10 },
    cards: [{ id: "endureBody", n: 1 }, { id: "bodyBlock", n: 2 }, { id: "bodySlam", n: 1 }] },
  warSmith: { name: "종군 대장장이의 정수", grade: "rare",
    trait: { name: "손질", desc: "이 대원이 다른 아군의 다음 카드를 강화하면 카드 1장 뽑기 (턴당 1번)", smithDraw: 1 },
    cards: [{ id: "honeBlade", n: 2 }, { id: "mendArmor", n: 1 }, { id: "makeshiftHammer", n: 1 }] },
  drummer: { name: "군악대 고수의 정수", grade: "rare",
    trait: { name: "북소리", desc: "이 대원이 아군에게 거는 버프의 지속 +1턴 (스택형 제외)", buffPlus: 1 },
    cards: [{ id: "marchDrum", n: 1 }, { id: "beat", n: 1 }, { id: "restBeat", n: 1 }, { id: "warDrum", n: 1 }] },
  silentMonk: { name: "묵언 수도자의 정수", grade: "rare",
    trait: { name: "묵언", desc: "아군 턴에 쓴 카드가 2장 이하이면 다음 턴 행동력 +10 (비축)", quiet: { max: 2, reserve: 10 } },
    cards: [{ id: "meditate", n: 1 }, { id: "heavyBlow", n: 1 }, { id: "silentVow", n: 1 }] },
  moneyChanger: { name: "환전상의 정수", grade: "rare",
    trait: { name: "넉넉한 지갑", desc: "이 대원이 살아 있으면 전투에서 이길 때 골드 +8", winGold: 8 },
    cards: [{ id: "scatterCoins", n: 2 }, { id: "coinPurse", n: 1 }, { id: "ledgerShield", n: 1 }] },
  // ---- 공용 정수 에픽 9 (구현 34번, essences-list-3.md·-7.md·-8.md) ----
  bloodKnight: { name: "피의 기사의 정수", grade: "epic",
    trait: { name: "피의 갈망", desc: "이 대원 체력이 50% 이하이면 주는 피해 +30%, 받는 회복 +30%", lowHp: { below: 0.5, dmgOut: 30, healIn: 30 } },
    cards: [{ id: "bloodStrike", n: 2 }, { id: "bloodOath", n: 1 }, { id: "thirst", n: 1 }, { id: "crimsonArmor", n: 1 }] },
  tactician: { name: "전술가의 정수", grade: "epic",
    trait: { name: "다음 수", desc: "아군 턴이 끝날 때 남은 행동력 20마다 다음 턴 손패 +1 (최대 +2)", handPlus: { per: 20, max: 2 } },
    cards: [{ id: "warCouncil", n: 1 }, { id: "seizeChance", n: 2 }, { id: "command", n: 1 }, { id: "formation", n: 1 }] },
  wraithHunter: { name: "망령 사냥꾼의 정수", grade: "epic",
    trait: { name: "약점 추적", desc: "적에게 걸린 디버프 1종당 그 적에게 주는 이 대원 피해 +10%", perDebuff: 10 },
    cards: [{ id: "silverArrow", n: 2 }, { id: "blessedWater", n: 1 }, { id: "purifyingLight", n: 1 }, { id: "judgment", n: 1 }] },
  archivist: { name: "기록관의 정수", grade: "epic",
    trait: { name: "기록", desc: "아군 턴이 끝날 때 손패 1장을 골라 보존한다 (다음 턴까지 남는다. 임시 카드도 된다)", keepOne: 1 },
    cards: [{ id: "bookmark", n: 1 }, { id: "indexCard", n: 2 }, { id: "heavyTome", n: 1 }, { id: "transcribe", n: 1 }] },
  mercySaint: { name: "자비의 성녀의 정수", grade: "epic",
    trait: { name: "넘치는 은혜", desc: "이 대원의 회복이 최대 체력을 넘치면, 넘친 양을 체력 비율이 가장 낮은 다른 아군이 받는다. 전투 뒤 돌보기 12%", overflow: true, care: 0.12 },
    cards: [{ id: "healingHand", n: 2 }, { id: "sanctuary", n: 1 }, { id: "purifyPrayer", n: 1 }, { id: "sufferFor", n: 1 }] },
  curseWeaver: { name: "저주 직조사의 정수", grade: "epic",
    trait: { name: "쇠약", desc: "이 대원이 살아 있으면 디버프가 2종 이상인 적이 주는 피해 -25%", weakAura: -25 },
    cards: [{ id: "weaveCurse", n: 2 }, { id: "linkPain", n: 1 }, { id: "witherSong", n: 1 }, { id: "curseBurst", n: 1 }] },
  duelist: { name: "결투사의 정수", grade: "epic",
    trait: { name: "일대일", desc: "이 대원이 같은 적을 연달아 공격할 때마다 그 적에게 주는 피해 +15% (최대 +45%, 다른 적을 공격하면 처음부터)", duel: { per: 15, max: 3 } },
    cards: [{ id: "takeAim", n: 1 }, { id: "thrustRetreat", n: 2 }, { id: "parry", n: 1 }, { id: "showdown", n: 1 }] },
  ashMage: { name: "재의 마도사의 정수", grade: "epic",
    trait: { name: "여파", desc: "이 대원이 비용 30 이상 마법 공격 카드를 쓰면 비축 10", aftermath: { cost: 30, reserve: 10 } },
    cards: [{ id: "manaShot", n: 2 }, { id: "condense", n: 1 }, { id: "ashStorm", n: 1 }, { id: "manaVeil", n: 1 }] },
  astrologer: { name: "점성술사의 정수", grade: "epic",
    trait: { name: "별의 주기", desc: "3번째 아군 턴마다 (3, 6, 9…) 행동력 +20", starCycle: { every: 3, ap: 20 } },
    cards: [{ id: "readStars", n: 1 }, { id: "meteor", n: 1 }, { id: "starShield", n: 1 }] },
  // ---- 공용 정수 레전더리 4 (구현 35번, essences-list-3.md·-7.md) ----
  oldCommander: { name: "옛 기사단장의 정수", grade: "legend",
    trait: { name: "지휘", desc: "이 대원이 살아 있으면 아군 턴마다 행동력 +10 (40 → 50)", apPlus: 10 },
    cards: [{ id: "advanceOrder", n: 1 }, { id: "warBanner", n: 1 }, { id: "knightSword", n: 2 }, { id: "lastOrder", n: 1 }] },
  ashProphet: { name: "재의 예언자의 정수", grade: "legend",
    trait: { name: "예견", desc: "아군 턴 시작 손패 5장 → 6장", handSize: 1 },
    cards: [{ id: "foresight", n: 2 }, { id: "fateTwist", n: 1 }, { id: "ashRain", n: 1 }, { id: "rewind", n: 1 }] },
  timeThief: { name: "시간 도둑의 정수", grade: "legend",
    trait: { name: "빌린 시간", desc: "행동력이 모자라도 최대 30까지 빚을 내서 카드를 쓸 수 있다. 빚이 남은 채 턴을 끝내면 다음 턴에 빚만큼 빠지고 탈진 1턴", debt: 30 },
    cards: [{ id: "stolenBreath", n: 1 }, { id: "sandFlip", n: 1 }, { id: "stoppedMoment", n: 1 }, { id: "timeBlade", n: 1 }, { id: "turnBack", n: 1 }] },
  atoningSaint: { name: "대속의 성인의 정수", grade: "legend",
    trait: { name: "대속", desc: "다른 아군이 쓰러질 피해를 받으면 이 대원이 최대 체력 15%를 희생하고 그 아군은 체력 1로 남는다 (전투당 2번, 이 대원 체력이 희생량 이하면 안 된다). 전투 뒤 돌보기 12%", atone: { k: 0.15, max: 2 }, care: 0.12 },
    cards: [{ id: "layHands", n: 1 }, { id: "guardLight", n: 1 }, { id: "bearBurden", n: 1 }, { id: "saintsMarch", n: 1 }, { id: "lastMiracle", n: 1 }] },
};
// 묶음 (보상·개발자 메뉴용)
const ESSENCE_GROUPS = { act1: ["graveKeeper", "bloated", "ghoul", "crusher", "archer", "weeper", "corpsePriest", "graveWitch"],
  act1Elite: ["gatekeeper", "executioner", "necromancer"], act1Boss: ["funeralBell", "graveDigger", "ashBride"],
  common1: ["wanderSoldier", "hunter", "herbalist", "jailer", "herald", "pilgrim", "apprentice", "sentinel", "wanderPriest", "thief", "porter", "torchbearer", "cook"],
  rare1: ["viperTamer", "flameMonk", "stormMage", "frostHunter", "frostMage", "hammerMonk", "thunderKnight"],
  rare2: ["shieldKnight", "alchemist", "giant", "warSmith", "drummer", "silentMonk", "moneyChanger"],
  legend1: ["oldCommander", "ashProphet", "timeThief", "atoningSaint"],
  epic1: ["bloodKnight", "tactician", "wraithHunter", "archivist", "mercySaint", "curseWeaver", "duelist", "ashMage", "astrologer"] };
ESSENCE_GROUPS.common = ESSENCE_GROUPS.common1.concat(ESSENCE_GROUPS.rare1, ESSENCE_GROUPS.rare2, ESSENCE_GROUPS.epic1, ESSENCE_GROUPS.legend1); // 공용 정수 풀 (전투 보상·상점·상자). 공용 정수가 늘면 여기에 더한다
