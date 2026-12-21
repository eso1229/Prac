// 상태 이상·버프 데이터 (content/status.md). 수치를 바꾸려면 여기서.
// type: buff | debuff     stack (중첩 방식): turns 지속 턴 합연산 / longer 더 긴 쪽만 / amount 수치(X)가 쌓이고 턴이 지나도 안 줄어듦 / stacks 스택(최대 max)
// mark: 칸에 보이는 한 글자 (그림 대신)     desc: 설명 (길게 누르거나 유닛을 누르면 보인다)
// 수치: dmgOut 가하는 피해 % / dmgIn 받는 피해 % / allyDmgIn 아군만 받는 피해 % / dot 턴 시작 피해(최대 체력 비율) / regen 턴 시작 회복(최대 체력 비율)
//       counterK 반격 계수(ATK×)
const GAME_STATUS = {
  // 디버프 (13번)
  weak: { name: "약화", type: "debuff", stack: "turns", mark: "약", dmgOut: -25, desc: "가하는 피해 25% 감소" },
  burn: { name: "화상", type: "debuff", stack: "turns", mark: "화", dot: 0.01, desc: "턴 시작에 최대 체력의 1% 피해 (방어막 무시)" },
  poison: { name: "중독", type: "debuff", stack: "amount", mark: "독", desc: "턴 시작에 X 피해 (방어막 무시). 해제할 때까지 남는다" },
  stun: { name: "기절", type: "debuff", stack: "longer", mark: "기", desc: "행동할 수 없다 (대원이면 그 대원의 카드를 못 쓴다)" },
  // 버프 (13번)
  rage: { name: "격앙", type: "buff", stack: "turns", mark: "격", dmgOut: 25, desc: "가하는 피해 25% 증가" },
  regen: { name: "재생", type: "buff", stack: "turns", mark: "재", regen: 0.05, desc: "턴 시작에 최대 체력의 5% 회복" },
  taunt: { name: "도발", type: "buff", stack: "longer", mark: "도", allyDmgIn: -20, desc: "상대가 1명을 노릴 때 이 유닛만 고를 수 있다. 아군이면 받는 피해 20% 감소" },
  counter: { name: "반격", type: "buff", stack: "turns", mark: "반", counterK: 0.5, desc: "공격받을 때마다 공격자에게 물리 피해 ATK×0.5" },
  ward: { name: "수호", type: "buff", stack: "turns", mark: "수", desc: "새 디버프에 걸리지 않는다" },
};
// 턴 시작에 발동하는 순서 (GAME_DESIGN.md 2-5: 화상 → 중독 → 그 밖의 지속 피해 → 재생)
const STATUS_TICK_ORDER = ["burn", "poison", "regen"];
