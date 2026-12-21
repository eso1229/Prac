// 대상 고르기 (구현 6번): 대상 종류, 도발, 여러 명 고르기, 칸에 따라, 미리보기
'use strict';
const { load, test, eq, ok } = require('../lib');

const SETUP = `{ seed: 7, allies: [{ key: 'a', name: '갑' }, { key: 'b', name: '을' }, { key: 'c', name: '병' }],
  enemies: [{ key: 'w', name: '적1', hp: 60 }, { key: 'x', name: '적2', hp: 60 }, { key: 'y', name: '적3', hp: 60 }, { key: 'z', name: '적4', hp: 8 }], deck: [] }`;
// 손패에 시험 카드를 직접 넣는다. who = 소유 대원 번호(0부터)
function setup() {
  const ev = load();
  ev(`var st = Combat.begin(${SETUP}); st.ap = 100;
      function give(id, who) { var c = { uid: st.nextUid++, id: id, owner: st.allies[who || 0].uid }; st.hand.push(c); return c; }
      function E(i) { return st.enemies[i].uid; } function A(i) { return st.allies[i].uid; }
      function hp() { return st.enemies.map(function (u) { return u.hp; }); }`);
  return ev;
}

test('enemy1: 고르지 않고 맨 앞 적을 맞힌다', () => {
  const ev = setup();
  ev(`var c = give('devStab')`);
  eq(ev('Combat.needsTarget(st, c)'), false);
  ok(ev('Combat.play(st, c.uid)'));
  eq(ev('hp()'), [45, 60, 60, 8]);
});

test('enemyAny: 모든 칸에서 고를 수 있고, 후보 밖은 거절한다', () => {
  const ev = setup();
  ev(`var c = give('devSnipe')`);
  eq(ev('Combat.targets(st, c).length'), 4);
  eq(ev('Combat.play(st, c.uid, A(0))'), false, '아군은 대상이 아니다');
  ok(ev('Combat.play(st, c.uid, E(2))'));
  eq(ev('hp()'), [60, 60, 48, 8]);
});

test('enemy12: 1·2열만 후보', () => {
  const ev = setup();
  ev(`var c = give('basicAttack')`);
  eq(ev('Combat.targets(st, c)'), ev('[E(0), E(1)]'));
});

test('enemyN: 서로 다른 적 2명을 골라야 쓴다', () => {
  const ev = setup();
  ev(`var c = give('devFan')`);
  eq(ev('Combat.pickCount(st, c)'), 2);
  eq(ev('Combat.play(st, c.uid, [E(0)])'), false, '1명만 고르면 못 쓴다');
  eq(ev('Combat.play(st, c.uid, [E(0), E(0)])'), false, '같은 적 두 번은 안 된다');
  ok(ev('Combat.play(st, c.uid, [E(0), E(3)])'));
  eq(ev('hp()'), [51, 60, 60, 0]);
});

test('enemyN: 적이 모자라면 있는 만큼만 고른다', () => {
  const ev = setup();
  ev(`st.enemies.forEach(function (u, i) { if (i) u.hp = 0; }); var c = give('devFan')`);
  eq(ev('Combat.pickCount(st, c)'), 1);
  ok(ev('Combat.play(st, c.uid, [E(0)])'));
});

test('enemy12All·enemyAll·enemyBack: 정해진 대상을 모두 맞힌다', () => {
  const ev = setup();
  ok(ev(`Combat.play(st, give('devCleave').uid)`));
  eq(ev('hp()'), [52, 52, 60, 8]);
  ok(ev(`Combat.play(st, give('devBack').uid)`));
  eq(ev('hp()'), [52, 52, 60, 0], '맨 뒤 적');
  ok(ev(`Combat.play(st, give('devStorm').uid)`));
  eq(ev('hp()'), [44, 44, 52, 0], '쓰러진 적은 빼고 전원');
});

test('enemyRandom: 살아 있는 적 1명을 맞힌다', () => {
  const ev = setup();
  ok(ev(`Combat.play(st, give('devRandom').uid)`));
  eq(ev('hp().filter(function (h, i) { return h !== [60, 60, 60, 8][i]; }).length'), 1);
});

test('도발: 고르는 범위에 도발한 적이 있으면 그 적만 고를 수 있다', () => {
  const ev = setup();
  ev(`st.enemies[2].status.taunt = 1; var c = give('devSnipe'), d = give('basicAttack')`);
  eq(ev('Combat.targets(st, c)'), ev('[E(2)]'));
  eq(ev('Combat.targets(st, d)'), ev('[E(0), E(1)]'), '1·2열 공격은 3열 도발에 끌리지 않는다');
});

test('칸에 따라(byPos): 쓰는 대원의 칸으로 대상 종류가 바뀐다', () => {
  const ev = setup();
  ev(`var c1 = give('devStance', 0), c3 = give('devStance', 2)`);
  eq(ev('Combat.needsTarget(st, c1)'), false, '1칸: 맨 앞 적');
  eq(ev('Combat.targets(st, c3).length'), 4, '3칸: 모든 칸에서 고름');
});

test('self·allyOther·allyN·allyAll: 아군 대상', () => {
  const ev = setup();
  ok(ev(`Combat.play(st, give('devBrace', 1).uid)`));
  eq(ev('st.allies[1].shield'), 15);
  ev(`var c = give('devCover', 0)`);
  eq(ev('Combat.targets(st, c)'), ev('[A(1), A(2)]'), '자신은 뺀다');
  ok(ev(`Combat.play(st, give('devPair').uid, [A(0), A(2)])`));
  ok(ev(`Combat.play(st, give('devRally').uid)`));
  eq(ev('st.allies.map(function (u) { return u.shield; })'), [16, 21, 16]);
});

test('미리보기: 원래 상태를 바꾸지 않고 잃는 체력·막힘·쓰러짐을 알려 준다', () => {
  const ev = setup();
  ev(`st.enemies[0].shield = 5; var before = JSON.stringify(st); var c = give('devCleave'); before = JSON.stringify(st)`);
  const p = ev('Combat.preview(st, c.uid)');
  eq(ev('JSON.stringify(st) === before'), true);
  eq([p[ev('E(0)')].hp, p[ev('E(0)')].blocked], [3, 5]);
  eq(p[ev('E(1)')].hp, 8);
  ev(`var s = give('devSnipe')`);
  eq(ev('Combat.preview(st, s.uid, [E(3)])[E(3)].lethal'), true);
  ev(`var g = give('devRally')`);
  eq(ev('Combat.preview(st, g.uid)[A(0)].shield'), 6);
});
