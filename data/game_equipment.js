// 장비 (구현 36번, content/equipment.md). 수치는 여기서만 고친다. 규칙은 js/engine/gear.js
// 장비 하나: { name, slot: 'weapon'|'head'|'body'|'legs', grade, stats: { hp, atk, def, mag }, price?, cards?: [{ id, n }], desc }
//   price가 없으면 등급 기준 가격 (GEAR_CONFIG.price). 카드는 착용한 대원의 카드가 되고 기본 카드를 줄이지 않는다
//   fx: 특수효과 (유물 같은 효과, 착용한 대원만. 규칙은 js/engine/gearfx.js), fxText: [[이름, 설명]] 화면에 보일 글
//   up3: 3번째 강화에서 fx에 덮어쓰는 값 (레전더리), up3Text: 그 설명
//   act: 2막부터 얻은 장비는 스탯 ×actMul (item.act에 적는다)
const GEAR_CONFIG = {
  slots: ["weapon", "head", "body", "legs"], // 대원당 4칸 (종류당 1개)
  invMax: 30,                                // 착용하지 않은 장비 최대
  upMax: 3,                                  // 강화 최대
  upPct: 15,                                 // 강화 1번마다 그 장비 스탯 +15% (반올림)
  sellPct: 20,                               // 판매가 = 기준 가격의 20% (버림)
  price: { common: 40, rare: 80, epic: 140, legend: 240 }, // 등급 기준 상점 가격
  actMul: { 2: 1.25, 3: 1.5, 4: 1.75, 5: 2.0 },      // 막 보정: 2막에서 얻은 공용 장비 스탯 ×1.25, 3막은 ×1.5, 4막은 ×1.75, 5막은 ×2 (반올림)
  // 일반 전투 드랍 (equipment-common.md "드랍"): 막별 공용 장비 획득 확률과 등급 비율(일반/희귀/에픽/레전더리 %). 없으면 마지막 막
  drop: { battle: { 1: 0.28, 2: 0.33, 3: 0.33, 4: 0.33, 5: 0.33 },
    grades: { 1: [60, 30, 9, 1], 2: [45, 35, 16, 4], 3: [30, 38, 25, 7], 4: [20, 38, 32, 10], 5: [10, 38, 39, 13] } },
  // 엘리트·보스 고유 장비 드랍 (equipment.md "드랍 설계"): 확률, 연속 미드랍마다 +miss, 드랍되면 그 몬스터의 고유 장비 중 등급 가중치로
  unique: { elite: { chance: 0.5, w: { rare: 2, epic: 1 } }, boss: { chance: 0.8, w: { epic: 2, legend: 1 } }, miss: 0.1 },
};
// 공용 장비 31 (구현 37번, content/equipment-common.md). 막과 상관없이 나온다. 1막 고유 15는 38번
const GAME_EQUIPMENT = {
  // 일반 (특수효과 없음)
  rustySword: { name: "녹슨 장검", slot: "weapon", grade: "common", stats: { atk: 2, hp: 10 }, desc: "녹이 날을 대신한다." },
  oakStaff: { name: "떡갈나무 지팡이", slot: "weapon", grade: "common", stats: { mag: 2, hp: 10 }, desc: "짚을 때마다 흙이 묻는다." },
  ironHelm: { name: "철 투구", slot: "head", grade: "common", stats: { def: 2, hp: 10 }, desc: "숨소리가 울린다." },
  clothHood: { name: "천 두건", slot: "head", grade: "common", stats: { mag: 2, def: 1 }, desc: "재가 스며 회색이 되었다." },
  quiltedArmor: { name: "누빈 갑옷", slot: "body", grade: "common", stats: { hp: 20, def: 1 }, desc: "솜이 화살을 붙잡는다." },
  leatherVest: { name: "가죽 조끼", slot: "body", grade: "common", stats: { hp: 15, atk: 1, def: 1 }, desc: "주인이 몇 번 바뀌었다." },
  leatherPants: { name: "가죽 바지", slot: "legs", grade: "common", stats: { hp: 20, atk: 1 }, desc: "무릎이 닳아 있다." },
  greaves: { name: "각반", slot: "legs", grade: "common", stats: { def: 2, hp: 10 }, desc: "정강이만은 지킨다." },
  // 희귀 (특수효과 1개)
  rustyDagger: { name: "녹슨 단검", slot: "weapon", grade: "rare", stats: { atk: 3, hp: 10 }, fx: { lightHand: { cost: 10, n: 3 } },
    fxText: [["가벼운 손", "비용이 10 이하인 공격 카드의 피해가 3 늘어난다"]], desc: "가벼워서 먼저 닿는다." },
  whetstone: { name: "숫돌", slot: "weapon", grade: "rare", stats: { atk: 3, def: 1 }, fx: { startRage: 1 },
    fxText: [["날 세우기", "전투를 시작할 때 1턴 동안 격앙 상태가 된다"]], desc: "갈 때마다 손이 뜨거워진다." },
  throwingKnives: { name: "투척 단도 묶음", slot: "weapon", grade: "rare", stats: { atk: 2, hp: 20 }, cards: [{ id: "gearKnife", n: 1 }], desc: "하나쯤 잃어도 모른다." },
  scorchedHood: { name: "그을린 두건", slot: "head", grade: "rare", stats: { def: 3, hp: 20 }, fx: { fireGuard: 0.5 },
    fxText: [["불길 막이", "화상과 중독으로 받는 피해가 절반이 된다"]], desc: "한 번 탔던 천은 다시 타지 않는다." },
  monkBeads: { name: "수도사의 염주", slot: "head", grade: "rare", stats: { mag: 3, hp: 10 }, fx: { prayer: { k: 0.3, max: 2 } },
    fxText: [["남은 기도", "턴이 끝날 때 손에 남은 이 대원의 카드 1장마다 방어력의 30%만큼 방어막을 얻는다 (최대 2장)"]], desc: "알이 하나 모자란다." },
  raggedCloak: { name: "누더기 망토", slot: "body", grade: "rare", stats: { hp: 40 }, fx: { lowGuard: { below: 0.5, dmgIn: -10 } },
    fxText: [["버티기", "체력이 50% 이하인 동안 받는 피해가 10% 줄어든다"]], desc: "기운 자리가 원래 천보다 많다." },
  chainShirt: { name: "사슬 셔츠", slot: "body", grade: "rare", stats: { def: 3, hp: 20 }, fx: { brokenRing: 1 },
    fxText: [["끊어진 고리", "적의 공격으로 방어막이 모두 깨지면 다음 턴에 카드를 1장 더 뽑는다"]], desc: "고리 하나가 끊어지면 다음 고리가 보인다." },
  pilgrimShoes: { name: "순례자의 신발", slot: "legs", grade: "rare", stats: { hp: 30, atk: 1 }, fx: { sureFoot: ["fracture", "exhaust"] },
    fxText: [["굳은 발", "골절과 탈진에 걸리지 않는다"]], desc: "밑창을 세 번 갈았다." },
  herbBelt: { name: "약초 허리띠", slot: "legs", grade: "rare", stats: { hp: 30, def: 1 }, fx: { herbIn: 20 },
    fxText: [["약초 냄새", "받는 회복이 20% 늘어난다"]], desc: "마른 잎이 바스러진다." },
  gamblerPants: { name: "도박꾼의 바지", slot: "legs", grade: "rare", stats: { hp: 30, mag: 1 }, fx: { emptyHand: { n: 1 } },
    fxText: [["빈손", "턴 시작에 카드를 뽑은 뒤 손패가 기본 장수(레벨 보너스 포함)보다 적으면 1장 더 뽑는다"]], desc: "주머니가 비면 손이 빨라진다." },
  // 에픽 (특수효과 1~2개)
  heavyBlade: { name: "무거운 대검", slot: "weapon", grade: "epic", stats: { atk: 7, hp: 10 }, fx: { crush: { cost: 30, n: 1 }, overkill: 0.5 },
    fxText: [["짓누름", "비용이 30 이상인 공격 카드로 맞힌 적에게 부패를 1턴 건다"], ["남은 힘", "적을 쓰러뜨리고 남은 피해의 절반을 그 뒤의 적에게 준다"]], desc: "들기만 해도 땅이 꺼진다." },
  witchStaff: { name: "마녀의 지팡이", slot: "weapon", grade: "epic", stats: { mag: 6, hp: 10 }, fx: { shatter: 1, fullHand: { at: 7, pct: 15 } },
    fxText: [["깨뜨림", "공격으로 적의 방어막을 모두 깨면 그 적에게 약화를 1턴 건다"], ["넘치는 손", "손패가 7장 이상이면 마법 피해가 15% 늘어난다"]], desc: "손잡이에 이빨 자국이 있다." },
  frostCrown: { name: "서리 맺힌 관", slot: "head", grade: "epic", stats: { mag: 5, def: 3 }, fx: { frostBloom: 1 },
    fxText: [["얼음 꽃", "빙결에 걸린 적을 공격하면 빙결을 1스택 더 건다"]], desc: "녹지 않는다. 따뜻하지도 않다." },
  rodHelm: { name: "피뢰침 투구", slot: "head", grade: "epic", stats: { def: 4, mag: 4 }, fx: { arc: 0.2 },
    fxText: [["전류", "감전된 적에게 준 피해의 20%를 옆의 적에게도 준다"]], desc: "비 오는 날은 쓰지 않는다." },
  thornArmor: { name: "가시 갑옷", slot: "body", grade: "epic", stats: { hp: 50, def: 3 }, fx: { thorns: { n: 1, perTurn: 1 } },
    fxText: [["독가시", "이 대원을 공격한 적을 중독시킨다 (한 턴에 1번)"]], desc: "입는 사람도 조심해야 한다." },
  martyrPlate: { name: "순교자의 흉갑", slot: "body", grade: "epic", stats: { hp: 60, def: 2 }, fx: { alone: 20 },
    fxText: [["고립", "혼자 살아남으면 받는 피해가 20% 줄고 주는 피해가 20% 늘어난다"]], desc: "혼자 남은 자를 위해 지었다." },
  knightGreaves: { name: "방랑기사의 각반", slot: "legs", grade: "epic", stats: { hp: 40, atk: 3 }, fx: { endure: { lost: 20, ap: 10 } },
    fxText: [["버틴 만큼", "적 턴에 체력을 20 이상 잃으면 다음 턴에 행동력을 10 더 받는다"]], desc: "주인 없는 문장이 새겨져 있다." },
  stokerBoots: { name: "화부의 장화", slot: "legs", grade: "epic", stats: { hp: 40, mag: 3 }, fx: { embers: 2 },
    fxText: [["불씨", "화상에 걸린 적이 쓰러지면 옆의 적에게 화상을 2턴 건다"]], desc: "밑창이 늘 따뜻하다." },
  // 레전더리 (특수효과 2개 + 3강 효과)
  dawnBlade: { name: "해 뜨기 전의 칼", slot: "weapon", grade: "legend", stats: { atk: 10, hp: 20 }, fx: { lateTurn: { from: 4, pct: 20 }, dawnFree: 1 }, up3: { lateTurn: { from: 3, pct: 20 } },
    fxText: [["끝까지", "전투 4턴째부터 주는 피해가 20% 늘어난다"], ["새벽", "전투 첫 턴에 처음 쓰는 공격 카드는 비용이 0이다"]], up3Text: "'끝까지'가 3턴째부터 발동한다", desc: "밤이 길수록 날이 선다." },
  stillScepter: { name: "정적의 홀", slot: "weapon", grade: "legend", stats: { mag: 10, def: 2 }, fx: { stillness: { per: 10, pct: 10, max: 40 }, emptyRoom: 10 }, up3: { stillness: { per: 10, pct: 10, max: 60 } },
    fxText: [["고요", "턴이 끝날 때 남은 행동력 10마다 다음 턴 첫 마법 공격의 피해가 10%씩 늘어난다 (최대 40%)"], ["빈 방", "적 전원을 노리는 마법 카드의 비용이 10 줄어든다"]], up3Text: "'고요'의 피해가 최대 60%까지 늘어난다", desc: "아무것도 하지 않은 시간이 쌓인다." },
  citadelHelm: { name: "성채의 투구", slot: "head", grade: "legend", stats: { def: 7, hp: 40 }, fx: { watchtower: 0.04, rampart: 1.0 }, up3: { watchtower: 0.06 },
    fxText: [["망루", "적 턴이 끝날 때 방어막이 남아 있으면 최대 체력의 4%를 회복한다"], ["성벽", "도발을 걸면 방어력만큼 방어막을 얻는다"]], up3Text: "'망루'의 회복량이 6%가 된다", desc: "성은 무너졌다. 망루는 남았다." },
  lifeTreeArmor: { name: "생명나무 갑옷", slot: "body", grade: "legend", stats: { hp: 90, def: 3 }, fx: { root: 20, sprout: { below: 0.3, n: 2, max: 1 } }, up3: { sprout: { below: 0.3, n: 2, max: 2 } },
    fxText: [["뿌리", "재생하는 동안 방어 카드로 얻는 방어막이 20% 늘어난다"], ["새싹", "턴이 시작될 때 체력이 30% 이하이면 재생을 2턴 얻는다 (전투마다 1번)"]], up3Text: "'새싹'이 전투마다 2번 발동한다", desc: "베어도 다시 돋는다." },
  oathBoots: { name: "맹세한 자의 장화", slot: "legs", grade: "legend", stats: { hp: 60, atk: 5 }, fx: { retort: 50, braced: -10 }, up3: { counterPlus: 1 },
    fxText: [["응수", "반격 피해가 50% 늘어난다"], ["버팀목", "반격하는 동안 받는 피해가 10% 줄어든다"]], up3Text: "이 대원이 거는 반격이 1턴 더 오래간다", desc: "물러서지 않겠다고 했다." },
};
// 무리 (드랍·상자·상점이 고르는 풀). 공용만 상자·상점·일반 전투에 나온다
const GEAR_GROUPS = { common: Object.keys(GAME_EQUIPMENT) };

