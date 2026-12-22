// 지도 조각 (2026-12-22): 조각 방이 나오는 때, 종류, 대가·열쇠·파수꾼, 지나치기, 열쇠
const { load, test, eq, ok } = require('../lib');

function newRun(seed) {
  const ev = load();
  ev(`Run.create(${seed || 5}); run.done = 5; run.combos = { act: 1, last: null, seen: [], n: 3 }; run.gold = 500; run.food = 20; var P = run.party, M = P.members;
    function piece(kind, key) { run.rooms = []; var r = Run.makePiece(Run.addRoom('battle', true), kind); if (key) r.pieceEv = key; Run.enter(r.id); RunEvent.start(); return r; }
    function winNow(s) { s.enemies.forEach(function (e) { e.hp = 0; }); Combat.result(s); return s; }`);
  return ev;
}

test('조각 방이 나올 확률은 마지막 조각 뒤 방 수에 따라 오르고 (PIECE_CONFIG.chance), 막의 첫 방에는 안 나온다', () => {
  const ev = newRun();
  ev(`function rate(s) { var n = 0; for (var i = 0; i < 1500; i++) { run.rooms = []; run.since = s; run.pieceOpen = false; Run.explore(); if (run.rooms.some(function (r) { return r.piece; })) n++; } return n / 1500; }`);
  ev('PIECE_CONFIG.chance').forEach((p, i) => ok(Math.abs(ev(`rate(${i})`) - p) < 0.04, i + '방 뒤 ' + p));
  eq(ev('rate(9)'), 1, '그 뒤로는 꼭 나온다');
  eq(ev('run.done = 0; rate(9)'), 0, '첫 방은 전투만');
});

test('조각 방은 후보에 1개, 종류가 보이고 지형이 없다. 바로 앞 종류는 다시 안 나오고, 1마리 전투 전에는 파수꾼이 없다', () => {
  const ev = newRun();
  ok(ev(`[1,2,3,4,5,6,7,8].every(function () { run.rooms = []; run.since = 9; var last = run.pieceLast; Run.explore(); var p = run.rooms.filter(function (r) { return r.piece; });
    return p.length === 1 && p[0].known && !p[0].terrain.length && p[0].piece !== last && p[0].type === (p[0].piece === 'guard' ? 'elite' : 'event'); })`));
  ok(ev(`run.combos.n = 0; var g = 0; for (var i = 0; i < 200; i++) { run.pieceLast = null; if (Run.rollPiece() === 'guard') g++; } g === 0`));
});

test('대가: 값을 치르면 조각 +1과 식량. 지나치면 조각이 없고 다음 탐색에 또 나온다', () => {
  const ev = newRun();
  ev('piece("toll", "pieceGate"); RunEvent.choose(3)');
  eq(ev('[run.pieces, run.inNode, run.pieceOpen]'), [0, null, true]);
  ok(ev('run.rooms = []; Run.explore(); run.rooms.some(function (r) { return r.piece; })'), '또 나온다');
  ev('piece("toll", "pieceGate"); var f = run.food; RunEvent.choose(0)');
  eq(ev('[run.pieces, run.since, run.pieceOpen, run.gold, run.food - f, run.inNode]'), [1, 0, false, 430, ev('PIECE_CONFIG.food'), null]);
  ev('piece("toll", "pieceBlood"); M.forEach(function (m) { m.hp = 2; }); RunEvent.choose(0)');
  eq(ev('[run.pieces, M.length, M[0].hp]'), [2, 2, 1], '피로 내도 죽지 않는다');
  ev('P.inv = [{ key: "hunter", lv: 0 }]; piece("toll", "pieceWall"); RunEvent.choose(0, ["inv:0"])');
  eq(ev('[run.pieces, P.inv.length]'), [3, 0], '정수를 먹인다');
});

test('열쇠: 열쇠가 없으면 그 길은 못 고르고, 있으면 1개를 쓴다. 어느 조각 방이든 값이 없어도 되는 길이 있다', () => {
  const ev = newRun();
  ev('piece("lock", "pieceChest")');
  eq(ev('[RunEvent.why(RunEvent.scene().choices[0]), RunEvent.choose(0)]'), ['열쇠가 없다', null]);
  ev('run.keys = 2; RunEvent.choose(0)');
  eq(ev('[run.keys, run.pieces]'), [1, 1]);
  ok(ev(`run.gold = 0; run.food = 0; run.keys = 0; P.inv = []; M.forEach(function (m) { m.essences = []; });
    PIECE_CONFIG.events.toll.concat(PIECE_CONFIG.events.lock).every(function (k) { return GAME_EVENTS[k].choices.some(function (c) { return !c.leave && !RunEvent.why(c); }); })`), '늘 고를 수 있는 길');
  ok(ev('Object.keys(GAME_EVENTS).every(function (k) { return GAME_EVENTS[k].pool !== "piece" || !RunEvent.can(k, 1); })'), '보통 이벤트방에는 안 나온다');
});

test('파수꾼: 엘리트 전투를 이기면 엘리트 보상과 조각. 열쇠는 전투·이벤트에서 확률로', () => {
  const ev = newRun();
  ev('PIECE_CONFIG.keys.elite = 1; var g = piece("guard"); var st = winNow(Combat.begin(Object.assign({ seed: 1 }, Run.battleSetup(g.id)))); var r = Run.afterBattle(st)');
  eq(ev('[g.type, r.result, run.pieces, run.keys, run.pendingReward.ev.length, !!run.pendingReward.relic]'), ['elite', 'win', 1, 1, 2, true]);
  ev('run.pendingReward = null; PIECE_CONFIG.keys.event = 1; run.rooms = []; var e = Run.addRoom("event", true); e.terrain = []; Run.enter(e.id); RunEvent.start("devArena"); var i = RunEvent.scene().choices.findIndex(function (c) { return c.leave; }); RunEvent.choose(i)');
  eq(ev('run.keys'), 1, '지나치면 열쇠가 없다');
  const n = ev('var c = 0; run.keys = 0; for (var i = 0; i < 3000; i++) Run.rollKey("battle"); run.keys / 3000');
  ok(Math.abs(n - ev('PIECE_CONFIG.keys.battle')) < 0.03, '일반 전투 열쇠 ' + n);
});

test('한 막 길이: 조각 방이 나올 때마다 얻으면 평균 14~16방 (보스 빼고)', () => {
  const ev = newRun();
  const r = ev(`var L = []; for (var i = 0; i < 400; i++) { Run.pieceReset(); run.done = 0; while (!Run.mapDone()) { run.rooms = []; Run.explore(); var p = run.rooms.find(function (x) { return x.piece; }) || run.rooms[0]; if (p.piece) p.got = true; p.terrain = []; run.inNode = p.id; Run.resolve(); } L.push(run.done); } L.sort(function (a, b) { return a - b; }); [L.reduce(function (a, b) { return a + b; }) / 400, L[20], L[380]]`);
  ok(r[0] > 13 && r[0] < 16 && r[1] >= 10 && r[2] <= 18, JSON.stringify(r));
});
