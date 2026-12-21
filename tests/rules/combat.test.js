// 새 엔진 전투 규칙: 스탯·행동력·기본 카드·턴 (구현 4번)
'use strict';
const { load, test, eq, ok } = require('../lib');

const SETUP = `{ seed: 11, allies: [{ key: 'a', name: '갑' }, { key: 'b', name: '을' }],
  enemies: [{ key: 'x', name: '허수아비', hp: 60, atk: 5 }, { key: 'y', name: '허수아비2', hp: 60 }, { key: 'z', name: '뒤', hp: 60 }] }`;
function begin() { const ev = load(); ev(`var st = Combat.begin(${SETUP})`); return ev; }
const firstOf = id => `st.hand.find(function(c){ return c.id === '${id}'; })`;

test('기본 덱: 대원마다 공격 4장·방어 4장', () => {
  const ev = begin();
  eq(ev('st.deck.length + st.hand.length'), 16);
  eq(ev(`st.deck.concat(st.hand).filter(function(c){ return c.id === 'basicAttack'; }).length`), 8);
});

test('기본 덱: 정수 1개당 공격·방어가 2장씩 빠진다 (2개면 0장)', () => {
  const ev = load();
  eq(ev(`Combat.buildDeck([{ key: 'a', essences: ['e1'] }]).length`), 4);
  eq(ev(`Combat.buildDeck([{ key: 'a', essences: ['e1', 'e2'] }]).length`), 0);
});

test('대원 기본 스탯: HP 100, ATK·DEF·MAG 10', () => {
  const ev = begin();
  eq(ev('[st.allies[0].maxHp, st.allies[0].atk, st.allies[0].def, st.allies[0].mag]'), [100, 10, 10, 10]);
});

test('첫 턴: 행동력 40, 손패 5장', () => {
  const ev = begin();
  eq(ev('st.ap'), 40);
  eq(ev('st.hand.length'), 5);
  eq(ev('st.turn'), 1);
});

test('행동력은 이월되고 최대 100을 넘지 않는다', () => {
  const ev = begin();
  ev('Combat.endTurn(st); Combat.endTurn(st)');
  eq(ev('st.ap'), 100, '40 + 40 + 40 → 100에서 멈춤');
  ev(`Combat.play(st, ${firstOf('basicDefense')}.uid, st.allies[0].uid) || Combat.play(st, ${firstOf('basicAttack')}.uid, st.enemies[0].uid)`);
  eq(ev('st.ap'), 90);
  ev('Combat.endTurn(st)');
  eq(ev('st.ap'), 100);
});

test('기본 공격: 비용 10, 물리 피해 ATK×1.0 = 10, 적 1·2열만', () => {
  const ev = load();
  ev(`var st = Combat.begin(${SETUP}); st.hand.push({ uid: 999, id: 'basicAttack', owner: st.allies[0].uid })`);
  const c = 'Combat.card(st, 999)';
  eq(ev(`Combat.targets(st, ${c}).length`), 2, '3번 칸 적은 못 고른다');
  ok(!ev(`Combat.play(st, 999, st.enemies[2].uid)`), '3번 칸 적에게는 못 쓴다');
  ok(ev(`Combat.play(st, 999, st.enemies[0].uid)`));
  eq(ev('st.enemies[0].hp'), 50);
  eq(ev('st.ap'), 30);
  ok(ev('st.discard.some(function(c){ return c.uid === 999; })'), '쓴 카드는 버림 더미로');
});

test('기본 방어: 방어막 DEF×1.0 = 10, 아군 아무나, 아군 턴 시작에 사라진다', () => {
  const ev = load();
  ev(`var st = Combat.begin(${SETUP}); st.hand.push({ uid: 998, id: 'basicDefense', owner: st.allies[0].uid })`);
  eq(ev('Combat.targets(st, Combat.card(st, 998)).length'), 2);
  ok(ev('Combat.play(st, 998, st.allies[1].uid)'));
  eq(ev('st.allies[1].shield'), 10);
  ev('Combat.endTurn(st)');
  eq(ev('st.allies[1].shield'), 0);
});

test('방어막이 피해를 먼저 막는다', () => {
  const ev = begin();
  ev(`st.enemies[0].shield = 4; Combat.damage(st, null, st.enemies[0], 10, 'phys')`);
  eq(ev('[st.enemies[0].shield, st.enemies[0].hp]'), [0, 54]);
});

test('행동력이 모자라면 못 쓰고 이유를 알려 준다', () => {
  const ev = begin();
  ev('st.ap = 5');
  eq(ev(`Combat.cannotPlay(st, st.hand[0])`), '행동력 5 부족');
  ok(!ev('Combat.play(st, st.hand[0].uid, st.enemies[0].uid)'));
});

test('턴 끝: 손패는 모두 버림 더미로, 새 턴에 5장', () => {
  const ev = begin();
  ev('Combat.endTurn(st)');
  eq(ev('st.hand.length'), 5);
  eq(ev('st.discard.length'), 5);
  eq(ev('st.turn'), 2);
});

test('적이 모두 쓰러지면 승리, 더 이상 카드를 못 쓴다', () => {
  const ev = begin();
  ev(`st.enemies.forEach(function(u){ u.hp = 1; }); st.hand.push({ uid: 997, id: 'basicAttack', owner: st.allies[0].uid });
      st.enemies[1].hp = 0; st.enemies[2].hp = 0; Combat.play(st, 997, st.enemies[0].uid)`);
  eq(ev('st.over'), 'win');
  ok(ev(`Events.take(st).some(function(e){ return e.type === 'battle_end' && e.result === 'win'; })`));
  ok(ev('Combat.cannotPlay(st, st.hand[0]) !== null'));
});
