// 길 위의 일 (2026-12-23): 방을 끝낸 뒤 한마디 또는 작은 일 (content/rooms.md, data/road.js)
'use strict';
const { load, test, eq, ok } = require('../lib');

function newRun(seed) {
  const ev = load();
  ev(`Run.create(${seed || 7}); run.food = 30;
      function step() { Run.explore(); var r = run.rooms[0]; Run.enter(r.id); r.terrain = []; Run.resolve(); Run.explore(); return run.road.line; }
      function only(talk, find) { ROAD_CONFIG.talk = talk; ROAD_CONFIG.find = find; }`);
  return ev;
}

test('길 위의 일: 방을 끝낼 때마다 한 번만 정해지고, 저장된다. 첫 방 앞에서는 조용하다. 한마디 약 50%, 작은 일 약 20%', () => {
  const ev = newRun();
  ev('Run.explore()');
  eq(ev('run.road.line'), null);
  ev('only(1, 0); var a = step(), t = Run.write(); run.rooms = []; Run.explore()');
  eq(ev('run.road.line'), ev('a'), '같은 자리에서는 바뀌지 않는다');
  ev('Run.read(t)');
  eq(ev('run.road.line'), ev('a'));
  ev('only(0.5, 0.2); var n = [0, 0, 0]; for (var i = 1; i <= 2000; i++) { run.done = i; run.food = 30; var l = Run.roadStep(); n[!l ? 0 : l.who ? 1 : 2]++; }');
  const n = ev('n');
  ok(n[1] > 900 && n[1] < 1100 && n[2] > 330 && n[2] < 470, n);
});

test('한마디: 이름과 조사가 채워지고, 규칙에 맞는 대원만 말한다. 다 나오기 전에는 되풀이하지 않는다', () => {
  const ev = newRun();
  ev('only(1, 0); var L = []; for (var i = 1; i <= 25; i++) { run.done = i; L.push(Run.roadStep()); }');
  const L = ev('L');
  ok(L.every(l => l && l.who && !/[{}]|undefined/.test(l.t)), JSON.stringify(L.find(l => !l || /[{}]|undefined/.test(l.t))));
  ok(new Set(L.slice(0, 10).map(l => l.t)).size === 10, '처음 10개는 모두 다르다');
  eq(ev(`(function () { var m = run.party.members[0], o = run.party.members[1]; m.hp = 1; o.hp = o.maxHp; var d = ROAD_TALK.find(function (x) { return x.when === "dying"; }); return Run.roadWho(d).map(function (x) { return x.key === m.key; }); })()`), [true], '다친 대원만');
  eq(ev('ROAD_TALK.concat(ROAD_FIND).filter(function (d) { return (d.when && !ROAD_WHEN[d.when]) || (d.ess && !GAME_ESSENCES[d.ess]) || d.t.length > 45; }).map(function (d) { return d.t; })'), [], '조건 이름·정수·글 길이');
});

test('작은 일: 실제로 바뀐 양만 적는다. 체력 1은 남고, 뒤쫓는 것은 이 일로 따라잡지 않는다', () => {
  const ev = newRun();
  ev('var m = run.party.members[0]; m.hp = 3; run.food = ECONOMY.maxFood; run.gold = 0; Run.chase().n = CHASE_CONFIG.max - 1');
  eq(ev('Run.roadFx({ food: 2 }, m)'), {});
  eq(ev('[Run.roadFx({ gold: 10 }, m), run.gold]'), [{ gold: 10 }, 10]);
  eq(ev('[Run.roadFx({ hurt: 0.05 }, m).hp, m.hp]'), [-2, 1]);
  eq(ev('[Run.roadFx({ chase: 1 }, m), Run.chase().n]'), [{}, ev('CHASE_CONFIG.max') - 1]);
  eq(ev('[Run.roadFx({ chase: -2 }, m), Run.chase().n]'), [{ chase: -2 }, ev('CHASE_CONFIG.max') - 3]);
});
