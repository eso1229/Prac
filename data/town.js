// 마을 (content/town.md, 구현 47번~): 막 보스를 쓰러뜨리면 마을로 귀환한다 (마지막 막은 마을 없이 클리어).
// 시설 목록은 이 순서로 그린다. open: 지금 문을 열었나 (선술집 48번, 상점 49번, 대장간·신전 50번에서 연다). 이름·설명 글은 data/text.js의 TEXT.town
const TOWN_CONFIG = {
  guildCut: 20, // 불탄 외상 장부. 이번 귀환의 골드 결제에만 적용
  heal: true, // 귀환하면 살아 있는 대원 모두 체력 최대로 (병원 없음)
  facilities: [
    { key: "board", open: true },   // 게시판: 다음 막 보스와 기믹 한 줄 (무료)
    { key: "tavern", open: true },  // 선술집: 영입
    { key: "shop", open: true },    // 상점: 정수·장비·식량
    { key: "smith", open: true },   // 대장간: 장비 강화
    { key: "temple", open: true },  // 신전: 정수 제거·저주 지우기
  ],
};

// 선술집 (town.md "선술집", "금액"): 매물 4명, 귀환마다 바뀐다. 매물은 공용 정수만 1~4개(장착된 채), 스탯은 범위 안에서 무작위
const TAVERN_CONFIG = {
  offers: 4,
  essCount: [[1, 35], [2, 35], [3, 20], [4, 10]],          // 정수 개수 [개수, 확률 %]
  grades: { 1: [70, 25, 5, 0], 2: [50, 35, 13, 2], 3: [35, 40, 20, 5] }, // 정수 등급 % (일반/희귀/에픽/레전더리), 돌파한 막 뒤 (3막 이후는 3)
  hp: [85, 115], stat: [8, 12],                              // 체력, 공격·방어·마법 (따로 뽑는다)
  price: { base: 40, essPct: 50, perScore: 5 },              // 영입가 = 40 + 정수 가격 합(SHOP_CONFIG.essPrice) × 50% + 능력 점수 × 5
  refresh: { base: 15, step: 15 },                           // 새로고침 15 → 30 → 45… (막을 클리어하면 처음으로)
  brother: { ess: 2, epic: 1, cut: 50 },                     // 쓰러진 용병의 유품 "그의 동생": 정수 2개(1개는 에픽), 영입가 -50%
};

// 마을 상점 (town.md "상점", essences.md "마을 상점 진열"): 귀환마다 진열이 바뀐다. 던전 방랑 상인(SHOP_CONFIG)보다 덜 희귀하다.
// 가격은 방랑 상인과 같은 등급표(SHOP_CONFIG.essPrice, 장비 GEAR_CONFIG.price). 장비 판매는 기준 가격의 20%. 정수 제거는 신전(50번)
const TOWN_SHOP_CONFIG = {
  essences: 3, gear: 3,                 // 진열 수 (서로 다르다)
  grades: [60, 30, 9, 1],               // 진열 등급 % (일반/희귀/에픽/레전더리), 다음 막 기준으로 보물방과 같은 막 보정
  foodPrice: 5,                         // 식량 1개 (던전 방랑 상인 7), 무제한 (식량 최대까지)
  refresh: { base: 15, step: 15 },      // 진열 새로고침 15 → 30 → 45… (선술집과 따로, 막을 클리어하면 처음으로)
};

// 대장간. 막을 마치고 돌아온 순서에 따른 횟수와 이번 귀환의 강화 순서별 배율.
const SMITH_CONFIG = {
  perReturn: [1, 2, 3, 3], multipliers: [1, 2, 3],
  base: { common: 15, rare: 25, epic: 40, legend: 65 },
  chest: { from: 2, keys: 3, grades: [0, 75, 25, 0], seedStep: 7919 }
};
// 신전 (town.md "신전"): 장착한 정수 제거 (귀환마다 3번까지, 유물 장의사의 집게가 있으면 반값), 저주 지우기 (1개당, 횟수 제한 없음)
const TEMPLE_CONFIG = { removeMax: 3, removePrice: { common: 25, rare: 45, epic: 70, legend: 110 }, cursePrice: 40 };
