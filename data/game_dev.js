// 개발용 시험 전투 (개발자 메뉴에서만 연다). 진짜 적은 7번·18번에서 data에 들어온다.
const DEV_SETUPS = {
  small: {
    allies: [{ key: "a1", name: "가렌" }, { key: "a2", name: "리아" }],
    enemies: [{ key: "dummy", name: "허수아비", hp: 40 }, { key: "dummy", name: "허수아비", hp: 40 }, { key: "dummy", name: "짚단", hp: 30 }],
  },
  full: {
    allies: [{ key: "a1", name: "가렌" }, { key: "a2", name: "리아" }, { key: "a3", name: "토비" }, { key: "a4", name: "세라" }],
    enemies: [{ key: "dummy", name: "허수아비", hp: 40 }, { key: "dummy", name: "허수아비", hp: 40 }, { key: "dummy", name: "짚단", hp: 30 }, { key: "dummy", name: "짚단", hp: 30 }],
  },
};

// 대상 종류 시험용 카드 (개발자 메뉴 "대상 시험"에서만 덱에 들어간다)
const DEV_CARDS = {
  devStab: { name: "찌르기", type: "attack", cost: 10, target: "enemy1", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.5 }] },
  devSnipe: { name: "저격", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.2 }] },
  devFan: { name: "부채 투척", type: "attack", cost: 20, target: "enemyN", n: 2, fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 0.9 }] },
  devCleave: { name: "휩쓸기", type: "attack", cost: 20, target: "enemy12All", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 0.8 }] },
  devStorm: { name: "폭풍", type: "attack", cost: 30, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.8 }] },
  devBack: { name: "뒤치기", type: "attack", cost: 15, target: "enemyBack", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.2 }] },
  devRandom: { name: "난사", type: "attack", cost: 10, target: "enemyRandom", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.0 }] },
  devStance: { name: "자세 바꾸기", type: "attack", cost: 10, target: "byPos", byPos: { 1: "enemy1", 2: "enemy12", 3: "enemyAny", 4: "enemyAny" },
    fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.0 }] },
  devBrace: { name: "버티기", type: "defense", cost: 10, target: "self", fx: [{ op: "shield", stat: "def", k: 1.5 }] },
  devCover: { name: "엄호", type: "defense", cost: 10, target: "allyOther", fx: [{ op: "shield", stat: "def", k: 1.4 }] },
  devPair: { name: "둘을 지킨다", type: "defense", cost: 15, target: "allyN", n: 2, fx: [{ op: "shield", stat: "def", k: 1.0 }] },
  devRally: { name: "함께 막기", type: "defense", cost: 20, target: "allyAll", fx: [{ op: "shield", stat: "def", k: 0.6 }] },
};
Object.assign(GAME_CARDS, DEV_CARDS);
DEV_SETUPS.targets = {
  allies: [{ key: "a1", name: "가렌" }, { key: "a2", name: "리아" }, { key: "a3", name: "토비" }],
  enemies: DEV_SETUPS.full.enemies,
  deck: Object.keys(DEV_CARDS).map(function (id, i) { return { id: id, owner: ["a1", "a2", "a3"][i % 3] }; }),
};
