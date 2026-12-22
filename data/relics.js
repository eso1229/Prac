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
    desc: "카드가 카드 효과·특성으로 버려질 때마다 행동력 +5 (턴당 최대 +15). 턴 끝 버림은 제외", line: "흔들 때마다 누군가 고개를 든다." },
  rustyShackle: { name: "녹슨 족쇄", grade: "common", fx: { shackle: { n: 1, perTurn: 2 } },
    desc: "아군이 적을 밀거나 당길 때마다 그 적에게 약화 1턴 (턴당 2번)", line: "누가 묶였는지는 녹이 기억한다." },
  keeperLamp: { name: "묘지기의 등잔", grade: "common", fx: { lamp: 0.1 },
    desc: "아군의 회복이 최대 체력을 넘치면 넘친 양만큼 방어막 (회복 1번당 최대 체력의 10%까지)", line: "기름은 아껴 쓴다. 남은 것은 다음 밤에." },
  rustyDrum: { name: "녹슨 북", grade: "common", fx: { drum: { n: 5, perTurn: 3 } },
    desc: "아군이 다른 아군에게 버프를 걸면 그 아군 방어막 5 (턴당 3번)", line: "박자를 맞추면 덜 아프다." },
  frostBell: { name: "서리 낀 방울", grade: "common", fx: { frostBell: { n: 1, perTurn: 2 } },
    desc: "적의 빙결·감전이 4스택 이상이 될 때마다 카드 1장 뽑기 (턴당 2번)", line: "흔들 때마다 한기가 번진다." },
  walkerStaff: { name: "여행자의 지팡이", grade: "common", fx: { walker: 1 },
    desc: "새 방에 들어갈 때 식량 소모 -1 (최소 1)", line: "길은 걸을수록 짧아진다." },
  undertakerTongs: { name: "장의사의 집게", grade: "common", fx: { tongs: 0.5 },
    desc: "얻을 때 장착 정수 1개를 골라 제거할 수 있다. 마을 신전 정수 제거 비용 -50%", line: "빼낼 것은 빼낸다. 산 자든, 죽은 자든." },
  // 희귀
  bloodBowl: { name: "피 묻은 그릇", grade: "rare", fx: { bloodBowl: 0.5 },
    desc: "아군이 희생하면 희생한 양의 50%만큼 그 대원이 방어막을 얻는다", line: "받은 것은 돌려준다. 같은 양만큼." },
  crookedScale: { name: "비뚤어진 저울", grade: "rare", fx: { zeroDraw: 1 },
    desc: "아군 턴마다 처음 쓰는 비용 0 카드는 카드 1장 뽑기를 더한다", line: "값이 없는 것은 무게도 없다." },
  barredDoor: { name: "빗장 걸린 문짝", grade: "rare", fx: { keepShield: 0.3 },
    desc: "아군 턴 시작에 아군 방어막이 모두 사라지지 않고 30%가 남는다 (소수점 버림)", line: "문은 부서져도 빗장은 남는다." },
  oldVestment: { name: "낡은 성의", grade: "rare", fx: { startWard: 1 },
    desc: "전투 시작 때 아군 전원 수호 1턴 (첫 적 턴의 디버프를 막는다)", line: "닳았어도 축복은 남았다." },
  herbPouch: { name: "약초 주머니", grade: "rare", fx: { herbPouch: ["exhaust", "despair", "fracture"] },
    desc: "아군 턴 시작에 아군 전용 디버프(탈진·좌절·골절) 1종을 지운다", line: "쓴 풀은 피로에 듣는다." },
  apothecaryBandage: { name: "약사의 붕대", grade: "rare", fx: { bandage: 1 },
    desc: "아군에게 재생이 걸릴 때 지속 +1턴", line: "감은 자리는 오래 아문다." },
  ashCenser: { name: "재 묻은 향로", grade: "rare", fx: { censer: 1 },
    desc: "야영지에서 회복 대신 장착 정수 1개를 제거할 수 있다 (식량을 쓰지 않는다)", line: "향이 타는 동안, 하나를 놓아준다." },
};
// 무리: 등급별로 뽑는다 (에픽·레전더리는 40번)
const RELIC_GROUPS = { all: Object.keys(GAME_RELICS) };
