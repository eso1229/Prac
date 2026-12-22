// 이벤트 (구현 42번~, content/events.md). 규칙은 js/runevent.js(이벤트 진행)·js/engine/mark.js(각인). 수치는 여기서만 고친다
const EVENT_CONFIG = {
  w: { common: 1, act: 1.5, series: 1.5, repeat: 1.5 }, // 뽑는 가중치: 공통 1, 막 고유 1.5, 시리즈 1편 1.5, 강화·제거형 반복 이벤트 1.5 (이벤트에 w가 있으면 그 값)
  emptyFood: 1,                                          // 풀이 비면 빈 방: 식량 +1
  bellToll: -2, ashFood: 1, penanceTurns: 2,              // (penanceTurns: 혼주의 행렬 [참회] 재의 신부가 처음 2턴 서약을 걸지 않는다)                              // 끊어지지 않는 종줄: 장송의 종 타종 -2에서 시작 / 재의 비: 이번 막 방마다 식량 +1
  sellPct: 40,                                           // 이종족 정수 사냥꾼: 정수를 팔면 상점 가격(SHOP_CONFIG.essPrice)의 40%
  upChance: 0.6, upCurse: 0.3, upCurseKey: "dryWound", upCurseDur: 2, // 무료 강화: 성공 60%, 실패의 30%는 그 대원에게 저주 "마른 상처" 2전투
};

