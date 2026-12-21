// 효과 2 · 카드 더미 (구현 12번): 뽑기·버리기·찾기, 제외·일회용·임시·보존, 버림·뽑힘, 비축, 손패 최대 10
'use strict';
const { load, test, eq, ok } = require('../lib');

// 덱 = ids (마지막이 먼저 뽑힘이 아니라 섞이므로, 테스트에서 필요한 카드는 give로 손패에 넣는다)
function setup(deckIds) {
  const ev = load();
  ev(`var st = Combat.begin({ seed: 4, allies: [{ key: 'a', name: '갑' }, { key: 'b', name: '을' }],
        enemies: [{ key: 'x', name: '적1', hp: 80 }, { key: 'y', name: '적2', hp: 80 }],
        deck: ${JSON.stringify(deckIds || [])}.map(function (id) { return { id: id, owner: 'a' }; }) }); st.ap = 100;
      function give(id, extra) { var c = Object.assign({ uid: st.nextUid++, id: id, owner: st.allies[0].uid }, extra || {}); st.hand.push(c); return c; }
      function ids(list) { return list.map(function (c) { return c.id; }).sort(); }
      function E(i) { return st.enemies[i].uid; }`);
  return ev;
}
const many = n => Array(n).fill('basicAttack');

test('뽑기 N: 덱에서 손패로', () => {
  const ev = setup(many(10));
  eq(ev('st.hand.length'), 5);
  ok(ev(`Combat.play(st, give('devDraw').uid)`));
  eq(ev('st.hand.length'), 7);
  eq(ev('st.discard.map(function (c) { return c.id; })'), ['devDraw']);
});

test('손패는 최대 10장. 넘치는 카드는 뽑지 않는다', () => {
  const ev = setup(many(20));
  ev(`for (var i = 0; i < 4; i++) give('basicDefense'); Combat.play(st, give('devDraw').uid)`);
  eq(ev('st.hand.length'), 10, '9장에서 1장만');
  eq(ev('st.deck.length'), 14);
});

test('버리기 N: 고를 때까지 멈추고, 고르면 버림 더미로 간 뒤 남은 효과가 이어진다', () => {
  const ev = setup(many(10));
  ev(`var c = give('devSift'); Combat.play(st, c.uid)`);
  eq(ev('st.phase'), 'choose');
  eq(ev('st.pending.kind'), 'discard');
  eq(ev('Combat.play(st, st.hand[0].uid, E(0))'), false, '고르는 중에는 다른 카드를 못 쓴다');
  eq(ev('Piles.choose(st, [st.hand[0].uid, st.hand[1].uid])'), false, '1장만 골라야 한다');
  ok(ev('Piles.choose(st, [st.hand[0].uid])'));
  eq(ev('[st.phase, st.hand.length, st.discard.length]'), ['player', 6, 2], '5 + 2 - 1, 버림 = 고른 카드 + 쓴 카드');
});

test('무작위 버리기는 멈추지 않는다', () => {
  const ev = setup(many(10));
  ev(`Combat.play(st, give('devToss').uid, E(0))`);
  eq(ev('[st.phase, st.hand.length, st.discard.length]'), ['player', 4, 2]);
});

test('찾기: 조건에 맞는 카드를 골라 손패로, 덱을 섞는다. 없으면 아무 일도 없다', () => {
  const ev = setup(['basicDefense', 'basicDefense', 'basicDefense', 'basicDefense', 'basicDefense', 'basicAttack', 'devOnce', 'basicDefense']);
  ev(`st.discard = st.discard.concat(st.hand); st.hand = []; st.deck = st.deck.concat(st.discard); st.discard = []; Combat.play(st, give('devSeek').uid)`);
  eq(ev('st.pending.options.length'), 2, '공격 카드 2장만 후보');
  ok(ev(`Piles.choose(st, [st.pending.options[0]])`));
  eq(ev('st.hand.length'), 1);
  eq(ev('GAME_CARDS[st.hand[0].id].type'), 'attack');
  const ev2 = setup(many(6).map(() => 'basicDefense'));
  ev2(`Combat.play(st, give('devSeek').uid)`);
  eq(ev2('[st.phase, st.pending]'), ['player', null], '공격 카드가 없으면 그냥 끝');
});

