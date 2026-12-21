// 경제 (content/economy.md): 식량·골드 수치. 규칙은 js/run.js (Run.eat)
const ECONOMY = {
  startFood: 18,   // 시작 식량
  maxFood: 60,     // 식량 최대
  startGold: 0,    // 시작 골드
  hunger: 10,      // 굶주림: 식량 0에서 새 방으로 가면 살아 있는 대원 전원 체력 피해
  // 새 방에 들어갈 때 살아 있는 대원 1명당 식량 1
};
