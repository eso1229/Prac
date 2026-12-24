// 유물 (구현 39번~, content/relics.md). 파티 전체에 적용되는 패시브. 런 동안 유지되고, 팔거나 지울 수 없다. 수치는 여기서만 고친다. 규칙은 js/engine/relic.js
// 유물 하나: { name, grade, fx: { 효과 이름: 값 }, desc: 효과 글, line: 한 줄 설명 }
const RELIC_CONFIG = {
  // 등급 확률 (일반/희귀/에픽/레전더리 %). 유물 상자는 TREASURE_CONFIG.grades.relic (막 보정 포함)
  grades: { elite: [55, 35, 10, 0], boss: [0, 40, 45, 15] },
  allGold: 100, // 모두 가졌으면 대신 골드
};
const GAME_RELICS = {
  // 일반
  funeralWeight: { name: "장례 종의 추", grade: "common", fx: { discardAp: { n: 5, max: 15 } },
    desc: "카드 효과로 카드를 버릴 때마다 행동력을 5 얻는다 (한 턴에 15까지)", line: "흔들 때마다 누군가 고개를 든다." },
  rustyShackle: { name: "녹슨 족쇄", grade: "common", fx: { shackle: { n: 1, perTurn: 2 } },
    desc: "적을 밀거나 당길 때마다 그 적에게 약화를 1턴 건다 (한 턴에 2번까지)", line: "누가 묶였는지는 녹이 기억한다." },
  keeperLamp: { name: "묘지기의 등잔", grade: "common", fx: { lamp: 0.1 },
    desc: "회복하고 남은 양이 방어막으로 바뀐다 (한 번에 최대 체력의 10%까지)", line: "기름은 아껴 쓴다. 남은 것은 다음 밤에." },
  rustyDrum: { name: "녹슨 북", grade: "common", fx: { drum: { n: 5, perTurn: 3 } },
    desc: "다른 아군에게 버프를 걸면 그 아군이 방어막을 5 얻는다 (한 턴에 3번까지)", line: "박자를 맞추면 덜 아프다." },
  frostBell: { name: "서리 낀 방울", grade: "common", fx: { frostBell: { n: 1, perTurn: 2 } },
    desc: "적의 빙결이나 감전이 4스택이 될 때마다 카드를 1장 뽑는다 (한 턴에 2번까지)", line: "흔들 때마다 한기가 번진다." },
  walkerStaff: { name: "여행자의 지팡이", grade: "common", fx: { walker: 1 },
    desc: "새 방에 들어갈 때 드는 식량이 1개 줄어든다 (적어도 1개는 든다)", line: "길은 걸을수록 짧아진다." },
  undertakerTongs: { name: "장의사의 집게", grade: "common", fx: { tongs: 0.5 },
    desc: "얻을 때 장착한 정수 1개를 떼어 낼 수 있다. 마을 신전에서 정수를 제거하는 값도 절반이 된다", line: "빼낼 것은 빼낸다. 산 자든, 죽은 자든." },
  // 일반·희귀·에픽·레전더리 3·3·3·1 추가 (2026-12-23): 이미 있는 기믹에 이어지는 유물
  candleStub: { name: "눌어붙은 촛대", grade: "common", fx: { dotPlus: 2 },
    desc: "적이 화상과 중독으로 입는 피해가 매번 2 늘어난다", line: "불은 꺼져도 촛농은 뜨겁다." },
  thornKnocker: { name: "가시 돋친 문고리", grade: "common", fx: { thorn: { n: 5, perTurn: 3 } },
    desc: "반격할 때마다 그 대원이 방어막을 5 얻는다 (한 턴에 3번까지)", line: "두드린 손이 먼저 다친다." },
  tornBanner: { name: "찢긴 군기", grade: "common", fx: { banner: { n: 5, perTurn: 2 } },
    desc: "아군에게 격앙이 걸릴 때마다 행동력을 5 얻는다 (한 턴에 2번까지)", line: "찢어진 만큼 바람을 더 탄다." },
  // 희귀
  bloodBowl: { name: "피 묻은 그릇", grade: "rare", fx: { bloodBowl: 0.5 },
    desc: "희생한 대원은 잃은 체력의 절반만큼 방어막을 얻는다", line: "받은 것은 돌려준다. 같은 양만큼." },
  crookedScale: { name: "비뚤어진 저울", grade: "rare", fx: { zeroDraw: 1 },
    desc: "턴마다 처음 쓰는 비용 0 카드가 카드를 1장 뽑아 준다", line: "값이 없는 것은 무게도 없다." },
  barredDoor: { name: "빗장 걸린 문짝", grade: "rare", fx: { keepShield: 0.3 },
    desc: "턴이 시작될 때 아군의 방어막이 사라지지 않고 30% 남는다", line: "문은 부서져도 빗장은 남는다." },
  oldVestment: { name: "낡은 성의", grade: "rare", fx: { startWard: 1 },
    desc: "전투를 시작할 때 아군 전원이 1턴 동안 수호를 얻는다", line: "닳았어도 축복은 남았다." },
  herbPouch: { name: "약초 주머니", grade: "rare", fx: { herbPouch: ["exhaust", "despair", "fracture"] },
    desc: "턴이 시작될 때 탈진·좌절·골절 가운데 하나를 없앤다", line: "쓴 풀은 피로에 듣는다." },
  apothecaryBandage: { name: "약사의 붕대", grade: "rare", fx: { bandage: 1 },
    desc: "아군에게 걸리는 재생이 1턴 더 오래간다", line: "감은 자리는 오래 아문다." },
  ashCenser: { name: "재 묻은 향로", grade: "rare", fx: { censer: 1 },
    desc: "야영지에서 쉬는 대신 장착한 정수 1개를 없앨 수 있다. 식량은 들지 않는다", line: "향이 타는 동안, 하나를 놓아준다." },
  ramHead: { name: "공성추의 쇠머리", grade: "rare", fx: { bigDraw: { cost: 40, n: 1, perTurn: 1 } },
    desc: "비용을 40 이상 내고 카드를 쓰면 카드를 1장 뽑는다 (한 턴에 1번)", line: "느린 것이 문을 연다." },
  burntLetters: { name: "타다 남은 편지", grade: "rare", fx: { letters: { n: 5, perTurn: 3 } },
    desc: "쓴 카드가 제외될 때마다 체력이 가장 적게 남은 아군이 방어막을 5 얻는다 (한 턴에 3번까지)", line: "다 타지 않은 줄만 읽을 수 있다." },
  autopsyGloves: { name: "부검의의 장갑", grade: "rare", fx: { gloves: { min: 2, pct: 15 } },
    desc: "디버프가 둘 이상 걸린 적에게 주는 피해가 15% 늘어난다", line: "어디가 썩었는지는 손끝이 안다." },
  // 에픽 (구현 40번)
  bellHourglass: { name: "종지기의 모래시계", grade: "epic", fx: { apMax: 30 },
    desc: "행동력을 130까지 모을 수 있다 (원래 100)", line: "모래는 아래로만 쌓인다." },
  blackChalice: { name: "검은 성배", grade: "epic", fx: { chalice: { n: 1, poisonK: 0.1 } },
    desc: "적에게 거는 디버프가 1턴 더 오래간다. 빙결·감전 같은 디버프는 1스택 더 쌓이고, 중독은 더 강해진다", line: "마신 자는 오래 앓는다." },
  gallowsRope: { name: "처형대의 밧줄", grade: "epic", fx: { rope: { ap: 10, draw: 1, perTurn: 2 } },
    desc: "적을 쓰러뜨리면 행동력을 10 얻고 카드를 1장 뽑는다 (한 턴에 2번까지)", line: "하나가 떨어지면 다음 차례가 온다." },
  stoppedClock: { name: "멈춘 시계", grade: "epic", fx: { clock: { ap: 10, draw: 1, perTurn: 2 } },
    desc: "적이 기절할 때마다 행동력을 10 얻고 카드를 1장 뽑는다 (한 턴에 2번까지)", line: "바늘이 멈춘 동안은 우리 차례다." },
  shieldOath: { name: "방패꾼의 맹세", grade: "epic", fx: { shieldOath: { n: 1, perTurn: 2 } },
    desc: "도발한 대원을 공격한 적과, 다른 아군 대신 피해를 받게 만든 적에게 약화를 1턴 건다 (한 턴에 2번까지)", line: "대신 맞은 상처는 갚는다." },
  lockedRings: { name: "맞물린 반지", grade: "epic", fx: { rings: 15 },
    desc: "한 턴에 여러 대원이 같은 적을 공격하면, 두 번째 대원부터 피해가 15% 늘어난다", line: "혼자 끼면 헐겁다." },
  wallShard: { name: "성벽의 파편", grade: "epic", fx: { wallShard: 15 },
    desc: "방어막이 있는 대원이 주는 피해가 15% 늘어난다", line: "무너진 벽도 던지면 무기다." },
  nailPouch: { name: "못이 든 주머니", grade: "epic", fx: { nails: { ap: 10, perTurn: 2 } },
    desc: "공격 카드 한 장으로 적 둘 이상을 노리면 행동력을 10 얻는다 (한 턴에 2번까지)", line: "한 줌이면 여럿이 절뚝인다." },
  bloodNeedle: { name: "수혈 바늘", grade: "epic", fx: { needle: { n: 1, perTurn: 1 } },
    desc: "카드로 다른 아군을 회복시키면 그 아군에게 격앙을 1턴 건다 (한 턴에 1번)", line: "나눠 받은 피는 빨리 끓는다." },
  // 레전더리
  sealedCase: { name: "봉인된 기록함", grade: "legend", fx: { seal: 3 },
    desc: "턴이 끝날 때 손패를 3장까지 남길 수 있다. 다음 턴에도 카드를 평소만큼 뽑는다", line: "버린 날은 없다. 미뤄 둔 날만 있다." },
  plagueWell: { name: "마르지 않는 우물", grade: "legend", fx: { well: { keys: ["weak", "burn", "poison", "freeze", "shock", "rot", "brand"], n: 1, poisonK: 0.5, perTurn: 2 } },
    desc: "적에게 디버프를 걸면 다른 적 하나에게도 같은 디버프가 조금 번진다 (한 턴에 2번까지). 기절은 번지지 않는다", line: "한 사람이 마시면 마을이 앓는다." },
  wornPrayer: { name: "닳은 기도서", grade: "legend", fx: { prayer: { ap: 20, heal: 0.05 } },
    desc: "버린 카드를 다시 섞을 때마다 행동력을 20 얻고, 아군 전원이 최대 체력의 5%를 회복한다", line: "끝까지 넘기면 처음부터 다시 읽는다." },
};
// 3막부터 나오는 유물 8 (3막 구현 5번, content/relics.md). from = 이 막부터 뽑는 풀에 들어온다. 그 막에서는 다른 유물보다 newMul배 잘 뽑힌다
RELIC_CONFIG.newMul = 2;
Object.assign(GAME_RELICS, {
  meltlessKey: { name: "녹지 않는 열쇠", grade: "common", from: 3, fx: { thawShield: { n: 8, perTurn: 2 } },
    desc: "대원의 빙결이 0이 되면 그 대원이 방어막을 8 얻는다 (한 턴에 2번까지)", line: "잠긴 것은 문이 아니라 손이었다." },
  houndLeash: { name: "사냥개의 목줄", grade: "common", from: 3, fx: { leash: { hits: 2, n: 1, perTurn: 2 } },
    desc: "카드 한 장으로 같은 적을 2번 이상 때리면 그 적에게 약화를 1턴 건다 (한 턴에 2번까지)", line: "이름표에는 물린 자국뿐이다." },
  crackedMirror: { name: "금 간 손거울", grade: "rare", from: 3, fx: { thirdCut: 10 },
    desc: "턴마다 세 번째로 쓰는 카드의 비용이 10 줄어든다", line: "세 번 들여다보면 다른 얼굴이 나온다." },
  lastingWick: { name: "꺼지지 않는 심지", grade: "rare", from: 3, fx: { winSoul: 1 },
    desc: "전투에서 이길 때마다 혼불을 1 더 얻는다", line: "주인이 바뀔 때마다 조금씩 길어진다." },
  colossusNail: { name: "거신의 손톱", grade: "epic", from: 3, fx: { partyHp: 0.15 },
    desc: "대원 모두의 최대 체력이 15% 늘어난다. 나중에 들어온 대원도 받는다", line: "사람 키만 하다. 가장 작은 조각이다." },
  emberInIce: { name: "얼음 속의 불씨", grade: "epic", from: 3, fx: { burnFreeze: 25 },
    desc: "화상과 빙결에 함께 걸린 적에게 아군이 주는 피해가 25% 늘어난다", line: "꺼지지도 녹이지도 못했다." },
  namelessDeed: { name: "이름 없는 계약서", grade: "legend", from: 3, fx: { deed: { ap: 10, hurt: 0.06 } },
    desc: "턴마다 행동력을 10 더 받는다. 대신 전투를 시작할 때 대원 모두 최대 체력의 6%를 잃는다 (쓰러지지는 않는다)", line: "서명할 자리에 이미 누군가의 이름이 있다." },
  brokenLake: { name: "깨진 호수", grade: "legend", from: 3, fx: { firstEcho: 0.5 },
    desc: "턴마다 처음 쓰는 공격 카드가 절반의 피해로 한 번 더 나간다. 상태 이상은 되풀이하지 않는다", line: "조각마다 다른 날이 비친다." },
});
// 행동력·뽑기 유물 4 (2026-12-24 사용자 요청, content/relics.md): 정수를 많이 끼워 덱이 두꺼울수록 좋다. 2막부터 나온다
Object.assign(GAME_RELICS, {
  looseLedger: { name: "실밥 터진 장부", grade: "rare", from: 2, fx: { thickDraw: { per: 20, max: 2 } },
    desc: "턴이 시작될 때 뽑을 더미에 남은 카드 20장마다 카드를 1장 더 뽑는다 (최대 2장)", line: "두꺼울수록 잘 펼쳐진다." },
  sharedCup: { name: "돌려 마신 잔", grade: "rare", from: 2, fx: { cup: { who: 3, ap: 10 } },
    desc: "한 턴에 서로 다른 대원 3명이 카드를 쓰면 행동력을 10 얻는다 (한 턴에 1번)", line: "입 댄 자국이 셋이면 자리가 데워진다." },
  boneNecklace: { name: "뼈를 꿴 목걸이", grade: "epic", from: 2, fx: { essAp: { per: 8, ap: 5 } },
    desc: "대원들이 장착한 정수를 모두 세어, 8개마다 매 턴 행동력을 5 더 받는다", line: "한 알에 한 사람씩 꿰었다." },
  endlessScroll: { name: "끝이 없는 두루마리", grade: "epic", from: 2, fx: { scroll: { at: 4, n: 2 } },
    desc: "턴마다 네 번째 카드를 쓰면 카드를 2장 뽑는다", line: "다 펼쳤다고 생각할 때마다 한 뼘이 더 나온다." },
});
// 무리: 등급별로 뽑는다
const RELIC_GROUPS = { all: Object.keys(GAME_RELICS) };
