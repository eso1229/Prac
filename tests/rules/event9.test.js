// 4막 고유 이벤트 6 (4막 구현 6번, content/events-act4.md): 업, 앞 막의 기억, 보스와 이어지는 표시
'use strict';
const { load, test, eq, ok } = require('../lib');

function newRun(boss, boss3) {
  const ev = load();
  ev(`Run.create(6); run.act = 4; run.bosses = ["funeralBell", "sunStatue", "${boss3 || 'mirrorLady'}", "${boss || 'standIn'}"]; run.gold = 500; run.food = 20; run.party.soul = 0; var M = run.party.members, P = run.party;
      function room(key) { run.rooms = []; run.inNode = null; var nd = Run.addRoom("event", true); Run.enter(nd.id); nd.event = null; return RunEvent.start(key); }
      function pick(label, who) { var i = RunEvent.scene().choices.findIndex(function (c) { return c.label === label; }); return RunEvent.choose(i, who); }
      function bossBattle() { run.rooms = []; run.inNode = null; var b = Run.addRoom("boss", true), s = Run.battleSetup(b.id); return Combat.begin(Object.assign({ seed: 1 }, s, { deck: [] })); }`);
  return ev;
}
const KEYS = ['unkneltHouse', 'kneelHour', 'nextKings', 'headRoom', 'claspedRing', 'scribeRoom'];

test('4막 고유 이벤트 6개: 4막에서만, 가중치 3. 모든 장면이 이어지고 값 없이 고를 수 있는 길이 있다', () => {
  const ev = newRun();
  eq(ev('Object.keys(GAME_EVENTS).filter(function (k) { return GAME_EVENTS[k].pool === 4; })'), KEYS);
  eq(ev('[RunEvent.can("headRoom", 4), RunEvent.can("headRoom", 3), RunEvent.weight(GAME_EVENTS.headRoom)]'), [true, false, 3]);
  eq(ev(`${JSON.stringify(KEYS)}.filter(function (k) { var d = GAME_EVENTS[k];
    return [d].concat(Object.keys(d.pages || {}).map(function (p) { return d.pages[p]; })).some(function (s) { return s.choices.every(function (c) { return c.cost || c.need || c.when; }) || s.choices.some(function (c) { return c.go && !d.pages[c.go]; }); }); })`), []);
});

test('무릎 꿇지 않은 집: 업 3 이상이면 열린 문, -1 이하면 닫힌 문. 4막에서 방 3개를 끝내면 늘 예약된다', () => {
  const ev = newRun();
  const page = n => ev(`run.ev = null; ${n ? `RunEvent.deed(${n}, "한 일");` : ''} room("unkneltHouse").page`);
  eq([page(0), page(2), page(3), page(-1)], [null, null, 'open', 'shut']);
  const due = (act, done, seen) => ev(`run.ev = null; run.act = ${act}; run.done = ${done}; ${seen ? 'RunEvent.ev().seen.unkneltHouse = 1;' : ''} RunEvent.dueStep(); RunEvent.dueStep(); RunEvent.dueKeys().filter(function (k) { return k === "unkneltHouse"; }).length`);
  eq([due(4, 2), due(4, 3), due(4, 5), due(4, 3, true), due(3, 3)], [0, 1, 1, 0, 0]);
  ev('run.act = 4; run.ev = null; RunEvent.deed(-2, "나쁜 일"); room("unkneltHouse"); Mark.add(M[0], "dimEyes", 3); var f0 = run.food; pick("문 앞에 자루를 내려놓는다")');
  eq(ev('[RunEvent.curses(M[0]).length, P.soul, RunEvent.karma(), f0 - run.food]'), [0, 5, 0, 5]);
});

