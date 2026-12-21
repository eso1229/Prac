// 새 전투 엔진 뼈대 (js/engine/) 테스트
'use strict';
const { load, test, eq, ok } = require('../lib');

const SAMPLE = `({ seed: 7,
  allies: [{ key: 'a', name: '갑' }, { key: 'b', name: '을', hp: 50, maxHp: 80 }],
  enemies: [{ key: 'skel', name: '해골', hp: 30, atk: 8 }],
  deck: [1,2,3,4,5,6,7].map(function (i) { return { id: 'strike', owner: i % 2 ? 'a' : 'b' }; }) })`;

test('난수: 같은 시드면 같은 수열', () => {
  const ev = load();
  eq(ev('(function(){ const r = Rng.make(42); return [Rng.next(r), Rng.next(r), Rng.int(r, 1, 6)]; })()'),
     ev('(function(){ const r = Rng.make(42); return [Rng.next(r), Rng.next(r), Rng.int(r, 1, 6)]; })()'));
});

test('난수: 상태를 저장했다 되살리면 이어서 같은 수가 나온다', () => {
  const ev = load();
  const r = ev(`(function(){ const r = Rng.make(5); Rng.next(r); Rng.next(r);
    const copy = JSON.parse(JSON.stringify(r)); return [Rng.next(r), Rng.next(copy)]; })()`);
  eq(r[0], r[1]);
});

test('난수: 섞기는 원소를 잃지 않는다', () => {
  const ev = load();
  eq(ev('Rng.shuffle(Rng.make(3), [1,2,3,4,5,6,7,8]).slice().sort()'), [1, 2, 3, 4, 5, 6, 7, 8]);
});

test('난수: 가중치 0인 값은 나오지 않는다', () => {
  const ev = load();
  eq(ev(`(function(){ const r = Rng.make(9); for (let i = 0; i < 200; i++) if (Rng.weighted(r, [['x', 1], ['y', 0]]) === 'y') return false; return true; })()`), true);
});

test('전투 상태: 유닛이 1번 칸부터 놓이고 기본 스탯을 받는다', () => {
  const ev = load();
  ev(`var st = BattleState.create(${SAMPLE})`);
  eq(ev('st.allies.map(function(u){ return [u.name, u.pos, u.hp, u.maxHp, u.atk]; })'), [['갑', 1, 100, 100, 10], ['을', 2, 50, 80, 10]]);
  eq(ev('st.enemies[0].atk'), 8);
  eq(ev('st.ap'), ev('GAME_RULES.apStart'));
});

test('전투 상태: 카드 소유자가 대원 uid로 연결된다', () => {
  const ev = load();
  ev(`var st = BattleState.create(${SAMPLE})`);
  eq(ev('st.deck[0].owner === st.allies[0].uid && st.deck[1].owner === st.allies[1].uid'), true);
});

test('뽑기: 덱이 비면 버림 더미를 섞고, 이벤트를 남긴다', () => {
  const ev = load();
  ev(`var st = BattleState.create(${SAMPLE}); BattleState.start(st); BattleState.draw(st, 5, true);
      st.discard = st.hand; st.hand = []; Events.take(st); BattleState.draw(st, 4)`);
  const types = ev('Events.take(st).map(function(e){ return e.type; })');
  eq(types, ['draw', 'draw', 'shuffle', 'draw', 'draw']);
  eq(ev('st.hand.length + st.deck.length + st.discard.length'), 7);
});

test('뽑기: 손패는 최대 장수를 넘지 않는다', () => {
  const ev = load();
  ev(`var st = BattleState.create({ seed: 1, allies: [{ key: 'a' }], deck: Array.from({ length: 15 }, function(){ return { id: 'x', owner: 'a' }; }) });
      BattleState.start(st); BattleState.draw(st, 15)`);
  eq(ev('st.hand.length'), ev('GAME_RULES.handMax'));
});

test('같은 시드의 전투는 같은 순서로 뽑는다', () => {
  const ev = load();
  const a = ev(`(function(){ const s = BattleState.create(${SAMPLE}); BattleState.start(s); BattleState.draw(s, 5); return s.hand.map(function(c){ return c.uid; }); })()`);
  const b = ev(`(function(){ const s = BattleState.create(${SAMPLE}); BattleState.start(s); BattleState.draw(s, 5); return s.hand.map(function(c){ return c.uid; }); })()`);
  eq(a, b);
});

test('저장 v2: 쓰고 읽으면 같은 내용', () => {
  const ev = load();
  eq(ev(`SaveData.read(SaveData.write({ act: 1, gold: 30, party: ['갑'] }))`), { act: 1, gold: 30, party: ['갑'] });
});

test('저장 v2: 옛 버전·깨진 글자는 읽지 않는다', () => {
  const ev = load();
  eq(ev(`SaveData.read(JSON.stringify({ v: 1, run: {} }))`), null);
  eq(ev(`SaveData.read('깨진 글자')`), null);
});
