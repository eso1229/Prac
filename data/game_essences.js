// 새 엔진의 정수 데이터 (content/essences.md, essences-list-*.md). 진짜 정수는 20번(1막 몬스터)·25번(공용)부터 넣는다.
// 정수 하나: { name, grade: 'common'|'rare'|'epic'|'legend', cards: [{ id: 카드 키(data/game_cards.js), n: 장수 }] }
//   특성(trait)·강화(up)는 효과를 만드는 단계(11번~)에서 붙인다.
const GAME_ESSENCES = {};
