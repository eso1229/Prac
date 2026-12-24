// 3막 적 (3막 구현 1번~, content/enemies-act3.md). 스탯은 막 보정 전 값 (보정은 data/encounters.js). 적는 법은 data/game_enemies.js
// 3막 장치 (규칙은 js/engine/frost.js, 수치는 data/game_status.js): 얼음 껍질 iceShell · 서리 frost · 벼린 얼음 honed · 아군 빙결을 쓰는 행동
//   startStatus { iceShell: 3 }  껍질을 두르고 시작   passive.coldHide { per, max }  아군 빙결 1스택마다 공격으로 받는 피해 -per% (최대 max)
//   passive.aim 'frozen'  빙결이 가장 많은 아군   passive.ignoreTaunt  도발에 끌리지 않는다   passive.warmth n  아군이 남긴 언 카드 1장마다 방어막 n
//   행동의 prefer { p, need } = 고를 때 조건이 맞으면 확률표보다 먼저 p의 확률로 고른다 (공개한 뒤에는 조건이 깨져도 그대로 한다). aim 'frozen' = 고를 때 빙결이 가장 많은 아군을 예고, hold = 예고한 대상의 그 상태가 이번 턴에 줄지 않는다
//   효과의 ifHas { key, n } 대상에게 그 상태가 n 이상일 때만, plusHas 'freeze' 이미 걸려 있으면 +1, shieldMul 2 방어막을 두 배로 깎는다, inhale { key, n, heal } 아군 전원의 상태를 줄이고 줄인 스택마다 최대 체력의 heal만큼 회복
Object.assign(GAME_ENEMIES, {
  frostWarden: { name: "서리 껍질 파수꾼", hp: 85, atk: 14, def: 12, mag: 0, startStatus: { iceShell: 3 },
    passive: { displaced: { front: false, pct: 30 } }, passiveName: "얼음 갑옷", passiveDesc: "얼음 껍질 3겹을 두르고 나온다. 이번 턴 자리를 옮겨 2~4열에 서면 주는 피해가 30% 줄어든다",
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
    passive: { displaced: { front: true, pct: 30 }, ignoreTaunt: true }, passiveName: "높은 곳", passiveDesc: "도발에 끌리지 않는다. 이번 턴 자리를 옮겨 1열에 서면 주는 피해가 30% 줄어든다",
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
    passive: { stageFront: 20 }, passiveName: "깨지는 끌", passiveDesc: "1열에서 받는 피해가 20% 늘어난다",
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

// ---- 3막 엘리트 3종 + 소환체 (3막 구현 2번, content/enemies-act3-elite.md) ----
//   passive.sleep { turns, rage }  얼어 있다가 turns번째 적 턴에 스스로 깨어난다(격앙 rage턴). 그 전에 껍질이 모두 깨지면 깨어나고 그 턴에는 움직이지 못한다 (행동 iceStance)
//   passive.poise 50  아군 턴 동안 체력을 잃지 않으면 주는 피해 +%   passive.snow { start, gain, max, pct }  눈발: 적 턴 끝마다 +gain, 공격에 맞을 때마다 -1, 1마다 주는 피해 +pct%
//   passive.catcher { below, shell }  다른 적의 체력이 처음 below 아래로 내려가면 껍질 shell겹   passive.kidRage n  자기 소환체가 아군의 공격에 쓰러지면 격앙 n턴
Object.assign(GAME_ENEMIES, {
  frozenCaptain: { name: "얼어붙은 근위대장", elite: true, hp: 125, atk: 17, def: 14, mag: 0, startStatus: { iceShell: 3 },
    passive: { sleep: { turns: 2, rage: 3 }, poise: 50 }, passiveName: "흐트러짐 없이",
    passiveDesc: "얼어 있는 채로 나온다. 껍질을 모두 깨면 깨어나고 그 턴에는 움직이지 못한다. 두 번째 적 턴까지 깨지 못하면 스스로 깨어나 격앙 3턴을 얻는다. 깨어난 뒤에는 아군 턴 동안 체력을 잃지 않으면 주는 피해가 50% 늘어난다",
    acts: [
      { id: "iceStance", name: "언 자세", w: 0, target: "none", kind: "charge", fx: [] },
      { id: "guardSpear", name: "근위의 창", w: 45, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.0 }, { op: "status", key: "freeze", n: 1 }] },
      { id: "paradeMarch", name: "의장 행진", w: 25, target: "allyFront2", fx: [{ op: "dmg", stat: "atk", k: 0.9 }] },
      { id: "holdDoor", name: "문 앞에 서기", w: 30, target: "self", kind: "defense", fx: [{ op: "shield", stat: "def", k: 3 }, { op: "status", key: "taunt", n: 1 }] },
    ] },
  blizzardHunter: { name: "눈보라 사냥꾼", elite: true, hp: 90, atk: 14, def: 4, mag: 0,
    passive: { snow: { start: 2, gain: 2, max: 5, pct: 10 } }, passiveName: "눈발",
    passiveDesc: "눈발 1마다 주는 피해가 10% 늘어난다. 눈발은 적 턴이 끝날 때마다 2씩 쌓이고 (최대 5), 공격에 한 번 맞을 때마다 1씩 흩어진다",
    acts: [
      { id: "snowArrow", name: "눈 화살", w: 40, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 0.9 }, { op: "status", key: "freeze", n: 1 }] },
      { id: "flurry", name: "휘몰아치기", w: 35, target: "none", kind: "attack", fx: [{ op: "dmg", stat: "atk", k: 0.32, randomHits: 4 }] },
      { id: "callSnow", name: "눈 부르기", w: 25, target: "allyAll", fx: [{ op: "dmg", stat: "atk", k: 0.3 }, { op: "status", key: "freeze", n: 1 }] },
    ] },
  frostMidwife: { name: "서리 산파", elite: true, hp: 90, atk: 0, def: 4, mag: 15,
    passive: { catcher: { below: 0.4, shell: 2 }, kidRage: 1, onDeath: [{ op: "killSummons" }] }, passiveName: "받아 내는 손",
    passiveDesc: "다른 적의 체력이 처음 40% 아래로 내려가면 그 적에게 얼음 껍질 2겹을 입힌다. 불러낸 아이가 아군의 공격에 쓰러질 때마다 격앙 1턴을 얻는다. 산파가 쓰러지면 아이도 모두 녹는다",
    acts: [
      { id: "deliver", name: "받아 내기", w: 35, target: "none", kind: "summon", limit: 3, need: { slot: true, maxSummons: 2 }, alt: "cutCord", fx: [{ op: "summon", key: "frostChild" }] },
      { id: "cutCord", name: "탯줄 끊기", w: 40, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.9 }, { op: "status", key: "freeze", n: 1 }] },
      { id: "firstBreath", name: "첫 숨", w: 25, target: "enemyAll", kind: "defense", fx: [{ op: "heal", stat: "maxHp", k: 0.08 }] },
    ] },
  frostChild: { name: "서리 아이", summon: true, hp: 45, atk: 20, def: 0, mag: 0,
    acts: [
      { id: "whimper", name: "칭얼거림", w: 60, target: "allyAll", kind: "debuff", fx: [{ op: "status", key: "freeze", n: 1 }] },
      { id: "cling", name: "매달리기", w: 40, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.0 }, { op: "status", key: "freeze", n: 1 }] },
    ] },
});
