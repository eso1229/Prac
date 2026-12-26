// 지형 환경 효과 (구현 59번, content/terrain.md): 공용 6 + 언데드 4, 전투·엘리트 방에 0~2개
'use strict';
const { load, test, eq, ok } = require('../lib');

// 지형을 붙인 전투: 아군 갑·을, 적 자루(가만히)
function battle(terrain, extra) {
  const ev = load();
  ev(`GAME_ENEMIES.bag = { name: '자루', hp: 1000, atk: 10, def: 5, mag: 4, acts: [{ id: 'idle', name: '가만히', w: 1, target: 'self', fx: [] }] };
      var st = Combat.begin({ seed: 3, allies: [{ key: 'a', name: '갑' }, { key: 'b', name: '을' }], enemies: [{ key: 'bag' }, { key: 'bag' }], deck: [], terrain: ${JSON.stringify(terrain)} });
      var A = st.allies[0], B = st.allies[1], E = st.enemies; ${extra || ''}`);
  return ev;
}

test('지형 10종 (공용 6·언데드 4). 전투·엘리트 방에만 0~2개, 같은 효과·지름길+미로는 함께 붙지 않는다. 테마가 더 자주', () => {
  const ev = load();
  eq(ev('Object.keys(GAME_TERRAIN).filter(function (k) { return GAME_TERRAIN[k].group === "common"; }).length'), 6);
  eq(ev('Object.keys(GAME_TERRAIN).filter(function (k) { return GAME_TERRAIN[k].group === "undead"; }).length'), 4);
  const r = ev(`var cnt = [0, 0, 0], grp = { common: 0, undead: 0 }, bad = 0;
    for (var i = 0; i < 4000; i++) { var l = Terrain.roll(Rng.make(i + 1), 1, i % 2 ? "battle" : "elite"); cnt[l.length]++;
      l.forEach(function (k) { grp[GAME_TERRAIN[k].group]++; });
      if (l.length === 2 && (l[0] === l[1] || (l.indexOf("shortcut") >= 0 && l.indexOf("maze") >= 0))) bad++; }
    ({ cnt: cnt, grp: grp, bad: bad, other: ["boss", "event", "rest", "treasure", "shop"].every(function (t) { return Terrain.roll(Rng.make(5), 1, t).length === 0; }) })`);
  ok(Math.abs(r.cnt[0] / 4000 - 0.4) < 0.03 && Math.abs(r.cnt[2] / 4000 - 0.2) < 0.03, JSON.stringify(r.cnt));
  eq([r.bad, r.other], [0, true]);
  ok(r.grp.undead > r.grp.common, JSON.stringify(r.grp));
});

test('방마다 지형이 정해지고 저장·이어하기에도 같다. 전투 재료에 실리고 화면 글이 남는다', () => {
  const ev = load();
  ev('Run.create(11); run.done = 1; Run.explore(); run.map.cells.forEach(Run.seeRoom); var w = run.map.cells.find(function (r) { return r.terrain && r.terrain.length && r.type === "battle"; })');
  ok(ev('!!w'), '지형이 붙은 방이 있다');
  ev('var keep = JSON.stringify(w.terrain); Run.read(Run.write())');
  eq(ev('JSON.stringify(Run.node(w.id).terrain)'), ev('keep'));
  ev('run.rooms = [Run.node(w.id)]; Run.enter(w.id); var s = Run.battleSetup(w.id); var st = Combat.begin(Object.assign({ seed: 1 }, s))');
  eq(ev('st.terrain'), ev('JSON.parse(keep)'));
  ok(ev('Events.take(st).some(function (e) { return e.type === "terrain"; })'));
});

test('진흙: 자리를 옮기는 카드 비용 +10 (다른 카드는 그대로)', () => {
  const ev = battle(['mud']);
  eq(ev('[Combat.cost(st, { id: "cdTempo", owner: A.uid }), Combat.cost(st, { id: "basicAttack", owner: A.uid })]'), [20, 10]);
});

test('귀곡성: 첫 턴 행동력 -10 (다음 턴부터는 그대로). 시취: 아군 턴마다 최대 체력 1% 피해 (방어막 무시)', () => {
  let ev = battle(['wail']);
  eq(ev('st.ap'), 30);
  ev = battle(['stench'], 'st.ap = 0; E.forEach(function (u) { u.intent = null; }); Combat.endTurn(st)');
  eq(ev('[A.hp, st.ap]'), [98, 40]); // 전투 시작 턴 1 + 다음 턴 1
  ok(ev('E[0].hp === 1000'), '적은 받지 않는다');
});

