// 이벤트 엔진 + 각인 (구현 42번, content/events.md): 뽑기·반복, 선택지·조건·값, 결과 종류, 도박, 장면, 이벤트 전투, 각인의 지속과 효과
'use strict';
const { load, test, eq, ok } = require('../lib');

// 런 하나 + 이벤트방에 들어가기. key = 시험 이벤트 (없으면 풀에서)
function newRun(seed) {
  const ev = load();
  ev(`Run.create(${seed || 4}); Party.recruit(run.party); run.gold = 500; run.food = 20; var M = run.party.members;
      function room(key) { if (!key) Object.keys(GAME_EVENTS).forEach(function (k) { if (!GAME_EVENTS[k].dev && k.length > 1) RunEvent.ev().seen[k] = 9; }); run.rooms = []; var nd = Run.addRoom("event", true); Run.enter(nd.id); if (key) nd.event = null; return RunEvent.start(key); }`);
  return ev;
}

test('풀: 개발용 이벤트는 나오지 않는다. 풀이 비면 빈 방 (식량 +1, 방이 끝난다)', () => {
  const ev = newRun();
  eq(ev('room().key'), null);
  eq(ev('[Run.passEvent(), run.food, run.inNode]'), [true, 20 - 3 + 1, null], '들어갈 때 3명이 먹고, 지나가면 +1');
});

test('등장 규칙: 한 번 나오면 다시 안 나온다, 반복 이벤트는 횟수까지·바로 앞과 다르게, 조건이 맞아야 한다, 막 고유는 그 막만', () => {
  const ev = newRun();
  ev(`GAME_EVENTS.a = { name: "a", pool: "common", text: "", choices: [] }; GAME_EVENTS.r = { name: "r", pool: "common", repeat: 2, text: "", choices: [] };
      GAME_EVENTS.b = { name: "b", pool: 2, text: "", choices: [] }; GAME_EVENTS.n = { name: "n", pool: "common", need: { members: 4 }, text: "", choices: [] };`);
  eq(ev('[RunEvent.can("a", 1), RunEvent.can("b", 1), RunEvent.can("b", 2), RunEvent.can("n", 1)]'), [true, false, true, false]);
  ev('RunEvent.ev().seen.a = 1'); eq(ev('RunEvent.can("a", 1)'), false);
  ev('RunEvent.ev().seen.r = 1; RunEvent.ev().last = "r"'); eq(ev('RunEvent.can("r", 1)'), false, '바로 앞과 같다');
  ev('RunEvent.ev().last = "a"'); eq(ev('RunEvent.can("r", 1)'), true);
  ev('RunEvent.ev().seen.r = 2'); eq(ev('RunEvent.can("r", 1)'), false, '횟수를 다 썼다');
  eq(ev('[RunEvent.weight(GAME_EVENTS.a), RunEvent.weight(GAME_EVENTS.r), RunEvent.weight(GAME_EVENTS.b)]'), [1, 1.5, 1.5]);
  ev('delete GAME_EVENTS.b; delete GAME_EVENTS.n; delete RunEvent.ev().seen.a; RunEvent.ev().last = null; var e = room()');
  eq(ev('[e.key, RunEvent.ev().seen.a]'), ['a', 1], '들어가면 나온 것으로 센다');
});

test('선택지: 값(골드·식량)이 모자라거나 조건이 안 되면 고를 수 없다. 대원 고르기, 최대 체력·각인, 떠난다', () => {
  const ev = newRun();
  ev('PIECE_CONFIG.keys.event = 0'); // 열쇠 줄은 빼고 본다
  ev('room("devShrine"); run.gold = 50');
  eq(ev('RunEvent.why(RunEvent.scene().choices[1])'), '골드가 모자라다');
  eq(ev('RunEvent.choose(1, M[0].key)'), null);
  eq(ev('RunEvent.choose(0)'), null, '대원을 고르지 않았다');
  ev('var hp0 = M[0].maxHp; var o = RunEvent.choose(0, M[0].key)');
  eq(ev('[M[0].maxHp, M[0].marks[0].key, M[0].marks[0].left, o.done, run.inNode, o.lines.length]'), [ev('hp0 - 10'), 'keenWill', 3, true, null, 2]);
  ev('room("devShrine")'); eq(ev('RunEvent.choose(3).done && run.inNode === null'), true, '떠난다');
  ev('room("devPit"); M.splice(1)');
  eq(ev('[RunEvent.why(RunEvent.scene().choices[2]), RunEvent.scene().choices.some(function (c) { return c.leave; })]'), ['조건이 맞지 않는다', false], '함정형: 떠난다가 없다');
  ev('run.food = 5; RunEvent.choose(0)'); eq(ev('run.food'), 2);
});

test('도박은 결과 중 하나 (숨김). 피해로는 죽지 않는다 (체력 1). 결과 글이 나온다', () => {
  const ev = newRun(7);
  const r = ev(`var gold = 0, hurt = 0; for (var i = 0; i < 40; i++) { room("devShrine"); M.forEach(function (m) { m.hp = 3; }); var g0 = run.gold; var o = RunEvent.choose(2);
      if (run.gold > g0) gold++; else hurt++; if (M.some(function (m) { return m.hp < 1; })) throw new Error("죽었다"); M.forEach(function (m) { m.marks = []; }); } [gold, hurt]`);
  ok(r[0] > 5 && r[1] > 5, '두 결과 모두 나온다: ' + r);
  ok(ev('M.every(function (m) { return m.hp >= 1; })'));
});

