'use strict';
const {load, test, eq, ok} = require('../lib');

function route() {
  const ev = load();
  ev(`Run.create(7); Run.explore();
      var x = run.rooms[0], y = run.rooms[1], start = Run.node(run.map.at);
      Run.walk(x.id); x.terrain = []; Run.resolve(); Run.explore();
      ROAD_CONFIG.revisit = 0; run.food = 10;`);
  return ev;
}

test('재방문: 먼 방을 골라도 바로 다음 칸에서 멈춘다. 방향을 바꿔도 보상·진행·추적 시간은 그대로다', () => {
  const ev = route();
  eq(ev('[Run.walkFood(start), Run.walkFood(y), Run.walk(x.id)]'), [1, 3, null]);
  const state = ev('[Run.log().rooms, run.done, run.pieces, Run.chase().left, run.gold, Run.reachable()]');
  eq(ev('[Run.walk(y.id).ate, run.map.at, run.food, run.inNode]'), [1, ev('start.id'), 9, null]);
  ev('x.terrain = ["market"]; x.got = true; Run.walk(x.id)');
  eq(ev('[Run.log().rooms, run.done, run.pieces, Run.chase().left, run.gold, Run.reachable()]'), state);
  eq(ev('[run.food, run.map.at, Run.walk(y.id).ate, Run.walk(y.id).ate, run.food, run.inNode]'), [8, ev('x.id'), 1, 2, 5, ev('y.id')]);
  eq(ev('[Run.walk(y.id), run.food]'), [null, 5]);
});

test('재방문: 사건은 한 방에 한 번. 저장·복구와 이동 미리보기가 사건을 다시 굴리거나 전투 난수를 바꾸지 않는다', () => {
  const ev = route();
  const rng = ev('JSON.stringify(run.rng)');
  ok(ev('ROAD_CONFIG.revisit = 1; Run.walkPath(y); Run.walkFood(start); !run.map.returnRng'));
  ok(ev('Run.walk(y.id); start.returnSeen && Object.keys(run.map.returnStory.fx).length'));
  const snapshot = 'JSON.stringify([run.map.at,run.map.returnStory,run.map.returnRng,run.food,run.gold,run.party.members.map(m=>m.hp)])';
  const before = ev(snapshot);
  eq(ev('Run.read(Run.write()); Run.walk(y.id)'), null);
  eq(ev(snapshot), before);
  ok(ev('run.map.returnStory = null; Run.walk(x.id); !!run.map.returnStory'));
  ok(ev('run.map.returnStory = null; Run.walk(start.id); !run.map.returnStory'));
  eq(ev('JSON.stringify(run.rng)'), rng);
});

test('재방문: 식량을 마지막 한 칸에 쓰면 그다음부터 굶는다. 전멸하면 사건은 없다', () => {
  const ev = route();
  eq(ev('run.food = 1; [Run.walk(y.id).ate, run.food, Run.walk(x.id).hunger]'), [1, 0, ev('ECONOMY.hunger')]);
  ok(ev('ROAD_CONFIG.revisit=1; run.party.members.forEach(m=>m.hp=1); Run.walk(start.id); run.over==="lose" && !run.map.returnStory'));
});

test('재방문: 추적자가 길목을 막으면 그 칸에서 마주친다. 강제 이동 중에는 다른 방을 누를 수 없다', () => {
  const ev = route();
  eq(ev('run.map.goto=y.id; [Run.walk(start.id),Run.walkPath(y).length,run.food]'), [null, 1, 10]);
  ok(ev(`run.map.goto=null; ROAD_CONFIG.revisit=1; Run.chase().at=start.id; Run.chase().left=0;
      Run.walk(y.id); Run.explore(); Run.caught() && !run.map.returnStory && run.rooms[0].chase && !Run.walk(y.id)`));
  eq(ev('Run.walk(run.rooms[0].id); [run.room.chase, run.food]'), [true, 9]);
});
