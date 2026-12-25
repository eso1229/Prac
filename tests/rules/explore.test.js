// 탐색: 어둠 속 지도 (2026-12-23) → 지도 조각 → 보스방 → 다음 막 (content/rooms.md)
'use strict';
const { load, test, eq, ok } = require('../lib');

function newRun(seed) {
  const ev = load();
  ev(`Run.create(${seed || 7});
      function finish(id) { Run.enter(id); Run.resolve(); }`); // 방에 들어갔다 끝낸 것으로 (전투는 생략)
  return ev;
}

test('지도: 방 25개가 모두 이어지고, 입구는 아래·보스방은 위·조각 방 4개. 조각을 모두 모아 보스방까지 가장 짧아도 14~16걸음', () => {
  const ev = newRun();
  ok(ev(`var okk = true, L = []; for (var s = 1; s <= 80; s++) { Run.create(s); Run.explore(); var C = run.map.cells, b = C.filter(function (c) { return c.goal === 'boss'; }), p = C.filter(function (c) { return c.goal === 'piece'; });
    L.push(Run.tourFrom(run.map.at)); if (C.length !== MAP_GRID.cols * MAP_GRID.rows - MAP_GRID.holes || !Run.mapWhole(C) || b.length !== 1 || b[0].y !== 0 || p.length !== 4 || C[0].y !== MAP_GRID.rows - 1) okk = false; } okk`));
  ok(ev('L.every(function (n) { return n >= MAP_GRID.walk[0] && n <= MAP_GRID.walk[1]; })'), ev('JSON.stringify(L)'));
  eq(ev('Run.create(9); Run.explore(); var a = JSON.stringify(run.map); Run.create(9); Run.explore(); JSON.stringify(run.map) === a'), true, '같은 시드면 같은 지도');
});

test('막의 첫 방은 전투만. 그 뒤 처음 보이는 방은 6종 42:8:10:12:18:10, 마지막 조각만 남으면 야영지·상인 2배', () => {
  const ev = newRun();
  ok(ev(`run.rooms.length === 0 && Run.explore().every(function (id) { return Run.node(id).type === 'battle'; }) && run.map.cells.filter(function (c) { return c.known; }).length === run.rooms.length + 1`));
  const roll = `var c = {}, n = 6000; for (var i = 0; i < n; i++) { var k = Run.rollType(); c[k] = (c[k] || 0) + 1 / n; }`;
  ev('run.done = 1; run.combos = { act: 1, last: null, seen: [], n: 3 }; ' + roll);
  ['battle', 'elite', 'event', 'rest', 'treasure', 'shop'].forEach((k, i) => ok(Math.abs(ev('c.' + k) - [42, 8, 10, 12, 18, 10][i] / 100) < 0.025, k + ' ' + ev('c.' + k)));
  ev('run.pieces = 3; ' + roll);
  ok(Math.abs(ev('c.rest') - 24 / 122) < 0.025 && Math.abs(ev('c.shop') - 20 / 122) < 0.025, '24/122, 20/122');
});

test('바로 옆 방은 늘 보이고, 두 칸 앞은 확률로 보인다 (길잡이 등으로 오른다). 보스방은 조각을 다 모아야 갈 수 있다', () => {
  const ev = newRun();
  ev(`function seen() { var n = 0, all = 0; for (var s = 1; s <= 150; s++) { Run.create(s); if (window_scout) RunEvent.setFlag('scout', window_scout); Run.explore(); run.done = 1; Run.enter(run.rooms[0].id); Run.resolve(); Run.explore();
      if (!run.rooms.every(function (c) { return c.known; })) return -1; Run.mapNear(2).forEach(function (c) { if (run.rooms.indexOf(c) < 0 && !c.done && c.goal !== 'boss') { all++; if (c.known) n++; } }); } return n / all; } var window_scout = 0`);
  ok(Math.abs(ev('seen()') - ev('MAP_GRID.sight')) < 0.06, '기본 ' + ev('seen()'));
  ok(Math.abs(ev('window_scout = 40; seen()') - ev('MAP_GRID.sight + 0.4')) < 0.06, '+40%p');
  ev('Run.create(3); Run.nearBoss(); run.pieces = 3; run.rooms = []');
  ok(ev('Run.explore().every(function (id) { return Run.node(id).type !== "boss"; })'), '조각이 모자라면 못 간다');
});

test('방을 끝내면 그 자리에 서고 이어진 방이 열린다. 되돌아가면 지나는 방마다 식량 1을 더 먹는다', () => {
  const ev = newRun();
  ev('Run.explore(); var x = run.rooms[0], y = run.rooms[1]; Run.enter(x.id)');
  eq(ev('[run.rooms.length, Run.reachable().length, Run.explore().length]'), [0, 0, 0]);
  ev('x.terrain = []; Run.resolve(); Run.explore()');
  eq(ev('[run.pieces, run.done, run.inNode, run.map.at === x.id, x.done, run.rooms.indexOf(y) >= 0, run.rooms.indexOf(x)]'), [0, 1, null, true, true, true, -1]);
  eq(ev('[Run.backSteps(y), Run.walkFood(y), Run.walk(y.id).ate, run.map.at === run.map.cells[0].id, run.inNode]'), [1, 3, 1, true, null], '입구를 지나 옆 방으로');
});

