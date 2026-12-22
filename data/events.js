// 이벤트 (구현 42번~, content/events.md). 규칙은 js/runevent.js(이벤트 진행)·js/engine/mark.js(각인). 수치는 여기서만 고친다
const EVENT_CONFIG = {
  w: { common: 1, act: 1.5, series: 1.5, repeat: 1.5 }, // 뽑는 가중치: 공통 1, 막 고유 1.5, 시리즈 1편 1.5, 강화·제거형 반복 이벤트 1.5 (이벤트에 w가 있으면 그 값)
  emptyFood: 1,                                          // 풀이 비면 빈 방: 식량 +1
  upChance: 0.6, upCurse: 0.3,                           // 무료 강화: 성공 60%, 실패의 30%는 저주 (44번에서 정수 강화와 연결)
};

// 각인 (events.md "각인"): 대원 1명에게 붙고 런 동안 남는다. type = bless(축복) | curse(저주)
// fx: dmgIn/dmgOut/healIn = % 증감, maxHp = 최대 체력 × k (붙일 때 정해진 양을 더하고, 사라질 때 뺀다), startShield = 전투 시작 방어막 DEF × k,
//     startPoison = 전투 시작 중독 최대 체력 × k, hand1 = 첫 턴 손패 ±n, scout = 탐색 성공 확률 +%p, hunger = 방에 들어갈 때 식량 +n
const MARK_CONFIG = { max: 4 }; // 대원당 최대 4개. 같은 각인은 더 긴 지속만 남는다
const MARK_DATA = {
  steelSkin: { name: "강철 피부", type: "bless", fx: { dmgIn: -10 }, desc: "받는 피해 -10%" },
  bloodWard: { name: "피의 가호", type: "bless", fx: { maxHp: 0.15 }, desc: "최대 체력 +15%" },
  company: { name: "동행", type: "bless", fx: { startShield: 1.5 }, desc: "전투 시작 때 방어막 DEF×1.5" },
  keenWill: { name: "날 선 의지", type: "bless", fx: { dmgOut: 10 }, desc: "주는 피해 +10%" },
  clearMind: { name: "맑은 정신", type: "bless", fx: { hand1: 1 }, desc: "살아 있으면 전투 첫 턴 손패 +1" },
  pathfinder: { name: "길잡이", type: "bless", fx: { scout: 10 }, desc: "살아 있으면 탐색 성공 확률 +10%p" },
  graveGrudge: { name: "무덤의 원한", type: "curse", fx: { dmgIn: 10 }, desc: "받는 피해 +10%" },
  frailty: { name: "쇠약", type: "curse", fx: { maxHp: -0.15 }, desc: "최대 체력 -15% (체력은 최소 1)" },
  plague: { name: "역병", type: "curse", fx: { startPoison: 0.03 }, desc: "전투 시작 때 중독 (최대 체력의 3%)" },
  dimEyes: { name: "흐린 눈", type: "curse", fx: { hand1: -1 }, desc: "살아 있으면 전투 첫 턴 손패 -1" },
  hungerMark: { name: "허기", type: "curse", fx: { hunger: 1 }, desc: "방에 들어갈 때 식량 1개를 더 쓴다" },
  dryWound: { name: "마른 상처", type: "curse", fx: { healIn: -50 }, desc: "받는 회복 -50%" },
};