test('이벤트 전투: 이번 막 2마리 풀, 이기면 일반 전투 보상 + 더하는 결과, 다음 장면으로 이어진다 → 정수 고르기·장비·방 끝', () => {
  const ev = newRun();
  ev('PIECE_CONFIG.keys.battle = 0'); // 열쇠 줄은 빼고 본다
  ev('room("devArena"); var o = RunEvent.choose(0); var s = RunEvent.battleSetup()');
  eq(ev('[!!o.battle, run.inNode !== null, s.enemies.length]'), [true, true, 2]);
  ok(ev('GAME_ENCOUNTERS[1].two.some(function (c) { return c.enemies.join() === s.enemies.map(function (e) { return e.key; }).join(); })'));
  ev('var t = Run.write(); Run.read(t)'); eq(ev('RunEvent.battleSetup().enemies.map(function (e) { return e.key; }).join() === s.enemies.map(function (e) { return e.key; }).join()'), true, '이어하기에도 같은 조합');
  ev(`var st = Combat.begin(Object.assign({ seed: 3 }, RunEvent.battleSetup())); st.enemies.forEach(function (e) { e.hp = 0; }); Combat.result(st); var g0 = run.gold; var r = Run.afterBattle(st)`);
  eq(ev('[r.result, run.inNode !== null, RunEvent.node().event.page, run.pendingReward.choices.length, run.pendingReward.ev[0]]'), ['win', true, 'won', 3, '골드 +40']);
  ev('run.pendingReward = null; var g = run.party.gear.length; var o2 = RunEvent.choose(0)');
  eq(ev('[run.party.gear.length - g, run.pendingReward.src, run.pendingReward.choices.length, run.inNode]'), [1, 'event', 3, null]);
});

test('각인: 대원당 4개, 같은 각인은 더 긴 지속만, 최대 체력은 붙일 때 바뀌고 사라질 때 되돌린다, 전투마다 -1, 막 끝 각인은 다음 막에 사라진다', () => {
  const ev = newRun();
  ev('var m = M[0]; m.hp = 100; Mark.add(m, "frailty", 2)'); eq(ev('[m.maxHp, m.hp]'), [85, 85]);
  ev('Mark.add(m, "keenWill", "act"); Mark.add(m, "keenWill", 2)'); eq(ev('m.marks[1].left'), 'act', '짧은 쪽은 무시');
  ev('Mark.add(m, "dimEyes", 1); Mark.add(m, "plague", "perm")'); eq(ev('[Mark.add(m, "steelSkin", 3), m.marks.length]'), [false, 4]);
  ev('Mark.afterBattle(run.party)'); eq(ev('[m.marks.length, m.maxHp]'), [3, 85], '흐린 눈(1전투)이 끝났다');
  ev('Mark.afterBattle(run.party)'); eq(ev('[m.marks.length, m.maxHp, m.hp]'), [2, 100, 85], '쇠약이 끝나 최대 체력을 되돌린다');
  ev('Mark.actEnd(run.party)'); eq(ev('m.marks.map(function (x) { return x.key; })'), ['plague']);
  ev('m.marks = []; m.hp = 10; Mark.add(m, "frailty", 1)'); eq(ev('[m.maxHp, m.hp]'), [85, 10]);
});

test('저장에 지워진 각인(피의 가호)이 남아 있으면 읽을 때 떼고 최대 체력을 되돌린다', () => {
  const ev = newRun();
  ev('var m = M[0]; m.maxHp = 115; m.hp = 115; m.marks = [{ key: "bloodWard", left: 2, hp: 15 }, { key: "keenWill", left: 2 }]; var t = Run.write(); Run.read(t); m = run.party.members[0]');
  eq(ev('[m.maxHp, m.hp, m.marks.map(function (x) { return x.key; }).join()]'), [100, 100, 'keenWill']);
});

test('각인 효과: 받는·주는 피해, 받는 회복, 전투 시작 방어막·중독, 첫 턴 손패, 식량(허기), 탐색(길잡이)', () => {
  const ev = newRun();
  ev(`M[0].title = M[1].title = "시험"; M[0].marks = [{ key: "steelSkin", left: 3 }, { key: "keenWill", left: 3 }, { key: "company", left: 3 }, { key: "clearMind", left: 3 }];
      M[1].marks = [{ key: "graveGrudge", left: 3 }, { key: "dryWound", left: 3 }, { key: "plague", left: 3 }];
      var st = Combat.begin({ seed: 2, allies: Party.battleAllies(run.party), enemies: [{ key: "ghoul" }] }); var A = st.allies[0], B = st.allies[1], E = st.enemies[0];`);
  eq(ev('[A.shield, B.status.poison, st.hand.length]'), [15, 3, 6]);
  eq(ev('[Fx.pct(E, A, "dmg"), Fx.pct(E, B, "dmg"), Fx.pct(A, E, "dmg")]'), [-10, 10, 10]);
  eq(ev('[Fx.healIn(B, 20), Fx.healIn(A, 20)]'), [10, 20]);
  ev('M[1].marks = [{ key: "dimEyes", left: 3 }]; M[0].marks = []; var st2 = Combat.begin({ seed: 2, allies: Party.battleAllies(run.party), enemies: [{ key: "ghoul" }] })');
  eq(ev('st2.hand.length'), 4);
  ev('M[1].marks = [{ key: "hungerMark", left: 3 }]; run.food = 10; Run.eat()'); eq(ev('run.food'), 6, '3명 + 허기 1');
  ev('var won = { over: "win", gold: 0, food: run.food, allies: M.map(function (m) { return { key: m.key, hp: m.hp }; }), enemies: [] }; run.rooms = []; run.inNode = Run.addRoom("battle", true).id; Run.afterBattle(won)');
  eq(ev('M[1].marks[0].left'), 2, '전투를 마치면 -1');
  ev('M[0].marks = [{ key: "pathfinder", left: "act" }]'); eq(ev('Mark.partySum(run.party, "scout")'), 25);
});
