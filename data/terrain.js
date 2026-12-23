// 지형과 환경 효과 (구현 59번, content/terrain.md). 수치는 정함 (시뮬레이션으로 조정)
// 전투·엘리트 방에 0~2개가 붙는다. 들어가기 전에는 모른다 (정밀 정찰 terrainScout가 있으면 보인다). 효과 규칙은 js/engine/terrain.js
const TERRAIN_CONFIG = {
  rooms: ["battle", "elite"],          // 붙는 방
  count: [[0, 40], [1, 40], [2, 20]],  // [개수, 확률 %]
  themePct: 55,                        // 테마 지형을 고를 확률 % (나머지는 공용)
  apart: [["shortcut", "maze"]],       // 함께 붙지 않는 짝
  theme: { 1: "undead", 2: "undead", 3: "ice" }, // 막마다 테마 (3막 얼음 지형은 3막을 만들 때 넣는다)
};
// group: common(공용) | 테마 이름. line = 전투가 시작될 때 기록에 남는 글
const GAME_TERRAIN = {
  mud: { name: "진흙", group: "common", costPlus: 10, desc: "자리를 옮기는 카드(자리 교환·후퇴·밀기·당기기)의 비용 +10", line: "발이 진흙에 빠진다." },
  forage: { name: "채집 장소", group: "common", food: 6, desc: "방을 끝내면 식량 +6", line: "먹을 만한 것이 보인다." },
  dark: { name: "어두움", group: "common", desc: "적이 무엇을 할지 보이지 않는다", line: "앞이 보이지 않는다." },
  shortcut: { name: "지름길", group: "common", path: 1, desc: "방을 끝내면 가까운 지도 조각 쪽으로 방 하나를 건너뛰는 샛길이 열린다", line: "바람이 새어 들어온다. 길이 있다." },
  maze: { name: "미로", group: "common", food: -2, desc: "길을 헤맨다. 방을 끝내면 식량 -2", line: "같은 벽을 두 번 지난 것 같다." },
  mutation: { name: "돌연변이", group: "common", stat: 0.2, desc: "적의 모든 스탯 +20% (전투 중 불러낸 적은 빼고)", line: "적의 몸이 뒤틀려 있다." },
  stench: { name: "시취", group: "undead", pct: 0.01, desc: "아군 턴마다 아군 전원이 최대 체력의 1% 피해 (방어막 무시)", line: "썩은 냄새가 코를 찌른다." },
  graveyard: { name: "공동묘지", group: "undead", desc: "이긴 뒤 같은 방에서 일반 전투를 한 번 더 치른다 (전투마다 보상)", line: "무덤이 끝없이 이어진다." },
  graverob: { name: "도굴 가능", group: "undead", desc: "방을 끝내면 보물상자 1개 (보물방과 같은 상자)", line: "파헤쳐진 무덤 사이로 무언가 반짝인다." },
  wail: { name: "귀곡성", group: "undead", ap: -10, desc: "첫 턴 행동력 -10", line: "어딘가에서 울음소리가 들린다." },
};
