// 새 엔진의 카드 데이터 (content/cards.md, essences-list-*.md). 카드를 추가하려면 GAME_CARDS에 넣는다.
// type: attack(공격) / defense(방어) / skill(스킬)
// target (대상): enemyAny = 적 아무나 1명 (1명 공격은 모두 이것), enemy12All = 적 1·2열 둘 다, enemyAll = 적 전원,
//                ally = 아군 1명, allyAll = 아군 전원, self = 자신, none = 대상 없음
// fx (효과, 순서대로): { op: 'dmg', kind: 'phys'|'mag', stat: 'atk'|'mag', k: 계수 }
//                      { op: 'shield', stat: 'def'|'mag', k: 계수 }
//   (11번 이후 효과가 늘어난다)
const GAME_CARDS = {
  basicAttack: { name: "공격", type: "attack", cost: 10, target: "enemyAny",
    fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.0 }] },
  basicDefense: { name: "방어", type: "defense", cost: 10, target: "ally",
    fx: [{ op: "shield", stat: "def", k: 1.0 }] },
};

// ---- 1막 몬스터 정수 카드 (구현 20번, content/essences-list-1.md). 정수는 data/game_essences.js ----
// 새 효과 옵션: dmg의 plusShield 0.5 = 쓰는 대원 방어막의 50%를 더한다 / plusStatus 'poison' = 대상의 중독 X를 더한다 (둘 다 % 증감 뒤에 그대로 더한다)
// 새 대상: allyThenEnemy = 아군 1명을 고른 뒤 적 1명(모든 칸)을 고른다 (n: 2)
Object.assign(GAME_CARDS, {
  // 무덤지기의 정수
  shieldUp: { name: "방패 세우기", type: "defense", cost: 15, target: "ally", fx: [{ op: "shield", stat: "def", k: 2.6 }] },
  keeperCry: { name: "묘지기의 외침", type: "skill", cost: 20, target: "ally", fx: [{ op: "status", key: "taunt", to: "self", n: 2 }, { op: "shield", stat: "def", k: 1.1 }] },
  shieldBash: { name: "방패 밀치기", type: "attack", cost: 20, freeAfter: "defense", target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 0.6, plusShield: 0.5 }, { op: "push", n: 1 }] },
  // 부패한 살의 정수
  rotBreath: { name: "썩은 숨", type: "skill", cost: 15, target: "enemyAny", fx: [{ op: "status", key: "poison", stat: "mag", k: 0.8 }] },
  burst: { name: "터뜨리기", type: "attack", cost: 30, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.1, plusStatus: "poison" }] },
  swell: { name: "부풀기", type: "skill", cost: 20, target: "self", fx: [{ op: "status", key: "regen", n: 3 }] },
  // 굶주림의 정수
  claw: { name: "할퀴기", type: "attack", cost: 10, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 0.8, hits: 2 }] },
  hunger: { name: "허기", type: "skill", cost: 0, target: "none", fx: [{ op: "draw", n: 1 }, { op: "killDraw", n: 1 }] },
  bite: { name: "물어뜯기", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.5, drain: 0.5 }] },
  // 분쇄의 정수
  breathe: { name: "숨 고르기", type: "skill", cost: 0, target: "none", fx: [{ op: "reserve", n: 15 }, { op: "lock" }] },
  boneBreak: { name: "뼈 깨기", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.7 }, { op: "status", key: "rot", n: 2 }] },
  crush: { name: "분쇄", type: "attack", cost: 45, target: "enemyAny", fx: [{ op: "breakShield" }, { op: "dmg", kind: "phys", stat: "atk", k: 5.0 }] },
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

// ---- 2막 몬스터 정수 카드 (구현 54번, content/essences-list-5.md). 몬스터 정수라 계수는 표의 최종값 ----
// 새 효과 옵션: dmg의 randomHits n = 타격 n번, 타격마다 무작위 적 / perLostPct { per, k, max } = 쓰는 대원이 잃은 체력 per마다 계수 +k (최대 +max)
//              shield의 ifDebuffK k = 대상에게 디버프가 있으면 계수 +k
Object.assign(GAME_CARDS, {
  // 호위 기사의 정수
  kgRampart: { name: "성벽 세우기", type: "defense", cost: 20, target: "ally", fx: [{ op: "shield", stat: "def", k: 1.9 }, { op: "shield", stat: "def", k: 1.5, to: "behindTarget" }, { op: "drawIf", max: 3, n: 1 }] },
  kgCleave: { name: "내리베기", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.1 }] },
  kgMarch: { name: "진군", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.3 }, { op: "status", key: "rage", n: 1, to: "self" }, { op: "shield", stat: "def", k: 0.9, to: "self" }] },
  // 뼈 무더기의 정수
  bpArmor: { name: "뼈 갑옷", type: "defense", cost: 15, target: "ally", fx: [{ op: "shield", stat: "def", k: 2.4 }] },
  bpShards: { name: "뼈 파편", type: "attack", cost: 20, target: "enemyAll", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.1 }] },
  bpRestack: { name: "다시 쌓기", type: "skill", cost: 20, target: "self", fx: [{ op: "heal", stat: "maxHp", k: 0.1 }, { op: "status", key: "restacked", n: 1 }] },
  // 창병의 정수
  spThrust: { name: "찌르기", type: "attack", cost: 10, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.4 }] },
  spJavelin: { name: "창 던지기", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.0 }] },
  spTrip: { name: "걸어 넘기기", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.1 }, { op: "push", n: 1 }] },
  // 광신의 정수
  zlFrenzy: { name: "채찍 광란", type: "attack", cost: 20, target: "none", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.1, randomHits: 3 }] },
  zlLash: { name: "자기 채찍", type: "skill", cost: 0, target: "self", fx: [{ op: "sacrifice", k: 0.08 }, { op: "draw", n: 1 }] },
  zlMartyr: { name: "순교의 일격", type: "attack", cost: 30, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 3.1, perLostPct: { per: 0.1, k: 0.2, max: 1.1 } }] },
  // 진혼곡의 정수
  rqRequiem: { name: "진혼가", type: "attack", cost: 25, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.2 }] },
  rqLyric: { name: "잊힌 가사", type: "skill", cost: 20, target: "enemyAll", fx: [{ op: "status", key: "weak", n: 1 }] },
  rqHigh: { name: "높은 음", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 2.0 }] },
  // 석궁의 정수
  xbBolt: { name: "볼트", type: "attack", cost: 10, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.4 }] },
  xbApBolt: { name: "철갑 볼트", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "breakShield" }, { op: "dmg", kind: "phys", stat: "atk", k: 1.5 }] },
  xbMark: { name: "표식", type: "skill", cost: 10, target: "enemyAny", fx: [{ op: "status", key: "brand", n: 1 }, { op: "reserve", n: 5 }] },
  // 방부의 정수
  emEmbalm: { name: "방부 처리", type: "skill", cost: 15, target: "ally", fx: [{ op: "cure", key: "longest" }, { op: "heal", stat: "mag", k: 2.0 }] },
  emShroud: { name: "수의 감기", type: "defense", cost: 15, target: "ally", fx: [{ op: "shield", stat: "def", k: 2.2, ifDebuffK: 1.5 }] },
  emOil: { name: "성유 바르기", type: "skill", cost: 20, target: "allyAll", fx: [{ op: "status", key: "anoint", n: 2 }] },
  // 심문의 정수
  iqAccuse: { name: "고발", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.3 }, { op: "status", key: "brand", n: 1 }] },
  iqConfess: { name: "자백 강요", type: "skill", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.9 }, { op: "status", key: "weak", n: 2 }] },
  iqStake: { name: "화형대", type: "attack", cost: 30, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 3.9, perDebuffK: 0.6 }] },
});

