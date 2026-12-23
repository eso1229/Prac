// 공통 이벤트 1~11 (구현 43번, content/events-common.md): 정수·장비 고르기, 강화(확정·60%), 정수 잃고 한 등급 높은 정수, 장비 고르기 장면, 연전, 마을 표시
'use strict';
const { load, test, eq, ok } = require('../lib');

function newRun(seed) {
  const ev = load();
  ev(`Run.create(${seed || 4}); Party.recruit(run.party); run.gold = 500; run.food = 20; var M = run.party.members, P = run.party;
      function room(key) { run.rooms = []; var nd = Run.addRoom("event", true); Run.enter(nd.id); nd.event = null; return RunEvent.start(key); }
      function sc() { return RunEvent.scene(); }`);
  return ev;
}

test('화덕: 강화할 정수·장비가 없으면 나오지 않는다. 고른 정수를 벼린다 (성공하면 +1)', () => {
  const ev = newRun();
  eq(ev('RunEvent.can("forge", 1)'), false, '벼릴 것이 없다');
  ev('Party.equipNew(P, M[0].key, "wanderSoldier"); Party.equipNew(P, M[0].key, Object.keys(GAME_ESSENCES).find(function (k) { return !ESSENCE_UP[k]; }))');
  eq(ev('RunEvent.can("forge", 1)'), true);
  ev('room("forge")');
  eq(ev('RunEvent.targets(sc().choices[0].pick).map(function (x) { return x.e.key; })'), ['wanderSoldier'], '몬스터 정수는 후보에 없다');
  eq(ev('RunEvent.why(sc().choices[1])'), '고를 수 있는 대상이 없다', '장비가 없다');
  eq(ev('RunEvent.choose(0, ["m:" + M[0].key + ":1"])'), null, '후보가 아닌 정수');
  ev('var o = RunEvent.choose(0, ["m:" + M[0].key + ":0"])');
  ok(ev('o.done && (M[0].essences[0].lv === 1) === /성공/.test(o.lines[0])'), ev('o.lines.join("|")'));
});

test('무료 강화: 성공 약 60%, 실패의 약 30%는 그 대원에게 저주 마른 상처 2전투', () => {
  const ev = newRun();
  const r = ev(`var okN = 0, curse = 0, m = { key: "x", marks: [], maxHp: 100, hp: 100, name: "x" }, L = [];
    for (var i = 0; i < 2000; i++) { m.marks = []; if (RunEvent.tryUp({ e: { lv: 0 }, m: m }, false, L, function () {}, "정수")) okN++; else if (m.marks.length) curse++; }
    [okN, curse, m.marks.length ? 0 : 1]`);
  ok(r[0] > 1100 && r[0] < 1300, '성공 ' + r[0]);
  ok(r[1] > 160 && r[1] < 320, '저주 ' + r[1]);
});

test('피의 제단: 강화할 정수가 있는 대원만 고른다. 최대 체력 -10%, 그 대원 정수 1개 강화 확정, 날 선 의지', () => {
  const ev = newRun();
  ev('Party.equipNew(P, M[1].key, "hunter"); room("bloodAltar")');
  eq(ev('RunEvent.choose(0, M[0].key)'), null, '정수가 없는 대원');
  ev('var hp0 = M[1].maxHp, o = RunEvent.choose(0, M[1].key)');
  eq(ev('[M[1].maxHp, M[1].essences[0].lv, M[1].marks[0].key, o.done]'), [ev('hp0 - 10'), 1, 'keenWill', true]);
});

