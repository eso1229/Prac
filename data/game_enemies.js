// 새 엔진의 적 데이터 (content/enemies-act*.md). 개발용 적은 data/game_dev.js, 임시 적은 data/game_temp.js.
// 적 하나: { name, hp, atk, def, mag, acts: [행동] }
// 행동: { id, name, w: 확률 가중치(0이면 연계로만 나옴), target, fx: [효과], next: 다음 턴에 고정할 행동 id, telegraph: true면 대상을 미리 공개 }
//   target (적 쪽에서 본 대상): ally = 아군 1명(도발 → 예고 → 패시브 → 모두 같은 확률). allyFront·allyBack(맨 앞·맨 뒤)은 시험용으로만 남아 있다,
//                              allyAll = 아군 전원, self = 자신, enemyAll = 적(몬스터) 전원, enemyLow = 체력 비율이 가장 낮은 적(몬스터) 1명, none = 없음
//   fx는 카드와 같다 (data/game_cards.js)
//   kind (예고 아이콘, 없으면 효과로 정함): attack 공격 / defense 방어 / buff 버프 / debuff 디버프 / summon 소환 / charge 준비
const GAME_ENEMIES = {};

// ---- 1막 일반 8종 (구현 18번, content/enemies-act1.md). 스탯은 막 보정 전 값 (보정은 data/encounters.js) ----
// passive 설명: js/engine/monster.js. passiveName·passiveDesc는 유닛 상세에 보인다.
// need·alt: 조건이 맞지 않으면 대체 행동. preAim: 이 행동 때 다음 예고 대상을 미리 정해 공개 ('lowHp' = 체력 비율이 가장 낮은 아군)
Object.assign(GAME_ENEMIES, {
  graveKeeper: { name: "무덤지기 해골", hp: 55, atk: 7, def: 10, mag: 0,
    passive: { keepShield: 0.5 }, passiveName: "녹슨 방패", passiveDesc: "적 턴이 시작될 때 방어막이 사라지지 않고 절반 남는다",
    acts: [
      { id: "shieldUp", name: "방패 세우기", w: 40, target: "self", fx: [{ op: "shield", stat: "def", k: 1.5 }] },
      { id: "bash", name: "방패 밀치기", w: 35, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.0 }, { op: "push", n: 1 }] },
      { id: "shout", name: "묘지기의 외침", w: 25, target: "self", kind: "buff", need: { notSelf: "taunt" }, alt: "shieldUp", fx: [{ op: "status", key: "taunt", n: 2 }] },
    ] },
  bloated: { name: "부푼 시체", hp: 75, atk: 6, def: 0, mag: 10,
    passive: { noShield: true, onDeath: [{ op: "status", key: "poison", stat: "mag", k: 0.2, to: "foes" }] },
    passiveName: "터지는 배", passiveDesc: "쓰러질 때 터지면서 아군 전원을 중독시킨다. 방어막은 얻지 못한다",
    acts: [
      { id: "crush", name: "짓누르기", w: 45, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.2 }] },
      { id: "breath", name: "썩은 숨", w: 35, target: "allyAll", kind: "debuff", fx: [{ op: "status", key: "poison", stat: "mag", k: 0.1 }] },
      { id: "swell", name: "부풀기", w: 20, target: "self", fx: [{ op: "status", key: "regen", n: 2 }] },
    ] },
  ghoul: { name: "굶주린 구울", hp: 42, atk: 9, def: 0, mag: 0,
    passive: { aim: "lowHp" }, passiveName: "피 냄새", passiveDesc: "체력이 가장 적게 남은 아군을 노린다",
    acts: [
      { id: "claw", name: "할퀴기", w: 50, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 0.6, hits: 2 }] },
      { id: "bite", name: "물어뜯기", w: 30, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.0, drain: 0.5 }] },
      { id: "hunger", name: "굶주림", w: 20, target: "self", fx: [{ op: "status", key: "rage", n: 2 }] },
    ] },
  crusher: { name: "뼈 부수는 자", hp: 50, atk: 12, def: 5, mag: 0,
    acts: [
      { id: "pound", name: "내려치기", w: 60, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.0 }, { op: "status", key: "fracture", n: 1 }] },
      { id: "gather", name: "힘 모으기", w: 40, target: "self", kind: "charge", preAim: "bias", next: "smash", fx: [{ op: "shield", stat: "def", k: 1.0 }] },
      { id: "smash", name: "분쇄", w: 0, target: "ally", telegraph: true, fx: [{ op: "dmg", stat: "atk", k: 2.0 }] },
    ] },
  archer: { name: "해골 궁수", hp: 30, atk: 8, def: 0, mag: 6, // MAG는 불화살의 화상 피해에만 쓴다
    passive: { avoidFront: true }, passiveName: "앞열 기피", passiveDesc: "맨 앞에 서게 되면 공격하지 않고 뒤의 적과 자리를 바꾼다",
    acts: [
      { id: "shoot", name: "사격", w: 50, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.0 }] },
      { id: "fire", name: "불화살", w: 30, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 0.5 }, { op: "status", key: "burn", n: 3 }] },
      { id: "volley", name: "일제 사격", w: 20, target: "allyAll", fx: [{ op: "dmg", stat: "atk", k: 0.5 }] },
    ] },
  weeper: { name: "흐느끼는 원혼", hp: 24, atk: 0, def: 0, mag: 10,
    passive: { physIn: -50 }, passiveName: "비물질", passiveDesc: "받는 물리 피해가 절반으로 줄어든다",
    acts: [
      { id: "chill", name: "한기의 손길", w: 50, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.8 }] },
      { id: "sob", name: "흐느낌", w: 30, target: "ally", kind: "debuff", fx: [{ op: "status", key: "exhaust", n: 1 }] },
      { id: "scream", name: "원한의 비명", w: 20, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.4 }] },
    ] },
  corpsePriest: { name: "시체 사제", hp: 34, atk: 4, def: 0, mag: 10,
    acts: [
      { id: "bless", name: "망자의 축복", w: 40, target: "enemyLow", kind: "defense", fx: [{ op: "shield", stat: "mag", k: 1.2 }, { op: "status", key: "regen", n: 2 }] },
      { id: "prayer", name: "검은 기도", w: 30, target: "enemyAll", fx: [{ op: "status", key: "rage", n: 2 }] },
      { id: "revive", name: "되살리기", w: 30, target: "none", kind: "summon", once: true, need: { dead: true }, alt: "staff", fx: [{ op: "revive", k: 0.4 }] },
      { id: "staff", name: "지팡이 치기", w: 0, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.0 }] },
    ] },
  graveWitch: { name: "무덤 마녀", hp: 32, atk: 3, def: 0, mag: 10,
    acts: [
      { id: "wither", name: "시드는 손길", w: 40, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.5 }, { op: "status", key: "weak", n: 1 }] },
      { id: "rotCurse", name: "부패의 저주", w: 35, target: "allyAll", kind: "debuff", fx: [{ op: "status", key: "rot", n: 1 }] },
      { id: "transfer", name: "저주 옮기기", w: 25, target: "ally", kind: "debuff", need: { debuffs: true }, alt: "wither", fx: [{ op: "transferCurse" }] },
    ] },
});