// ---- 2막 엘리트 정수 카드 (구현 56번, content/essences-list-6.md) ----
// 새 효과 옵션: dmg의 perAllyK k = 살아 있는 다른 아군 1명당 계수 +k / ifMovedK k = 이번 턴 쓰는 대원이 자리를 옮겼으면 +k
//              wheel {} 맨 뒤 칸으로 (이미 맨 뒤면 맨 앞으로)   relicHold {} 이번 전투 쓰러질 피해를 받으면 체력 1로 (1번)
Object.assign(GAME_CARDS, {
  // 결속의 정수
  cmChallenge: { name: "결투 신청", type: "skill", cost: 15, target: "enemyAny", fx: [{ op: "status", key: "challenge", n: 2 }] },
  cmCharge: { name: "기사단 돌격", type: "attack", cost: 30, target: "enemy12All", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.1 }, { op: "push", n: 1, tpos: [1] }] },
  cmOath: { name: "맹세", type: "defense", cost: 30, target: "allyAll", fx: [{ op: "shield", stat: "def", k: 1.4 }] },
  cmSword: { name: "지휘 검", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.3, perAllyK: 0.3 }] },
  // 질풍의 정수
  rdLance: { name: "창 돌격", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.1, ifMovedK: 0.9 }] },
  rdTrample: { name: "짓밟기", type: "attack", cost: 40, target: "enemyAll", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.6, byPos: [2.6, 2.0, 1.3, 0.7] }] },
  rdWheel: { name: "선회", type: "skill", cost: 0, target: "self", fx: [{ op: "wheel" }, { op: "status", key: "rage", n: 1 }, { op: "noDefense" }] },
  // 성물함의 정수
  abRelic: { name: "성물함 세우기", type: "skill", cost: 20, target: "self", once: true, fx: [{ op: "relicHold" }] },
  abExcom: { name: "파문", type: "attack", cost: 25, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 2.9 }, { op: "status", key: "weak", n: 1 }] },
  abConsecrate: { name: "봉헌", type: "skill", cost: 30, target: "allyAll", fx: [{ op: "heal", stat: "mag", k: 0.7 }, { op: "status", key: "anoint", n: 1 }] },
  abRelics: { name: "유골 꺼내기", type: "skill", cost: 10, target: "none", once: true, fx: [{ op: "draw", n: 2 }] },
});

// ---- 2막 보스 정수 카드 (구현 56번, content/essences-list-6.md) ----
// 새 효과 옵션: dmg의 perVerdictK k = 판결 1당 계수 +k   exilePick { n } 손패 n장을 골라 제외   fromExile {} 제외 더미 1장(일회용 제외)을 손패로, 이번 턴 비용 0
//              drawIfIn { n } 고른 대상에 이 대원이 있으면 뽑기   finale {} 이번 턴 다음 지휘봉이 세 칸 효과를 모두 낸다
//              to: 'foe12' = 적 1·2열 전원. 카드의 finaleTarget = 마지막 악장일 때의 대상 종류
Object.assign(GAME_CARDS, {
  // 일월의 정수
  smSunMoon: { name: "해와 달", type: "attack", cost: 20, target: "enemyN", n: 2, fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.5 }] },
  smNoon: { name: "정오", type: "attack", cost: 30, target: "enemy12All", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.8 }, { op: "status", key: "burn", n: 2 }] },
  smEclipse: { name: "월식", type: "skill", cost: 20, target: "enemyN", n: 2, fx: [{ op: "status", key: "brand", n: 1 }, { op: "shield", stat: "def", k: 1.1, to: "self" }] },
  smShield: { name: "빛의 방패", type: "defense", cost: 20, target: "allyN", n: 2, fx: [{ op: "shield", stat: "def", k: 1.5 }] },
  // 판결의 정수
  jdRecord: { name: "죄목 기록", type: "skill", cost: 0, target: "none", fx: [{ op: "exilePick", n: 1 }, { op: "draw", n: 2 }] },
  jdInterrogate: { name: "심문", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 2.1, perVerdictK: 0.2 }] },
  jdPyre: { name: "화형", type: "attack", cost: 60, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 2.6, perVerdictK: 0.4 }] },
  jdClose: { name: "장부 덮기", type: "skill", cost: 10, target: "none", once: true, fx: [{ op: "fromExile" }] },
  // 지휘의 정수
  cdBaton: { name: "지휘봉", type: "attack", cost: 20, target: "byPos", byPos: { 1: "enemy12All", 2: "enemyAll", 3: "enemyAny", 4: "enemyAny" }, finaleTarget: "enemyAny",
    fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 3.2, ownerPos: [1], to: "foe12" }, { op: "dmg", kind: "mag", stat: "mag", k: 1.3, ownerPos: [2], to: "foes" },
      { op: "dmg", kind: "mag", stat: "mag", k: 1.9, ownerPos: [3, 4] }, { op: "draw", n: 1, ownerPos: [3, 4] }] },
  cdTempo: { name: "박자 바꾸기", type: "skill", cost: 10, target: "allyN", n: 2, fx: [{ op: "swap" }, { op: "drawIfIn", n: 1 }] },
  cdChorus: { name: "합창", type: "skill", cost: 30, target: "allyAll", fx: [{ op: "status", key: "rage", n: 1 }, { op: "shield", stat: "def", k: 0.7 }] },
  cdFinale: { name: "마지막 악장", type: "skill", cost: 20, target: "self", once: true, fx: [{ op: "finale" }] },
});

