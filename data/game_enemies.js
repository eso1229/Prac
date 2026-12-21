// 새 엔진의 적 데이터 (content/enemies-act*.md). 진짜 1막 적은 18번에서 넣는다. 지금은 개발용 적만 data/game_dev.js에 있다.
// 적 하나: { name, hp, atk, def, mag, acts: [행동] }
// 행동: { id, name, w: 확률 가중치(0이면 연계로만 나옴), target, fx: [효과], next: 다음 턴에 고정할 행동 id, telegraph: true면 대상을 미리 공개 }
//   target (적 쪽에서 본 대상): ally = 아군 1명(우선순위: 도발 → 예고 → 피격 편향), allyFront = 아군 맨 앞, allyBack = 아군 맨 뒤,
//                              allyAll = 아군 전원, self = 자신, enemyAll = 적(몬스터) 전원, none = 없음
//   fx는 카드와 같다 (data/game_cards.js)
//   kind (예고 아이콘, 없으면 효과로 정함): attack 공격 / defense 방어 / buff 버프 / debuff 디버프 / summon 소환 / charge 준비
const GAME_ENEMIES = {};
