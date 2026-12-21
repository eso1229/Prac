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

// ---- 1막 엘리트·보스 정수 카드 (구현 24번, content/essences-list-2.md) ----
// 새 효과 옵션: perToll 0.3 = 쓰는 대원의 타종 1당 계수 +0.3 / perStatus { key, k } = 대상의 그 상태 1스택당 계수 +k / ifStatus { key, dmgOut } = 쓰는 대원에게 그 상태가 있으면 피해 +%
//   noToll = 타종 특성이 세지 않는 카드 (장송)   효과의 text = 카드 글을 이 글로 바꾼다 (빈 글이면 숨김)
// 새 대상: enemySlot = 적 1명의 칸(고름, 도발과 상관없이) / graveEnemy = 이 대원의 묘혈 칸에 선 적
Object.assign(GAME_CARDS, {
  // 수문장의 정수
  shieldWall: { name: "방패벽", type: "defense", cost: 30, target: "allyAll", fx: [{ op: "shield", stat: "def", k: 2.0 }] },
  counterStance: { name: "반격 태세", type: "skill", cost: 20, target: "self", fx: [{ op: "status", key: "taunt", n: 2 }, { op: "status", key: "counter", n: 2 }, { op: "shield", stat: "def", k: 1.1 }] },
  spearThrust: { name: "창 찌르기", type: "attack", cost: 20, target: "enemy1", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.8 }, { op: "push", n: 1 }] },
  // 처형인의 정수
  axeChop: { name: "도끼질", type: "attack", cost: 20, target: "enemy12", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.3 }] },
  chainPull: { name: "사슬 끌기", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 0.9 }, { op: "pull", n: 2 }] },
  sentence: { name: "처형 선고", type: "skill", cost: 10, target: "enemyAny", fx: [{ op: "status", key: "brand", n: 2 }] },
  behead: { name: "참수", type: "attack", cost: 60, target: "enemy12", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 5.5 }, { op: "onKill", fx: [{ op: "ap", n: 30 }] }] },
  // 강령의 정수
  raiseBone: { name: "뼈 일으키기", type: "skill", cost: 20, target: "self", fx: [{ op: "status", key: "boneMinion", n: 1 }] },
  lifeDrain: { name: "생명 흡수", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.5, drainTo: "lowest" }] },
  boneBurst: { name: "뼈 폭발", type: "attack", cost: 0, target: "enemyAll", fx: [{ op: "breakBone" }, { op: "dmg", kind: "mag", stat: "mag", k: 1.1 }, { op: "status", key: "rot", n: 2 }] },
  bloodPrice: { name: "피의 대가", type: "skill", cost: 0, target: "self", fx: [{ op: "sacrifice", k: 0.08 }, { op: "ap", n: 20 }] },
  // 조종의 정수
  tollRing: { name: "울림", type: "attack", cost: 15, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.9 }, { op: "status", key: "resonance", n: 1 }] },
  pullRope: { name: "줄 당기기", type: "skill", cost: 10, target: "self", fx: [{ op: "toll", add: 2 }, { op: "draw", n: 1 }] },
  echo: { name: "메아리", type: "defense", cost: 20, target: "self", fx: [{ op: "shield", stat: "def", k: 1.1, perToll: 0.3 }] },
  knellCard: { name: "장송", type: "attack", cost: 40, target: "enemyAll", noToll: true,
    fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.7, perToll: 0.6, perStatus: { key: "resonance", k: 0.4 } }, { op: "cure", key: "resonance", text: "" }, { op: "toll", set: 0, text: "" }] },
  // 묘혈의 정수
  digSwing: { name: "삽 휘두르기", type: "attack", cost: 20, target: "enemy12", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.0 }, { op: "push", n: 1 }] },
  moveGrave: { name: "묘혈 옮기기", type: "skill", cost: 0, target: "enemySlot", fx: [{ op: "moveGrave" }] },
  buryCard: { name: "매장", type: "attack", cost: 40, target: "graveEnemy", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.8 }, { op: "status", key: "stun", n: 1 }] },
  dirtCover: { name: "흙 덮기", type: "defense", cost: 20, target: "self", fx: [{ op: "shield", stat: "def", k: 1.7 }, { op: "status", key: "regen", n: 2 }] },
  // 서약의 정수
  ashKiss: { name: "재의 입맞춤", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.9 }, { op: "status", key: "burn", n: 3 }] },
  bouquetToss: { name: "부케 던지기", type: "attack", cost: 30, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.1, ifStatus: { key: "veil", dmgOut: 50 } }] },
  veilMend: { name: "면사포 고르기", type: "defense", cost: 10, target: "self", fx: [{ op: "veil", n: 1, max: 3 }, { op: "shield", stat: "mag", k: 0.9 }] },
  wedding: { name: "혼례", type: "skill", cost: 0, target: "none", fx: [{ op: "extraVow" }] },
});
