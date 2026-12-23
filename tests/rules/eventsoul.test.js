// 혼불 이벤트 (content/events-soul.md, data/events4.js): 얻기, 태우기, 값으로 내기, 레벨 +1, 이어지는 등지기
'use strict';
const { load, test, eq, ok } = require('../lib');

function newRun(seed) {
  const ev = load();
  ev(`Run.create(${seed || 4}); Party.recruit(run.party); run.gold = 500; run.food = 20; var M = run.party.members, P = run.party;
      function room(key) { run.rooms = []; var nd = Run.addRoom("event", true); Run.enter(nd.id); nd.event = null; return RunEvent.start(key); }
      function sc() { return RunEvent.scene(); }`);
  return ev;
}

test('등지기: 식량으로 혼불 5, 보유 정수를 태우면 4배, 깨면 혼불 9와 피해. 모두 뒷일로 이어진다', () => {
  let ev = newRun();
  ev('room("lampKeeper"); var o = RunEvent.choose(0)');
  eq(ev('[P.soul, RunEvent.mem("lamp")]'), [5, 'fed']);
  ev = newRun();
  ev('room("lampKeeper")');
  ok(ev('!!RunEvent.why(sc().choices[1])'), '보유 정수가 없으면 고를 수 없다');
  ev('Party.gain(P, "giant"); var v = Level.burnValue(P.inv[0]); RunEvent.choose(1, ["inv:0"])');
  eq(ev('[P.soul === v * 4, P.inv.length]'), [true, 0]);
  ev = newRun();
  ev('var h = M.map(function (m) { return m.hp; }); room("lampKeeper"); RunEvent.choose(2)');
  eq(ev('[P.soul, M.every(function (m, i) { return m.hp < h[i]; }), RunEvent.mem("lamp")]'), [9, true, 'broke']);
  ev('room("lampAgain")');
  eq(ev('[RunEvent.node().event.page, sc().choices.length]'), ['dark', 3]);
  ev('RunEvent.choose(0)');
  eq(ev('P.soul'), 4, '혼불 5를 돌려준다');
});

test('혼불을 값으로 내는 선택은 모자라면 고를 수 없다', () => {
  const ev = newRun();
  eq(ev('[RunEvent.can("soulAltar", 1), P.soul = 3, RunEvent.can("soulAltar", 1)]'), [false, 3, true], '혼불이 3개는 있어야 나온다');
  ev('P.soul = 0; room("soulAltar")');
  eq(ev('[RunEvent.why(sc().choices[0]), RunEvent.why(sc().choices[2])]'), ['혼불이 모자라다', null]);
  ev('P.soul = 7');
  eq(ev('var n = run.relics.length; RunEvent.choose(1); [P.soul, run.relics.length - n]'), [0, 1]);
});

test('레벨 +1: 고른 대원의 가장 높은 능력치와 체력이 오르고 원정대 횟수에 센다. 최대 레벨이면 혼불', () => {
  const ev = newRun();
  ev('var m = M[1]; m.mag = 30; var b = m.maxHp; room("masterHall"); RunEvent.choose(0, m.key)');
  eq(ev('RunEvent.node().event.page'), 'lesson');
  ev('RunEvent.choose(0)');
  eq(ev('[m.lv, m.mag, m.maxHp - b, P.ups, P.soul]'), [2, 32, 8, 1, 0]);
  ev('m.lv = Level.max(); room("lampAgain"); RunEvent.choose(0, m.key)');
  eq(ev('[m.lv, P.ups, P.soul]'), [6, 1, 6]);
});
