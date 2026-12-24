// 레벨과 혼불 (content/growth.md): 얻기, 태우기, 레벨 올리기, 정수 칸, 원정대 성장(손패·행동력), 매물, 옛 저장
'use strict';
const { load, test, eq, ok } = require('../lib');

function fresh(seed) {
  const ev = load();
  ev(`Run.create(${seed || 5}); var P = run.party, M = P.members, C = LEVEL_CONFIG;`);
  return ev;
}

test('시작: 레벨 1, 정수 칸 3개, 혼불 0. 레벨마다 정수 칸이 줄지 않고 최대 레벨 8은 6칸', () => {
  const ev = fresh();
  eq(ev('[M.map(Level.of).join(), Level.slots(M[0]), P.soul, P.ups]'), ['1,1', 3, 0, 0]);
  ok(ev('C.slots.every(function (x, i, L) { return i === 0 || x >= L[i - 1]; })'));
  eq(ev('[C.slots.length, C.cost.length, C.slots[C.slots.length - 1]]'), [8, 7, 6]);
});

test('레벨 올리기: 혼불을 내고 체력·고른 능력치·정수 칸이 늘어난다. 모자라면 안 된다', () => {
  const ev = fresh();
  ev('var m = M[0], b = { hp: m.hp, max: m.maxHp, atk: m.atk, mag: m.mag }; P.soul = C.cost[0] - 1');
  eq(ev('Level.up(P, m.key, "atk")'), false);
  ev('P.soul = C.cost[0] + 1');
  eq(ev('[Level.up(P, m.key, "hp"), Level.up(P, "없음", "atk"), P.soul === C.cost[0] + 1]'), [false, false, true], '없는 능력치·대원은 거절');
  eq(ev('[Level.up(P, m.key, "atk"), P.soul, P.ups, m.lv, m.maxHp - b.max, m.hp - b.hp, m.atk - b.atk, m.mag - b.mag, Level.slots(m)]'), [true, 1, 1, 2, 8, 8, 2, 0, 4]);
  ev('P.soul = 999; for (var i = 0; i < 9; i++) Level.up(P, m.key, "def")');
  eq(ev('[m.lv, Level.cost(m), Level.can(P, m), P.soul]'), [8, null, false, 999 - ev('C.cost.slice(1).reduce(function (a, x) { return a + x; }, 0)')]);
});

test('레벨 7과 8: 정수 칸은 그대로고 체력과 능력치가 더 크게 오른다 (이벤트로 올라도 같다)', () => {
  const ev = fresh();
  ev('var m = M[0]; P.soul = 999; while (Level.of(m) < 6) Level.up(P, m.key, "atk"); var a = [m.maxHp, m.atk], q = Level.slots(m), c = P.soul; Level.up(P, m.key, "atk")');
  eq(ev('[m.lv, m.maxHp - a[0], m.atk - a[1], c - P.soul, Level.slots(m) - q]'), [7, 16, 4, 20, 0]);
  ev('a = m.maxHp; m.mag = 99; var s = Level.free(P, m)');
  eq(ev('[s, m.lv, m.maxHp - a, m.mag, Level.free(P, m)]'), ['mag', 8, 16, 103, null]);
});

test('정수 칸: 레벨 1은 3개까지, 레벨을 올리면 더 끼운다', () => {
  const ev = fresh();
  ev('var K = ESSENCE_GROUPS.common1.slice(0, 7); K.forEach(function (k) { Party.gain(P, k); }); var m = M[0], n = 0; while (Party.equip(P, m.key, 0)) n++;');
  eq(ev('[n, Party.equipBlock(P, m.key, 0)]'), [3, ev('TEXT.party.slotsFull')]);
  ev('P.soul = 999; while (Level.up(P, m.key, "atk")); while (Party.equip(P, m.key, 0)) n++;');
  eq(ev('[n, P.inv.length]'), [6, 1]);
  ok(ev('Combat.buildDeck(Party.battleAllies(P)).length > 0'), '정수 6개로도 덱이 만들어진다');
});

