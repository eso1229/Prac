// 보스 데이터 (구현 21번~, content/bosses.md, bosses-act1.md). 규칙은 js/engine/boss.js. 수치는 막 보정 전 값 (data/encounters.js ENEMY_SCALE)
// 보스도 GAME_ENEMIES에 들어간다. 행동 형식은 data/game_enemies.js와 같고, 페이즈마다 행동표가 따로 있다 (행동 id는 보스 안에서 겹치지 않게).
const GAME_BOSSES = {
  // 장송의 종 — 순간 화력 (큰 보스 1·2열). 기믹: 타종 카운트다운 → 장송, 종 멈추기
  funeralBell: { name: "장송의 종", boss: true, size: 2, hp: 225, atk: 16, def: 10, mag: 15, gimmick: "bell",
    intro: "종이 울린다. 묘역의 모든 것이 고개를 든다.", companions: ["archer"],
    boardNote: "누군가 못으로 박아 둔 종이. '종소리가 그치지 않는다.'", boardHint: "타종이 적 턴마다 쌓인다. 한 턴에 종을 크게 깎으면 줄어든다.",
    passiveName: "타종", passiveDesc: "적 턴이 끝날 때마다 타종이 1 쌓이고, 가득 차면 장송을 예고한다. 한 턴에 체력을 많이 깎으면 타종이 1 줄어든다. 장송을 예고한 뒤라면 장송이 취소된다",
    phases: [
      { below: 1, tollMax: 4, stopNeed: 30, acts: [
        { id: "strike", name: "종 내려치기", w: 35, target: "ally", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.2 }] },
        { id: "ring", name: "울림", w: 30, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.5 }, { op: "status", key: "resonance", n: 1 }] },
        { id: "echo", name: "깨진 메아리", w: 20, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.5 }, { op: "status", key: "resonance", n: 2 }, { op: "status", key: "weak", n: 1 }] },
        { id: "pull", name: "줄 당기기", w: 15, target: "self", fx: [{ op: "gimmick", key: "toll", add: 1 }, { op: "shield", stat: "def", k: 1.0 }] },
      ] },
      { below: 0.5, line: "종에 금이 간다. 소리가 더 날카로워진다.", tollMax: 3, stopNeed: 25,
        enter: [{ op: "summon", key: "risenBone" }, { op: "summon", key: "risenBone" }, { op: "gimmick", key: "toll", add: 1 }], acts: [
        { id: "strike2", name: "종 내려치기", w: 30, target: "ally", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.5 }] },
        { id: "ring2", name: "울림", w: 35, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.7 }, { op: "status", key: "resonance", n: 1 }] },
        { id: "pull2", name: "줄 당기기", w: 15, target: "self", fx: [{ op: "gimmick", key: "toll", add: 1 }, { op: "shield", stat: "def", k: 1.5 }] },
        { id: "call", name: "종소리 부르기", w: 20, target: "self", kind: "summon", need: { slot: true }, alt: "ring2", fx: [{ op: "summon", key: "risenBone" }] },
      ] },
    ],
    extraActs: [
      // 장송: 대상의 공명 스택 × 3 추가 피해, 그 뒤 공명과 타종이 0
      { id: "knell", name: "장송", w: 0, target: "allyAll", telegraph: true, kind: "attack",
        fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.3, plusStatus: "resonance", plusMul: 3 }, { op: "cure", key: "resonance" }, { op: "gimmick", key: "toll", set: 0 }] },
      { id: "stagger", name: "비틀거림", w: 0, target: "self", kind: "charge", fx: [] },
    ] },
  // 왕의 묘혈꾼 — 위치와 역할. 시작: 빈 관(1·2열) 뒤 3열. 기믹: 묘혈(아군 칸 표시) → 매장, 빈 관(세 번째 적 턴 시작에 구울로)
  //   lineup = 전투 시작 배치 (앞부터). pullOut = 이 전투에만 생기는 "구덩이에서 끌어내기" (행동력, 턴당 1번)
  graveDigger: { name: "왕의 묘혈꾼", boss: true, hp: 240, atk: 18, def: 8, mag: 0, gimmick: "grave", pullOut: { cost: 10 },
    intro: "삽이 흙을 긁는다. 구덩이가 하나, 아니 둘.", lineup: ["coffin", "coffin", "graveDigger"],
    boardNote: "젖은 흙이 묻은 종이. '구덩이 옆에 서지 마라.'", boardHint: "묘혈을 판 칸의 대원이 다음 턴에 매장당한다. 끌어내기로 자리를 바꿀 수 있다.",
    passiveName: "묘혈", passiveDesc: "아군이 선 칸 하나에 묘혈을 판다. 다음 적 턴에 그 칸에 서 있는 대원은 매장당한다. '끌어내기'(한 턴에 1번, 행동력 10)로 옆 칸 대원과 자리를 바꿀 수 있다",
    phases: [
      { below: 1, acts: [
        { id: "dig", name: "묘혈 파기", w: 30, target: "self", kind: "charge", need: { noGimmick: "grave" }, alt: "swing", next: "bury", fx: [{ op: "markGrave" }] },
        { id: "swing", name: "삽 휘두르기", w: 35, target: "ally", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.2 }, { op: "status", key: "fracture", n: 1 }] },
        { id: "coffin", name: "관 놓기", w: 20, target: "self", kind: "summon", need: { slot: true }, alt: "dirt", fx: [{ op: "insert", key: "coffin", at: 1 }] },
        { id: "dirt", name: "흙 뿌리기", w: 15, target: "allyAll", kind: "debuff", fx: [{ op: "status", key: "weak", n: 1 }, { op: "shield", stat: "def", k: 1.5, to: "self" }] },
      ] },
      { below: 0.5, line: "묘혈꾼이 구덩이로 뛰어든다.",
        enter: [{ op: "openCoffins" }, { op: "toFront" }, { op: "status", key: "rage", n: 3, to: "self" }], acts: [
        { id: "dig2", name: "묘혈 파기", w: 25, target: "self", kind: "charge", need: { noGimmick: "grave" }, alt: "smash", next: "bury2", fx: [{ op: "markGrave" }] },
        { id: "smash", name: "삽 내리찍기", w: 35, target: "ally", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.6 }, { op: "push", n: 1 }] },
        { id: "cover", name: "흙 덮기", w: 20, target: "self", fx: [{ op: "shield", stat: "def", k: 2.0 }, { op: "status", key: "regen", n: 2 }] },
        { id: "coffin2", name: "관 놓기", w: 20, target: "self", kind: "summon", need: { slot: true }, alt: "smash", fx: [{ op: "insert", key: "coffin", at: "behind" }] },
      ] },
    ],
    extraActs: [
      // 매장: 묘혈 칸에 선 대원 (비었으면 헛친다). 2페이즈는 옆 칸 대원도
      { id: "bury", name: "매장", w: 0, target: "graveSlot", telegraph: true, kind: "attack",
        fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.8 }, { op: "status", key: "buried", n: 1 }, { op: "gimmick", key: "grave", set: 0 }] },
      { id: "bury2", name: "매장", w: 0, target: "graveSlot", telegraph: true, kind: "attack",
        fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.8 }, { op: "status", key: "buried", n: 1 }, { op: "dmg", kind: "phys", stat: "atk", k: 0.8, to: "sides" }, { op: "gimmick", key: "grave", set: 0 }] },
    ] },
  // 빈 관: 행동 없음, 소환체. 놓인 뒤 세 번째 적 턴 시작에 열려 굶주린 구울(최대 체력, 막 보정)이 된다
  coffin: { name: "빈 관", hp: 20, def: 0, summon: true, passive: { opensInto: { key: "ghoul", turns: 3 } },
    passiveName: "빈 관", passiveDesc: "세 번째 적 턴이 시작될 때 열리고, 굶주린 구울이 나온다", acts: [] },
};
// 재의 신부 — 덱의 유연성. 하객: 무덤지기 해골(1열), 시체 사제(3열). 기믹: 서약(아군 턴마다 공개, 어기면 벌), 면사포(받는 피해 감소)
//   vows = 서약 종류 (short = 화면 띠에 보이는 짧은 글, 페이즈의 vows = 한 턴에 공개하는 수). vow = 위반 벌(dmg, 면사포 +breakVeil)과 지킴(면사포 -keepVeil, 방어막 없앰)
//   같은 행동은 여러 페이즈에 같은 것을 쓴다 (BRIDE_ACTS)
const BRIDE_ACTS = {
  kiss: { id: "kiss", name: "재의 입맞춤", target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.2 }, { op: "status", key: "burn", n: 3 }] },
  bouquet: { id: "bouquet", name: "부케 던지기", target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.6 }] },
  veil: { id: "veil", name: "면사포 고르기", target: "self", kind: "buff", fx: [{ op: "veil", n: 1 }, { op: "shield", stat: "mag", k: 1.0 }] },
  // 배신자의 벌: 이번 전투 위반이 가장 많은 대원 (동점이면 앞 칸). 위반이 없으면 부케 던지기
  punish: { id: "punish", name: "배신자의 벌", target: "mostBroken", need: { vowBreaks: true }, alt: "bouquet", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.8 }] },
};
// 서약 종류 (재의 신부와 서약의 정수가 함께 쓴다). short = 화면 띠에 보이는 짧은 글
const GAME_VOWS = {
  silence: { name: "침묵", short: "스킬 카드 금지", desc: "스킬 카드를 쓰지 않는다" },
  peace: { name: "평화", short: "공격 카드 1장까지", desc: "공격 카드를 2장 이상 쓰지 않는다" },
  obey: { name: "순종", short: "자리 바꾸기 금지", desc: "아군의 자리를 바꾸는 카드를 쓰지 않는다" },
  temper: { name: "절제", short: "비용 합 40까지", desc: "이번 턴 쓴 카드 비용 합이 40을 넘지 않는다", costMax: 40 },
};
function brideAct(id, w, extra) { return Object.assign({}, BRIDE_ACTS[id], { w: w }, extra || {}); }
GAME_BOSSES.ashBride = { name: "재의 신부", boss: true, hp: 155, atk: 6, def: 5, mag: 10, gimmick: "vow",
  boardNote: "재가 묻은 청첩장. '맹세를 지키는 자만 살아 나간다.'", boardHint: "턴마다 공개되는 서약을 어기면 다친다. 지키면 면사포가 벗겨진다.",
  intro: "면사포 아래에서 재가 흩날린다. '맹세하세요.'", lineup: ["graveKeeper", "ashBride", "corpsePriest"], startStatus: { veil: 2 },
  passiveName: "서약", passiveDesc: "아군 턴마다 서약 하나가 정해진다. 어긴 대원은 마법 피해를 입고 신부의 면사포가 1 늘어난다. 끝까지 지키면 면사포가 2 줄고 신부의 방어막도 사라진다",
  vows: GAME_VOWS,
  vow: { dmg: { op: "dmg", kind: "mag", stat: "mag", k: 0.8 }, breakVeil: 1, keepVeil: 2 },
  phases: [
    { below: 1, vows: 1, acts: [brideAct("kiss", 35), brideAct("bouquet", 25), brideAct("veil", 20),
      { id: "guest", name: "하객 부르기", w: 20, target: "none", kind: "summon", once: true, need: { dead: true }, alt: "kiss", fx: [{ op: "revive", k: 0.3 }] }] },
    { below: 0.5, line: "종소리 없는 혼례가 시작된다.", vows: 2, enter: [{ op: "reviveAll", k: 0.2 }, { op: "veil", n: 1 }],
      acts: [brideAct("kiss", 30), brideAct("punish", 25), brideAct("bouquet", 20), brideAct("veil", 25)] },
    { below: 0.2, line: "면사포가 타 버린다.", vows: 0, actions: 2, enter: [{ op: "endVows" }],
      acts: [brideAct("kiss", 40), brideAct("bouquet", 30), brideAct("punish", 30)] },
  ] };
