// 뒤쫓는 것 (2026-12-23): 몇 방 뒤에 깨어나 지도를 돌아다닌다. 가까우면 보상·위험, 같은 방에 서면 싸움 (content/rooms.md)
'use strict';
const { load, test, eq, ok } = require('../lib');

function newRun(seed) {
  const ev = load();
  ev(`Run.create(${seed || 7}); run.food = 60; ROAD_CONFIG.find = 0; // 길 위의 일이 걸음을 바꾸지 않게
      function step(pick) { Run.explore(); var r = pick ? pick(run.rooms) : run.rooms[0]; Run.enter(r.id); if (r.piece) r.got = true; r.terrain = []; Run.resolve(); return r; }
      function D(id) { return Run.mapDist(run.map.cells, run.map.at)[id]; }
      function put(d) { var c = Run.chase(); c.left = 0; c.met = false; c.at = run.map.cells.find(function (x) { return x.goal !== 'boss' && D(x.id) === d; }).id; return c; }
      function winNow(id) { var st = Combat.begin(Object.assign({ seed: 1 }, Run.battleSetup(id))); st.enemies.forEach(function (e) { e.hp = 0; }); Combat.result(st); return Run.afterBattle(st); }`);
  return ev;
}

test('뒤쫓는 것: 정해진 수의 방을 끝내면 먼 방에서 깨어나고, 그 뒤로 방마다 길을 따라 한 걸음 움직인다. 보스방에는 가지 않는다', () => {
  const ev = newRun();
  eq(ev('[Run.chase().left, Run.chaseAt(), Run.chaseDist(), Run.chaseLevel()]'), [ev('CHASE_CONFIG.wake'), null, null, 0]);
  ev('for (var i = 0; i < CHASE_CONFIG.wake - 1; i++) step()'); eq(ev('[Run.chase().left, Run.chaseAt()]'), [1, null]);
  ev('step()'); ok(ev('Run.chaseDist() >= 4'), '멀리서 나타난다 ' + ev('Run.chaseDist()'));
  eq(ev(`var bad = 0, moved = 0; for (var s = 1; s <= 60; s++) { Run.create(s); run.food = 60; for (i = 0; i < 14; i++) { var a = Run.chaseAt(); if (Run.caught()) break; step(); var b = Run.chaseAt(); if (a && b && !Run.caught()) { moved++; if (a === b || Run.node(a).to.indexOf(b) < 0) bad++; } if (b && Run.node(b).goal === 'boss') bad++; } } [bad, moved > 200]`), [0, true]);
  ev('Run.create(7); for (i = 0; i < CHASE_CONFIG.wake + 1; i++) step(); var at = Run.chaseAt(), t = Run.write(); Run.create(1); Run.read(t)');
  eq(ev('Run.chaseAt() === at'), true, '저장된다');
});

test('두 걸음 안이면 곧장 쫓아온다. 멀면 떠돈다', () => {
  const ev = newRun();
  eq(ev(`var bad = 0, away = 0; for (var s = 1; s <= 80; s++) { Run.create(s); step(); var c = put(CHASE_CONFIG.sense), rng = Rng.make(s); Run.chaseMove(rng); if (D(c.at) !== CHASE_CONFIG.sense - 1 || !c.hunt) bad++;
    c = put(6); Run.chaseMove(rng); if (D(c.at) >= 6) away++; } [bad, away > 5 && away < 70]`), [0, true]);
});

test('가까이 있을수록(2걸음, 1걸음) 전투 골드·장비 확률과 적 공격이 오른다. 보스 전투는 그대로', () => {
  const ev = newRun();
  ev(`step(); run.done = 5; run.combos = { act: 1, last: null, seen: [], n: 5 }; function go(d, type) { run.rooms = []; run.pick = null; run.pendingReward = null; run.inNode = null; put(d); var r = Run.addRoom(type, true); r.terrain = []; Run.enter(r.id); run.rng = Rng.make(5); run.pick = null; var s = Run.battleSetup(r.id); return [s.enemies[0].key, s.enemies[0].atk + (s.enemies[0].mag || 0), s.enemies[0].hp, r]; }
      function gold(d) { var g = go(d, 'battle'), w = winNow(g[3].id); return run.pendingReward.gold; }`);
  const a = ev('go(5, "elite").slice(0, 3)'), b = ev('go(1, "elite").slice(0, 3)');
  eq([b[0], b[2]], [a[0], a[2]], '체력은 그대로');
  ok(b[1] > a[1], '공격이 오른다 ' + a + ' ' + b);
  eq(ev('[gold(5), gold(2), gold(1)]'), ev('[1, 1.2, 1.4].map(function (k) { return Math.round(REWARD_CONFIG.gold.battle * k); })'));
  eq(ev('go(5, "boss").slice(0, 3)'), ev('go(1, "boss").slice(0, 3)'));
});

