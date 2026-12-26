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
//   perEss { ap 또는 hand: { per, n } }  이 대원이 장착한 정수 per개마다 아군 턴 행동력·손패 +n
//   apPlus 10  살아 있으면 아군 턴 행동력 +n   handSize 1  아군 턴 손패 +n   debt 30  행동력 빚 최대   atone { k, max }  다른 아군이 쓰러질 때 최대 체력 k 희생으로 체력 1 (전투당 max번)
//   graveMark { dmgOut }  아군 턴 시작에 적 칸 하나에 묘혈, 그 칸의 적에게 피해 +%   vow { reserve, veil, veilMax, hpLoss }  서약 (지킴 보상·위반 체력 손실)
const GAME_ESSENCES = {
  // ---- 1막 일반 몬스터 정수 (구현 20번, essences-list-1.md) ----
  graveKeeper: { name: "무덤지기의 정수", grade: "rare",
    trait: { name: "녹슨 방패", desc: "턴이 시작될 때 이 대원의 방어막이 사라지지 않고 70% 남는다", keepShield: 0.7 },
    cards: [{ id: "shieldUp", n: 2 }, { id: "keeperCry", n: 1 }, { id: "shieldBash", n: 1 }] },
  bloated: { name: "부패한 살의 정수", grade: "common",
    trait: { name: "부푼 몸", desc: "최대 체력이 35 늘어난다", maxHp: 35 },
    cards: [{ id: "rotBreath", n: 1 }, { id: "burst", n: 1 }, { id: "swell", n: 1 }] },
  ghoul: { name: "굶주림의 정수", grade: "common",
    trait: { name: "포식", desc: "공격으로 적을 쓰러뜨리면 최대 체력의 8%를 회복한다", killHeal: 0.08 },
    cards: [{ id: "claw", n: 1 }, { id: "hunger", n: 1 }, { id: "bite", n: 1 }] },
  crusher: { name: "분쇄의 정수", grade: "rare",
    trait: { name: "힘 모으기", desc: "비용이 40 이상인 공격 카드의 피해가 30% 늘어난다", bigHit: { cost: 40, dmgOut: 30 } },
    cards: [{ id: "breathe", n: 1 }, { id: "boneBreak", n: 1 }, { id: "crush", n: 2 }] },
  archer: { name: "불화살의 정수", grade: "common",
    trait: { name: "불붙은 화살촉", desc: "이 대원이 건 화상은 턴마다 마력의 50%만큼 피해를 더 준다", burnBonus: { stat: "mag", k: 0.5 } },
    cards: [{ id: "fireArrow", n: 2 }, { id: "arrowRain", n: 1 }] },
  weeper: { name: "원한의 정수", grade: "rare",
    trait: { name: "실체 없음", desc: "받는 물리 피해가 35% 줄어든다", physIn: -35 },
    cards: [{ id: "sob", n: 2 }, { id: "grudgeWail", n: 1 }, { id: "netherHand", n: 1 }] },
  corpsePriest: { name: "검은 경전의 정수", grade: "rare",
    trait: { name: "망자의 축복", desc: "다른 아군에게 주는 방어막과 회복이 40% 늘어난다", otherSupport: 40 },
    cards: [{ id: "blessing", n: 2 }, { id: "blackPrayer", n: 1 }, { id: "funeralPrayer", n: 1 }] },
  graveWitch: { name: "저주받은 흙의 정수", grade: "common",
    trait: { name: "저주 손길", desc: "이 대원이 거는 약화와 부패가 2턴 더 오래간다", statusPlus: { weak: 2, rot: 2 } },
    cards: [{ id: "witherTouch", n: 1 }, { id: "rotCurse", n: 1 }, { id: "curseShift", n: 1 }] },
  // ---- 2막 일반 몬스터 정수 (구현 54번, essences-list-5.md) ----
  //   guardBehind 0.45  바로 뒤 칸 아군이 받는 단일 대상 피해의 k를 대신 받는다   boneCap { pct, low }  한 번의 타격으로 잃는 체력 최대 최대 체력 × pct (다시 쌓은 뼈면 low)
  //   pierce 0.5  단일 대상 공격이 바로 뒤 칸 적에게도 k   lashRage 2  희생할 때마다 격앙 n턴   requiem { max }  적 전원 카드를 쓰면 뽑기 1 (턴당 max번)
  //   gapHit 35  방어막이 없는 적에게 피해 +%   embalm 2  아군의 디버프를 해제하면 그 아군에게 수호 n턴   seizeHit { max }  버프를 가진 적을 공격하면 버프 1종을 빼앗는다 (턴당 max번)
  cryptKnight: { name: "호위 기사의 정수", grade: "rare",
    trait: { name: "호위", desc: "바로 뒤 아군이 한 명을 노리는 공격을 받으면 피해의 45%를 대신 받는다", guardBehind: 0.45 },
    cards: [{ id: "kgRampart", n: 2 }, { id: "kgCleave", n: 1 }, { id: "kgMarch", n: 1 }] },
  bonePile: { name: "뼈 무더기의 정수", grade: "common",
    trait: { name: "흩어지는 뼈", desc: "공격 한 번에 최대 체력의 15%보다 많은 체력을 잃지 않는다", boneCap: { pct: 0.15, low: 0.1 } },
    cards: [{ id: "bpArmor", n: 1 }, { id: "bpShards", n: 1 }, { id: "bpRestack", n: 1 }] },
  skelSpear: { name: "창병의 정수", grade: "common",
    trait: { name: "관통", desc: "한 명을 노리는 공격이 바로 뒤의 적에게도 50% 피해를 준다", pierce: 0.5 },
    cards: [{ id: "spThrust", n: 2 }, { id: "spJavelin", n: 1 }, { id: "spTrip", n: 1 }] },
  bloodZealot: { name: "광신의 정수", grade: "rare",
    trait: { name: "채찍의 기도", desc: "희생할 때마다 2턴 동안 격앙 상태가 된다", lashRage: 2 },
    cards: [{ id: "zlFrenzy", n: 2 }, { id: "zlLash", n: 1 }, { id: "zlMartyr", n: 1 }] },
  choirWraith: { name: "진혼곡의 정수", grade: "rare",
    trait: { name: "진혼곡", desc: "적 전원을 노리는 카드를 쓰면 카드를 1장 뽑는다 (한 턴에 2번까지)", requiem: { max: 2 } },
    cards: [{ id: "rqRequiem", n: 2 }, { id: "rqLyric", n: 1 }, { id: "rqHigh", n: 1 }] },
  cursedXbow: { name: "석궁의 정수", grade: "common",
    trait: { name: "빈틈 노리기", desc: "방어막이 없는 적을 공격하면 피해가 35% 늘어난다", gapHit: 35 },
    cards: [{ id: "xbBolt", n: 2 }, { id: "xbApBolt", n: 1 }, { id: "xbMark", n: 1 }] },
  embalmer: { name: "방부의 정수", grade: "rare",
    trait: { name: "방부", desc: "아군의 디버프를 없애거나 줄여 주면 그 아군에게 수호를 3턴 건다", embalm: 3 },
    cards: [{ id: "emEmbalm", n: 1 }, { id: "emShroud", n: 2 }, { id: "emOil", n: 1 }] },
  inquisitor: { name: "심문의 정수", grade: "rare",
    trait: { name: "몰수", desc: "버프가 있는 적을 공격하면 그 버프 하나를 빼앗아 온다 (한 턴에 2번까지)", seizeHit: { max: 2 } },
    cards: [{ id: "iqAccuse", n: 2 }, { id: "iqConfess", n: 1 }, { id: "iqStake", n: 1 }] },
  // ---- 2막 엘리트 정수 (구현 56번, essences-list-6.md) ----
  //   bondAlly { per, max }  살아 있는 다른 아군 1명당 받는 피해 -per% (최대 max명)   galeMul 0.3  적 턴마다 처음 받는 단일 대상 공격(첫 타격) 피해 × k
  //   sealedName { ap, k }  일회용 카드가 쓰여 제외될 때마다 뽑기 1 + 행동력 +ap + 이 대원 방어막 DEF×k
  deathCommander: { name: "결속의 정수", grade: "epic",
    trait: { name: "결속", desc: "살아 있는 다른 아군 한 명마다 받는 피해가 10% 줄어든다 (최대 30%)", bondAlly: { per: 10, max: 3 } },
    cards: [{ id: "cmChallenge", n: 1 }, { id: "cmCharge", n: 1 }, { id: "cmOath", n: 1 }, { id: "cmSword", n: 2 }] },
  wraithRider: { name: "질풍의 정수", grade: "rare",
    trait: { name: "질풍", desc: "적 턴마다, 한 명을 노리는 첫 공격으로 받는 피해가 70% 줄어든다. 연타는 첫 타격만 줄어든다", galeMul: 0.3 },
    cards: [{ id: "rdLance", n: 2 }, { id: "rdTrample", n: 1 }, { id: "rdWheel", n: 1 }] },
  archbishop: { name: "성물함의 정수", grade: "epic",
    trait: { name: "봉인된 이름", desc: "누구든 일회용 카드를 쓰면 카드를 1장 뽑고 행동력을 5 얻는다. 이 대원은 방어력의 80%만큼 방어막도 얻는다", sealedName: { ap: 5, k: 0.8 } },
    cards: [{ id: "abRelic", n: 1 }, { id: "abExcom", n: 2 }, { id: "abConsecrate", n: 1 }, { id: "abRelics", n: 1 }] },
  // ---- 2막 보스 정수 (구현 56번, essences-list-6.md) ----
  //   sunMoon 25  카드 한 장이 적 2명 이상에게 피해를 주면 그 카드의 피해 +%
  //   verdictEss { per, max, cut }  아군 카드가 제외될 때마다 판결 +1 (최대 max), 1당 주는 피해 +per%. 아군 턴 끝에 손패 1장을 골라 제외 (전투당 cut번)
  //   podium { front, mid, backCut }  1열 = 공격 피해 +% / 2열 = 다른 아군에게 주는 방어막 +% / 3·4열 = 매 턴 처음 쓰는 스킬 비용 -n
  sunStatue: { name: "일월의 정수", grade: "epic",
    trait: { name: "균형", desc: "카드 한 장으로 적 둘 이상을 맞히면 그 카드의 피해가 25% 늘어난다", sunMoon: 25 },
    cards: [{ id: "smSunMoon", n: 2 }, { id: "smNoon", n: 1 }, { id: "smEclipse", n: 1 }, { id: "smShield", n: 1 }] },
  heresyJudge: { name: "판결의 정수", grade: "legend",
    trait: { name: "판결", desc: "턴이 끝날 때 손패 1장을 골라 제외할 수 있다 (전투마다 3번까지). 아군의 카드가 제외될 때마다 이 대원이 주는 피해가 10%씩 늘어난다 (최대 50%)", verdictEss: { per: 10, max: 5, cut: 3 } },
    cards: [{ id: "jdRecord", n: 1 }, { id: "jdInterrogate", n: 2 }, { id: "jdPyre", n: 1 }, { id: "jdClose", n: 1 }] },
  choirMaster: { name: "지휘의 정수", grade: "epic",
    trait: { name: "지휘대", desc: "서 있는 칸에 따라 효과가 다르다. 1열은 공격 피해 +25%, 2열은 다른 아군에게 주는 방어막 +25%, 3·4열은 턴마다 처음 쓰는 스킬 카드 비용 -15", podium: { front: 25, mid: 25, backCut: 15 } },
    cards: [{ id: "cdBaton", n: 2 }, { id: "cdTempo", n: 1 }, { id: "cdChorus", n: 1 }, { id: "cdFinale", n: 1 }] },
  // ---- 1막 엘리트·보스 정수 (구현 24번, essences-list-2.md). 타종·묘혈·서약은 그 정수만의 표시 (전투가 끝나면 사라진다) ----
  gatekeeper: { name: "수문장의 정수", grade: "rare",
    trait: { name: "수문장의 의지", desc: "방어막이 있는 동안 반격 피해가 2배가 된다", counterShield: 2 },
    cards: [{ id: "shieldWall", n: 2 }, { id: "counterStance", n: 1 }, { id: "spearThrust", n: 1 }] },
  executioner: { name: "처형인의 정수", grade: "epic",
    trait: { name: "처형자", desc: "체력이 40% 이하인 적에게 주는 피해가 50% 늘어난다", execute: { below: 0.4, dmgOut: 50 } },
    cards: [{ id: "axeChop", n: 2 }, { id: "chainPull", n: 1 }, { id: "sentence", n: 1 }, { id: "behead", n: 1 }] },
  necromancer: { name: "강령의 정수", grade: "epic",
    trait: { name: "강령", desc: "뼈 하수인이 부서질 때마다 카드를 1장 뽑는다. 하수인을 4개까지 거느리고, 하수인의 공격은 마력의 60%로 강해진다", bone: { max: 4, k: 0.6, breakDraw: 1 } },
    cards: [{ id: "raiseBone", n: 2 }, { id: "lifeDrain", n: 1 }, { id: "boneBurst", n: 1 }, { id: "bloodPrice", n: 1 }] },
  funeralBell: { name: "조종의 정수", grade: "epic",
    trait: { name: "타종", desc: "이 대원의 카드를 쓸 때마다 타종이 1 쌓인다 (최대 7). 장송은 쌓이지 않는다", toll: { max: 7 } },
    cards: [{ id: "tollRing", n: 2 }, { id: "pullRope", n: 1 }, { id: "echo", n: 1 }, { id: "knellCard", n: 1 }] },
  graveDigger: { name: "묘혈의 정수", grade: "epic",
    trait: { name: "묘혈 파기", desc: "턴이 시작될 때 적이 있는 칸 하나에 묘혈이 생긴다. 그 칸의 적에게 주는 이 대원의 피해가 50% 늘어난다", graveMark: { dmgOut: 50 } },
    cards: [{ id: "digSwing", n: 2 }, { id: "moveGrave", n: 1 }, { id: "buryCard", n: 1 }, { id: "dirtCover", n: 1 }] },
  ashBride: { name: "서약의 정수", grade: "legend",
    trait: { name: "서약", desc: "턴이 시작될 때 서약 하나가 정해진다. 턴이 끝날 때까지 지키면 비축 20과 면사포 1을 얻고 (최대 3), 어길 때마다 이 대원이 체력의 5%를 잃는다",
      vow: { reserve: 20, veil: 1, veilMax: 3, hpLoss: 0.05 } },
    cards: [{ id: "ashKiss", n: 2 }, { id: "bouquetToss", n: 1 }, { id: "veilMend", n: 1 }, { id: "wedding", n: 1 }] },
  // ---- 공용 정수 일반 13 (구현 25번, essences-list-3.md·-7.md·-8.md). 상점·상자·선술집·보상에서 나온다 ----
  wanderSoldier: { name: "떠돌이 병사의 정수", grade: "common",
    trait: { name: "선제공격", desc: "턴마다 처음 쓰는 공격 카드의 피해가 15% 늘어난다", firstAttack: 15 },
    cards: [{ id: "slash", n: 2 }, { id: "raiseShield", n: 1 }] },
  hunter: { name: "사냥꾼의 정수", grade: "common",
    trait: { name: "원거리", desc: "3열이나 4열에 서면 공격 피해가 20% 늘어난다", backRow: { from: 3, dmgOut: 20 } },
    cards: [{ id: "aimShot", n: 2 }, { id: "fallBack", n: 1 }] },
  herbalist: { name: "약초꾼의 정수", grade: "common",
    trait: { name: "약초 지식", desc: "이 대원이 주는 회복이 20% 늘어난다. 전투에서 이기면 모두가 체력을 6% 회복한다", healOut: 20, care: 0.06 },
    cards: [{ id: "herbPack", n: 2 }, { id: "antidote", n: 1 }] },
  jailer: { name: "쇠사슬 간수의 정수", grade: "common",
    trait: { name: "쇠사슬", desc: "적을 밀거나 당기면 그 적에게 공격력의 50%만큼 피해를 준다", pushHit: 0.5 },
    cards: [{ id: "chainHook", n: 2 }, { id: "kick", n: 1 }] },
  herald: { name: "전령의 정수", grade: "common",
    trait: { name: "빠른 발", desc: "전투를 시작할 때 카드를 1장 더 뽑는다", startDraw: 1 },
    cards: [{ id: "dispatch", n: 1 }, { id: "dash", n: 1 }, { id: "throwDagger", n: 1 }] },
  pilgrim: { name: "순례자의 정수", grade: "common",
    trait: { name: "고행", desc: "행동력이 20 이하로 남은 채 턴이 시작되면 행동력을 15 더 받는다", lowAp: { at: 20, ap: 15 } },
    cards: [{ id: "pilgrimage", n: 1 }, { id: "staffStrike", n: 1 }, { id: "recitePrayer", n: 1 }] },
  apprentice: { name: "마도 견습생의 정수", grade: "common",
    trait: { name: "마력 집중", desc: "턴마다 처음 쓰는 마법 공격의 피해가 15% 늘어난다", firstMag: 15 },
    cards: [{ id: "manaBolt", n: 2 }, { id: "manaWard", n: 1 }] },
  sentinel: { name: "파수꾼의 정수", grade: "common",
    trait: { name: "버팀목", desc: "도발하는 동안 받는 피해가 15% 더 줄어든다", tauntGuard: -15 },
    cards: [{ id: "sentinelShout", n: 1 }, { id: "shieldPush", n: 1 }, { id: "holdFast", n: 1 }] },
  wanderPriest: { name: "떠돌이 사제의 정수", grade: "common",
    trait: { name: "깊은 재생", desc: "이 대원이 건 재생은 턴마다 최대 체력의 7%를 회복시킨다. 전투에서 이기면 모두가 체력을 6% 회복한다", regenRate: 0.07, care: 0.06 },
    cards: [{ id: "holyWater", n: 1 }, { id: "shortPrayer", n: 1 }, { id: "endureTogether", n: 1 }] },
  thief: { name: "도둑의 정수", grade: "common",
    trait: { name: "첫 일격", desc: "체력이 가득 찬 적에게 주는 피해가 60% 늘어난다. 적을 쓰러뜨릴 때마다 골드를 5 얻는다", fullHp: 60, killGold: 5 },
    cards: [{ id: "ambush", n: 1 }, { id: "pickpocket", n: 1 }, { id: "smokeBomb", n: 1 }] },
  porter: { name: "짐꾼의 정수", grade: "common",
    trait: { name: "든든한 등", desc: "원정대가 탈진이나 좌절에 걸리면 1턴 일찍 풀린다", sturdyBack: 1 },
    cards: [{ id: "dropLoad", n: 1 }, { id: "lendShoulder", n: 1 }, { id: "shareMeal", n: 1 }] },
  torchbearer: { name: "횃불지기의 정수", grade: "common",
    trait: { name: "마지막 불씨", desc: "행동력을 다 쓰면 15를 돌려받는다 (전투마다 1번)", lastEmber: 15 },
    cards: [{ id: "pourOil", n: 1 }, { id: "torchSwing", n: 1 }, { id: "shareEmber", n: 1 }] },
  cook: { name: "요리사의 정수", grade: "common",
    trait: { name: "든든한 한 끼", desc: "야영지에서 쉴 때 회복량이 30%에서 45%로 늘어난다", camp: 0.45 },
    cards: [{ id: "preserveFood", n: 1 }, { id: "heartyStew", n: 1 }, { id: "kitchenKnife", n: 1 }] },
  // ---- 공용 정수 희귀 1차 7: 상태 이상 계열 (구현 32번, essences-list-3.md·-7.md) ----
  viperTamer: { name: "독사 조련사의 정수", grade: "rare",
    trait: { name: "독샘", desc: "이 대원이 거는 중독이 마력의 20%만큼 강해진다", statusStat: { poison: { stat: "mag", k: 0.2 } } },
    cards: [{ id: "poisonBlade", n: 2 }, { id: "poisonFog", n: 1 }, { id: "venom", n: 1 }] },
  flameMonk: { name: "불꽃 수도사의 정수", grade: "rare",
    trait: { name: "불의 수행", desc: "화상에 걸린 적에게 주는 피해가 20% 늘어난다", vs: { burn: { at: 1, dmgOut: 20 } } },
    cards: [{ id: "flameFist", n: 2 }, { id: "fireRing", n: 1 }, { id: "innerFire", n: 1 }] },
  stormMage: { name: "폭풍 술사의 정수", grade: "rare",
    trait: { name: "대전", desc: "마법 공격을 할 때마다 대상에게 감전을 1스택 건다", magShock: 1 },
    cards: [{ id: "lightning", n: 2 }, { id: "chainLightning", n: 1 }, { id: "discharge", n: 1 }] },
  frostHunter: { name: "서리 사냥꾼의 정수", grade: "rare",
    trait: { name: "얼음 사냥", desc: "빙결이 4스택 이상인 적에게 주는 피해가 40% 늘어난다", vs: { freeze: { at: 4, dmgOut: 40 } } },
    cards: [{ id: "frostArrow", n: 2 }, { id: "iceJail", n: 1 }, { id: "shatter", n: 1 }] },
  frostMage: { name: "서리 술사의 정수", grade: "rare",
    trait: { name: "혹한", desc: "이 대원이 빙결을 건 적은 다음 턴이 끝날 때 빙결이 줄지 않는다", freezeHold: true },
    cards: [{ id: "coldBolt", n: 2 }, { id: "blizzard", n: 1 }, { id: "iceShield", n: 1 }] },
  hammerMonk: { name: "망치 수도사의 정수", grade: "rare",
    trait: { name: "내려치기", desc: "기절한 적에게 주는 피해가 30% 늘어난다", vs: { stun: { at: 1, dmgOut: 30 } } },
    cards: [{ id: "rattle", n: 2 }, { id: "crownStrike", n: 1 }, { id: "discipline", n: 1 }] },
  thunderKnight: { name: "벼락 기사의 정수", grade: "rare",
    trait: { name: "도체", desc: "감전된 적을 공격하면 감전을 1스택 더 건다 (한 턴에 2번까지)", conduct: { n: 1, perTurn: 2 } },
    cards: [{ id: "shockSpear", n: 2 }, { id: "thunderbolt", n: 1 }, { id: "conductArmor", n: 1 }] },
  // ---- 공용 정수 희귀 2차 7: 방어·버프·유틸 (구현 33번, essences-list-3.md·-7.md·-8.md) ----
  shieldKnight: { name: "방패 기사의 정수", grade: "rare",
    trait: { name: "나눠 막기", desc: "다른 아군 한 명을 지정해 준 방어막의 절반을 자신도 얻는다. 전원과 추가 대상은 제외한다", shareShield: 0.5 },
    cards: [{ id: "stepIn", n: 2 }, { id: "shieldCharge", n: 1 }, { id: "steadfast", n: 1 }] },
  alchemist: { name: "연금술사의 정수", grade: "rare",
    trait: { name: "조제", desc: "이 대원이 만든 임시 카드는 비용이 0이다", tempFree: true },
    cards: [{ id: "brewPotion", n: 2 }, { id: "acidFlask", n: 1 }, { id: "distill", n: 1 }] },
  giant: { name: "거한의 정수", grade: "rare",
    trait: { name: "큰 몸집", desc: "최대 체력이 15% 늘어난다. 재생하는 동안 받는 피해가 10% 줄어든다", maxHpPct: 0.15, regenGuard: -10 },
    cards: [{ id: "endureBody", n: 1 }, { id: "bodyBlock", n: 2 }, { id: "bodySlam", n: 1 }] },
  warSmith: { name: "종군 대장장이의 정수", grade: "rare",
    trait: { name: "손질", desc: "다른 아군의 다음 카드를 강화하면 카드를 1장 뽑는다 (한 턴에 1번)", smithDraw: 1 },
    cards: [{ id: "honeBlade", n: 2 }, { id: "mendArmor", n: 1 }, { id: "makeshiftHammer", n: 1 }] },
  drummer: { name: "군악대 고수의 정수", grade: "rare",
    trait: { name: "북소리", desc: "이 대원이 아군에게 거는 버프가 1턴 더 오래간다", buffPlus: 1 },
    cards: [{ id: "marchDrum", n: 1 }, { id: "beat", n: 1 }, { id: "restBeat", n: 1 }, { id: "warDrum", n: 1 }] },
  silentMonk: { name: "묵언 수도자의 정수", grade: "rare",
    trait: { name: "묵언", desc: "한 턴에 카드를 2장 이하로 쓰면 다음 턴에 행동력을 10 더 받는다", quiet: { max: 2, reserve: 10 } },
    cards: [{ id: "meditate", n: 1 }, { id: "heavyBlow", n: 1 }, { id: "silentVow", n: 1 }] },
  moneyChanger: { name: "환전상의 정수", grade: "rare",
    trait: { name: "넉넉한 지갑", desc: "전투에서 이길 때마다 골드를 8 더 얻는다", winGold: 8 },
    cards: [{ id: "scatterCoins", n: 2 }, { id: "coinPurse", n: 1 }, { id: "ledgerShield", n: 1 }] },
  // ---- 공용 정수 에픽 9 (구현 34번, essences-list-3.md·-7.md·-8.md) ----
  bloodKnight: { name: "피의 기사의 정수", grade: "epic",
    trait: { name: "피의 갈망", desc: "체력이 50% 이하이면 주는 피해와 받는 회복이 30% 늘어난다", lowHp: { below: 0.5, dmgOut: 30, healIn: 30 } },
    cards: [{ id: "bloodStrike", n: 2 }, { id: "bloodOath", n: 1 }, { id: "thirst", n: 1 }, { id: "crimsonArmor", n: 1 }] },
  tactician: { name: "전술가의 정수", grade: "epic",
    trait: { name: "다음 수", desc: "턴이 끝날 때 남은 행동력 20마다 다음 턴에 카드를 1장 더 뽑는다 (최대 2장)", handPlus: { per: 20, max: 2 } },
    cards: [{ id: "warCouncil", n: 1 }, { id: "seizeChance", n: 2 }, { id: "command", n: 1 }, { id: "formation", n: 1 }] },
  wraithHunter: { name: "망령 사냥꾼의 정수", grade: "epic",
    trait: { name: "약점 추적", desc: "적에게 걸린 디버프 하나마다 그 적에게 주는 피해가 10% 늘어난다", perDebuff: 10 },
    cards: [{ id: "silverArrow", n: 2 }, { id: "blessedWater", n: 1 }, { id: "purifyingLight", n: 1 }, { id: "judgment", n: 1 }] },
  archivist: { name: "기록관의 정수", grade: "epic",
    trait: { name: "기록", desc: "매 턴 손패 1장까지 보존할 수 있다. 책갈피를 쓸 때 함께 고르거나 턴 끝에 고른다", keepOne: 1 },
    cards: [{ id: "bookmark", n: 1 }, { id: "indexCard", n: 2 }, { id: "heavyTome", n: 1 }, { id: "transcribe", n: 1 }] },
  mercySaint: { name: "자비의 성녀의 정수", grade: "epic",
    trait: { name: "넘치는 은혜", desc: "회복하고 남은 양은 체력이 가장 적게 남은 다른 아군에게 돌아간다. 전투에서 이기면 모두가 체력을 12% 회복한다", overflow: true, care: 0.12 },
    cards: [{ id: "healingHand", n: 2 }, { id: "sanctuary", n: 1 }, { id: "purifyPrayer", n: 1 }, { id: "sufferFor", n: 1 }] },
  curseWeaver: { name: "저주 직조사의 정수", grade: "epic",
    trait: { name: "쇠약", desc: "디버프가 둘 이상 걸린 적이 주는 피해가 25% 줄어든다", weakAura: -25 },
    cards: [{ id: "weaveCurse", n: 2 }, { id: "linkPain", n: 1 }, { id: "witherSong", n: 1 }, { id: "curseBurst", n: 1 }] },
  duelist: { name: "결투사의 정수", grade: "epic",
    trait: { name: "일대일", desc: "같은 적을 이어서 공격할 때마다 그 적에게 주는 피해가 15%씩 늘어난다 (최대 45%). 다른 적을 공격하면 처음으로 돌아간다", duel: { per: 15, max: 3 } },
    cards: [{ id: "takeAim", n: 1 }, { id: "thrustRetreat", n: 2 }, { id: "parry", n: 1 }, { id: "showdown", n: 1 }] },
  ashMage: { name: "재의 마도사의 정수", grade: "epic",
    trait: { name: "여파", desc: "비용이 30 이상인 마법 공격 카드를 쓰면 다음 턴에 행동력을 10 더 받는다", aftermath: { cost: 30, reserve: 10 } },
    cards: [{ id: "manaShot", n: 2 }, { id: "condense", n: 1 }, { id: "ashStorm", n: 1 }, { id: "manaVeil", n: 1 }] },
  astrologer: { name: "점성술사의 정수", grade: "epic",
    trait: { name: "별의 주기", desc: "3턴마다 행동력을 20 더 받는다", starCycle: { every: 3, ap: 20 } },
    cards: [{ id: "readStars", n: 1 }, { id: "meteor", n: 1 }, { id: "starShield", n: 1 }] },
  // ---- 공용 정수 레전더리 4 (구현 35번, essences-list-3.md·-7.md) ----
  oldCommander: { name: "옛 기사단장의 정수", grade: "legend",
    trait: { name: "지휘", desc: "턴마다 행동력을 10 더 받는다", apPlus: 10 },
    cards: [{ id: "advanceOrder", n: 1 }, { id: "warBanner", n: 1 }, { id: "knightSword", n: 2 }, { id: "lastOrder", n: 1 }] },
  ashProphet: { name: "재의 예언자의 정수", grade: "legend",
    trait: { name: "예견", desc: "턴마다 카드를 1장 더 뽑는다", handSize: 1 },
    cards: [{ id: "foresight", n: 2 }, { id: "fateTwist", n: 1 }, { id: "ashRain", n: 1 }, { id: "rewind", n: 1 }] },
  timeThief: { name: "시간 도둑의 정수", grade: "legend",
    trait: { name: "빌린 시간", desc: "행동력이 모자라도 30까지 빚을 내어 카드를 쓸 수 있다. 빚을 진 채 턴이 끝나면 다음 턴에 그만큼 빠지고 1턴 동안 탈진한다", debt: 30 },
    cards: [{ id: "stolenBreath", n: 1 }, { id: "sandFlip", n: 1 }, { id: "stoppedMoment", n: 1 }, { id: "timeBlade", n: 1 }, { id: "turnBack", n: 1 }] },
  atoningSaint: { name: "대속의 성인의 정수", grade: "legend",
    trait: { name: "대속", desc: "다른 아군이 쓰러질 피해를 입으면, 이 대원이 최대 체력의 15%를 희생해 체력 1로 살려 낸다 (전투마다 2번까지). 전투에서 이기면 모두가 체력을 12% 회복한다", atone: { k: 0.15, max: 2 }, care: 0.12 },
    cards: [{ id: "layHands", n: 1 }, { id: "guardLight", n: 1 }, { id: "bearBurden", n: 1 }, { id: "saintsMarch", n: 1 }, { id: "lastMiracle", n: 1 }] },
  // ---- 행동력·뽑기 정수 2종 (2026-12-24 사용자 요청, content/essences-list-10.md): 이 대원이 정수를 많이 끼울수록 커진다 ----
  coachman: { name: "마부의 정수", grade: "rare",
    trait: { name: "가득 실은 마차", desc: "이 대원이 장착한 정수 3개마다 매 턴 행동력을 5 더 받는다", perEss: { ap: { per: 3, n: 5 } } },
    cards: [{ id: "pullReins", n: 2 }, { id: "wheelRam", n: 1 }, { id: "nightHaste", n: 1 }] },
  storyteller: { name: "이야기꾼의 정수", grade: "epic",
    trait: { name: "긴 이야기", desc: "이 대원이 장착한 정수 3개마다 매 턴 카드를 1장 더 뽑는다", perEss: { hand: { per: 3, n: 1 } } },
    cards: [{ id: "nextTale", n: 2 }, { id: "sharpTongue", n: 1 }, { id: "hushedCrowd", n: 1 }] },
  // ---- 이벤트 전용 정수 6종 (구현 45번, content/essences-list-4.md): 이벤트에서만 얻는다 (상점·상자·보상 풀에 없다). 강화할 수 없다 ----
  arena: { name: "투기장의 정수", grade: "rare", event: true,
    trait: { name: "함성", desc: "적을 쓰러뜨리면 행동력을 20 얻는다 (전투마다 3번까지)", killAp: { n: 20, max: 3 } },
    cards: [{ id: "gladiator", n: 2 }, { id: "throwNet", n: 1 }, { id: "crowdCheer", n: 1 }] },
  lantern: { name: "꺼진 등불의 정수", grade: "rare", event: true,
    trait: { name: "꺼진 등불", desc: "카드 효과로 이 대원의 카드를 버릴 때마다 무작위 적에게 마력의 70%만큼 마법 피해를 준다", lantern: 0.7 },
    cards: [{ id: "reachOut", n: 2 }, { id: "wail", n: 1 }, { id: "emptyPalanquin", n: 1 }] },
  stolenMap: { name: "훔친 지도의 정수", grade: "rare", event: true,
    trait: { name: "앞선 발", desc: "첫 턴에 '앞선 발' 카드를 받는다. 비용 없이 다른 아군과 자리를 바꾸는 임시 카드다", freeStep: 1 },
    cards: [{ id: "chainWhip", n: 2 }, { id: "frozenHand", n: 1 }, { id: "shortcut", n: 1 }] },
  bridalHost: { name: "혼주의 정수", grade: "epic", event: true,
    trait: { name: "짐 지기", desc: "턴이 시작될 때 체력이 가장 적게 남은 아군의 디버프 하나를 대신 진다. 이 대원은 자기 디버프 하나마다 받는 피해가 8% 줄어든다 (최대 32%)", bearer: { per: 8, max: 32 } },
    cards: [{ id: "carryPalanquin", n: 2 }, { id: "raiseLantern", n: 1 }, { id: "lateFarewell", n: 1 }, { id: "burnLetter", n: 1 }] },
  lateLetter: { name: "늦은 혼서의 정수", grade: "epic", event: true,
    trait: { name: "대가", desc: "희생할 때마다 잃은 체력의 절반만큼 체력이 가장 적게 남은 다른 아군을 회복시킨다", sacShare: 0.5 },
    cards: [{ id: "signLetter", n: 1 }, { id: "fatherHand", n: 2 }, { id: "latePenance", n: 1 }, { id: "becomeAsh", n: 1 }] },
  surveyor: { name: "측량사의 정수", grade: "epic", event: true,
    trait: { name: "눈금", desc: "두 칸 앞 방이 보일 확률이 25%p 늘어난다. 전투에서는 턴이 시작될 때 덱 맨 위 카드를 보고 버릴 수 있다", scout: 25, peekTop: 1 },
    cards: [{ id: "tapeThrow", n: 2 }, { id: "drawMap", n: 1 }, { id: "marginName", n: 1 }, { id: "lastMark", n: 1 }] },
};
// 묶음 (보상·개발자 메뉴용)
const ESSENCE_GROUPS = { act1: ["graveKeeper", "bloated", "ghoul", "crusher", "archer", "weeper", "corpsePriest", "graveWitch"],
  act2: ["cryptKnight", "bonePile", "skelSpear", "bloodZealot", "choirWraith", "cursedXbow", "embalmer", "inquisitor"], // 구현 54번
  act2Elite: ["deathCommander", "wraithRider", "archbishop"], // 구현 56번
  act2Boss: ["sunStatue", "heresyJudge", "choirMaster"], // 구현 56번
  act1Elite: ["gatekeeper", "executioner", "necromancer"], act1Boss: ["funeralBell", "graveDigger", "ashBride"],
  common1: ["wanderSoldier", "hunter", "herbalist", "jailer", "herald", "pilgrim", "apprentice", "sentinel", "wanderPriest", "thief", "porter", "torchbearer", "cook"],
  rare1: ["viperTamer", "flameMonk", "stormMage", "frostHunter", "frostMage", "hammerMonk", "thunderKnight"],
  rare2: ["shieldKnight", "alchemist", "giant", "warSmith", "drummer", "silentMonk", "moneyChanger"],
  legend1: ["oldCommander", "ashProphet", "timeThief", "atoningSaint"],
  epic1: ["bloodKnight", "tactician", "wraithHunter", "archivist", "mercySaint", "curseWeaver", "duelist", "ashMage", "astrologer"] };
ESSENCE_GROUPS.flow = ["coachman", "storyteller"]; // 행동력·뽑기 정수 (2026-12-24)
ESSENCE_GROUPS.event = ["arena", "lantern", "stolenMap", "bridalHost", "lateLetter", "surveyor"]; // 이벤트 전용 (이벤트에서만, 한 판에 각각 최대 1개)
ESSENCE_GROUPS.common = ESSENCE_GROUPS.common1.concat(ESSENCE_GROUPS.rare1, ESSENCE_GROUPS.rare2, ESSENCE_GROUPS.epic1, ESSENCE_GROUPS.legend1, ESSENCE_GROUPS.flow); // 공용 정수 풀 (전투 보상·상점·상자). 공용 정수가 늘면 여기에 더한다
