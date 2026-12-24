// 3막 보스 (3막 구현 3번~, content/bosses-act3.md). 형식은 data/game_bosses.js와 같고 규칙은 js/engine/boss3.js. 수치는 막 보정 전 값
//   outro: 쓰러질 때 문구 (3막부터)
// 거신의 팔 행동과 한기는 두 페이즈가 같이 쓴다
const COLOSSUS_ARMS = [
  { id: "slam", part: "left", name: "왼팔 내려찍기", w: 21, target: "ally", need: { part: "left" }, alt: "flail", fx: [{ op: "dmg", stat: "atk", k: 1.1 }] },
  { id: "grab", part: "left", name: "왼팔 움켜쥐기", w: 14, target: "ally", need: { part: "left" }, alt: "flail", fx: [{ op: "dmg", stat: "atk", k: 0.8 }, { op: "status", key: "freeze", n: 2 }] },
  { id: "sweep", part: "right", name: "오른팔 휩쓸기", w: 21, target: "allyAll", need: { part: "right" }, alt: "flail", fx: [{ op: "dmg", stat: "atk", k: 0.4 }] },
  { id: "pillar", part: "right", name: "오른팔 얼음 기둥", w: 14, target: "allyRear", need: { part: "right" }, alt: "flail", fx: [{ op: "dmg", stat: "atk", k: 0.7 }] },
];
const COLOSSUS_CHILL = { id: "chill", part: "heart", name: "한기", w: 15, target: "allyAll", kind: "debuff", need: { part: "heart" }, alt: "flail", fx: [{ op: "status", key: "freeze", n: 1 }, { op: "status", key: "frost", n: 1 }] };
const GAME_BOSSES3 = {
  // 얼어붙은 거신 — 무엇을 먼저 부술까 (큰 보스 1·2열). 기믹: 부위마다 얼음 껍질
  //   parts { max: 최대 겹, open: 심장이 깨지면 받는 피해 +% }
  //   행동의 part = 그 부위의 행동 (w는 부위 확률 × 부위 안의 확률). need { part }: 그 부위가 성해야. brokenCut = 깨진 부위 하나마다 주는 피해 -%
  frozenColossus: { name: "얼어붙은 거신", boss: true, size: 2, hp: 280, atk: 50, def: 8, mag: 0, gimmick: "parts", parts: { max: 3, open: 25 },
    intro: "얼음벽인 줄 알았던 것이 숨을 쉬었다.", outro: "거신이 무너진 자리에 얼음 한 덩이가 남았다. 안이 비어 있었다. 사람 하나가 누울 만한 자리였다.", companions: ["frostBreath"],
    boardNote: "얼음 조각에 눌린 종이. '벽에 손을 대지 마라. 따뜻하다.'", boardHint: "두 팔과 심장에 얼음 껍질을 두른다. 팔을 하나 깨면 한 턴에 한 번만 움직이고, 심장을 깨면 받는 피해가 늘어난다.",
    passiveName: "세 부위", passiveDesc: "왼팔, 오른팔, 심장에 얼음 껍질을 3겹씩 두른다. 때릴 부위를 고를 수 있다. 껍질이 남은 부위를 때리면 피해가 절반이 되고 1겹 깨진다. 화상을 걸면 1겹 더 깨진다. 대상을 고르지 않는 공격은 가장 얇은 부위에 맞는다. 깨진 부위의 행동은 사라지고, 두 팔이 모두 성할 때만 한 턴에 두 번 움직인다. 심장이 깨지면 공격으로 받는 피해가 25% 늘어난다",
    phases: [
      { below: 1, acts: [
        ...COLOSSUS_ARMS,
        { id: "pulse", part: "heart", name: "언 맥박", w: 15, target: "self", kind: "defense", need: { part: "heart" }, alt: "flail", fx: [{ op: "partsHeal", n: 1 }] },
        COLOSSUS_CHILL,
      ] },
      { below: 0.5, line: "거신이 두 손으로 천장을 짚는다. 심연이 함께 기운다.", enter: [{ op: "partsRefreeze", n: 3 }], acts: [
        ...COLOSSUS_ARMS,
        { id: "throb", part: "heart", name: "심장 박동", w: 15, target: "self", kind: "buff", need: { part: "heart" }, alt: "flail", fx: [{ op: "status", key: "rage", n: 1 }, { op: "partsHeal", n: 1 }] },
        COLOSSUS_CHILL,
      ] },
    ],
    extraActs: [
      { id: "flail", name: "몸부림", w: 0, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 0.6 }] },
      { id: "brace", name: "천장을 짚는다", w: 0, target: "none", kind: "charge", next: "ceiling", fx: [] },
      { id: "ceiling", name: "천장 무너뜨리기", w: 0, target: "allyAll", telegraph: true, kind: "attack", fx: [{ op: "dmg", stat: "atk", k: 1.0, brokenCut: 25 }] },
    ] },
  // 거울 호수의 여인 — 카드를 쓰는 순서. 기믹: 비치는 카드
  //   lake { nums: [[순서, 무게]...], cap: 한 대원이 한 턴에 되돌려 받는 피해 (최대 체력의 비율), shieldMax: 되돌아오는 방어막의 한도, frost: 스킬이 비치면 서리 }   twoNums = 숫자가 늘 두 개
  mirrorLady: { name: "거울 호수의 여인", boss: true, hp: 290, atk: 0, def: 6, mag: 31, gimmick: "lake", lake: { nums: [[1, 20], [2, 30], [3, 30], [4, 20]], cap: 0.4, shieldMax: 60, frost: 2 },
    intro: "호수에 원정대가 비쳤다. 비친 쪽이 먼저 움직였다.", outro: "호수 밑에서 왕의 얼굴이 떠올랐다가 녹았다. 얼굴 아래에는 몸이 없었다. 빈자리만 사람 모양이었다.", lineup: ["snowHound", "mirrorLady", "breathThief"],
    boardNote: "물에 젖었다가 마른 종이. '세어라. 몇 번째인지 세어라.'", boardHint: "턴마다 호수에 숫자가 뜬다. 그 순서로 쓴 카드가 비쳐서 우리에게 돌아온다.",
    passiveName: "비치는 카드", passiveDesc: "아군 턴이 시작될 때 호수에 숫자가 뜬다. 그 턴에 그 순서로 쓴 카드가 비치고, 적의 턴이 시작되면 되돌아온다. 공격은 적 하나에게 준 가장 큰 피해를 쓴 대원이 받는다 (최대 체력의 40%까지, 방어막으로 막을 수 있다). 방어는 준 방어막과 회복만큼 여인이 방어막을 얻는다 (최대 60). 스킬은 서리 2가 된다. 그 순서까지 쓰지 않으면 아무 일도 없다",
    phases: [
      { below: 1, acts: [
        { id: "ripple", name: "물결", w: 35, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.4 }, { op: "status", key: "freeze", n: 1 }] },
        { id: "beckon", name: "부르는 손", w: 35, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.0 }, { op: "status", key: "freeze", n: 1 }] },
        { id: "sink", name: "가라앉기", w: 15, target: "self", fx: [{ op: "shield", stat: "mag", k: 0.5 }] },
        { id: "deepLake", name: "깊은 비침", w: 15, target: "self", kind: "charge", fx: [{ op: "lakeTwice" }] },
      ] },
      { below: 0.5, line: "호수에 금이 갔다. 얼굴이 둘로 늘었다.", twoNums: true, enter: [{ op: "lakeTwo" }], acts: [
        { id: "ripple2", name: "물결", w: 35, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.5 }, { op: "status", key: "freeze", n: 1 }] },
        { id: "beckon2", name: "부르는 손", w: 40, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.2 }, { op: "status", key: "freeze", n: 1 }] },
        { id: "shards", name: "깨진 조각", w: 25, target: "none", kind: "attack", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.4, randomHits: 3 }] },
      ] },
    ] },
  // 서리 계약자 — 지금의 힘과 나중의 대가. 기믹: 거래와 갚을 날
  //   pact { max: 갚지 않은 계약 수, deals: [{ key, name, days: 몇 턴 뒤에 갚나, gain: 바로 얻는 것, pay: 대가 }] }   dealMul = 새 거래로 얻는 것과 대가의 배수
  //   gain: ap 행동력 / draw 뽑기 / dmg 이번 턴 주는 피해 +% / heal 전원 회복 (최대 체력 비율) / cleanse 디버프 지우기 / open 이번 턴 계약자가 받는 피해 +%
  //   pay: ap 그 턴에 얻는 행동력 / frost·weak·freeze 전원에게 / hurt 전원 피해 (최대 체력 비율, 1은 남는다) / shell·rage 계약자가 얻는다
  frostBroker: { name: "서리 계약자", boss: true, hp: 290, atk: 5, def: 6, mag: 38, gimmick: "pact", lineup: ["frostWarden", "frostBroker"],
    pact: { max: 3, deals: [
      { key: "fire", name: "불을 빌린다", days: 2, gain: { ap: 30 }, pay: { ap: -30 } },
      { key: "hand", name: "손을 빌린다", days: 2, gain: { draw: 3 }, pay: { frost: 3 } },
      { key: "blade", name: "칼을 빌린다", days: 3, gain: { dmg: 40 }, pay: { weak: 2 } },
      { key: "blood", name: "피를 빌린다", days: 4, gain: { heal: 0.2 }, pay: { hurt: 0.25 } },
      { key: "name", name: "이름을 맡긴다", days: 3, gain: { cleanse: 1 }, pay: { freeze: 3 } },
      { key: "bolt", name: "빗장을 푼다", days: 3, gain: { open: 50 }, pay: { shell: 3, rage: 2 } },
    ] },
    intro: "“다들 처음에는 싫다고 하더군.” 계약자가 자리를 권했다.", outro: "장부가 바람에 넘어갔다. 마지막 장에는 이름 대신 사람의 윤곽이 그려져 있었다. 안쪽에서 바깥으로 찢긴 자국이었다.",
    boardNote: "빈 줄이 하나 남은 계약서. '읽기 전에 이름부터 쓰지 마라.'", boardHint: "턴마다 거래를 권한다. 받으면 바로 강해지고, 몇 턴 뒤에 대가를 치른다. 갚기 전에 쓰러뜨리면 갚지 않아도 된다.",
    passiveName: "거래", passiveDesc: "아군 턴마다 거래 하나를 권한다. 그 턴 안에 받을 수 있고, 거절해도 벌은 없다. 받으면 바로 힘을 얻고, 정해진 턴이 지나면 아군 턴이 시작될 때 대가를 치른다. 갚지 않은 계약은 3개까지다. 대가를 치르기 전에 계약자를 쓰러뜨리면 갚지 않는다",
    phases: [
      { below: 1, acts: [
        { id: "demand", name: "독촉", w: 40, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.0, perDebt: 0.15 }] },
        { id: "coldSnap", name: "한파", w: 30, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.45 }, { op: "status", key: "freeze", n: 1 }] },
        { id: "finePrint", name: "작은 글씨", w: 15, target: "self", kind: "charge", need: { debts: true }, alt: "coldSnap", fx: [{ op: "pactHurry" }] },
        { id: "iceSeal", name: "얼음 인장", w: 15, target: "self", kind: "defense", fx: [{ op: "status", key: "iceShell", n: 2, max: 3 }] },
      ] },
      { below: 0.5, line: "계약서가 스스로 펼쳐졌다. “이제부터는 이자를 더 붙이지.”", dealMul: 1.5, enter: [{ op: "pactRaise" }], acts: [
        { id: "demand2", name: "독촉", w: 40, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.2, perDebt: 0.2 }] },
        { id: "coldSnap2", name: "한파", w: 30, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.55 }, { op: "status", key: "freeze", n: 1 }] },
        { id: "foreclose", name: "압류", w: 15, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.6 }, { op: "status", key: "despair", n: 1 }] },
        { id: "finePrint2", name: "작은 글씨", w: 15, target: "self", kind: "charge", need: { debts: true }, alt: "coldSnap2", fx: [{ op: "pactHurry" }] },
      ] },
    ] },
};
Object.assign(GAME_ENEMIES, GAME_BOSSES3);