test('망자의 거래상: 무작위 정수를 잃고 한 등급 높은 공용 정수 + 골드 40. 레전더리를 잃으면 레전더리 + 골드 120. 골드를 내면 고른다', () => {
  const ev = newRun();
  ev('Party.gain(P, "hunter"); room("deadTrader"); var g0 = run.gold, o = RunEvent.choose(0)');
  eq(ev('[P.inv.length, GAME_ESSENCES[P.inv[0].key].grade, run.gold - g0]'), [1, 'rare', 40]);
  ev('P.inv = [{ key: "oldCommander", lv: 0 }]; room("deadTrader"); g0 = run.gold; RunEvent.choose(0)');
  eq(ev('[GAME_ESSENCES[P.inv[0].key].grade, run.gold - g0]'), ['legend', 120]);
  ev('P.inv = [{ key: "hunter", lv: 0 }, { key: "bloodKnight", lv: 0 }]; room("deadTrader"); g0 = run.gold; o = RunEvent.choose(1, ["inv:1"])');
  eq(ev('[P.inv.map(function (e) { return GAME_ESSENCES[e.key].grade; }).sort(), g0 - run.gold]'), [['common', 'legend'], 10], '피의 기사(에픽)를 골라 잃음, 50 내고 40 받음');
});

test('정수의 메아리: 보유 2개를 섞으면 높은 쪽보다 한 등급 높은 정수. 하나를 바치면 다음 장면에서 장착 정수를 골라 강화 확정', () => {
  const ev = newRun();
  ev('P.inv = [{ key: "hunter", lv: 0 }, { key: "giant", lv: 0 }, { key: "thief", lv: 0 }]; room("essEcho")');
  eq(ev('RunEvent.choose(0, ["inv:0"])'), null, '2개를 골라야 한다');
  ev('RunEvent.choose(0, ["inv:0", "inv:1"])');
  eq(ev('[P.inv.length, P.inv[0].key, GAME_ESSENCES[P.inv[1].key].grade]'), [2, 'thief', 'epic']);
  ev('room("essEcho")');
  eq(ev('RunEvent.why(sc().choices[1])'), '조건이 맞지 않는다', '강화할 장착 정수가 없다');
  ev('Party.equipNew(P, M[0].key, "pilgrim"); var o = RunEvent.choose(1, ["inv:0"])');
  eq(ev('[o.next, P.inv.length, sc().choices.length, sc().choices.some(function (c) { return c.leave; })]'), [true, 1, 1, false]);
  ev('o = RunEvent.choose(0, ["m:" + M[0].key + ":0"])');
  eq(ev('[M[0].essences[0].lv, o.done]'), [1, true]);
});

test('잊힌 무기고: 장비 3개 중 1개를 고르는 장면 (이어하기에도 같은 3개), 식량 2로 3개 모두', () => {
  const ev = newRun();
  ev('room("armory"); var o = RunEvent.choose(0)');
  eq(ev('[o.next, sc().choices.length, !!sc().choices[0].gearKey, sc().choices.some(function (c) { return c.leave; })]'), [true, 3, true, false]);
  ev('var keys = RunEvent.node().event.offer.keys.slice(); var txt = Run.write(); Run.read(txt); P = run.party; M = P.members');
  eq(ev('RunEvent.node().event.offer.keys'), ev('keys'));
  ev('o = RunEvent.choose(1)');
  eq(ev('[o.done, P.gear.length, P.gear[0].key === keys[1]]'), [true, 1, true]);
  ev('room("armory"); RunEvent.choose(1)');
  eq(ev('P.gear.length'), 4);
});