// ---- 뒤쫓는 것 (2026-12-23, data/map.js CHASE_CONFIG): 막마다 나온다. 혼자 싸운다 ----
Object.assign(GAME_ENEMIES, {
  ashStalker: { name: "재 묻은 추적자", elite: true, hp: 125, atk: 13, def: 8, mag: 0,
    passive: { zeal: { per: 0.2, pct: 10, max: 40 } }, passiveName: "집요함", passiveDesc: "체력을 20% 잃을 때마다 주는 피해가 10%씩 늘어난다 (최대 40%)",
    acts: [
      { id: "pounce", name: "뒤에서 덮치기", w: 35, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.2 }] },
      { id: "gnaw", name: "물고 늘어지기", w: 35, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 0.9, drain: 0.5 }] },
      { id: "crouch", name: "숨죽이기", w: 30, target: "self", kind: "charge", preAim: "bias", next: "throat", fx: [{ op: "shield", stat: "def", k: 1.5 }] },
      { id: "throat", name: "목덜미 물기", w: 0, target: "ally", telegraph: true, fx: [{ op: "dmg", stat: "atk", k: 2.0 }, { op: "status", key: "fracture", n: 1 }] },
    ] },
});

// ---- 1막 엘리트 3종 + 소환체 (구현 19번, content/enemies-act1-elite.md) ----
Object.assign(GAME_ENEMIES, {
  gatekeeper: { name: "녹슨 수문장", elite: true, hp: 85, atk: 10, def: 15, mag: 0,
    passive: { undying: { k: 2 } }, passiveName: "불굴", passiveDesc: "처음 쓰러질 때 체력 1로 버티고 방어막을 두른다",
    acts: [
      { id: "wall", name: "방패벽", w: 35, target: "enemyAll", fx: [{ op: "shield", stat: "def", k: 0.8 }] },
      { id: "spear", name: "창 찌르기", w: 40, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.3 }, { op: "push", n: 1 }] },
      { id: "stance", name: "반격 태세", w: 25, target: "self", fx: [{ op: "status", key: "taunt", n: 2 }, { op: "status", key: "counter", n: 2 }] },
    ] },
  executioner: { name: "목 없는 처형인", elite: true, hp: 80, atk: 14, def: 5, mag: 0,
    passive: { executioner: { below: 0.3, dmgOut: 50 } }, passiveName: "처형자", passiveDesc: "체력이 30% 이하인 아군에게 주는 피해가 50% 늘어난다",
    acts: [
      { id: "axe", name: "도끼질", w: 45, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.0 }, { op: "status", key: "fracture", n: 1 }] },
      { id: "chain", name: "사슬 끌기", w: 30, target: "ally", next: "axeSweep", needShift: true, fx: [{ op: "dmg", stat: "atk", k: 0.6 }, { op: "pull", n: 2 }] },
      { id: "axeSweep", name: "사슬 가르기", w: 0, target: "allyFront2", telegraph: true, fx: [{ op: "dmg", stat: "atk", k: 0.5 }] },
      { id: "sentence", name: "처형 선고", w: 25, target: "none", kind: "charge", preAim: "lowHp", next: "behead", fx: [] },
      { id: "behead", name: "참수", w: 0, target: "ally", telegraph: true, fx: [{ op: "dmg", stat: "atk", k: 2.0 }] },
    ] },
  necromancer: { name: "뼈를 엮는 강령술사", elite: true, hp: 70, atk: 4, def: 5, mag: 12,
    passive: { necro: { dmgIn: -20 }, onDeath: [{ op: "killSummons" }] },
    passiveName: "강령", passiveDesc: "불러낸 적이 하나라도 있으면 받는 피해가 20% 줄어든다. 술사가 쓰러지면 불러낸 적도 모두 쓰러진다",
    acts: [
      { id: "raise", name: "뼈 일으키기", w: 40, target: "none", kind: "summon", need: { slot: true, maxSummons: 2 }, alt: "drain", fx: [{ op: "summon", key: "risenBone" }] },
      { id: "drain", name: "생명 흡수", w: 35, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.0, drainTo: "lowest" }] },
      { id: "burst", name: "뼈 폭발", w: 25, target: "allyAll", need: { summon: true }, alt: "drain",
        fx: [{ op: "explodeSummon" }, { op: "dmg", kind: "mag", stat: "mag", k: 0.8 }, { op: "status", key: "rot", n: 1 }] },
    ] },
  risenBone: { name: "되살아난 뼈", summon: true, hp: 15, atk: 6, def: 0, mag: 0,
    acts: [{ id: "claw", name: "할퀴기", w: 100, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.0 }] }] },
});

