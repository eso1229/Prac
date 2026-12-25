// 시리즈 이벤트 2개 (구현 46번, content/events-series.md): 1편만 풀에, 다음 편 방 보장, 막 고유는 막이 바뀌면 끊김, 막을 넘는 시리즈는 한 막에 한 편, 결말과 보스 연계
'use strict';
const { load, test, eq, ok } = require('../lib');

function newRun(seed) {
  const ev = load();
  ev(`EVENT_CONFIG.linked.after = -1; Run.create(${seed || 4}); Party.recruit(run.party); run.gold = 500; run.food = 20; run.done = 1; var M = run.party.members, P = run.party;
      function room(key) { run.rooms = []; var nd = Run.addRoom("event", true); Run.enter(nd.id); nd.event = null; return RunEvent.start(key); }
      function explore() { run.rooms = []; run.inNode = null; return Run.explore().map(Run.node); }
      function seriesRoom() { explore(); return run.map.cells.find(function (r) { return r.series && !r.done; }); }
      function enterSeries() { var r = seriesRoom(); run.rooms = [r]; Run.enter(r.id); return RunEvent.start().key; }`);
  return ev;
}

test('1편만 뽑는 풀에 있다 (혼주의 행렬은 1막에서만). 2편부터는 풀에 없다', () => {
  const ev = newRun();
  eq(ev('[RunEvent.can("bridal1", 1), RunEvent.can("bridal1", 2), RunEvent.can("survey1", 1), RunEvent.can("survey1", 2), RunEvent.can("bridal2a", 1), RunEvent.can("survey3a", 2)]'), [true, false, true, true, false, false]);
  eq(ev('RunEvent.weight(GAME_EVENTS.bridal1)'), 1.5);
});

test('1편은 지나칠 수 없고, 고르기 전에는 시작되지 않는다. 시작하면 다음 탐색에 다음 편 방이 보장되고(종류 공개), 들어가지 않으면 지도에 남는다', () => {
  const ev = newRun();
  ev('room("bridal1")');
  eq(ev('["bridal1", "survey1"].some(function (k) { return GAME_EVENTS[k].choices.some(function (c) { return c.leave; }); })'), false);
  eq(ev('[!!RunEvent.series().bridal, !!seriesRoom(), RunEvent.can("bridal1", 1)]'), [false, false, false]);
  ev('room("survey1"); RunEvent.choose(0, M[0].key)');
  eq(ev('[RunEvent.series().surveyor.route, !!seriesRoom()]'), ['mate', false], '막을 넘는 시리즈: 이번 막에는 다음 편이 없다');
  const ev2 = newRun(5);
  ev2('room("bridal1"); var f0 = run.food; RunEvent.choose(0, M[0].key)');
  eq(ev2('[run.food, M[0].marks[0].key, M[0].marks[0].left]'), [ev2('f0 - 2'), 'company', 'act']);
  ev2('var r = seriesRoom()');
  eq(ev2('[r.series, r.type, r.known]'), ['bridal2a', 'event', true]);
  eq(ev2('seriesRoom().series'), 'bridal2a', '들어가지 않으면 지도에 남는다');
  eq(ev2('enterSeries()'), 'bridal2a');
});

test('혼주의 행렬 [동행→위로]: 혼주의 정수, 재의 신부 시작 면사포 1', () => {
  const ev = newRun();
  ev('run.bosses = ["ashBride"]; room("bridal1"); RunEvent.choose(0, M[0].key); enterSeries(); RunEvent.choose(0, M[1].key); var k3 = enterSeries(); RunEvent.choose(0)');
  eq(ev('[k3, P.inv.some(function (e) { return e.key === "bridalHost"; }), RunEvent.series().bridal.done, M[1].marks[0].key]'), ['bridal3a', true, true, 'clearMind']);
  ev('var b = Run.addRoom("boss", true); var s = Run.battleSetup(b.id); var st = Combat.begin({ seed: 1, allies: s.allies, enemies: s.enemies, deck: [] }); var B = st.enemies.find(function (u) { return u.key === "ashBride"; })');
  eq(ev('B.status.veil'), 1);
  eq(ev('seriesRoom()'), undefined, '끝난 시리즈는 더 나오지 않는다');
});

