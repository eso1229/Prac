// 해 뜨지 않는 궁정 1단계. 체력과 공격·마력은 막 보정 전이다.
const COURT_RULES = {
  kneelPct: 40, sootMax: 2, ashCost: 0.05, ashPct: 15, ashMax: 90,
  share: 0.3, reveal: 2, apStep: 5, tallyPct: 15, tallyMax: 90,
  diveBelow: 0.5, taste: 0.06, full: 3, dollHp: 0.3, dollPenalty: 40,
};
Object.assign(GAME_ENEMIES, {
  hornedServant: { name: "뿔 달린 시종", hp: 58, atk: 15, def: 4, mag: 0, authority: 3,
    passiveName: "일으켜 세우기", passiveDesc: "행동 전에 무릎 꿇은 다른 악마 중 남은 체력이 가장 많은 하나를 일으킨다. 위세는 돌아오지만 잃은 행동은 돌아오지 않는다",
    acts: [
      { id: "hornButt", name: "뿔로 받기", w: 50, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.1 }] },
      { id: "traySlam", name: "쟁반 내리치기", w: 30, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 0.8 }, { op: "status", key: "weak", n: 1 }] },
      { id: "deepBow", name: "깊은 절", w: 20, target: "self", fx: [{ op: "shield", stat: "def", k: 5 }, { op: "status", key: "rage", n: 1 }] },
    ] },
  ashMaid: { name: "재를 쓰는 하녀", hp: 46, atk: 0, def: 0, mag: 13, authority: 2,
    passiveName: "모은 재", passiveDesc: "카드가 재가 될 때마다 전투가 끝날 때까지 주는 피해가 15% 늘어난다. 최대 90%",
    acts: [
      { id: "dustAsh", name: "재 털기", w: 45, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.3 }, { op: "soot", n: 1 }] },
      { id: "broom", name: "불씨 묻은 빗자루", w: 35, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1 }] },
      { id: "tipStove", name: "난로 뒤엎기", w: 20, target: "allyAll", kind: "debuff", fx: [{ op: "soot", n: 2 }] },
    ] },
  redGuard: { name: "붉은 근위", hp: 110, atk: 14, def: 12, mag: 0, authority: 4,
    passiveName: "앞을 막는 자", passiveDesc: "무릎 꿇기 전에는 근위 외의 악마가 카드로 받는 피해의 30%를 대신 받는다. 대신 맞아도 위세는 줄지 않는다",
    acts: [
      { id: "spearTip", name: "창끝으로 밀기", w: 45, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1 }] },
      { id: "spearSpin", name: "창 돌리기", w: 25, target: "allyAll", fx: [{ op: "dmg", stat: "atk", k: 0.5 }] },
      { id: "holdPost", name: "자리 지키기", w: 30, target: "self", fx: [{ op: "shield", stat: "def", k: 3 }] },
    ] },
  laughingJester: { name: "웃는 광대", hp: 60, atk: 15, def: 0, mag: 0, authority: 3,
    passiveName: "거짓 예고", passiveDesc: "두 예고 중 하나만 실행한다. 서로 다른 대원 2명의 카드가 닿으면 거짓이 사라진다",
    acts: [
      { id: "threeBalls", name: "세 개의 공", w: 35, target: "none", kind: "attack", fx: [{ op: "dmg", stat: "atk", k: 0.45, randomHits: 3 }] },
      { id: "bowStab", name: "절하며 찌르기", w: 35, target: "ally", telegraph: true, fx: [{ op: "dmg", stat: "atk", k: 1.4 }] },
      { id: "confetti", name: "색종이", w: 30, target: "allyAll", fx: [{ op: "dmg", stat: "atk", k: 0.3 }, { op: "soot", n: 1 }] },
    ] },
  courtTreasurer: { name: "셈하는 재무관", hp: 62, atk: 0, def: 6, mag: 14, authority: 3,
    passiveName: "남은 것 세기", passiveDesc: "턴 끝에 남긴 행동력 5마다 다음 공격의 피해가 15% 늘어난다. 최대 90%. 녹봉에는 소모되지 않는다",
    acts: [
      { id: "ledger", name: "장부로 치기", w: 40, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.1 }] },
      { id: "levy", name: "거두기", w: 30, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.4 }, { op: "courtTax", n: 5 }] },
      { id: "payroll", name: "녹봉", w: 30, target: "enemyAll", fx: [{ op: "shield", stat: "def", k: 2 }] },
    ] },
  tornHerald: { name: "날개 찢긴 전령", hp: 48, atk: 15, def: 0, mag: 0, authority: 3,
    passive: { aim: "lowHp" }, passiveName: "받을 사람", passiveDesc: "남은 체력 비율이 가장 낮은 대원을 노린다. 도발이 먼저다. 내리꽂기는 대상의 체력이 절반을 넘으면 깃 던지기로 바뀐다",
    acts: [
      { id: "feather", name: "깃 던지기", w: 45, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1 }] },
      { id: "badNews", name: "나쁜 소식", w: 30, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 0.7 }, { op: "status", key: "brand", n: 1 }] },
      { id: "heraldDive", name: "내리꽂기", w: 25, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.5 }] },
    ] },
  fireCook: { name: "불을 먹는 요리사", hp: 78, atk: 15, def: 4, mag: 0, authority: 3,
    passiveName: "간 보기", passiveDesc: "적 턴 시작에 악마의 화상과 중독을 모두 먹고 하나마다 최대 체력의 6%를 회복한다. 셋 이상 먹으면 쉰다. 무릎 꿇으면 먹지 못한다",
    acts: [
      { id: "cleaver", name: "식칼", w: 40, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.2 }] },
      { id: "boilingOil", name: "끓는 기름", w: 30, target: "allyAll", fx: [{ op: "dmg", stat: "atk", k: 0.35 }, { op: "status", key: "burn", n: 2 }] },
      { id: "spoon", name: "한 숟갈", w: 30, target: "enemyLow", kind: "buff", fx: [{ op: "mend", k: 0.12 }] },
    ] },
  waxSculptor: { name: "밀랍을 붓는 조각가", hp: 56, atk: 0, def: 6, mag: 13, authority: 3,
    passiveName: "밀랍 인형", passiveDesc: "다른 악마가 쓰러지면 다음 행동 대신 그 자리에 인형 하나를 세운다. 인형은 화상에 녹는다",
    acts: [
      { id: "pourWax", name: "밀랍 붓기", w: 45, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1 }, { op: "status", key: "weak", n: 1 }] },
      { id: "boilingPot", name: "끓는 솥", w: 25, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.45 }] },
      { id: "waxMold", name: "틀 굳히기", w: 30, target: "enemyLow", fx: [{ op: "shield", stat: "def", k: 5 }] },
    ] },
  waxDoll: { name: "밀랍 인형", summon: true, hp: 1, atk: 0, def: 0, mag: 0, acts: [],
    passiveName: "밀랍", passiveDesc: "본뜬 악마의 첫 행동만 쓰며 주는 피해가 40% 적다. 위세가 없고 화상에 걸리면 녹는다" },
});

