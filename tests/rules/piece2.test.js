// 장면이 이어지는 조각 방 이벤트 (2026-12-23, data/pieces2.js): 갇히지 않기, 이득만 챙기고 나가지 않기, 기억이 이어지기
'use strict';
const { load, test, eq, ok } = require('../lib');

function newRun(seed) {
  const ev = load();
  ev(`Run.create(${seed || 5}); run.done = 5; run.combos = { act: 1, last: null, seen: [], n: 3 }; run.gold = 500; run.food = 15; run.keys = 2; var P = run.party, M = P.members;
    function piece(key, page) { run.rooms = []; run.inNode = null; var r = Run.makePiece(Run.addRoom('battle', true), 'toll'); r.pieceEv = key; Run.enter(r.id); RunEvent.start(); if (page) r.event.page = page; return r; }
    function labels() { return RunEvent.scene().choices.map(function (c) { return c.label; }); }
    function at(l) { var i = labels().indexOf(l); if (i < 0) throw new Error('선택지 없음 ' + l + ' / ' + labels()); return i; }
    function winNow(s) { s.enemies.forEach(function (e) { e.hp = 0; }); Combat.result(s); return s; }
    function luck(label, i) { RunEvent.scene().choices[at(label)].roll.forEach(function (r, j) { r.w = j === i ? 1 : 0; }); }
    var PIECES = Object.keys(GAME_EVENTS).filter(function (k) { return GAME_EVENTS[k].pool === 'piece'; });`);
  return ev;
}

test('조각 방 이벤트 13개: 어느 장면에서든 골드·식량·열쇠·정수 없이 고를 수 있고, 떠나는 것은 시작하는 장면에서만 된다', () => {
  const ev = newRun();
  eq(ev('PIECES.length'), 13);
  eq(ev('PIECES.filter(function (k) { return PIECE_CONFIG.events.toll.concat(PIECE_CONFIG.events.lock).indexOf(k) < 0; })'), ['pieceDebt'], '빚 독촉만 따로 온다');
  eq(ev(`run.gold = 0; run.food = 0; run.keys = 0; P.inv = []; M.forEach(function (m) { m.essences = []; }); var bad = [];
    PIECES.forEach(function (k) { var d = GAME_EVENTS[k], st = (d.starts || []).map(function (s) { return s.page; });
      [null].concat(Object.keys(d.pages || {})).forEach(function (p) { piece(k, p); var C = RunEvent.scene().choices;
        if (!C.some(function (c) { return !c.leave && !RunEvent.why(c); })) bad.push(k + '/' + p + ' 길 없음');
        if (p && st.indexOf(p) < 0 && C.some(function (c) { return c.leave; })) bad.push(k + '/' + p + ' 떠나기');
        if (C.filter(function (c) { return !c.leave; }).length > 4 || C.length > 5) bad.push(k + '/' + p + ' 선택지 ' + C.length); }); }); bad`), []);
});