test('[동행→참회]: 전투 뒤 결말. 재의 신부면 면사포 0·처음 2턴 서약 없음, 이기면 늦은 혼서의 정수. 다른 보스면 바로 정수', () => {
  const ev = newRun();
  ev('run.bosses = ["ashBride"]; room("bridal1"); RunEvent.choose(0, M[0].key); enterSeries(); var o = RunEvent.choose(1)');
  eq(ev('[o.battle.enemies.join(","), RunEvent.series().bridal.route]'), ['graveKeeper,graveKeeper,corpsePriest', 'penance']);
  ev('RunEvent.battleWon(RunEvent.node()); Run.resolve(); run.pendingReward = null; enterSeries(); RunEvent.choose(0)');
  eq(ev('[RunEvent.flag("penance"), RunEvent.flagVal("brideVeil"), P.inv.some(function (e) { return e.key === "lateLetter"; })]'), [true, 0, false]);
  ev(`Run.nearBoss(); var id = Run.explore()[0]; Run.enter(id); var st = Combat.begin(Object.assign({ seed: 1 }, Run.battleSetup(id)));
      var B = st.enemies.find(function (u) { return u.key === "ashBride"; })`);
  eq(ev('[B.status.veil || 0, (B.vows || []).length]'), [0, 0], '첫 턴 서약 없음');
  ev('Combat.endTurn(st); var v2 = (B.vows || []).length; Combat.endTurn(st)');
  eq(ev('[v2, B.vows.length > 0]'), [0, true], '2턴까지 없음, 3턴부터');
  ev('st.enemies.forEach(function (e) { e.hp = 0; }); Combat.result(st); var r = Run.afterBattle(st)');
  eq(ev('[r.actClear, P.inv.some(function (e) { return e.key === "lateLetter"; }), run.pendingReward.ev.length]'), [1, true, 2]);
  const ev2 = newRun(6);
  ev2('run.bosses = ["funeralBell"]; room("bridal1"); RunEvent.choose(0, M[0].key); enterSeries(); RunEvent.choose(1); RunEvent.battleWon(RunEvent.node()); Run.resolve(); run.pendingReward = null; enterSeries(); RunEvent.choose(0)');
  eq(ev2('P.inv.some(function (e) { return e.key === "lateLetter"; })'), true);
});

test('[약탈→용서/망자]: 골드를 돌려준다(없으면 식량 3). 망자는 전투, 이기면 꺼진 등불의 정수 + 재의 신부 면사포 3', () => {
  const ev = newRun();
  ev('run.bosses = ["ashBride"]; room("bridal1"); var g0 = run.gold; RunEvent.choose(1)');
  eq(ev('[run.gold - g0, RunEvent.ev().reveal, RunEvent.series().bridal.route]'), [40, true, 'loot']);
  ev('enterSeries(); run.gold = 10; var f0 = run.food; RunEvent.choose(0)');
  eq(ev('[run.gold, f0 - run.food, enterSeries()]'), [10, 3, 'bridal3b']);
  const ev2 = newRun(7);
  ev2('run.bosses = ["ashBride"]; room("bridal1"); RunEvent.choose(1); enterSeries(); RunEvent.choose(1); enterSeries(); var o = RunEvent.choose(0)');
  eq(ev2('o.battle.enemies.join(",")'), 'risenBone,lostHost,risenBone');
  ev2('var w = RunEvent.battleWon(RunEvent.node())');
  eq(ev2('[P.inv.some(function (e) { return e.key === "lantern"; }), RunEvent.flagVal("brideVeil")]'), [true, 3]);
});

test('혼주의 행렬은 막이 바뀌면 끊긴다', () => {
  const ev = newRun();
  ev('room("bridal1"); RunEvent.choose(0, M[0].key); run.act = 2');
  eq(ev('[seriesRoom(), RunEvent.series().bridal.done]'), [undefined, 'cut']);
});