test('일회용: 쓰면 제외 더미로 가고 덱·버림으로 돌아오지 않는다', () => {
  const ev = setup(many(10));
  ev(`Combat.play(st, give('devOnce').uid)`);
  eq(ev('ids(st.exile)'), ['devOnce']);
  eq(ev('st.discard.length'), 0);
});

test('임시 카드: 손패에 생기고, 쓰거나 턴이 끝나면 제외된다 (덱에 섞이지 않음)', () => {
  const ev = setup(many(10));
  ev(`Combat.play(st, give('devSpark').uid)`);
  eq(ev('st.hand.filter(function (c) { return c.temp; }).length'), 2);
  ev(`Combat.play(st, st.hand.find(function (c) { return c.temp; }).uid, E(0))`);
  eq(ev('ids(st.exile)'), ['devEmber']);
  ev('Combat.endTurn(st)');
  eq(ev('ids(st.exile)'), ['devEmber', 'devEmber']);
  eq(ev('st.deck.concat(st.discard, st.hand).some(function (c) { return c.temp; })'), false);
});

test('보존: 턴 끝에 손패에 남고, 다음 턴 5장을 채울 때 함께 센다', () => {
  const ev = setup(many(12));
  ev(`var h = give('devHold'); Combat.endTurn(st)`);
  eq(ev('st.hand.some(function (c) { return c.uid === h.uid; })'), true);
  eq(ev('st.hand.length'), 5);
});

test('손패 보존 효과는 이번 턴에만 남긴다', () => {
  const ev = setup(many(20));
  ev(`GAME_CARDS.tRetain = { name: '붙잡기', type: 'skill', cost: 0, target: 'none', fx: [{ op: 'retainHand' }] }; Combat.play(st, give('tRetain').uid); var kept = st.hand.map(function (c) { return c.uid; }); Combat.endTurn(st)`);
  eq(ev('kept.every(function (id) { return st.hand.some(function (c) { return c.uid === id; }); })'), true);
  ev('Combat.endTurn(st)');
  eq(ev('kept.some(function (id) { return st.hand.some(function (c) { return c.uid === id; }); })'), false, '다음 턴 끝에는 버려진다');
});

test('뽑힘: 카드 효과로 뽑혔을 때만 발동 (턴 시작 손패 채우기는 아님)', () => {
  const ev = setup(['devOil', 'devOil', 'devOil', 'devOil', 'devOil', 'devOil', 'devOil']);
  eq(ev('st.ap'), 100);
  ev('st.ap = 50; Combat.play(st, give("devDraw").uid)');
  eq(ev('st.ap'), 60, '50 - 10(숨 고르기) + 10 + 10');
  ev('Combat.endTurn(st)');
  eq(ev(`Events.take(st).filter(function (e) { return e.type === 'trigger'; }).length`), 2, '턴 시작에 뽑은 기름 붓기는 발동하지 않는다');
});

test('버림: 카드 효과로 버려질 때만 발동 (턴 끝에 버릴 때는 아님)', () => {
  const ev = setup(many(10));
  ev(`st.hand = []; var j = give('devJunk'); Combat.play(st, give('devSift').uid)`);
  ev(`Piles.choose(st, [j.uid])`);
  eq(ev('st.hand.length'), 3, '고철 1 + 골라내기 뽑기 2 - 고철 버림 + 버림: 뽑기 1');
  ev(`var j2 = give('devJunk'); var before = st.deck.length; Combat.endTurn(st)`);
  eq(ev(`Events.take(st).filter(function (e) { return e.type === 'trigger'; }).length`), 1, '턴 끝 버림은 발동 안 함 (앞의 1번만)');
});

test('비축 N: 다음 아군 턴 시작에 행동력 +N (최대 100)', () => {
  const ev = setup(many(10));
  ev(`st.ap = 30; Combat.play(st, give('devReserve').uid)`);
  eq(ev('[st.ap, st.reserve]'), [20, 20]);
  ev('Combat.endTurn(st)');
  eq(ev('[st.ap, st.reserve]'), [80, 0], '20 + 40 + 20');
});

test('쓰러진 대원의 카드는 일회용·임시도 함께 제외 더미로', () => {
  const ev = setup(many(10));
  ev(`give('devEmber', { temp: true }); Combat.damage(st, null, st.allies[0], 999, 'phys')`);
  eq(ev('st.hand.length'), 0);
});