test('조각 방 이벤트: 아무렇게나 골라도(1000번) 12번 안에 끝난다. 떠나지 않았으면 늘 조각을 얻고, 죽는 대원은 없다', () => {
  const ev = newRun();
  const r = ev(`var bad = [], seen = {}; for (var i = 0; i < 1000; i++) { var k = PIECES[i % PIECES.length]; run.gold = i % 3 ? 300 : 0; run.food = 15; run.keys = i % 2; run.pieces = i % 4; run.over = null; run.act = 1; run.pendingReward = null;
      if (run.ev) run.ev.mem = {}; if (i % 5 === 1) RunEvent.apply({ op: 'mem', key: 'soldier', v: i % 2 ? 'kind' : 'cruel' }, { out: { lines: [] } });
      M.forEach(function (m) { m.hp = Math.max(1, Math.min(m.hp, 40)); }); var n = piece(k), left = false, g = 0; if (i % 2) run.food = 0; // 들어온 뒤에 비운다 (굶주림 피해와 섞이지 않게)
     
      for (; g < 12 && run.inNode; g++) { var C = RunEvent.scene().choices, o = C.map(function (c, j) { return j; }).filter(function (j) { return !RunEvent.why(C[j]); }), j = Rng.pick(run.rng, o), c = C[j], sel;
        seen[k + '/' + (n.event.page || '')] = 1;
        sel = c.pick === 'member' ? Rng.pick(run.rng, M.filter(function (m) { return RunEvent.memberOk(c, m); })).key : c.pick ? RunEvent.targets(c.pick).slice(0, c.pick.n || 1).map(function (x) { return x.ref; }) : undefined;
        left = left || !!c.leave; var out = RunEvent.choose(j, sel); if (/[{}]|undefined|NaN/.test(out.text + out.lines.join())) bad.push(k + ' 글 ' + out.text);
        if (out.battle) Run.afterBattle(winNow(Combat.begin(Object.assign({ seed: 1 }, RunEvent.battleSetup())))); }
      if (run.inNode) { bad.push(k + ' 안 끝남'); run.inNode = null; } else if (!!n.got === left) bad.push(k + ' 조각 ' + n.got + ' 떠남 ' + left);
      if (M.length !== 2 || M.some(function (m) { return m.hp < 1; })) bad.push(k + ' 대원'); }
    [bad, PIECES.reduce(function (a, k) { return a.concat([''].concat(Object.keys(GAME_EVENTS[k].pages || {})).map(function (p) { return k + '/' + p; })); }, []).filter(function (x) { return !seen[x]; })]`);
  eq(r, [[], []], '모든 장면에 가 봤다');
});

test('조각 방 이벤트는 이번 원정에 덜 나온 것부터 나온다: 잠긴 방 5번이면 5개가 모두 다르다', () => {
  const ev = newRun();
  eq(ev('var L = []; for (var i = 0; i < 5; i++) L.push(Run.pickPieceEvent("lock")); L.slice().sort().join() === PIECE_CONFIG.events.lock.slice().sort().join()'), true);
});

test('외상 장부: 외상을 지면 다음 조각 방에 서기가 와 있고, 갚으면 사라진다. 마지막 조각이면 외상을 못 한다', () => {
  const ev = newRun();
  ev('piece("pieceClerk"); RunEvent.choose(at("이름을 적고 외상으로 한다"))');
  eq(ev('[run.pieces, run.gold, RunEvent.mem("debt")]'), [1, 500, true]);
  ok(ev('var g = 0; for (var i = 0; i < 200; i++) { run.pieceLast = null; if (Run.rollPiece() === "guard") g++; } g === 0'), '빚이 있으면 파수꾼 대신 서기를 만날 방');
  ev('var t = Run.write(); Run.read(t); P = run.party; M = P.members; piece("pieceChest")');
  eq(ev('RunEvent.node().event.key'), 'pieceDebt', '저장해도 남는다');
  ev('RunEvent.choose(at("못 본 척 돌아선다")); piece("pieceGate")');
  eq(ev('RunEvent.node().event.key'), 'pieceDebt', '피해도 또 온다');
  ev('RunEvent.choose(at("장부를 불태운다")); Run.afterBattle(winNow(Combat.begin(Object.assign({ seed: 1 }, RunEvent.battleSetup()))))');
  eq(ev('[run.pieces, RunEvent.mem("debt") === undefined, run.inNode]'), [2, true, null], '이기면 빚이 사라지고 조각');
  ev('run.pendingReward = null; run.pieces = Run.need() - 1; piece("pieceClerk")');
  eq(ev('[labels().indexOf("이름을 적고 외상으로 한다"), labels().indexOf("장부를 빼앗아 덮는다") >= 0]'), [-1, true]);
});

