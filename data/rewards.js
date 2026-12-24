// 전투 보상 (content/economy.md·essences.md "전투 정수 보상"). 수치는 여기서만 고친다. 규칙은 js/run.js의 Run.reward
const REWARD_CONFIG = {
  // 골드: 일반 전투 45 / 엘리트 100 / 보스 250·300·350 (1막부터, 그 뒤 막은 +50씩)
  food: 3,                       // 이긴 전투마다 식량 (이벤트 전투 포함)
  gold: { battle: 45, elite: 100, boss: 250, bossPerAct: 50 },
  choices: 3,                    // 정수 후보 수 (서로 다르다)
  monsterFirst: 0.7,             // 일반 전투 1번 자리: 이 전투에 나온 몬스터 정수일 확률 (런의 첫 전투는 반드시)
  monsterSecond: 0.3,            // 일반 전투 2번 자리: 이 전투의 다른 몬스터 정수일 확률
  // 공용 후보의 등급 확률 (일반/희귀/에픽/레전더리 %). 막 번호로 찾고, 없으면 가장 큰 막의 값
  grades: {
    battle: { 1: [60, 30, 9, 1], 2: [50, 34, 13, 3], 3: [40, 37, 18, 5] },
    elite: { 1: [35, 40, 20, 5], 2: [25, 42, 26, 7], 3: [15, 42, 33, 10] },
    boss: { 1: [15, 40, 30, 15], 2: [10, 35, 35, 20], 3: [5, 30, 40, 25] },
  },
  gradeOrder: ["common", "rare", "epic", "legend"],
  removeAt: { elite: true, boss: true }, // 정수 후보 대신 장착 정수 1개 제거 (무료)
};
