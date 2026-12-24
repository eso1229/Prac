// 3막 고유 이벤트 6 (3막 구현 6번, content/events-act3.md): 앞 막의 기억, 보스와 이어지는 표시, 책상의 빚
'use strict';
const { load, test, eq, ok } = require('../lib');

function newRun(boss) {
  const ev = load();
  ev(`Run.create(6); run.act = 3; run.bosses = ["funeralBell", "sunStatue", "${boss || 'mirrorLady'}"]; run.gold = 500; run.food = 20; run.party.soul = 0; var M = run.party.members, P = run.party;
      function room(key) { run.rooms = []; run.inNode = null; var nd = Run.addRoom("event", true); Run.enter(nd.id); nd.event = null; return RunEvent.start(key); }
      function pick(label, who) { var i = RunEvent.scene().choices.findIndex(function (c) { return c.label === label; }); return RunEvent.choose(i, who); }
      function bossBattle() { run.rooms = []; run.inNode = null; var b = Run.addRoom("boss", true), s = Run.battleSetup(b.id); return Combat.begin(Object.assign({ seed: 1 }, s, { deck: [] })); }`);
  return ev;
}

test('3막 고유 이벤트 6개: 3막에서만, 가중치 3. 모든 장면이 이어지고 값 없이 고를 수 있는 길이 있다', () => {
  const ev = newRun();
  eq(ev('Object.keys(GAME_EVENTS).filter(function (k) { return GAME_EVENTS[k].pool === 3; })'), ['giantFinger', 'whiteout', 'silentLake', 'frozenMarch', 'nameDesk', 'iceStore']);
  eq(ev('[RunEvent.can("nameDesk", 3), RunEvent.can("nameDesk", 2), RunEvent.weight(GAME_EVENTS.nameDesk)]'), [true, false, 3]);
  eq(ev(`Object.keys(GAME_EVENTS).filter(function (k) { return GAME_EVENTS[k].pool === 3; }).filter(function (k) { var d = GAME_EVENTS[k];
    return [d].concat(Object.keys(d.pages || {}).map(function (p) { return d.pages[p]; })).some(function (s) { return s.choices.every(function (c) { return c.cost || c.need || c.when; }) || s.choices.some(function (c) { return c.go && !d.pages[c.go]; }); }); })`), []);
});

test('기억: 거울과 순례자에게 한 일에 따라 다른 장면. 눈보라는 도와준 이가 있으면 선택지가 는다', () => {
  const ev = newRun();
  const page = (key, mem, v) => ev(`run.ev = null; ${mem ? `RunEvent.remember("${mem}", "${v}");` : ''} room("${key}").page`);
  eq([page('silentLake'), page('silentLake', 'mirror', 'name'), page('silentLake', 'mirror', 'gold'), page('silentLake', 'mirror', 'none')], [null, 'name', 'gold', 'none']);
  eq([page('frozenMarch'), page('frozenMarch', 'pilgrim', 'fed'), page('frozenMarch', 'pilgrim', 'drove'), page('frozenMarch', 'pilgrim', 'robbed')], [null, 'fed', 'cold', 'cold']);
  ev('run.ev = null; room("whiteout")'); eq(ev('RunEvent.scene().choices.length'), 3);
  ev('RunEvent.remember("hunter", "ally"); RunEvent.remember("lamp", "fed")'); eq(ev('RunEvent.scene().choices.length'), 5);
  ev('RunEvent.remember("lamp", "broke"); RunEvent.remember("hunter", "betray")'); eq(ev('RunEvent.scene().choices.length'), 3);
});

test('기억 보장: 3막에서 방 3개를 끝내면 맞는 이벤트 하나가 예약된다. 이미 봤거나 기억이 없으면 없다', () => {
  const ev = newRun();
  const due = (mem, seen, act) => ev(`run.ev = null; run.act = ${act || 3}; run.done = 3; ${mem.map(m => `RunEvent.remember("${m}", "x");`).join('')} ${seen ? `RunEvent.ev().seen.${seen} = 1;` : ''} RunEvent.dueStep(); RunEvent.dueKeys().filter(function (k) { return GAME_EVENTS[k].pool === 3; })`);
  eq([due([]), due(['mirror']), due(['pilgrim']), due(['mirror', 'pilgrim']).length, due(['mirror', 'pilgrim'], 'silentLake'), due(['mirror'], null, 2)], [[], ['silentLake'], ['frozenMarch'], 1, [], []]);
});