// ---- 2막 일반 8종 (구현 52번, content/enemies-act2.md). 스탯은 막 보정 전 값 ----
// 2막 기믹: 호위(guard)·피해 상한(hitCap)·관통(dmg behind)·광신(zeal)·빈틈 노리기(aim lowShield)·몰수(aim buffed, seizeBuffs)·망각·성유
Object.assign(GAME_ENEMIES, {
  cryptKnight: { name: "납골당 기사", hp: 80, atk: 12, def: 12, mag: 0,
    passive: { guard: 0.5 }, passiveName: "호위", passiveDesc: "바로 뒤의 적이 한 명을 노리는 공격을 받으면 피해의 절반을 대신 받는다",
    acts: [
      { id: "rampart", name: "성벽", w: 40, target: "self", kind: "defense", fx: [{ op: "shield", stat: "def", k: 1.2 }, { op: "shield", stat: "def", k: 0.8, to: "behind" }] },
      { id: "cleave", name: "내리베기", w: 40, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.2 }] },
      { id: "march", name: "진군", w: 20, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 0.8 }, { op: "status", key: "rage", n: 1, to: "self" }] },
    ] },
  bonePile: { name: "뼈 무더기", hp: 75, atk: 10, def: 0, mag: 0,
    passive: { hitCap: 12 }, passiveName: "흩어지는 뼈", passiveDesc: "공격 한 번에 12보다 큰 피해를 입지 않는다. 여러 번 때리는 공격이 잘 통한다",
    acts: [
      { id: "press", name: "짓누르기", w: 45, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.3 }] },
      { id: "shards", name: "뼈 파편", w: 35, target: "allyAll", fx: [{ op: "dmg", stat: "atk", k: 0.5 }] },
      { id: "restack", name: "다시 쌓기", w: 20, target: "self", kind: "buff", fx: [{ op: "heal", stat: "maxHp", k: 0.1 }, { op: "status", key: "restacked", n: 1 }] },
    ] },
  skelSpear: { name: "해골 창병", hp: 55, atk: 13, def: 5, mag: 0,
    passiveName: "관통", passiveDesc: "찌르기가 바로 뒤의 아군에게도 50% 피해를 준다",
    acts: [
      { id: "thrust", name: "찌르기", w: 50, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.1, behind: 0.5 }] },
      { id: "javelin", name: "창 던지기", w: 30, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 0.9 }] },
      { id: "trip", name: "걸어 넘기기", w: 20, target: "ally", next: "rearVolley", needShift: true, fx: [{ op: "dmg", stat: "atk", k: 0.6 }, { op: "push", n: 2 }] },
      { id: "rearVolley", name: "뒷줄 투창", w: 0, target: "allyRear", telegraph: true, fx: [{ op: "dmg", stat: "atk", k: 0.85 }] },
    ] },
  bloodZealot: { name: "피 굳은 광신도", hp: 60, atk: 12, def: 0, mag: 0,
    passive: { zeal: { per: 0.25, pct: 15, max: 45 } }, passiveName: "광신", passiveDesc: "체력을 25% 잃을 때마다 주는 피해가 15%씩 늘어난다 (최대 45%)",
    acts: [
      { id: "frenzy", name: "채찍 광란", w: 45, target: "none", kind: "attack", fx: [{ op: "dmg", stat: "atk", k: 0.5, to: "randomFoe" }, { op: "dmg", stat: "atk", k: 0.5, to: "randomFoe" }, { op: "dmg", stat: "atk", k: 0.5, to: "randomFoe" }] },
      { id: "selfLash", name: "자기 채찍", w: 25, target: "self", kind: "buff", fx: [{ op: "sacrifice", k: 0.1 }, { op: "status", key: "rage", n: 2 }] },
      { id: "bloodBlow", name: "피의 일격", w: 30, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.4 }] },
    ] },
  choirWraith: { name: "성가대 망령", hp: 32, atk: 0, def: 0, mag: 13,
    acts: [
      { id: "requiem", name: "진혼가", w: 40, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.5 }] },
      { id: "lethe", name: "망각의 노래", w: 35, target: "allyAll", kind: "debuff", fx: [{ op: "status", key: "oblivion", n: 1 }] },
      { id: "highNote", name: "고음", w: 25, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.0 }] },
    ] },
  cursedXbow: { name: "저주받은 석궁수", hp: 34, atk: 12, def: 0, mag: 0,
    passive: { displaced: { front: true, pct: 30 }, aim: "lowShield" }, passiveName: "빈틈 노리기", passiveDesc: "방어막이 가장 적은 아군을 노린다. 이번 턴 자리를 옮겨 1열에 서면 주는 피해가 30% 줄어든다",
    acts: [
      { id: "bolt", name: "볼트", w: 50, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.1 }] },
      { id: "apBolt", name: "철갑 볼트", w: 30, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 0.9, ignoreShield: true }] },
      { id: "mark", name: "표식", w: 20, target: "ally", kind: "debuff", fx: [{ op: "status", key: "brand", n: 2 }] }, // 1턴이면 적 턴 전에 사라져서 2턴 (정함)
    ] },
  embalmer: { name: "시체 방부사", hp: 38, atk: 4, def: 0, mag: 12,
    acts: [
      { id: "embalm", name: "방부 처리", w: 35, target: "enemyDebuffed", kind: "buff", need: { debuffs: true }, alt: "shroud", fx: [{ op: "cleanse" }, { op: "status", key: "ward", n: 2 }] },
      { id: "shroud", name: "수의 감기", w: 40, target: "enemyLow", kind: "buff", fx: [{ op: "heal", stat: "mag", k: 1.5 }, { op: "maxHp", n: 5 }] },
      { id: "oil", name: "성유 바르기", w: 25, target: "enemyAll", kind: "buff", fx: [{ op: "status", key: "anoint", n: 2 }] },
    ] },
  inquisitor: { name: "이단 심문관", hp: 36, atk: 6, def: 0, mag: 12,
    passive: { aim: "buffed" }, passiveName: "몰수", passiveDesc: "버프가 있는 아군을 먼저 노린다",
    acts: [
      { id: "seize", name: "몰수", w: 30, target: "ally", kind: "debuff", need: { foeBuff: true }, alt: "accuse", fx: [{ op: "seizeBuffs" }] },
      { id: "accuse", name: "고발", w: 35, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.4 }, { op: "status", key: "brand", n: 2 }] },
      { id: "confess", name: "자백 강요", w: 35, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.6 }, { op: "status", key: "despair", n: 1 }] },
    ] },
});

