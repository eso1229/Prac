// 3막 적 (3막 구현 1번~, content/enemies-act3.md). 스탯은 막 보정 전 값 (보정은 data/encounters.js). 적는 법은 data/game_enemies.js
// 3막 장치 (규칙은 js/engine/frost.js, 수치는 data/game_status.js): 얼음 껍질 iceShell · 서리 frost · 벼린 얼음 honed · 아군 빙결을 쓰는 행동
//   startStatus { iceShell: 3 }  껍질을 두르고 시작   passive.coldHide { per, max }  아군 빙결 1스택마다 공격으로 받는 피해 -per% (최대 max)
//   passive.aim 'frozen'  빙결이 가장 많은 아군   passive.ignoreTaunt  도발에 끌리지 않는다   passive.warmth n  아군이 남긴 언 카드 1장마다 방어막 n
//   행동의 prefer { p, need } = 고를 때 조건이 맞으면 확률표보다 먼저 p의 확률로 고른다 (공개한 뒤에는 조건이 깨져도 그대로 한다). aim 'frozen' = 고를 때 빙결이 가장 많은 아군을 예고, hold = 예고한 대상의 그 상태가 이번 턴에 줄지 않는다
//   효과의 ifHas { key, n } 대상에게 그 상태가 n 이상일 때만, plusHas 'freeze' 이미 걸려 있으면 +1, shieldMul 2 방어막을 두 배로 깎는다, inhale { key, n, heal } 아군 전원의 상태를 줄이고 줄인 스택마다 최대 체력의 heal만큼 회복
Object.assign(GAME_ENEMIES, {
  frostWarden: { name: "서리 껍질 파수꾼", hp: 85, atk: 14, def: 12, mag: 0, startStatus: { iceShell: 3 },
    passiveName: "얼음 갑옷", passiveDesc: "얼음 껍질 3겹을 두르고 나온다",
    acts: [
      { id: "brace", name: "버티고 서기", w: 35, target: "self", kind: "defense", fx: [{ op: "status", key: "iceShell", n: 2 }, { op: "status", key: "taunt", n: 2 }] },
      { id: "shieldBash", name: "방패 박기", w: 45, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.1 }, { op: "status", key: "freeze", n: 1 }] },
      { id: "iceShards", name: "얼음 파편", w: 20, target: "allyAll", fx: [{ op: "dmg", stat: "atk", k: 0.5 }] },
    ] },
  iceGorger: { name: "얼음 삼킨 거수", hp: 115, atk: 13, def: 0, mag: 0,
    passive: { coldHide: { per: 4, max: 40 } }, passiveName: "한기 가죽", passiveDesc: "아군에게 걸린 빙결 1스택마다 공격으로 받는 피해가 4% 줄어든다 (최대 40%)",
    acts: [
      { id: "stomp", name: "짓밟기", w: 45, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.2 }] },
      { id: "coldHowl", name: "찬 울음", w: 30, target: "allyFront2", fx: [{ op: "dmg", stat: "atk", k: 0.6 }, { op: "status", key: "freeze", n: 1 }] },
      { id: "inhale", name: "들이마시기", w: 25, target: "allyAll", kind: "buff", need: { foeStatus: { key: "freeze", n: 1 } }, alt: "stomp", fx: [{ op: "inhale", key: "freeze", n: 1, heal: 0.03 }] },
    ] },
  snowHound: { name: "눈밭의 사냥개", hp: 60, atk: 15, def: 3, mag: 0,
    passive: { aim: "frozen" }, passiveName: "언 냄새", passiveDesc: "빙결이 가장 많이 쌓인 아군을 노린다",
    acts: [
      { id: "tear", name: "물어뜯기", w: 50, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 0.6, hits: 2 }] },
      { id: "pounce", name: "덮치기", w: 30, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.2 }, { op: "status", key: "fracture", n: 1, ifHas: { key: "freeze", n: 2 } }] },
      { id: "howl", name: "울부짖기", w: 20, target: "enemyAll", fx: [{ op: "status", key: "rage", n: 1 }] },
    ] },
  glacierButcher: { name: "빙하 도살자", hp: 72, atk: 16, def: 6, mag: 0,
    passiveName: "언 살점", passiveDesc: "빙결이 2스택 이상 쌓인 아군이 있으면 대개 그 아군을 노려 깨뜨리기를 준비한다. 노리는 동안에는 그 아군의 빙결이 줄지 않는다",
    acts: [
      { id: "saw", name: "톱질", w: 65, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.1 }] },
      { id: "iceHook", name: "얼음 갈고리", w: 35, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 0.6 }, { op: "status", key: "freeze", n: 2 }] },
      { id: "shatter", name: "깨뜨리기", w: 0, prefer: { p: 0.7, need: { foeStatus: { key: "freeze", n: 2 } } }, target: "ally", telegraph: true, aim: "frozen", hold: "freeze",
        fx: [{ op: "dmg", stat: "atk", k: 0.8, perStatus: { key: "freeze", k: 0.3 } }, { op: "cure", key: "freeze" }] },
    ] },
  icicleThrower: { name: "고드름 투척꾼", hp: 42, atk: 15, def: 0, mag: 0,
    passive: { ignoreTaunt: true }, passiveName: "높은 곳", passiveDesc: "도발에 끌리지 않는다",
    acts: [
      { id: "icicle", name: "고드름 투척", w: 50, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.0 }] },
      { id: "splitIcicle", name: "쪼개지는 고드름", w: 30, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 0.8 }, { op: "dmg", stat: "atk", k: 0.4, to: "sides" }] },
      { id: "iceAwl", name: "얼음 송곳", w: 20, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 0.8, shieldMul: 2 }] },
    ] },
  frostBreath: { name: "서리 숨결", hp: 40, atk: 0, def: 0, mag: 14,
    acts: [
      { id: "coldPuff", name: "찬 입김", w: 45, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.4 }, { op: "status", key: "freeze", n: 1 }] },
      { id: "rime", name: "서릿발", w: 35, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.1 }, { op: "status", key: "freeze", n: 1 }] },
      { id: "coldSnap", name: "한파", w: 20, target: "allyAll", kind: "debuff", fx: [{ op: "status", key: "freeze", n: 1, plusHas: "freeze" }] },
    ] },
  iceCarver: { name: "얼음 세공사", hp: 46, atk: 4, def: 0, mag: 13,
    acts: [
      { id: "coat", name: "껍질 입히기", w: 40, target: "enemyThin", kind: "defense", fx: [{ op: "status", key: "iceShell", n: 2 }] },
      { id: "trim", name: "다듬기", w: 35, target: "enemyLow", kind: "defense", fx: [{ op: "heal", stat: "mag", k: 1.3 }] },
      { id: "hone", name: "날 벼리기", w: 25, target: "enemyAll", fx: [{ op: "status", key: "honed", n: 1 }] },
    ] },
  breathThief: { name: "입김 도둑", hp: 44, atk: 4, def: 0, mag: 13,
    passive: { warmth: 8 }, passiveName: "온기 도둑", passiveDesc: "아군이 언 카드를 쓰지 않고 턴을 끝내면, 남은 언 카드 1장마다 방어막 8을 얻는다",
    acts: [
      { id: "stealBreath", name: "입김 뺏기", w: 40, target: "allyAll", kind: "debuff", fx: [{ op: "status", key: "frost", n: 2 }] },
      { id: "coldTouch", name: "언 손길", w: 35, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.8 }, { op: "status", key: "weak", n: 1 }] },
      { id: "smother", name: "숨 막기", w: 25, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.5 }] },
    ] },
});