// 시리즈 (events.md "시리즈", content/events-series.md): act = 그 막 고유(막이 바뀌면 끊긴다), cross = 막을 넘는다(한 막에 한 편).
// 시리즈 이벤트는 series: { key, part, route?: [앞 편에서 정해진 갈래] }. 1편만 뽑는 풀에 나오고, 2편부터는 다음 탐색의 보장된 방으로 나온다
const EVENT_SERIES = {
  bridal: { name: "혼주의 행렬", act: 1 },
  surveyor: { name: "측량사의 줄자", cross: true },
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
//   battle { pool: 'two'|'three', win?: 이긴 뒤 장면, fx?: 이기면 더하는 결과 } 이벤트 전투 (보상은 일반 전투와 같다). fx의 clean: true = 이 이벤트의 전투에서 아무도 체력 50% 아래로 내려가지 않았을 때만
//   town { key, n } 다음 마을에 남는 표시 (47번~ 마을에서 쓴다: tavernCut = 선술집 매물 1명 영입가 -n%, brother = 용병의 동생)
//   up { target: 'pick'|'random', n?, sure? } 정수 강화 (pick = 고른 정수, random = 고른 대원(없으면 파티)의 강화할 수 있는 장착 정수 n개. sure가 없으면 60%, 실패의 30%는 저주)
//   gearUp { sure? } 고른 장비 강화 (같은 확률) / remove { all? } 고른 정수(all = 고른 대원의 장착 정수 전부)를 잃는다
//   better { gold, legendGold } 이번 선택에서 잃은 정수 중 높은 등급보다 한 등급 높은 공용 정수 + 골드 (레전더리를 잃었으면 레전더리 + legendGold)
//   battle의 enemies: [적 키] 이벤트가 정한 적 (없으면 pool에서) / bossIf { boss, fx, else } 이번 막 보스에 따라 / flag { key } 이번 막 표시 (three, ash, bellCut, coffinCut)
//   reveal {} 다음 탐색 후보 방 모두 공개 / cure { who, all? } 저주 지우기 (all이 없으면 가장 오래 남는 1개). 조건 need.curse·pickNeed 'curse' = 저주가 있는 대원
//   offer { n } 장비 n개를 보여 주고 1개 고르기 (다음 장면) / gearKey { key } 그 장비 / up의 noCurse: 실패해도 저주 없음
//   sell {} 고른 정수를 판다 (상점 가격 × sellPct) / 선택지의 bet: 'any' = 무작위 정수 1개를 건다 → sameGrade { n } 같은 등급 공용 정수 n개, loseBet {} 건 정수를 잃는다
//   (구현 46번) series { key, route?, end? } 시리즈를 시작·이어 간다 (route = 갈래, end = 끝) / flag의 n: 값이 있는 표시, add: true면 더한다
//     (rooms 후보 방 +n, scout 탐색 +n%p, revealAct 남은 탐색 모두 공개, brideVeil 재의 신부 시작 면사포, penance 참회한 아버지)
//   piece {} 지도 조각 1개 / pieceSoon {} 다음 탐색에 조각 방이 꼭 나온다 / 선택지의 cost.key 열쇠 (data/pieces.js)
//   payBack { gold, food } 골드를 돌려준다 (모자라면 식량) / battle의 extra: n = 이번 막 일반 몬스터 n마리를 더한다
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
        { label: "한 번 더 싸운다", fx: [{ op: "battle", pool: "three", fx: [{ op: "essGain", group: "monster" }, { op: "gold", n: 60 }, { op: "essGain", key: "arena", clean: true }] }],
          hint: "더 센 전투 (사이에 회복 없음). 이기면 몬스터 정수 1개 + 골드 60. 두 번 모두 아무도 체력 50% 아래로 내려가지 않으면 투기장의 정수" },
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
      { label: "떠난다", leave: true },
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
  // ---- 공통 이벤트 12~21 (구현 44번): 도박, 정수 제거·팔기·사기, 강화, 식량 함정 ----
  skullGambler: { name: "해골 도박사", tone: "zero", pool: "common",
    text: "해골이 주사위를 굴린다. \"걸어라. 금이든, 힘이든.\"",
    choices: [
      { label: "금을 건다", cost: { gold: 50 }, roll: [{ w: 1, fx: [{ op: "gold", n: 150 }], text: "주사위가 웃는다. 금화가 쏟아진다." }, { w: 1, fx: [], text: "해골이 금화를 턱 안에 넣는다." }] },
      { label: "정수를 건다", need: { ess: "any" }, bet: "any", roll: [
        { w: 1, fx: [{ op: "sameGrade", n: 2 }], text: "해골이 손가락 뼈를 튕긴다. 정수 둘이 굴러온다." },
        { w: 1, fx: [{ op: "loseBet" }, { op: "gold", n: 60 }, { op: "mark", who: "random", key: "pathfinder", dur: "act" }], text: "정수가 해골의 눈구멍으로 사라진다. 지도 한 장과 동전이 남았다." },
      ], hint: "무작위 정수 1개를 건다. 무언가 일어난다" },
      { label: "떠난다", leave: true },
    ] },
  pyre: { name: "식지 않은 화장로", tone: "good", pool: "common", repeat: 3, need: { ess: "equipped" },
    text: "무너진 화장터. 화로가 아직 붉다. 던져 넣은 것은 재가 되어 돌아오지 않는다.",
    choices: [
      { label: "정수를 태운다", pick: { ess: "equipped" }, fx: [{ op: "remove" }, { op: "heal", who: "pick", k: 0.2 }], hint: "고른 장착 정수 제거 (기본 카드가 돌아온다), 그 대원 회복 최대 체력의 20%", text: "정수가 재가 된다. 몸이 조금 가볍다." },
      { label: "둘을 태운다", cost: { gold: 40 }, pick: { ess: "equipped", n: 2 }, fx: [{ op: "remove" }], hint: "고른 장착 정수 2개 제거", text: "불꽃이 두 번 높이 솟는다." },
      { label: "떠난다", leave: true },
    ] },
  lethe: { name: "망각의 우물", tone: "zero", pool: "common", repeat: 2,
    text: "마른 우물. 바닥에서 누군가 이름을 부른다. 대답하면 무언가를 잊는다.",
    choices: [
      { label: "이름을 버린다", pick: "member", pickNeed: "ess", fx: [{ op: "remove", all: true }, { op: "maxHp", who: "pick", k: 0.1 }, { op: "mark", who: "pick", key: "pathfinder", dur: "act" }],
        hint: "고른 대원의 장착 정수를 모두 잃는다, 최대 체력 +10%, 축복 길잡이 막 끝까지", text: "대답한 뒤로 그는 무엇을 잊었는지도 모른다." },
      { label: "물을 긷는다", fx: [{ op: "food", n: 3 }], text: "바닥에 고인 물이 의외로 맑다." },
      { label: "떠난다", leave: true },
    ] },
  essHunter: { name: "이종족 정수 사냥꾼", tone: "zero", pool: "common", repeat: 3,
    text: "가면을 쓴 이종족. 자루 속에서 무언가 꿈틀댄다. \"팔 건가, 살 건가.\"",
    choices: [
      { label: "판다", pick: { ess: "any" }, fx: [{ op: "sell" }], hint: "고른 정수를 판다 (일반 20 · 희귀 36 · 에픽 60 · 레전더리 100골드)", text: "사냥꾼이 정수를 자루에 넣고 동전을 센다." },
      { label: "산다", cost: { gold: 90 }, fx: [{ op: "essPick", n: 3, group: "monster" }], hint: "이번 막 몬스터 정수 3개 중 1개", text: "자루가 열린다. 셋이 꿈틀댄다." },
      { label: "떠난다", leave: true },
    ] },
  wanderJeweler: { name: "떠돌이 세공사", tone: "good", pool: "common", repeat: 3, need: { up: true },
    text: "등에 작은 화로를 진 노인. 정수를 손바닥에 굴려 본다. \"흠집이 있군. 다듬어 주지.\"",
    choices: [
      { label: "맡긴다", cost: { gold: 50 }, pick: { ess: "equipped", up: true }, fx: [{ op: "up", target: "pick", sure: true }], hint: "고른 장착 정수 강화 확정", text: "노인이 숨을 불어 넣는다. 정수가 맑아진다." },
      { label: "그냥 봐 달라고 한다", pick: { ess: "equipped", up: true }, fx: [{ op: "up", target: "pick", noCurse: true }], hint: "고른 장착 정수 강화 (실패할 수 있다, 실패해도 아무 일 없다)", text: "노인이 정수를 이리저리 돌려 본다." },
      { label: "떠난다", leave: true },
    ] },
  nightVigil: { name: "밤샘 수련", tone: "zero", pool: "common", repeat: 3, need: { up: true },
    text: "무너진 수도원의 수련장. 바닥에 무릎 자국이 깊다. 밤새 버티면 무언가 깨닫는다고 적혀 있다.",
    choices: [
      { label: "차분히 수련한다", cost: { food: 3 }, pick: { ess: "equipped", up: true }, fx: [{ op: "up", target: "pick", sure: true }], hint: "고른 장착 정수 강화 확정", text: "새벽이 올 때까지 아무도 말하지 않았다." },
      { label: "몰아친다", pick: "member", pickNeed: "up", fx: [{ op: "hurt", who: "pick", k: 0.25 }, { op: "up", target: "random", n: 2 }],
        hint: "고른 대원 피해 최대 체력의 25%, 그 대원의 장착 정수 2개 강화 시도 (실패할 수 있다)", text: "피가 바닥의 무릎 자국을 채운다." },
      { label: "떠난다", leave: true },
    ] },
  penanceWhip: { name: "참회의 채찍", tone: "zero", pool: "common", repeat: 3, need: { ess: "equipped" },
    text: "피 묻은 채찍이 걸린 고해소. \"버리고 싶은 것을 말하라. 그리고 맞아라.\"",
    choices: [
      { label: "채찍을 받는다", pick: { ess: "equipped" }, fx: [{ op: "hurt", who: "pick", k: 0.15 }, { op: "remove" }, { op: "mark", who: "pick", key: "steelSkin", dur: 3 }],
        hint: "고른 정수의 대원 피해 최대 체력의 15%, 그 정수 제거, 축복 강철 피부 3전투", text: "채찍 소리가 열다섯 번 울린다." },
      { label: "대신 맞을 사람을 산다", cost: { gold: 30 }, pick: { ess: "equipped" }, fx: [{ op: "remove" }], hint: "고른 장착 정수 제거", text: "누군가 대신 무릎을 꿇는다. 얼굴은 보지 않았다." },
      { label: "떠난다", leave: true },
    ] },
  rats: { name: "쥐 떼", tone: "bad", pool: "common",
    text: "밤사이 자루가 갉혔다. 쥐들이 아직 안에 있다.",
    choices: [
      { label: "쫓아낸다", fx: [{ op: "food", n: -2 }, { op: "hurt", who: "random", k: 0.1 }], hint: "식량 -2, 무작위 대원 피해 최대 체력의 10%", text: "한 마리가 손을 물고 달아났다." },
      { label: "내버려 둔다", fx: [{ op: "food", n: -4 }], text: "쥐들이 배부르게 먹고 떠났다." },
    ] },
  rottenFood: { name: "썩은 식량", tone: "bad", pool: "common",
    text: "꾸러미를 열자 곰팡내가 난다. 절반이 푸르게 변했다.",
    choices: [
      { label: "버린다", fx: [{ op: "foodPct", k: 0.3, min: 2 }], hint: "식량 -30% (최소 2)", text: "썩은 것을 골라냈다. 꾸러미가 가볍다." },
      { label: "그냥 먹는다", fx: [{ op: "mark", who: "all", key: "plague", dur: 2 }], text: "모두 말없이 씹어 삼켰다." },
    ] },
  wildDogs: { name: "굶주린 들개 떼", tone: "bad", pool: "common",
    text: "어둠 속에서 눈이 여럿 빛난다. 으르렁거림이 가까워진다. 짐에서 고기 냄새가 난다.",
    choices: [
      { label: "던져 준다", cost: { food: 4 }, fx: [], hint: "개들이 물러난다", text: "고기를 던지자 개들이 물러난다." },
      { label: "쫓아낸다", fx: [{ op: "hurt", who: "all", k: 0.1 }, { op: "food", n: -1 }], hint: "전원 피해 최대 체력의 10%, 식량 -1", text: "이빨 자국을 남기고 개들이 흩어졌다." },
    ] },
  // ---- 1막 고유 이벤트 6 (구현 45번, content/events-act1.md) ----
  bellRope: { name: "끊어지지 않는 종줄", tone: "zero", pool: 1,
    text: "무너진 종탑. 종은 없고 줄만 늘어져 있다. 줄이 혼자 흔들린다.",
    choices: [
      { label: "줄을 끊는다", pick: "member", fx: [{ op: "bossIf", boss: "funeralBell", fx: [{ op: "flag", key: "bellCut" }], else: [{ op: "gold", n: 30 }] }, { op: "mark", who: "pick", key: "dimEyes", dur: 2 }],
        hint: "이번 막 보스가 장송의 종이면 타종이 늦게 찬다, 아니면 골드 +30. 끊은 대원 저주 흐린 눈 2전투", text: "줄이 끊어지는 소리가 묘역 끝까지 간다." },
      { label: "줄을 당긴다", fx: [{ op: "flag", key: "three" }, { op: "mark", who: "all", key: "keenWill", dur: "act" }], text: "종이 없는데 종소리가 울린다. 묘역 곳곳에서 흙이 들썩인다." },
      { label: "떠난다", leave: true },
    ] },
  halfGrave: { name: "파다 만 무덤", tone: "zero", pool: 1,
    text: "깊은 구덩이. 삽이 꽂혀 있다. 바닥에서 무언가 손을 뻗는다.",
    choices: [
      { label: "내려간다", pick: "member", roll: [
        { w: 1, fx: [{ op: "hurt", who: "pick", k: 0.15 }, { op: "essGain", group: "monster" }], text: "손을 뿌리치고 바닥을 더듬었다. 식은 정수 하나." },
        { w: 1, fx: [{ op: "hurt", who: "pick", k: 0.15 }, { op: "gear", n: 1 }], text: "관 조각 사이에 쓸 만한 것이 있다." },
      ], hint: "고른 대원 피해 최대 체력의 15%. 무언가 일어난다" },
      { label: "구덩이를 메운다", fx: [{ op: "bossIf", boss: "graveDigger", fx: [{ op: "flag", key: "coffinCut" }], else: [{ op: "mark", who: "all", key: "company", dur: 2 }] }],
        hint: "이번 막 보스가 왕의 묘혈꾼이면 빈 관 1개가 적게, 아니면 전원 축복 동행 2전투", text: "흙을 덮자 아래에서 긁는 소리가 멎는다." },
      { label: "떠난다", leave: true },
    ] },
  graveRobber: { name: "도굴꾼", tone: "zero", pool: 1,
    text: "살아 있는 사내. 자루가 무겁다. \"반 나누자. 아니면 입 다물든가.\"",
    choices: [
      { label: "함께 판다", fx: [{ op: "gold", n: 80 }, { op: "gear", n: 1 }, { op: "mark", who: "all", key: "graveGrudge", dur: 3 }], text: "관 뚜껑이 열린다. 무언가 이쪽을 기억한다." },
      { label: "입막음 값을 치른다", cost: { gold: 40 }, fx: [{ op: "reveal" }], text: "사내가 흙바닥에 길을 그린다." },
      { label: "쫓아낸다", fx: [{ op: "battle", enemies: ["graveKeeper", "archer"], fx: [{ op: "gold", n: 60 }] }], hint: "전투 (무덤지기 해골 + 해골 궁수). 이기면 골드 +60", text: "사내가 도망치며 종을 친다. 무덤지기가 일어선다." },
      { label: "떠난다", leave: true },
    ] },
  keeperHut: { name: "무덤지기의 오두막", tone: "good", pool: 1,
    text: "낮은 오두막. 녹슨 방패가 문에 걸려 있다. 안은 비었고 화로는 따뜻하다.",
    choices: [
      { label: "쉬어 간다", fx: [{ op: "heal", who: "all", k: 0.25 }], text: "화로 옆에서 잠깐 눈을 붙였다." },
      { label: "방패를 가져간다", fx: [{ op: "gearKey", key: "doorShield" }], hint: "장비 문에 걸린 방패 (상체 · 희귀: 체력 +30, 방어 +3)", text: "방패를 내리자 문이 삐걱 열린다." },
      { label: "둘 다 한다", fx: [{ op: "heal", who: "all", k: 0.25 }, { op: "battle", enemies: ["graveKeeper", "graveKeeper"], fx: [{ op: "gearKey", key: "doorShield" }] }],
        hint: "전원 회복 최대 체력의 25%, 그 뒤 전투 (무덤지기 해골 2). 이기면 문에 걸린 방패", text: "쉬는 동안 주인들이 돌아왔다." },
      { label: "떠난다", leave: true },
    ] },
  confessional: { name: "시체 사제의 고해소", tone: "good", pool: 1,
    text: "칸막이 너머에서 목소리. \"죄를 말하라. 덜어 주겠다.\"",
    choices: [
      { label: "고해한다", pick: "member", pickNeed: "curse", fx: [{ op: "cure", who: "pick" }], hint: "고른 대원의 저주 1개를 지운다 (가장 오래 남는 것)", text: "목소리가 낮게 무언가를 외운다." },
      { label: "남의 죄까지 말한다", cost: { gold: 30 }, need: { curse: true }, fx: [{ op: "cure", who: "all", all: true }], text: "칸막이 너머가 오래 조용하다." },
      { label: "칸막이를 연다", fx: [{ op: "battle", enemies: ["corpsePriest", "bloated"], fx: [{ op: "essGain", key: "corpsePriest" }] }], hint: "전투 (시체 사제 + 부푼 시체). 이기면 검은 경전의 정수", text: "칸막이 뒤에 시체 사제가 앉아 있다." },
      { label: "떠난다", leave: true },
    ] },
  ashRain: { name: "재의 비", tone: "bad", pool: 1,
    text: "하늘이 잿빛으로 내려앉는다. 재가 비처럼 내린다. 숨을 쉴 때마다 목이 탄다.",
    choices: [
      { label: "천으로 덮고 버틴다", fx: [{ op: "flag", key: "ash" }], text: "천이 회색으로 무거워진다." },
      { label: "대신 맞는다", pick: "member", fx: [{ op: "mark", who: "pick", key: "frailty", dur: "act" }], hint: "고른 대원 저주 쇠약 막 끝까지, 나머지는 무사", text: "한 사람이 모두의 앞에 선다." },
      { label: "재 속을 달린다", fx: [{ op: "hurt", who: "all", k: 0.15 }], text: "숨을 참고 달렸다. 목이 아직 탄다." },
    ] },
  plaguePit: { name: "역병 구덩이", tone: "bad", pool: "common",
    text: "발밑이 꺼진다. 시체 더미 위로 떨어졌다. 공기가 썩었다.",
    choices: [
      { label: "식량으로 입을 막는다", cost: { food: 3 }, fx: [], hint: "피해 없음", text: "식량을 버리고 빠져나왔다." },
      { label: "그대로 빠져나온다", fx: [{ op: "mark", who: "all", key: "plague", dur: 3 }], text: "모두 기침을 한다." },
      { label: "한 명이 동료를 밀어 올린다", need: { members: 2 }, pick: "member", fx: [{ op: "mark", who: "pick", key: "plague", dur: "act" }, { op: "maxHp", who: "pick", k: -0.05 }], text: "한 사람만 시체 사이에 오래 남았다." },
    ] },
  // ---- 시리즈: 혼주의 행렬 (1막 고유, 구현 46번) ----
  bridal1: { name: "빈 가마", tone: "zero", pool: "series", series: { key: "bridal", part: 1 },
    text: "노인이 빈 가마를 끈다. 가마에 흰 천이 걸려 있다. 바퀴 하나가 없다.<br>\"딸을 데리러 간다. 혼례가 늦어졌다.\"<br>그의 손에 작은 등불. 꺼질 듯 흔들린다.",
    choices: [
      { label: "가마를 함께 끈다", cost: { food: 2 }, pick: "member", fx: [{ op: "mark", who: "pick", key: "company", dur: "act" }, { op: "series", key: "bridal", route: "company" }], text: "바퀴 없는 쪽을 함께 들었다. 노인은 고맙다는 말을 하지 않는다." },
      { label: "등불을 빼앗는다", fx: [{ op: "gold", n: 40 }, { op: "reveal" }, { op: "series", key: "bridal", route: "loot" }], text: "그가 말한다. \"등불이 없으면 그 애가 나를 못 찾는다.\"" },
      { label: "지나친다", leave: true },
    ] },
  bridal2a: { name: "하객들의 식탁", tone: "zero", pool: "series", series: { key: "bridal", part: 2, route: ["company"] },
    text: "긴 식탁. 상복 입은 시체들이 줄지어 앉아 있다. 접시마다 재가 담겼다.<br>하웰이 상석의 종이를 집는다. 혼서다. 맨 아래, 그의 이름과 받은 금의 액수.<br>그가 종이를 접는다. 손이 떨린다. \"...읽지 마라.\"",
    choices: [
      { label: "혼서를 태워 준다", pick: "member", fx: [{ op: "mark", who: "pick", key: "clearMind", dur: "act" }, { op: "series", key: "bridal", route: "comfort" }], text: "그의 죄를 덮었다. 그가 조용히 고개를 숙인다." },
      { label: "혼서를 소리 내어 읽는다", fx: [{ op: "series", key: "bridal", route: "penance" }, { op: "battle", enemies: ["graveKeeper", "graveKeeper", "corpsePriest"], fx: [{ op: "gold", n: 50 }] }],
        hint: "전투 (무덤지기 해골 2 + 시체 사제). 이기면 골드 +50", text: "그가 주저앉는다. 오래 운다. 그리고 일어선다. \"내가 가야겠다.\" 하객들이 소리에 깨어난다." },
    ] },
  bridal2b: { name: "등불 없는 밤", tone: "bad", pool: "series", series: { key: "bridal", part: 2, route: ["loot"] },
    text: "뒤에서 바퀴 소리가 따라온다. 바퀴 하나 없는 소리.<br>어둠 속에서 하웰이 걸어온다. 눈이 하얗게 비었다. 아직 사람인지 모르겠다.<br>\"등불... 그 애가... 못 찾는다.\"",
    choices: [
      { label: "등불을 돌려준다", fx: [{ op: "payBack", gold: 40, food: 3 }, { op: "series", key: "bridal", route: "forgive" }], hint: "골드 40을 돌려준다 (없으면 식량 3)", text: "그의 눈에 초점이 돌아온다. 아무 말 없이 등불을 받는다." },
      { label: "모른 척한다", fx: [{ op: "series", key: "bridal", route: "dead" }], hint: "아무 일도 없다 (지금은)", text: "바퀴 소리가 멀어진다. 멀어지지 않는다." },
    ] },
  bridal3a: { name: "문 앞에서", tone: "good", pool: "series", series: { key: "bridal", part: 3, route: ["comfort"] },
    text: "묘역 문 앞. 하웰이 가마를 내려놓는다. \"여기까지면 됐다. 그 애는 집을 안다.\"<br>그는 가마에 기대 앉는다. 등불이 꺼진다. 아침까지 일어나지 않는다.",
    choices: [
      { label: "배웅한다", fx: [{ op: "essGain", key: "bridalHost" }, { op: "bossIf", boss: "ashBride", fx: [{ op: "flag", key: "brideVeil", n: 1 }] }, { op: "series", key: "bridal", end: true }],
        hint: "혼주의 정수. 이번 막 보스가 재의 신부면 시작 면사포 2 → 1", text: "꺼진 등불을 가마에 걸어 두었다." },
    ] },
  bridal3b: { name: "문 앞에서", tone: "good", pool: "series", series: { key: "bridal", part: 3, route: ["forgive"] },
    text: "묘역 문 앞. 하웰이 가마를 내려놓는다. 등불을 돌려받은 뒤로 그는 마지막까지 말이 없다.<br>그는 가마에 기대 앉는다. 등불이 꺼진다. 아침까지 일어나지 않는다.",
    choices: [
      { label: "배웅한다", fx: [{ op: "essGain", key: "bridalHost" }, { op: "series", key: "bridal", end: true }], hint: "혼주의 정수", text: "그가 남긴 것을 챙겼다." },
    ] },
  bridal3c: { name: "혼례에 가는 아버지", tone: "good", pool: "series", series: { key: "bridal", part: 3, route: ["penance"] },
    text: "하웰이 혼서를 품에 넣는다. \"내가 이름을 적었다. 내가 데리러 간다.\"<br>그는 묘역 깊은 곳으로 걸어간다. 이번에는 가마를 두고 간다.",
    choices: [
      { label: "보낸다", fx: [{ op: "bossIf", boss: "ashBride", fx: [{ op: "flag", key: "penance" }, { op: "flag", key: "brideVeil", n: 0 }], else: [{ op: "essGain", key: "lateLetter" }] }, { op: "series", key: "bridal", end: true }],
        hint: "이번 막 보스가 재의 신부면 그가 딸을 붙잡는다 (면사포 0, 처음 2턴 서약 없음, 이기면 늦은 혼서의 정수). 아니면 그의 혼서와 재만 남는다 (늦은 혼서의 정수)", text: "그의 발소리가 멀어진다." },
    ] },
  bridal3d: { name: "바퀴 하나 없는 가마", tone: "bad", pool: "series", series: { key: "bridal", part: 3, route: ["dead"] },
    text: "가마가 길을 막는다. 그 위에 하웰이 앉아 있다. 이제 사람이 아니다.<br>\"혼례에... 하객이 모자라다.\"",
    choices: [
      { label: "싸운다", fx: [{ op: "series", key: "bridal", end: true }, { op: "battle", enemies: ["risenBone", "lostHost", "risenBone"], fx: [{ op: "essGain", key: "lantern" }, { op: "bossIf", boss: "ashBride", fx: [{ op: "flag", key: "brideVeil", n: 3 }] }] }],
        hint: "전투 (등불 잃은 혼주 + 되살아난 뼈 2). 이기면 꺼진 등불의 정수. 이번 막 보스가 재의 신부면 시작 면사포 +1 (3)" },
    ] },
  // ---- 시리즈: 측량사의 줄자 (막을 넘는다, 한 막에 한 편, 구현 46번) ----
  survey1: { name: "길 잃은 측량사", tone: "zero", pool: "series", series: { key: "surveyor", part: 1 },
    text: "무너진 길 끝. 여자가 쇠줄자를 감고 있다. 발목이 부었다.<br>\"길이 바뀌었다. 지도와 다르다. 지도가 틀릴 리 없는데.\"<br>그녀의 가방에 두꺼운 지도책. 모서리가 닳았다.",
    choices: [
      { label: "식량을 나눠 준다", cost: { food: 3 }, pick: "member", fx: [{ op: "mark", who: "pick", key: "pathfinder", dur: "act" }, { op: "series", key: "surveyor", route: "mate" }], text: "그녀가 말없이 받는다. 지도 한쪽을 보여 준다." },
      { label: "지도 한 장을 산다", cost: { gold: 50 }, fx: [{ op: "flag", key: "rooms", n: 1, add: true }, { op: "series", key: "surveyor", route: "trade" }], hint: "이번 막 탐색 후보 방 수 +1 (최대 4)", text: "\"값은 정확히 받는다.\"" },
      { label: "지도책을 빼앗는다", fx: [{ op: "flag", key: "scout", n: 20, add: true }, { op: "series", key: "surveyor", route: "thief" }], hint: "이번 막 탐색 성공 확률 +20%p", text: "그녀가 말한다. \"그건 십 년이다.\"" },
      { label: "지나친다", leave: true },
    ] },
  survey2a: { name: "줄자의 끝", tone: "zero", pool: "series", series: { key: "surveyor", part: 2, route: ["mate"] },
    text: "그녀가 막 입구에서 기다렸다. 기침에 피가 섞였다. \"깊을수록 숨이 짧아진다. 재는 건 멈출 수 없다.\"",
    choices: [
      { label: "줄자를 대신 든다", pick: "member", fx: [{ op: "mark", who: "pick", key: "dryWound", dur: 3 }, { op: "pieceSoon" }, { op: "flag", key: "scout", n: 15, add: true }, { op: "series", key: "surveyor", route: "mate" }],
        hint: "고른 대원 저주 마른 상처 3전투. 다음 탐색에 지도 조각 방 보장, 이번 막 탐색 성공 확률 +15%p", text: "쇠줄이 생각보다 무겁다." },
      { label: "쉬게 하고 먼저 간다", fx: [{ op: "food", n: 2 }, { op: "series", key: "surveyor", route: "mate" }], text: "그녀가 식량을 건넨다. \"나중에 따라가겠다.\"" },
    ] },
  survey2b: { name: "줄자의 끝", tone: "zero", pool: "series", series: { key: "surveyor", part: 2, route: ["trade"] },
    text: "그녀가 지도 두 장을 펼친다. \"이번 층이다. 값은 올랐다.\"",
    choices: [
      { label: "산다", cost: { gold: 80 }, fx: [{ op: "piece" }, { op: "series", key: "surveyor", route: "trade" }], hint: "지도 조각 +1", text: "지도 위에 지름길이 붉게 그어져 있다." },
      { label: "사지 않는다", fx: [{ op: "series", key: "surveyor", route: "trade" }], text: "그녀가 지도를 접는다. \"다음에.\"" },
    ] },
  survey2c: { name: "줄자의 끝", tone: "bad", pool: "series", series: { key: "surveyor", part: 2, route: ["thief"] },
    text: "같은 여자. 다시 처음부터 재고 있다. 손가락 둘이 검게 얼었다. 그녀는 고개를 들지 않는다.",
    choices: [
      { label: "지도책을 돌려준다", pick: "member", fx: [{ op: "mark", who: "pick", key: "graveGrudge", dur: 2 }, { op: "series", key: "surveyor", route: "mate" }], hint: "고른 대원 저주 무덤의 원한 2전투. 그녀와의 이야기가 바뀐다", text: "그녀가 받는다. 아무 말 없다." },
      { label: "지나친다", fx: [{ op: "series", key: "surveyor", route: "thief" }], hint: "아무 일도 없다 (지금은)", text: "쇠줄 소리가 뒤에 남는다." },
    ] },
  survey3a: { name: "여백의 이름", tone: "good", pool: "series", series: { key: "surveyor", part: 3, route: ["mate"] },
    text: "그녀가 벽에 기대 지도 마지막 장을 그린다. 여백에 대원들의 이름을 적는다.<br>\"여기까지 쟀다. 나머지는 너희가 걸어라.\" 펜이 떨어진다.",
    choices: [
      { label: "지도를 받는다", fx: [{ op: "essGain", key: "surveyor" }, { op: "flag", key: "revealAct" }, { op: "series", key: "surveyor", end: true }], hint: "측량사의 정수 + 이번 막 남은 탐색에서 후보 방 모두 공개", text: "마지막 장의 잉크가 아직 젖어 있다." },
    ] },
  survey3b: { name: "값을 치른 이별", tone: "good", pool: "series", series: { key: "surveyor", part: 3, route: ["trade"] },
    text: "\"마지막 장이다. 이번엔 공짜다. 손님이었으니까.\" 그녀는 더 깊은 쪽으로 혼자 내려간다.",
    choices: [
      { label: "줄자를 받는다", fx: [{ op: "gearKey", key: "surveyorTape" }, { op: "series", key: "surveyor", end: true }], hint: "장비 측량사의 쇠줄자 (하체 · 에픽: 체력 +40, 공격 +3, 탐색 +15%p, 당기기 +1칸)", text: "쇠줄자가 아직 따뜻하다." },
    ] },
  survey3c: { name: "측량사의 망령", tone: "bad", pool: "series", series: { key: "surveyor", part: 3, route: ["thief"] },
    text: "쇠줄 끄는 소리. 얼어붙은 손가락이 지도책을 찾는다. \"돌려줘. 아직 다 못 쟀다.\"",
    choices: [
      { label: "싸운다", fx: [{ op: "series", key: "surveyor", end: true }, { op: "battle", enemies: ["surveyorGhost"], extra: 1, fx: [{ op: "essGain", key: "stolenMap" }] }],
        hint: "전투 (측량사의 망령 + 이번 막 몬스터 1). 이기면 훔친 지도의 정수. 빼앗았던 지도책은 망령과 함께 재가 된다" },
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