// ---- 재판장의 장부(장비)가 만드는 임시 카드 '판결문' (구현 57번). 2 = 3강 ----
GAME_CARDS.ledgerWrit = { name: "판결문", type: "skill", cost: 0, target: "none", fx: [{ op: "exilePick", n: 1 }, { op: "draw", n: 1 }] };
GAME_CARDS.ledgerWrit2 = { name: "판결문", type: "skill", cost: 0, target: "none", fx: [{ op: "exilePick", n: 1 }, { op: "draw", n: 2 }] };

// ---- 이단 재판장의 죄목 (구현 55번, bosses-act2.md): 주인 = 지목된 대원. 쓰면 제외(속죄). 손패에 남으면 처벌 (js/engine/boss.js judge) ----
GAME_CARDS.sinCharge = { name: "죄목", type: "skill", cost: 10, target: "none", once: true, sin: true, fx: [{ op: "note", text: "쓰면 사라진다. 안 쓰고 턴을 끝내면 벌을 받는다" }] };

// ---- 1막 엘리트·보스 정수 카드 (구현 24번, content/essences-list-2.md) ----
// 새 효과 옵션: perToll 0.3 = 쓰는 대원의 타종 1당 계수 +0.3 / perStatus { key, k } = 대상의 그 상태 1스택당 계수 +k / ifStatus { key, dmgOut } = 쓰는 대원에게 그 상태가 있으면 피해 +%
//   noToll = 타종 특성이 세지 않는 카드 (장송)   효과의 text = 카드 글을 이 글로 바꾼다 (빈 글이면 숨김)
// 새 대상: enemySlot = 적 1명의 칸(고름, 도발과 상관없이) / graveEnemy = 이 대원의 묘혈 칸에 선 적
Object.assign(GAME_CARDS, {
  // 수문장의 정수
  shieldWall: { name: "방패벽", type: "defense", cost: 30, target: "allyAll", fx: [{ op: "shield", stat: "def", k: 1.6 }] },
  counterStance: { name: "반격 태세", type: "skill", cost: 20, target: "ally", fx: [{ op: "status", key: "taunt", to: "self", n: 2 }, { op: "status", key: "counter", to: "self", n: 2 }, { op: "shield", stat: "def", k: 1.1 }] },
  spearThrust: { name: "창 찌르기", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.8 }, { op: "push", n: 1 }] },
  // 처형인의 정수
  axeChop: { name: "도끼질", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.3 }] },
  chainPull: { name: "사슬 끌기", type: "attack", cost: 15, noPullCut: 5, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 0.9 }, { op: "pull", n: 2 }] },
  sentence: { name: "처형 선고", type: "skill", cost: 10, target: "enemyAny", fx: [{ op: "status", key: "brand", n: 2 }] },
  behead: { name: "참수", type: "attack", cost: 60, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 5.5 }, { op: "onKill", fx: [{ op: "ap", n: 30 }] }] },
  // 강령의 정수
  raiseBone: { name: "뼈 일으키기", type: "skill", cost: 20, target: "self", fx: [{ op: "status", key: "boneMinion", n: 1 }] },
  lifeDrain: { name: "생명 흡수", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.5, drain: 1.0 }] },
  boneBurst: { name: "뼈 폭발", type: "attack", cost: 0, target: "enemyAll", fx: [{ op: "breakBone" }, { op: "dmg", kind: "mag", stat: "mag", k: 1.1 }, { op: "status", key: "rot", n: 2 }] },
  bloodPrice: { name: "피의 대가", type: "skill", cost: 0, target: "self", fx: [{ op: "sacrifice", k: 0.08 }, { op: "ap", n: 20 }] },
  // 조종의 정수
  tollRing: { name: "울림", type: "attack", cost: 15, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.9 }, { op: "status", key: "resonance", n: 1 }] },
  pullRope: { name: "줄 당기기", type: "skill", cost: 10, target: "self", fx: [{ op: "toll", add: 2 }, { op: "draw", n: 1 }] },
  echo: { name: "메아리", type: "defense", cost: 20, target: "ally", fx: [{ op: "shield", stat: "def", k: 1.1, perToll: 0.3 }] },
  knellCard: { name: "장송", type: "attack", cost: 40, target: "enemyAll", noToll: true,
    fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.7, perToll: 0.6, perStatus: { key: "resonance", k: 0.4 } }, { op: "cure", key: "resonance", text: "" }, { op: "toll", set: 0, text: "" }] },
  // 묘혈의 정수
  digSwing: { name: "삽 휘두르기", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.0 }, { op: "push", n: 1 }] },
  moveGrave: { name: "묘혈 옮기기", type: "skill", cost: 0, target: "enemySlot", fx: [{ op: "moveGrave" }] },
  buryCard: { name: "매장", type: "attack", cost: 40, target: "graveEnemy", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.8 }, { op: "status", key: "stun", n: 1 }] },
  dirtCover: { name: "흙 덮기", type: "defense", cost: 20, target: "ally", fx: [{ op: "shield", stat: "def", k: 1.7 }, { op: "status", key: "regen", n: 2 }] },
  // 서약의 정수
  ashKiss: { name: "재의 입맞춤", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.9 }, { op: "status", key: "burn", n: 3 }] },
  bouquetToss: { name: "부케 던지기", type: "attack", cost: 30, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.1, ifStatus: { key: "veil", dmgOut: 50 } }] },
  veilMend: { name: "면사포 고르기", type: "defense", cost: 10, target: "ally", fx: [{ op: "veil", to: "self", n: 1, max: 3 }, { op: "shield", stat: "mag", k: 0.9 }] },
  wedding: { name: "혼례", type: "skill", cost: 0, target: "none", fx: [{ op: "extraVow" }] },
});

