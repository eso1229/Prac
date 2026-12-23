// 이벤트의 기억·업·뒷일, 지도를 옮기는 이벤트 (2026-12-23, js/runmemory.js, data/events2.js)
'use strict';
const { load, test, eq, ok } = require('../lib');

const SETUP = `Run.create(7); run.gold = 500; run.food = 15; var P = run.party, M = P.members;
  function room(key, foe) { run.rooms = []; run.inNode = null; if (!run.map) Run.explore(); if (foe) { Run.chaseNow(); run.chase.met = false; }
    var r = run.map.cells.find(function (c) { return !c.goal && !c.done && c.id !== (run.chase && run.chase.at); });
    r.type = 'event'; r.known = true; r.terrain = []; run.rooms = [r]; Run.enter(r.id); RunEvent.start(); r.event = { key: key, page: null }; 
    var st = (GAME_EVENTS[key].starts || []).find(function (s) { return RunEvent.whenOk(s.when); }); if (st) r.event.page = st.page; return r; }
  function pick(label, who) { var i = RunEvent.scene().choices.findIndex(function (c) { return c.label === label; }); if (i < 0) throw new Error('선택지 없음 ' + label); return RunEvent.choose(i, who); }
  function done(r) { if (run.inNode) Run.resolve(); if (run.chase) run.chase.met = false; run.rooms = []; return Run.explore(); }`;
const fresh = () => { const ev = load(); ev(SETUP); return ev; };

test('자료: 뒷일 이벤트는 모두 어딘가에서 예약되고, 저주·축복·뒷일의 이름이 데이터에 있다', () => {
  const ev = load();
  ev(`var bad = [], due = [EVENT_CONFIG.trial.key], mems = {};
    Codex.walk(GAME_EVENTS, function (f) { if (f.op === 'mark' && !MARK_DATA[f.key]) bad.push(f.key); if (f.op === 'later') due.push(f.key); if (f.op === 'mem') mems[f.key + ':' + f.v] = 1;
      if (f.op === 'karma' && !(f.n && f.t && / 일$/.test(f.t))) bad.push(JSON.stringify(f)); });
    Object.keys(GAME_EVENTS).forEach(function (k) { var d = GAME_EVENTS[k]; if (d.pool === 'later' && due.indexOf(k) < 0) bad.push(k + ' 예약 없음');
      (d.starts || []).forEach(function (s) { if (!d.pages[s.page]) bad.push(k + '/' + s.page); if (s.when.mem && s.when.v && !mems[s.when.mem + ':' + s.when.v]) bad.push(k + ' 기억 없음 ' + s.when.v); }); });
    due.forEach(function (k) { if (!GAME_EVENTS[k] || GAME_EVENTS[k].pool !== 'later') bad.push(k); })`);
  eq(ev('bad'), []);
  ok(ev(`[1, 2].every(function (a) { Run.create(3); run.act = a; return Object.keys(GAME_EVENTS).filter(function (k) { return GAME_EVENTS[k].pool === 'later'; }).every(function (k) { return !RunEvent.can(k, a); }); })`), '뒷일은 보통 추첨에 나오지 않는다');
});

test('업: 좋은 일과 나쁜 일의 합. 재판은 업에 따라 세 갈래이고, 가장 큰 일을 읽는다', () => {
  const ev = fresh();
  const at = (deeds) => { ev(`run.ev = null; ${deeds.map(d => `RunEvent.deed(${d[0]}, '${d[1]}');`).join(' ')} var r = room('footTrial')`); return ev('[r.event.page, RunEvent.karma(), RunEvent.topDeed()]'); };
  eq(at([]), [null, 0, '']);
  eq(at([[1, 'ㄱ'], [-2, 'ㄴ'], [2, 'ㄷ']]), [null, 1, 'ㄷ']);
  eq(at([[1, 'ㄱ'], [2, 'ㄴ'], [-1, 'ㄷ']]), ['good', 2, 'ㄴ']);
  eq(at([[-1, 'ㄱ'], [-2, 'ㄴ'], [1, 'ㄷ']]), ['bad', -2, 'ㄴ']);
  ok(ev(`RunEvent.fill('「{한일}.」', { deed: RunEvent.topDeed() })`).indexOf('ㄴ') > 0);
});

test('기억: 순례자들에게 한 일에 따라 뒷일의 첫 장면이 다르다', () => {
  [['나눠 준다', 'fed', 1], ['쫓아낸다', null, -1], ['빼앗는다', 'robbed', -2]].forEach(c => {
    const ev = fresh();
    ev(`room('starvingPilgrims'); pick('${c[0]}', M[0].key)`);
    eq(ev('[RunEvent.karma(), run.ev.due]'), [c[2], [{ key: 'pilgrimEnd', left: 3 }]], c[0]);
    ev(`var r = room('pilgrimEnd')`);
    eq(ev('r.event.page'), c[1], c[0]);
  });
});