// ---- 2막 보스 (구현 55번, content/bosses-act2.md). 수치는 막 보정 전 ----
// 해와 달의 성상 — 피해 나누기. 둘 다 보스라 둘 다 쓰러져야 이긴다. 페이즈는 성상마다 따로 (자기 체력 50%)
const TWIN_LINE = "석상에 금이 간다. 금 사이로 빛이 샌다.";
const TWIN_COMMON = { boss: true, gimmick: "twin", balance: 0.2, title: "해와 달의 성상", passive: { onDeath: [{ op: "alone" }] },
  boardNote: "관 양쪽에 놓인 두 석상의 그림. '하나만 깨면 다른 하나가 메운다.'", boardHint: "두 성상의 체력 차이가 벌어지면 낮은 쪽이 회복한다. 한쪽이 쓰러지면 남은 쪽이 사나워진다.",
  passiveName: "균형", passiveDesc: "아군 턴이 끝날 때 두 성상의 남은 체력이 20%p 넘게 벌어져 있으면, 더 적은 쪽이 체력을 회복해 따라온다. 한쪽이 쓰러지면 남은 성상은 격앙하고, 그 뒤로 한 턴에 두 번 행동한다" };
GAME_BOSSES.sunStatue = Object.assign({}, TWIN_COMMON, { name: "해의 성상", hp: 165, atk: 26, def: 12, mag: 0, twin: "moonStatue",
  intro: "두 석상이 동시에 눈을 뜬다.", lineup: ["sunStatue", "moonStatue"],
  phases: [
    { below: 1, acts: [
      { id: "sunStrike", name: "햇살 내려치기", w: 40, target: "ally", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.3 }] },
      { id: "noon", name: "정오", w: 35, target: "allyFront2", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 0.6 }] },
      { id: "lightShield", name: "빛의 방패", w: 25, target: "enemyAll", kind: "defense", fx: [{ op: "shield", stat: "def", k: 1.0 }] },
    ] },
    { below: 0.5, line: TWIN_LINE, acts: [
      { id: "sunStrike2", name: "햇살 내려치기", w: 40, target: "ally", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.6 }, { op: "status", key: "burn", n: 2 }] },
      { id: "noon2", name: "정오", w: 35, target: "allyFront2", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 0.8 }] },
      { id: "lightShield2", name: "빛의 방패", w: 25, target: "enemyAll", kind: "defense", fx: [{ op: "shield", stat: "def", k: 1.0 }] },
    ] },
  ] });
