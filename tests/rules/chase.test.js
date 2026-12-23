// 뒤쫓는 것 (2026-12-23): 방마다 한 걸음, 가까울수록 보상·위험, 따라잡히면 싸움, 물리치면 멀어진다 (content/rooms.md)
'use strict';
const { load, test, eq, ok } = require('../lib');

function newRun(seed) {
  const ev = load();
  ev(`Run.create(${seed || 7}); run.food = 60; ROAD_CONFIG.find = 0; // 길 위의 일이 걸음 수를 바꾸지 않게
      function step() { Run.explore(); var r = run.rooms[0]; Run.enter(r.id); if (r.piece) r.got = true; r.terrain = []; Run.resolve(); return r; }
      function winNow(id) { var st = Combat.begin(Object.assign({ seed: 1 }, Run.battleSetup(id))); st.enemies.forEach(function (e) { e.hp = 0; }); Combat.result(st); return Run.afterBattle(st); }`);
  return ev;
}

test('뒤쫓는 것: 방을 끝낼 때마다 1씩 다가오고, 6·11부터 단계가 오른다. 걸어온 길을 따라 지도에 나타난다', () => {
  const ev = newRun();
  eq(ev('[Run.chase().n, Run.chaseLevel(), Run.chaseAt()]'), [0, 0, null]);
  ev('for (var i = 0; i < 6; i++) step()');
  eq(ev('[Run.chase().n, Run.chaseLevel()]'), [6, 1]);
  ev('for (i = 0; i < 5; i++) step()');
  eq(ev('[Run.chase().n, Run.chaseLevel(), run.map.trail.length, run.map.trail.indexOf(Run.chaseAt())]'), [11, 2, 12, 6]);
  ev('var t = Run.write(); Run.create(1); Run.read(t)');
  eq(ev('Run.chase().n'), 11, '저장된다');
});

test('가까울수록 전투 골드·장비 확률과 적 공격이 오른다. 보스 전투는 그대로', () => {
  const ev = newRun();
  ev(`run.done = 5; run.combos = { act: 1, last: null, seen: [], n: 5 }; function go(n, type) { run.rooms = []; run.pick = null; run.pendingReward = null; Run.chase().n = n; var r = Run.addRoom(type, true); r.terrain = []; Run.enter(r.id); run.rng = Rng.make(5); run.pick = null; var s = Run.battleSetup(r.id); return [s.enemies[0].key, s.enemies[0].atk + (s.enemies[0].mag || 0), s.enemies[0].hp, r]; }
      function gold(n) { var g = go(n, 'battle'), w = winNow(g[3].id); return run.pendingReward.gold; }`);
  const a = ev('go(0, "elite").slice(0, 3)'), b = ev('go(11, "elite").slice(0, 3)');
  eq([b[0], b[2]], [a[0], a[2]], '체력은 그대로');
  ok(b[1] > a[1], '공격이 오른다 ' + a + ' ' + b);
  eq(ev('[gold(0), gold(6), gold(11)]'), ev('[1, 1.2, 1.4].map(function (k) { return Math.round(REWARD_CONFIG.gold.battle * k); })'));
  eq(ev('go(0, "boss").slice(0, 3)'), ev('go(11, "boss").slice(0, 3)'));
});

test('따라잡히면 다른 방에 갈 수 없고 추적자와 싸운다 (식량 없음, 자리 그대로). 이기면 엘리트 보상, 8로 멀어지고 다음에는 더 세다', () => {
  const ev = newRun();
  ev('step(); Run.chase().n = CHASE_CONFIG.max; var at = run.map.at, f = run.food, rooms = run.log.rooms; var ids = Run.explore()');
  eq(ev('[ids.length, Run.node(ids[0]).chase, Run.node(ids[0]).type]'), [1, true, 'elite']);
  ev('var t = Run.write(); Run.read(t); ids = Run.explore(); Run.enter(ids[0]); var s = Run.battleSetup(ids[0])');
  eq(ev('[run.food - f, s.enemies.length, s.enemies[0].key, s.enemies[0].hp === Run.scaled("ashStalker", 1, "elite").hp, run.log.rooms - rooms]'), [0, 1, 'ashStalker', true, 0]);
  eq(ev('winNow(ids[0]).result'), 'win');
  eq(ev('[Run.chase().n, Run.chase().up, run.map.at === at, !!run.pendingReward.relic, run.pendingReward.remove, run.pendingReward.choices.length]'), [8, 1, true, true, true, 3]);
  ev('run.pendingReward = null; run.rooms = []');
  ok(ev('Run.explore().every(function (id) { return !Run.node(id).chase; })'), '다시 지도를 걷는다');
  ev('Run.chase().n = CHASE_CONFIG.max; run.rooms = []; ids = Run.explore(); Run.enter(ids[0]); s = Run.battleSetup(ids[0])');
  eq(ev('s.enemies[0].hp'), ev('Math.floor(Run.scaled("ashStalker", 1, "elite").hp * (1 + CHASE_CONFIG.up))'));
});

test('막이 바뀌면 따돌린다. 옛 저장에는 0부터', () => {
  const ev = newRun();
  ev('step(); Run.nearBoss(); var id = Run.explore()[0]; Run.enter(id); Run.resolve()');
  eq(ev('[run.act, Run.chase().n, Run.chase().up]'), [2, 0, 0]);
  ev('var o = JSON.parse(Run.write()); delete o.run.chase; Run.read(JSON.stringify(o))');
  eq(ev('Run.chase().n'), 0);
});
