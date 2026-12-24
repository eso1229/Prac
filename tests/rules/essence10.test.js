// 행동력·뽑기 정수 2종 (2026-12-24, content/essences-list-10.md): 그 대원이 정수를 많이 끼울수록 커진다
'use strict';
const { load, test, eq, ok } = require('../lib');

// a가 재는 정수 + 덤 n개를 낀다. 덤은 턴 행동력·손패를 바꾸지 않는 희귀 정수
function setup(key, extra, lv, relics) {
  const ev = load();
  ev(`GAME_ENEMIES.bag = { name: '자루', hp: 1000, acts: [{ id: 'idle', name: '가만히', w: 1, target: 'self', fx: [] }] };
      var L = ${JSON.stringify([].concat(key))}.map(function (k) { return { key: k, lv: ${lv || 0} }; }).concat(ESSENCE_GROUPS.rare1.slice(0, ${extra}).map(function (k) { return { key: k, lv: 0 }; }));
      var D = []; for (var i = 0; i < 40; i++) D.push({ id: 'basicDefense', owner: 'a' });
      var st = Combat.begin({ seed: 7, relics: ${JSON.stringify(relics || [])}, allies: [{ key: 'a', name: '갑', essences: L }, { key: 'b', name: '을' }], enemies: [{ key: 'bag' }, { key: 'bag' }], deck: D });
      var A = st.allies[0], B = st.allies[1], E = st.enemies, S0 = [st.ap, st.hand.length];
      function play(id, picks) { st.ap = 100; var c = { uid: 'c' + Math.random(), id: id, owner: A.uid }; st.hand.push(c); return Combat.play(st, c.uid, picks ? picks.map(function (u) { return u.uid; }) : undefined); }`);
  return ev;
}

test('마부와 이야기꾼: 공용 정수 풀에 있고, 카드 4장과 강화 3단계가 있다', () => {
  const ev = load();
  eq(ev('ESSENCE_GROUPS.flow.map(function (k) { var d = GAME_ESSENCES[k]; return [d.grade, ESSENCE_GROUPS.common.indexOf(k) >= 0, d.cards.reduce(function (n, c) { return n + (GAME_CARDS[c.id] ? c.n : 100); }, 0), ESSENCE_UP[k].length]; })'), [['rare', true, 4, 3], ['epic', true, 4, 3]]);
});

test('마부: 이 대원의 정수 3개마다 매 턴 행동력 5 (강화 ③이면 2개마다). 쓰러지면 없다', () => {
  eq([0, 1, 2, 4, 5].map((n) => setup('coachman', n)('S0[0]')), [40, 40, 45, 45, 50]);
  eq([0, 1, 3, 5].map((n) => setup('coachman', n, 3)('S0[0]')), [40, 45, 50, 55]);
  eq(setup('coachman', 5)('A.hp = 0; Trait.apPlus(st)'), 0);
});

test('이야기꾼: 이 대원의 정수 3개마다 매 턴 카드 1장 더 (강화 ③이면 2개마다)', () => {
  eq([0, 1, 2, 4, 5].map((n) => setup('storyteller', n)('S0[1]')), [5, 5, 6, 6, 7]);
  eq([1, 3, 5].map((n) => setup('storyteller', n, 3)('S0[1]')), [6, 7, 8]);
});

test('한 대원이 둘을 함께 끼우면 둘 다 받는다', () => {
  eq(setup(['coachman', 'storyteller'], 1)('S0'), [45, 6]);
});

test('마부 카드: 고삐 당기기 = 2장 뽑고 1장 버리기, 밤길 재촉 = 비축 15', () => {
  const ev = setup('coachman', 0);
  ev('st.hand = []; play("pullReins")');
  eq(ev('[st.hand.length, st.phase, st.pending.kind, st.pending.n]'), [2, 'choose', 'discard', 1]);
  ev('Piles.choose(st, [st.pending.options[0]])'); eq(ev('[st.hand.length, st.phase]'), [1, 'player']);
  ev('play("nightHaste")'); eq(ev('[st.ap, st.reserve]'), [90, 15]);
});

test('이야기꾼 카드: 이야기 잇기 3장, 혀끝의 칼은 먼저 쓴 카드마다 세진다, 숨죽인 청중 = 적 전원 약화와 1장', () => {
  const ev = setup('storyteller', 0);
  ev('play("sharpTongue", [E[0]])'); eq(ev('1000 - E[0].hp'), 22);
  ev('st.hand = []; play("nextTale")'); eq(ev('st.hand.length'), 3);
  ev('play("sharpTongue", [E[1]])'); eq(ev('1000 - E[1].hp'), 30, '먼저 쓴 카드 2장이면 +0.8');
  ev('st.hand = []; play("hushedCrowd")'); eq(ev('[E[0].status.weak, E[1].status.weak, st.hand.length]'), [1, 1, 1]);
});