GAME_BOSSES.moonStatue = Object.assign({}, TWIN_COMMON, { name: "달의 성상", hp: 165, atk: 0, def: 8, mag: 26, twin: "sunStatue", intro: null,
  phases: [
    { below: 1, acts: [
      { id: "moonlight", name: "월광", w: 40, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.5 }] },
      { id: "shadow", name: "그림자", w: 35, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.1 }] },
      { id: "eclipse", name: "월식", w: 25, target: "allyAll", kind: "debuff", fx: [{ op: "status", key: "oblivion", n: 1 }, { op: "shield", stat: "mag", k: 0.8, to: "twin" }] },
    ] },
    { below: 0.5, line: TWIN_LINE, acts: [
      { id: "moonlight2", name: "월광", w: 40, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.7 }] },
      { id: "shadow2", name: "그림자", w: 35, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.4 }] },
      { id: "eclipse2", name: "월식", w: 25, target: "allyAll", kind: "debuff", fx: [{ op: "status", key: "oblivion", n: 1 }, { op: "shield", stat: "mag", k: 0.8, to: "twin" }] },
    ] },
  ] });
// 이단 재판장 — 덱 정리. 기믹: 죄목 카드(손패에 남으면 지목된 대원 처벌, 판결 +1), 판결(스택마다 주는 피해 +10%, 최대 5)
const JUDGE_INTERROGATE = { id: "interrogate", name: "심문", w: 30, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.0 }, { op: "sins", n: 1, where: "hand" }] };
const JUDGE_INDICT = { id: "indict", name: "고발장", w: 35, target: "none", kind: "debuff", fx: [{ op: "sins", n: 2, where: "deck" }] };
const JUDGE_SENTENCE = { id: "sentence", name: "화형 선고", w: 20, target: "none", kind: "charge", next: "pyre", fx: [] };
GAME_BOSSES.heresyJudge = { name: "이단 재판장", boss: true, hp: 290, atk: 8, def: 6, mag: 35, gimmick: "judge", sinCard: "sinCharge", verdict: { per: 10, max: 5 },
  intro: "장부가 펼쳐진다. '피고들은 앞으로.'", lineup: ["cryptKnight", "heresyJudge", "inquisitor"],
  boardNote: "불에 그을린 장부 한 장. '죄목이 적힌 종이를 손에 쥔 채로 두지 마라.'", boardHint: "덱에 죄목 카드를 넣는다. 손패에 남긴 채 턴을 끝내면 벌을 받고 판결이 쌓인다.",
  passiveName: "판결", passiveDesc: "덱에 죄목 카드를 넣는다. 죄목 카드를 쓰지 않고 턴을 끝내면, 카드에 적힌 대원이 방어막으로 막을 수 없는 마법 피해를 입고 판결이 1 쌓인다. 판결 하나마다 재판장이 주는 피해가 10% 늘어난다 (최대 50%)",
  phases: [
    { below: 1, sinK: 0.6, acts: [JUDGE_INDICT, JUDGE_INTERROGATE,
      { id: "ledger", name: "장부 펼치기", w: 15, target: "self", kind: "defense", fx: [{ op: "shield", stat: "mag", k: 1.0 }, { op: "gimmick", key: "verdict", add: 1, max: 5 }] },
      JUDGE_SENTENCE] },
    { below: 0.5, line: "재판장이 장부를 덮는다. '판결을 내린다.'", sinK: 1.0, enter: [{ op: "gimmick", key: "verdict", add: 1, max: 5 }], acts: [
      Object.assign({}, JUDGE_INTERROGATE, { id: "interrogate2", w: 35 }), Object.assign({}, JUDGE_INDICT, { id: "indict2", w: 25 }),
      Object.assign({}, JUDGE_SENTENCE, { id: "sentence2", w: 25 }),
      { id: "execute", name: "형 집행", w: 15, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.5 }] },
    ] },
    // 마지막: 한 턴에 두 번 행동한다 (2026-12-23 보스 강화)
    { below: 0.3, line: "장부의 마지막 장이 넘어간다. '더 들을 것도 없다.'", sinK: 1.0, actions: 2, acts: [
      Object.assign({}, JUDGE_INTERROGATE, { id: "interrogate3", w: 35 }), Object.assign({}, JUDGE_INDICT, { id: "indict3", w: 25 }),
      Object.assign({}, JUDGE_SENTENCE, { id: "sentence3", w: 25 }),
      { id: "execute3", name: "형 집행", w: 15, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.5 }] },
    ] },
  ],
  extraActs: [{ id: "pyre", name: "화형", w: 0, target: "allyAll", telegraph: true, kind: "attack", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.8, plusGimmick: { key: "verdict", mul: 2 } }] }] };