test('절하는 시간: 묘비에서 이름을 지웠을 때만 다섯 번째 선택지. 놓지 못하는 손: 순례자와 빵을 나누었을 때만 노래', () => {
  const ev = newRun();
  const n = (key, mem, v) => ev(`run.ev = null; ${mem ? `RunEvent.remember("${mem}", "${v}");` : ''} room("${key}"); RunEvent.scene().choices.length`);
  eq([n('kneelHour'), n('kneelHour', 'stone', 'erased'), n('kneelHour', 'stone', 'broke'), n('kneelHour', 'stone', 'flowers')], [4, 5, 5, 4]);
  eq([n('claspedRing'), n('claspedRing', 'pilgrim', 'fed'), n('claspedRing', 'pilgrim', 'drove')], [3, 4, 3]);
});

test('보스와 이어지는 표시: 대역의 왕관 4턴, 사제의 첫 의식 +2턴, 군중 체력 85%. 보스가 다르면 혼불 8', () => {
  const a = newRun('standIn');
  a('room("nextKings"); pick("언제 왕관을 벗느냐고 묻는다"); var st = bossBattle(), b = st.enemies.find(function (u) { return u.key === "standIn"; })');
  eq(a('[b.crown.left, P.soul]'), [4, 0]);
  const b = newRun('crownPriest');
  b('room("headRoom"); pick("틀린 치수를 불러 준다"); var st = bossBattle(), b = st.enemies.find(function (u) { return u.key === "crownPriest"; })'); eq(b('b.gimmick.riteLate'), 2);
  b('M.forEach(function (m) { m.hp = m.maxHp = 9999; }); st = bossBattle(); b = st.enemies.find(function (u) { return u.key === "crownPriest"; }); for (var i = 0; i < 6 && !(b.rite && b.rite.on); i++) Combat.endTurn(st)'); eq(b('b.rite.left'), 5);
  const c = newRun('mergedCrowd');
  c('room("claspedRing"); pick("칼을 대어 떼어 놓는다"); var st = bossBattle(), b = st.enemies.find(function (u) { return u.key === "mergedCrowd"; })'); eq(c('b.hp === Math.floor(b.maxHp * 0.85)'), true);
  const d = newRun('mergedCrowd'); d('room("nextKings"); pick("언제 왕관을 벗느냐고 묻는다")'); eq(d('[P.soul, RunEvent.flag("crownStay")]'), [8, false]);
});

test('말씀을 받아 적는 방: 3막에서 쓰러뜨린 보스의 종이 한 장만 보인다', () => {
  const see = b => { const ev = newRun('standIn', b); return ev('room("scribeRoom"); RunEvent.scene().choices.slice(3).map(function (c) { return c.label.slice(0, 2); })'); };
  eq([see('frozenColossus'), see('mirrorLady'), see('frostBroker')], [['거신'], ['호수'], ['장부']]);
});

test('이어지는 장면: 여덟 번째 왕, 빈 작업실, 열세 번째 사람. 고른 대원이 이어지고 레벨이 오른다', () => {
  const ev = newRun();
  ev('room("nextKings"); var o = pick("빈자리에 앉는다", M[1].key); pick("손 드는 법을 끝까지 배운다")'); eq(ev('[o.next, Level.of(M[1]), RunEvent.curses(M[1]).length, run.inNode]'), [true, 2, 1, null]);
  ev('room("headRoom"); pick("견습에게 달아나라고 한다"); pick("관을 모두 부순다")'); eq(ev('[RunEvent.karma(), P.soul]'), [1, 10]);
  ev('var h = M[0].maxHp; room("claspedRing"); pick("비어 있는 손을 잡는다", M[0].key); pick("한 번만 더 숨을 맞춘다")'); eq(ev('[Level.of(M[0]), M[0].maxHp < h + 8]'), [2, true]);
});

test('모든 이벤트: 장면마다 글이 다르다 (갈라진 장면에 다른 장면의 글이 들어가지 않는다)', () => {
  const ev = load();
  eq(ev(`Object.keys(GAME_EVENTS).filter(function (k) { var d = GAME_EVENTS[k], t = [d.text].concat(Object.keys(d.pages || {}).map(function (p) { return d.pages[p].text; })).filter(Boolean); return t.some(function (x, i) { return t.indexOf(x) !== i; }); })`), []);
});
