// 새 엔진의 카드 데이터 (content/cards.md, essences-list-*.md). 카드를 추가하려면 GAME_CARDS에 넣는다.
// type: attack(공격) / defense(방어) / skill(스킬)
// target (대상): enemy12 = 적 1·2열 중 1명, enemyAny = 적 아무나 1명, enemyAll = 적 전원,
//                ally = 아군 1명, allyAll = 아군 전원, self = 자신, none = 대상 없음
// fx (효과, 순서대로): { op: 'dmg', kind: 'phys'|'mag', stat: 'atk'|'mag', k: 계수 }
//                      { op: 'shield', stat: 'def'|'mag', k: 계수 }
//   (11번 이후 효과가 늘어난다)
const GAME_CARDS = {
  basicAttack: { name: "공격", type: "attack", cost: 10, target: "enemy12",
    fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.0 }] },
  basicDefense: { name: "방어", type: "defense", cost: 10, target: "ally",
    fx: [{ op: "shield", stat: "def", k: 1.0 }] },
};