// 성가대장 — 적 진형 (구현 56번). 지휘대: 행동을 고를 때 서 있는 칸의 표(posActs, 3 = 3·4열). 1열이면 받는 피해 +20%.
// 성가대 부르기는 동시에 2마리(자기가 부른 것), 전투당 3번. 2페이즈(50%)부터 한 턴에 행동 2개 (서 있는 칸의 표에서 서로 다른 2개)
const CHOIR_STEP = { id: "stepBack", name: "물러서기", w: 25, target: "self", kind: "defense", fx: [{ op: "stepBack" }, { op: "shield", stat: "mag", k: 0.8 }] };
GAME_BOSSES.choirMaster = { name: "성가대장", boss: true, hp: 310, atk: 0, def: 6, mag: 35, gimmick: "conductor",
  intro: "지휘봉이 올라간다. 노래가 시작된다.", lineup: ["cryptKnight", "choirWraith", "choirMaster"],
  boardNote: "악보 한 장. 마지막 줄만 붉게 칠해져 있다. '지휘자가 앞으로 나오면 노래가 끝난다.'", boardHint: "서 있는 칸에 따라 행동이 바뀐다. 뒤에서는 망각과 성가대, 앞에서는 직접 친다. 1열에서는 더 아프게 맞는다.",
  passive: { stageFront: 20 }, passiveName: "지휘대", passiveDesc: "서 있는 칸에 따라 다른 곡을 지휘한다. 3·4열은 자장가, 2열은 진혼곡, 1열은 행진곡이다. 1열에 서 있으면 받는 피해가 20% 늘어난다",
  posActs: {
    3: [
      { id: "callChoir", name: "성가대 부르기", w: 30, target: "none", kind: "summon", limit: 3, need: { slot: true, maxSummons: 2 }, alt: "lullaby", fx: [{ op: "summon", key: "choirWraith" }] },
      { id: "lullaby", name: "자장가", w: 35, target: "none", kind: "debuff", fx: [{ op: "status", key: "oblivion", n: 1, to: "foes" }, { op: "heal", stat: "mag", k: 0.5, to: "allies" }] },
      { id: "cmHighNote", name: "높은 음", w: 35, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.0 }] },
    ],
    2: [
      { id: "cmRequiem", name: "진혼곡", w: 45, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.6 }] },
      { id: "discord", name: "불협화음", w: 30, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.4 }, { op: "status", key: "weak", n: 1, to: "randomFoe" }] },
      CHOIR_STEP,
    ],
    1: [
      { id: "baton", name: "지휘봉", w: 40, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.4 }] },
      { id: "cmMarch", name: "행진", w: 35, target: "none", kind: "attack", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.5, randomHits: 2 }] },
      Object.assign({}, CHOIR_STEP, { id: "stepBack1" }),
    ],
  },
  phases: [
    { below: 1 },
    { below: 0.5, line: "성가대장이 두 팔을 든다. 노래가 빨라진다.", actions: 2, enter: [{ op: "summon", key: "choirWraith", countAs: "callChoir" }] },
  ] };
Object.assign(GAME_ENEMIES, GAME_BOSSES);
// 막마다 나올 수 있는 보스 (각 같은 확률, 막이 시작될 때 정한다)
const BOSS_POOL = { 1: ["funeralBell", "graveDigger", "ashBride"], 2: ["sunStatue", "heresyJudge", "choirMaster"], 3: ["frozenColossus", "mirrorLady", "frostBroker"], 4: ["standIn", "crownPriest", "mergedCrowd"] };
