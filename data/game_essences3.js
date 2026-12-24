// 3막 몬스터·엘리트·보스 정수와 카드 (3막 구현 4번, content/essences-list-9.md). 형식은 data/game_essences.js, data/game_cards.js와 같고 특성 규칙은 js/engine/trait3.js
// 특성: shellStart n 전투 시작에 얼음 껍질 n겹   shellChill n 이 대원의 껍질이 깨질 때마다 때린 적에게 빙결 n   chillHide { per, max } 적 전원의 빙결 1스택마다 공격으로 받는 피해 -per%
//   frozenCut { n, min } 빙결에 걸린 적이 있으면 이 대원의 공격 카드 비용 -n (min 아래로는 안 간다)   freezeBurst { k, max } 적의 빙결이 5스택이 될 때마다 그 적에게 ATK×k (턴당 max번)
//   farHit { from, dmgOut } 그 칸보다 뒤의 적에게 피해 +%   thinBreath % 빙결에 걸린 적이 주는 피해   shellGift n 아군 턴 시작에 껍질 없는 가장 위험한 아군에게 껍질   warmDraw { max } 누구든 언 카드를 쓰면 뽑기 1 (턴당 max번)
// 카드 효과: drainFreeze { k, per, max } 적 전원의 빙결을 없애고 최대 체력의 k + 없앤 스택(최대 max)마다 per만큼 회복   dmg의 ifIcedK k = 이번 턴에 언 카드를 썼으면 계수 +k   status frost = 파티의 서리 (이미 걸려 있으면 카드를 못 쓴다)
Object.assign(GAME_ESSENCES, {
  frostWarden: { name: "서리 껍질의 정수", grade: "rare",
    trait: { name: "서리 껍질", desc: "전투를 시작할 때 얼음 껍질 2겹을 두른다. 이 대원의 껍질이 깨질 때마다 때린 적에게 빙결 1을 건다", shellStart: 2, shellChill: 1 },
    cards: [{ id: "fwRam", n: 2 }, { id: "fwWrap", n: 1 }, { id: "fwStand", n: 1 }] },
  iceGorger: { name: "삼킨 얼음의 정수", grade: "common",
    trait: { name: "한기 가죽", desc: "적에게 걸린 빙결 1스택마다 이 대원이 공격으로 받는 피해가 3% 줄어든다 (적 전원의 빙결을 더해 최대 30%)", chillHide: { per: 3, max: 30 } },
    cards: [{ id: "igStomp", n: 2 }, { id: "igHowl", n: 1 }, { id: "igInhale", n: 1 }] },
  snowHound: { name: "언 냄새의 정수", grade: "common",
    trait: { name: "언 냄새", desc: "빙결에 걸린 적이 있으면 이 대원의 공격 카드 비용이 5 줄어든다 (5 아래로는 줄지 않는다)", frozenCut: { n: 5, min: 5 } },
    cards: [{ id: "shBite", n: 2 }, { id: "shPounce", n: 1 }, { id: "shHowl", n: 1 }] },
  glacierButcher: { name: "빙하의 정수", grade: "rare",
    trait: { name: "결대로 쪼개기", desc: "적의 빙결이 5스택이 될 때마다 그 적에게 공격력의 2배만큼 피해를 준다. 누가 걸었든 상관없다 (한 턴에 2번까지)", freezeBurst: { k: 2.0, max: 2 } },
    cards: [{ id: "gbSaw", n: 2 }, { id: "gbShatter", n: 1 }, { id: "gbHook", n: 1 }] },
  icicleThrower: { name: "고드름의 정수", grade: "rare",
    trait: { name: "높은 곳", desc: "3열과 4열의 적에게 주는 이 대원의 피해가 30% 늘어난다", farHit: { from: 3, dmgOut: 30 } },
    cards: [{ id: "itThrow", n: 2 }, { id: "itSplit", n: 1 }, { id: "itPick", n: 1 }] },
  frostBreath: { name: "마지막 숨의 정수", grade: "rare",
    trait: { name: "얇은 숨", desc: "빙결에 걸린 적은 1스택만 있어도 주는 피해가 12% 줄어든다", thinBreath: -12 },
    cards: [{ id: "fbBreath", n: 2 }, { id: "fbRime", n: 1 }, { id: "fbSnap", n: 1 }] },
  iceCarver: { name: "세공의 정수", grade: "epic",
    trait: { name: "덧입히기", desc: "아군 턴이 시작될 때, 얼음 껍질이 없는 아군 가운데 체력 비율이 가장 낮은 1명에게 껍질 1겹을 입힌다", shellGift: 1 },
    cards: [{ id: "icCoat", n: 2 }, { id: "icKnife", n: 1 }, { id: "icTrim", n: 1 }, { id: "icHone", n: 1 }] },
  breathThief: { name: "훔친 온기의 정수", grade: "rare",
    trait: { name: "온기 도둑", desc: "누구든 언 카드를 쓰면 카드를 1장 뽑는다 (한 턴에 2번까지)", warmDraw: { max: 2 } },
    cards: [{ id: "btTouch", n: 2 }, { id: "btSteal", n: 1 }, { id: "btChoke", n: 1 }] },
});
ESSENCE_GROUPS.act3 = ["frostWarden", "iceGorger", "snowHound", "glacierButcher", "icicleThrower", "frostBreath", "iceCarver", "breathThief"];
Object.assign(GAME_CARDS, {
  // 서리 껍질의 정수
  fwRam: { name: "방패 박기", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.7 }, { op: "status", key: "freeze", n: 1 }] },
  fwWrap: { name: "껍질 두르기", type: "defense", cost: 20, target: "self", fx: [{ op: "status", key: "iceShell", n: 2 }, { op: "shield", stat: "def", k: 0.9 }] },
  fwStand: { name: "버티고 서기", type: "skill", cost: 15, target: "self", fx: [{ op: "status", key: "taunt", n: 2 }, { op: "shield", stat: "def", k: 1.0 }] },
  // 삼킨 얼음의 정수
  igStomp: { name: "얼음 짓밟기", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.3 }, { op: "status", key: "freeze", n: 1 }] },
  igHowl: { name: "찬 울음", type: "attack", cost: 25, target: "enemy12All", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.3 }, { op: "status", key: "freeze", n: 1 }] },
  igInhale: { name: "얼음 삼키기", type: "skill", cost: 15, target: "enemyAll", fx: [{ op: "drainFreeze", k: 0.08, per: 0.03, max: 6 }] },
  // 언 냄새의 정수
  shBite: { name: "눈밭의 이빨", type: "attack", cost: 10, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 0.7, hits: 2 }] },
  shPounce: { name: "덮치기", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.4, ifTarget: { key: "freeze", at: 2, dmgOut: 38 } }] },
  shHowl: { name: "울부짖기", type: "skill", cost: 10, target: "self", fx: [{ op: "status", key: "rage", n: 1 }, { op: "draw", n: 1 }] },
  // 빙하의 정수
  gbSaw: { name: "톱질", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.4 }, { op: "status", key: "freeze", n: 1 }] },
  gbShatter: { name: "산산조각", type: "attack", cost: 25, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.7, perStatus: { key: "freeze", k: 0.8 } }, { op: "cure", key: "freeze", text: "빙결 모두 제거" }] },
  gbHook: { name: "얼음 갈고리", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.5 }, { op: "status", key: "freeze", n: 2 }, { op: "pull", n: 1 }] },
  // 고드름의 정수
  itThrow: { name: "고드름 투척", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.1 }] },
  itSplit: { name: "고드름 파편", type: "attack", cost: 30, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.5 }, { op: "dmg", kind: "phys", stat: "atk", k: 1.2, to: "sides" }] },
  itPick: { name: "얼음 송곳", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.0 }, { op: "status", key: "rot", n: 2 }] },
  // 마지막 숨의 정수
  fbBreath: { name: "찬 입김", type: "attack", cost: 25, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.9 }, { op: "status", key: "freeze", n: 1 }] },
  fbRime: { name: "서릿발", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.9 }, { op: "status", key: "freeze", n: 2 }] },
  fbSnap: { name: "한파", type: "skill", cost: 15, target: "enemyAll", fx: [{ op: "status", key: "freeze", n: 1, plusHas: "freeze" }] },
  // 세공의 정수
  icCoat: { name: "껍질 입히기", type: "defense", cost: 20, target: "ally", fx: [{ op: "status", key: "iceShell", n: 2 }, { op: "shield", stat: "mag", k: 1.1 }] },
  icKnife: { name: "조각칼", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.8 }, { op: "status", key: "freeze", n: 1 }] },
  icTrim: { name: "다듬기", type: "skill", cost: 20, target: "ally", fx: [{ op: "heal", stat: "mag", k: 1.9 }, { op: "cure", key: "longest" }] },
  icHone: { name: "날 벼리기", type: "skill", cost: 15, target: "allyAll", fx: [{ op: "status", key: "honed", n: 1, text: "이번 턴 벼린 얼음" }, { op: "draw", n: 1 }] },
  // 훔친 온기의 정수
  btTouch: { name: "언 손길", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 2.3 }, { op: "status", key: "weak", n: 1 }] },
  btSteal: { name: "입김 뺏기", type: "skill", cost: 0, target: "none", fx: [{ op: "ap", n: 15 }, { op: "status", key: "frost", n: 2, to: "self", text: "서리 2" }] },
  btChoke: { name: "숨 막기", type: "attack", cost: 25, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.3, ifIcedK: 0.4 }] },
});
