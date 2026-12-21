// 새 엔진의 카드 데이터 (content/cards.md, essences-list-*.md). 카드를 추가하려면 GAME_CARDS에 넣는다.
// type: attack(공격) / defense(방어) / skill(스킬)
// target (대상): enemy12 = 적 1·2열 중 1명, enemyAny = 적 아무나 1명, enemyAll = 적 전원,
//                ally = 아군 1명, allyAll = 아군 전원, self = 자신, none = 대상 없음
// fx (효과, 순서대로): { op: 'dmg', kind: 'phys'|'mag', stat: 'atk'|'mag', k: 계수 }
//                      { op: 'shield', stat: 'def'|'mag', k: 계수 }
//   (11번 이후 효과가 늘어난다)
const GAME_CARDS = {
  basicAttack: { name: "공격", type: "attack", cost: 10, target: "enemy12",
    fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.0 }] },
  basicDefense: { name: "방어", type: "defense", cost: 10, target: "ally",
    fx: [{ op: "shield", stat: "def", k: 1.0 }] },
};

// ---- 1막 몬스터 정수 카드 (구현 20번, content/essences-list-1.md). 정수는 data/game_essences.js ----
// 새 효과 옵션: dmg의 plusShield 0.5 = 쓰는 대원 방어막의 50%를 더한다 / plusStatus 'poison' = 대상의 중독 X를 더한다 (둘 다 % 증감 뒤에 그대로 더한다)
// 새 대상: allyThenEnemy = 아군 1명을 고른 뒤 적 1명(모든 칸)을 고른다 (n: 2)
Object.assign(GAME_CARDS, {
  // 무덤지기의 정수
  shieldUp: { name: "방패 세우기", type: "defense", cost: 15, target: "self", fx: [{ op: "shield", stat: "def", k: 2.6 }] },
  keeperCry: { name: "묘지기의 외침", type: "skill", cost: 20, target: "self", fx: [{ op: "status", key: "taunt", n: 2 }, { op: "shield", stat: "def", k: 1.1 }] },
  shieldBash: { name: "방패 밀치기", type: "attack", cost: 20, target: "enemy1", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 0.6, plusShield: 0.5 }, { op: "push", n: 1 }] },
  // 부패한 살의 정수
  rotBreath: { name: "썩은 숨", type: "skill", cost: 15, target: "enemyAny", fx: [{ op: "status", key: "poison", stat: "mag", k: 0.8 }] },
  burst: { name: "터뜨리기", type: "attack", cost: 30, target: "enemy12", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.1, plusStatus: "poison" }] },
  swell: { name: "부풀기", type: "skill", cost: 20, target: "self", fx: [{ op: "status", key: "regen", n: 3 }] },
  // 굶주림의 정수
  claw: { name: "할퀴기", type: "attack", cost: 10, target: "enemy12", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 0.8, hits: 2 }] },
  hunger: { name: "허기", type: "skill", cost: 0, target: "none", fx: [{ op: "draw", n: 1 }, { op: "killDraw", n: 1 }] },
  bite: { name: "물어뜯기", type: "attack", cost: 20, target: "enemy1", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.5, drain: 0.5 }] },
  // 분쇄의 정수
  breathe: { name: "숨 고르기", type: "skill", cost: 0, target: "none", fx: [{ op: "reserve", n: 15 }, { op: "lock" }] },
  boneBreak: { name: "뼈 깨기", type: "attack", cost: 20, target: "enemy1", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.7 }, { op: "status", key: "rot", n: 2 }] },
  crush: { name: "분쇄", type: "attack", cost: 45, target: "enemy12", fx: [{ op: "breakShield" }, { op: "dmg", kind: "phys", stat: "atk", k: 5.0 }] },
  // 불화살의 정수
  fireArrow: { name: "불화살", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.1 }, { op: "status", key: "burn", n: 3 }] },
  arrowRain: { name: "화살비", type: "attack", cost: 40, target: "enemyAll", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.1 }, { op: "status", key: "burn", n: 2 }] },
  // 원한의 정수
  sob: { name: "흐느낌", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.8 }] },
  grudgeWail: { name: "원한의 울음", type: "skill", cost: 30, target: "enemyAll", fx: [{ op: "status", key: "weak", n: 2 }] },
  netherHand: { name: "저승의 손", type: "attack", cost: 30, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 2.2 }, { op: "status", key: "freeze", n: 2 }] },
  // 검은 경전의 정수
  blessing: { name: "축복", type: "defense", cost: 15, target: "ally", fx: [{ op: "shield", stat: "mag", k: 1.7 }, { op: "status", key: "regen", n: 2 }] },
  blackPrayer: { name: "검은 기도", type: "skill", cost: 30, target: "allyAll", fx: [{ op: "status", key: "rage", n: 2 }, { op: "draw", n: 1 }] },
  funeralPrayer: { name: "장례 기도", type: "skill", cost: 45, target: "allyAll", fx: [{ op: "heal", stat: "mag", k: 2.2 }, { op: "cure", key: "longest" }] },
  // 저주받은 흙의 정수
  witherTouch: { name: "시드는 손길", type: "attack", cost: 10, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.2 }, { op: "status", key: "weak", n: 1 }] },
  rotCurse: { name: "부패의 저주", type: "skill", cost: 20, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.4 }, { op: "status", key: "rot", n: 1 }] },
  curseShift: { name: "저주 옮기기", type: "skill", cost: 10, target: "allyThenEnemy", n: 2, fx: [{ op: "transferDebuff" }] },
});