test('거인의 손가락: 거신이면 왼팔 껍질 1겹, 아니면 혼불 6. 손바닥 아래에서 쉬면 오므라드는 손으로', () => {
  const ev = newRun('frozenColossus');
  ev('room("giantFinger"); pick("곡괭이로 마디를 내리친다", M[0].key); var st = bossBattle()');
  eq(ev('st.enemies.find(function (u) { return u.parts; }).parts'), { left: 1, right: 3, heart: 3 });
  const ev2 = newRun('mirrorLady');
  ev2('room("giantFinger"); pick("곡괭이로 마디를 내리친다", M[0].key)'); eq(ev2('[P.soul, RunEvent.flag("giantArm")]'), [6, false]);
  ev2('M[0].hp = 10; room("giantFinger"); var h = M[0].hp, o = pick("손바닥 아래에서 쉰다")'); eq(ev2('[o.next, M[0].hp - h, RunEvent.scene().choices.length]'), [true, 25, 2]);
});

test('소리 없는 호수: 여인이면 처음 두 턴 숫자가 뜨지 않고 세 번째 턴부터 뜬다. 물건으로 바꾸면 장비 3개 중 하나', () => {
  const ev = newRun('mirrorLady');
  ev('room("silentLake"); pick("얼굴을 가리고 엎드려 건넌다"); M.forEach(function (m) { m.hp = m.maxHp = 9999; }); var st = bossBattle(), L = Lake.of(st), n = [L.lake.nums.length]; [1, 2].forEach(function () { Combat.endTurn(st); n.push(L.lake.nums.length); })');
  eq(ev('n'), [0, 0, 1]);
  ev('RunEvent.remember("mirror", "gold"); room("silentLake"); var g = P.gear.length, o = pick("물건으로 바꾼다")');
  eq(ev('[o.next, RunEvent.scene().choices.length]'), [true, 3]);
  ev('RunEvent.choose(0)'); eq(ev('[P.gear.length - g, run.inNode]'), [1, null]);
});

test('이름을 맡기는 책상: 빚 1·2·3은 보스 전투 시작에 전원 최대 체력 15·35·60%. 방어막으로 못 막고 1은 남는다. 계약자면 세 번째 턴', () => {
  const ev = newRun('mirrorLady');
  ev('room("nameDesk"); var r = (run.relics || []).length; pick("보물을 빌린다"); pick("보물을 한 번 더 빌린다"); pick("마지막 줄까지 채운다", M[0].key)');
  eq(ev('[RunEvent.num("debt3"), run.relics.length - r, Level.of(M[0]), run.inNode, Run.owed(3)]'), [3, 3, 2, null, { k: 0.6, turn: 1 }]);
  ev('run.relics = []; M.forEach(function (m) { m.hp = m.maxHp = 100; }); M[1].hp = 30; var st = bossBattle()'); eq(ev('st.allies.map(function (u) { return u.hp; })'), [40, 1]);
  const ev2 = newRun('frostBroker');
  ev2('room("nameDesk"); pick("힘을 빌린다", M[0].key); pick("장부를 덮는다"); M.forEach(function (m) { m.hp = m.maxHp = 1000; }); var st = bossBattle(), h = [];');
  eq(ev2('[RunEvent.num("debt3"), st.allies[0].hp, st.owed.turn]'), [1, 1000, 3]);
  ev2('Combat.endTurn(st); var a = !!st.owed; st.enemies.forEach(function (u) { u.intent = null; u.intent2 = null; }); Combat.endTurn(st)');
  eq(ev2('[a, st.turn, st.owed, st.events.filter(function (e) { return e.type === "sacrifice"; }).map(function (e) { return e.amount; })]'), [true, 3, null, [150, 150]]);
  ev2('run.rooms = []; var b = Run.addRoom("battle", true)'); eq(ev2('Run.battleSetup(b.id).owed'), null, '보스 전투에서만');
});

test('얼어붙은 행렬과 얼음 창고: 업과 저주 지우기, 안쪽으로 이어지는 장면, 이번 막 몬스터 정수', () => {
  const ev = newRun();
  ev('Mark.add(M[0], "dimEyes", 3); room("frozenMarch"); pick("맨 뒤 사람을 녹인다"); var f0 = run.food; pick("먹여서 위로 올려 보낸다")');
  eq(ev('[RunEvent.curses(M[0]).length, P.soul, RunEvent.karma(), f0 - run.food]'), [0, 5, 2, 3]);
  ev('room("iceStore"); pick("안쪽 문을 연다"); pick("어깨로 문을 민다"); pick("남은 정수를 내간다")');
  eq(ev('[run.pendingReward.choices.length, run.pendingReward.choices.every(function (k) { return ESSENCE_GROUPS.act3.indexOf(k) >= 0; }), P.soul]'), [3, true, 9]);
});
