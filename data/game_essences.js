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
};
// 묶음 (보상·개발자 메뉴용)
const ESSENCE_GROUPS = { act1: ["graveKeeper", "bloated", "ghoul", "crusher", "archer", "weeper", "corpsePriest", "graveWitch"] };