test('어두움: 지형에 실려 화면이 적 행동을 가린다. 돌연변이: 적의 체력·공격·방어·마법 +20%', () => {
  eq(battle(['dark'])('Terrain.dark(st)'), true);
  const ev = load();
  ev('Run.create(4); var r = Run.addRoom("battle", true); r.terrain = ["mutation"]; Run.enter(r.id); var a = Run.battleSetup(r.id).enemies[0]; r.terrain = []; var b = Run.battleSetup(r.id).enemies[0]');
  eq(ev('[a.hp, a.atk, a.def]'), ev('[Math.floor(b.hp * 1.2), Math.round(b.atk * 1.2), Math.round((GAME_ENEMIES[b.key].def || 0) * 1.2)]'));
});

function win(ev) { ev('var st = Combat.begin(Object.assign({ seed: 1 }, Run.battleSetup(r.id))); st.enemies.forEach(function (e) { e.hp = 0; }); Combat.result(st); var out = Run.afterBattle(st); Run.takeReward(null)'); }

test('채집 장소 식량 +6, 미로 -2 (0 아래로는 안 내려간다), 지름길은 가까운 조각 쪽으로 샛길: 방을 끝낼 때', () => {
  const ev = load();
  ev('Run.create(4); run.done = 1; run.food = 10; REWARD_CONFIG.food = 0; var r = Run.addRoom("battle", true); r.terrain = ["forage", "maze"]; Run.enter(r.id); var f0 = run.food');
  win(ev);
  eq(ev('[run.food - f0, run.inNode]'), [4, null]);
  ev('run.food = 1; r = Run.addRoom("battle", true); r.terrain = ["maze"]; Run.enter(r.id)');
  win(ev);
  eq(ev('run.food'), 0);
  ev('Run.create(4); Run.explore(); run.done = 1; r = run.rooms.find(function (x) { return Run.mapPath(x.id).length > 2; }); r.terrain = ["shortcut"]; var len = Run.mapPath(r.id).length; Run.enter(r.id)');
  win(ev);
  eq(ev('[Run.mapPath(r.id).length, r.cut.length]'), [ev('len - 1'), 1]);
});

test('공동묘지: 이긴 뒤 같은 방에서 일반 전투 한 번 더 (두 전투 합산 보상, 엘리트 방이어도 두 번째는 일반)', () => {
  const ev = load();
  ev('Run.create(6); run.done = 1; var r = Run.addRoom("elite", true); r.terrain = ["graveyard"]; Run.enter(r.id)');
  win(ev);
  eq(ev('[out.result, run.inNode === r.id, r.grave, Run.battleSetup(r.id).title.indexOf(TEXT.run.battleTitle(1, "battle")) === 0]'), ['win', true, 1, true]);
  win(ev);
  eq(ev('[out.result, run.inNode, r.grave, run.wins]'), ['win', null, 2, 2]);
});

test('도굴 가능: 방을 끝내면 보물상자 (열거나 지나가면 방이 끝난다). 공동묘지와 함께면 마지막 전투 뒤', () => {
  const ev = load();
  ev('Run.create(8); run.done = 1; var r = Run.addRoom("battle", true); r.terrain = ["graveyard", "graverob"]; Run.enter(r.id)');
  win(ev);
  eq(ev('[r.chest || false, r.grave]'), [false, 1]);
  win(ev);
  eq(ev('[r.chest, run.inNode === r.id]'), [true, true]);
  ev('var c = Run.openChest()');
  ok(ev('!!c.kind && run.inNode === null && r.chestDone'), '상자를 열면 방이 끝난다');
  ev('r = Run.addRoom("battle", true); r.terrain = ["graverob"]; Run.enter(r.id)');
  win(ev);
  eq(ev('[Run.passChest(), run.inNode]'), [true, null]);
});

test('지형은 지도에 공개하지 않고 전투용으로 유지한다. 옛 정찰 속성도 무시한다', () => {
  const ev = load();
  ev('Run.create(2); Run.explore(); var room = run.rooms[0]; room.terrain = ["mud"]; GAME_ESSENCES.devScout = { trait: { terrainScout: 1 }, cards: [] }; Party.equipNew(run.party,run.party.members[0].key,"devScout")');
  eq(ev('typeof Run.seesTerrain'), 'undefined');
  eq(ev('Run.terrainOf(room)'), ['mud']);
});

