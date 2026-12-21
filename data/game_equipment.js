// 장비 (구현 36번, content/equipment.md). 수치는 여기서만 고친다. 규칙은 js/engine/gear.js
// 장비 하나: { name, slot: 'weapon'|'head'|'body'|'legs', grade, stats: { hp, atk, def, mag }, price?, cards?: [{ id, n }], desc }
//   price가 없으면 등급 기준 가격 (GEAR_CONFIG.price). 카드는 착용한 대원의 카드가 되고 기본 카드를 줄이지 않는다
//   fx: 특수효과 (유물 같은 효과, 착용한 대원만. 규칙은 js/engine/gearfx.js), fxText: [[이름, 설명]] 화면에 보일 글
//   up3: 3번째 강화에서 fx에 덮어쓰는 값 (레전더리), up3Text: 그 설명
//   act: 2막부터 얻은 장비는 스탯 ×actMul (item.act에 적는다)
const GEAR_CONFIG = {
  slots: ["weapon", "head", "body", "legs"], // 대원당 4칸 (종류당 1개)
  invMax: 30,                                // 착용하지 않은 장비 최대
  upMax: 3,                                  // 강화 최대
  upPct: 15,                                 // 강화 1번마다 그 장비 스탯 +15% (반올림)
  sellPct: 20,                               // 판매가 = 기준 가격의 20% (버림)
  price: { common: 40, rare: 80, epic: 140, legend: 240 }, // 등급 기준 상점 가격
  actMul: { 2: 1.25 },                       // 막 보정: 2막부터 얻은 장비 스탯 ×1.25 (반올림)
  // 일반 전투 드랍 (equipment-common.md "드랍"): 이기면 35%로 공용 장비 1개. 등급 확률(일반/희귀/에픽/레전더리 %)은 막 번호로, 없으면 가장 큰 막
  drop: { battle: 0.35, grades: { 1: [60, 30, 9, 1], 2: [45, 35, 16, 4] } },
};
// 공용 장비 31 (구현 37번, content/equipment-common.md). 막과 상관없이 나온다. 1막 고유 15는 38번
const GAME_EQUIPMENT = {
  // 일반 (특수효과 없음)
  rustySword: { name: "녹슨 장검", slot: "weapon", grade: "common", stats: { atk: 2, hp: 10 }, desc: "녹이 날을 대신한다." },
  oakStaff: { name: "떡갈나무 지팡이", slot: "weapon", grade: "common", stats: { mag: 2, hp: 10 }, desc: "짚을 때마다 흙이 묻는다." },
  ironHelm: { name: "철 투구", slot: "head", grade: "common", stats: { def: 2, hp: 10 }, desc: "숨소리가 울린다." },
  clothHood: { name: "천 두건", slot: "head", grade: "common", stats: { mag: 2, def: 1 }, desc: "재가 스며 회색이 되었다." },
  quiltedArmor: { name: "누빈 갑옷", slot: "body", grade: "common", stats: { hp: 20, def: 1 }, desc: "솜이 화살을 붙잡는다." },
  leatherVest: { name: "가죽 조끼", slot: "body", grade: "common", stats: { hp: 15, atk: 1, def: 1 }, desc: "주인이 몇 번 바뀌었다." },
  leatherPants: { name: "가죽 바지", slot: "legs", grade: "common", stats: { hp: 20, atk: 1 }, desc: "무릎이 닳아 있다." },
  greaves: { name: "각반", slot: "legs", grade: "common", stats: { def: 2, hp: 10 }, desc: "정강이만은 지킨다." },
  // 희귀 (특수효과 1개)
  rustyDagger: { name: "녹슨 단검", slot: "weapon", grade: "rare", stats: { atk: 3, hp: 10 }, fx: { lightHand: { cost: 10, n: 3 } },
    fxText: [["가벼운 손", "이 대원의 비용 10 이하 공격 카드 피해 +3 (고정값)"]], desc: "가벼워서 먼저 닿는다." },
  whetstone: { name: "숫돌", slot: "weapon", grade: "rare", stats: { atk: 3, def: 1 }, fx: { startRage: 1 },
    fxText: [["날 세우기", "전투 시작 때 이 대원 격앙 1턴"]], desc: "갈 때마다 손이 뜨거워진다." },
  throwingKnives: { name: "투척 단도 묶음", slot: "weapon", grade: "rare", stats: { atk: 2, hp: 20 }, cards: [{ id: "gearKnife", n: 1 }], desc: "하나쯤 잃어도 모른다." },
  scorchedHood: { name: "그을린 두건", slot: "head", grade: "rare", stats: { def: 3, hp: 20 }, fx: { fireGuard: 0.5 },
    fxText: [["불길 막이", "이 대원이 받는 화상·중독 피해 절반 (버림)"]], desc: "한 번 탔던 천은 다시 타지 않는다." },
  monkBeads: { name: "수도사의 염주", slot: "head", grade: "rare", stats: { mag: 3, hp: 10 }, fx: { prayer: { k: 0.3, max: 2 } },
    fxText: [["남은 기도", "아군 턴이 끝날 때 손패에 남은 이 대원의 카드 1장당 방어막 DEF×0.3 (최대 2장)"]], desc: "알이 하나 모자란다." },
  raggedCloak: { name: "누더기 망토", slot: "body", grade: "rare", stats: { hp: 40 }, fx: { lowGuard: { below: 0.5, dmgIn: -10 } },
    fxText: [["버티기", "체력이 50% 이하인 동안 받는 피해 -10%"]], desc: "기운 자리가 원래 천보다 많다." },
  chainShirt: { name: "사슬 셔츠", slot: "body", grade: "rare", stats: { def: 3, hp: 20 }, fx: { brokenRing: 1 },
    fxText: [["끊어진 고리", "적의 공격에 이 대원의 방어막이 모두 깨지면 다음 아군 턴 손패 +1 (턴당 1번)"]], desc: "고리 하나가 끊어지면 다음 고리가 보인다." },
  pilgrimShoes: { name: "순례자의 신발", slot: "legs", grade: "rare", stats: { hp: 30, atk: 1 }, fx: { sureFoot: ["fracture", "exhaust"] },
    fxText: [["굳은 발", "이 대원은 골절·탈진에 걸리지 않는다"]], desc: "밑창을 세 번 갈았다." },
  herbBelt: { name: "약초 허리띠", slot: "legs", grade: "rare", stats: { hp: 30, def: 1 }, fx: { herbIn: 20 },
    fxText: [["약초 냄새", "이 대원이 받는 회복 +20%"]], desc: "마른 잎이 바스러진다." },
  gamblerPants: { name: "도박꾼의 바지", slot: "legs", grade: "rare", stats: { hp: 30, mag: 1 }, fx: { emptyHand: { max: 4, n: 1 } },
    fxText: [["빈손", "아군 턴 시작 뽑기 뒤 손패가 4장 이하면 1장 더 뽑는다"]], desc: "주머니가 비면 손이 빨라진다." },
  // 에픽 (특수효과 1~2개)
  heavyBlade: { name: "무거운 대검", slot: "weapon", grade: "epic", stats: { atk: 7, hp: 10 }, fx: { crush: { cost: 30, n: 1 }, overkill: 0.5 },
    fxText: [["짓누름", "이 대원의 비용 30 이상 공격 카드에 맞은 적에게 부패 1턴"], ["남은 힘", "이 대원이 적을 쓰러뜨리고 남은 피해의 50%를 그 뒤 칸 적에게 준다"]], desc: "들기만 해도 땅이 꺼진다." },
  witchStaff: { name: "마녀의 지팡이", slot: "weapon", grade: "epic", stats: { mag: 6, hp: 10 }, fx: { shatter: 1, fullHand: { at: 7, pct: 15 } },
    fxText: [["깨뜨림", "이 대원의 공격이 적의 방어막을 모두 깨면 그 적에게 약화 1턴"], ["넘치는 손", "손패가 7장 이상이면 이 대원의 마법 피해 +15% (쓰는 카드 포함)"]], desc: "손잡이에 이빨 자국이 있다." },
  frostCrown: { name: "서리 맺힌 관", slot: "head", grade: "epic", stats: { mag: 5, def: 3 }, fx: { frostBloom: 1 },
    fxText: [["얼음 꽃", "이 대원이 빙결 걸린 적을 공격하면 빙결 +1"]], desc: "녹지 않는다. 따뜻하지도 않다." },
  rodHelm: { name: "피뢰침 투구", slot: "head", grade: "epic", stats: { def: 4, mag: 4 }, fx: { arc: 0.2 },
    fxText: [["전류", "이 대원이 감전된 적에게 준 피해의 20%를 그 옆 칸 적 1명에게 준다"]], desc: "비 오는 날은 쓰지 않는다." },
  thornArmor: { name: "가시 갑옷", slot: "body", grade: "epic", stats: { hp: 50, def: 3 }, fx: { thorns: { n: 1, perTurn: 1 } },
    fxText: [["독가시", "이 대원을 공격한 적에게 중독 1 (턴당 1번)"]], desc: "입는 사람도 조심해야 한다." },
  martyrPlate: { name: "순교자의 흉갑", slot: "body", grade: "epic", stats: { hp: 60, def: 2 }, fx: { alone: 20 },
    fxText: [["고립", "살아 있는 아군이 이 대원뿐이면 받는 피해 -20%, 주는 피해 +20%"]], desc: "혼자 남은 자를 위해 지었다." },
  knightGreaves: { name: "방랑기사의 각반", slot: "legs", grade: "epic", stats: { hp: 40, atk: 3 }, fx: { endure: { lost: 20, ap: 10 } },
    fxText: [["버틴 만큼", "한 적 턴에 이 대원이 체력을 20 이상 잃으면 다음 아군 턴 행동력 +10"]], desc: "주인 없는 문장이 새겨져 있다." },
  stokerBoots: { name: "화부의 장화", slot: "legs", grade: "epic", stats: { hp: 40, mag: 3 }, fx: { embers: 2 },
    fxText: [["불씨", "화상 걸린 적이 쓰러지면 그 옆 칸 적에게 화상 2턴"]], desc: "밑창이 늘 따뜻하다." },
  // 레전더리 (특수효과 2개 + 3강 효과)
  dawnBlade: { name: "해 뜨기 전의 칼", slot: "weapon", grade: "legend", stats: { atk: 10, hp: 20 }, fx: { lateTurn: { from: 4, pct: 20 }, dawnFree: 1 }, up3: { lateTurn: { from: 3, pct: 20 } },
    fxText: [["끝까지", "전투 4턴째부터 이 대원이 주는 피해 +20%"], ["새벽", "전투 첫 턴 이 대원이 처음 쓰는 공격 카드는 비용 0"]], up3Text: "끝까지가 3턴째부터", desc: "밤이 길수록 날이 선다." },
  stillScepter: { name: "정적의 홀", slot: "weapon", grade: "legend", stats: { mag: 10, def: 2 }, fx: { stillness: { per: 10, pct: 10, max: 40 }, emptyRoom: 10 }, up3: { stillness: { per: 10, pct: 10, max: 60 } },
    fxText: [["고요", "아군 턴이 끝날 때 남은 행동력 10당 이 대원의 다음 턴 첫 마법 공격 피해 +10% (최대 +40%)"], ["빈 방", "이 대원의 적 전원 마법 카드 비용 -10"]], up3Text: "고요 최대 +60%", desc: "아무것도 하지 않은 시간이 쌓인다." },
  citadelHelm: { name: "성채의 투구", slot: "head", grade: "legend", stats: { def: 7, hp: 40 }, fx: { watchtower: 0.04, rampart: 1.0 }, up3: { watchtower: 0.06 },
    fxText: [["망루", "적 턴이 끝날 때 이 대원에게 방어막이 남아 있으면 최대 체력의 4% 회복"], ["성벽", "이 대원이 도발을 걸면 이 대원에게 방어막 DEF×1.0"]], up3Text: "망루 회복 6%", desc: "성은 무너졌다. 망루는 남았다." },
  lifeTreeArmor: { name: "생명나무 갑옷", slot: "body", grade: "legend", stats: { hp: 90, def: 3 }, fx: { root: 20, sprout: { below: 0.3, n: 2, max: 1 } }, up3: { sprout: { below: 0.3, n: 2, max: 2 } },
    fxText: [["뿌리", "재생 중이면 이 대원의 방어 카드 방어막 +20%"], ["새싹", "아군 턴 시작에 체력이 30% 이하이면 이 대원 재생 2턴 (전투당 1번)"]], up3Text: "새싹 전투당 2번", desc: "베어도 다시 돋는다." },
  oathBoots: { name: "맹세한 자의 장화", slot: "legs", grade: "legend", stats: { hp: 60, atk: 5 }, fx: { retort: 50, braced: -10 }, up3: { counterPlus: 1 },
    fxText: [["응수", "이 대원의 반격 피해 +50%"], ["버팀목", "반격 중 받는 피해 -10%"]], up3Text: "이 대원이 반격을 걸면 지속 +1턴", desc: "물러서지 않겠다고 했다." },
};
// 무리 (드랍·상자·상점이 고르는 풀)
const GEAR_GROUPS = { common: Object.keys(GAME_EQUIPMENT) };
