// 상태 이상·버프 데이터 (content/status.md). 수치를 바꾸려면 여기서.
// type: buff | debuff     stack (중첩 방식): turns 지속 턴 합연산 / longer 더 긴 쪽만 / amount 수치(X)가 쌓이고 턴이 지나도 안 줄어듦 / stacks 스택(최대 max)
// mark: 칸에 보이는 한 글자 (그림 대신)     desc: 설명 (길게 누르거나 유닛을 누르면 보인다)
// 수치: dmgOut 가하는 피해 % / dmgIn 받는 피해 % / allyDmgIn 아군만 받는 피해 % / dot 턴 시작 피해(최대 체력 비율) / magK·min 화상: 건 쪽 MAG × magK (최소 min) / regen 턴 시작 회복(최대 체력 비율)
//       counterK 반격 계수(ATK×) / shield 얻는 방어막 % / playerOnly 아군에게만 걸린다
//       apMul 턴 시작 행동력 배율(탈진) / apHalf 턴 시작에 보유 행동력 절반(좌절) / cardDmg 카드를 쓸 때 피해(최대 체력 비율, 골절)
//       perStack { magIn | dmgIn } 스택마다 더하는 % (magIn = 받는 마법 피해, 공명)   noDecay 턴이 지나도 줄지 않는다 (면사포)
//       스택형: max 최대 스택, at { stacks, dmgOut|dmgIn } 그 스택 이상일 때, full { stun 턴, dmg 최대 체력 비율 } 가득 차면 발동하고 0으로
const GAME_STATUS = {
  // 궁정 전용 표시. 일반 해제나 기절과 별도로 Court가 관리한다.
  authority: { name: "위세", type: "buff", stack: "amount", mark: "위", desc: "서로 다른 대원의 카드가 닿으면 1씩 줄어든다. 점은 이미 센 대원의 색이다. 살아 있는 대원 수까지만 센다. 0이 되면 무릎을 꿇는다" },
  kneeling: { name: "무릎 꿇음", type: "debuff", stack: "amount", mark: "꿇", desc: "예고한 행동을 잃고 다음 아군 턴 끝까지 받는 피해가 40% 늘어난다. 일어날 때 위세가 돌아온다" },
  soot: { name: "그을음", type: "debuff", stack: "amount", mark: "재", desc: "다음 턴 손패에서 최대 2장이 그을린다. 그 턴에 쓰거나 보존하지 않으면 재가 되어 전투에서 제외되고 주인은 최대 체력의 5%를 잃는다. 체력은 1 아래로 내려가지 않는다" },
  // 디버프 (13번)
  weak: { name: "약화", type: "debuff", stack: "turns", mark: "약", dmgOut: -25, desc: "주는 피해가 25% 줄어든다" },
  burn: { name: "화상", type: "debuff", stack: "turns", mark: "화", magK: 0.4, min: 1, desc: "턴이 시작될 때 피해를 입는다. 피해는 화상을 건 쪽 마력의 40%이고, 방어막으로 막을 수 없다" }, // 구현 34번 뒤 조정: 최대 체력 1% → 건 쪽 MAG × 0.4
  poison: { name: "중독", type: "debuff", stack: "amount", mark: "독", desc: "턴이 시작될 때 중독 수치만큼 피해를 입는다. 방어막으로 막을 수 없고, 치료하기 전에는 사라지지 않는다" },
  stun: { name: "기절", type: "debuff", stack: "longer", mark: "기", desc: "행동할 수 없다. 대원이 기절하면 그 대원의 카드를 쓸 수 없다" },
  // 버프 (13번)
  rage: { name: "격앙", type: "buff", stack: "turns", mark: "격", dmgOut: 25, desc: "주는 피해가 25% 늘어난다" },
  regen: { name: "재생", type: "buff", stack: "turns", mark: "재", regen: 0.05, desc: "턴이 시작될 때 최대 체력의 5%를 회복한다" },
  taunt: { name: "도발", type: "buff", stack: "longer", mark: "도", allyDmgIn: -20, desc: "상대가 한 명을 노릴 때는 도발한 쪽부터 노려야 한다. 대원이 도발하면 받는 피해도 20% 줄어든다" },
  counter: { name: "반격", type: "buff", stack: "turns", mark: "반", counterK: 0.5, desc: "공격받을 때마다 공격한 상대에게 자기 공격력의 50%만큼 피해를 준다" },
  ward: { name: "수호", type: "buff", stack: "turns", mark: "수", desc: "새로운 디버프에 걸리지 않는다" },
  // 디버프 (14번)
  exhaust: { name: "탈진", type: "debuff", stack: "turns", mark: "탈", playerOnly: true, apMul: 0.5, desc: "턴이 시작될 때 받는 행동력이 절반으로 줄어든다. 한 명만 걸려도 원정대 전체에 영향을 준다" },
  despair: { name: "좌절", type: "debuff", stack: "turns", mark: "좌", playerOnly: true, apHalf: true, desc: "턴이 시작될 때 모아 둔 행동력이 절반으로 줄어든다. 한 명만 걸려도 원정대 전체에 영향을 준다" },
  fracture: { name: "골절", type: "debuff", stack: "turns", mark: "골", playerOnly: true, cardDmg: 0.01, desc: "이 대원의 카드를 쓸 때마다 최대 체력의 1%만큼 피해를 입는다. 방어막으로 막을 수 없다" },
  freeze: { name: "빙결", type: "debuff", stack: "stacks", mark: "빙", max: 5, at: { stacks: 4, dmgOut: -25 }, full: { stun: 1, dmg: 0.05 },
    desc: "4스택이 되면 주는 피해가 25% 줄어든다. 5스택이 되면 최대 체력의 5%만큼 피해를 입고 1턴 동안 기절한다. 그 뒤 빙결은 사라진다" },
  shock: { name: "감전", type: "debuff", stack: "stacks", mark: "감", max: 5, at: { stacks: 4, dmgIn: 25 }, full: { stun: 2 },
    desc: "4스택이 되면 받는 피해가 25% 늘어난다. 5스택이 되면 2턴 동안 기절한다. 그 뒤 감전은 사라진다" },
  rot: { name: "부패", type: "debuff", stack: "turns", mark: "부", shield: -30, desc: "얻는 방어막이 30% 줄어든다" },
  resonance: { name: "공명", type: "debuff", stack: "stacks", mark: "공", max: 5, perStack: { magIn: 6 },
    desc: "1스택마다 받는 마법 피해가 6% 늘어난다 (최대 5스택). 장송을 맞으면 쌓인 만큼 더 큰 피해를 입고 모두 사라진다" },
  buried: { name: "묻힘", type: "debuff", stack: "longer", mark: "묻", playerOnly: true,
    desc: "카드를 쓸 수 없고 자리도 바뀌지 않는다. 대신 한 명을 노리는 공격은 받지 않는다. 전체 공격은 그대로 맞는다" },
  veil: { name: "면사포", type: "buff", stack: "stacks", mark: "면", max: 6, perStack: { dmgIn: -10 }, noDecay: true,
    desc: "1스택마다 받는 피해가 10% 줄어든다 (최대 6스택). 턴이 지나도 사라지지 않고, 서약에 따라 늘거나 준다" },
  boneMinion: { name: "뼈 하수인", type: "buff", stack: "stacks", mark: "뼈", max: 3, noDecay: true, minion: { k: 0.4, guard: 1.5 },
    desc: "턴이 끝날 때 하수인 하나마다 무작위 적에게 마력의 40%만큼 피해를 준다. 한 명을 노리는 공격을 받으면 하수인 하나가 마력의 150%까지 대신 막고 부서진다 (최대 3개)" },
  smoke: { name: "연막", type: "buff", stack: "longer", mark: "연", singleIn: -50, clearAtTurn: true,
    desc: "다음 아군 턴까지, 한 명을 노리는 공격으로 받는 피해가 절반이 된다" },
  brand: { name: "낙인", type: "debuff", stack: "turns", mark: "낙", dmgIn: 25, desc: "받는 피해가 25% 늘어난다" },
  // 2막 (구현 52번, content/enemies-act2.md). handCut 손패 감소(스택당) / duelOut 건 유닛에게서 받는 피해 % / hitCap 한 번에 받는 피해 상한 / clearAtEnemyTurn 다음 적 턴 시작에 사라진다
  oblivion: { name: "망각", type: "debuff", stack: "stacks", mark: "망", max: 2, playerOnly: true, noDecay: true, handCut: 1,
    desc: "다음 턴에 뽑는 카드가 1스택마다 1장 줄어든다 (최대 2장). 그 턴이 시작되면 사라진다" },
  challenge: { name: "결투", type: "debuff", stack: "longer", mark: "결", duelOut: 25,
    desc: "한 명을 노릴 때 결투를 건 상대만 노릴 수 있다. 그 상대에게서 받는 피해도 25% 늘어난다" },
  anoint: { name: "성유", type: "buff", stack: "longer", mark: "성", dmgIn: -20, desc: "받는 피해가 20% 줄어든다" },
  restacked: { name: "다시 쌓은 뼈", type: "buff", stack: "longer", mark: "쌓", hitCap: 8, clearAtEnemyTurn: true,
    desc: "한 번에 잃는 체력이 더 줄어든다. 몬스터는 8까지, 대원은 최대 체력의 10%까지만 잃는다" },
  // 3막 (content/act3.md, 규칙은 js/engine/frost.js). attackIn 공격으로 받는 피해 % / allyAttackIn 대원이 둘렀을 때 / costPlus 언 카드의 비용
  iceShell: { name: "얼음 껍질", type: "buff", stack: "stacks", mark: "껍", max: 4, allyMax: 3, noDecay: true, attackIn: -50, allyAttackIn: -30,
    desc: "공격으로 받는 피해가 절반으로 줄어든다 (대원은 30%). 공격에 한 번 맞을 때마다 1겹씩 깨지고, 화상에 걸리면 1겹 더 깨진다. 상태 이상 피해는 줄이지 못한다. 대원은 3겹까지 두른다" },
  frost: { name: "서리", type: "debuff", stack: "stacks", mark: "서", max: 3, playerOnly: true, noDecay: true, costPlus: 10,
    desc: "다음 턴에 뽑은 카드 가운데 스택 수만큼 무작위로 언다 (최대 3장). 언 카드는 비용이 10 늘어나고, 턴이 끝나면 녹는다. 화상을 거는 카드를 쓰면 언 카드가 모두 녹는다" },
  honed: { name: "벼린 얼음", type: "buff", stack: "longer", mark: "벼", desc: "공격한 상대에게 빙결을 1스택 더 건다" },
  // 4막 (content/act4.md, 규칙과 수치는 js/engine/host.js)
  whisper: { name: "속삭임", type: "debuff", stack: "stacks", mark: "속", max: 9, noDecay: true,
    desc: "아군 턴이 끝날 때 4스택 이상이면 무작위 동료 한 명을 때리고 사라진다. 맞은 동료는 최대 체력의 20%만큼 피해를 입고, 방어막으로 막을 수 있다. 혼자 남았으면 자신을 때린다. 이 대원의 카드를 쓸 때마다 1스택씩 줄어든다. 적에게 걸리면 줄지 않고, 4스택이 되면 사라지며 그 적이 1턴 동안 기절하고(보스는 약화) 무작위 다른 적이 최대 체력의 10%를 잃는다 (보스는 5%)" },
  bled: { name: "사혈", type: "debuff", stack: "longer", mark: "혈", playerOnly: true, noDecay: true,
    desc: "다음에 받는 회복의 절반을 사혈을 건 적이 가로챈다. 한 번 회복하면 사라진다" },
  vessel: { name: "그릇", type: "debuff", stack: "longer", mark: "그", playerOnly: true, noDecay: true,
    desc: "카드를 쓸 수 없고, 아군 턴이 끝날 때마다 무작위 동료 한 명을 때린다. 맞은 동료는 최대 체력의 25%만큼 피해를 입고, 방어막으로 막을 수 있다. 그동안 한 명을 노리는 적의 공격은 받지 않는다" },
};
// 보스 전용 (21번): 기절에서 풀린 보스에게 자동으로 붙는다
GAME_STATUS.stunGuard = { name: "기절 내성", type: "buff", stack: "longer", mark: "내", desc: "기절에 걸리지 않는다. 보스가 기절에서 풀리면 2턴 동안 붙는다" };
// 턴 시작에 발동하는 순서 (GAME_DESIGN.md 2-5: 화상 → 중독 → 그 밖의 지속 피해 → 재생)
const STATUS_TICK_ORDER = ["burn", "poison", "regen"];
