// 지도 조각 (2026-12-22, 탐색도를 대신한다): 막마다 조각을 모두 모으면 보스방이 열린다. 규칙은 js/runpiece.js, 화면은 이벤트방(js/eventview.js)과 탐색 화면
const PIECE_CONFIG = {
  need: 4,                          // 막마다 모을 조각 수
  chance: [0, 0.2, 0.4, 0.7, 1],    // 마지막 조각 뒤 끝낸 방 수(0부터)에 따라 후보에 조각 방이 나올 확률 (끝 값이 계속). 계산: 한 막 평균 15방, 대부분 12~18방
  kinds: { toll: 40, lock: 30, guard: 30 }, // 조각 방 종류 가중치: 대가 / 열쇠 / 파수꾼(엘리트 전투). 바로 앞에 나온 종류는 빼고 뽑는다
  food: 3,                          // 조각을 얻으면 식량 (조각 방에는 다른 보상이 없어서)
  deep: 2,                          // 조각 n개부터 깊은 곳 (3마리 확률·강화 엘리트)
  keys: { battle: 0.2, elite: 0.4, event: 0.25 }, // 열쇠를 얻을 확률: 일반(이벤트) 전투·엘리트 승리, 이벤트를 치른 뒤
  events: { toll: ["pieceBlood", "pieceGate", "pieceWall"], lock: ["pieceChest", "pieceDoor"] },
};
// 조각 방 이벤트 (모양은 data/events.js와 같다). pool: "piece"라 보통 이벤트방에는 나오지 않는다. 체력으로 내는 길이 늘 있어서 막히지 않는다
Object.assign(GAME_EVENTS, {
  pieceBlood: { name: "피로 그린 지도", tone: "zero", pool: "piece",
    text: "돌판 위에 지도 조각이 말라붙어 있다. 피가 닿은 곳만 선이 떠오른다.",
    choices: [
      { label: "모두의 피를 낸다", fx: [{ op: "hurt", who: "all", k: 0.15 }, { op: "piece" }], text: "붉은 선이 길이 된다." },
      { label: "한 명이 손을 얹는다", pick: "member", fx: [{ op: "mark", who: "pick", key: "dryWound", dur: 4 }, { op: "piece" }], text: "돌판이 손을 놓아주지 않는다." },
      { label: "지나친다", leave: true },
    ] },
  pieceGate: { name: "통행세", tone: "zero", pool: "piece",
    text: "길목에 앉은 해골이 손바닥을 내민다. 다른 손에는 지도 조각을 쥐고 있다.",
    choices: [
      { label: "금을 낸다", cost: { gold: 70 }, fx: [{ op: "piece" }], text: "해골이 금을 세고 손을 편다." },
      { label: "먹을 것을 낸다", cost: { food: 6 }, fx: [{ op: "piece" }], text: "먹지도 못할 것을 품에 안는다." },
      { label: "힘으로 빼앗는다", fx: [{ op: "hurt", who: "all", k: 0.18 }, { op: "piece" }], text: "뼈마디가 부러질 때까지 놓지 않았다." },
      { label: "돌아선다", leave: true },
    ] },
  pieceWall: { name: "기억을 먹는 벽", tone: "zero", pool: "piece",
    text: "벽 속에 지도 조각이 박혀 있다. 벽이 낮게 숨을 쉰다. 무언가를 먹여야 놓아줄 것 같다.",
    choices: [
      { label: "정수를 먹인다", pick: { ess: "any" }, fx: [{ op: "remove" }, { op: "piece" }], hint: "고른 정수 1개를 잃는다, 지도 조각 +1", text: "벽이 만족한 듯 조각을 뱉는다." },
      { label: "한 명이 팔을 넣는다", pick: "member", fx: [{ op: "hurt", who: "pick", k: 0.35 }, { op: "piece" }], text: "팔은 돌아왔다. 다만 멀쩡하지는 않다." },
      { label: "물러선다", leave: true },
    ] },
  pieceChest: { name: "잠긴 궤짝", tone: "zero", pool: "piece",
    text: "쇠사슬이 감긴 궤짝. 틈으로 지도 조각이 보인다.",
    choices: [
      { label: "열쇠로 연다", cost: { key: 1 }, fx: [{ op: "piece" }], text: "열쇠가 부러지며 뚜껑이 열린다." },
      { label: "부순다", fx: [{ op: "hurt", who: "all", k: 0.2 }, { op: "piece" }], text: "사슬이 끊어지며 살을 찢었다." },
      { label: "두고 간다", leave: true },
    ] },
  pieceDoor: { name: "봉인된 문", tone: "zero", pool: "piece",
    text: "열쇠 구멍이 하나 있는 돌문. 문 너머 제단에 지도 조각이 놓여 있다.",
    choices: [
      { label: "열쇠로 연다", cost: { key: 1 }, fx: [{ op: "piece" }], text: "문이 한 번만 열린다. 충분하다." },
      { label: "금을 녹여 구멍을 채운다", cost: { gold: 110 }, fx: [{ op: "piece" }], text: "굳은 금이 열쇠가 된다." },
      { label: "몸으로 부딪친다", fx: [{ op: "hurt", who: "all", k: 0.2 }, { op: "piece" }], text: "문보다 어깨가 먼저 부서질 뻔했다." },
      { label: "돌아선다", leave: true },
    ] },
});