// ---- 2막 엘리트 3종 + 성물함 (구현 53번, content/enemies-act2-elite.md) ----
Object.assign(GAME_ENEMIES, {
  deathCommander: { name: "망자 기사단장", elite: true, hp: 135, atk: 17, def: 14, mag: 0,
    passive: { bond: { dmgIn: -30 } }, passiveName: "결속", passiveDesc: "다른 적이 살아 있으면 받는 피해가 30% 줄어든다. 결투 다음 턴에는 도발을 무시하고 결투 상대를 친다",
    acts: [
      { id: "charge", name: "돌격", w: 35, target: "allyFront2", fx: [{ op: "dmg", stat: "atk", k: 1.0 }, { op: "push", n: 1, tpos: [1] }] },
      { id: "oath", name: "결속의 맹세", w: 30, target: "enemyAll", kind: "defense", fx: [{ op: "shield", stat: "def", k: 0.8 }, { op: "status", key: "rage", n: 1 }] },
      { id: "challenge", name: "결투 신청", w: 35, target: "allyPower", kind: "debuff", next: "duelStrike", fx: [{ op: "status", key: "challenge", n: 2 }] },
      { id: "duelStrike", name: "결투의 일격", w: 0, target: "ally", telegraph: true, fx: [{ op: "dmg", stat: "atk", k: 1.4 }] },
    ] },
  wraithRider: { name: "망령 기병", elite: true, hp: 85, atk: 15, def: 5, mag: 0,
    passive: { gale: 0.5 }, passiveName: "질풍", passiveDesc: "아군 턴마다, 한 명을 노리는 첫 공격으로 받는 피해가 절반으로 줄어든다. 연타는 첫 타격만 줄어든다",
    acts: [
      { id: "lance", name: "창 돌격", w: 50, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.0 }] },
      { id: "trample", name: "짓밟기", w: 30, target: "allyAll", fx: [{ op: "dmg", stat: "atk", k: 1.0, byPos: [1.0, 0.8, 0.6, 0.4] }] },
      { id: "wheel", name: "선회", w: 20, target: "self", kind: "buff", need: { notBack: true }, alt: "rush", fx: [{ op: "toBack" }, { op: "status", key: "rage", n: 2 }] },
      { id: "rush", name: "돌진", w: 0, target: "ally", fx: [{ op: "toFront" }, { op: "dmg", stat: "atk", k: 1.0 }] }, // 선회: 이미 맨 뒤면 1열로 돌진하며 창 돌격
    ] },
  archbishop: { name: "납골당 대주교", elite: true, hp: 70, atk: 4, def: 5, mag: 14,
    passive: { reliquary: "reliquary", onDeath: [{ op: "killSummons" }] },
    passiveName: "성물함", passiveDesc: "성물함이 남아 있는 동안에는 쓰러지지 않는다. 대주교가 쓰러지면 성물함도 사라진다",
    acts: [
      { id: "raiseRelic", name: "성물함 세우기", w: 30, target: "none", kind: "summon", limit: 2, need: { slot: true, maxSummons: 1 }, alt: "excommunicate", fx: [{ op: "summon", key: "reliquary" }] },
      { id: "excommunicate", name: "파문", w: 35, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.8 }, { op: "status", key: "oblivion", n: 1, to: "foes" }] },
      { id: "consecrate", name: "봉헌", w: 35, target: "enemyAll", kind: "buff", fx: [{ op: "heal", stat: "maxHp", k: 0.1 }, { op: "status", key: "anoint", n: 1 }] },
    ] },
  reliquary: { name: "성물함", summon: true, hp: 20, atk: 0, def: 0, mag: 0, acts: [] },
});