test('원정대 성장: 레벨을 올린 횟수에 따라 손패와 행동력이 늘고 전투에 실린다. 대원이 쓰러져도 줄지 않는다', () => {
  const ev = fresh();
  eq(ev('[Level.party(P), Level.next(P)]'), [{ hand: 0, ap: 0 }, { what: 'ap', left: 3 }]);
  ev('P.ups = 6');
  eq(ev('Level.party(P)'), { hand: 1, ap: 5 });
  ev('P.ups = 14; Party.kill(P, M[1].key)');
  eq(ev('[Level.party(P), Level.next(P)]'), [{ hand: 2, ap: 10 }, { what: 'ap', left: 6 }]);
  ev('var st = Combat.begin({ seed: 1, allies: Party.battleAllies(P).map(function (a) { a.epi = null; return a; }), enemies: [{ key: "ghoul", hp: 50 }], grow: Level.party(P) })');
  eq(ev('[st.hand.length, st.ap]'), [7, 50]);
  ev('st = Combat.begin({ seed: 1, allies: Party.battleAllies(P).map(function (a) { a.epi = null; return a; }), enemies: [{ key: "ghoul", hp: 50 }] })');
  eq(ev('[st.hand.length, st.ap]'), [5, 40], '넘기지 않으면 그대로');
  ok(ev('Run.explore(); var id = run.rooms[0].id; Run.battleSetup(id, "battle").grow.hand === 2'), '런 전투 재료에 들어 있다');
});

test('혼불: 이긴 전투마다 얻는다 (엘리트·보스가 많고 2막부터 1 늘어난다)', () => {
  const ev = fresh();
  eq(ev('["battle", "chase", "elite", "boss"].map(function (t) { return [Level.gain(t, 1), Level.gain(t, 2)]; })'), [[2, 3], [3, 4], [4, 5], [6, 6]]);
  ev('var id = Run.explore()[0]; Run.enter(id); Run.node(id).type = "battle"; var a = P.soul; Run.afterBattle({ over: "win", allies: [], enemies: [], played: {} })');
  eq(ev('[P.soul - a, run.pendingReward.soul]'), [2, 2]);
});

test('태우기: 등급과 강화에 따라 혼불이 남고 정수는 사라진다', () => {
  const ev = fresh();
  ev('var pick = function (g) { return ESSENCE_GROUPS.common.find(function (k) { return GAME_ESSENCES[k].grade === g; }); }; ["common", "rare", "epic", "legend"].forEach(function (g) { P.inv.push({ key: pick(g), lv: 0 }); }); P.inv.push({ key: pick("common"), lv: 2 })');
  eq(ev('[0, 0, 0, 0, 0].map(function () { return Level.burn(P, 0); })'), [1, 1, 2, 3, 3]);
  eq(ev('[P.soul, P.inv.length, Level.burn(P, 0)]'), [10, 0, 0]);
});

test('선술집 매물은 막에 맞는 레벨로 온다. 정수는 칸 안에, 레벨만큼 비싸고 영입해도 레벨이 남는다', () => {
  const ev = fresh();
  ev('run.gold = 2000; run.act = 2; Run.arriveTown(1); var O = run.tavern.offers');
  ok(ev('O.every(function (o) { return o.lv === 2 && o.essences.length <= Level.slotsAt(2) && o.hp >= 93 && o.atk + o.def + o.mag >= 26; })'));
  eq(ev('var m = Run.hire(0); [m.lv, m.essences.length]'), [2, ev('O[0].essences.length')]);
  ev('Run.leaveTown(); run.act = 3; Run.arriveTown(2)');
  ok(ev('run.tavern.offers.filter(function (o) { return !o.hired; }).every(function (o) { return o.lv === 3; })'));
});

test('레벨은 저장·이어하기에 남고, 레벨이 없던 저장은 막에 맞는 레벨과 혼불을 받는다', () => {
  const ev = fresh();
  ev('P.soul = 20; Level.up(P, M[0].key, "mag"); Run.read(Run.write())');
  eq(ev('[run.party.members[0].lv, run.party.soul, run.party.ups]'), [2, 17, 1]);
  ev('var old = function (act) { delete run.party.soul; delete run.party.ups; run.party.members.forEach(function (m) { delete m.lv; }); run.act = act; Run.read(Run.write()); return [run.party.members[0].lv, run.party.soul, run.party.ups]; }');
  eq(ev('old(1)'), [2, 3, 0]);
  eq(ev('old(2)'), [3, 20, 0]);
});