// 이벤트 하나: { name, tone: good|bad|zero, pool: 'common' | 막 번호 | 'series', repeat?: 최대 횟수, w?: 가중치, dev?: 개발용(풀에 안 나옴),
//   need?: { members, food, gold, ess: 'any'|'inv'|'equipped' } 나오는 조건, text: 상황, choices: [선택지], pages?: { 이름: { text, choices } } 이어지는 장면 }
// "떠난다"가 없으면 함정형이다 (choices에 leave: true인 선택지가 없다).
// 선택지: { label, cost?: { gold, food }, need?: { members, gold, food }, pick?: 'member' (대원 1명을 고른다), fx: [결과], roll?: [{ w, fx, text }] (도박: 결과를 숨긴다),
//   text?: 결과 글, go?: 이어지는 장면, leave?: true (떠난다), hint?: 결과 미리보기 글(없으면 fx로 만든다) }
// 결과(fx)의 op (js/runevent.js):
//   gold { n } / food { n } (0 아래로 내려가지 않는다) / foodPct { k, min } 식량 k 비율 잃기
//   hurt { who, k } 최대 체력 × k 피해 (체력 1은 남는다) / heal { who, k } / maxHp { who, k } 최대 체력 영구 ± (현재 체력도 함께, 최소 1)
//   mark { who, key, dur } 각인 (dur = 전투 수 | 'act' 막 끝까지 | 'perm' 영구)
//   essPick { n, group: 'common'|'monster', grades? } 정수 n개 중 1개 고르기 (보상 창) / essGain { key | group, grades? } 정수 1개 보유 칸으로
//   loseEss { from: 'any'|'inv'|'equipped' } 무작위 정수 1개 잃기 / gear { n } 공용 장비 n개 (그 막 상자 등급) / relic {} 유물 1개 (상자 등급)
//   battle { pool: 'two'|'three', win?: 이긴 뒤 장면, fx?: 이기면 더하는 결과 } 이벤트 전투 (보상은 일반 전투와 같다)
//   town { key, n } 다음 마을에 남는 표시 (47번~ 마을에서 쓴다)
//   who = 'pick'(고른 대원) | 'random'(무작위 살아 있는 대원) | 'all'(살아 있는 대원 전원)
const GAME_EVENTS = {
  // ---- 개발용 시험 이벤트 (구현 42번): 엔진의 결과 종류를 모두 써 본다. 풀에는 나오지 않는다 ----
  devShrine: { name: "시험: 갈림길의 제단", tone: "zero", pool: "common", dev: true,
    text: "제단 위에 접시 셋. 하나는 비었고, 하나는 금이, 하나는 피가 담겼다.",
    choices: [
      { label: "피를 바친다", pick: "member", fx: [{ op: "maxHp", who: "pick", k: -0.1 }, { op: "mark", who: "pick", key: "keenWill", dur: 3 }], text: "피가 접시를 채운다. 칼끝이 가벼워졌다." },
      { label: "금을 바친다", cost: { gold: 60 }, pick: "member", fx: [{ op: "mark", who: "pick", key: "steelSkin", dur: 3 }], text: "금이 녹아 피부에 스민다." },
      { label: "주사위를 던진다", roll: [{ w: 1, fx: [{ op: "gold", n: 150 }], text: "금화가 쏟아진다." }, { w: 1, fx: [{ op: "hurt", who: "random", k: 0.2 }, { op: "mark", who: "random", key: "plague", dur: 3 }], text: "접시가 깨지며 썩은 물이 튄다." }] },
      { label: "떠난다", leave: true },
    ] },
  devPit: { name: "시험: 무너지는 바닥", tone: "bad", pool: "common", dev: true,
    text: "발밑이 꺼진다. 시체 더미 위로 떨어졌다. 공기가 썩었다.",
    choices: [
      { label: "식량으로 입을 막는다", cost: { food: 3 }, fx: [], text: "식량을 버리고 빠져나왔다." },
      { label: "그대로 빠져나온다", fx: [{ op: "mark", who: "all", key: "plague", dur: 3 }], text: "모두 기침을 한다." },
      { label: "한 명이 동료를 밀어 올린다", need: { members: 2 }, pick: "member", fx: [{ op: "mark", who: "pick", key: "plague", dur: "act" }, { op: "maxHp", who: "pick", k: -0.05 }], text: "한 사람만 시체 사이에 오래 남았다." },
    ] },
  devArena: { name: "시험: 사슬의 구덩이", tone: "zero", pool: "common", dev: true,
    text: "원형 구덩이. 위에서 해골들이 박수를 친다. \"이기면 상을 준다.\"",
    choices: [
      { label: "도전한다", fx: [{ op: "battle", pool: "two", win: "won", fx: [{ op: "gold", n: 40 }] }] },
      { label: "떠난다", leave: true },
    ],
    pages: {
      won: { text: "해골들이 뼈를 두드린다. 구석에 상자 둘과 자루 하나.", choices: [
        { label: "상자를 연다", fx: [{ op: "gear", n: 1 }, { op: "essPick", n: 3, group: "common" }], text: "녹슨 상자 속에 무언가 있다." },
        { label: "자루를 챙긴다", fx: [{ op: "food", n: 4 }, { op: "heal", who: "all", k: 0.15 }, { op: "mark", who: "random", key: "pathfinder", dur: "act" }], text: "말린 고기와 지도 조각." },
      ] },
    } },
};
