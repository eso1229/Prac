// 장비 (구현 36번, content/equipment.md). 수치는 여기서만 고친다. 규칙은 js/engine/gear.js
// 장비 하나: { name, slot: 'weapon'|'head'|'body'|'legs', grade, stats: { hp, atk, def, mag }, price?, cards?: [{ id, n }], desc }
//   price가 없으면 등급 기준 가격 (GEAR_CONFIG.price). 카드는 착용한 대원의 카드가 되고 기본 카드를 줄이지 않는다
//   특수효과(유물 같은 효과, 그 대원만)는 37번 공용 장비부터 넣는다
const GEAR_CONFIG = {
  slots: ["weapon", "head", "body", "legs"], // 대원당 4칸 (종류당 1개)
  invMax: 30,                                // 착용하지 않은 장비 최대
  upMax: 3,                                  // 강화 최대
  upPct: 15,                                 // 강화 1번마다 그 장비 스탯 +15% (반올림)
  sellPct: 20,                               // 판매가 = 기준 가격의 20% (버림)
  price: { common: 40, rare: 80, epic: 140, legend: 240 }, // 등급 기준 상점 가격
};
// 진짜 장비 목록은 37번(공용 31)·38번(1막 고유 15)에서 넣는다
const GAME_EQUIPMENT = {};
