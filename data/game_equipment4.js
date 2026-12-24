// 4막 고유 장비 15 (4막 구현 5번, content/equipment-act4.md). 1막 기준의 ×1.75. 형식은 data/game_equipment.js와 같고 효과 규칙은 js/engine/gearfx4.js
Object.assign(GAME_EQUIPMENT, {
  // 두 얼굴의 기사
  twiceForged: { name: "두 번 벼린 칼", slot: "weapon", grade: "epic", from: "twoFaced", price: 250, stats: { atk: 10, def: 3 }, fx: { foreEdge: 30, backEdge: { k: 1.5, perTurn: 1 } },
    fxText: [["앞날", "이 대원이 방어 카드를 쓰면, 다음 아군 턴에 처음 쓰는 공격 카드의 피해가 30% 늘어난다"], ["뒷날", "이 대원이 적을 쓰러뜨리면 방어력의 1.5배만큼 방어막을 얻는다 (한 턴에 1번)"]], desc: "한쪽은 맹세하기 전에, 한쪽은 맹세한 뒤에 갈았다." },
  halfHelm: { name: "반쪽 투구", slot: "head", grade: "rare", from: "twoFaced", price: 140, stats: { hp: 30, def: 5 }, fx: { closedEye: -12 },
    fxText: [["감은 눈", "한 턴에 공격 카드를 쓰지 않으면 다음 아군 턴까지 받는 피해가 12% 줄어든다"]], desc: "나머지 반쪽을 찾는 사람은 없었다." },
  // 비밀을 듣는 자
  twelveEars: { name: "열두 귀의 두건", slot: "head", grade: "epic", from: "secretKeeper", price: 245, stats: { hp: 30, mag: 9 }, fx: { heard: { per: 5, max: 30 }, unheard: -12 },
    fxText: [["들은 말", "아군이 적에게 디버프를 걸 때마다 이 대원이 다음에 쓰는 마법 공격 카드의 피해가 5%씩 늘어난다 (최대 30%)"], ["못 들은 척", "받는 마법 피해가 12% 줄어든다"]], desc: "밤마다 귀의 수가 다르다." },
  confessCloth: { name: "고백이 적힌 천", slot: "body", grade: "rare", from: "secretKeeper", price: 140, stats: { hp: 60, mag: 2 }, fx: { unburden: 1 },
    fxText: [["털어놓기", "디버프에 걸린 채로 카드를 쓰면 그중 하나가 1턴 줄어든다 (한 턴에 1번)"]], desc: "빨아도 글씨가 번지지 않는다." },
  // 살을 꿰매는 재봉사
  bentNeedle: { name: "휜 바늘", slot: "weapon", grade: "epic", from: "fleshTailor", price: 250, stats: { atk: 10, hp: 30 }, fx: { stitch: 20, openWound: 10 },
    fxText: [["땀땀이", "한 턴에 같은 정수의 카드를 두 장째 쓸 때부터 그 카드의 피해가 20% 늘어난다"], ["벌어진 자리", "약화나 부패에 걸린 적에게 주는 피해가 10% 늘어난다"]], desc: "단단한 것을 너무 많이 꿰맸다." },
  patchApron: { name: "기운 앞치마", slot: "legs", grade: "rare", from: "fleshTailor", price: 140, stats: { hp: 60, atk: 2 }, fx: { patch: 1.2 },
    fxText: [["덧댄 자리", "적이 쓰러질 때마다 방어력의 1.2배만큼 방어막을 얻는다"]], desc: "원래 천이 어느 쪽인지 모른다." },
  // 왕의 대역
  giltCrown: { name: "도금한 왕관", slot: "head", grade: "legend", from: "standIn", price: 430, stats: { atk: 7, mag: 7, hp: 60 }, fx: { borrowedSeat: { n: 10, cards: 1 }, heavyHead: 20 }, up3: { borrowedSeat: { n: 10, cards: 2 } },
    fxText: [["빌린 자리", "턴마다 이 대원이 처음 쓰는 카드의 비용이 10 줄어든다"], ["머리가 무겁다", "체력 비율이 원정대에서 가장 높으면 주는 피해가 20% 늘고, 가장 낮으면 받는 피해가 20% 줄어든다"]],
    up3Text: "턴마다 처음 쓰는 카드 두 장의 비용이 10씩 줄어든다", desc: "긁힌 자리가 까맣다. 처음부터 금이 아니었다." },
  shakyScepter: { name: "떨리는 왕홀", slot: "weapon", grade: "epic", from: "standIn", price: 250, stats: { atk: 10, hp: 30 }, fx: { beckon: 12, heavyOrder: { cost: 30, n: 5, perTurn: 1 } },
    fxText: [["손짓", "이 대원이 공격한 적은 그 턴 동안 다른 아군에게 받는 피해가 12% 늘어난다"], ["무거운 명령", "비용이 30 이상인 카드를 쓰면 이번 턴 다른 대원이 다음에 쓰는 카드의 비용이 5 줄어든다 (한 턴에 1번)"]], desc: "내려놓아도 떨린다." },
  standInRobe: { name: "대역의 예복", slot: "body", grade: "epic", from: "standIn", price: 245, stats: { hp: 90, def: 4 }, fx: { lookAway: { cards: 3, k: 1.5 }, gathered: { min: 3, dmgIn: -10 } },
    fxText: [["못 본 척", "턴이 끝날 때 손패가 3장 이상이면 방어력의 1.5배만큼 방어막을 얻는다"], ["모인 눈", "아군이 3명 이상 살아 있으면 받는 피해가 10% 줄어든다"]], desc: "품이 크다. 다른 사람의 옷이었다." },
  // 대관식의 사제
  hollowCirclet: { name: "빈 관", slot: "head", grade: "legend", from: "crownPriest", price: 425, stats: { hp: 70, mag: 13 }, fx: { vacate: { hurt: 0.12, out: 25 }, filled: { below: 0.3, heal: 0.3, rage: 2 } }, up3: { vacate: { hurt: 0.12, out: 35 } },
    fxText: [["자리 비우기", "전투를 시작할 때 최대 체력의 12%를 희생하고, 그 전투 동안 주는 피해가 25% 늘어난다"], ["채워진 자리", "체력이 처음으로 30% 아래로 떨어지면 최대 체력의 30%를 회복하고 격앙을 2턴 얻는다 (전투마다 1번)"]],
    up3Text: "'자리 비우기'로 주는 피해가 35% 늘어난다", desc: "쓰지 않았는데 머리카락이 끼어 있다." },
  priestCandle: { name: "사제의 촛대", slot: "weapon", grade: "epic", from: "crownPriest", price: 250, stats: { hp: 20, mag: 11 }, fx: { hotWax: 15, keepLit: 1 },
    fxText: [["뜨거운 촛농", "화상에 걸린 적에게 주는 마법 피해가 15% 늘어난다"], ["꺼뜨리지 말 것", "이 대원이 거는 화상이 1턴 더 오래간다"]], desc: "초를 갈아 끼운 흔적이 없다." },
  layingSash: { name: "손을 얹는 띠", slot: "body", grade: "epic", from: "crownPriest", price: 245, stats: { hp: 80, mag: 5 }, fx: { layHands: 20, inTurn: 20 },
    fxText: [["손 얹기", "다른 아군 한 명에게 카드를 쓰면, 이번 턴 그 아군이 다음에 쓰는 카드의 피해와 방어막과 회복이 20% 늘어난다 (한 턴에 1번)"], ["차례대로", "이번 턴에 아직 카드를 쓰지 않은 아군에게 주는 방어막과 회복이 20% 늘어난다"]], desc: "손자국 모양으로 색이 바랬다." },
  // 한 몸이 된 군중
  claspedHand: { name: "맞잡은 손", slot: "weapon", grade: "legend", from: "mergedCrowd", price: 430, stats: { atk: 14, hp: 40 }, fx: { clasp: 1, everyHand: { at: 5, k: 0.8, hits: 3 } }, up3: { everyHand: { at: 4, k: 0.8, hits: 3 } },
    fxText: [["놓지 않는 손", "전투 동안 이 대원이 장착한 정수 하나마다 공격력과 마력이 1씩 늘어난다"], ["모두의 손", "한 턴에 아군이 카드를 5장 쓰면 무작위 적에게 공격력의 80%만큼 피해를 3번 준다 (한 턴에 1번)"]],
    up3Text: "'모두의 손'이 카드 4장째에 나간다", desc: "펴지지 않는다. 그대로 쥐고 휘두른다." },
  layeredCoat: { name: "여러 겹의 옷", slot: "body", grade: "epic", from: "mergedCrowd", price: 245, stats: { hp: 110, def: 2 }, fx: { sleeves: 0.3, startled: { share: 0.15, k: 2.5 } },
    fxText: [["겹친 소매", "한 행동에 여러 번 맞으면 두 번째 타격부터 받는 피해가 30% 줄어든다"], ["놀란 어깨", "공격 한 번에 최대 체력의 15% 이상을 잃으면 방어력의 2.5배만큼 방어막을 얻는다 (적 턴마다 1번)"]], desc: "벗겨도 안쪽에 또 있다." },
  wornKneepads: { name: "닳은 무릎 덮개", slot: "legs", grade: "epic", from: "mergedCrowd", price: 240, stats: { hp: 80, def: 5 }, fx: { hpEss: 0.02, kneel: { ap: 10, k: 1.2 } },
    fxText: [["함께 외운 말", "낄 때 이 대원이 장착한 정수 하나마다 최대 체력이 2% 늘어난다"], ["무릎을 꿇고", "턴이 끝날 때 남은 행동력이 10 이하이면 방어력의 1.2배만큼 방어막을 얻는다"]], desc: "오래 꿇은 사람의 것이 아니다. 여러 사람의 것이다." },
});
GEAR_GROUPS.act4 = ["twoFaced", "secretKeeper", "fleshTailor", "standIn", "crownPriest", "mergedCrowd"].reduce(function (l, m) { return l.concat(Object.keys(GAME_EQUIPMENT).filter(function (k) { return GAME_EQUIPMENT[k].from === m; })); }, []);