test('같은 방에 서면 다른 방에 갈 수 없고 싸운다 (식량 없음, 자리 그대로). 이기면 엘리트 보상, 흩어졌다가 몇 방 뒤에 더 세게 돌아온다', () => {
  const ev = newRun();
  ev('step(); Run.chaseNow(); var at = run.map.at, f = run.food, rooms = run.log.rooms; var ids = Run.explore()');
  eq(ev('[ids.length, Run.node(ids[0]).chase, Run.node(ids[0]).type]'), [1, true, 'elite']);
  ev('var t = Run.write(); Run.read(t); ids = Run.explore(); Run.enter(ids[0]); var s = Run.battleSetup(ids[0])');
  eq(ev('[run.food - f, s.enemies.length, s.enemies[0].key, s.enemies[0].hp === Run.scaled("ashStalker", 1, "elite").hp, run.log.rooms - rooms]'), [0, 1, 'ashStalker', true, 0]);
  eq(ev('winNow(ids[0]).result'), 'win');
  eq(ev('[Run.chaseAt(), Run.chase().left, Run.chase().up, run.map.at === at, !!run.pendingReward.relic, run.pendingReward.remove, run.pendingReward.choices.length]'), [null, ev('CHASE_CONFIG.rest'), 1, true, true, true, 3]);
  ev('run.pendingReward = null; run.rooms = []');
  ok(ev('Run.explore().every(function (id) { return !Run.node(id).chase; })'), '다시 지도를 걷는다');
  ev('Run.chaseNow(); ids = Run.explore(); Run.enter(ids[0]); s = Run.battleSetup(ids[0])');
  eq(ev('s.enemies[0].hp'), ev('Math.floor(Run.scaled("ashStalker", 1, "elite").hp * (1 + CHASE_CONFIG.up))'));
});

test('뒤쫓는 것이 있는 방에 들어가면 방을 끝낸 뒤 마주친다 (엇갈려 지나칠 수 없다). 조각을 얻지 않고 지나쳐도 같다', () => {
  const ev = newRun();
  ev('step(); Run.explore(); var r = run.rooms[0], c = Run.chase(); c.left = 0; c.at = r.id');
  eq(ev('[Run.chaseMeets(r), Run.caught(), run.rooms.filter(Run.chaseMeets).length]'), [true, false, 1]);
  ev('Run.enter(r.id); r.terrain = []; Run.resolve()');
  eq(ev('[Run.caught(), c.at === r.id, Run.node(Run.explore()[0]).chase]'), [true, true, true]);
});

test('되돌아가는 길에 서 있으면 돌아서 가고, 돌아갈 길이 없으면 마주친다', () => {
  const ev = newRun();
  ev(`var N = function (id, to, done) { return { id: id, act: 1, x: 0, y: 0, to: to, type: 'battle', known: true, done: done, terrain: [] }; };
    Run.explore(); run.map.cells = [N('p', ['q'], true), N('q', ['p', 'r', 's'], true), N('r', ['q', 'z'], true), N('s', ['q'], false), N('z', ['r'], false)]; run.map.at = 'r'; run.done = 3; run.rooms = []; Run.buildIndex(); var c = Run.chase(); c.left = 0; c.at = 'q'`);
  eq(ev('[Run.chaseMeets(Run.node("s")), Run.backSteps(Run.node("s")), Run.chaseMeets(Run.node("z"))]'), [true, 1, false]);
  ev('Run.node("r").to.push("w"); Run.node("s").to.push("w"); run.map.cells.push(N("w", ["r", "s"], true)); Run.buildIndex()');
  eq(ev('[Run.chaseMeets(Run.node("s")), Run.backSteps(Run.node("s"))]'), [false, 1], '다른 길로');
});

test('이벤트: 깨어나기 전에는 깨어나는 때가 바뀌고, 깨어난 뒤에는 걸음이 바뀐다. 바로 옆까지만 온다', () => {
  const ev = newRun();
  ev('Run.explore()'); eq(ev('[Run.chaseBy(2), Run.chase().left, Run.chaseBy(9), Run.chase().left, Run.chaseBy(-3), Run.chase().left]'), [2, 4, 3, 1, -3, 4]);
  ev('step(); var c = put(5)'); eq(ev('[Run.chaseBy(2), Run.chaseDist(), Run.chaseBy(9), Run.chaseDist(), Run.caught()]'), [2, 3, 2, 1, false]);
  ok(ev('Run.chaseBy(-2) < 0 && Run.chaseDist() > 1'));
});

test('막이 바뀌면 따돌린다. 옛 저장(다가온 정도만 있던 것)도 새로 시작한다', () => {
  const ev = newRun();
  ev('step(); Run.nearBoss(); var id = Run.explore()[0]; Run.enter(id); Run.resolve()');
  eq(ev('[run.act, Run.chase().left, Run.chase().up]'), [2, ev('CHASE_CONFIG.wake'), 0]);
  ev('var o = JSON.parse(Run.write()); o.run.chase = { act: 2, n: 12, up: 1 }; Run.read(JSON.stringify(o))');
  eq(ev('[Run.chase().left, Run.chaseAt()]'), [ev('CHASE_CONFIG.wake'), null]);
});