// 5막 엘리트. 주운 재는 할인 전 비용을 쓰고, 겨누기부터 심판까지는 추첨하지 않는다.
const COURT_ASH = {
  limit: 3, first: { type: "attack", cost: 20 },
  attack: { base: 0.7, perCost: 0.04, max: 2 },
  defense: { op: "shield", stat: "def", k: 8 },
  skill: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.4 }, { op: "soot", n: 2 }],
};
Object.assign(GAME_ENEMIES, {
  redChancellor: { name: "붉은 재상", elite: true, hp: 92, atk: 20, def: 6, mag: 0, authority: 3,
    passiveName: "명", passiveDesc: "어명으로 다른 악마 하나가 이번 턴의 행동을 한 번 더 한다. 움직일 수 있는 맨 앞 악마부터 고른다. 모두 무릎을 꿇으면 명은 헛된다. 홀로 남으면 직접 칼을 든다",
    acts: [
      { id: "courtOrder", name: "어명", w: 55, target: "self", kind: "buff", fx: [{ op: "courtOrder" }] },
      { id: "redSeal", name: "붉은 인장", w: 25, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 0.9 }, { op: "status", key: "brand", n: 1 }] },
      { id: "urge", name: "재촉", w: 20, target: "enemyAll", fx: [{ op: "shield", stat: "def", k: 3 }, { op: "status", key: "rage", n: 1 }] },
    ],
    soloActs: [
      { id: "redBlade", name: "붉은 칼", w: 55, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.5 }] },
      { id: "fell", name: "베어 넘기기", w: 45, target: "allyAll", fx: [{ op: "dmg", stat: "atk", k: 0.6 }] },
    ] },
  burningScribe: { name: "불타는 서기관", elite: true, hp: 90, atk: 0, def: 4, mag: 15, authority: 3,
    passiveName: "주운 재", passiveDesc: "비용 20인 공격 카드로 시작한다. 그을음으로 재가 된 카드를 3장까지 줍고 넘치면 가장 오래된 것을 버린다. 되읽기는 맨 앞 카드를 한 번 쓴다. 빈손이면 되읽지 않는다",
    acts: [
      { id: "reread", name: "되읽기", w: 46, target: "self", kind: "attack", fx: [{ op: "reread" }] },
      { id: "emberCopy", name: "불씨 필사", w: 31, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.35 }, { op: "soot", n: 1 }] },
      { id: "underline", name: "붉은 밑줄", w: 23, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1 }, { op: "soot", n: 1 }] },
    ] },
  throneSword: { name: "옥좌의 검", elite: true, hp: 105, atk: 17, def: 14, mag: 0, authority: 4,
    passiveName: "세 걸음", passiveDesc: "겨누기, 높이 들기, 옥좌의 심판을 반복한다. 무릎을 꿇으면 칼을 놓친다. 시종이 일으켜도 다음 행동은 겨누기다",
    acts: [
      { id: "swordAim", name: "겨누기", w: 0, step: 1, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 0.9 }] },
      { id: "swordLift", name: "높이 들기", w: 0, step: 2, target: "self", kind: "charge", fx: [{ op: "shield", stat: "def", k: 2 }] },
      { id: "throneJudgment", name: "옥좌의 심판", w: 0, step: 3, target: "allyAll", telegraph: true, fx: [{ op: "dmg", stat: "atk", k: 1.1 }] },
    ] },
});
