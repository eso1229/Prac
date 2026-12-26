// 새 전투 엔진(js/engine/)이 쓰는 기본 규칙 수치. 밸런스 수정은 여기서. (GAME_DESIGN.md, content/cards.md)
const GAME_RULES = {
  // 대원 기본 스탯
  baseHp: 100, baseAtk: 10, baseDef: 10, baseMag: 10,
  // 행동력
  apMax: 100, apStart: 0, apGain: 40, // 전투 시작 0 → 첫 턴 40 (턴 시작마다 +40)
  // 손패
  handSize: 5, handMax: 10,
  redrawAt: [0, 10, 20], // 출전 대원의 장착 정수 합이 각 기준을 넘거나 같으면 턴당 교체 +1
  // 파티·정수
  deckChoice: { minCards: 2, maxOut: 2 }, // 정수마다 동료 한 명당 한 장씩 대기
  partyMax: 4, essInvMax: 20, // 정수 칸은 레벨마다 다르다 (data/level.js)
  // 기본 카드: 공격·방어 각 4장, 정수 1개당 2장씩 빠짐
  baseAttack: 4, baseDefense: 4, basePerEssence: 2,
  // 적: 같은 행동 연속 최대 (3번째는 다시 뽑음). 아군 1명을 노리는 공격은 칸과 상관없이 모두 같은 확률이다 (GAME_DESIGN.md 3-3)
  actRepeatMax: 2,
  // 보스 (content/bosses.md): 기절에서 풀리면 이 턴 수만큼 기절 내성
  bossStunGuard: 2,
  // 턴 제한 (잿바람): start턴(보스전은 boss턴)이 지나면 아군 턴 시작마다 최대 체력 × pct 피해, step턴마다 pct씩 커진다. warn = 몇 턴 전부터 알리나
  // 근거: 시뮬레이션 6000판에서 이긴 전투의 99%가 일반 25턴·엘리트 29턴·보스 31턴 안에 끝난다
  turnLimit: { start: 25, boss: 30, step: 3, pct: 0.1, warn: 3 },
};