// ---- 공용 정수 일반 13 카드 (구현 25번, content/essences-list-3.md·-7.md·-8.md) ----
// 새 효과: drawIf { max, n } 손패가 max장 이하면 n장 뽑기 / handDebt { n } 다음 턴 손패 -n / swapOwner {} 이 대원과 대상의 자리 교환
//   stealBuff {} 대상의 버프 1종 지우기 / food { n } 식량 ±n (모자라면 카드를 못 쓴다) / cure의 keys [...] = 그중 가장 오래 남은 1종
//   draw의 apPerSkill n = 뽑은 스킬 카드 1장당 행동력 +n / to: 'randomFoe' = 무작위 상대 1명
// 새 대상: allyAdj = 옆 칸 아군 1명(고름)
Object.assign(GAME_CARDS, {
  // 떠돌이 병사
  slash: { name: "베기", type: "attack", cost: 10, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.2 }] },
  raiseShield: { name: "방패 올리기", type: "defense", cost: 10, target: "ally", fx: [{ op: "shield", stat: "def", k: 1.3 }] },
  // 사냥꾼
  aimShot: { name: "조준 사격", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.3 }] },
  fallBack: { name: "후퇴", type: "skill", cost: 0, target: "ally", fx: [{ op: "push", n: 1, to: "self" }, { op: "shield", stat: "def", k: 0.5 }] },
  // 약초꾼
  herbPack: { name: "약초 찜질", type: "skill", cost: 15, target: "ally", fx: [{ op: "heal", stat: "mag", k: 1.6 }] },
  antidote: { name: "해독제", type: "skill", cost: 10, target: "ally", fx: [{ op: "cure", key: "longest" }, { op: "draw", n: 1 }] },
  // 쇠사슬 간수
  chainHook: { name: "갈고리", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.1 }, { op: "pull", n: 1 }] },
  kick: { name: "걷어차기", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.3 }, { op: "push", n: 1 }] },
  // 전령
  dispatch: { name: "급보", type: "skill", cost: 0, target: "none", once: true, fx: [{ op: "draw", n: 2, apPerSkill: 5 }] },
  dash: { name: "질주", type: "skill", cost: 5, target: "allyAdj", fx: [{ op: "swapOwner" }, { op: "draw", n: 1 }] },
  throwDagger: { name: "단검 던지기", type: "attack", cost: 10, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.2 }],
    onDiscard: [{ op: "dmg", kind: "phys", stat: "atk", k: 0.9, to: "randomFoe" }] },
  // 순례자
  pilgrimage: { name: "순례길", type: "skill", cost: 0, target: "none", fx: [{ op: "draw", n: 2 }, { op: "handDebt", n: 1 }] },
  staffStrike: { name: "지팡이 짚기", type: "attack", cost: 10, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.3 }, { op: "drawIf", max: 0, n: 2 }] },
  recitePrayer: { name: "기도문 외기", type: "defense", cost: 15, target: "ally", fx: [{ op: "shield", stat: "def", k: 1.6 }, { op: "drawIf", max: 3, n: 1 }] },
  // 마도 견습생
  manaBolt: { name: "마력 화살", type: "attack", cost: 10, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.2 }] },
  manaWard: { name: "마력 방벽", type: "defense", cost: 10, target: "ally", fx: [{ op: "shield", stat: "mag", k: 1.3 }] },
  // 파수꾼
  sentinelShout: { name: "외침", type: "skill", cost: 10, target: "ally", fx: [{ op: "status", key: "taunt", to: "self", n: 2 }, { op: "shield", stat: "def", k: 1.0 }] },
  shieldPush: { name: "방패 내밀기", type: "defense", cost: 15, target: "ally", fx: [{ op: "shield", stat: "def", k: 1.8 }] },
  holdFast: { name: "버티기", type: "defense", cost: 20, target: "ally", fx: [{ op: "shield", stat: "def", k: 1.4 }, { op: "status", key: "counter", n: 2 }] },
  // 떠돌이 사제
  holyWater: { name: "축복의 물", type: "skill", cost: 15, target: "ally", fx: [{ op: "status", key: "regen", n: 3 }] },
  shortPrayer: { name: "짧은 기도", type: "skill", cost: 10, target: "ally", fx: [{ op: "heal", stat: "mag", k: 1.4 }] },
  endureTogether: { name: "함께 견디기", type: "skill", cost: 30, target: "allyAll", fx: [{ op: "status", key: "regen", n: 2 }] },
  // 도둑
  ambush: { name: "기습 단검", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.3 }] },
  pickpocket: { name: "소매치기", type: "skill", cost: 10, target: "enemyAny", fx: [{ op: "stealBuff" }, { op: "draw", n: 1 }] },
  smokeBomb: { name: "연막", type: "skill", cost: 10, target: "self", fx: [{ op: "status", key: "smoke", n: 1 }, { op: "draw", n: 1 }] },
  // 짐꾼
  dropLoad: { name: "짐 내려놓기", type: "skill", cost: 0, target: "none", fx: [{ op: "discard", n: 1 }, { op: "reserve", n: 15 }, { op: "draw", n: 1 }] },
  lendShoulder: { name: "어깨 빌려주기", type: "defense", cost: 15, target: "ally", fx: [{ op: "shield", stat: "def", k: 1.2 }, { op: "swapOwner" }] },
  shareMeal: { name: "나눠 먹기", type: "skill", cost: 20, target: "ally", fx: [{ op: "heal", stat: "mag", k: 1.0 }, { op: "cure", keys: ["exhaust", "despair", "fracture"] }] },
  // 횃불지기
  pourOil: { name: "기름 붓기", type: "skill", cost: 0, target: "none", once: true, fx: [{ op: "ap", n: 15 }], onDrawn: [{ op: "ap", n: 10 }] },
  torchSwing: { name: "횃불 휘두르기", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.1 }, { op: "status", key: "burn", n: 1 }] },
  shareEmber: { name: "불씨 나누기", type: "skill", cost: 0, target: "none", once: true, fx: [{ op: "draw", n: 1 }] },
  // 요리사
  preserveFood: { name: "보존식 만들기", type: "skill", cost: 10, target: "none", once: true, fx: [{ op: "food", n: 2 }] },
  heartyStew: { name: "푸짐한 스튜", type: "skill", cost: 0, target: "allyAll", once: true, fx: [{ op: "food", n: -2 }, { op: "heal", stat: "mag", k: 0.8 }, { op: "ap", n: 20 }] },
  kitchenKnife: { name: "식칼", type: "attack", cost: 10, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.3 }] },
});

