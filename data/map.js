// 탐색 (content/rooms.md): 막마다 어둠 속 지도 한 장(js/runmap.js)을 걸으며 지도 조각(data/pieces.js)을 모두 모으면 보스방이 열린다. 수치는 여기서 고친다
// 방 종류: battle(전투) / elite(엘리트) / event(이벤트방) / rest(야영지) / treasure(보물방) / shop(방랑 상인) / boss(보스)
const MAP_CONFIG = {
  acts: 5,                       // 마지막 막 보스를 쓰러뜨리면 원정 완료
  typeWeights: { battle: 42, elite: 8, event: 10, rest: 12, treasure: 18, shop: 10 }, // 방 비율 (막의 첫 방은 전투만)
  ready: ["battle", "elite", "event", "rest", "treasure", "shop"], // 지도에 나오는 방
  restNearBoss: 2,               // 마지막 지도 조각만 남으면 야영지 비율 2배
  shopNearBoss: 2,               // 방랑 상인도 2배 (보스 전에 골드를 쓸 기회)
  restHeal: 0.3,                 // 야영지: 식량을 쓰면 살아 있는 대원이 최대 체력의 30% 회복 (요리사 45%)
  campFood: 3,                   // 야영지에서 쉬는 데 드는 식량
};
// 어둠 속 지도 (2026-12-23): 입구는 아래 가운데, 보스방은 위 가운데
const MAP_GRID = {
  cols: 5, rows: 6,              // 격자 (폰 화면에 한 번에 보이는 크기)
  holes: 5,                      // 비우는 칸 수 (방은 25개: 입구와 보스방 포함)
  cut: 0.1,                      // 막는 길의 비율 (모든 방은 이어져 있다)
  walk: [14, 16],                // 조각 4개를 모으고 보스방까지 가는 가장 짧은 걸음 수 (막의 길이)
  perPiece: 3,                   // 조각이 적게 남은 지도(옛 저장)는 조각마다 이만큼 짧게
  pieceFrom: 3, pieceGap: 3,     // 조각 방: 입구에서 이만큼 떨어진 곳부터, 서로 이만큼 떨어져서
  sight: 0.25,                   // 두 칸 앞 방의 정체가 보일 확률 (바로 옆 방은 늘 보인다). 길잡이 등으로 오른다
  warpFar: 4,                    // 이벤트로 "먼 방"에 떨어질 때: 이만큼 떨어진 방
  backFood: 1,                   // 되돌아갈 때: 지나는 방 하나에 식량
  lookFood: 3, lookDist: 3,      // [멀리 살펴보기]: 식량, 몇 걸음 안을 보나
  shake: 9,                      // 그림에서 방의 자리가 흔들리는 정도 (한 칸의 %)
};
// 뒤쫓는 것 (2026-12-23): 깨어나면 지도를 돌아다닌다. 방을 끝낼 때마다 한 걸음. 규칙은 js/runchase.js
const CHASE_CONFIG = {
  wake: 6, far: 5,               // 막에서 방을 이만큼 끝내면 깨어난다. 원정대에서 이만큼 떨어진 방에 나타난다
  sense: 2, toward: 0.2,        // 이 걸음 안이면 곧장 쫓아온다. 더 멀면 이 확률로 원정대 쪽, 아니면 아무 데나
  near: [                        // within걸음 안에 있으면: 전투 골드 +gold, 일반 전투의 장비 확률 +gear, 적 공격·마력 +atk (보스 전투는 빼고)
    { within: 2, gold: 0.2, gear: 0.05, atk: 0.04 },
    { within: 1, gold: 0.4, gear: 0.1, atk: 0.08 },
  ],
  enemy: "ashStalker",           // 엘리트 보정과 엘리트 보상
  act: { 1: 1, 2: 1.3, 3: 1.4, 4: 1.4, 5: 1.4 },         // 막마다 추적자의 체력·공격에 더 곱하는 값 (혼자 싸우므로)
  rest: 8, up: 0.15,             // 물리치면 흩어졌다가 방 8개 뒤에 다시 깨어나고, 다음에는 모든 스탯 +15%씩
};
// 보물방 상자 (rooms.md "보물방과 상자"): 열기 전에는 종류를 모른다. 열거나 지나칠 수 있다
const TREASURE_CONFIG = {
  chests: { equip: 45, essence: 30, relic: 15, trap: 10 }, // 상자 종류 확률 %
  grades: { equip: [55, 30, 12, 3], essence: [50, 32, 14, 4], relic: [40, 36, 18, 6] }, // 1막 등급 확률 (일반/희귀/에픽/레전더리 %)
  actShift: { 2: [-10, 4, 4, 2], 3: [-20, 6, 9, 5], 4: [-30, 6, 15, 9], 5: [-40, 6, 21, 13] }, // 막 보정 %p
  essenceChoices: 3,             // 정수 상자: 공용 정수 3개 중 1개 (넘길 수 있다)
  trapDmg: 20,                   // 함정 상자: 살아 있는 대원 전원 피해 (체력 1은 남는다)
  // 장비 상자는 공용 장비 1개 (41번), 유물 상자는 유물 1개 (39번)
};
// 일반 전투·엘리트의 적은 data/encounters.js의 조합표, 보스는 data/game_bosses.js의 BOSS_POOL에서 정한다.