// ---- 얼음 지형 4 (3막, 2026-12-24) ----
test('3막 얼음 지형: 3막에서만 뽑힌다. 눈보라는 빙결이 줄지 않고, 빙판길은 아무도 자리를 못 옮긴다', () => {
  const ev = load();
  const seen = a => ev(`var s = {}; for (var i = 0; i < 600; i++) Terrain.roll(Rng.make(i + 1), ${a}, "battle").forEach(function (k) { s[GAME_TERRAIN[k].group] = 1; }); Object.keys(s).sort()`);
  eq([seen(2), seen(3), seen(4)], [['common', 'undead'], ['common', 'ice'], ['city', 'common']]);
  ev('function mk(t) { return Combat.begin({ seed: 2, allies: [{ key: "a", name: "갑" }, { key: "b", name: "을" }], enemies: [{ key: "cursedXbow", hp: 900 }, { key: "cursedXbow", hp: 900 }], deck: [], terrain: t }); }');
  const left = t => ev(`var st = mk(${JSON.stringify(t)}); st.allies[0].status.freeze = 3; st.enemies[0].status.freeze = 3; Status.turnEnd(st, "ally"); Status.turnEnd(st, "enemy"); [st.allies[0].status.freeze, st.enemies[0].status.freeze]`);
  eq([left(['blizzard']), left([])], [[3, 3], [2, 2]]);
  eq(ev('st = mk(["iceRoad"]); var A = st.allies, E = st.enemies; [Pos.swap(st, A[0], A[1]), Pos.shift(st, E[0], 1, 1)].concat((Pos.toFront(st, A[1]), Mon.toBack(st, E[0]), [A[0].pos, A[1].pos, E[0].pos]))'), [false, 0, 1, 2, 1]);
});

test('고드름: 3턴마다 턴이 끝날 때 모두 피해 10 (방어막 무시). 낚시 장소: 방을 끝내면 식량 +8', () => {
  const ev = load();
  ev('var st = Combat.begin({ seed: 2, allies: [{ key: "a", name: "갑" }], enemies: [{ key: "cursedXbow", hp: 900 }], deck: [], terrain: ["icicle"] }), h = []; for (var i = 0; i < 4; i++) { st.enemies.forEach(function (u) { u.intent = null; }); st.allies[0].shield = 50; Combat.endTurn(st); h.push([st.allies[0].hp, st.enemies[0].hp]); }');
  eq(ev('h'), [[100, 900], [100, 900], [90, 890], [90, 890]]);
  ev('Run.create(4); run.food = 10; var n = Run.addRoom("battle", true); n.terrain = ["iceFishing"]; Run.enter(n.id); var f = run.food; Run.resolve()'); eq(ev('run.food - f'), 8);
});

test('2막까지만 있던 저장: 이어 하면 3막 보스가 정해지고, 다시 읽어도 같다', () => {
  const ev = load();
  ev('Run.create(4); run.bosses.length = 2; var b = run.bosses.slice(), t = Run.write(); Run.read(t); var x = run.bosses.slice(); Run.read(t)');
  eq(ev('[x.length, x[0] === b[0], BOSS_POOL[3].indexOf(x[2]) >= 0, x[2] === run.bosses[2]]'), [5, true, true, true]);
});

// ---- 도시 지형 4 (4막, 2026-12-24) ----
test('4막 도시 지형: 기도는 3턴마다 대원 모두 속삭임 1, 제단은 깃듦이 1 빨리, 장터는 골드 40, 숨은 주민은 식량 8', () => {
  const ev = load();
  ev('function mk(t) { return Combat.begin({ seed: 2, allies: [{ key: "a", name: "갑" }, { key: "b", name: "을" }], enemies: [{ key: "kneeler", hp: 900, atk: 0 }, { key: "hollowBody", hp: 900, atk: 0 }], deck: [], terrain: t }); }');
  eq(ev('[mk([]).enemies.map(function (u) { return u.host || 0; }), mk(["stainedAltar"]).enemies.map(function (u) { return u.host || 0; })]'), [[3, 0], [2, 0]]);
  ev('var st = mk(["prayer"]), h = []; for (var i = 0; i < 4; i++) { st.enemies.forEach(function (u) { u.intent = null; }); Combat.endTurn(st); h.push(st.allies.map(function (u) { return u.status.whisper || 0; })); }');
  eq(ev('h'), [[0, 0], [0, 0], [1, 1], [1, 1]]);
  ev('Run.create(4); run.food = 10; run.gold = 5; var n = Run.addRoom("battle", true); n.terrain = ["market", "hiddenFolk"]; Run.enter(n.id); var f = run.food; Run.resolve()'); eq(ev('[run.gold, run.food - f]'), [45, 8]);
});