test('[멀리 살펴보기]: 식량 3으로 세 걸음 안의 방이 모두 보인다. 첫 방 앞·식량이 모자라면 못 한다', () => {
  const ev = newRun();
  eq(ev('Run.explore(); [Run.lookWhy(), Run.lookFar()]'), ['none', false]);
  ev('Run.enter(run.rooms[0].id); Run.resolve(); Run.explore(); run.food = 2');
  eq(ev('[Run.lookWhy(), Run.lookFar()]'), ['food', false]);
  ev('run.food = 10');
  ok(ev('Run.lookFar() && run.food === 7'));
  ok(ev('var d = Run.mapDist(run.map.cells, run.map.at); run.map.cells.every(function (c) { return c.goal === "boss" || c.known || d[c.id] > MAP_GRID.lookDist; })'));
  eq(ev('Run.lookWhy()'), 'none');
});

test('지도 조각을 다 모으고 보스방에 닿으면 들어갈 수 있다. 보스를 이기면 2막 조각 0·새 지도 (열쇠는 남는다), 마지막 막 보스는 원정 완료', () => {
  const ev = newRun();
  ev('run.done = 5; run.keys = 2; Run.nearBoss()');
  const id = ev('Run.explore()[0]');
  eq(ev(`Run.node('${id}').type`), 'boss');
  ev(`finish('${id}')`);
  eq(ev('[run.act, run.pieces, run.keys, run.done, run.over, run.map]'), [2, 0, 2, 0, null, null]);
  ok(ev(`Run.explore().every(function (id) { return Run.node(id).type === 'battle'; })`), '2막 첫 방은 전투');
  ev('Run.nearBoss(); finish(Run.explore()[0])');
  eq(ev('[run.act, run.over]'), [3, null]);
  ev('Run.nearBoss(); finish(Run.explore()[0])');
  eq(ev('[run.act, run.over]'), [4, null]);
  ev('Run.nearBoss(); finish(Run.explore()[0])');
  eq(ev('[run.act, run.over]'), [5, null]);
  ev('Run.nearBoss(); finish(Run.explore()[0])');
  eq(ev('run.over'), 'clear');
});

test('지도 조각 2개부터 깊은 곳 (엘리트 강화·3마리 확률)', () => {
  const ev = newRun();
  eq(ev('run.pieces = 1; Run.deep()'), false);
  eq(ev('run.pieces = 2; Run.deep()'), true);
});

test('저장: 지도·지도 조각·막이 저장되고, 이어하면 갈 수 있는 방을 다시 찾는다', () => {
  const ev = newRun();
  ev('Run.explore(); run.pieces = 3; var ids = Run.reachable(); var t = Run.write(); Run.create(1); Run.read(t)');
  eq(ev('[run.pieces, JSON.stringify(Run.reachable()) === JSON.stringify(ids), !!Run.node(ids[0])]'), [3, true, true]);
  ok(ev('run.rooms.every(function (r) { return run.map.cells.indexOf(r) >= 0; })'), '지도와 같은 방을 가리킨다');
  ev('Run.enter(ids[0]); t = Run.write(); Run.create(1); Run.read(t)');
  eq(ev('[run.inNode === ids[0], !!Run.node(ids[0])]'), [true, true], '들어간 방도 다시 찾는다 (이어하기 전투)');
});

test('저장 v2(갈래 지도)를 읽으면 그 막에서 지도 조각 0으로 이어진다 (파티·골드·보스는 그대로)', () => {
  const ev = newRun();
  ev(`var old = { v: 2, run: { seed: 1, rng: run.rng, party: run.party, gold: 90, food: 7, wins: 3, inNode: null, pendingReward: null, over: null,
        current: 'a2f1n0', visited: ['a1boss', 'a2f1n0'], map: { acts: [{ boss: { key: 'graveDigger' } }, { boss: { key: 'tempBoss' } }] } } };
      var okk = Run.read(JSON.stringify(old))`);
  eq(ev('[okk, run.act, run.pieces, run.gold, run.food, run.bosses[0], run.rooms.length, run.map === undefined]'), [true, 2, 0, 90, 7, 'graveDigger', 0, true]);
  ok(ev('Run.explore().length >= 2'));
  ev(`old.run.current = 'a1boss'; Run.read(JSON.stringify(old))`);
  eq(ev('run.act'), 2, '1막 보스를 막 이겼으면 2막');
});

test('저장 v3(탐색도)를 읽으면 지나온 만큼 지도 조각으로 바뀐다', () => {
  const ev = newRun();
  ev(`var o = JSON.parse(Run.write()); o.v = 3; o.run.progress = 130; delete o.run.pieces; delete o.run.keys; var okk = Run.read(JSON.stringify(o))`);
  eq(ev('[okk, run.pieces, run.keys, run.progress === undefined]'), [true, 2, 0, true]);
  eq(ev('Run.explore(); run.map.cells.filter(function (c) { return c.goal === "piece"; }).length'), 2, '남은 조각만큼 지도에 놓인다');
  ev('o.run.progress = 999; Run.read(JSON.stringify(o))'); eq(ev('run.pieces'), 4);
});