// ---- 공용 정수 희귀 1차 7 카드 (구현 32번, content/essences-list-3.md·-7.md): 상태 이상 계열 ----
// 새 효과: multStatus { key, mul } 대상의 그 상태 값 ×mul (스택형은 최대까지) / costCut { id, n } 이번 턴 이 대원의 그 카드 비용 -n
//   dmg의 ifTarget { key, at, dmgOut } = 대상의 그 상태가 at 이상이면 +%
Object.assign(GAME_CARDS, {
  poisonBlade: { name: "독 묻은 칼", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 0.8 }, { op: "status", key: "poison", stat: "mag", k: 0.3 }] },
  poisonFog: { name: "독안개", type: "skill", cost: 30, target: "enemyAll", fx: [{ op: "status", key: "poison", stat: "mag", k: 0.3 }] },
  venom: { name: "맹독", type: "skill", cost: 20, once: true, target: "enemyAny", fx: [{ op: "multStatus", key: "poison", mul: 2, cap: 15 }] },
  flameFist: { name: "불꽃 주먹", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.2 }, { op: "status", key: "burn", n: 2 }] },
  fireRing: { name: "화염 고리", type: "attack", cost: 30, target: "enemy12All", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.2 }, { op: "status", key: "burn", n: 2 }] },
  innerFire: { name: "내면의 불", type: "skill", cost: 10, target: "self", fx: [{ op: "status", key: "rage", n: 2 }, { op: "status", key: "burn", n: 2 }] },
  lightning: { name: "번개", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.4 }] },
  chainLightning: { name: "연쇄 번개", type: "attack", cost: 40, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.2 }] },
  discharge: { name: "방전", type: "attack", cost: 20, target: "enemyAny", refund: { key: "shock", per: 10, max: 30 },
    fx: [{ op: "dmg", to: "foes", kind: "mag", stat: "mag", k: 1, perStatus: { key: "shock", k: 1.2 } }, { op: "cure", to: "foes", key: "shock", text: "" }] },
  frostArrow: { name: "서리 화살", type: "attack", cost: 10, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.2 }, { op: "status", key: "freeze", n: 1 }] },
  iceJail: { name: "얼음 감옥", type: "skill", cost: 20, target: "enemyAny", fx: [{ op: "status", key: "freeze", n: 3 }] },
  shatter: { name: "깨뜨리기", type: "attack", cost: 30, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.8, ifTarget: { key: "freeze", at: 4, dmgOut: 100 } }] },
  coldBolt: { name: "냉기 화살", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.8 }, { op: "status", key: "freeze", n: 1 }] },
  blizzard: { name: "눈보라", type: "attack", cost: 30, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.9 }, { op: "status", key: "freeze", n: 1 }] },
  iceShield: { name: "얼음 방패", type: "defense", cost: 15, target: "ally", fx: [{ op: "shield", stat: "mag", k: 1.8 }, { op: "drawIf", max: 3, n: 1 }] },
  rattle: { name: "흔들기", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.4 }, { op: "costCut", id: "crownStrike", n: 10 }] },
  crownStrike: { name: "정수리 치기", type: "attack", cost: 30, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.0 }, { op: "status", key: "stun", n: 1 }] },
  discipline: { name: "수행", type: "defense", cost: 20, target: "ally", fx: [{ op: "shield", stat: "def", k: 1.8 }, { op: "status", key: "ward", n: 1 }] },
  shockSpear: { name: "전류 창", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.3 }, { op: "status", key: "shock", n: 1 }] },
  thunderbolt: { name: "낙뢰", type: "attack", cost: 40, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 3.5 }, { op: "multStatus", key: "shock", mul: 2 }] },
  conductArmor: { name: "도체 갑옷", type: "defense", cost: 20, target: "ally", fx: [{ op: "shield", stat: "def", k: 1.6 }, { op: "status", key: "counter", n: 1 }] },
});

// ---- 공용 정수 희귀 2차 7 카드 (구현 33번, content/essences-list-3.md·-7.md·-8.md): 방어·버프·유틸 ----
// 새 효과: makeTempRandom { ids } 임시 카드 1장(무작위) / nextBuff { type, pct } 이번 턴 대상이 다음에 쓰는 그 종류 카드 +% / endTurn {} 아군 턴을 바로 끝낸다
//   gold { n } 골드 ±n (모자라면 못 쓴다) / discard의 apHalf max = 버린 카드 비용의 절반만큼 행동력 (최대 max)
//   dmg의 fromShield max = 쓰는 사람 방어막만큼 (최대 DEF×max) / dmg·shield의 plus { stat, k } = 다른 스탯 × k를 더한다
// 물약 3종(potion*)은 물약 조제가 만드는 임시 카드다 (연금술사가 만들면 비용 0)
Object.assign(GAME_CARDS, {
  stepIn: { name: "막아서기", type: "defense", cost: 15, target: "ally", fx: [{ op: "shield", stat: "def", k: 1.5 }, { op: "drawIf", max: 3, n: 1 }] },
  shieldCharge: { name: "방패 돌진", type: "attack", cost: 20, freeAfter: "defense", target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "def", k: 0, fromShield: 3.0 }] },
  steadfast: { name: "굳건함", type: "skill", cost: 20, target: "self", once: true, fx: [{ op: "status", key: "counter", n: 2 }, { op: "status", key: "ward", n: 2 }] },
  brewPotion: { name: "물약 조제", type: "skill", cost: 10, target: "none", fx: [{ op: "makeTempRandom", ids: ["potionVital", "potionAwaken", "potionCatalyst"] }] },
  potionVital: { name: "활력 물약", type: "skill", cost: 10, target: "ally", fx: [{ op: "heal", stat: "mag", k: 1.2 }] },
  potionVitalUp: { name: "활력 물약+", type: "skill", cost: 10, target: "ally", up: true, fx: [{ op: "heal", stat: "mag", k: 1.6 }] }, // 연금술사 강화 ②
  potionAwaken: { name: "각성 물약", type: "skill", cost: 10, target: "none", fx: [{ op: "ap", n: 15 }] },
  potionCatalyst: { name: "촉매 물약", type: "skill", cost: 10, target: "none", fx: [{ op: "draw", n: 2 }] },
  acidFlask: { name: "산성 플라스크", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.2 }, { op: "status", key: "rot", n: 2 }] },
  distill: { name: "증류", type: "skill", cost: 0, target: "none", fx: [{ op: "discard", n: 1, apHalf: 35 }] },
  endureBody: { name: "버티는 몸", type: "skill", cost: 20, target: "self", fx: [{ op: "status", key: "regen", n: 3 }, { op: "status", key: "taunt", n: 1 }] },
  bodyBlock: { name: "몸으로 막기", type: "defense", cost: 15, target: "ally", fx: [{ op: "shield", stat: "def", k: 1.0, plus: { stat: "maxHp", k: 0.05 } }] },
  bodySlam: { name: "육탄 돌진", type: "attack", cost: 30, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "maxHp", k: 0.25 }, { op: "push", n: 1 }] },
  honeBlade: { name: "날 갈기", type: "skill", cost: 0, target: "ally", fx: [{ op: "nextBuff", type: "attack", pct: 50 }] },
  mendArmor: { name: "갑옷 손질", type: "skill", cost: 5, target: "ally", fx: [{ op: "nextBuff", type: "defense", pct: 50 }] },
  makeshiftHammer: { name: "급조 망치", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.8 }] },
  marchDrum: { name: "진군 북", type: "skill", cost: 10, target: "allyAll", fx: [{ op: "status", key: "rage", n: 1 }] },
  beat: { name: "박자", type: "skill", cost: 5, target: "ally", fx: [{ op: "status", key: "counter", n: 1 }, { op: "shield", stat: "def", k: 0.6 }] },
  restBeat: { name: "쉼표", type: "skill", cost: 15, target: "allyAll", fx: [{ op: "status", key: "regen", n: 1 }] },
  warDrum: { name: "결전의 북", type: "skill", cost: 20, target: "ally", once: true, fx: [{ op: "status", key: "rage", n: 2 }, { op: "status", key: "ward", n: 2 }] },
  meditate: { name: "명상", type: "skill", cost: 0, target: "none", fx: [{ op: "reserve", n: 10 }, { op: "endTurn" }] },
  heavyBlow: { name: "묵직한 일격", type: "attack", cost: 40, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 3.2 }] },
  silentVow: { name: "침묵의 맹세", type: "defense", cost: 20, target: "ally", fx: [{ op: "shield", stat: "def", k: 2.0 }, { op: "status", key: "ward", n: 1 }] },
  scatterCoins: { name: "금화 뿌리기", type: "skill", cost: 0, target: "none", fx: [{ op: "gold", n: -12 }, { op: "ap", n: 20 }], onDrawn: [{ op: "ap", n: 5 }] },
  coinPurse: { name: "동전 주머니", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.4 }, { op: "gold", n: 3 }] },
  ledgerShield: { name: "장부 방패", type: "defense", cost: 15, target: "ally", fx: [{ op: "shield", stat: "def", k: 1.6 }] },
});

