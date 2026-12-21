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
};
// 묶음 (보상·개발자 메뉴용)
const ESSENCE_GROUPS = { act1: ["graveKeeper", "bloated", "ghoul", "crusher", "archer", "weeper", "corpsePriest", "graveWitch"],
  act1Elite: ["gatekeeper", "executioner", "necromancer"], act1Boss: ["funeralBell", "graveDigger", "ashBride"] };
