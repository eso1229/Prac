// 2막 고유 이벤트 6 (content/events-act2.md): 보스와 이어지는 표시, 1막 보스를 기억하는 장례
'use strict';
const { load, test, eq, ok } = require('../lib');

const KEYS = ['sunMoonGate', 'emptyDock', 'lastRehearsal', 'embalmRoom', 'bossFuneral', 'sleepIncense'];
function newRun(boss, first) {
  const ev = load();
  ev(`Run.create(6); run.act = 2; run.bosses = ["${first || 'funeralBell'}", "${boss || 'sunStatue'}", "mirrorLady"]; run.gold = 500; run.food = 20; run.party.soul = 0; var M = run.party.members, P = run.party;
      function room(key) { run.rooms = []; run.inNode = null; var nd = Run.addRoom("event", true); Run.enter(nd.id); nd.event = null; return RunEvent.start(key); }
      function pick(label, who) { var i = RunEvent.scene().choices.findIndex(function (c) { return c.label === label; }); return RunEvent.choose(i, who); }
      function lineup() { run.rooms = []; run.inNode = null; var b = Run.addRoom("boss", true); return Run.battleSetup(b.id).enemies; }`);
  return ev;
}

test('2막 고유 이벤트 6개: 2막에서만, 가중치 3. 모든 장면이 이어지고 값 없이 고를 수 있는 길이 있다', () => {
  const ev = newRun();
  eq(ev('Object.keys(GAME_EVENTS).filter(function (k) { return GAME_EVENTS[k].pool === 2 && GAME_EVENTS[k].w === 3; })'), KEYS);
  eq(ev('[RunEvent.can("emptyDock", 2), RunEvent.can("emptyDock", 1), RunEvent.can("emptyDock", 3), RunEvent.weight(GAME_EVENTS.emptyDock)]'), [true, false, false, 3]);
  eq(ev(`${JSON.stringify(KEYS)}.filter(function (k) { var d = GAME_EVENTS[k], P = d.pages || {};
    return [d].concat(Object.keys(P).map(function (p) { return P[p]; })).some(function (s) { return s.choices.every(function (c) { return c.cost || c.need || c.when; }) || s.choices.some(function (c) { return c.go && !P[c.go]; }); }) || (d.starts || []).some(function (s) { return !P[s.page]; }); })`), []);
});

test('모든 장면의 모든 선택지를 골라도 오류가 없다 (보스 3종 × 1막 보스 3종)', () => {
  [['sunStatue', 'funeralBell'], ['heresyJudge', 'graveDigger'], ['choirMaster', 'ashBride']].forEach(([b, a]) => {
    const ev = newRun(b, a);
    const n = ev(`var N = 0; RunEvent.remember("robber", "paid"); Party.equipNew(P, M[0].key, "embalmer"); Gear.gain(P, "devSword", 0, 1);
      ${JSON.stringify(KEYS)}.forEach(function (k) { [null].concat(Object.keys(GAME_EVENTS[k].pages || {})).forEach(function (pg) { var sc = pg ? GAME_EVENTS[k].pages[pg] : GAME_EVENTS[k];
        sc.choices.forEach(function (c, i) { M.forEach(function (m) { m.hp = m.maxHp; }); run.gold = 500; run.food = 20; room(k); var e = RunEvent.node().event; e.page = pg; e.who = M[0].key;
          var idx = RunEvent.scene().choices.findIndex(function (x) { return x.label === c.label; });
          var out = RunEvent.choose(idx, c.pick === "member" ? M[0].key : c.pick ? ["inv:0"] : undefined); if (out) N++; else throw new Error(k + "/" + pg + "/" + c.label); }); }); }); N`);
    ok(n >= 40, n);
  });
});

test('쓰러뜨린 것의 장례: 1막에서 이긴 보스에 따라 다른 장면', () => {
  const page = a => newRun('sunStatue', a)('room("bossFuneral").page');
  eq([page('funeralBell'), page('graveDigger'), page('ashBride')], ['bell', 'spade', 'veil']);
});

test('해의 문, 달의 문: 사슬을 끊으면 두 성상이 체력 80%로 시작. 다른 보스면 혼불 5', () => {
  let ev = newRun('sunStatue');
  ev('room("sunMoonGate"); pick("두 문을 잇는 사슬을 끊는다", M[0].key); var L = lineup()');
  ok(ev('L.length === 2 && L.every(function (e) { return e.hp === Math.floor(e.maxHp * 0.8); })'));
  ok(ev('Combat.begin(Object.assign({ seed: 1 }, { allies: Party.battleAllies(P), enemies: L, deck: [] })).enemies.every(function (u) { return u.hp < u.maxHp; })'));
  eq(ev('P.soul'), 0);
  ev = newRun('choirMaster');
  ev('room("sunMoonGate"); pick("두 문을 잇는 사슬을 끊는다", M[0].key)');
  eq(ev('[P.soul, RunEvent.flag("statueCrack")]'), [5, false]);
});

test('비어 있는 피고석과 끝나지 않는 연습: 재판장의 기사, 성가대장의 망령이 빠진다', () => {
  let ev = newRun('heresyJudge');
  ev('room("emptyDock"); pick("한 명이 피고석에 선다", M[1].key)');
  eq(ev('RunEvent.node().event.page'), 'stand');
  ev('pick("기사에게 무엇을 지키느냐고 묻는다")');
  eq(ev('lineup().map(function (e) { return e.key; })'), ['heresyJudge', 'inquisitor']);
  eq(ev('M[1].marks.map(function (m) { return m.key; })'), ['graveGrudge']);
  ev = newRun('choirMaster');
  ev('room("lastRehearsal"); pick("악보를 찢는다")');
  eq(ev('lineup().map(function (e) { return e.key; })'), ['cryptKnight', 'choirMaster']);
});

test('졸음을 부르는 향: 방부사의 정수와 도굴꾼의 기억이 있으면 선택지가 는다', () => {
  const ev = newRun();
  const n = () => ev('RunEvent.scene().choices.length');
  ev('room("sleepIncense")'); eq(n(), 3);
  ev('RunEvent.remember("robber", "paid")'); eq(n(), 4);
  ev('Party.equipNew(P, M[0].key, "embalmer")'); eq(n(), 5);
  ev('RunEvent.remember("robber", "chased")'); eq(n(), 4);
});
