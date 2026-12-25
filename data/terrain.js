// 지형과 환경 효과 (구현 59번, content/terrain.md). 수치는 정함 (시뮬레이션으로 조정)
// 전투·엘리트 방에 0~2개가 붙는다. 들어가기 전에는 모른다 (정밀 정찰 terrainScout가 있으면 보인다). 효과 규칙은 js/engine/terrain.js
const TERRAIN_CONFIG = {
  rooms: ["battle", "elite"],          // 붙는 방
  count: [[0, 40], [1, 40], [2, 20]],  // [개수, 확률 %]
  themePct: 55,                        // 테마 지형을 고를 확률 % (나머지는 공용)
  apart: [["shortcut", "maze"]],       // 함께 붙지 않는 짝
  theme: { 1: "undead", 2: "undead", 3: "ice", 4: "city", 5: "court" }, // 막마다 테마
};
// group: common(공용) | 테마 이름. line = 전투가 시작될 때 기록에 남는 글
const GAME_TERRAIN = {
  mud: { name: "진흙", group: "common", costPlus: 10, desc: "자리를 옮기는 카드의 비용이 10 늘어난다", line: "발이 진흙에 빠진다." },
  forage: { name: "채집 장소", group: "common", food: 6, desc: "방을 끝내면 식량을 6개 얻는다", line: "먹을 만한 것이 보인다." },
  dark: { name: "어두움", group: "common", desc: "적이 다음에 할 행동이 보이지 않는다", line: "앞이 보이지 않는다." },
  shortcut: { name: "지름길", group: "common", path: 1, desc: "방을 끝내면 가까운 지도 조각 쪽으로 샛길이 열린다", line: "바람이 새어 들어온다. 길이 있다." },
  maze: { name: "미로", group: "common", food: -2, desc: "길을 헤맨다. 방을 끝내면 식량을 2개 잃는다", line: "같은 벽을 두 번 지난 것 같다." },
  mutation: { name: "돌연변이", group: "common", stat: 0.2, desc: "적의 모든 스탯이 20% 높다", line: "적의 몸이 뒤틀려 있다." },
  stench: { name: "시취", group: "undead", pct: 0.01, desc: "턴마다 아군 전원이 최대 체력의 1%만큼 피해를 입는다. 방어막으로 막을 수 없다", line: "썩은 냄새가 코를 찌른다." },
  graveyard: { name: "공동묘지", group: "undead", desc: "두 번 연달아 이기면 보상을 한꺼번에 받고 정수 6개 중 2개를 고른다", line: "무덤이 끝없이 이어진다." },
  graverob: { name: "도굴 가능", group: "undead", desc: "방을 끝내면 보물상자를 하나 연다", line: "파헤쳐진 무덤 사이로 무언가 반짝인다." },
  blizzard: { name: "눈보라", group: "ice", desc: "아군과 적 모두 빙결이 저절로 줄어들지 않는다", line: "눈보라가 몰아친다." },
  iceRoad: { name: "빙판길", group: "ice", desc: "아군도 적도 자리를 옮길 수 없다. 밀기, 당기기, 자리 교환이 모두 듣지 않는다", line: "발밑이 얼어붙었다." },
  icicle: { name: "고드름", group: "ice", every: 3, dmg: 10, desc: "3턴마다 턴이 끝날 때 아군과 적 모두 피해를 10 입는다. 방어막으로 막을 수 없다", line: "천장에서 물방울이 떨어진다. 똑. 똑." },
  iceFishing: { name: "낚시 장소", group: "ice", food: 8, desc: "방을 끝내면 식량을 8개 얻는다", line: "얼음 구멍 아래로 은빛이 지나간다." },
  prayer: { name: "끊이지 않는 기도", group: "city", every: 3, n: 1, desc: "3턴마다 턴이 끝날 때 대원 모두에게 속삭임이 1 쌓인다", line: "벽 너머에서 기도 소리가 그치지 않는다." },
  stainedAltar: { name: "피 묻은 제단", group: "city", host: 1, desc: "사람인 적의 깃듦이 1턴 빨리 온다", line: "제단의 피가 아직 마르지 않았다." },
  market: { name: "버려진 장터", group: "city", gold: 40, desc: "방을 끝내면 골드를 40 얻는다", line: "좌판마다 동전이 그대로 놓여 있다." },
  hiddenFolk: { name: "숨은 주민", group: "city", food: 8, desc: "방을 끝내면 식량을 8개 얻는다", line: "닫힌 창 뒤에서 누군가 이쪽을 보고 있다." },
  fallingAsh: { name: "흩날리는 재", group: "court", every: 3, n: 1, desc: "3턴마다 손에 든 카드 1장에 그을음이 묻는다", line: "천장 틈으로 재가 흩날린다." },
  throneGaze: { name: "빈 옥좌의 눈길", group: "court", n: 1, max: 4, desc: "악마의 위세가 1 높아진다. 최대 4까지 오른다", line: "빈 옥좌에서 누군가 내려다본다." },
  warmFeast: { name: "식지 않은 연회상", group: "court", winFood: 8, desc: "이기면 식량을 8개 더 얻는다", line: "주인 없는 접시에서 김이 피어오른다." },
  sealedVault: { name: "닫힌 보물고", group: "court", winSoul: 4, desc: "이기면 혼불을 4개 더 얻는다", line: "잠긴 문틈으로 혼불이 새어 나온다." },
  wail: { name: "귀곡성", group: "undead", ap: -10, desc: "첫 턴에 받는 행동력이 10 줄어든다", line: "어딘가에서 울음소리가 들린다." },
};