// ---- 시리즈 이벤트 적 (구현 46번, content/events-series.md). 조합표·정수에 없다 (이벤트 전투에서만) ----
Object.assign(GAME_ENEMIES, {
  lostHost: { name: "등불 잃은 혼주", hp: 80, atk: 8, def: 0, mag: 10,
    acts: [
      { id: "reach", name: "손 뻗기", w: 30, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.2 }, { op: "status", key: "weak", n: 1 }] },
      { id: "wail", name: "부르짖음", w: 30, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.8 }] },
      { id: "drag", name: "가마 끌기", w: 40, target: "self", kind: "summon", need: { slot: true, maxSummons: 2 }, alt: "drag2", fx: [{ op: "shield", stat: "mag", k: 1.5 }, { op: "summon", key: "risenBone" }] },
      { id: "drag2", name: "가마 끌기", w: 0, target: "self", fx: [{ op: "shield", stat: "mag", k: 1.5 }] },
    ] },
  surveyorGhost: { name: "측량사의 망령", hp: 110, atk: 10, def: 5, mag: 12,
    acts: [
      { id: "whip", name: "쇠줄 휘감기", w: 35, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.2 }, { op: "pull", n: 2 }] },
      { id: "survey", name: "측량", w: 30, target: "ally", kind: "debuff", fx: [{ op: "status", key: "brand", n: 2 }] },
      { id: "frost", name: "얼어붙은 손", w: 35, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.3 }, { op: "status", key: "freeze", n: 2 }] },
    ] },
});
