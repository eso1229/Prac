// 공통 이벤트 12~21 (구현 44번, content/events-common.md): 도박(정수 걸기), 정수 제거·팔기·사기, 강화(확정·실패 무해·2개 시도), 식량 함정
'use strict';
const { load, test, eq, ok } = require('../lib');

function newRun(seed) {
  const ev = load();
  ev(`Run.create(${seed || 4}); Party.recruit(run.party); run.gold = 500; run.food = 20; var M = run.party.members, P = run.party;
      function room(key) { run.rooms = []; var nd = Run.addRoom("event", true); Run.enter(nd.id); nd.event = null; return RunEvent.start(key); }
      function sc() { return RunEvent.scene(); }`);
  return ev;
}

test('해골 도박사: 정수를 걸면 같은 등급 공용 정수 2개, 또는 잃고 골드 60 + 길잡이. 걸 정수가 없으면 고를 수 없다', () => {
  const ev = newRun();
  ev('room("skullGambler")');
  eq(ev('RunEvent.why(sc().choices[1])'), '조건이 맞지 않는다');
  const seen = {};
  for (let s = 1; s <= 12; s++) {
    const e2 = newRun(s);
    e2('P.inv = [{ key: "giant", lv: 0 }]; room("skullGambler"); var g0 = run.gold, o = RunEvent.choose(1)');
    const r = e2('[P.inv.length, P.inv.map(function (e) { return GAME_ESSENCES[e.key].grade; }), run.gold - g0, M.some(function (m) { return Mark.list(m).some(function (x) { return x.key === "pathfinder"; }); })]');
    if (r[0] === 3) { eq(r[1], ['rare', 'rare', 'rare']); eq(r[2], 0); seen.win = 1; }
    else { eq(r[0], 0); eq(r[2], 60); eq(r[3], true); seen.lose = 1; }
  }
  ok(seen.win && seen.lose, '이기고 지는 경우가 모두 나온다');
});

test('식지 않은 화장로: 고른 장착 정수 제거 + 그 대원 회복 20%. 골드 40이면 다른 대원끼리 2개', () => {
  const ev = newRun();
  ev('Party.equipNew(P, M[0].key, "hunter"); Party.equipNew(P, M[1].key, "thief"); Party.equipNew(P, M[1].key, "giant"); M[0].hp = 50; room("pyre")');
  ev('var o = RunEvent.choose(0, ["m:" + M[0].key + ":0"])');
  eq(ev('[M[0].essences.length, M[0].hp, o.done]'), [0, 70, true]);
  ev('Party.equipNew(P, M[0].key, "hunter"); room("pyre"); var g0 = run.gold; RunEvent.choose(1, ["m:" + M[0].key + ":0", "m:" + M[1].key + ":1"])');
  eq(ev('[M[0].essences.length, M[1].essences.map(function (e) { return e.key; }), g0 - run.gold]'), [0, ['thief'], 40]);
});

test('망각의 우물: 고른 대원의 장착 정수 모두 제거 + 최대 체력 +10% + 길잡이 (정수가 없는 대원은 고를 수 없다)', () => {
  const ev = newRun();
  ev('Party.equipNew(P, M[1].key, "hunter"); Party.equipNew(P, M[1].key, "thief"); room("lethe")');
  eq(ev('RunEvent.choose(0, M[0].key)'), null);
  ev('var hp0 = M[1].maxHp; RunEvent.choose(0, M[1].key)');
  eq(ev('[M[1].essences.length, M[1].maxHp, M[1].marks[0].key]'), [0, ev('hp0 + 10'), 'pathfinder']);
});

test('이종족 정수 사냥꾼: 팔면 상점 가격의 40% (보유·장착 모두), 골드 90으로 몬스터 정수 3개 중 1개', () => {
  const ev = newRun();
  ev('P.inv = [{ key: "bloodKnight", lv: 0 }]; Party.equipNew(P, M[0].key, "oldCommander"); room("essHunter"); var g0 = run.gold; RunEvent.choose(0, ["inv:0"])');
  eq(ev('[P.inv.length, run.gold - g0]'), [0, 60]);
  ev('room("essHunter"); g0 = run.gold; RunEvent.choose(0, ["m:" + M[0].key + ":0"])');
  eq(ev('[M[0].essences.length, run.gold - g0]'), [0, 100]);
  ev('room("essHunter"); g0 = run.gold; var o = RunEvent.choose(1)');
  eq(ev('[g0 - run.gold, run.pendingReward.choices.length, run.pendingReward.choices.every(function (k) { return !!GAME_ENEMIES[k]; }), run.pendingReward.src]'), [90, 3, true, 'event']);
});

test('떠돌이 세공사: 골드 50이면 확정 / 그냥 보면 실패해도 저주가 없다. 밤샘 수련: 몰아치면 피해 25% + 그 대원 정수 2개 시도', () => {
  const ev = newRun();
  eq(ev('RunEvent.can("wanderJeweler", 1)'), false, '강화할 정수가 없다');
  ev('Party.equipNew(P, M[0].key, "hunter"); Party.equipNew(P, M[0].key, "thief"); room("wanderJeweler"); RunEvent.choose(0, ["m:" + M[0].key + ":0"])');
  eq(ev('M[0].essences[0].lv'), 1);
  let fail = 0;
  for (let s = 1; s <= 15; s++) {
    const e2 = newRun(s);
    e2('Party.equipNew(P, M[0].key, "hunter"); room("wanderJeweler"); RunEvent.choose(1, ["m:" + M[0].key + ":0"])');
    if (e2('M[0].essences[0].lv') === 0) { fail++; eq(e2('Mark.list(M[0]).length'), 0, '실패해도 저주 없음'); }
  }
  ok(fail > 0, '실패가 나온다');
  ev('room("nightVigil"); var hp = M[0].hp, o = RunEvent.choose(1, M[0].key)');
  eq(ev('[M[0].hp, o.lines.filter(function (l) { return /강화/.test(l); }).length]'), [ev('hp - 25'), 2]);
  ev('room("nightVigil"); var f0 = run.food; RunEvent.choose(0, ["m:" + M[0].key + ":1"])');
  eq(ev('[f0 - run.food, M[0].essences[1].lv >= 1]'), [3, true]);
});

test('참회의 채찍: 고른 정수의 대원이 맞고, 그 정수 제거 + 강철 피부. 식량 함정 3개는 떠날 수 없다', () => {
  const ev = newRun();
  ev('Party.equipNew(P, M[2].key, "hunter"); room("penanceWhip"); var hp = M[2].hp; RunEvent.choose(0, ["m:" + M[2].key + ":0"])');
  eq(ev('[M[2].hp, M[2].essences.length, M[2].marks[0].key]'), [ev('hp - 15'), 0, 'steelSkin']);
  ev('run.food = 10; room("rottenFood"); var f0 = run.food; RunEvent.choose(0)');
  eq(ev('f0 - run.food'), 2, '30%와 최소 2 중 큰 쪽 (7×0.3 = 2)');
  ev('run.food = 3; room("wildDogs")');
  eq(ev('RunEvent.why(sc().choices[0])'), '식량이 모자라다');
  eq(ev('["rats", "rottenFood", "wildDogs"].map(function (k) { return GAME_EVENTS[k].choices.some(function (c) { return c.leave; }); })'), [false, false, false]);
  eq(ev('Object.keys(GAME_EVENTS).filter(function (k) { return !GAME_EVENTS[k].dev && GAME_EVENTS[k].pool === "common"; }).length'), 21, '공통 이벤트 21개');
});