// ---- 공용 정수 에픽 9 카드 (구현 34번, content/essences-list-3.md·-7.md·-8.md) ----
// 새 효과: nextCut { n } 이번 턴 다음에 쓰는 카드(비용 0 제외) 비용 -n / pickFree {} 대상 대원의 손패 1장(고름) 이번 턴 비용 0 / retainPick { n } 손패 n장(고름) 보존
//   copyCard {} 손패 1장(고름)과 같은 임시 카드 / copyDebuffs {} 첫 적의 디버프를 둘째 적에게 / duel {} 일대일 +1 / duelDraw { n } 그 적과 일대일 중이면 뽑기
//   noDefense {} 이번 턴 이 대원은 방어 카드를 못 쓴다 / starNow {} 별의 주기를 지금 (행동력, 다음 주기는 이번 턴부터 다시 센다)
//   dmg의 perRetain k = 보존 중인 손패 1장당 계수 +k, perDebuffK k = 대상 디버프 1종당 스탯×k / onKill의 duelMax = 일대일이 가득 찬 적을 쓰러뜨렸을 때만
//   stat 'lostHp' = 잃은 체력 / nextBuff의 type 'mag' = 다음 마법 공격 카드
Object.assign(GAME_CARDS, {
  bloodStrike: { name: "피의 일격", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "sacrifice", k: 0.05 }, { op: "dmg", kind: "phys", stat: "atk", k: 2.2 }] },
  bloodOath: { name: "피의 서약", type: "skill", cost: 0, target: "self", fx: [{ op: "sacrifice", k: 0.1 }, { op: "ap", n: 30 }] },
  thirst: { name: "갈증", type: "attack", cost: 30, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.0, drain: 1.0 }] },
  crimsonArmor: { name: "붉은 갑주", type: "defense", cost: 20, freeAfter: "sacrifice", target: "allyAll", fx: [{ op: "shield", stat: "lostHp", k: 0.3, plus: { stat: "def", k: 1 } }] },
  warCouncil: { name: "작전 회의", type: "skill", cost: 0, target: "none", fx: [{ op: "draw", n: 2 }] },
  seizeChance: { name: "기회 포착", type: "skill", cost: 0, target: "none", fx: [{ op: "nextCut", n: 10 }] },
  command: { name: "명령", type: "skill", cost: 15, target: "ally", fx: [{ op: "pickFree" }] },
  formation: { name: "진형 정비", type: "skill", cost: 10, target: "allyN", n: 2, fx: [{ op: "swap" }, { op: "shield", stat: "def", k: 0.8 }] },
  silverArrow: { name: "은 화살", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.8 }] },
  blessedWater: { name: "성수", type: "skill", cost: 20, target: "enemyAny", fx: [{ op: "status", key: "brand", n: 2 }, { op: "stealBuff" }] },
  purifyingLight: { name: "정화의 빛", type: "skill", cost: 20, target: "allyAll", fx: [{ op: "cleanse" }] },
  judgment: { name: "심판", type: "attack", cost: 40, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 3.5 }] },
  bookmark: { name: "책갈피", type: "skill", cost: 0, target: "none", fx: [{ op: "retainPick", n: 1 }, { op: "draw", n: 2 }] },
  indexCard: { name: "색인", type: "skill", cost: 0, target: "none", fx: [{ op: "search" }] },
  heavyTome: { name: "무거운 책", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.7, perRetain: 1.0 }] },
  transcribe: { name: "필사", type: "skill", cost: 5, target: "none", fx: [{ op: "copyCard" }] },
  healingHand: { name: "치유의 손", type: "skill", cost: 15, target: "ally", fx: [{ op: "heal", stat: "mag", k: 2.0 }] },
  sanctuary: { name: "성역", type: "skill", cost: 40, target: "allyAll", fx: [{ op: "heal", stat: "mag", k: 1.3 }, { op: "status", key: "ward", n: 1 }] },
  purifyPrayer: { name: "정화의 기도", type: "skill", cost: 20, target: "ally", once: true, fx: [{ op: "cleanse" }, { op: "shield", stat: "mag", k: 1.5 }] },
  sufferFor: { name: "대신 아파하기", type: "skill", cost: 0, target: "allyOther", fx: [{ op: "sacrifice", k: 0.1 }, { op: "heal", stat: "maxHp", k: 0.2 }] },
  weaveCurse: { name: "저주 엮기", type: "skill", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.0 }, { op: "status", key: "weak", n: 1 }, { op: "status", key: "rot", n: 1 }, { op: "status", key: "brand", n: 1 }] },
  linkPain: { name: "고통 잇기", type: "skill", cost: 20, target: "enemyN", n: 2, fx: [{ op: "copyDebuffs" }] },
  witherSong: { name: "쇠약의 노래", type: "skill", cost: 20, target: "enemyAll", fx: [{ op: "status", key: "weak", n: 1 }, { op: "status", key: "rot", n: 1 }] },
  curseBurst: { name: "저주 터뜨리기", type: "attack", cost: 30, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.5, perDebuffK: 1.2 }, { op: "cleanse" }] },
  takeAim: { name: "겨누기", type: "skill", cost: 10, target: "enemyAny", fx: [{ op: "status", key: "brand", n: 1 }, { op: "duel" }] },
  thrustRetreat: { name: "찌르고 빠지기", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "duelDraw", n: 1 }, { op: "dmg", kind: "phys", stat: "atk", k: 1.9 }] },
  parry: { name: "받아치기", type: "skill", cost: 15, target: "ally", fx: [{ op: "status", key: "counter", n: 2 }, { op: "shield", stat: "def", k: 0.8 }] },
  showdown: { name: "결판", type: "attack", cost: 50, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 4.5 }, { op: "onKill", duelMax: true, fx: [{ op: "ap", n: 30 }] }] },
  manaShot: { name: "마력탄", type: "attack", cost: 10, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.3 }] },
  condense: { name: "응축", type: "skill", cost: 0, target: "self", fx: [{ op: "nextBuff", type: "mag", pct: 50 }, { op: "noDefense" }] },
  ashStorm: { name: "재 폭풍", type: "attack", cost: 50, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 2.4 }] },
  manaVeil: { name: "마력 장막", type: "defense", cost: 20, target: "ally", fx: [{ op: "shield", stat: "mag", k: 2.2 }] },
  readStars: { name: "별자리 읽기", type: "skill", cost: 0, target: "none", once: true, fx: [{ op: "starNow" }], onDrawn: [{ op: "ap", n: 10 }] },
  meteor: { name: "유성", type: "attack", cost: 30, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.2 }] },
  starShield: { name: "별빛 방패", type: "defense", cost: 15, target: "ally", fx: [{ op: "shield", stat: "mag", k: 1.5 }, { op: "draw", n: 1 }] },
});

