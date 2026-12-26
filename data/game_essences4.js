// 4막 몬스터·엘리트·보스 정수와 카드 (4막 구현 4번, content/essences-list-11.md). 형식은 data/game_essences.js, data/game_cards.js와 같고 특성 규칙은 js/engine/trait4.js
// 특성: possess n 전투 시작에 이 대원에게 깃듦 n   hollow 처음부터 악마의 모습 (회복 없음)   ritual n 전투 시작에 원정대 모두에게 깃듦 n, 살아 있는 동안 변한 아군이 더 맞지 않는다
//   shed k 남은 방어막만큼 다음 첫 공격 카드 피해 (최대 ATK×k)   scent % 체력 절반 이하인 적을 때린 아군의 회복   offerCut n 턴마다 첫 희생 뒤 다른 대원의 다음 카드 비용 -n
//   smoke n 아군 턴 끝에 맞지 않은 적에게 속삭임   throne { cost, k, max } 비용이 큰 카드를 쓰면 방어막   mute n 턴마다 첫 공격 카드가 맞힌 적 1명에게 속삭임
//   mask { in, out } 아군 턴마다 사람(받는 피해 in%)과 악마(주는 피해 out%)를 오간다   hearsay { per, max } 적 모두의 디버프마다 피해 +per%   thread n 같은 정수의 카드 찾아 오기, 비용 -n
//   regal { out, in, cut } 옮겨 다니는 왕관   manyHands % 장착한 정수마다 주는 피해·얻는 방어막
// 카드 효과: hurry { n, rage } 깃듦을 n 앞당긴다 (rage = 이미 변했으면 격앙)   flipMask 얼굴 바꾸기   hushAp { per, max } 적의 속삭임을 모두 지우고 1마다 행동력   crownTo 왕관 옮기기
//   dmg의 ifSacK k = 이번 턴에 이 대원이 희생했으면 계수 +k, essHits = 장착한 정수의 수만큼 때린다 (randomHits와 함께)
// 대원의 깃듦과 적에게 거는 속삭임 (수치)
const HOST_ALLY = { heal: 0.15, out: 30, in: 10, rage: 1, spellAt: 4, spellHit: 0.1, spellBoss: 0.05, stun: 1, weak: 1 };
Object.assign(GAME_ESSENCES, {
  kneeler: { name: "무릎의 정수", grade: "rare",
    trait: { name: "가장 먼저 변하는 몸", desc: "전투를 시작할 때 이 대원에게 깃듦 2가 생긴다. 세 번째 아군 턴부터 악마의 모습으로 싸운다", possess: 2 },
    cards: [{ id: "klTear", n: 2 }, { id: "klSleeve", n: 1 }] },
  crestKnight: { name: "문장의 정수", grade: "rare",
    trait: { name: "벗어 던진 방패", desc: "아군 턴이 시작될 때 남아 있던 방어막만큼, 이번 턴 이 대원이 처음 쓰는 공격 카드의 피해가 늘어난다 (최대 공격력의 3배, 대상마다 1번, 연타는 첫 타격만)", shed: 3 },
    cards: [{ id: "crFront", n: 2 }, { id: "crTwice", n: 1 }, { id: "crRend", n: 1 }] },
  bloodBarber: { name: "받아 둔 피의 정수", grade: "rare",
    trait: { name: "피 냄새", desc: "체력이 절반 이하인 적을 공격 카드로 때린 아군은 그 피해의 12%만큼 회복한다. 누구의 카드든 된다", scent: 12 },
    cards: [{ id: "baKnife", n: 2 }, { id: "baTongs", n: 1 }, { id: "baWrap", n: 1 }] },
  barefootPilgrim: { name: "맨발의 정수", grade: "rare",
    trait: { name: "바친 살", desc: "턴마다 이 대원이 처음 희생하면, 이번 턴 다른 대원이 다음에 쓰는 카드의 비용이 10 줄어든다", offerCut: 10 },
    cards: [{ id: "piOffer", n: 2 }, { id: "piWound", n: 1 }, { id: "piStep", n: 1 }] },
  censerBearer: { name: "향 연기의 정수", grade: "epic",
    trait: { name: "향 연기", desc: "아군 턴이 끝날 때, 이번 턴에 아군에게 공격받지 않은 모든 적에게 속삭임 1을 건다", smoke: 1 },
    cards: [{ id: "ceSwing", n: 2 }, { id: "ceEmber", n: 1 }, { id: "ceSmoke", n: 1 }] },
  throneBearer: { name: "왕좌의 정수", grade: "rare",
    trait: { name: "무거운 왕좌", desc: "누구든 행동력 30 이상을 내고 카드를 쓰면 이 대원이 방어력의 1.2배만큼 방어막을 얻는다 (한 턴에 2번까지)", throne: { cost: 30, k: 1.2, max: 2 } },
    cards: [{ id: "thSlam", n: 1 }, { id: "thLend", n: 2 }, { id: "thClear", n: 1 }] },
  mutePreacher: { name: "잃은 혀의 정수", grade: "epic",
    trait: { name: "소리 없는 말", desc: "턴마다 이 대원이 처음 쓰는 공격 카드에 맞은 적 1명에게 속삭임 1을 건다", mute: 1 },
    cards: [{ id: "prPoint", n: 2 }, { id: "prTongue", n: 1 }, { id: "prArms", n: 1 }] },
  hollowBody: { name: "빈집의 정수", grade: "epic",
    trait: { name: "빈집", desc: "전투를 시작할 때부터 악마의 모습으로 싸운다. 변할 때의 회복은 없다", hollow: 1 },
    cards: [{ id: "hoHand", n: 2 }, { id: "hoThrow", n: 1 }, { id: "hoVoice", n: 1 }] },
  // ---- 엘리트 ----
  twoFaced: { name: "반쪽의 정수", grade: "epic",
    trait: { name: "반씩 웃는 얼굴", desc: "아군 턴마다 얼굴이 바뀐다. 사람 얼굴로 시작한다. 사람 얼굴일 때는 다음 아군 턴까지 받는 피해가 25% 줄고, 악마 얼굴일 때는 그 턴에 주는 피해가 40% 늘어난다", mask: { in: -25, out: 40 } },
    cards: [{ id: "faVow", n: 2 }, { id: "faSmile", n: 1 }, { id: "faTurn", n: 1 }] },
  secretKeeper: { name: "비밀의 정수", grade: "epic",
    trait: { name: "모인 비밀", desc: "모든 적에게 걸린 디버프 하나마다 이 대원이 주는 피해가 6% 늘어난다 (최대 48%). 속삭임은 1스택마다 하나로 센다", hearsay: { per: 6, max: 48 } },
    cards: [{ id: "seWhisper", n: 2 }, { id: "seListen", n: 1 }, { id: "seRecite", n: 1 }] },
  fleshTailor: { name: "바늘의 정수", grade: "epic",
    trait: { name: "이어 꿰매기", desc: "턴마다 이 대원이 처음 쓰는 정수 카드와 같은 정수의 카드 1장을 뽑을 더미에서 손으로 가져온다. 가져온 카드는 이번 턴 비용이 10 줄어든다", thread: 10 },
    cards: [{ id: "taNeedle", n: 2 }, { id: "taSweep", n: 1 }, { id: "taMend", n: 1 }] },
  // ---- 보스 ----
  standIn: { name: "빈 왕관의 정수", grade: "legend",
    trait: { name: "옮겨 다니는 왕관", desc: "아군 턴이 시작될 때 왕관이 1열부터 차례로 옮겨 간다. 왕관을 쓴 대원은 주는 피해가 30% 늘고, 다음 아군 턴까지 받는 피해가 20% 줄고, 그 턴에 처음 쓰는 카드의 비용이 10 줄어든다", regal: { out: 30, in: -20, cut: 10 } },
    cards: [{ id: "siCrown", n: 2 }, { id: "siOrder", n: 1 }, { id: "siScepter", n: 1 }, { id: "siCup", n: 1 }] },
  crownPriest: { name: "대관식의 정수", grade: "legend",
    trait: { name: "모두의 대관식", desc: "전투를 시작할 때 원정대 모두에게 깃듦 3이 생긴다. 이 대원이 살아 있는 동안 악마의 모습이 된 아군은 받는 피해가 늘어나지 않는다", ritual: 3 },
    cards: [{ id: "cpBrow", n: 2 }, { id: "cpOil", n: 1 }, { id: "cpSong", n: 1 }, { id: "cpLay", n: 1 }] },
  mergedCrowd: { name: "많은 손의 정수", grade: "epic",
    trait: { name: "많은 손", desc: "이 대원이 장착한 정수 하나마다 주는 피해와 얻는 방어막이 4%씩 늘어난다. 이 정수도 센다", manyHands: 4 },
    cards: [{ id: "mcPour", n: 2 }, { id: "mcHug", n: 1 }, { id: "mcPray", n: 1 }] },
});
ESSENCE_GROUPS.act4 = ["kneeler", "crestKnight", "bloodBarber", "barefootPilgrim", "censerBearer", "throneBearer", "mutePreacher", "hollowBody"];
ESSENCE_GROUPS.act4Elite = ["twoFaced", "secretKeeper", "fleshTailor"];
ESSENCE_GROUPS.act4Boss = ["standIn", "crownPriest", "mergedCrowd"];
Object.assign(GAME_CARDS, {
  // 무릎의 정수
  klTear: { name: "뜯어먹기", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.05, hits: 2 }] },
  klSleeve: { name: "소매 붙들기", type: "skill", cost: 10, target: "enemyAny", fx: [{ op: "status", key: "weak", n: 1 }, { op: "draw", n: 1 }] },
  // 문장의 정수
  crFront: { name: "문장 앞세우기", type: "defense", cost: 20, target: "ally", fx: [{ op: "shield", stat: "def", k: 2.3 }, { op: "status", key: "taunt", to: "self", n: 1 }] },
  crTwice: { name: "두 번 베기", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.5, hits: 2 }] },
  crRend: { name: "문장 찢기", type: "attack", cost: 25, target: "enemyAll", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.5 }] },
  // 받아 둔 피의 정수
  baKnife: { name: "피 빼는 칼", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.5, drain: 0.2 }] },
  baTongs: { name: "녹슨 집게", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.8 }, { op: "status", key: "rot", n: 1 }] },
  baWrap: { name: "붕대 감기", type: "skill", cost: 15, target: "ally", fx: [{ op: "heal", stat: "maxHp", k: 0.12 }, { op: "cure", key: "longest" }] },
  // 맨발의 정수
  piOffer: { name: "살 베어 바치기", type: "skill", cost: 0, target: "allyOther", fx: [{ op: "sacrifice", k: 0.06 }, { op: "hurry", n: 1 }, { op: "status", key: "rage", n: 1 }, { op: "draw", n: 1 }] },
  piWound: { name: "벌어진 상처", type: "attack", cost: 25, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.5, ifSacK: 0.3 }] },
  piStep: { name: "피 묻은 발자국", type: "attack", cost: 10, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.4 }] },
  // 향 연기의 정수
  ceSwing: { name: "향로 휘두르기", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 2.4 }, { op: "status", key: "burn", n: 1 }] },
  ceEmber: { name: "불씨 쏟기", type: "attack", cost: 25, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.0 }, { op: "status", key: "burn", n: 1 }] },
  ceSmoke: { name: "연기 피우기", type: "skill", cost: 15, target: "enemyAll", fx: [{ op: "status", key: "whisper", n: 1 }, { op: "draw", n: 1 }] },
  // 왕좌의 정수
  thSlam: { name: "왕좌 내려찍기", type: "attack", cost: 50, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 8.0 }] },
  thLend: { name: "어깨 내주기", type: "defense", cost: 15, target: "ally", fx: [{ op: "shield", stat: "def", k: 2.8 }] },
  thClear: { name: "길 트기", type: "attack", cost: 20, target: "enemy12All", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.5 }] },
  // 잃은 혀의 정수
  prPoint: { name: "손가락질", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.9 }, { op: "status", key: "whisper", n: 1 }] },
  prTongue: { name: "긴 혀", type: "attack", cost: 25, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 3.0 }, { op: "status", key: "whisper", n: 2 }] },
  prArms: { name: "두 팔 벌리기", type: "skill", cost: 15, target: "allyAll", fx: [{ op: "status", key: "rage", n: 1 }, { op: "draw", n: 1 }] },
  // 빈집의 정수
  hoHand: { name: "휘청이는 손", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.15, hits: 2 }] },
  hoThrow: { name: "몸 내던지기", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "sacrifice", k: 0.06 }, { op: "dmg", kind: "phys", stat: "atk", k: 3.8 }] },
  hoVoice: { name: "빌린 목소리", type: "skill", cost: 15, target: "enemyAny", fx: [{ op: "status", key: "whisper", n: 2 }, { op: "status", key: "rage", n: 1, to: "self" }, { op: "draw", n: 1 }] },
  // 반쪽의 정수
  faVow: { name: "맹세 되뇌기", type: "defense", cost: 15, target: "ally", fx: [{ op: "shield", stat: "def", k: 3.0 }] },
  faSmile: { name: "웃는 얼굴", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.6 }, { op: "status", key: "weak", n: 1 }] },
  faTurn: { name: "얼굴 뒤집기", type: "skill", cost: 10, target: "self", fx: [{ op: "flipMask" }, { op: "draw", n: 1 }] },
  // 비밀의 정수
  seWhisper: { name: "귓속말", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.9 }, { op: "status", key: "whisper", n: 1 }] },
  seListen: { name: "귀 기울이기", type: "attack", cost: 25, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.1 }, { op: "status", key: "whisper", n: 1 }] },
  seRecite: { name: "비밀 낭독", type: "attack", cost: 40, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 2.5 }, { op: "hushAp", per: 5, max: 20 }] },
  // 바늘의 정수
  taNeedle: { name: "굵은 바늘", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.9 }, { op: "status", key: "rot", n: 1 }] },
  taSweep: { name: "실로 훑기", type: "attack", cost: 25, target: "enemyAll", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.6 }] },
  taMend: { name: "꿰매 주기", type: "skill", cost: 20, target: "ally", fx: [{ op: "heal", stat: "maxHp", k: 0.18 }, { op: "fromDiscard", n: 1 }] },
  // 빈 왕관의 정수
  siCrown: { name: "왕관 씌우기", type: "skill", cost: 10, target: "ally", fx: [{ op: "crownTo" }, { op: "draw", n: 1 }] },
  siOrder: { name: "어명", type: "skill", cost: 20, target: "ally", fx: [{ op: "status", key: "rage", n: 2 }, { op: "shield", stat: "def", k: 2.0 }] },
  siScepter: { name: "왕홀 내려치기", type: "attack", cost: 30, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.6, hits: 2 }] },
  siCup: { name: "은잔 던지기", type: "attack", cost: 25, target: "enemyAll", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.7 }] },
  // 대관식의 정수
  cpBrow: { name: "이마 짚기", type: "skill", cost: 15, target: "ally", fx: [{ op: "hurry", n: 2, rage: true }, { op: "draw", n: 1 }] },
  cpOil: { name: "뜨거운 기름", type: "attack", cost: 25, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 3.2 }, { op: "status", key: "burn", n: 2 }] },
  cpSong: { name: "대관식의 노래", type: "attack", cost: 35, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 2.3 }] },
  cpLay: { name: "관 내려놓기", type: "defense", cost: 15, target: "ally", fx: [{ op: "shield", stat: "mag", k: 3.2 }] },
  // 많은 손의 정수
  mcPour: { name: "쏟아지는 손", type: "attack", cost: 20, target: "enemyRandom", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 0.52, essHits: true, randomHits: 1 }] },
  mcHug: { name: "끌어안기", type: "attack", cost: 25, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 3.4 }, { op: "status", key: "weak", n: 1 }] },
  mcPray: { name: "함께 외는 기도", type: "skill", cost: 20, target: "allyAll", fx: [{ op: "shield", stat: "def", k: 0.8 }, { op: "draw", n: 1 }] },
});