test('뒷일: 방 4개를 끝내면 지도에 그 방이 하나 생기고, 들르면 그 이벤트가 열린다. 저장해도 남는다', () => {
  const ev = fresh();
  ev(`var r = room('graveRobber'); pick('입막음 값을 치른다'); done(r); function has() { return run.map.cells.filter(function (c) { return c.series === 'robberHole' && !c.done; }).length; }`);
  eq(ev('[run.ev.due[0].left, has()]'), [3, 0], '예약한 방도 하나로 센다');
  ev('for (var i = 0; i < 3; i++) { var n = run.map.cells.find(function (c) { return !c.done && !c.goal && !c.series; }); n.type = "rest"; run.rooms = [n]; Run.enter(n.id); done(n); }');
  eq(ev('[run.ev.due[0].left, has()]'), [0, 1]);
  ev('run = JSON.parse(JSON.stringify(run)); Run.mapLink(); run.rooms = []; Run.explore()');
  eq(ev('has()'), 1);
  ev(`var h = run.map.cells.find(function (c) { return c.series === 'robberHole'; }); run.rooms = [h]; Run.enter(h.id); RunEvent.start()`);
  eq(ev('[h.event.key, h.event.page]'), ['robberHole', 'paid']);
});

test('재판: 2막에서 방 4개를 끝내면 늘 지도에 나타난다. 1막에서는 나오지 않는다', () => {
  const ev = fresh();
  ev('Run.explore(); run.done = 9; RunEvent.dueStep()'); eq(ev('RunEvent.dueKeys()'), []);
  ev('run.act = 2; run.done = 3; RunEvent.dueStep()'); eq(ev('RunEvent.dueKeys()'), []);
  ev('run.done = 4; RunEvent.dueStep(); RunEvent.dueStep()'); eq(ev('RunEvent.dueKeys()'), ['footTrial']);
});

test('옮겨지기: 조각 방·보스방 근처·먼 방 앞으로 가고 그 방에만 들어갈 수 있다. 끝내면 거기서 이어 간다', () => {
  [['piece', 'c.goal === "piece"'], ['boss', '!c.goal'], ['dark', '!c.goal']].forEach(([to, want]) => {
    for (let s = 1; s <= 20; s++) {
      const ev = fresh();
      ev(`Run.create(${s}); run.food = 15; run.gold = 500; M = run.party.members; var r = room('lift'); RunEvent.apply({ op: 'warp', to: '${to}' }, { out: { lines: [] } }); done(r), c = run.rooms[0]`);
      ok(ev(`run.rooms.length === 1 && run.map.goto === c.id && ${want} && Run.backSteps(c) === 0`), to + ' ' + s);
      ev('Run.enter(c.id); c.got = !!c.piece; done(c)');
      ok(ev('run.map.goto === null && run.map.at === c.id && run.rooms.length > 0'), to + ' 이어 가기 ' + s);
      ok(ev('run.rooms.every(function (x) { return isFinite(Run.backSteps(x)); })'));
    }
  });
});

test('사냥꾼: 뒤쫓는 것이 지도에 있을 때만 나온다. 덫을 사면 8방 동안 흩어지고, 배신하면 뒷일이 달라진다', () => {
  const ev = fresh();
  ev('Run.explore(); Run.chase().at = null'); eq(ev("RunEvent.can('trapper', 1)"), false);
  ev('Run.chaseNow()'); eq(ev("RunEvent.can('trapper', 1)"), true);
  ev("room('trapper', true); pick('덫을 산다')");
  eq(ev('[run.chase.at, run.chase.left]'), [null, 8]);
  ev("room('trapper', true); pick('한 명이 미끼가 된다', M[0].key)");
  ev("pick('먼저 빠져나온다'); var r = room('trapperEnd')"); eq(ev('r.event.page'), 'fled');
  ev("room('trapper', true); pick('사냥꾼을 밀어 넣는다'); r = room('trapperEnd')"); eq(ev('r.event.page'), 'betray');
});

test('돈·식량이 없어도 새 이벤트의 모든 장면에서 고를 것이 있고, 선택지는 4개까지다', () => {
  const ev = fresh();
  ev(`run.gold = 0; run.food = 0; P.inv = []; var bad = [];
    ['lift', 'mirrorDoor', 'mirrorBack', 'trapper', 'trapperEnd', 'pilgrimEnd', 'robberHole', 'footTrial'].forEach(function (k) {
      [null].concat(Object.keys(GAME_EVENTS[k].pages || {})).forEach(function (p) { var r = room(k); r.event.page = p; var C = RunEvent.scene().choices;
        if (!C.some(function (c) { return !RunEvent.why(c); }) || C.length > 4) bad.push(k + '/' + p); }); })`);
  eq(ev('bad'), []);
});

test('이어지는 이벤트의 첫 편: 막마다 방 2개를 끝내면 하나가 지도에 나온다. 이미 본 것은 빼고, 1막 고유 이벤트는 2막에 나오지 않는다', () => {
  for (let s = 1; s <= 12; s++) {
    const ev = fresh();
    ev(`Run.create(${s}); Run.explore(); run.done = 2; RunEvent.dueStep(); var k = RunEvent.dueKeys(); run.rooms = []; Run.explore()`);
    ok(ev('k.length === 1 && EVENT_CONFIG.linked.keys.indexOf(k[0]) >= 0 && run.map.cells.filter(function (c) { return c.series === k[0]; }).length === 1'), '1막 ' + s);
    ev("run.ev.seen.starvingPilgrims = run.ev.seen.nameStone = run.ev.seen.lampKeeper = 1; run.act = 2; run.done = 2; run.ev.due = [{ key: 'graveRobber', left: 0 }]; RunEvent.dueStep()");
    eq(ev('RunEvent.dueKeys()'), ['mirrorDoor']);
  }
});