// ---- 공용 정수 레전더리 4 카드 (구현 35번, content/essences-list-3.md·-7.md) ----
// 새 효과: apFill {} 행동력을 최대로 / foresee { n } 덱 위 n장 중 1장(고름)을 손패로, 나머지는 덱 맨 아래로 / reroll {} 대상 적의 공개된 행동을 다시 뽑는다
//   fromDiscard { n, thisTurn } 버림 더미에서 n장(고름)을 손패로 (thisTurn = 이번 턴에 쓴 카드만) / takeDebuffs {} 대상의 디버프를 모두 쓰는 대원에게
//   dmg의 perPlayed k = 이번 턴 이미 쓴 카드 1장당 계수 +k
Object.assign(GAME_CARDS, {
  advanceOrder: { name: "진격 명령", type: "skill", cost: 30, target: "allyAll", fx: [{ op: "status", key: "rage", n: 2 }] },
  warBanner: { name: "군기", type: "defense", cost: 30, target: "allyAll", fx: [{ op: "shield", stat: "def", k: 1.5 }] },
  knightSword: { name: "기사단의 검", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.0 }] },
  lastOrder: { name: "마지막 명령", type: "skill", cost: 0, target: "none", once: true, fx: [{ op: "apFill" }] },
  foresight: { name: "예지", type: "skill", cost: 0, target: "none", fx: [{ op: "foresee", n: 3 }] },
  fateTwist: { name: "운명 비틀기", type: "skill", cost: 10, target: "enemyAny", fx: [{ op: "reroll" }] },
  ashRain: { name: "재의 비", type: "attack", cost: 40, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 2.4 }, { op: "status", key: "weak", n: 1 }] },
  rewind: { name: "되감기", type: "skill", cost: 0, target: "none", once: true, fx: [{ op: "fromDiscard", n: 2 }] },
  stolenBreath: { name: "훔친 숨", type: "skill", cost: 0, target: "none", fx: [{ op: "ap", n: 20 }, { op: "handDebt", n: 1 }] },
  sandFlip: { name: "모래 뒤집기", type: "skill", cost: 10, target: "none", fx: [{ op: "fromDiscard", n: 1, thisTurn: true }] },
  stoppedMoment: { name: "멈춘 순간", type: "skill", cost: 20, target: "enemyAny", once: true, fx: [{ op: "status", key: "stun", n: 1 }] },
  timeBlade: { name: "시간의 칼날", type: "attack", cost: 30, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.5, perPlayed: 0.4 }] },
  turnBack: { name: "되돌림", type: "skill", cost: 10, target: "ally", fx: [{ op: "cure", keys: ["exhaust", "despair", "fracture"] }, { op: "draw", n: 1 }] },
  // 행동력·뽑기 정수 2종 (content/essences-list-10.md)
  pullReins: { name: "고삐 당기기", type: "skill", cost: 0, target: "none", fx: [{ op: "draw", n: 2 }, { op: "discard", n: 1 }] },
  wheelRam: { name: "바퀴로 치기", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.6 }] },
  nightHaste: { name: "밤길 재촉", type: "skill", cost: 10, target: "none", fx: [{ op: "reserve", n: 15 }] },
  nextTale: { name: "이야기 잇기", type: "skill", cost: 5, target: "none", fx: [{ op: "draw", n: 3 }] },
  sharpTongue: { name: "혀끝의 칼", type: "attack", cost: 25, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 2.2, perPlayed: 0.4 }] },
  hushedCrowd: { name: "숨죽인 청중", type: "skill", cost: 15, target: "enemyAll", fx: [{ op: "status", key: "weak", n: 1 }, { op: "draw", n: 1 }] },
  layHands: { name: "손을 얹다", type: "skill", cost: 20, target: "ally", fx: [{ op: "heal", stat: "mag", k: 1.8 }, { op: "status", key: "regen", n: 2 }] },
  guardLight: { name: "수호의 빛", type: "skill", cost: 30, target: "allyAll", fx: [{ op: "status", key: "ward", n: 2 }, { op: "shield", stat: "def", k: 0.6 }] },
  bearBurden: { name: "짐을 지다", type: "skill", cost: 0, target: "allyOther", fx: [{ op: "takeDebuffs" }] },
  saintsMarch: { name: "성인의 행진", type: "skill", cost: 40, target: "allyAll", fx: [{ op: "status", key: "rage", n: 2 }, { op: "status", key: "regen", n: 2 }] },
  lastMiracle: { name: "마지막 기적", type: "skill", cost: 0, target: "allyAll", once: true, fx: [{ op: "heal", stat: "mag", k: 2.0 }] },
});

