// 새 전투 엔진(js/engine/)이 쓰는 기본 규칙 수치. 밸런스 수정은 여기서. (GAME_DESIGN.md, content/cards.md)
const GAME_RULES = {
  // 대원 기본 스탯
  baseHp: 100, baseAtk: 10, baseDef: 10, baseMag: 10,
  // 행동력
  apMax: 100, apStart: 0, apGain: 40, // 전투 시작 0 → 첫 턴 40 (턴 시작마다 +40)
  // 손패
  handSize: 5, handMax: 10,
  // 파티·정수
  partyMax: 4, slots: 4, essInvMax: 20,
  // 기본 카드: 공격·방어 각 4장, 정수 1개당 2장씩 빠짐
  baseAttack: 4, baseDefense: 4, basePerEssence: 2,
  // 적: 아군 1명을 노릴 때 살아 있는 인원별 칸 확률(%, 앞칸부터, GAME_DESIGN.md 3-3), 같은 행동 연속 최대 (3번째는 다시 뽑음)
  hitBias: { 1: [100], 2: [60, 40], 3: [50, 30, 20], 4: [40, 30, 20, 10] },
  actRepeatMax: 2,
  // 보스 (content/bosses.md): 기절에서 풀리면 이 턴 수만큼 기절 내성
  bossStunGuard: 2,
};
