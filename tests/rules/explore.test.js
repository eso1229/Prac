// 탐색 (구현 28번): [탐색] → 후보 방 2~4개·방마다 판정 → 탐색도 → 보스방 → 다음 막 (content/rooms.md)
'use strict';
const { load, test, eq, ok } = require('../lib');

function newRun(seed) {
  const ev = load();
  ev(`Run.create(${seed || 7});
      function finish(id) { Run.enter(id); Run.resolve(); }`); // 방에 들어갔다 끝낸 것으로 (전투는 생략)
  return ev;
}

test('[탐색]: 후보 방 2개 35% / 3개 45% / 4개 20%, 다시 눌러도 같은 후보, 방마다 60%로 종류가 보인다', () => {
  const ev = newRun();
  const r = ev(`var c = { 2: 0, 3: 0, 4: 0 }, known = 0, all = 0, N = 3000;
    for (var i = 0; i < N; i++) { run.rooms = []; var ids = Run.explore(); c[ids.length]++;
      run.rooms.forEach(function (x) { all++; if (x.known) known++; }); }
    [c[2] / N, c[3] / N, c[4] / N, known / all]`);
  ok(Math.abs(r[0] - 0.35) < 0.03 && Math.abs(r[1] - 0.45) < 0.03 && Math.abs(r[2] - 0.2) < 0.03, JSON.stringify(r));
  ok(Math.abs(r[3] - 0.6) < 0.03, '종류가 보이는 비율 ' + r[3]);
  eq(ev('var a = Run.explore(); JSON.stringify(Run.explore()) === JSON.stringify(a)'), true);
});

test('막의 첫 방은 전투만, 그 뒤는 6종(전투·엘리트·이벤트·야영지·보물방·상인) 42:8:10:12:18:10 비율', () => {
  const ev = newRun();
  ok(ev(`run.rooms.length === 0 && Run.explore().every(function (id) { return Run.node(id).type === 'battle'; })`));
  const r = ev(`run.done = 1; run.combos = { act: 1, last: null, seen: [], n: 3 }; var c = {}, n = 0; for (var i = 0; i < 3000; i++) { run.rooms = []; Run.explore(); run.rooms.forEach(function (x) { c[x.type] = (c[x.type] || 0) + 1; n++; }); }
    [c.battle / n, c.elite / n, c.event / n, c.rest / n, c.treasure / n, c.shop / n, Object.keys(c).length]`);
  const want = [42, 8, 10, 12, 18, 10];
  ok(want.every(function (w, i) { return Math.abs(r[i] - w / 100) < (i ? 0.02 : 0.03); }), JSON.stringify(r));
  eq(r[6], 6, '보스방은 후보에 섞이지 않는다');
});

test('마지막 지도 조각만 남으면 야영지·방랑 상인 비율이 2배', () => {
  const ev = newRun();
  const r = ev(`run.done = 1; run.combos = { act: 1, last: null, seen: [], n: 3 }; run.pieces = 3; var rest = 0, shop = 0, n = 0; for (var i = 0; i < 3000; i++) { run.rooms = []; Run.explore(); run.rooms.forEach(function (x) { if (x.type === 'rest') rest++; if (x.type === 'shop') shop++; n++; }); } [rest / n, shop / n]`);
  ok(Math.abs(r[0] - 24 / 122) < 0.02 && Math.abs(r[1] - 20 / 122) < 0.02, '24/122, 20/122 ' + r);
});

test('방에 들어가면 다른 후보는 사라지고 "？" 방도 종류가 드러난다. 끝내면 조각 방에 한 걸음 가까워진다', () => {
  const ev = newRun();
  ev('Run.explore(); var x = run.rooms[run.rooms.length - 1]; x.known = false; Run.enter(x.id)');
  eq(ev('[run.rooms.length, x.known, Run.reachable().length, Run.explore().length]'), [0, true, 0, 0]);
  ev('x.terrain = []; Run.resolve()');
  eq(ev('[run.pieces, run.since, run.done, run.inNode]'), [0, 1, 1, null]);
});

test('지도 조각을 다 모으면 후보는 보스방 1개 (이름 공개), 보스를 이기면 2막 조각 0 (열쇠는 남는다), 마지막 막 보스는 원정 완료', () => {
  const ev = newRun();
  ev('run.done = 5; run.pieces = 4; run.keys = 2');
  const ids = ev('Run.explore()');
  eq(ids.length, 1);
  eq(ev(`[Run.node('${ids[0]}').type, Run.node('${ids[0]}').known]`), ['boss', true]);
  ev(`finish('${ids[0]}')`);
  eq(ev('[run.act, run.pieces, run.keys, run.done, run.over]'), [2, 0, 2, 0, null]);
  ok(ev(`Run.explore().every(function (id) { return Run.node(id).type === 'battle'; })`), '2막 첫 방은 전투');
  ev('run.rooms = []; run.pieces = Run.need(); finish(Run.explore()[0])');
  eq(ev('run.over'), 'clear');
});

test('지도 조각 2개부터 깊은 곳 (엘리트 강화·3마리 확률)', () => {
  const ev = newRun();
  eq(ev('run.pieces = 1; Run.deep()'), false);
  eq(ev('run.pieces = 2; Run.deep()'), true);
});

test('저장: 후보 방·지도 조각·막이 저장되고, 이어하면 후보 방을 다시 찾는다', () => {
  const ev = newRun();
  ev('Run.explore(); run.pieces = 3; run.since = 2; var ids = Run.reachable(); var t = Run.write(); Run.create(1); Run.read(t)');
  eq(ev('[run.pieces + run.since, JSON.stringify(Run.reachable()) === JSON.stringify(ids), !!Run.node(ids[0])]'), [5, true, true]);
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
  eq(ev('[okk, run.pieces, run.since, run.keys, run.progress === undefined]'), [true, 2, 0, 0, true]);
  ev('o.run.progress = 999; Run.read(JSON.stringify(o))'); eq(ev('run.pieces'), 4);
});