// ---- 장비 카드 (구현 37번, content/equipment-common.md). 장비는 data/game_equipment.js ----
Object.assign(GAME_CARDS, {
  gearKnife: { name: "단도 투척", type: "attack", cost: 0, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 0.5 }] }, // 투척 단도 묶음
});
// ---- 이벤트 전용 정수 6종의 카드 (구현 45번, content/essences-list-4.md) ----
// 새 효과: pushPull { n } 밀기 또는 당기기(고른다) / searchTop { cut } 덱에서 비용이 가장 높은 카드 1장을 손패로, 이번 턴 그 카드 비용 -cut
//   burnDebuffs { ap } 쓰는 대원의 디버프를 모두 지우고 1종당 행동력 +ap / apTurns { per, max } 행동력 + 지난 아군 턴 수 × per (최대 max)
//   takeDebuffs의 n: 1 = 디버프 1종(가장 오래 남은 것)만 / dmg의 perOwnDebuff k = 쓰는 대원의 디버프 1종당 계수 +k, plusSac { k, max } = 이번 전투 희생한 체력 × k (최대 스탯 × max)
//   shield의 perKills k = 이번 전투에 쓰는 대원이 처치한 적 1명당 계수 +k / to: 'others' = 쓰는 대원을 뺀 아군 전원
Object.assign(GAME_CARDS, {
  // 투기장의 정수
  gladiator: { name: "검투", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.9 }, { op: "onKill", fx: [{ op: "draw", n: 1 }] }] },
  throwNet: { name: "그물 던지기", type: "skill", cost: 15, target: "enemyAny", fx: [{ op: "pull", n: 2 }, { op: "status", key: "weak", n: 1 }] },
  crowdCheer: { name: "관중의 환호", type: "skill", cost: 0, target: "ally", fx: [{ op: "status", key: "rage", n: 1 }, { op: "shield", stat: "def", k: 0, perKills: 1.2 }] },
  // 꺼진 등불의 정수
  reachOut: { name: "손 뻗기", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.4 }, { op: "status", key: "weak", n: 1 }], onDiscard: [{ op: "status", key: "weak", n: 1, to: "randomFoe" }] },
  wail: { name: "부르짖음", type: "attack", cost: 30, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.2 }] },
  emptyPalanquin: { name: "빈 가마", type: "defense", cost: 15, target: "ally", fx: [{ op: "shield", stat: "mag", k: 1.8 }], onDiscard: [{ op: "shield", to: "self", stat: "mag", k: 1.2 }, { op: "draw", n: 1 }] },
  // 훔친 지도의 정수
  chainWhip: { name: "쇠줄 휘감기", type: "attack", cost: 15, noPullCut: 5, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.0 }, { op: "pull", n: 2 }] },
  frozenHand: { name: "얼어붙은 손", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.0 }, { op: "status", key: "freeze", n: 2 }] },
  shortcut: { name: "지름길", type: "skill", cost: 0, target: "allyOther", fx: [{ op: "swapOwner" }, { op: "draw", n: 1 }] },
  freeStep: { name: "앞선 발", type: "skill", cost: 0, target: "allyOther", fx: [{ op: "swapOwner" }] }, // 앞선 발 (특성): 첫 턴 손패에 임시로
  // 혼주의 정수
  carryPalanquin: { name: "가마 메기", type: "defense", cost: 20, target: "ally", fx: [{ op: "shield", stat: "def", k: 2.0 }, { op: "takeDebuffs", n: 1 }] },
  raiseLantern: { name: "등불 들기", type: "skill", cost: 20, target: "allyAll", fx: [{ op: "shield", stat: "mag", k: 1.0 }, { op: "draw", n: 1 }] },
  lateFarewell: { name: "늦은 배웅", type: "attack", cost: 25, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 2.4, perOwnDebuff: 1.4 }] },
  burnLetter: { name: "혼서 태우기", type: "skill", cost: 0, target: "self", fx: [{ op: "burnDebuffs", ap: 10 }] },
  // 늦은 혼서의 정수
  signLetter: { name: "혼서 서명", type: "skill", cost: 0, target: "self", fx: [{ op: "sacrifice", k: 0.1 }, { op: "ap", n: 20 }, { op: "draw", n: 1 }] },
  fatherHand: { name: "아버지의 손", type: "defense", cost: 20, target: "ally", fx: [{ op: "shield", stat: "def", k: 1.6 }, { op: "status", key: "ward", n: 1 }] },
  latePenance: { name: "늦은 참회", type: "attack", cost: 30, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.0, plusSac: { k: 0.5, max: 3 } }] },
  becomeAsh: { name: "재가 되다", type: "skill", cost: 0, target: "none", once: true, fx: [{ op: "sacrifice", k: 0.3 }, { op: "heal", stat: "maxHp", k: 0.1, to: "others" }, { op: "status", key: "rage", n: 2, to: "others" }] },
  // 측량사의 정수
  tapeThrow: { name: "줄자 던지기", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.0 }, { op: "pushPull", n: 1 }] },
  drawMap: { name: "지도 그리기", type: "skill", cost: 10, target: "none", fx: [{ op: "searchTop", cut: 10 }] },
  marginName: { name: "여백의 이름", type: "defense", cost: 20, target: "allyAll", fx: [{ op: "shield", stat: "def", k: 0.8 }, { op: "drawIf", max: 3, n: 1 }] },
  lastMark: { name: "마지막 눈금", type: "skill", cost: 0, target: "none", once: true, fx: [{ op: "apTurns", per: 10, max: 40 }] },
});