test('화덕 장비: 고른 장비 강화 / 사슬의 투기장: 1승 뒤 그만두거나 3마리 전투 (이기면 몬스터 정수 + 골드 60, 깨끗한 2승이면 투기장의 정수)', () => {
  const ev = newRun();
  ev('Gear.gain(P, Object.keys(GAME_EQUIPMENT)[0], 0, 1); room("forge")');
  eq(ev('RunEvent.targets(sc().choices[1].pick).length'), 1);
  ev('var o = RunEvent.choose(1, ["inv:0"])');
  ok(ev('(P.gear[0].lv === 1) === /성공/.test(o.lines[0])'));
  ev('room("chainArena"); o = RunEvent.choose(0); var n = RunEvent.node(), w = RunEvent.battleWon(n)');
  eq(ev('[o.battle.pool, w.keep, n.event.page, sc().choices.length]'), ['two', true, 'won1', 2]);
  ev('o = RunEvent.choose(1)');
  eq(ev('[o.battle.pool, n.event.battle.pool, n.event.battle.fx.length]'), ['three', 'three', 3]);
  ev('var inv0 = P.inv.length, g0 = run.gold; w = RunEvent.battleWon(n, { halfDown: false })');
  eq(ev('[w.keep, P.inv.length - inv0, run.gold - g0, !!GAME_ENEMIES[P.inv[inv0].key], P.inv[inv0 + 1].key]'), [false, 2, 60, true, 'arena'], '아무도 50% 아래로 안 내려감: 투기장의 정수');
  ev('RunEvent.ev().got = {}; room("chainArena"); RunEvent.choose(0); n = RunEvent.node(); RunEvent.battleWon(n, { halfDown: true }); RunEvent.choose(1); inv0 = P.inv.length; RunEvent.battleWon(n, { halfDown: false })');
  eq(ev('[P.inv.length - inv0, P.inv.some(function (e, i) { return i >= inv0 && e.key === "arena"; })]'), [1, false], '첫 전투에서 내려갔다');
});

test('굶주린 순례자들: 나눠 주면 다음 마을 표시 / 깨진 거울: 같은 대원에게 쇠약과 날 선 의지 / 셋 다 떠날 수 없다', () => {
  const ev = newRun();
  ev('room("starvingPilgrims"); RunEvent.choose(0, M[2].key)');
  eq(ev('[RunEvent.ev().town.tavernCut, M[2].marks[0].key, M[2].marks[0].left]'), [30, 'clearMind', 'act']);
  ev('room("starvingPilgrims"); RunEvent.choose(1); var hm = M.filter(function (m) { return Mark.list(m).some(function (x) { return x.key === "hungerMark" && x.left === 3; }); }).length');
  eq(ev('[RunEvent.num("scout"), hm]'), [20, 1], '쫓아내면 순례길 지도(멀리 보일 확률 +20%p)와 허기 3전투');
  ev('room("brokenMirror"); RunEvent.choose(1); var who = M.filter(function (m) { return Mark.list(m).some(function (x) { return x.key === "frailty"; }); })');
  eq(ev('[who.length, who[0].marks.some(function (x) { return x.key === "keenWill"; })]'), [1, true]);
  eq(ev('["brokenMirror", "plaguePit", "starvingPilgrims"].map(function (k) { return GAME_EVENTS[k].choices.some(function (c) { return c.leave; }); })'), [false, false, false]);
});

test('떠난다: 싸움·정수 상실·도박뿐인 이벤트와 조각 방에만 있다. 가진 것이 없어도 어느 이벤트든 고를 수 있는 선택지가 있다', () => {
  const ev = newRun();
  eq(ev('Object.keys(GAME_EVENTS).filter(function (k) { var d = GAME_EVENTS[k]; return !d.dev && d.pool !== "piece" && d.choices.some(function (c) { return c.leave; }); }).sort()'),
    ['chainArena', 'confessional', 'essHunter', 'penanceWhip', 'pyre', 'skullGambler']);
  ev('run.gold = 0; run.food = 0; run.keys = 0; P.inv = []; M.forEach(function (m) { m.essences = []; }); room("bloodAltar")');
  eq(ev('sc().choices.map(function (c) { return !!RunEvent.why(c); })'), [true, true, false], '모두 막히면 떠나는 선택지가 붙는다');
  eq(ev('[RunEvent.choose(2).done, run.inNode]'), [true, null]);
  eq(ev(`Object.keys(GAME_EVENTS).filter(function (k) { room(k); var a = sc(); return !a.choices.some(function (c) { return !RunEvent.why(c); }); })`), []);
  ev('run.gold = 60; room("bloodAltar")');
  eq(ev('sc().choices.some(function (c) { return c.leave; })'), false, '고를 수 있는 것이 있으면 떠날 수 없다');
});
