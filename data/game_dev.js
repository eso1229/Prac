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