test('탈영병: 도와주면 안에서 잠긴 방에서 갚고, 빼앗으면 그 방에서 활을 겨눈다. 끝난 뒤에는 보통 방으로', () => {
  const ev = newRun();
  ev('piece("pieceSoldier"); RunEvent.choose(at("빵을 내밀고 곁에 앉는다")); var c0 = Run.chase().left; RunEvent.choose(at("나가는 길을 그려 준다"))');
  eq(ev('[run.pieces, RunEvent.mem("soldier"), c0 - Run.chase().left]'), [1, 'kind', 2], '뒤쫓는 것이 2방 빨리 깨어난다');
  eq(ev('Run.pickPieceEvent("lock")'), 'pieceInside', '이어지는 이벤트가 먼저');
  ev('piece("pieceInside")');
  eq(ev('RunEvent.node().event.page'), 'friend');
  ev('RunEvent.choose(at("장비를 받는다"))');
  eq(ev('[RunEvent.mem("soldier"), run.pieces]'), ['done', 2]);
  ev('piece("pieceInside")'); eq(ev('RunEvent.node().event.page'), null);
  ev('RunEvent.choose(at("돌아선다")); piece("pieceSoldier"); RunEvent.choose(at("칼을 쳐 내고 빼앗는다")); piece("pieceInside")');
  eq(ev('RunEvent.node().event.page'), 'grudge');
});

test('세 개의 손잡이: 맞는 손잡이는 글마다 다르고, 틀린 손잡이는 다치고 사라진다', () => {
  const ev = newRun();
  eq(ev(`["bell", "spade", "veil"].map(function (p) { piece("pieceLevers", p); return RunEvent.scene().choices.filter(function (c) { return c.fx.some(function (f) { return f.op === "piece"; }); }).map(function (c) { return c.label === LEVERS[p]; }).join(); })`), ['true', 'true', 'true']);
  ev('piece("pieceLevers"); RunEvent.choose(at("글을 읽고 손잡이를 고른다")); RunEvent.node().event.page = "bell"; var h = M[0].hp; RunEvent.choose(at(LEVERS.spade))');
  eq(ev('[labels().length, M[0].hp < h, run.pieces, RunEvent.node().event.page]'), [2, true, 0, 'bell']);
  ev('RunEvent.choose(at(LEVERS.bell))'); eq(ev('[run.pieces, run.inNode]'), [1, null]);
});

test('가라앉은 서고: 들어간 대원이 뒤 장면까지 이어지고, 깊이 갈수록 얻거나 다친다. 조각은 어느 쪽이든', () => {
  const ev = newRun();
  ev('var who = M[1]; piece("pieceLibrary"); RunEvent.choose(0, who.key); luck("함까지 내려간다", 0); RunEvent.choose(at("함까지 내려간다"))');
  eq(ev('[RunEvent.node().event.page, RunEvent.chosen() === who]'), ['deep', true]);
  ev('var a = M[0].hp, b = who.hp; luck("상자까지 집는다", 1); var o = RunEvent.choose(at("상자까지 집는다"))');
  eq(ev('[M[0].hp === a, who.hp < b, o.text.indexOf(Party.fullName(who)) >= 0, run.pieces, who.marks.some(function (x) { return x.key === "dryWound"; })]'), [true, true, true, 1, true]);
});

test('능력치·정수 조건: 장비까지 더한 값이 모자라면 못 고르고, 도둑의 정수가 없으면 자물쇠 따기가 안 보인다', () => {
  const ev = newRun();
  ev('piece("pieceClerk"); M.forEach(function (m) { m.mag = 10; }); var i = at("장부의 숫자를 고쳐 쓴다")');
  eq(ev('!!RunEvent.why(RunEvent.scene().choices[i])'), true);
  eq(ev('M[0].mag = 14; [RunEvent.why(RunEvent.scene().choices[i]), RunEvent.choose(i, M[1].key), !!RunEvent.choose(i, M[0].key), run.pieces]'), [null, null, true, 1]);
  ev('M.forEach(function (m) { m.essences = []; }); piece("pieceSleeper")');
  eq(ev('labels().indexOf("손끝으로 자물쇠를 딴다")'), -1);
  ev('M[1].essences = [{ key: "thief", lv: 0 }]; var g = run.gold; RunEvent.choose(at("손끝으로 자물쇠를 딴다"), M[1].key)');
  eq(ev('[run.pieces, run.gold - g]'), [2, 40]);
});
