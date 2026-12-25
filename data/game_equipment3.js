// 3막 고유 장비 15 (3막 구현 5번, content/equipment-act3.md). 1막 기준의 ×1.5. 형식은 data/game_equipment.js와 같고 효과 규칙은 js/engine/gearfx3.js
Object.assign(GAME_EQUIPMENT, {
  // 얼어붙은 근위대장
  capSpear: { name: "근위대장의 창", slot: "weapon", grade: "epic", from: "frozenCaptain", price: 215, stats: { atk: 8, def: 3 }, fx: { guardEdge: 20, oneStep: { n: 5, perTurn: 1 } },
    fxText: [["버티는 창끝", "도발이나 반격을 하는 동안 이 대원의 공격 카드 피해가 20% 늘어난다"], ["한 걸음", "방어 카드를 쓰면 이번 턴 이 대원의 다음 공격 카드 비용이 5 줄어든다 (한 턴에 1번)"]], desc: "세워 둔 자리에 그대로 서 있었다." },
  frozenPlate: { name: "얼어붙은 흉갑", slot: "body", grade: "rare", from: "frozenCaptain", price: 120, stats: { hp: 40, def: 3 }, fx: { frozenStance: 1 },
    fxText: [["언 자세", "전투를 시작할 때 얼음 껍질을 1겹 두른다"]], desc: "벗기려면 먼저 녹여야 한다." },
  // 눈보라 사냥꾼
  blizzardBow: { name: "눈보라 활", slot: "weapon", grade: "epic", from: "blizzardHunter", price: 215, stats: { atk: 9, hp: 20 }, fx: { oneMore: 0.5, whiteMark: 10 },
    fxText: [["한 발 더", "이 대원의 연타 카드가 한 번 더 때린다. 더해진 타격의 피해는 절반이다"], ["흰 표적", "빙결에 걸린 적에게 주는 피해가 10% 늘어난다"]], desc: "시위를 놓은 뒤에도 바람이 멎지 않는다." },
  snowShoes: { name: "눈신발", slot: "legs", grade: "rare", from: "blizzardHunter", price: 115, stats: { hp: 50, atk: 2 }, fx: { frozenGround: 1, snowStep: 8 },
    fxText: [["언 땅", "이 대원에게 걸리는 빙결이 1스택 줄어든다 (한 턴에 1번)"], ["눈발자국", "전투에서 처음 자리를 옮길 때 방어막을 8 얻는다"]], desc: "발자국이 남지 않는다." },
  // 서리 산파
  midScissors: { name: "산파의 가위", slot: "weapon", grade: "epic", from: "frostMidwife", price: 205, stats: { mag: 8, hp: 30 }, fx: { cutHand: { k: 0.5, perTurn: 2 }, tieHand: 15 },
    fxText: [["끊는 손", "디버프가 걸린 적을 공격하면 체력이 가장 적게 남은 아군이 마력의 50%만큼 회복한다 (한 턴에 2번까지)"], ["잇는 손", "재생하는 아군에게 주는 방어막이 15% 늘어난다"]], desc: "잇는 데도 끊는 데도 쓴다." },
  iceSwaddle: { name: "얼음 배내옷", slot: "body", grade: "rare", from: "frostMidwife", price: 120, stats: { hp: 60, mag: 1 }, fx: { firstCry: { below: 0.4, k: 2.0 } },
    fxText: [["첫 울음", "체력이 처음으로 40% 아래로 떨어지면 방어력의 2배만큼 방어막을 얻는다 (전투마다 1번)"]], desc: "한 번도 따뜻했던 적이 없다." },
  // 얼어붙은 거신
  colossusFist: { name: "거신의 주먹", slot: "weapon", grade: "legend", from: "frozenColossus", price: 370, stats: { atk: 14, hp: 30 }, fx: { smash: { cost: 30, pct: 35 }, ruin: { ap: 10, perTurn: 1 } }, up3: { ruin: { ap: 15, perTurn: 1 } },
    fxText: [["부수는 손", "비용이 30 이상인 공격 카드가 방어막이나 얼음 껍질이 있는 적에게 주는 피해가 35% 늘어난다"], ["무너진 자리", "공격으로 적의 방어막이나 껍질을 모두 깨뜨리면 행동력을 10 얻는다 (한 턴에 1번)"]],
    up3Text: "'무너진 자리'로 행동력을 15 얻는다", desc: "산이 쥐었던 모양 그대로다." },
  frozenHeart: { name: "언 심장", slot: "body", grade: "epic", from: "frozenColossus", price: 215, stats: { hp: 90, def: 2 }, fx: { hpPct: 0.08, calmBlood: { above: 0.7, dmgIn: -10 } },
    fxText: [["느린 박동", "최대 체력이 8% 늘어난다"], ["식지 않는 피", "체력이 70% 이상이면 받는 피해가 10% 줄어든다"]], desc: "한 해에 한 번 뛴다." },
  colossusAnkle: { name: "거신의 발목", slot: "legs", grade: "epic", from: "frozenColossus", price: 205, stats: { hp: 70, def: 4 }, fx: { heavyStep: { cost: 40, k: 1.2, perTurn: 1 }, noFall: 1 },
    fxText: [["무거운 걸음", "비용이 40 이상인 카드를 쓰면 방어력의 120%만큼 방어막을 얻는다 (한 턴에 1번)"], ["넘어지지 않는다", "기절을 막는다 (전투마다 1번)"]], desc: "무게가 아니라 버릇이다." },
  // 거울 호수의 여인
  lakeShard: { name: "호수 조각", slot: "weapon", grade: "epic", from: "mirrorLady", price: 215, stats: { mag: 9, hp: 20 }, fx: { mirrorBack: { k: 0.6, perTurn: 2 }, clearWater: 25 },
    fxText: [["되비침", "마법 피해를 받으면 때린 적에게 마력의 60%만큼 마법 피해를 준다 (적 턴마다 2번까지)"], ["맑은 수면", "한 턴에 세 번째로 쓴 카드가 이 대원의 카드이면 그 피해가 25% 늘어난다"]], desc: "들여다보면 한 박자 늦게 따라 한다." },
  mirrorFace: { name: "비친 얼굴", slot: "head", grade: "legend", from: "mirrorLady", price: 365, stats: { mag: 11, def: 4 }, fx: { twiceHand: { plus: 10 }, otherFace: 1 }, up3: { twiceHand: { plus: 0 } },
    fxText: [["두 번 비친 손", "턴마다 이 대원이 처음 쓴 스킬 카드가 손패로 돌아온다. 돌아온 카드는 그 턴 비용이 10 늘어난다. 일회용 카드와 행동력을 주는 카드는 돌아오지 않는다"], ["남의 얼굴", "적이 처음 거는 디버프를 그 적에게 되돌린다 (전투마다 1번). 대원에게만 걸리는 디버프는 되돌리지 못한다"]],
    up3Text: "'두 번 비친 손'으로 돌아온 카드의 비용이 늘어나지 않는다", desc: "누구의 얼굴인지는 쓴 사람만 모른다." },
  waveRobe: { name: "물결 옷자락", slot: "body", grade: "epic", from: "mirrorLady", price: 205, stats: { hp: 70, mag: 4 }, fx: { ripple: { at: 3, k: 1.0 }, meltWater: 1 },
    fxText: [["잔물결", "한 턴에 아군이 카드를 3장 쓰면 이 대원이 마력만큼 방어막을 얻는다 (한 턴에 1번)"], ["녹는 물", "턴이 끝날 때 이 대원의 빙결이 1스택 더 줄어든다"]], desc: "마른 적이 없다." },
  // 서리 계약자
  brokerQuill: { name: "계약자의 깃펜", slot: "weapon", grade: "epic", from: "frostBroker", price: 210, stats: { mag: 10 }, fx: { bloodInk: { pct: 25, perTurn: 1 }, quickHand: { cost: 10, n: 4 } },
    fxText: [["피로 쓴 글씨", "희생으로 체력을 잃으면 이 대원의 다음 공격 카드 피해가 25% 늘어난다 (한 턴에 1번)"], ["흘림체", "비용이 10 이하인 마법 공격 카드의 피해가 4 늘어난다"]], desc: "먹이 마르지 않는다. 먹이 아니어서 그렇다." },
  nameLedger: { name: "이름 장부", slot: "body", grade: "legend", from: "frostBroker", price: 360, stats: { hp: 100, mag: 6 }, fx: { advance: { ap: 20, turn: 3, pay: 10 }, written: { k: 1.0, perTurn: 2 } }, up3: { advance: { ap: 30, turn: 3, pay: 10 } },
    fxText: [["선금", "전투 첫 턴에 행동력을 20 더 받는다. 대신 세 번째 턴에는 10 덜 받는다"], ["적힌 이름", "희생하거나 빌린 것을 갚을 때마다 방어력만큼 방어막을 얻는다 (한 턴에 2번까지)"]],
    up3Text: "첫 턴에 행동력을 30 더 받는다", desc: "빈 줄이 하나 남아 있다." },
  creditBoots: { name: "외상 장화", slot: "legs", grade: "epic", from: "frostBroker", price: 205, stats: { hp: 60, atk: 2, mag: 2 }, fx: { credit: 10, debtor: 8 },
    fxText: [["외상", "턴마다 한 번, 행동력이 10까지 모자라도 이 대원의 카드를 쓸 수 있다. 모자란 만큼 다음 턴 행동력을 덜 받는다"], ["빚쟁이의 걸음", "갚을 것이 남아 있는 동안 받는 피해가 8% 줄어든다"]], desc: "걸은 만큼 빚이 된다." },
});
GEAR_GROUPS.act3 = ["frozenCaptain", "blizzardHunter", "frostMidwife", "frozenColossus", "mirrorLady", "frostBroker"].reduce(function (l, m) { return l.concat(Object.keys(GAME_EQUIPMENT).filter(function (k) { return GAME_EQUIPMENT[k].from === m; })); }, []);
