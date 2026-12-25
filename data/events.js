// 이벤트 (구현 42번~, content/events.md). 규칙은 js/runevent.js(이벤트 진행)·js/engine/mark.js(각인). 수치는 여기서만 고친다
const EVENT_CONFIG = {
  w: { common: 1, act: 1.5, series: 1.5, repeat: 1.5 }, // 뽑는 가중치: 공통 1, 막 고유 1.5, 시리즈 1편 1.5, 강화·제거형 반복 이벤트 1.5 (이벤트에 w가 있으면 그 값)
  linked: { after: 2, keys: ["starvingPilgrims", "mirrorDoor", "graveRobber", "nameStone", "lampKeeper"] }, // 뒷일이 이어지는 이벤트: 막마다 방 after개를 끝내면 그 가운데 하나가 지도에 나온다
  trial: { key: "footTrial", act: 2, after: 4 },          // 발자국의 재판: 이 막에서 방을 이만큼 끝내면 지도에 나타난다
  // 3막 (content/events-act3.md): recall = 방 after개를 끝내면 앞 막의 기억(mem)과 이어지는 이벤트 하나가 지도에 나온다
  //   debt = 이름을 맡기는 책상의 빚 1~3: 그 막 보스 전투를 시작할 때 전원이 잃는 최대 체력 비율 (서리 계약자면 debtLate번째 아군 턴), arm = 거신 왼팔의 껍질, still = 여인의 숫자가 안 뜨는 턴 수
  act3: { recall: { act: 3, after: 3, keys: { mirror: "silentLake", pilgrim: "frozenMarch" } }, debt: [0.15, 0.35, 0.6], debtLate: 3, arm: 1, still: 2 },
  // 2막 (content/events-act2.md): statue = 두 성상이 시작할 때 모자라는 체력 비율 (statueCrack)
  act2: { statue: 0.2 },
  // 4막 (content/events-act4.md): recall = 방 after개를 끝내면 늘 지도에 나온다 (업을 보는 이벤트), crownStay = 대역의 왕관이 처음 옮겨 가기까지의 적 턴, riteLate = 첫 의식에 더하는 턴, crowdCut = 군중이 시작할 때 모자라는 체력 비율
  act4: { recall: { key: "unkneltHouse", act: 4, after: 3 }, crownStay: 4, riteLate: 2, crowdCut: 0.15 },
  act5: { recall: { key: "fittingSeat", act: 5, after: 3 }, doors: ["kingDark", "kingLoose", "kingSlow"], kingSlow: 0.06 },
  emptyFood: 1,                                          // 풀이 비면 빈 방: 식량 +1
  bellToll: -2, ashFood: 1, penanceTurns: 2,              // (penanceTurns: 혼주의 행렬 [참회] 재의 신부가 처음 2턴 서약을 걸지 않는다)                              // 끊어지지 않는 종줄: 장송의 종 타종 -2에서 시작 / 재의 비: 이번 막 방마다 식량 +1
  sellPct: 40,                                           // 이종족 정수 사냥꾼: 정수를 팔면 상점 가격(SHOP_CONFIG.essPrice)의 40%
  upChance: 0.6, upCurse: 0.3, upCurseKey: "dryWound", upCurseDur: 2, // 무료 강화: 성공 60%, 실패의 30%는 그 대원에게 저주 "마른 상처" 2전투
};

// 시리즈 (events.md "시리즈", content/events-series.md): act = 그 막 고유(막이 바뀌면 끊긴다), cross = 막을 넘는다(한 막에 한 편).
// 시리즈 이벤트는 series: { key, part, route?: [앞 편에서 정해진 갈래] }. 1편만 뽑는 풀에 나오고, 2편부터는 가까운 방 하나로 반드시 나온다
const EVENT_SERIES = {
  bridal: { name: "혼주의 행렬", act: 1, parts: 3 },
  surveyor: { name: "측량사의 줄자", cross: true, parts: 3 },
};

// 각인 (events.md "각인"): 대원 1명에게 붙고 런 동안 남는다. type = bless(축복) | curse(저주)
// fx: dmgIn/dmgOut/healIn = % 증감, maxHp = 최대 체력 × k (붙일 때 정해진 양을 더하고, 사라질 때 뺀다), startShield = 전투 시작 방어막 DEF × k,
//     startPoison = 전투 시작 중독 최대 체력 × k, hand1 = 첫 턴 손패 ±n, scout = 두 칸 앞 방이 보일 확률 +%p, hunger = 방에 들어갈 때 식량 +n
const MARK_CONFIG = { max: 4 }; // 대원당 최대 4개. 같은 각인은 더 긴 지속만 남는다
const MARK_DATA = {
  steelSkin: { name: "강철 피부", type: "bless", fx: { dmgIn: -10 }, desc: "받는 피해가 10% 줄어든다" },
  company: { name: "동행", type: "bless", fx: { startShield: 1.5 }, desc: "전투를 시작할 때 방어력의 150%만큼 방어막을 얻는다" },
  keenWill: { name: "날 선 의지", type: "bless", fx: { dmgOut: 10 }, desc: "주는 피해가 10% 늘어난다" },
  clearMind: { name: "맑은 정신", type: "bless", fx: { hand1: 1 }, desc: "전투 첫 턴에 카드를 1장 더 뽑는다" },
  pathfinder: { name: "길잡이", type: "bless", fx: { scout: 25 }, desc: "두 칸 앞 방이 보일 확률이 25%p 늘어난다" },
  graveGrudge: { name: "무덤의 원한", type: "curse", fx: { dmgIn: 10 }, desc: "받는 피해가 10% 늘어난다" },
  frailty: { name: "쇠약", type: "curse", fx: { maxHp: -0.15 }, desc: "최대 체력이 15% 줄어든다" },
  plague: { name: "역병", type: "curse", fx: { startPoison: 0.03 }, desc: "전투를 시작할 때 최대 체력의 3%만큼 중독된다" },
  dimEyes: { name: "흐린 눈", type: "curse", fx: { hand1: -1 }, desc: "전투 첫 턴에 카드를 1장 덜 뽑는다" },
  hungerMark: { name: "허기", type: "curse", fx: { hunger: 1 }, desc: "방에 들어갈 때 식량이 1개 더 든다" },
  dryWound: { name: "마른 상처", type: "curse", fx: { healIn: -50 }, desc: "받는 회복이 절반으로 줄어든다" },
};

