// 1막 고유 이벤트 6 (구현 45번, content/events-act1.md): 보스 연계(종줄·무덤), 이번 막 표시(3마리 풀·재의 비), 길 공개, 정한 적과 이벤트 전투, 저주 지우기, 이벤트 장비
'use strict';
const { load, test, eq, ok } = require('../lib');

function newRun(seed) {
  const ev = load();
  ev(`Run.create(${seed || 4}); Party.recruit(run.party); run.gold = 500; run.food = 20; var M = run.party.members, P = run.party;
      function room(key) { run.rooms = []; var nd = Run.addRoom("event", true); Run.enter(nd.id); nd.event = null; return RunEvent.start(key); }
      function sc() { return RunEvent.scene(); }`);
  return ev;
}

test('1막 고유 이벤트는 1막에서만 나온다 (가중치 1.5)', () => {
  const ev = newRun();
  eq(ev('[RunEvent.can("bellRope", 1), RunEvent.can("bellRope", 2), RunEvent.weight(GAME_EVENTS.bellRope)]'), [true, false, 1.5]);
  eq(ev('Object.keys(GAME_EVENTS).filter(function (k) { return GAME_EVENTS[k].pool === 1; }).length'), 6);
});

test('끊어지지 않는 종줄: 보스가 장송의 종이면 타종 -2에서 시작, 아니면 골드 30. 당기면 이번 막 일반 전투가 모두 3마리 풀', () => {
  const ev = newRun();
  ev('run.bosses = ["funeralBell"]; room("bellRope"); var g0 = run.gold; RunEvent.choose(0, M[0].key)');
  eq(ev('[RunEvent.flag("bellCut"), run.gold - g0, M[0].marks[0].key]'), [true, 0, 'dimEyes']);
  ev('var b = Run.addRoom("boss", true); var s = Run.battleSetup(b.id); var st = Combat.begin({ seed: 1, allies: s.allies, enemies: s.enemies, deck: [] })');
  eq(ev('Boss.get(st.enemies.find(function (u) { return u.key === "funeralBell"; }), "toll")'), -2);
  ev('run.bosses = ["ashBride"]; room("bellRope"); g0 = run.gold; RunEvent.choose(0, M[1].key)');
  eq(ev('run.gold - g0'), 30);
  ev('room("bellRope"); RunEvent.choose(1); run.combos = null; var tab = GAME_ENCOUNTERS[1], three = tab.three.map(function (c) { return c.id; })');
  ok(ev('[1,2,3,4,5].every(function () { var r = Run.addRoom("battle", true); run.pick = null; return three.indexOf(Run.pickCombo(r).id) >= 0; })'), '모두 3마리 풀');
  eq(ev('M.every(function (m) { return Mark.list(m).some(function (x) { return x.key === "keenWill" && x.left === "act"; }); })'), true);
  ev('run.act = 2'); eq(ev('RunEvent.flag("three")'), false, '다음 막에는 사라진다');
});

test('파다 만 무덤: 메우면 묘혈꾼의 빈 관 1개가 적게, 아니면 전원 동행 2전투. 내려가면 피해 15% + 정수 또는 장비', () => {
  const ev = newRun();
  ev('run.bosses = ["graveDigger"]; room("halfGrave"); RunEvent.choose(1); var b = Run.addRoom("boss", true)');
  eq(ev('Run.battleSetup(b.id).enemies.map(function (e) { return e.key; })'), ['coffin', 'graveDigger']);
  ev('run.bosses = ["ashBride"]; room("halfGrave"); RunEvent.choose(1)');
  eq(ev('M.every(function (m) { return Mark.list(m).some(function (x) { return x.key === "company"; }); })'), true);
  ev('room("halfGrave"); var hp = M[0].hp, inv = P.inv.length + P.gear.length; RunEvent.choose(0, M[0].key)');
  eq(ev('[M[0].hp, P.inv.length + P.gear.length - inv]'), [ev('hp - 15'), 1]);
});

test('도굴꾼: 입막음 값이면 다음 탐색 후보가 모두 공개. 쫓아내면 정한 적(무덤지기 해골 + 해골 궁수)과 싸우고 이기면 골드 60', () => {
  const ev = newRun();
  ev('room("graveRobber"); RunEvent.choose(1); run.done = 2; var ids = Run.explore()');
  ok(ev('ids.length > 0 && ids.every(function (id) { return Run.node(id).known; })'));
  eq(ev('RunEvent.ev().reveal'), false, '한 번만');
  ev('room("graveRobber"); var o = RunEvent.choose(2); var s = RunEvent.battleSetup(), g0 = run.gold, w = RunEvent.battleWon(RunEvent.node())');
  eq(ev('[s.enemies.map(function (e) { return e.key; }), run.gold - g0, w.keep]'), [['graveKeeper', 'archer'], 60, false]);
});

test('무덤지기의 오두막: 방패는 이벤트 장비(상자·상인에 안 나온다). 둘 다 하면 회복 후 무덤지기 2와 싸우고 이기면 방패', () => {
  const ev = newRun();
  eq(ev('GEAR_GROUPS.common.indexOf("doorShield")'), -1);
  ev('room("keeperHut"); RunEvent.choose(1)');
  eq(ev('P.gear[0].key'), 'doorShield');
  ev('M[0].hp = 30; room("keeperHut"); RunEvent.choose(2)');
  eq(ev('[M[0].hp, RunEvent.battleSetup().enemies.map(function (e) { return e.key; })]'), [55, ['graveKeeper', 'graveKeeper']]);
  ev('RunEvent.battleWon(RunEvent.node())'); eq(ev('P.gear.length'), 2);
});

test('시체 사제의 고해소: 저주가 있는 대원만 고해, 골드 30이면 전원 저주 모두. 칸막이를 열면 이기고 검은 경전의 정수', () => {
  const ev = newRun();
  ev('room("confessional")');
  eq(ev('[RunEvent.why(sc().choices[0]), RunEvent.why(sc().choices[1])]'), ['고를 수 있는 대상이 없다', '조건이 맞지 않는다']);
  ev('Mark.add(M[0], "plague", 2); Mark.add(M[0], "frailty", "act"); Mark.add(M[0], "keenWill", 3); Mark.add(M[1], "dimEyes", 1); RunEvent.choose(0, M[0].key)');
  eq(ev('Mark.list(M[0]).map(function (x) { return x.key; })'), ['plague', 'keenWill'], '가장 오래 남는 쇠약을 지운다');
  ev('room("confessional"); RunEvent.choose(1)');
  eq(ev('[Mark.list(M[0]).map(function (x) { return x.key; }), Mark.list(M[1]).length]'), [['keenWill'], 0]);
  ev('room("confessional"); RunEvent.choose(2); RunEvent.battleWon(RunEvent.node())');
  eq(ev('P.inv[P.inv.length - 1].key'), 'corpsePriest');
});

test('재의 비: 천으로 덮으면 이번 막 방마다 식량 1개를 더 쓴다 (다음 막에는 끝). 떠날 수 없다', () => {
  const ev = newRun();
  ev('room("ashRain"); RunEvent.choose(0); var f0 = run.food; Run.eat()');
  eq(ev('f0 - run.food'), 4, '대원 3명 + 1');
  ev('run.act = 2; f0 = run.food; Run.eat()'); eq(ev('f0 - run.food'), 3);
  eq(ev('GAME_EVENTS.ashRain.choices.some(function (c) { return c.leave; })'), false);
});
