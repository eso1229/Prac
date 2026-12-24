// 행동력·뽑기 유물 4 (2026-12-24, content/relics.md): 정수를 많이 끼워 덱이 두꺼울수록 좋다
'use strict';
const { load, test, eq, ok } = require('../lib');

function setup(relics, deck, ess) {
  const ev = load();
  ev(`var K = ESSENCE_GROUPS.rare1, who = ['a', 'b', 'c', 'd'].map(function (k, j) { return { key: k, name: k, essences: K.slice(0, ${JSON.stringify(ess || [0, 0, 0, 0])}[j]).map(function (e) { return { key: e, lv: 0 }; }) }; });
      var D = []; for (var i = 0; i < ${deck || 0}; i++) D.push({ id: 'basicDefense', owner: 'a' });
      var st = Combat.begin({ seed: 3, relics: ${JSON.stringify(relics)}, allies: who, enemies: [{ key: 'cursedXbow', hp: 5000, atk: 0 }], deck: D }), A = st.allies;
      function play(owner) { var c = { uid: 'c' + Math.random(), id: 'basicDefense', owner: owner.uid }; st.hand.push(c); st.ap = 50; var h = st.hand.length; Combat.play(st, c.uid, [owner.uid]); return [st.ap, st.hand.length - h + 1]; }`);
  return ev;
}

test('2막부터 나온다: 1막 풀에는 없고, 2막에서는 같은 등급의 다른 유물보다 잘 뽑힌다', () => {
  const ev = load();
  ev('function draw(act) { var r = Rng.make(9), n = {}; for (var i = 0; i < 6000; i++) { var k = Relic.roll(r, [0, 50, 50, 0], [], act); n[k] = (n[k] || 0) + 1; } return n; } var N = ["looseLedger", "sharedCup", "boneNecklace", "endlessScroll"], n1 = draw(1), n2 = draw(2)');
  eq(ev('N.map(function (k) { return n1[k] || 0; })'), [0, 0, 0, 0]);
  ok(ev('N.every(function (k) { return n2[k] > 1.5 * n2[GAME_RELICS[k].grade === "rare" ? "bloodBowl" : "wallShard"]; })'));
});

test('실밥 터진 장부: 뽑을 더미 20장마다 1장 더 (최대 2장). 얇은 덱에서는 아무 일도 없다', () => {
  eq([19, 20, 39, 40, 80].map((n) => setup(['looseLedger'], n)('st.hand.length')), [5, 6, 6, 7, 7]);
  eq(setup([], 80)('st.hand.length'), 5);
});

test('돌려 마신 잔: 한 턴에 서로 다른 대원 3명이 카드를 쓰면 행동력 10 (한 턴에 1번)', () => {
  const ev = setup(['sharedCup']), c = ev('Combat.cost(st, { id: "basicDefense", owner: A[0].uid })');
  eq(ev('[A[0], A[0], A[1], A[2], A[3]].map(function (u) { return play(u)[0]; })'), [50 - c, 50 - c, 50 - c, 60 - c, 50 - c]);
  ev('Combat.endTurn(st)');
  eq(ev('[A[0], A[1], A[2]].map(function (u) { return play(u)[0]; })'), [50 - c, 50 - c, 60 - c], '다음 턴에는 다시');
});

test('뼈를 꿴 목걸이: 장착한 정수 8개마다 매 턴 행동력 5. 쓰러진 대원의 정수는 세지 않는다', () => {
  eq([[2, 2, 2, 1], [2, 2, 2, 2], [4, 4, 4, 3], [4, 4, 4, 4], [6, 6, 6, 6]].map((e) => setup(['boneNecklace'], 0, e)('st.ap') - setup([], 0, e)('st.ap')), [0, 5, 5, 10, 15]);
  eq(setup(['boneNecklace'], 0, [6, 6, 6, 6])('A[3].hp = 0; Relic.apTurn(st)'), 10);
});

test('끝이 없는 두루마리: 턴마다 네 번째 카드를 쓰면 2장 뽑는다', () => {
  const ev = setup(['endlessScroll'], 40);
  eq(ev('st.hand = []; [0, 1, 2, 3, 0].map(function (i) { return play(A[i])[1]; })'), [0, 0, 0, 2, 0]);
});
