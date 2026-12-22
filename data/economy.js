// 경제 (content/economy.md): 식량·골드 수치. 규칙은 js/run.js (Run.eat)
const ECONOMY = {
  startFood: 18,   // 시작 식량
  maxFood: 60,     // 식량 최대
  startGold: 0,    // 시작 골드
  hunger: 10,      // 굶주림: 식량 0에서 새 방으로 가면 살아 있는 대원 전원 체력 피해
  // 새 방에 들어갈 때 살아 있는 대원 1명당 식량 1
};
// 던전 방랑 상인 (rooms.md·economy.md·essences.md): 더 희귀한 공용 정수, 식량, 정수 제거(들를 때마다 1번). 장비는 41번에서
const SHOP_CONFIG = {
  essences: 3,                         // 진열하는 공용 정수 수 (서로 다르다, 들를 때마다 새로)
  grades: [30, 40, 24, 6],             // 진열 등급 % (일반/희귀/에픽/레전더리), 막 보정은 보물방과 같다 (TREASURE_CONFIG.actShift)
  essPrice: { common: 50, rare: 90, epic: 150, legend: 250 },
  gear: 2,                             // 진열하는 공용 장비 수 (서로 다르다, 등급 %는 정수와 같다, 가격은 GEAR_CONFIG.price)
  relicPrice: { common: 80, rare: 130, epic: 200, legend: 320 }, // 유물 1개 (안 가진 것 중에서, 등급 %는 유물 상자와 같다)
  keyPrice: 60,                        // 열쇠 (들를 때마다 1개)
  refresh: { base: 20, step: 20 },     // 진열 새로고침 20 → 40 → 60… (상인마다 처음부터)
  foodPrice: 7,                        // 식량 1개 (마을 5)
  removePrice: { common: 35, rare: 65, epic: 100, legend: 155 }, // 정수 제거 (신전의 약 1.4배)
};