// 이벤트 하나: { name, tone: good|bad|zero, pool: 'common' | 막 번호 | 'series', repeat?: 최대 횟수, w?: 가중치, dev?: 개발용(풀에 안 나옴),
//   need?: { members, food, gold, ess: 'any'|'inv'|'equipped' } 나오는 조건, text: 상황, choices: [선택지], pages?: { 이름: { text, choices } } 이어지는 장면 }
// "떠난다"(leave: true)는 싸움·정수 상실·도박을 억지로 시키게 되는 이벤트에만 둔다 (2026-12-23). 고를 수 있는 선택지가 하나도 없으면 떠나는 선택지가 저절로 붙는다 (RunEvent.scene).
// 선택지: { label, cost?: { gold, food, key, soul }, need?: { members, gold, food, soul, inv, up, gearUp, forge }, fx: [결과], roll?: [{ w, fx, text }] (도박: 결과를 숨긴다),
//   pick?: 'member' (대원 1명, pickNeed: 'up'|'ess'로 고를 수 있는 대원을 좁힌다) | { ess: 'equipped'|'inv'|'any', up?: true, n? } (정수 n개, 장착 정수를 고르면 그 대원이 '고른 대원') | { gear: true, up?: true } (장비 1개),
//   text?: 결과 글, go?: 이어지는 장면, leave?: true (떠난다), hint?: 결과 미리보기 글(없으면 fx로 만든다) }
// 글(text): 문단은 <br>로 나눈다. {앞} = 1번 칸 대원, {고른} = 고른 대원, {걸린} = 무작위로 걸린 대원 (결과 글에서만). 조사는 {앞:이} {고른:은} {걸린:을}처럼 붙이면 받침에 맞춘다 (js/josa.js)
// 결과(fx)의 op (js/runevent.js):
//   soul { n } 혼불 / burn { k } 고른 보유 정수를 태운다 (혼불 k배) / level { who } 레벨 +1 (data/events4.js)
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
//   reveal {} 세 칸 안의 방 모두 공개 / cure { who, all? } 저주 지우기 (all이 없으면 가장 오래 남는 1개). 조건 need.curse·pickNeed 'curse' = 저주가 있는 대원
//   offer { n } 장비 n개를 보여 주고 1개 고르기 (다음 장면) / gearKey { key } 그 장비 / up의 noCurse: 실패해도 저주 없음
//   sell {} 고른 정수를 판다 (상점 가격 × sellPct) / 선택지의 bet: 'any' = 무작위 정수 1개를 건다 → sameGrade { n } 같은 등급 공용 정수 n개, loseBet {} 건 정수를 잃는다
//   (구현 46번) series { key, route?, end? } 시리즈를 시작·이어 간다 (route = 갈래, end = 끝) / flag의 n: 값이 있는 표시, add: true면 더한다
//     (rooms 두 칸 앞까지 모두 보인다, scout 두 칸 앞이 보일 확률 +n%p, revealAct 이번 막 지도 모두 공개, brideVeil 재의 신부 시작 면사포, penance 참회한 아버지, giantArm·lakeStill·debt3 3막 이벤트, statueCrack·knightGone·choirHush 2막 이벤트)
//   piece {} 지도 조각 1개 / pieceSoon {} 가장 가까운 조각까지 길이 드러난다 / 선택지의 cost.key 열쇠 (data/pieces.js)
//   payBack { gold, food } 골드를 돌려준다 (모자라면 식량) / battle의 extra: n = 이번 막 일반 몬스터 n마리를 더한다
//   (조각 방 이벤트, 2026-12-23) mem { key, v? } 원정 내내 남는 기억 (v: null이면 지운다) / chase { n } 뒤쫓는 것이 n걸음 다가온다 (음수면 멀어진다)
//   (기억과 지도, 2026-12-23, js/runmemory.js) karma { n, t } 좋은 일(+)·나쁜 일(-)과 그 이름 ("~한 일") / later { key, in } 방 in개 뒤에 그 이벤트의 방이 지도에 나온다 (pool: "later")
//     warp { to: 'piece'|'boss'|'dark' } 방이 끝나면 조각 방 앞·보스방 근처·먼 방 앞으로 옮겨진다 / path {} 조각 쪽으로 샛길 / foeGone { n } 뒤쫓는 것이 방 n개 동안 흩어진다
//   (수식어, js/engine/epithet.js) epi { who, key | turn | type } 수식어 바꾸기 / epiOffer { type } 그 종류 3개 중 고르기 (다음 장면) / epiSwap {} 고른 대원과 맨 앞 대원이 맞바꾼다. pickNeed { epi: 종류 }·'notBad'·'notFront', need { epi: 종류 }
//     선택지의 when: 조건이 맞을 때만 보인다 { mem, v?, act, more, ess, karma: [최소, 최대], foe, piece, boss: [막, 보스 키] } / once: true 한 번 고르면 사라진다 / go가 목록이면 그중 한 장면 / roll의 결과마다 go를 따로 둘 수 있다
//     pickNeed { stat, n } 능력치가 n 이상(장비 포함)인 대원 / { has: 정수 } 그 정수를 장착한 대원 / 이벤트의 starts: [{ when, page }] 조건이 맞으면 그 장면부터
//     앞 장면에서 고른 대원은 뒤 장면의 {고른}과 who: 'pick'이 된다
//   who = 'pick'(고른 대원) | 'random'(무작위 살아 있는 대원) | 'all'(살아 있는 대원 전원)
const GAME_EVENTS = {
  // ---- 공통 이벤트 1~11 (구현 43번, content/events-common.md) ----
  forge: { name: "꺼지지 않은 화덕", tone: "good", pool: "common", repeat: 3, need: { forge: true },
    text: "지붕이 반쯤 내려앉은 대장간이었다. 문턱을 넘자 마른 재 냄새와 함께 뜻밖의 온기가 뺨에 닿았다.<br>사람이 떠난 지 몇 해는 되었을 자리. 그런데도 화덕 안쪽에서 불씨가 숨을 쉬듯 붉게 밝아졌다 어두워지기를 되풀이했다.<br>모루 위에는 망치 한 자루가 반듯하게 놓여 있었다. {앞:이} 자루를 쥐어 보았다. 방금까지 누가 쥐고 있던 것처럼 따뜻했다.<br>화르륵. 기다렸다는 듯 화덕이 타올랐다.",
    choices: [
      { label: "정수를 벼린다", pick: { ess: "equipped", up: true }, fx: [{ op: "up", target: "pick" }], hint: "장착한 정수 1개를 강화한다 (실패할 수 있다)", text: "모루에 올린 정수가 망치를 맞을 때마다 낮게 울었다. 깡, 깡. 무너진 벽이 그 소리를 되돌려 주었다.<br>마지막 한 번. 불티가 눈앞에서 하얗게 튀었다." },
      { label: "장비를 벼린다", pick: { gear: true, up: true }, fx: [{ op: "gearUp" }], hint: "고른 장비를 강화한다 (실패할 수 있다)", text: "쇠가 속까지 붉게 달아올랐다. 망치가 떨어질 때마다 묵은 녹이 껍질처럼 벗겨져 나갔다.<br>물통에 담그자 흰 김이 대장간을 가득 메웠다. 김이 걷히기를 기다리는 동안 누구도 말이 없었다." },
    ] },
  bloodAltar: { name: "피의 제단", tone: "zero", pool: "common", repeat: 3,
    text: "검은 돌로 깎은 듯한 제단이 있었다. 검은 것은 돌이 아니라, 겹겹이 말라붙은 피였다.<br>모서리마다 손자국이 찍혀 있었다. 큰 손, 작은 손, 손가락이 모자란 손.<br>가운데 새겨진 글자만은 깨끗했다. 「바치는 자에게 대답하리라.」<br>{앞:이} 글자를 소리 내어 읽자, 제단 안쪽에서 무언가가 두근, 하고 한 번 뛰었다.",
    choices: [
      { label: "피를 바친다", pick: "member", pickNeed: "up", fx: [{ op: "maxHp", who: "pick", k: -0.1 }, { op: "up", target: "random", sure: true }, { op: "mark", who: "pick", key: "keenWill", dur: 3 }],
        hint: "고른 대원의 최대 체력이 10% 줄어든다. 대신 그 대원의 정수 1개가 강화되고 축복 '날 선 의지'를 얻는다 (3전투)", text: "{고른:이} 손바닥을 긋고 제단에 얹었다. 피는 흘러내리지 않았다. 돌이 목마른 짐승처럼 남김없이 빨아들였다.<br>무릎이 꺾일 즈음, 품 안의 정수가 인두처럼 뜨거워졌다. 흐려졌던 눈앞이 칼날처럼 또렷해졌다." },
      { label: "금을 바친다", cost: { gold: 60 }, pick: "member", fx: [{ op: "mark", who: "pick", key: "steelSkin", dur: 3 }], text: "금화가 제단에 닿자마자 촛농처럼 녹아내렸다. 금빛 줄기가 {고른}의 손목을 타고 올라와 살갗 아래로 스며들었다.<br>주먹을 쥐자 쇠가 우는 소리가 났다." },
    ] },
  deadTrader: { name: "망자의 거래상", tone: "zero", pool: "common", repeat: 2, need: { ess: "any" },
    text: "갈림길 한가운데에 좌판이 펼쳐져 있었다. 죽은 자의 길에는, 죽은 장사꾼이 있었다.<br>두건 아래에는 얼굴이 없었다. 눈도 코도 없이 매끈한 살갗뿐이었다. 그런데도 이쪽을 보고 있다는 것을 알 수 있었다.<br>\"가진 것 하나. 더 나은 것 하나.\"<br>입도 없는 자리에서 목소리가 났다. 장갑 낀 손이 좌판을 톡톡 두드렸다. 무엇을 가져갈지는 말해 주지 않았다.",
    choices: [
      { label: "맡긴다", fx: [{ op: "loseEss", from: "any" }, { op: "better", gold: 40, legendGold: 120 }], hint: "정수 하나를 무작위로 잃고, 한 등급 높은 정수와 골드 40을 받는다", text: "상인의 손이 허공을 더듬더니 정수 하나를 집어 갔다. 매끈하던 얼굴이 세로로 갈라지고, 정수는 그 안으로 꿀꺽 넘어갔다.<br>대신 손바닥에 묵직한 것이 놓였다. 방금 잃은 것보다 훨씬 깊은 빛이었다." },
      { label: "고른다", cost: { gold: 50 }, pick: { ess: "any" }, fx: [{ op: "remove" }, { op: "better", gold: 40, legendGold: 120 }], hint: "고른 정수를 내주고, 한 등급 높은 정수와 골드 40을 받는다", text: "상인은 내민 정수를 오래 쥐고 있었다. 그러고는 만족한 사람처럼 고개를 끄덕였다.<br>\"좋은 눈이다.\" 좌판 아래에서 천에 싸인 것이 나왔다. 천 너머로도 빛이 새었다." },
    ] },
  chainArena: { name: "사슬의 투기장", tone: "zero", pool: "common",
    text: "바닥이 둥글게 파인 구덩이였다. 벽에는 쇠사슬이 거미줄처럼 늘어졌고, 모래는 오래된 피로 단단히 굳어 있었다.<br>딱. 딱딱. 딱딱딱딱.<br>고개를 들자 관중석을 가득 메운 해골들이 손뼉을 치고 있었다. 살 없는 손바닥에서 나뭇가지 부러지는 소리가 났다.<br>가장 높은 자리의 해골이 금 간 술잔을 들고 일어섰다. \"둘을 이기면 상을 준다.\"",
    choices: [
      { label: "도전한다", fx: [{ op: "battle", pool: "two", win: "won1" }], hint: "싸운다. 이기면 한 번 더 도전할 수 있다", text: "{앞:이} 구덩이로 뛰어내렸다. 발이 모래에 닿는 순간, 등 뒤에서 철문이 떨어졌다.<br>건너편 어둠에서 사슬 풀리는 소리가 났다. 관중석이 조용해졌다." },
      { label: "떠난다", leave: true },
    ],
    pages: {
      won1: { text: "마지막 적이 모래에 얼굴을 묻었다. 잠깐의 정적. 그리고 해골들이 일제히 난간을 두드리기 시작했다. 쿵, 쿵, 쿵.<br>건너편 철문이 다시 들렸다. 이번에는 사슬이 더 굵었고, 그 끝에서 울리는 숨소리도 더 컸다.<br>\"하나 남았다.\" 술잔을 든 해골이 말했다. \"아니면 여기서 절하고 나가든가.\"", choices: [
        { label: "그만둔다", fx: [{ op: "gold", n: 40 }], text: "돌아서는 등 뒤로 야유 같은 턱 소리가 쏟아졌다. 그래도 해골 하나가 금화 자루를 던져 주었다.<br>이긴 것은 이긴 것이었다." },
        { label: "한 번 더 싸운다", fx: [{ op: "battle", pool: "three", fx: [{ op: "essGain", group: "monster" }, { op: "gold", n: 60 }, { op: "essGain", key: "arena", clean: true }] }],
          hint: "쉬지 못하고 더 강한 적과 싸운다. 이기면 몬스터 정수 1개와 골드 60을 얻는다. 두 전투 동안 아무도 체력이 절반 아래로 떨어지지 않으면 투기장의 정수도 얻는다", text: "{앞:이} 무기를 고쳐 쥐었다. 대답은 그것으로 충분했다.<br>뼈 부딪치는 소리가 천장까지 차올랐다. 사슬이 풀렸다." },
      ] },
    } },
  floodedChapel: { name: "물에 잠긴 기도실", tone: "zero", pool: "common",
    text: "문을 열자 검은 물이 무릎까지 차올랐다. 뼈가 시리도록 찬 물이었다.<br>반쯤 잠긴 의자들이 여전히 제단을 향해 줄지어 있었다. 벽의 성화는 물때에 지워져, 남은 것은 위로 뻗은 손들뿐이었다.<br>횃불을 기울이자 물 밑에서 무언가 반짝였다. 쇠붙이였다.<br>그리고 그 옆에서, 희끄무레한 것이 천천히 가라앉았다.",
    choices: [
      { label: "손을 넣어 찾는다", roll: [
        { w: 50, fx: [{ op: "gear", n: 1 }], text: "팔을 어깨까지 밀어 넣었다. 진흙과 나뭇조각, 누군가의 머리카락. 그 아래에서 네모난 모서리가 손끝에 걸렸다.<br>끌어올린 상자에서 검은 물이 쏟아졌다. 안쪽은 놀랄 만큼 멀쩡했다." },
        { w: 30, fx: [{ op: "gold", n: 60 }], text: "가죽 주머니였다. 입구를 묶은 끈이 손안에서 바스러지고, 젖은 금화가 묵직하게 쏟아졌다.<br>봉헌함에 넣으려던 돈이었을 것이다. 받을 이는 이제 없었다." },
        { w: 20, fx: [{ op: "hurt", who: "random", k: 0.2 }, { op: "mark", who: "random", key: "plague", dur: 3 }], text: "손끝에 닿은 것은 쇠가 아니었다. 손이었다.<br>얼음장 같은 손가락이 {걸린}의 손목을 움켜쥐고 아래로 잡아당겼다. 검은 물이 입과 코로 밀려들었다.<br>겨우 뿌리치고 나왔을 때, 손목에는 퍼런 자국 다섯 개가 남아 있었다." },
      ] },
      { label: "기도한다", fx: [{ op: "karma", n: 1, t: "물에 잠긴 기도실에서 기도한 일" }, { op: "heal", who: "all", k: 0.15 }], text: "제단 앞에 나란히 섰다. 어느 신에게 비는지도 정하지 않은 기도였다.<br>물소리가 잦아들었다. 누군가 어깨에 마른 천을 덮어 준 것 같은 온기가, 잠깐 머물다 갔다." },
    ] },
  starvingPilgrims: { name: "굶주린 순례자들", tone: "bad", pool: "common",
    text: "길가에 사람 셋이 앉아 있었다. 무기를 겨누고 나서야, 그들이 숨을 쉬고 있다는 것을 알았다.<br>산 사람이었다. 순례복은 누더기가 되었고, 광대뼈가 살갗을 뚫고 나올 것 같았다.<br>셋의 눈이 천천히 움직였다. 얼굴도 칼도 아닌, {앞}의 등에 매인 식량 꾸러미로.<br>\"조금이면 됩니다.\" 가운데 사람의 목에서 모래 긁는 소리가 났다. \"정말, 조금이면.\"",
    choices: [
      { label: "나눠 준다", cost: { food: 3 }, pick: "member", fx: [{ op: "mark", who: "pick", key: "clearMind", dur: "act" }, { op: "town", key: "tavernCut", n: 30 }, { op: "karma", n: 1, t: "굶주린 순례자들과 빵을 나눈 일" }, { op: "mem", key: "pilgrim", v: "fed" }, { op: "later", key: "pilgrimEnd", in: 4 }],
        hint: "고른 대원이 축복 '맑은 정신'을 얻는다 (막 끝까지). 다음 마을 선술집에서 용병 한 명의 값이 30% 싸진다", text: "셋은 허겁지겁 먹지 않았다. 빵을 똑같이 나누고, 먼저 고개를 숙이고, 그러고 나서야 베어 물었다.<br>\"마을에 가거든 제 이름을 대십시오.\" 한 사람이 {고른}의 이마에 마른 손을 얹고 기도문을 외웠다. 머릿속의 안개가 걷히는 것 같았다." },
      { label: "쫓아낸다", fx: [{ op: "flag", key: "scout", n: 20, add: true }, { op: "mark", who: "random", key: "hungerMark", dur: 3 }, { op: "karma", n: -1, t: "굶주린 순례자들을 칼끝으로 쫓은 일" }, { op: "mem", key: "pilgrim", v: "drove" }, { op: "later", key: "pilgrimEnd", in: 4 }], hint: "이번 막에서 두 칸 앞 방이 더 자주 보인다 (+20%p). 대신 대원 한 명이 저주 '허기'에 걸린다 (3전투)", text: "칼끝을 흔들자 셋은 말없이 일어나 비틀비틀 어둠 속으로 사라졌다. 앉았던 자리에 손때 묻은 순례길 지도가 떨어져 있었다. 돌려주려 했을 때는 이미 보이지 않았다.<br>한참 뒤, 등 뒤에서 낮은 목소리가 들렸다. \"너도 배고파 보아라.\" {걸린}의 배 속이 꾸르륵, 하고 대답했다." },
      { label: "빼앗는다", fx: [{ op: "gold", n: 30 }, { op: "mark", who: "random", key: "graveGrudge", dur: "act" }, { op: "karma", n: -2, t: "굶주린 순례자들의 마지막 꾸러미를 빼앗은 일" }, { op: "mem", key: "pilgrim", v: "robbed" }, { op: "later", key: "pilgrimEnd", in: 4 }], text: "저항은 없었다. 꾸러미를 뒤집자 마른 뿌리 몇 개와 동전이 떨어졌다. 그들이 끝까지 쓰지 않은 돈이었다.<br>셋은 울지도 욕하지도 않았다. 다만 {걸린}의 얼굴을, 외워 두려는 사람처럼 오래 바라보았다." },
    ] },
  armory: { name: "잊힌 무기고", tone: "good", pool: "common",
    text: "복도 끝 철문의 자물쇠가 촛농처럼 녹아 있었다. 무엇이 이렇게 만들었는지는 생각하지 않기로 했다.<br>안은 무기고였다. 빈 거치대가 끝없이 늘어섰고, 선반마다 먼지가 눈처럼 쌓여 있었다.<br>그 가운데 셋. 선반 셋만은 비어 있지 않았다.<br>횃불이 다가가자 먼지 아래에서 쇠가 희미하게 빛났다. 주인을 기다리다 지친 빛이었다.",
    choices: [
      { label: "고른다", fx: [{ op: "offer", n: 3 }], hint: "장비 3개 가운데 하나를 고른다", text: "손으로 먼지를 쓸어 냈다. 쇠의 찬 기운이 손바닥을 타고 올라왔다." },
      { label: "다 챙긴다", cost: { food: 2 }, fx: [{ op: "gear", n: 3 }], hint: "장비 3개를 얻는다. 보유 칸이 가득 차면 두고 간다", text: "하나만 고를 수는 없었다. 식량 자루를 풀어 자리를 만들고, 세 가지를 모두 쑤셔 넣었다.<br>돌바닥에 남겨진 빵이 조금 아까웠다. 어깨끈이 살을 파고들었다." },
    ] },
  brokenMirror: { name: "깨진 거울", tone: "bad", pool: "common",
    text: "복도가 끝나는 자리에 거울이 서 있었다. 금이 간 유리 위로 횃불이 여러 갈래로 부서졌다.<br>일행의 얼굴이 비쳤다. 지친 얼굴, 더러운 얼굴, 며칠은 자지 못한 얼굴.<br>그중 하나가 웃고 있었다.<br>일행 가운데 웃은 사람은 아무도 없었다. 등 뒤에서, 돌아갈 길이 소리 없이 어두워졌다.",
    choices: [
      { label: "거울을 깬다", fx: [{ op: "hurt", who: "random", k: 0.2 }, { op: "mark", who: "random", key: "dimEyes", dur: 2 }], hint: "거울에 비친 대원 한 명이 최대 체력의 20%만큼 다치고 저주 '흐린 눈'에 걸린다 (2전투)", text: "쨍그랑! 유리가 터져 나가며 {걸린}의 손등을 갈랐다. 조각마다 웃는 얼굴을 담은 채 바닥으로 쏟아졌다.<br>발밑에서 웃음소리가 계속 났다. 눈을 감아도 그 입꼬리가 지워지지 않았다." },
      { label: "눈을 맞춘다", fx: [{ op: "mark", who: "random", key: "frailty", dur: "act" }, { op: "mark", who: "random", key: "keenWill", dur: "act" }], hint: "거울에 비친 대원 한 명이 저주 '쇠약'과 축복 '날 선 의지'를 함께 얻는다 (막 끝까지)", text: "{걸린:이} 한 걸음 다가가 거울 속 자신과 눈을 맞추었다. 몸에서 힘이 빠져나갔지만 눈은 돌리지 않았다.<br>저쪽의 입꼬리가 조금씩 내려갔다. 먼저 고개를 돌린 것은 거울이었다. 이겼다는 서늘한 확신이 손끝에 남았다." },
    ] },
  essEcho: { name: "정수의 메아리", tone: "zero", pool: "common", repeat: 2, need: { inv: 1 },
    text: "웅웅거리는 소리에 걸음을 멈추었다. 소리는 짐 속에서 나고 있었다.<br>자루를 풀자 정수가 저 혼자 떨고 있었다. 하나가 울면 다른 하나가 대답했다. 심장 두 개가 박자를 맞추는 것 같았다.<br>죽은 자들이 서로를 알아본 것일까.<br>빛이 점점 밝아졌다. 하나가 되고 싶어 한다는 것을, 누가 말해 주지 않아도 알 수 있었다.",
    choices: [
      { label: "섞는다", pick: { ess: "inv", n: 2 }, fx: [{ op: "remove" }, { op: "better" }], hint: "장착하지 않은 정수 2개를 내주고, 그보다 한 등급 높은 정수를 받는다", text: "두 정수를 맞대자 빛이 뱀처럼 뒤엉켰다. 비명인지 노래인지 모를 소리가 높이 치솟다가 뚝 끊겼다.<br>손안에는 하나만 남았다. 둘이었을 때보다 무겁고, 조용했다." },
      { label: "하나를 바친다", need: { up: true }, pick: { ess: "inv" }, fx: [{ op: "remove" }], go: "offerUp", hint: "장착하지 않은 정수 1개를 내주고, 장착한 정수 1개를 강화한다 (반드시 성공)", text: "정수를 쥔 손에 힘을 주었다. 유리 같은 껍질에 금이 가고, 빛이 물처럼 손가락 사이로 새어 나왔다." },
    ],
    pages: {
      offerUp: { text: "풀려난 빛이 허공을 맴돌았다. 갈 곳을 잃은 반딧불이 같았다.<br>오래 머물지는 못할 것이다. 어디로 보낼지, 지금 정해야 했다.", choices: [
        { label: "강화할 정수를 고른다", pick: { ess: "equipped", up: true }, fx: [{ op: "up", target: "pick", sure: true }], hint: "장착한 정수 1개를 강화한다 (반드시 성공)", text: "빛이 {고른}의 품으로 곧장 날아들었다. 정수가 한 번, 크게 숨을 들이쉬었다." },
      ] },
    } },
  mercenaryRelic: { name: "쓰러진 용병의 유품", tone: "good", pool: "common",
    text: "누군가 벽에 등을 기댄 채 앉아 있었다. 자는 줄 알았다. 갑옷 틈으로 흰 뼈가 보이기 전까지는.<br>가슴에 용병단의 표식이 남아 있었다. 검은 손이 닿지 않는 곳에 가지런히 세워 두었다. 더 싸울 생각이 없었던 모양이었다.<br>무릎 위의 손은 편지 한 장을 쥐고 있었다. 봉투에 떨리는 글씨가 적혀 있었다. '내 동생에게.'",
    choices: [
      { label: "유품을 챙긴다", fx: [{ op: "karma", n: -1, t: "쓰러진 용병의 품을 뒤진 일" }, { op: "gold", n: 50 }, { op: "essGain", group: "common", grades: [60, 40, 0, 0] }], hint: "골드 50과 정수 1개를 얻는다 (일반 또는 희귀)", text: "\"미안하다.\" {앞:이} 짧게 말하고 죽은 이의 주머니를 뒤졌다. 동전 한 줌. 그리고 아직 식지 않은 정수 하나.<br>편지는 제자리에 두었다. 읽지 않았다." },
      { label: "편지를 전한다고 약속한다", fx: [{ op: "karma", n: 1, t: "죽은 용병의 편지를 맡은 일" }, { op: "town", key: "brother" }], hint: "다음 마을 선술집에서 그의 동생을 절반 값에 영입할 수 있다. 에픽 정수를 포함해 정수 2개를 지니고 있다", text: "굳은 손가락을 하나씩 펴고 편지를 꺼냈다. 뒷면에 마을 이름이 적혀 있었다. 젖지 않게, 품 안 깊은 곳에 넣었다.<br>\"전해 주겠다.\" 대답은 없었다. 다만 벽에 기댄 어깨가, 조금 전보다 편안해 보였다." },
    ] },
  // ---- 공통 이벤트 12~21 (구현 44번): 도박, 정수 제거·팔기·사기, 강화, 식량 함정 ----
  skullGambler: { name: "해골 도박사", tone: "zero", pool: "common",
    text: "딸그락. 딸그락. 어둠 속에서 주사위 굴리는 소리가 났다.<br>해골 하나가 관 뚜껑을 탁자 삼아 앉아 있었다. 맞은편 자리는 비어 있었고, 먼지가 없었다. 방금까지 누가 앉아 있었다는 뜻이었다.<br>\"오래 기다렸다.\" 해골이 주사위를 허공에 던졌다 받았다. 눈 대신 이빨이 박힌 주사위였다.<br>\"걸어라. 금이든, 힘이든.\"",
    choices: [
      { label: "금을 건다", cost: { gold: 50 }, roll: [{ w: 1, fx: [{ op: "gold", n: 150 }], text: "주사위가 관 뚜껑 위를 한참 굴렀다. 멈추었다. 해골의 턱이 천천히 벌어졌다.<br>\"...제길.\" 갈비뼈 사이에서 금화가 와르르 쏟아져 나왔다. 꽤 오래 모은 것 같았다." }, { w: 1, fx: [], text: "주사위가 멈추기도 전에 해골이 웃기 시작했다.<br>금화가 하나씩 턱 안으로 들어가 갈비뼈에 부딪히며 떨어졌다. 땡그랑. 땡그랑. \"또 오게.\"" }] },
      { label: "정수를 건다", need: { ess: "any" }, bet: "any", roll: [
        { w: 1, fx: [{ op: "sameGrade", n: 2 }], text: "해골이 주사위를 들여다보다가 손가락 뼈로 딱, 소리를 냈다.<br>\"운이 좋은 산 사람이군.\" 소매 속에서 정수 둘이 굴러 나왔다. 걸었던 것은 그대로 손안에 있었다." },
        { w: 1, fx: [{ op: "loseBet" }, { op: "gold", n: 60 }, { op: "mark", who: "random", key: "pathfinder", dur: "act" }], text: "주사위가 멈추자 정수가 저 혼자 탁자 위를 미끄러졌다. 그리고 해골의 눈구멍 속으로 사라졌다. 텅 빈 눈에 불이 켜졌다.<br>\"빈손으로 보내기는 미안하니.\" 해골이 동전 몇 닢과 낡은 지도를 {걸린} 쪽으로 밀어 주었다." },
      ], hint: "가진 정수 가운데 하나가 무작위로 걸린다. 무언가 일어난다" },
      { label: "떠난다", leave: true },
    ] },
  pyre: { name: "식지 않은 화장로", tone: "good", pool: "common", repeat: 3, need: { ess: "equipped" },
    text: "무너진 화장터 한가운데에서 화로가 아직 타고 있었다. 장작도, 불을 지키는 이도 없이.<br>벽에는 이름이 빼곡했다. 태운 이들의 이름이었다. 마지막 줄의 이름은 끝까지 적히지 못했다.<br>재 한 점이 날아와 {앞}의 손등에 앉았다. 품속의 정수가 움찔, 떨었다.<br>여기에 던져 넣은 것은 돌아오지 않는다. 죽은 자조차도.",
    choices: [
      { label: "정수를 태운다", pick: { ess: "equipped" }, fx: [{ op: "remove" }, { op: "heal", who: "pick", k: 0.2 }], hint: "장착한 정수 1개를 없애고, 그 대원이 최대 체력의 20%를 회복한다", text: "정수가 불 속에서 검게 말려들었다. 빌려준 이의 목소리가 마지막으로 한 번 들린 것도 같았다. 고맙다는 말이었는지, 원망이었는지.<br>{고른:이} 깊은 숨을 내쉬었다. 오래 지고 온 남의 무게가 사라져 있었다." },
      { label: "둘을 태운다", cost: { gold: 40 }, pick: { ess: "equipped", n: 2 }, fx: [{ op: "remove" }], hint: "장착한 정수 2개를 골라 없앤다", text: "화로 앞 모금함에 금화를 넣자 불길이 스스로 몸을 일으켰다.<br>하나. 그리고 또 하나. 불꽃이 두 번 천장까지 솟았고, 벽의 이름들이 잠깐 환하게 빛났다." },
      { label: "떠난다", leave: true },
    ] },
  lethe: { name: "망각의 우물", tone: "zero", pool: "common", repeat: 2,
    text: "마른 우물이었다. 돌을 떨어뜨려도 바닥에 닿는 소리가 나지 않았다.<br>대신 목소리가 올라왔다. \"{앞}.\"<br>아무도 가르쳐 준 적 없는 이름이었다. 어머니의 목소리 같기도, 오래전에 묻은 친구의 목소리 같기도 했다.<br>우물 턱에 누군가 손톱으로 글을 긁어 놓았다. 「대답하면 잊는다.」 그 아래에 다른 글씨가 있었다. 「잊고 싶으면 대답하라.」",
    choices: [
      { label: "이름을 버린다", pick: "member", pickNeed: "ess", fx: [{ op: "remove", all: true }, { op: "epi", who: "pick", key: "nameless" }, { op: "maxHp", who: "pick", k: 0.1 }, { op: "mark", who: "pick", key: "pathfinder", dur: "act" }],
        hint: "고른 대원이 장착한 정수를 모두 잃고 수식어가 '이름 없는'으로 바뀐다. 대신 최대 체력이 10% 늘고 축복 '길잡이'를 얻는다 (막 끝까지)", text: "\"여기 있다.\" {고른:이} 우물에 대고 대답했다. 목소리가 뚝 그쳤다.<br>돌아선 얼굴이 이상하리만치 맑았다. 무엇을 잊었느냐고 물어도 고개를 갸웃할 뿐이었다. 다만 길은, 눈을 감고도 알 것 같다고 했다." },
      { label: "물을 긷는다", fx: [{ op: "food", n: 3 }], text: "대답 대신 두레박을 내렸다. 한참 만에 찰랑, 하는 소리가 났다.<br>올라온 물은 뜻밖에 맑고 달았다. 부르던 목소리가 못마땅한 듯 잦아들었다." },
    ] },
  essHunter: { name: "이종족 정수 사냥꾼", tone: "zero", pool: "common", repeat: 3,
    text: "비린내가 먼저 왔다. 그다음에 방울 소리가, 마지막으로 가면이 어둠 속에서 떠올랐다.<br>사람이 아니었다. 팔은 무릎 아래까지 늘어졌고, 손가락은 마디가 하나 더 많았다. 등에 진 자루 속에서 무언가 꿈틀거렸다.<br>\"죽은 자의 힘을 쓰는 자들이군.\" 가면 안쪽에서 킁킁거리는 소리가 났다. \"냄새가 좋다.\"<br>\"팔 건가. 살 건가.\"",
    choices: [
      { label: "판다", pick: { ess: "any" }, fx: [{ op: "sell" }], hint: "고른 정수를 판다 (일반 20골드, 희귀 36골드, 에픽 60골드, 레전더리 100골드)", text: "긴 손가락이 정수를 집어 횃불에 비추어 보았다. 가면 아래에서 혀를 차는 소리가 났다. 흥정은 없었다.<br>동전이 하나씩 손바닥에 떨어졌다. 자루가 닫히기 직전, 안에서 누군가 이름을 부른 것 같았다." },
      { label: "산다", cost: { gold: 90 }, fx: [{ op: "essPick", n: 3, group: "monster" }], hint: "이번 막 몬스터의 정수 3개 가운데 하나를 고른다", text: "자루의 아가리가 벌어졌다. 셋이 서로를 밀치며 꿈틀거렸다. 이 근처에서 잡은 것들이라고 했다.<br>\"하나만. 고른 것은 무르지 못한다.\"" },
      { label: "떠난다", leave: true },
    ] },
  wanderJeweler: { name: "떠돌이 세공사", tone: "good", pool: "common", repeat: 3, need: { up: true },
    text: "등에 작은 화로를 진 노인이 길가에 쪼그려 앉아 있었다. 지나가려는데, 쇠집게가 {앞}의 소매를 잡았다.<br>\"잠깐. 그거, 흠집이 있군.\"<br>노인은 허락도 없이 정수를 집어 외알 안경 너머로 들여다보았다. 빛이 주름진 눈가에서 물처럼 흔들렸다.<br>\"제대로 쓰려면 다듬어야 해. 죽은 사람도 함부로 다루면 토라지거든.\"",
    choices: [
      { label: "맡긴다", cost: { gold: 50 }, pick: { ess: "equipped", up: true }, fx: [{ op: "up", target: "pick", sure: true }], hint: "장착한 정수 1개를 강화한다 (반드시 성공)", text: "노인이 정수에 후, 하고 숨을 불어 넣었다. 작은 정이 눈으로 따라갈 수 없을 만큼 빠르게 움직였다.<br>흐릿하던 속이 샘물처럼 맑아졌다. \"값은 했네.\" 노인이 주름을 접으며 웃었다." },
      { label: "그냥 봐 달라고 한다", pick: { ess: "equipped", up: true }, fx: [{ op: "up", target: "pick", noCurse: true }], hint: "장착한 정수 1개를 강화한다. 실패해도 잃는 것은 없다", text: "\"구경은 공짜지.\" 노인은 정수를 이리저리 돌려 보다가 손톱으로 한 군데를 톡 튕겼다.<br>맑은 소리가 길게 이어졌다. 노인이 고개를 기울이고 그 끝을 들었다." },
    ] },
  nightVigil: { name: "밤샘 수련", tone: "zero", pool: "common", repeat: 3, need: { up: true },
    text: "무너진 수도원의 수련장이었다. 지붕이 없어 잿빛 하늘이 그대로 내려다보았다.<br>돌바닥에는 무릎 자국이 나란히 패어 있었다. 수백 년 동안 수백 명이 같은 자리에 꿇어앉은 흔적이었다.<br>벽의 글은 닳았지만 읽을 수 있었다. 「한 밤을 견디는 자, 제 안의 목소리를 들으리라.」<br>해가 지고 있었다. 바람이 무릎 자국 위를 휘파람처럼 지나갔다.",
    choices: [
      { label: "차분히 수련한다", cost: { food: 3 }, pick: { ess: "equipped", up: true }, fx: [{ op: "up", target: "pick", sure: true }], hint: "장착한 정수 1개를 강화한다 (반드시 성공)", text: "나란히 앉아 눈을 감았다. 추위가 뼈로 스미고, 별이 천천히 돌고, 누구도 먼저 말하지 않았다.<br>동이 틀 무렵이었다. {고른}의 품에서 정수가 조용히 말을 걸어왔다." },
      { label: "몰아친다", pick: "member", pickNeed: "up", fx: [{ op: "hurt", who: "pick", k: 0.25 }, { op: "up", target: "random", n: 2 }],
        hint: "고른 대원이 최대 체력의 25%만큼 다친다. 그 대원의 정수 2개를 강화해 본다 (실패할 수 있다)", text: "{고른:은} 앉지 않았다. 밤새 같은 동작을 되풀이했다. 천 번째에 손바닥이 터졌고, 그 뒤로는 세지 않았다.<br>피가 무릎 자국을 하나씩 채웠다. 새벽빛 속에서 {고른:이} 비틀거리며 고개를 들었다. 눈만은 형형했다." },
    ] },
  penanceWhip: { name: "참회의 채찍", tone: "zero", pool: "common", repeat: 3, need: { ess: "equipped" },
    text: "고해소의 문이 열려 있었다. 안에는 의자 대신 채찍이 걸려 있었다. 손잡이가 닳고, 끝이 검붉게 굳은 채찍이.<br>격자창 너머에서 누군가 숨을 쉬었다.<br>\"버리고 싶은 것을 말하라.\" 늙은 목소리였다. \"그리고 맞아라. 아프지 않으면 버린 것이 아니다.\"<br>바닥의 핏자국은 대부분 말라 있었다. 대부분은.",
    choices: [
      { label: "채찍을 받는다", pick: { ess: "equipped" }, fx: [{ op: "karma", n: 1, t: "참회의 채찍을 스스로 받은 일" }, { op: "hurt", who: "pick", k: 0.15 }, { op: "remove" }, { op: "mark", who: "pick", key: "steelSkin", dur: 3 }],
        hint: "고른 정수를 없앤다. 그 대원은 최대 체력의 15%만큼 다치고 축복 '강철 피부'를 얻는다 (3전투)", text: "{고른:이} 웃옷을 벗고 무릎을 꿇었다. 하나. 둘. 셋. 채찍 소리는 열다섯 번 울렸고, 신음은 한 번도 없었다.<br>일어섰을 때 정수는 재가 되어 발치에 흩어져 있었다. 등의 상처가 벌써 쇠처럼 딱딱하게 굳고 있었다." },
      { label: "대신 맞을 사람을 산다", cost: { gold: 30 }, pick: { ess: "equipped" }, fx: [{ op: "karma", n: -2, t: "돈으로 남의 등을 사 채찍을 맞힌 일" }, { op: "remove" }], hint: "장착한 정수 1개를 골라 없앤다", text: "동전을 넣자 벽 안쪽에서 발소리가 났다. 누군가 건너편에 무릎을 꿇었다. 얼굴은 보지 않았다.<br>채찍 소리가 그칠 때까지 귀를 막고 서 있었다. 버리고 싶던 것은 사라졌다. 다른 것이 조금 남았다." },
      { label: "떠난다", leave: true },
    ] },
  rats: { name: "쥐 떼", tone: "bad", pool: "common",
    text: "바스락. 사각사각.<br>눈을 떴을 때 식량 자루가 살아 움직이고 있었다. 자루 안에서 수십 개의 작은 등이 물결처럼 들썩였다.<br>쥐 떼였다. 횃불을 들이대자 붉은 눈들이 일제히 이쪽을 돌아보았다. 도망치지 않았다. 입은 계속 움직였다.",
    choices: [
      { label: "쫓아낸다", fx: [{ op: "food", n: -2 }, { op: "hurt", who: "random", k: 0.1 }], hint: "식량 2개를 잃고, 대원 한 명이 최대 체력의 10%만큼 다친다", text: "{걸린:이} 자루에 손을 집어넣어 쥐를 끄집어냈다. 하나, 둘, 셋. 네 번째 놈이 손가락을 물고 늘어졌다.<br>벽에 팽개치고 나서야 떨어졌다. 자루 바닥에 남은 것을 세어 보았다. 생각보다 적었다." },
      { label: "내버려 둔다", fx: [{ op: "food", n: -4 }], text: "물리면 병이 옮는다. 모두 벽에 붙어 앉아 사각거리는 소리가 그치기를 기다렸다.<br>배가 부른 쥐들이 줄지어 떠났다. 마지막 놈은 빵 한 덩이를 통째로 끌고 갔다." },
    ] },
  rottenFood: { name: "썩은 식량", tone: "bad", pool: "common",
    text: "꾸러미를 풀자마자 {앞:이} 고개를 돌렸다. 시큼한 곰팡내가 코를 찔렀다.<br>빵의 절반이 푸른 털로 덮여 있었다. 고기는 손가락으로 누르자 물처럼 꺼졌다. 어제까지만 해도 멀쩡하던 것들이었다.<br>이 땅에서는 썩는 것도 걸음이 빨랐다.<br>눈치 없이 배에서 꼬르륵 소리가 났다. 다음 식사를 언제 구할 수 있을지는 아무도 몰랐다.",
    choices: [
      { label: "버린다", fx: [{ op: "foodPct", k: 0.3, min: 2 }], hint: "식량의 30%를 잃는다 (적어도 2개)", text: "칼로 썩은 곳을 도려냈다. 도려내고 나니 남은 것이 얼마 없었다.<br>버린 더미 위로 검은 파리가 내려앉았다. 꾸러미는 가벼워졌고, 걸음은 무거워졌다." },
      { label: "그냥 먹는다", fx: [{ op: "mark", who: "all", key: "plague", dur: 2 }], text: "아무도 서로를 보지 않았다. 코를 막고, 씹고, 삼켰다.<br>밤이 되자 모두의 이마가 불덩이처럼 뜨거웠다." },
    ] },
  wildDogs: { name: "굶주린 들개 떼", tone: "bad", pool: "common",
    text: "그르르르.<br>낮은 울림이 사방에서 났다. 횃불 밖 어둠 속에 노란 눈이 둘, 넷, 열. 세다가 그만두었다.<br>들개들이었다. 갈비뼈가 드러난 옆구리가 헐떡였다. 저주받은 것도, 죽은 것도 아니었다. 그저 굶주린 짐승들이었다.<br>가장 큰 놈이 코를 들고 킁킁거렸다. {앞}의 짐에서 나는 고기 냄새였다.",
    choices: [
      { label: "던져 준다", cost: { food: 4 }, fx: [{ op: "karma", n: 1, t: "굶주린 들개들에게 먹을 것을 던져 준 일" }], hint: "개들이 물러난다", text: "마른고기를 힘껏 멀리 던졌다. 눈들이 한꺼번에 그쪽으로 쏠리고, 어둠 속에서 찢고 삼키는 소리가 났다.<br>뒷걸음으로 물러났다. 가장 큰 놈만이 끝까지 이쪽을 보고 있었다." },
      { label: "쫓아낸다", fx: [{ op: "hurt", who: "all", k: 0.1 }, { op: "food", n: -1 }], hint: "모두 최대 체력의 10%만큼 다치고 식량 1개를 잃는다", text: "첫 놈이 목을 노리고 뛰어올랐다. 발로 차고, 횃불로 후려치고, 등을 맞대고 버텼다.<br>깨갱! 우두머리가 나동그라지자 나머지가 흩어졌다. 모두의 팔다리에 이빨 자국이 남았다. 자루 하나가 찢겨 있었다." },
    ] },
  // ---- 1막 고유 이벤트 6 (구현 45번, content/events-act1.md) ----
  bellRope: { name: "끊어지지 않는 종줄", tone: "zero", pool: 1, w: 2,
    text: "종탑은 허리가 꺾여 있었다. 무너진 돌 틈으로 밧줄 하나가 하늘에서 내려온 것처럼 늘어져 있었다.<br>올려다보아도 종은 없었다. 종이 걸려 있던 들보마저 썩어 떨어진 지 오래였다.<br>그런데 줄이 흔들렸다. 바람 한 점 없는데, 누가 위에서 당기는 것처럼. 끼익. 끼익.<br>멀리 묘역 깊은 곳에서, 그 박자에 맞추어 무언가 낮게 울었다.",
    choices: [
      { label: "줄을 끊는다", pick: "member", fx: [{ op: "bossIf", boss: "funeralBell", fx: [{ op: "flag", key: "bellCut" }], else: [{ op: "gold", n: 30 }] }, { op: "mark", who: "pick", key: "dimEyes", dur: 2 }],
        hint: "보스 '장송의 종'의 타종이 늦게 찬다. 이번 막 보스가 다르면 골드 30을 얻는다. 줄을 끊은 대원은 저주 '흐린 눈'에 걸린다 (2전투)", text: "{고른:이} 칼을 대자 줄이 살아 있는 것처럼 손목을 감아 왔다. 이를 악물고 그었다. 힘줄 끊어지는 소리가 났다.<br>메아리가 묘역 끝까지 퍼져 나갔다가 돌아오지 않았다. {고른}의 눈앞에 검은 얼룩이 남아 지워지지 않았다." },
      { label: "줄을 당긴다", fx: [{ op: "flag", key: "three" }, { op: "mark", who: "all", key: "keenWill", dur: "act" }], text: "줄을 쥐고 힘껏 잡아당겼다.<br>데엥—.<br>종이 없는데 종소리가 울렸다. 뼛속까지 떨리는 소리에 심장이 빠르게 뛰었다. 그리고 묘역 곳곳에서, 흙이 들썩이기 시작했다." },
    ] },
  halfGrave: { name: "파다 만 무덤", tone: "zero", pool: 1, w: 2,
    text: "길 한복판에 구덩이가 입을 벌리고 있었다. 사람 하나가 들어가고도 남을 깊이. 흙더미에는 삽이 꽂힌 채였다.<br>흙이 아직 축축했다. 조금 전까지 누가 파고 있었다는 뜻이다. 누구를 묻으려던 것인지는 알 수 없었다.<br>횃불을 기울이자 바닥이 꿈틀거렸다. 흙 속에서 손 하나가 솟아 허공을 움켜쥐었다.<br>그 손가락 사이에서, 무언가 반짝였다.",
    choices: [
      { label: "내려간다", pick: "member", roll: [
        { w: 1, fx: [{ op: "hurt", who: "pick", k: 0.15 }, { op: "essGain", group: "monster" }], text: "{고른:이} 구덩이로 미끄러져 내려갔다. 썩은 손이 발목을 움켜쥐었다. 손톱이 살을 파고드는 것을 참으며 바닥을 더듬었다.<br>손끝에 차가운 것이 닿았다. 주인을 잃고 식어 버린 정수였다." },
        { w: 1, fx: [{ op: "hurt", who: "pick", k: 0.15 }, { op: "gear", n: 1 }], text: "{고른:이} 구덩이로 미끄러져 내려갔다. 흙벽에서 손들이 뻗어 나와 옷과 살을 할퀴었다.<br>부서진 관 조각을 젖히자 천에 싸인 것이 나왔다. 함께 묻힐 물건이었다. 죽은 이에게는 이제 필요 없었다." },
      ], hint: "고른 대원이 최대 체력의 15%만큼 다친다. 무언가 일어난다" },
      { label: "구덩이를 메운다", fx: [{ op: "karma", n: 1, t: "파다 만 무덤을 메워 준 일" }, { op: "bossIf", boss: "graveDigger", fx: [{ op: "flag", key: "coffinCut" }], else: [{ op: "mark", who: "all", key: "company", dur: 2 }] }],
        hint: "보스 '왕의 묘혈꾼'이 빈 관을 하나 적게 놓는다. 이번 막 보스가 다르면 모두가 축복 '동행'을 얻는다 (2전투)", text: "번갈아 삽을 잡았다. 흙이 떨어질 때마다 아래에서 긁는 소리가 났다. 드득. 드득. 드득.<br>마지막 한 삽을 다져 넣자 소리가 멎었다. 누가 시키지도 않았는데, 모두 잠깐 고개를 숙였다." },
    ] },
  graveRobber: { name: "도굴꾼", tone: "zero", pool: 1, w: 2,
    text: "흙 파는 소리가 났다. 죽은 자의 삽질이라기에는 너무 서툴렀다.<br>비석 뒤에서 사내 하나가 벌떡 일어났다. 산 사람이었다. 얼굴은 흙투성이였고, 등에 진 자루는 제 몸집만 했다.<br>\"어이, 어이. 칼은 좀 내리고.\" 사내가 두 손을 들며 누런 이를 드러냈다. 눈은 웃지 않았다.<br>\"반 나누자. 아니면 입 다물든가. 저것들이 깨면 너나 나나 끝이야.\"",
    choices: [
      { label: "함께 판다", fx: [{ op: "gold", n: 80 }, { op: "gear", n: 1 }, { op: "mark", who: "all", key: "graveGrudge", dur: 3 }, { op: "karma", n: -1, t: "잠든 이들의 관을 파헤친 일" }, { op: "mem", key: "robber", v: "dug" }, { op: "later", key: "robberHole", in: 4 }], text: "관 뚜껑이 비명을 지르며 열렸다. 반지, 잔, 허리띠. 사내의 손은 빨랐고 망설임이 없었다.<br>마지막 관에서 {앞:은} 시신과 눈이 마주쳤다. 분명히 감겨 있던 눈이었다. 사내는 제 몫을 지고 이미 달아난 뒤였다." },
      { label: "입막음 값을 치른다", cost: { gold: 40 }, fx: [{ op: "reveal" }, { op: "mem", key: "robber", v: "paid" }, { op: "later", key: "robberHole", in: 4 }], text: "금화를 깨물어 보고 나서야 사내의 어깨에서 힘이 빠졌다. \"말이 통하네.\"<br>사내가 삽 끝으로 흙바닥에 길을 그렸다. 이쪽은 빈 방, 이쪽은 송장 밭. 몇 번이고 드나든 사람의 지도였다." },
      { label: "쫓아낸다", fx: [{ op: "battle", enemies: ["graveKeeper", "archer"], fx: [{ op: "gold", n: 60 }, { op: "karma", n: 1, t: "도굴꾼에게서 무덤을 지킨 일" }, { op: "mem", key: "robber", v: "chased" }, { op: "later", key: "robberHole", in: 4 }] }], hint: "무덤지기 해골, 해골 궁수와 싸운다. 이기면 골드 60을 더 얻는다", text: "\"좋게 말로 할 것이지!\" 사내가 욕을 뱉으며 달아났다. 달아나면서, 무덤지기의 종을 힘껏 걷어찼다. 땡그랑!<br>흙이 들썩였다. 녹슨 방패를 든 뼈가 천천히 몸을 일으켰다. 그 뒤에서 활시위 당기는 소리가 났다." },
    ] },
  keeperHut: { name: "무덤지기의 오두막", tone: "good", pool: 1, w: 2,
    text: "비석 사이에 낮은 오두막이 웅크리고 있었다. 문에는 녹슨 방패가 문패처럼 걸려 있었다.<br>두드려도 대답이 없었다. 안으로 들어서자 따뜻한 공기가 얼굴을 감쌌다. 화로에는 불이 살아 있고, 의자는 두 개였다.<br>벽에는 작은 글씨로 날짜가 새겨져 있었다. 마지막 날짜는 왕국이 무너진 날보다 한참 뒤였다.<br>주인이 잠깐 자리를 비운 것 같았다. 살아 있는 주인인지는 알 수 없었다.",
    choices: [
      { label: "쉬어 간다", fx: [{ op: "heal", who: "all", k: 0.25 }], text: "화로 옆에 둘러앉았다. 장작이 타닥타닥 튀는 소리에 눈꺼풀이 무거워졌다. 며칠 만의 잠이었다.<br>깨어 보니 누군가 모포를 덮어 놓았다. 일행의 것이 아니었다." },
      { label: "방패를 가져간다", fx: [{ op: "karma", n: -1, t: "무덤지기의 문패를 떼어 간 일" }, { op: "gearKey", key: "doorShield" }], hint: "희귀 장비 '문에 걸린 방패'를 얻는다 (체력 +30, 방어 +3)", text: "방패를 떼어 내자 문이 앓는 소리를 내며 저절로 열렸다. 문을 붙들고 있던 것이 이 방패였던 모양이다.<br>뒷면에 손때 묻은 글씨가 있었다. 「돌아올 때까지.」" },
      { label: "둘 다 한다", fx: [{ op: "karma", n: -2, t: "무덤지기의 불을 쬐고 방패까지 훔친 일" }, { op: "heal", who: "all", k: 0.25 }, { op: "battle", enemies: ["graveKeeper", "graveKeeper"], fx: [{ op: "gearKey", key: "doorShield" }] }],
        hint: "모두 최대 체력의 25%를 회복한 뒤 무덤지기 해골 2마리와 싸운다. 이기면 장비 '문에 걸린 방패'를 얻는다", text: "단잠이었다. 그래서 문밖의 발소리를 늦게 들었다.<br>덜그럭, 덜그럭. 집주인 둘이 문간에 서 있었다. 하나가 빈 문짝을 보고, 그다음 {앞}의 손에 들린 방패를 보았다." },
    ] },
  confessional: { name: "시체 사제의 고해소", tone: "good", pool: 1, w: 2,
    text: "무너진 예배당 한쪽에 고해소만이 멀쩡하게 서 있었다. 향냄새가 났다. 그 밑에, 향으로도 가려지지 않는 냄새가 있었다.<br>\"들어오너라.\" 칸막이 너머에서 부드러운 목소리가 났다. \"죄를 말하라. 덜어 주겠다.\"<br>격자 사이로 낡은 소매와 깍지 낀 손이 보였다. 손가락의 색이 좋지 않았다.<br>\"무거웠겠구나.\" 이상하게도, 그 한마디에 목이 메었다.",
    choices: [
      { label: "고해한다", pick: "member", pickNeed: "curse", fx: [{ op: "cure", who: "pick" }], hint: "고른 대원의 저주 가운데 가장 오래 남는 것을 지운다", text: "{고른:이} 낮은 목소리로 한참을 이야기했다. 밖에서는 들리지 않았고, 아무도 묻지 않았다.<br>목소리가 알아들을 수 없는 말을 외웠다. 어깨를 누르던 것이 연기처럼 빠져나가 칸막이 저쪽으로 넘어갔다." },
      { label: "남의 죄까지 말한다", cost: { gold: 30 }, need: { curse: true }, fx: [{ op: "cure", who: "all", all: true }], text: "헌금함에 동전을 넣고, 하나도 빠짐없이 말했다. 제 죄와 남의 죄, 죽은 동료의 죄까지.<br>칸막이 너머가 오래 조용했다. \"...참 많이도 지고 왔구나.\" 그 말과 함께 모두의 어깨가 가벼워졌다." },
      { label: "칸막이를 연다", fx: [{ op: "battle", enemies: ["corpsePriest", "bloated"], fx: [{ op: "essGain", key: "corpsePriest" }] }], hint: "시체 사제, 부푼 시체와 싸운다. 이기면 검은 경전의 정수를 얻는다", text: "{앞:이} 칸막이를 힘껏 젖혔다.<br>사제복을 입은 시체가 무릎에 검은 경전을 펴 놓고 앉아 있었다. 턱이 천천히 움직였다. \"고해는... 끝나지 않았다.\"<br>의자 밑에서 퉁퉁 부은 것이 기어 나왔다." },
      { label: "떠난다", leave: true },
    ] },
  ashRain: { name: "재의 비", tone: "bad", pool: 1, w: 2,
    text: "처음에는 눈인 줄 알았다. 손바닥에 앉은 것은 녹지 않고 부스러졌다.<br>재였다. 잿빛 하늘이 통째로 부서져 내리고 있었다. 비석도, 길도, 발자국도 순식간에 같은 색이 되었다.<br>숨을 들이쉴 때마다 가시를 삼킨 것처럼 목이 탔다.<br>피할 지붕은 보이지 않았다. 재는 점점 굵어졌다.",
    choices: [
      { label: "천으로 덮고 버틴다", fx: [{ op: "flag", key: "ash" }], text: "젖은 천으로 입과 짐을 감쌌다. 천은 금세 돌처럼 무거워졌고, 식량 자루 속까지 잿가루가 파고들었다.<br>그날부터 무엇을 먹어도 재 맛이 났다. 절반은 버려야 했다." },
      { label: "대신 맞는다", pick: "member", fx: [{ op: "mark", who: "pick", key: "frailty", dur: "act" }], hint: "고른 대원만 저주 '쇠약'에 걸린다 (막 끝까지). 나머지는 무사하다", text: "\"뒤에 붙어.\" {고른:이} 망토를 넓게 펼치고 맨 앞에 섰다. 재가 그 등 위에 소리 없이 쌓였다.<br>비가 그쳤을 때 {고른:은} 잿빛 석상처럼 서 있었다. 기침을 하자 입에서 검은 것이 나왔다." },
      { label: "재 속을 달린다", fx: [{ op: "hurt", who: "all", k: 0.15 }], text: "숨을 참고 달렸다. 참을 수 없게 되었을 때도 달렸다. 재가 불씨를 품은 채 살갗에 들러붙었다.<br>처마 밑에 쓰러져 토하듯 기침을 했다. 살아 있다는 것을, 목의 통증이 알려 주었다." },
    ] },
  plaguePit: { name: "역병 구덩이", tone: "bad", pool: "common",
    text: "발밑이 꺼졌다.<br>떨어지는 시간은 짧았고, 닿은 곳은 물컹했다. 그것이 무엇인지 깨닫자마자 모두가 숨을 멈추었다.<br>시체였다. 검은 반점이 뒤덮인 시체들이 켜켜이 쌓여 있었다. 역병이 돌던 해에 마을 하나를 통째로 쏟아부은 구덩이였다.<br>썩은 공기가 눈을 찔렀다. 벽은 미끄러웠고, 위의 빛은 손바닥만 했다.",
    choices: [
      { label: "식량으로 입을 막는다", cost: { food: 3 }, fx: [], hint: "피해 없음", text: "마른 빵을 천에 뭉쳐 입과 코를 틀어막았다. 식량 자루를 딛고, 위로, 또 위로.<br>빠져나온 뒤에도 한동안 아무도 입을 막은 손을 떼지 못했다. 빵은 구덩이에 두고 왔다." },
      { label: "그대로 빠져나온다", fx: [{ op: "mark", who: "all", key: "plague", dur: 3 }], text: "숨을 참고 기어오르기에는 벽이 너무 높았다. 결국 모두 한 번씩은 들이마셨다.<br>밖으로 나오자 누군가 기침을 했다. 그 소리를 들은 것은 모두였지만, 말을 꺼내는 이는 없었다." },
      { label: "한 명이 동료를 밀어 올린다", need: { members: 2 }, pick: "member", fx: [{ op: "karma", n: 1, t: "역병 구덩이에서 동료를 먼저 올려 보낸 일" }, { op: "mark", who: "pick", key: "plague", dur: "act" }, { op: "maxHp", who: "pick", k: -0.05 }], text: "\"먼저 가.\" {고른:이} 시체 더미에 발을 묻고 어깨를 내주었다. 동료들이 그 어깨를 밟고 빛으로 올라갔다.<br>밧줄이 내려왔을 때 {고른:은} 이미 오래 숨을 쉰 뒤였다. 웃어 보였지만, 입술이 검었다." },
    ] },
  // ---- 시리즈: 혼주의 행렬 (1막 고유, 구현 46번) ----
  bridal1: { name: "빈 가마", tone: "zero", pool: "series", series: { key: "bridal", part: 1 },
    text: "삐걱. 덜컹. 삐걱. 덜컹.<br>안개 속에서 노인 하나가 가마를 끌고 나왔다. 흰 천을 드리운 혼례 가마였다. 바퀴 하나가 없어, 걸음마다 한쪽 모서리가 땅을 긁었다.<br>가마 안은 비어 있었다.<br>\"딸을 데리러 간다.\" 묻지도 않았는데 노인이 말했다. \"혼례가 늦어졌다. 조금, 늦어졌을 뿐이다.\"<br>손에 든 작은 등불이 꺼질 듯 흔들렸다. 노인은 그것을 제 목숨처럼 감싸 쥐고 있었다.",
    choices: [
      { label: "가마를 함께 끈다", cost: { food: 2 }, pick: "member", fx: [{ op: "mark", who: "pick", key: "company", dur: "act" }, { op: "series", key: "bridal", route: "company" }, { op: "karma", n: 1, t: "빈 가마를 함께 끈 일" }], text: "{고른:이} 바퀴 없는 쪽을 어깨로 받쳤다. 가마는 생각보다 무거웠다. 비어 있는데도.<br>노인은 고맙다는 말을 하지 않았다. 한참을 걷고서야 중얼거렸다. \"하웰이다. 내 이름은.\"" },
      { label: "등불을 빼앗는다", fx: [{ op: "gold", n: 40 }, { op: "reveal" }, { op: "series", key: "bridal", route: "loot" }, { op: "karma", n: -2, t: "가마 끄는 노인의 등불을 빼앗은 일" }], text: "노인의 손가락은 마른 가지 같았다. 하나씩 펴는 데 힘이 들지 않았다. 품에서 금화도 떨어졌다. 등불을 들자 앞길이 환히 드러났다.<br>\"등불이 없으면.\" 노인이 빈손을 쥐었다 폈다. \"그 애가 나를 못 찾는다.\"<br>등불 바닥에는 이름 둘이 새겨져 있었다. 하웰. 그리고 에다." },
    ] },
  bridal2a: { name: "하객들의 식탁", tone: "zero", pool: "series", series: { key: "bridal", part: 2, route: ["company"] },
    text: "안개가 걷히자 긴 식탁이 나타났다. 상복을 입은 시체들이 줄지어 앉아, 재가 담긴 접시를 앞에 두고 있었다.<br>혼례 잔치였다.<br>하웰이 상석으로 걸어가 종이 한 장을 집었다. 혼서였다. 어깨 너머로 맨 아랫줄이 보였다. 아버지의 이름. 그리고 받은 금의 액수.<br>종이를 접는 손이 걷잡을 수 없이 떨렸다. \"...읽지 마라.\" 애원에 가까운 목소리였다. \"읽지, 마라.\"",
    choices: [
      { label: "혼서를 태워 준다", pick: "member", fx: [{ op: "karma", n: 1, t: "노인의 혼서를 태워 준 일" }, { op: "mark", who: "pick", key: "clearMind", dur: "act" }, { op: "series", key: "bridal", route: "comfort" }], text: "{고른:이} 노인의 손에서 혼서를 빼내 촛불에 가져다 댔다. 이름이 타고, 액수가 타고, 마지막으로 붉은 인장이 녹았다.<br>아무도, 아무것도 보지 못했다. 그렇게 하기로 했다. 하웰은 오래도록 고개를 숙이고 있었다." },
      { label: "혼서를 소리 내어 읽는다", fx: [{ op: "karma", n: -1, t: "노인 앞에서 혼서를 소리 내어 읽은 일" }, { op: "series", key: "bridal", route: "penance" }, { op: "battle", enemies: ["graveKeeper", "graveKeeper", "corpsePriest"], fx: [{ op: "gold", n: 50 }] }],
        hint: "무덤지기 해골 2마리, 시체 사제와 싸운다. 이기면 골드 50을 더 얻는다", text: "한 줄씩, 소리 내어 읽었다. 이름이 나왔을 때 하웰이 주저앉았다. 액수가 나왔을 때 짐승 같은 울음이 터졌다.<br>울음이 그치자 노인은 제 발로 일어섰다. \"내가 보냈다. 그러니... 내가 가야겠다.\"<br>그 소리에, 식탁의 하객들이 하나둘 고개를 들었다." },
    ] },
  bridal2b: { name: "등불 없는 밤", tone: "bad", pool: "series", series: { key: "bridal", part: 2, route: ["loot"] },
    text: "소리가 따라왔다. 삐걱. 덜컹. 멈추면 함께 멈추었고, 걸으면 다시 따라왔다. 바퀴 하나가 없는 소리였다.<br>어둠 속에서 하웰이 걸어 나왔다. 눈이 우유처럼 하얗게 비어 있었다. 발에서는 살 끌리는 소리가 났다. 아직 사람인지, 아닌지.<br>\"등불을... 다오.\" 노인이 두 손을 내밀었다. \"그 애가 나를 못 찾는다. 그 애는, 어두운 걸 무서워한다.\"",
    choices: [
      { label: "등불을 돌려준다", fx: [{ op: "karma", n: 2, t: "빼앗은 등불을 돌려준 일" }, { op: "payBack", gold: 40, food: 3 }, { op: "series", key: "bridal", route: "forgive" }], hint: "골드 40을 돌려준다. 골드가 모자라면 식량 3개를 준다", text: "등불에 빼앗은 몫까지 얹어 돌려주었다. 노인은 등불 말고는 보지도 않았다. 두 손으로 받아 가슴에 안았다.<br>하얗던 눈에 천천히 초점이 돌아왔다. 그 안에서 불빛이 작게 흔들렸다." },
      { label: "모른 척한다", fx: [{ op: "karma", n: -1, t: "등불 없는 노인을 모른 척한 일" }, { op: "series", key: "bridal", route: "dead" }], hint: "아무 일도 없다 (지금은)", text: "돌아보지 않고 걸었다. 등불을 망토 안에 감추고, 빠르게, 더 빠르게.<br>바퀴 소리가 멀어졌다. 멀어졌다고 생각했다. 그날 밤 자리에 눕자, 귀밑에서 삐걱, 하는 소리가 났다." },
    ] },
  bridal3a: { name: "문 앞에서", tone: "good", pool: "series", series: { key: "bridal", part: 3, route: ["comfort"] },
    text: "묘역의 문이 보이는 언덕에서 하웰이 가마를 내려놓았다. 먼 길을 온 사람의 숨이었다.<br>\"여기까지면 됐다. 그 애는 집으로 오는 길을 안다. 어릴 때부터 그랬다.\"<br>노인은 가마에 등을 기대고 앉아 등불을 무릎에 올려놓았다. 조금 있다가 깨워 달라고 했다.<br>새벽에 등불이 꺼졌다. 아무리 불러도, 하웰은 일어나지 않았다.",
    choices: [
      { label: "배웅한다", fx: [{ op: "essGain", key: "bridalHost" }, { op: "bossIf", boss: "ashBride", fx: [{ op: "flag", key: "brideVeil", n: 1 }] }, { op: "series", key: "bridal", end: true }],
        hint: "혼주의 정수를 얻는다. 보스 '재의 신부'는 면사포를 1스택 덜 두르고 나온다", text: "꺼진 등불을 가마의 처마에 걸어 두었다. 돌아오는 이가 볼 수 있도록.<br>노인이 앉았던 자리에 작은 빛 하나가 남아 있었다. 손에 쥐자, 누군가의 손을 잡은 것처럼 따뜻했다." },
    ] },
  bridal3b: { name: "문 앞에서", tone: "good", pool: "series", series: { key: "bridal", part: 3, route: ["forgive"] },
    text: "묘역의 문이 보이는 언덕에서 하웰이 가마를 내려놓았다. 등불을 돌려받은 뒤로 그는 한마디도 하지 않았다.<br>원망도, 용서한다는 말도 없었다. 다만 몇 번인가, 뒤따르는 이들의 발밑을 등불로 비추어 주었다.<br>노인은 가마에 기대앉아 먼 곳을 보았다. 그 눈이 한 번, 반가운 사람을 본 것처럼 커졌다.<br>새벽에 등불이 꺼졌다. 하웰은 일어나지 않았다.",
    choices: [
      { label: "배웅한다", fx: [{ op: "essGain", key: "bridalHost" }, { op: "series", key: "bridal", end: true }], hint: "혼주의 정수를 얻는다", text: "가마의 흰 천을 걷어 노인을 덮어 주었다. 미안하다는 말은 너무 늦어서, 하지 못했다.<br>그가 남긴 빛을 챙겼다. 쥔 손이 한동안 무거웠다." },
    ] },
  bridal3c: { name: "혼례에 가는 아버지", tone: "good", pool: "series", series: { key: "bridal", part: 3, route: ["penance"] },
    text: "하웰은 혼서를 곱게 접어 품에 넣었다. 며칠 사이에 십 년은 늙은 얼굴이었다. 그런데도 허리는 전보다 곧았다.<br>\"내 손으로 이름을 적었다. 그러니 내 발로 데리러 간다.\"<br>가마는 두고 간다고 했다. 이번에는 태워 보내는 것이 아니라, 손을 잡고 걸어 나올 거라고.<br>노인이 묘역 깊은 곳을 바라보았다. 그쪽에서 희미하게 재가 흩날렸다.",
    choices: [
      { label: "보낸다", fx: [{ op: "bossIf", boss: "ashBride", fx: [{ op: "flag", key: "penance" }, { op: "flag", key: "brideVeil", n: 0 }], else: [{ op: "essGain", key: "lateLetter" }] }, { op: "series", key: "bridal", end: true }],
        hint: "늦은 혼서의 정수로 이어진다. 이번 막 보스가 '재의 신부'라면 그가 딸을 붙잡아 줘서 싸우기 쉬워지고, 이긴 뒤에 정수를 얻는다. 아니라면 바로 얻는다", text: "노인의 뒷모습이 안개 속으로 들어갔다. 발소리가 한참 들리다가, 이윽고 들리지 않게 되었다.<br>붙잡아야 했을지도 모른다. 아무도 그러지 않았다." },
    ] },
  bridal3d: { name: "바퀴 하나 없는 가마", tone: "bad", pool: "series", series: { key: "bridal", part: 3, route: ["dead"] },
    text: "가마가 길을 막고 있었다. 흰 천은 검게 썩었고, 바퀴 하나가 없는 쪽으로 비스듬히 기울어 있었다.<br>그 위에 하웰이 앉아 있었다. 목이 꺾인 채로, 빈손을 등불 든 모양으로 쥐고서.<br>\"혼례에...\" 벌어진 입에서 흙이 쏟아졌다. \"하객이... 모자라다.\"<br>땅이 갈라지고, 뼈들이 축하객처럼 하나둘 일어서기 시작했다.",
    choices: [
      { label: "싸운다", fx: [{ op: "series", key: "bridal", end: true }, { op: "battle", enemies: ["risenBone", "lostHost", "risenBone"], fx: [{ op: "essGain", key: "lantern" }, { op: "bossIf", boss: "ashBride", fx: [{ op: "flag", key: "brideVeil", n: 3 }] }] }],
        hint: "등불 잃은 혼주, 되살아난 뼈 2마리와 싸운다. 이기면 꺼진 등불의 정수를 얻는다. 대신 보스 '재의 신부'가 면사포를 1스택 더 두르고 나온다", text: "{앞:이} 빼앗았던 등불을 높이 들었다. 하얀 눈이 그 빛을 알아보았다.<br>\"내... 등불.\" 더 이상 애원하는 목소리가 아니었다." },
    ] },
  // ---- 시리즈: 측량사의 줄자 (막을 넘는다, 한 막에 한 편, 구현 46번) ----
  survey1: { name: "길 잃은 측량사", tone: "zero", pool: "series", series: { key: "surveyor", part: 1 },
    text: "길이 뚝 끊겨 있었다. 벼랑 끝에 여자 하나가 걸터앉아 쇠줄자를 감고 있었다. 드르륵, 드르륵.<br>\"길이 바뀌었다.\" 여자가 돌아보지도 않고 말했다. \"어제 잰 것과 다르다. 지도가 틀릴 리 없는데.\"<br>한쪽 발목이 자줏빛으로 부어 있었다. 여자는 그것을 남의 발처럼 내버려 두었다.<br>무릎 위에는 모서리가 닳아 둥글어진 지도책이 놓여 있었다. 장마다 숫자가 빽빽했다. 하루 이틀에 채운 것이 아니었다.",
    choices: [
      { label: "식량을 나눠 준다", cost: { food: 3 }, pick: "member", fx: [{ op: "mark", who: "pick", key: "pathfinder", dur: "act" }, { op: "series", key: "surveyor", route: "mate" }, { op: "karma", n: 1, t: "길 잃은 측량사에게 빵을 내민 일" }], text: "{고른:이} 빵을 내밀자 여자는 한참 만에, 그것이 먹는 것임을 떠올린 얼굴을 했다.<br>\"마렌이다. 왕실 측량사.\" 다 먹고 나서 여자가 말했다. \"...였다.\" 그리고 지도책의 한 장을 {고른} 쪽으로 돌려 주었다." },
      { label: "지도 한 장을 산다", cost: { gold: 50 }, fx: [{ op: "flag", key: "rooms", n: 1, add: true }, { op: "series", key: "surveyor", route: "trade" }], hint: "이번 막에서 두 칸 앞 방까지 모두 보인다", text: "\"값은 정확히 받는다.\" 마렌이라고 이름을 밝힌 여자는 금화를 하나하나 세고, 지도 한 장을 칼로 반듯하게 잘라 냈다.<br>\"길이 또 바뀌면, 그건 내 탓이 아니다.\" 조금 분해 보이는 얼굴이었다." },
      { label: "지도책을 빼앗는다", fx: [{ op: "flag", key: "scout", n: 40, add: true }, { op: "series", key: "surveyor", route: "thief" }, { op: "karma", n: -2, t: "측량사의 지도책을 빼앗은 일" }], hint: "이번 막에서 두 칸 앞 방이 더 자주 보인다 (+40%p)", text: "낚아채는 것은 쉬웠다. 여자는 일어서지 못했다. 부은 발목이 돌바닥에 끌렸다.<br>\"그건.\" 목소리가 처음으로 떨렸다. \"그건, 십 년이다.\"<br>표지 안쪽에 이름이 적혀 있었다. 마렌. 드르륵, 하고 줄자 감는 소리가 오래 따라왔다." },
    ] },
  survey2a: { name: "줄자의 끝", tone: "zero", pool: "series", series: { key: "surveyor", part: 2, route: ["mate"] },
    text: "내려가는 길목에서 마렌이 기다리고 있었다. 며칠을 앉아 있었는지 어깨에 먼지가 하얗게 쌓여 있었다.<br>반가워하는 대신, 그녀는 기침을 했다. 입을 막았던 손수건이 붉었다.<br>\"깊을수록 숨이 짧아진다. 재 보니 그렇다.\" 남의 일처럼 말하고, 마렌은 다시 줄자를 집었다. \"그래도 멈출 수는 없다.\"<br>쇠줄자를 든 손이 가늘게 떨렸다.",
    choices: [
      { label: "줄자를 대신 든다", pick: "member", fx: [{ op: "karma", n: 1, t: "지친 측량사의 줄자를 대신 든 일" }, { op: "mark", who: "pick", key: "dryWound", dur: 3 }, { op: "pieceSoon" }, { op: "flag", key: "scout", n: 30, add: true }, { op: "series", key: "surveyor", route: "mate" }],
        hint: "고른 대원이 저주 '마른 상처'에 걸린다 (3전투). 가까운 지도 조각까지의 길이 드러나고, 이번 막에서 두 칸 앞 방이 더 자주 보인다 (+30%p)", text: "{고른:이} 말없이 줄자를 받아 들었다. 쇠줄이 생각보다 무거웠다. 이걸 십 년을 들고 다녔다고 했다.<br>마렌이 부르면 재고, 재면 마렌이 적었다. 손바닥이 갈라져 피가 배었지만, 지도 위에 처음 보는 길 하나가 그어졌다." },
      { label: "쉬게 하고 먼저 간다", fx: [{ op: "food", n: 2 }, { op: "series", key: "surveyor", route: "mate" }], text: "마렌은 고집을 부리다가, 벽에 기댄 채 그대로 잠들 뻔했다.<br>\"나중에 따라가겠다.\" 그녀가 제 몫의 식량을 밀어 주었다. \"걸음 수를 세어 둬라. 꼭.\"" },
    ] },
  survey2b: { name: "줄자의 끝", tone: "zero", pool: "series", series: { key: "surveyor", part: 2, route: ["trade"] },
    text: "\"늦었군.\" 마렌이 바닥에 펼친 지도 두 장 뒤에서 말했다. 발목은 나은 것 같았지만 얼굴빛이 좋지 않았다.<br>\"이번 층이다. 재는 데 손가락 하나가 들었다.\" 장갑 한쪽이 홀쭉했다. \"그래서 값이 올랐다.\"<br>농담인지 아닌지 알 수 없는 얼굴이었다. 지도 위에는 지름길 하나가 붉게 그어져 있었다.",
    choices: [
      { label: "산다", cost: { gold: 80 }, fx: [{ op: "piece" }, { op: "series", key: "surveyor", route: "trade" }], hint: "지도 조각 +1", text: "마렌은 이번에도 금화를 끝까지 세었다.<br>\"붉은 선을 따라가라. 내가 직접 걸은 길이다.\" 건네받은 지도 조각이 아직 그녀의 체온으로 따뜻했다." },
      { label: "사지 않는다", fx: [{ op: "series", key: "surveyor", route: "trade" }], text: "마렌은 서운한 기색도 없이 지도를 접었다.<br>\"다음에.\" 그러고는 덧붙였다. \"다음이 있으면.\"" },
    ] },
  survey2c: { name: "줄자의 끝", tone: "bad", pool: "series", series: { key: "surveyor", part: 2, route: ["thief"] },
    text: "드르륵. 드르륵. 아는 소리였다.<br>마렌이 무릎을 꿇고 바닥을 재고 있었다. 지도책이 없으니 벽에, 소매에, 제 팔뚝에 숫자를 적고 있었다. 처음부터. 다시, 처음부터.<br>손가락 둘이 검게 얼어 있었다. 그 손으로도 눈금은 한 칸도 틀리지 않았다.<br>발소리를 들었을 텐데, 그녀는 고개를 들지 않았다.",
    choices: [
      { label: "지도책을 돌려준다", pick: "member", fx: [{ op: "karma", n: 2, t: "빼앗은 지도책을 돌려준 일" }, { op: "mark", who: "pick", key: "graveGrudge", dur: 2 }, { op: "series", key: "surveyor", route: "mate" }], hint: "고른 대원이 저주 '무덤의 원한'에 걸린다 (2전투). 그녀와의 이야기가 바뀐다", text: "{고른:이} 지도책을 그녀 앞에 내려놓았다. 줄자 소리가 멈추었다.<br>마렌은 한 장씩 넘겨 빠진 곳이 없는지 확인했다. 고맙다고도, 괜찮다고도 하지 않았다. 다만 그 눈이 오래 {고른}에게서 떨어지지 않았다." },
      { label: "지나친다", fx: [{ op: "karma", n: -1, t: "쓰러진 측량사를 지나친 일" }, { op: "series", key: "surveyor", route: "thief" }], hint: "아무 일도 없다 (지금은)", text: "발소리를 죽여 지나갔다. 그녀도 모르는 척해 주었다.<br>쇠줄 끌리는 소리가 등 뒤에 남았다. 드르륵. 가방 속의 지도책이 돌처럼 무거웠다." },
    ] },
  survey3a: { name: "여백의 이름", tone: "good", pool: "series", series: { key: "surveyor", part: 3, route: ["mate"] },
    text: "마렌은 벽에 기대앉아 마지막 장을 그리고 있었다. 이제는 기침도 하지 않았다. 할 힘이 없는 것 같았다.<br>지도가 끝나자 그녀는 여백에 무언가를 적기 시작했다. 이름이었다. 함께 걸은 이들의 이름. {앞}의 이름도 거기 있었다.<br>\"여기까지 쟀다.\" 마렌이 웃었다. 처음 보는 얼굴이었다. \"나머지는 너희가 걸어라.\"<br>툭, 하고 펜이 떨어졌다.",
    choices: [
      { label: "지도를 받는다", fx: [{ op: "essGain", key: "surveyor" }, { op: "flag", key: "revealAct" }, { op: "series", key: "surveyor", end: true }], hint: "측량사의 정수를 얻고, 이번 막의 지도가 모두 드러난다", text: "마지막 장의 잉크가 아직 젖어 있었다. 마르기를 기다렸다. 서두르는 사람은 없었다.<br>쇠줄자를 그녀의 손에 쥐여 주고, 지도를 품에 넣었다. 십 년이, 이렇게 가벼웠다." },
    ] },
  survey3b: { name: "값을 치른 이별", tone: "good", pool: "series", series: { key: "surveyor", part: 3, route: ["trade"] },
    text: "\"마지막 장이다.\" 마렌이 지도를 내밀었다. 값을 묻자 고개를 저었다. \"이번엔 공짜다. 손님이었으니까. ...하나뿐인.\"<br>그녀 뒤로 계단이 입을 벌리고 있었다. 아래로, 더 아래로.<br>\"지도에 없는 곳이 남았다. 재러 간다.\"<br>그러다 문득 생각났다는 듯, 손때 묻은 쇠줄자를 풀었다. \"이건 이제 짐이다. 걸음으로 재면 된다.\"",
    choices: [
      { label: "줄자를 받는다", fx: [{ op: "gearKey", key: "surveyorTape" }, { op: "series", key: "surveyor", end: true }], hint: "에픽 장비 '측량사의 쇠줄자'를 얻는다 (체력 +40, 공격 +3, 특수 효과 2개)", text: "쇠줄자는 아직 따뜻했다. 눈금마다 손톱으로 새긴 작은 표시가 있었다.<br>마렌은 한 번도 돌아보지 않고 내려갔다. 하나, 둘, 셋. 걸음을 세는 목소리가 계단 아래로 천천히 작아졌다." },
    ] },
  survey3c: { name: "측량사의 망령", tone: "bad", pool: "series", series: { key: "surveyor", part: 3, route: ["thief"] },
    text: "드르륵.<br>꿈에서도 듣던 소리가 눈앞의 어둠에서 났다. 얼어붙은 손가락이 바닥을 더듬으며 기어 나왔다. 하나, 둘, 셋. 걸음을 세고 있었다. 걸을 다리가 없는데도.<br>\"돌려줘.\" 서리 낀 입술이 움직였다. \"아직... 다 못 쟀다.\"<br>가방 속 지도책이 저 혼자 펄럭거렸다.",
    choices: [
      { label: "싸운다", fx: [{ op: "series", key: "surveyor", end: true }, { op: "battle", enemies: ["surveyorGhost"], extra: 1, fx: [{ op: "essGain", key: "stolenMap" }] }],
        hint: "측량사의 망령, 몬스터 1마리와 싸운다. 이기면 훔친 지도의 정수를 얻는다. 빼앗았던 지도책은 망령과 함께 재가 된다", text: "{앞:이} 지도책을 꺼내 들었다. 망령의 빈 눈이 그것을 따라 움직였다.<br>돌려받고 싶은 것은 책이 아니라 십 년이었다. 쇠줄이 채찍처럼 날아왔다." },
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