test('측량사의 줄자: 한 막에 한 편. 지도(두 칸 앞까지)·빼앗기(멀리 보일 확률 +40%p)·지도 조각 +1', () => {
  const ev = newRun();
  ev('room("survey1"); RunEvent.choose(1)');
  eq(ev('[RunEvent.num("rooms"), run.gold]'), [1, 450]);
  ev('explore()'); ok(ev('Run.sight() === 1 && Run.mapNear(2).every(function (c) { return c.known; })'), '두 칸 앞까지 모두 보인다');
  ev('run.act = 2; run.pieces = 0; var k2 = enterSeries(); RunEvent.choose(0)');
  eq(ev('[k2, run.pieces, RunEvent.series().surveyor.next, seriesRoom()]'), ['survey2b', 1, 3, undefined]);
  ev('run.act = 3; var k3 = enterSeries(); RunEvent.choose(0)');
  eq(ev('[k3, Gear.fix(P).gear.some(function (g) { return g.key === "surveyorTape"; }), RunEvent.series().surveyor.done]'), ['survey3b', true, true]);
  const ev2 = newRun(8);
  ev2('room("survey1"); RunEvent.choose(2)');
  eq(ev2('[RunEvent.num("scout"), RunEvent.series().surveyor.route]'), [40, 'thief']);
  ev2('run.act = 2; enterSeries(); RunEvent.choose(0, M[0].key)');
  eq(ev2('[RunEvent.series().surveyor.route, M[0].marks[0].key]'), ['mate', 'graveGrudge'], '돌려주면 [동료]로');
  ev2('run.act = 3; enterSeries(); RunEvent.choose(0)');
  eq(ev2('[P.inv.some(function (e) { return e.key === "surveyor"; }), RunEvent.flag("revealAct")]'), [true, true]);
  ev2('explore()'); ok(ev2('run.map.cells.every(function (r) { return r.known || r.goal === "boss"; })'), '이번 막 지도는 모두 공개');
});

test('측량사의 망령: 망령 + 이번 막 몬스터 1, 이기면 훔친 지도의 정수. 쇠줄자는 당기기 +1칸', () => {
  const ev = newRun();
  ev('room("survey1"); RunEvent.choose(2); run.act = 2; enterSeries(); RunEvent.choose(1); run.act = 3; enterSeries(); var o = RunEvent.choose(0)');
  eq(ev('[o.battle.enemies.length, o.battle.enemies[0], !GAME_ENEMIES[o.battle.enemies[1]].elite]'), [2, 'surveyorGhost', true]);
  ev('RunEvent.battleWon(RunEvent.node())');
  eq(ev('P.inv.some(function (e) { return e.key === "stolenMap"; })'), true);
  ev(`GAME_ENEMIES.bag = { name: '자루', hp: 1000, acts: [{ id: 'idle', name: '가만히', w: 1, target: 'self', fx: [] }] };
      var st = Combat.begin({ seed: 1, allies: [{ key: 'a', name: '갑', gear: [{ key: 'surveyorTape', lv: 0 }] }], enemies: [{ key: 'bag' }, { key: 'bag' }, { key: 'bag' }, { key: 'bag' }], deck: [] });
      st.ap = 100; st.hand.push({ uid: 900, id: 'throwNet', owner: st.allies[0].uid }); Combat.play(st, 900, [st.enemies[3].uid])`);
  eq(ev('st.enemies[3].pos'), 1, '4번 칸에서 당기기 2+1칸');
});

test('측량사는 남은 막 수, 행렬은 남은 빈 방 수를 확인한다',()=>{
  const ev=newRun();
  eq(ev('[1,2,3,4,5].map(a=>RunEvent.can("survey1",a))'),[true,true,true,false,false]);
  eq(ev('MAP_CONFIG.acts=4;RunEvent.can("survey1",3)'),false);
  ev('Run.explore();var free=run.map.cells.filter(c=>!c.goal&&!c.done);free.slice(1).forEach(c=>c.done=true)');
  eq(ev('RunEvent.can("bridal1",1)'),false);
  eq(ev('free[1].done=false;RunEvent.can("bridal1",1)'),true);
});
test('시리즈의 실제 선택만 다음 막에 이어지고 보스 기록은 조건이 맞을 때만 나온다',()=>{
  const ev=newRun();
  ev('room("survey1");var label=RunEvent.scene().choices[1].label;RunEvent.choose(1);Run.read(Run.write());run.act=2;enterSeries()');
  eq(ev('RunEvent.node().event.past'),{from:'survey1',label:ev('label')});
  eq(ev('RunEvent.setFlag("knightGone");[RunEvent.bossNotes("heresyJudge").length,RunEvent.bossNotes("choirMaster").length]'),[1,0]);
});
