// 지도 조각 (2026-12-22): 조각 방의 자리와 종류, 대가·열쇠·파수꾼, 지나치기, 열쇠
const { load, test, eq, ok } = require('../lib');

function newRun(seed) {
  const ev = load();
  ev(`Run.create(${seed || 5}); run.done = 5; run.combos = { act: 1, last: null, seen: [], n: 3 }; run.gold = 500; run.food = 20; var P = run.party, M = P.members;
    function piece(kind, key) { run.rooms = []; var r = Run.makePiece(Run.addRoom('battle', true), kind); if (key) r.pieceEv = key; Run.enter(r.id); RunEvent.start(); return r; }
    function winNow(s) { s.enemies.forEach(function (e) { e.hp = 0; }); Combat.result(s); return s; }`);
  return ev;
}

test('조각 방 4개는 지도를 만들 때 자리가 정해지고, 종류는 가까이 가야 정해진다 (지형 없음, 앞과 다른 종류, 1마리 전투 전에는 파수꾼 없음)', () => {
  const ev = newRun();
  ev('Run.explore(); var G = run.map.cells.filter(function (c) { return c.goal === "piece"; })');
  eq(ev('[G.length, G.every(function (c) { return !c.known && !c.piece; })]'), [4, true]);
  ok(ev(`G.every(function (c) { var last = run.pieceLast; Run.seeRoom(c); return c.known && !c.terrain.length && c.piece !== last && c.type === (c.piece === 'guard' ? 'elite' : 'event'); })`));
  ok(ev(`run.combos.n = 0; var g = 0; for (var i = 0; i < 200; i++) { run.pieceLast = null; if (Run.rollPiece() === 'guard') g++; } g === 0`));
});

test('대가: 값을 치르면 조각 +1과 식량. 지나치면 조각이 없고 방은 지도에 남는다', () => {
  const ev = newRun();
  ev('piece("toll", "pieceGate"); RunEvent.choose(3)');
  eq(ev('[run.pieces, run.inNode]'), [0, null]);
  ev('run.rooms = []; Run.explore(); var c = Run.makePiece(run.rooms[0], "toll"); c.goal = "piece"; c.pieceEv = "pieceGate"; var at = run.map.at; Run.enter(c.id); RunEvent.start(); RunEvent.choose(3); Run.explore()');
  eq(ev('[run.map.at === at, !c.done, run.rooms.indexOf(c) >= 0, c.event]'), [true, true, true, null], '지나친 조각 방은 지도에 남는다');
  ev('piece("toll", "pieceGate"); var f = run.food; RunEvent.choose(0)');
  eq(ev('[run.pieces, run.gold, run.food - f, run.inNode]'), [1, 430, ev('PIECE_CONFIG.food'), null]);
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