function graveRun(type = 'battle') {
  const ev = load();
  ev(`Run.create(8); run.done = 1; var n = Run.addRoom("${type}", true); n.terrain = ["graveyard"]; Run.enter(n.id);
    function fight(over) {
      var s = Combat.begin(Object.assign({seed: 1}, Run.battleSetup(run.inNode)));
      s.enemies.forEach(e => e.hp = 0); s.over = over || 'win';
      return Run.afterBattle(s);
    }`);
  return ev;
}

test('공동묘지 합산: 첫 승리 저장과 재개, 둘째 승리 뒤 6종 중 2개를 고르고 이중 지급 없음', () => {
  const ev = graveRun();
  eq(ev('var g=run.gold, f=run.food, soul=run.party.soul||0; [fight().nextBattle, run.pendingReward, run.gold-g, run.food-f, (run.party.soul||0)-soul]'), [true,null,0,0,0]);
  ok(ev('Run.read(Run.write()) && Run.node(run.inNode).graveReward.choices.length===3'));
  eq(ev('fight();var R=run.pendingReward;[R.picks,R.choices.length,new Set(R.choices).size,R.gold,run.gold-g,R.food,run.food-f,R.soul===run.party.soul-soul]'), [2,6,6,90,90,6,6,true]);
  eq(ev('var k=R.choices[0];[Run.takeReward(k,"missing"), R.picks, Run.takeReward(k,"inv"), Run.read(Run.write()), run.pendingReward.picks, run.pendingReward.choices.length, Run.takeReward(k,"inv")]'), [false,2,true,true,1,5,false]);
  eq(ev('var k2=run.pendingReward.choices[0];[Run.takeReward(k2,"inv"), run.pendingReward,run.party.inv.length,run.gold-g,Run.takeReward(k2,"inv")]'),[true,null,2,90,false]);
});

test('공동묘지 엘리트: 첫 유물과 고유 장비, 둘째 공용 장비, 무료 제거 한 번 뒤 정수 한 개', () => {
  const ev = graveRun('elite');
  ev(`GEAR_CONFIG.unique.elite.chance=1; GEAR_CONFIG.drop.battle[run.act]=1; var m=run.party.members[0]; Party.equipNew(run.party,m.key,"hunter"); fight()`);
  eq(ev('[run.party.gear.length,run.relics.length,run.pendingReward]'),[0,0,null]);
  eq(ev('fight(); var R=run.pendingReward; [R.gold, !!R.relic, !!GAME_EQUIPMENT[R.firstGear.key].from, !GAME_EQUIPMENT[R.gear.key].from, R.remove, run.party.gear.length]'), [145,true,true,true,true,2]);
  eq(ev('[!!Run.removeReward(m.key,0),R.remove,R.picks, Run.takeReward(R.choices[0],"inv"),run.pendingReward]'),[true,false,1,true,null]);
});

test('공동묘지 패배는 정산하지 않고, 첫 보상을 이미 받은 옛 저장은 둘째 보상만 준다', () => {
  const ev = graveRun();
  eq(ev('var g=run.gold;fight();[fight("lose").result,run.gold-g,run.pendingReward]'),['lose',0,null]);
  const old = graveRun();
  eq(old('n.grave=1;Run.read(Run.write());fight();[run.pendingReward.gold,run.pendingReward.choices.length]'),[45,3]);
});

test('공동묘지: 두 선택을 마친 뒤에 한 번만 기록하며 엘리트 쪽 후보는 제외한다', () => {
  for (const type of ['battle', 'elite']) {
    const ev = graveRun(type);
    ev(`fight(); fight();
      var all=run.pendingReward.choices.slice(), normal=all.slice(${type === 'elite' ? 3 : 0});
      var common=all.filter(k=>ESSENCE_GROUPS.common.includes(k)), a=common[0], b=common[common.length-1]`);
    ok(ev('a!==b && Run.takeReward(a,"inv") && Run.read(Run.write()) && !run.recentPasses'));
    ok(ev('Run.takeReward(b,"inv")'));
    eq(ev('run.recentPasses'), ev('[normal.filter(k=>common.includes(k) && k!==a && k!==b)]'));
  }
});
