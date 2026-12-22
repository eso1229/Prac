// 상태 이상·버프 데이터 (content/status.md). 수치를 바꾸려면 여기서.
// type: buff | debuff     stack (중첩 방식): turns 지속 턴 합연산 / longer 더 긴 쪽만 / amount 수치(X)가 쌓이고 턴이 지나도 안 줄어듦 / stacks 스택(최대 max)
// mark: 칸에 보이는 한 글자 (그림 대신)     desc: 설명 (길게 누르거나 유닛을 누르면 보인다)
// 수치: dmgOut 가하는 피해 % / dmgIn 받는 피해 % / allyDmgIn 아군만 받는 피해 % / dot 턴 시작 피해(최대 체력 비율) / magK·min 화상: 건 쪽 MAG × magK (최소 min) / regen 턴 시작 회복(최대 체력 비율)
//       counterK 반격 계수(ATK×) / shield 얻는 방어막 % / playerOnly 아군에게만 걸린다
//       apMul 턴 시작 행동력 배율(탈진) / apHalf 턴 시작에 보유 행동력 절반(좌절) / cardDmg 카드를 쓸 때 피해(최대 체력 비율, 골절)
//       perStack { magIn | dmgIn } 스택마다 더하는 % (magIn = 받는 마법 피해, 공명)   noDecay 턴이 지나도 줄지 않는다 (면사포)
//       스택형: max 최대 스택, at { stacks, dmgOut|dmgIn } 그 스택 이상일 때, full { stun 턴, dmg 최대 체력 비율 } 가득 차면 발동하고 0으로
const GAME_STATUS = {
  // 디버프 (13번)
  weak: { name: "약화", type: "debuff", stack: "turns", mark: "약", dmgOut: -25, desc: "가하는 피해 25% 감소" },
  burn: { name: "화상", type: "debuff", stack: "turns", mark: "화", magK: 0.4, min: 1, desc: "턴 시작에 건 쪽 MAG의 40% 피해 (방어막 무시, 최소 1)" }, // 구현 34번 뒤 조정: 최대 체력 1% → 건 쪽 MAG × 0.4
  poison: { name: "중독", type: "debuff", stack: "amount", mark: "독", desc: "턴 시작에 X 피해 (방어막 무시). 해제할 때까지 남는다" },
  stun: { name: "기절", type: "debuff", stack: "longer", mark: "기", desc: "행동할 수 없다 (대원이면 그 대원의 카드를 못 쓴다)" },
  // 버프 (13번)
  rage: { name: "격앙", type: "buff", stack: "turns", mark: "격", dmgOut: 25, desc: "가하는 피해 25% 증가" },
  regen: { name: "재생", type: "buff", stack: "turns", mark: "재", regen: 0.05, desc: "턴 시작에 최대 체력의 5% 회복" },
  taunt: { name: "도발", type: "buff", stack: "longer", mark: "도", allyDmgIn: -20, desc: "상대가 1명을 노릴 때 이 유닛만 고를 수 있다. 아군이면 받는 피해 20% 감소" },
  counter: { name: "반격", type: "buff", stack: "turns", mark: "반", counterK: 0.5, desc: "공격받을 때마다 공격자에게 물리 피해 ATK×0.5" },
  ward: { name: "수호", type: "buff", stack: "turns", mark: "수", desc: "새 디버프에 걸리지 않는다" },
  // 디버프 (14번)
  exhaust: { name: "탈진", type: "debuff", stack: "turns", mark: "탈", playerOnly: true, apMul: 0.5, desc: "턴 시작에 받는 행동력이 절반 (40 → 20). 파티 공용" },
  despair: { name: "좌절", type: "debuff", stack: "turns", mark: "좌", playerOnly: true, apHalf: true, desc: "턴 시작에 보유 행동력이 절반으로 준다. 파티 공용" },
  fracture: { name: "골절", type: "debuff", stack: "turns", mark: "골", playerOnly: true, cardDmg: 0.01, desc: "이 대원의 카드를 쓸 때마다 최대 체력의 1% 피해 (방어막 무시)" },
  freeze: { name: "빙결", type: "debuff", stack: "stacks", mark: "빙", max: 5, at: { stacks: 4, dmgOut: -25 }, full: { stun: 1, dmg: 0.05 },
    desc: "스택형. 4스택: 가하는 피해 25% 감소. 5스택: 기절 1턴 + 최대 체력의 5% 피해, 0스택으로" },
  shock: { name: "감전", type: "debuff", stack: "stacks", mark: "감", max: 5, at: { stacks: 4, dmgIn: 25 }, full: { stun: 2 },
    desc: "스택형. 4스택: 받는 피해 25% 증가. 5스택: 기절 2턴, 0스택으로" },
  rot: { name: "부패", type: "debuff", stack: "turns", mark: "부", shield: -30, desc: "얻는 방어막 30% 감소" },
  resonance: { name: "공명", type: "debuff", stack: "stacks", mark: "공", max: 5, perStack: { magIn: 6 },
    desc: "스택형(최대 5). 스택당 받는 마법 피해 6% 증가. 장송의 종의 장송이 스택을 추가 피해로 바꾸고 모두 지운다" },
  buried: { name: "묻힘", type: "debuff", stack: "longer", mark: "묻", playerOnly: true,
    desc: "카드를 쓸 수 없고, 밀기·당기기·자리 교환으로 움직이지 않는다. 대신 적의 단일 대상 공격의 대상이 되지 않는다 (모든 아군이 묻힘이면 예외). 전체 공격은 받는다" },
  veil: { name: "면사포", type: "buff", stack: "stacks", mark: "면", max: 6, perStack: { dmgIn: -10 }, noDecay: true,
    desc: "스택형(최대 6). 스택당 받는 피해 10% 감소. 턴이 지나도 줄지 않는다 (서약으로만 늘고 준다)" },
  boneMinion: { name: "뼈 하수인", type: "buff", stack: "stacks", mark: "뼈", max: 3, noDecay: true, minion: { k: 0.4, guard: 1.5 },
    desc: "스택형(최대 3). 턴이 끝날 때 하수인 1개당 적 1열에 물리 피해 MAG×0.4. 단일 대상 공격을 받으면 하수인 1개가 대신 맞고 부서진다 (MAG×1.5까지 막는다). 턴이 지나도 줄지 않는다" },
  smoke: { name: "연막", type: "buff", stack: "longer", mark: "연", singleIn: -50, clearAtTurn: true,
    desc: "이번 적 턴에 받는 단일 대상 공격 피해 50% 감소 (다음 아군 턴 시작에 사라진다)" },
  brand: { name: "낙인", type: "debuff", stack: "turns", mark: "낙", dmgIn: 25, desc: "받는 피해 25% 증가" },
  // 2막 (구현 52번, content/enemies-act2.md). handCut 손패 감소(스택당) / duelOut 건 유닛에게서 받는 피해 % / hitCap 한 번에 받는 피해 상한 / clearAtEnemyTurn 다음 적 턴 시작에 사라진다
  oblivion: { name: "망각", type: "debuff", stack: "stacks", mark: "망", max: 2, playerOnly: true, noDecay: true, handCut: 1,
    desc: "스택당 다음 아군 턴에 뽑는 손패 -1 (최대 2). 카드를 뽑은 뒤 모두 사라진다. 파티 전체에 걸린다" },
  challenge: { name: "결투", type: "debuff", stack: "longer", mark: "결", duelOut: 25,
    desc: "상대 1명을 노릴 때 결투를 건 유닛을 고를 수 있으면 그 유닛만 고른다. 결투를 건 유닛에게서 받는 피해 25% 증가" },
  anoint: { name: "성유", type: "buff", stack: "longer", mark: "성", dmgIn: -20, desc: "받는 피해 20% 감소" },
  restacked: { name: "다시 쌓은 뼈", type: "buff", stack: "longer", mark: "쌓", hitCap: 8, clearAtEnemyTurn: true,
    desc: "흩어지는 뼈의 상한이 낮아진다 (몬스터: 다음 적 턴 시작까지 한 번에 최대 8 / 정수: 최대 체력의 10%)" },
};
// 보스 전용 (21번): 기절에서 풀린 보스에게 자동으로 붙는다
GAME_STATUS.stunGuard = { name: "기절 내성", type: "buff", stack: "longer", mark: "내", desc: "기절에 걸리지 않는다 (보스가 기절에서 풀린 뒤 2턴, 피해는 들어간다)" };
// 턴 시작에 발동하는 순서 (GAME_DESIGN.md 2-5: 화상 → 중독 → 그 밖의 지속 피해 → 재생)
const STATUS_TICK_ORDER = ["burn", "poison", "regen"];