// 1막 고유 장비 15 (구현 38번, content/equipment-act1.md). from = 떨어뜨리는 엘리트·보스. 가격은 장비마다
Object.assign(GAME_EQUIPMENT, {
  // 녹슨 수문장
  gateHelm: { name: "수문장의 녹슨 투구", slot: "head", grade: "rare", from: "gatekeeper", price: 80, stats: { def: 5, hp: 20 }, desc: "녹이 슬어도 막는다." },
  gateSpear: { name: "수문장의 장창", slot: "weapon", grade: "rare", from: "gatekeeper", price: 90, stats: { atk: 3, def: 2 }, fx: { spearCounter: 0.3 },
    fxText: [["창끝 반격", "방어막이 있을 때 공격받으면 상대에게 공격력의 30%만큼 피해를 준다"]], desc: "문을 넘는 자를 찔렀다." },
  gatePlate: { name: "무너진 문의 흉갑", slot: "body", grade: "epic", from: "gatekeeper", price: 170, stats: { hp: 50, def: 3 }, fx: { undying: 1.5, gateFront: 15 },
    fxText: [["불굴", "쓰러질 피해를 입어도 체력 1로 버티고 방어력의 150%만큼 방어막을 얻는다 (전투마다 1번)"], ["문지기", "1열에 서면 이 대원의 카드가 주는 방어막이 15% 늘어난다"]], desc: "문은 무너졌다. 문지기는 아니다." },
  // 목 없는 처형인
  execAxe: { name: "처형인의 도끼", slot: "weapon", grade: "epic", from: "executioner", price: 160, stats: { atk: 6, hp: 10 }, fx: { execute: { below: 0.3, pct: 30 }, killAp: { n: 10, perTurn: 2 } },
    fxText: [["처형자", "체력이 30% 이하인 적에게 주는 피해가 30% 늘어난다"], ["다음 목", "공격으로 적을 쓰러뜨리면 행동력을 10 얻는다 (한 턴에 2번까지)"]], desc: "목을 셀 때마다 무거워진다." },
  bloodHood: { name: "피 묻은 두건", slot: "head", grade: "rare", from: "executioner", price: 85, stats: { atk: 3, hp: 20 }, fx: { pullWeak: 1 },
    fxText: [["사슬 감기", "카드로 당긴 적에게 약화를 1턴 건다"]], desc: "피가 말라 굳었다." },
  // 뼈를 엮는 강령술사
  boneStaff: { name: "뼈 엮은 지팡이", slot: "weapon", grade: "epic", from: "necromancer", price: 150, stats: { mag: 7, hp: 20 }, fx: { drainLow: 0.15 },
    fxText: [["생명 흡수", "마법 피해로 깎은 체력의 15%만큼 체력 비율이 가장 낮은 아군을 회복한다"]], desc: "뼈와 뼈가 서로를 붙든다." },
  necroShroud: { name: "강령술사의 수의", slot: "body", grade: "rare", from: "necromancer", price: 85, stats: { hp: 30, mag: 2 }, fx: { deathHeal: 0.03 },
    fxText: [["망자의 몫", "적이 쓰러질 때마다 최대 체력의 3%를 회복한다"]], desc: "죽은 자의 몫을 챙긴다." },
  boneBoots: { name: "뼈 장화", slot: "legs", grade: "rare", from: "necromancer", price: 75, stats: { hp: 30, atk: 2 }, fx: { selfDraw: { n: 1, perTurn: 2 } },
    fxText: [["뼈를 깎는", "희생할 때마다 카드를 1장 뽑는다 (한 턴에 2번까지)"]], desc: "걸을 때마다 무언가 부러진다." },
  // 장송의 종
  ringerHood: { name: "종지기의 두건", slot: "head", grade: "epic", from: "funeralBell", price: 150, stats: { mag: 5, def: 2 }, fx: { echo: { n: 1, perTurn: 2 }, magGuard: -10 },
    fxText: [["여운", "마법 피해를 주면 대상에게 공명을 1스택 건다 (한 턴에 2번까지)"], ["종지기의 귀", "받는 마법 피해가 10% 줄어든다"]], desc: "종소리가 아직 귀에 남아 있다." },
  bellMace: { name: "종추 철퇴", slot: "weapon", grade: "legend", from: "funeralBell", price: 260, stats: { atk: 9, hp: 30 }, fx: { bellToll: { max: 3, pct: 100 }, bellReserve: { at: 40, n: 10 } }, up3: { bellToll: { max: 3, pct: 150 } },
    fxText: [["타종", "이 대원의 카드를 쓸 때마다 타종이 1 쌓인다. 3이 되면 다음 공격 카드의 피해가 2배가 되고 타종은 0으로 돌아간다"], ["멈추지 않는 종", "한 턴에 피해를 40 이상 주면 다음 턴에 행동력을 10 더 받는다"]],
    up3Text: "'타종'으로 강해진 공격의 피해가 2.5배가 된다", desc: "세 번 울리고, 네 번째에 깨뜨린다." },
  belfryMail: { name: "종탑의 사슬옷", slot: "body", grade: "epic", from: "funeralBell", price: 145, stats: { hp: 60, def: 3 }, fx: { aoeGuard: -25 },
    fxText: [["울림 막기", "전체 공격으로 받는 피해가 25% 줄어든다"]], desc: "울림이 사슬을 타고 흩어진다." },
  // 왕의 묘혈꾼
  diggerSpade: { name: "묘혈꾼의 삽", slot: "weapon", grade: "legend", from: "graveDigger", price: 250, stats: { atk: 9, hp: 30 }, fx: { digStun: 1, buriedAlive: 50 }, up3: { digStun: 2 },
    fxText: [["흙 파기", "전투를 시작할 때 맨 앞의 적을 1턴 동안 기절시킨다. 보스는 기절하는 대신 약화에 2턴 걸린다"], ["산 채로 묻기", "기절한 적에게 주는 피해가 50% 늘어난다"]], up3Text: "'흙 파기'가 앞의 적 2명을 노린다", desc: "구덩이는 아직 다 파이지 않았다." },
  muddyBoots: { name: "흙투성이 장화", slot: "legs", grade: "epic", from: "graveDigger", price: 150, stats: { hp: 50, atk: 3 }, fx: { rooted: 1, shakeOff: 1 },
    fxText: [["발 묶기", "적이 이 대원을 밀거나 당길 수 없다"], ["흙을 털고", "기절이나 묻힘에 걸리면 1턴 일찍 풀린다"]], desc: "발밑이 무덤이어도 서 있다." },
  // 재의 신부
  ashVeil: { name: "재의 면사포", slot: "head", grade: "legend", from: "ashBride", price: 270, stats: { mag: 6, def: 4 }, fx: { veilStart: { n: 1, max: 3 }, gearVow: 1, veilPower: { at: 3, pct: 15 } }, up3: { veilStart: { n: 1, max: 4 } },
    fxText: [["면사포", "전투를 시작할 때 면사포를 1스택 얻는다"], ["이 대원의 서약", "턴이 시작될 때 서약 하나가 정해진다. 지키면 면사포가 1 늘고, 어기면 1 줄어든다 (최대 3)"], ["맹세의 대가", "면사포가 3스택 이상이면 주는 피해가 15% 늘어난다"]],
    up3Text: "면사포를 4스택까지 쌓을 수 있다", desc: "맹세를 지키는 동안만 가려 준다." },
  weddingGown: { name: "빛바랜 혼례복", slot: "body", grade: "epic", from: "ashBride", price: 140, stats: { hp: 60, mag: 2 }, fx: { threeVows: 1, guestRegen: 2 },
    fxText: [["세 가지 맹세", "한 턴에 공격·방어·스킬 카드를 모두 쓰면 다음 턴에 카드를 1장 더 뽑는다"], ["하객의 축복", "전투를 시작할 때 재생을 2턴 얻는다"]], desc: "끝나지 않은 혼례의 옷." },
});
GEAR_GROUPS.act1 = Object.keys(GAME_EQUIPMENT).filter(function (k) { return GAME_EQUIPMENT[k].from; });
// 2막 고유 장비 (구현 57번, content/equipment-act2.md). 1막 기준의 ×1.25. 효과 규칙은 js/engine/gearfx2.js
Object.assign(GAME_EQUIPMENT, {
  // 망자 기사단장
  cmHelm: { name: "기사단장의 투구", slot: "head", grade: "rare", from: "deathCommander", price: 100, stats: { def: 4, hp: 20 }, fx: { duelGuard: 15 },
    fxText: [["결투의 예법", "결투나 도발에 걸린 적에게서 받는 피해가 15% 줄어든다"]], desc: "결투를 받아 준 적은 없다. 신청한 적은 많다." },
  bondShield: { name: "결속의 방패", slot: "weapon", grade: "epic", from: "deathCommander", price: 175, stats: { def: 6, hp: 30 }, fx: { allShield: 15, standTogether: { min: 3, k: 0.5 } },
    fxText: [["결속", "아군 전원을 지키는 방어 카드의 방어막이 15% 늘어난다"], ["함께 선다", "아군이 3명 이상 살아 있으면 턴마다 방어력의 50%만큼 방어막을 얻는다"]], desc: "기사들의 이름이 방패에 새겨져 있다." },
  // 망령 기병
  riderLance: { name: "기병의 창", slot: "weapon", grade: "epic", from: "wraithRider", price: 180, stats: { atk: 7, hp: 20 }, fx: { charge: 30, pierce: 0.2 },
    fxText: [["돌격", "자리를 옮긴 턴에는 다음 공격 카드의 피해가 30% 늘어난다 (한 턴에 1번)"], ["꿰뚫기", "한 명을 노리는 공격이 바로 뒤의 적에게도 20% 피해를 준다. 이미 관통이 있으면 그만큼 더해진다"]], desc: "달리는 동안만 무겁지 않다." },
  hoofBoots: { name: "말발굽 장화", slot: "legs", grade: "rare", from: "wraithRider", price: 95, stats: { hp: 40, atk: 2 }, fx: { hoof: { k: 0.6, perTurn: 2 } },
    fxText: [["발굽 소리", "자리를 옮길 때마다 방어력의 60%만큼 방어막을 얻는다 (한 턴에 2번까지)"]], desc: "발굽 소리가 먼저 도착한다." },
  // 납골당 대주교
  bishopStaff: { name: "대주교의 홀", slot: "weapon", grade: "epic", from: "archbishop", price: 175, stats: { mag: 7, hp: 20 }, fx: { anointHeal: { n: 1, perTurn: 2 }, onceCut: 10 },
    fxText: [["축성", "아군을 회복시키면 그 아군에게 성유를 1턴 건다 (한 턴에 2번까지)"], ["봉헌", "일회용 카드의 비용이 10 줄어든다"]], desc: "기름 냄새가 배어 있다." },
  sealedRobe: { name: "봉인된 제의", slot: "body", grade: "rare", from: "archbishop", price: 95, stats: { hp: 50, mag: 1 }, fx: { sealShield: { k: 0.8, perTurn: 2 } },
    fxText: [["봉인", "이 대원의 카드가 제외될 때마다 방어력의 80%만큼 방어막을 얻는다 (한 턴에 2번까지)"]], desc: "봉인을 뜯을 때마다 옷깃이 단단해진다." },
});
Object.assign(GAME_EQUIPMENT, {
  // 해와 달의 성상 (보스 키는 해의 성상)
  sunShard: { name: "해의 파편", slot: "weapon", grade: "epic", from: "sunStatue", price: 175, stats: { atk: 8, hp: 20 }, fx: { noonBurn: 1 },
    fxText: [["정오", "카드 한 장으로 적 둘 이상을 맞히면 맞은 적 모두에게 화상을 1턴 건다"]], desc: "깨진 돌에서 아직 빛이 샌다." },
  moonShard: { name: "달의 파편", slot: "head", grade: "epic", from: "sunStatue", price: 170, stats: { mag: 7, def: 3 }, fx: { waxing: { gap: 0.3, k: 0.8 } },
    fxText: [["차오름", "턴이 끝날 때 아군끼리 남은 체력이 30%p 넘게 벌어져 있으면, 가장 적게 남은 아군이 마력의 80%만큼 회복한다"]], desc: "기울면 채운다." },
  eclipsePlate: { name: "일식의 흉갑", slot: "body", grade: "legend", from: "sunStatue", price: 300, stats: { hp: 80, def: 6 }, fx: { twoFace: { def: 40, atk: 25 }, lastOne: { rage: 2, heal: 0.2 } }, up3: { twoFace: { def: 60, atk: 40 } },
    fxText: [["두 얼굴", "공격 카드를 쓰면 이번 턴 다음 방어 카드의 방어막이 40% 늘고, 방어 카드를 쓰면 이번 턴 다음 공격 카드의 피해가 25% 늘어난다"], ["남은 하나", "다른 아군이 쓰러지면 격앙을 2턴 얻고 최대 체력의 20%를 회복한다"]],
    up3Text: "'두 얼굴'의 방어막이 60%, 피해가 40% 늘어난다", desc: "해와 달이 한 몸에 겹친다." },
  // 이단 재판장
  judgeLedger: { name: "재판장의 장부", slot: "weapon", grade: "legend", from: "heresyJudge", price: 310, stats: { mag: 11, hp: 30 }, fx: { writ: "ledgerWrit", sentence: { per: 3, max: 30 } }, up3: { writ: "ledgerWrit2" },
    fxText: [["판결문", "턴마다 비용 0인 임시 카드 '판결문'을 받는다. 손패 1장을 제외하고 카드를 1장 뽑는 카드다"], ["형량", "이번 전투에서 제외된 아군 카드 1장마다 마법 피해가 3% 늘어난다 (최대 30%)"]],
    up3Text: "'판결문'으로 카드를 2장 뽑는다", desc: "이름은 지워지지 않는다. 넘겨질 뿐이다." },
  inqRobe: { name: "심문관의 법의", slot: "body", grade: "epic", from: "heresyJudge", price: 170, stats: { hp: 50, mag: 3 }, fx: { heretic: 20, sinWeight: { n: 1, perTurn: 1 } },
    fxText: [["이단 감별", "버프가 있는 적에게 주는 피해가 20% 늘어난다"], ["죄의 무게", "낙인이 찍힌 적을 공격하면 약화를 1턴 건다 (한 턴에 1번)"]], desc: "죄를 찾는 옷." },
  judgeHood: { name: "판관의 두건", slot: "head", grade: "epic", from: "heresyJudge", price: 165, stats: { mag: 6, def: 2 }, fx: { silence: 15, accuse: 1 },
    fxText: [["묵비권", "한 턴 동안 이 대원의 카드를 쓰지 않으면, 다음 턴에 처음 쓰는 이 대원의 카드 비용이 15 줄어든다"], ["고발", "턴마다 첫 공격으로 맞힌 적에게 낙인을 1턴 건다"]], desc: "말하지 않는 것도 증언이다." },
  // 성가대장
  batonGear: { name: "지휘봉", slot: "weapon", grade: "legend", from: "choirMaster", price: 300, stats: { mag: 11, atk: 3 }, fx: { tempo: { n: 10, perTurn: 1 }, movement: { need: 3, ap: 15 } }, up3: { tempo: { n: 10, perTurn: 2 } },
    fxText: [["템포", "자리를 옮기면 이번 턴에 다음으로 쓰는 이 대원의 카드 비용이 10 줄어든다 (한 턴에 1번)"], ["악장", "한 턴에 대원 3명이 저마다 카드를 쓰면 행동력을 15 얻는다"]],
    up3Text: "'템포'가 한 턴에 2번까지 발동한다", desc: "박자를 놓친 자는 없었다." },
  choirBoots: { name: "성가대의 장화", slot: "legs", grade: "epic", from: "choirMaster", price: 170, stats: { hp: 50, mag: 3 }, fx: { chorusDraw: { n: 1, perTurn: 1 }, backstage: 10 },
    fxText: [["합창", "아군 전원에게 쓰는 카드를 쓰면 카드를 1장 뽑는다 (한 턴에 1번)"], ["무대 뒤", "3열이나 4열에 서면 받는 피해가 10% 줄어든다"]], desc: "한목소리로 걷는다." },
  choirRobe: { name: "성가대의 제의", slot: "body", grade: "epic", from: "choirMaster", price: 175, stats: { hp: 60, def: 3 }, fx: { endSong: 1, harmony: 10 },
    fxText: [["끝난 노래", "원정대가 걸리는 망각이 1스택 줄어든다"], ["화음", "바로 앞뒤의 아군이 받는 마법 피해가 10% 줄어든다"]], desc: "노래는 끝났다. 잊지 않는다." },
});
GEAR_GROUPS.act2 = Object.keys(GAME_EQUIPMENT).filter(function (k) { return GAME_EQUIPMENT[k].from && GEAR_GROUPS.act1.indexOf(k) < 0; });
// 이벤트 장비 (구현 45번): 이벤트에서만 얻는다 (상자·상인·보상 풀에 없다)
Object.assign(GAME_EQUIPMENT, {
  surveyorTape: { name: "측량사의 쇠줄자", slot: "legs", grade: "epic", event: true, price: 140, stats: { hp: 40, atk: 3 }, fx: { scout: 40, pullPlus: 1 },
    fxText: [["눈금", "두 칸 앞 방이 보일 확률이 40%p 늘어난다"], ["줄 감기", "카드로 적을 당기면 1칸 더 끌어온다"]], desc: "마지막 장은 공짜였다. 손님이었으니까." },
  doorShield: { name: "문에 걸린 방패", slot: "body", grade: "rare", event: true, price: 70, stats: { hp: 30, def: 3 }, desc: "무덤지기가 문에 걸어 두었다. 주인은 돌아오지 않았다." },
});
