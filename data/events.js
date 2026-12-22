// 이벤트 (구현 42번~, content/events.md). 규칙은 js/runevent.js(이벤트 진행)·js/engine/mark.js(각인). 수치는 여기서만 고친다
const EVENT_CONFIG = {
  w: { common: 1, act: 1.5, series: 1.5, repeat: 1.5 }, // 뽑는 가중치: 공통 1, 막 고유 1.5, 시리즈 1편 1.5, 강화·제거형 반복 이벤트 1.5 (이벤트에 w가 있으면 그 값)
  emptyFood: 1,                                          // 풀이 비면 빈 방: 식량 +1
  upChance: 0.6, upCurse: 0.3, upCurseKey: "dryWound", upCurseDur: 2, // 무료 강화: 성공 60%, 실패의 30%는 그 대원에게 저주 "마른 상처" 2전투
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
// 선택지: { label, cost?: { gold, food }, need?: { members, gold, food, inv, up, gearUp, forge }, fx: [결과], roll?: [{ w, fx, text }] (도박: 결과를 숨긴다),
//   pick?: 'member' (대원 1명, pickNeed: 'up'|'ess'로 고를 수 있는 대원을 좁힌다) | { ess: 'equipped'|'inv'|'any', up?: true, n? } (정수 n개, 장착 정수를 고르면 그 대원이 '고른 대원') | { gear: true, up?: true } (장비 1개),
//   text?: 결과 글, go?: 이어지는 장면, leave?: true (떠난다), hint?: 결과 미리보기 글(없으면 fx로 만든다) }
// 결과(fx)의 op (js/runevent.js):
//   gold { n } / food { n } (0 아래로 내려가지 않는다) / foodPct { k, min } 식량 k 비율 잃기
//   hurt { who, k } 최대 체력 × k 피해 (체력 1은 남는다) / heal { who, k } / maxHp { who, k } 최대 체력 영구 ± (현재 체력도 함께, 최소 1)
//   mark { who, key, dur } 각인 (dur = 전투 수 | 'act' 막 끝까지 | 'perm' 영구)
//   essPick { n, group: 'common'|'monster', grades? } 정수 n개 중 1개 고르기 (보상 창) / essGain { key | group, grades? } 정수 1개 보유 칸으로
//   loseEss { from: 'any'|'inv'|'equipped' } 무작위 정수 1개 잃기 / gear { n } 공용 장비 n개 (그 막 상자 등급) / relic {} 유물 1개 (상자 등급)
//   battle { pool: 'two'|'three', win?: 이긴 뒤 장면, fx?: 이기면 더하는 결과 } 이벤트 전투 (보상은 일반 전투와 같다)
//   town { key, n } 다음 마을에 남는 표시 (47번~ 마을에서 쓴다: tavernCut = 선술집 매물 1명 영입가 -n%, brother = 용병의 동생)
//   up { target: 'pick'|'random', n?, sure? } 정수 강화 (pick = 고른 정수, random = 고른 대원(없으면 파티)의 강화할 수 있는 장착 정수 n개. sure가 없으면 60%, 실패의 30%는 저주)
//   gearUp { sure? } 고른 장비 강화 (같은 확률) / remove { all? } 고른 정수(all = 고른 대원의 장착 정수 전부)를 잃는다
//   better { gold, legendGold } 이번 선택에서 잃은 정수 중 높은 등급보다 한 등급 높은 공용 정수 + 골드 (레전더리를 잃었으면 레전더리 + legendGold)
//   offer { n } 장비 n개를 보여 주고 1개 고르기 (다음 장면) / gearKey { key } 그 장비
//   who = 'pick'(고른 대원) | 'random'(무작위 살아 있는 대원) | 'all'(살아 있는 대원 전원)
const GAME_EVENTS = {
  // ---- 공통 이벤트 1~11 (구현 43번, content/events-common.md) ----
  forge: { name: "꺼지지 않은 화덕", tone: "good", pool: "common", repeat: 3, need: { forge: true },
    text: "무너진 대장간. 화덕에 아직 불씨가 있다. 모루 위에 망치가 놓여 있다.",
    choices: [
      { label: "정수를 벼린다", pick: { ess: "equipped", up: true }, fx: [{ op: "up", target: "pick" }], hint: "고른 장착 정수 강화 (실패할 수 있다)", text: "망치 소리가 무너진 벽에 울린다." },
      { label: "장비를 벼린다", pick: { gear: true, up: true }, fx: [{ op: "gearUp" }], hint: "고른 장비 강화 (실패할 수 있다)", text: "쇠가 붉게 달아오른다." },
      { label: "떠난다", leave: true },
    ] },
  bloodAltar: { name: "피의 제단", tone: "zero", pool: "common", repeat: 3,
    text: "검게 굳은 제단. 피를 바치면 무언가 대답한다고 적혀 있다.",
    choices: [
      { label: "피를 바친다", pick: "member", pickNeed: "up", fx: [{ op: "maxHp", who: "pick", k: -0.1 }, { op: "up", target: "random", sure: true }, { op: "mark", who: "pick", key: "keenWill", dur: 3 }],
        hint: "고른 대원 최대 체력 -10%, 그 대원의 정수 1개 강화 확정, 축복 날 선 의지 3전투", text: "제단이 피를 마신다. 정수가 뜨거워진다." },
      { label: "금을 바친다", cost: { gold: 60 }, pick: "member", fx: [{ op: "mark", who: "pick", key: "steelSkin", dur: 3 }], text: "금이 녹아 피부에 스민다." },
      { label: "떠난다", leave: true },
    ] },
  deadTrader: { name: "망자의 거래상", tone: "zero", pool: "common", repeat: 2, need: { ess: "any" },
    text: "얼굴 없는 상인. \"가진 것 하나. 더 나은 것 하나.\"",
    choices: [
      { label: "맡긴다", fx: [{ op: "loseEss", from: "any" }, { op: "better", gold: 40, legendGold: 120 }], hint: "무작위 정수 1개를 잃는다 → 한 등급 높은 공용 정수 + 골드 40", text: "상인이 정수를 삼킨다. 손바닥에 다른 것이 놓인다." },
      { label: "고른다", cost: { gold: 50 }, pick: { ess: "any" }, fx: [{ op: "remove" }, { op: "better", gold: 40, legendGold: 120 }], hint: "고른 정수를 잃는다 → 한 등급 높은 공용 정수 + 골드 40", text: "상인이 고개를 끄덕인다." },
      { label: "떠난다", leave: true },
    ] },
  chainArena: { name: "사슬의 투기장", tone: "zero", pool: "common",
    text: "원형 구덩이. 위에서 해골들이 박수를 친다. \"둘을 이기면 상을 준다.\"",
    choices: [
      { label: "도전한다", fx: [{ op: "battle", pool: "two", win: "won1" }], hint: "전투 (이기면 한 번 더 싸울 수 있다)" },
      { label: "떠난다", leave: true },
    ],
    pages: {
      won1: { text: "해골들이 뼈를 두드린다. 사슬이 한 번 더 내려온다.", choices: [
        { label: "그만둔다", fx: [{ op: "gold", n: 40 }], text: "해골 하나가 금화를 던진다." },
        { label: "한 번 더 싸운다", fx: [{ op: "battle", pool: "three", fx: [{ op: "essGain", group: "monster" }, { op: "gold", n: 60 }] }], hint: "더 센 전투 (사이에 회복 없음). 이기면 몬스터 정수 1개 + 골드 60" },
      ] },
    } },
  floodedChapel: { name: "물에 잠긴 기도실", tone: "zero", pool: "common",
    text: "무릎까지 물이 찼다. 바닥 어딘가에서 금속이 반짝인다.",
    choices: [
      { label: "손을 넣어 찾는다", roll: [
        { w: 50, fx: [{ op: "gear", n: 1 }], text: "녹슨 상자가 손에 걸린다." },
        { w: 30, fx: [{ op: "gold", n: 60 }], text: "물속에서 금화 주머니를 건졌다." },
        { w: 20, fx: [{ op: "hurt", who: "random", k: 0.2 }, { op: "mark", who: "random", key: "plague", dur: 3 }], text: "차가운 손이 손목을 잡아당긴다." },
      ] },
      { label: "기도한다", fx: [{ op: "heal", who: "all", k: 0.15 }], text: "물소리가 잦아든다. 숨이 고르다." },
      { label: "떠난다", leave: true },
    ] },
  starvingPilgrims: { name: "굶주린 순례자들", tone: "bad", pool: "common",
    text: "뼈만 남은 사람 셋. 살아 있다. 식량 꾸러미를 본다.",
    choices: [
      { label: "나눠 준다", cost: { food: 3 }, pick: "member", fx: [{ op: "mark", who: "pick", key: "clearMind", dur: "act" }, { op: "town", key: "tavernCut", n: 30 }],
        hint: "고른 대원 축복 맑은 정신 막 끝까지, 다음 마을 선술집 매물 1명 영입가 -30%", text: "한 사람이 손을 모은다. \"마을에 가면 내 이름을 대라.\"" },
      { label: "쫓아낸다", fx: [{ op: "mark", who: "random", key: "hungerMark", dur: 3 }], text: "뒤에서 낮은 저주가 들린다." },
      { label: "빼앗는다", fx: [{ op: "gold", n: 30 }, { op: "mark", who: "random", key: "graveGrudge", dur: "act" }], text: "꾸러미 바닥에 동전이 있었다. 누군가 오래 노려본다." },
    ] },
  armory: { name: "잊힌 무기고", tone: "good", pool: "common",
    text: "잠긴 무기고. 자물쇠는 녹아 있다. 선반 셋이 비어 있지 않다.",
    choices: [
      { label: "고른다", fx: [{ op: "offer", n: 3 }], hint: "장비 3개 중 1개" },
      { label: "다 챙긴다", cost: { food: 2 }, fx: [{ op: "gear", n: 3 }], hint: "장비 3개 (보유 칸이 차면 두고 간다)", text: "짐이 무거워졌다." },
      { label: "떠난다", leave: true },
    ] },
  brokenMirror: { name: "깨진 거울", tone: "bad", pool: "common",
    text: "복도 끝의 거울. 비친 얼굴 하나가 웃는다. 대원은 웃지 않았다.",
    choices: [
      { label: "거울을 깬다", fx: [{ op: "hurt", who: "random", k: 0.2 }, { op: "mark", who: "random", key: "dimEyes", dur: 2 }], hint: "비친 대원(무작위) 피해 최대 체력의 20%, 저주 흐린 눈 2전투", text: "유리가 손을 벤다. 웃음소리가 멎지 않는다." },
      { label: "눈을 맞춘다", fx: [{ op: "mark", who: "random", key: "frailty", dur: "act" }, { op: "mark", who: "random", key: "keenWill", dur: "act" }], hint: "비친 대원(무작위) 저주 쇠약 + 축복 날 선 의지, 막 끝까지", text: "거울 속 얼굴이 먼저 눈을 돌린다." },
    ] },
  essEcho: { name: "정수의 메아리", tone: "zero", pool: "common", repeat: 2, need: { inv: 1 },
    text: "두 정수가 서로를 부른다. 하나가 되고 싶어 한다.",
    choices: [
      { label: "섞는다", pick: { ess: "inv", n: 2 }, fx: [{ op: "remove" }, { op: "better" }], hint: "보유 정수 2개를 잃는다 → 둘 중 높은 등급보다 한 등급 높은 공용 정수", text: "두 빛이 엉켜 하나가 된다." },
      { label: "하나를 바친다", need: { up: true }, pick: { ess: "inv" }, fx: [{ op: "remove" }], go: "offerUp", hint: "보유 정수 1개를 잃는다 → 장착 정수 1개 강화 확정", text: "정수가 흩어지며 다른 정수로 스며든다." },
      { label: "떠난다", leave: true },
    ],
    pages: {
      offerUp: { text: "흩어진 빛이 갈 곳을 찾는다.", choices: [
        { label: "강화할 정수를 고른다", pick: { ess: "equipped", up: true }, fx: [{ op: "up", target: "pick", sure: true }], hint: "고른 장착 정수 강화 확정" },
      ] },
    } },
  mercenaryRelic: { name: "쓰러진 용병의 유품", tone: "good", pool: "common",
    text: "벽에 기댄 시체. 용병 표식. 손에 편지를 쥐고 있다.",
    choices: [
      { label: "유품을 챙긴다", fx: [{ op: "gold", n: 50 }, { op: "essGain", group: "common", grades: [60, 40, 0, 0] }], hint: "골드 +50, 공용 정수 1개 (일반·희귀)", text: "주머니에 동전과 정수 하나." },
      { label: "편지를 전한다고 약속한다", fx: [{ op: "town", key: "brother" }], hint: "다음 마을 선술집에 그의 동생이 나온다 (정수 2개, 1개는 에픽, 영입가 -50%)", text: "편지에 마을 이름이 적혀 있다." },
      { label: "떠난다", leave: true },
    ] },
  plaguePit: { name: "역병 구덩이", tone: "bad", pool: "common",
    text: "발밑이 꺼진다. 시체 더미 위로 떨어졌다. 공기가 썩었다.",
    choices: [
      { label: "식량으로 입을 막는다", cost: { food: 3 }, fx: [], hint: "피해 없음", text: "식량을 버리고 빠져나왔다." },
      { label: "그대로 빠져나온다", fx: [{ op: "mark", who: "all", key: "plague", dur: 3 }], text: "모두 기침을 한다." },
      { label: "한 명이 동료를 밀어 올린다", need: { members: 2 }, pick: "member", fx: [{ op: "mark", who: "pick", key: "plague", dur: "act" }, { op: "maxHp", who: "pick", k: -0.05 }], text: "한 사람만 시체 사이에 오래 남았다." },
    ] },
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
