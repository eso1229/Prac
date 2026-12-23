// 1막 완주 점검 (구현 31번): 새 런 → 탐색 → 방(전투·엘리트·이벤트·야영지·보물방·상인) → 1막 보스까지를 실제 규칙으로 끝까지 돌린다.
// 카드는 단순한 자동 플레이(쓸 수 있는 공격 카드 먼저, 그다음 앞에서부터, 대상은 첫 후보)로 쓴다. 오류 없이 끝나고, 기록이 맞는지 본다
'use strict';
const { load, test, eq, ok } = require('../lib');

const { AUTO } = require('../autoplay');
// 여기서는 난이도가 아니라 흐름(보스 → 마을까지 오류 없이)을 본다. 단순한 자동 플레이도 가끔 이기도록 적 공격만 낮춘다
const EASY = 'ENEMY_SCALE.act[1].atk = 1.4';

test('1막 완주: 30판 모두 오류 없이 "2막 도착" 또는 "원정 실패"로 끝난다', () => {
  const ev = load();
  ev(AUTO);
  ev(EASY);
  const res = ev(`var EVS = {}, out = []; for (var s = 1; s <= 30; s++) out.push(playAct1(s * 101, EVS)); out`);
  ok(ev('Object.keys(EVS).length') >= 6, '여러 이벤트가 실제로 나온다 ' + ev('JSON.stringify(EVS)'));
  const ends = {};
  res.forEach(r => { ends[r.end] = (ends[r.end] || 0) + 1; });
  ok(res.every(r => r.end === 'act2' || r.end === 'lose'), JSON.stringify(ends));
  ok(ends.act2 > 0, '1막 보스를 이긴 판이 있다 ' + JSON.stringify(ends));
  ok(res.every(r => r.saved), '방마다 저장·이어하기');
  ok(res.filter(r => r.end === 'act2').every(r => r.boss && r.actClear === 1), '2막 도착 = 보스를 이겨 1막 돌파');
  const types = {};
  res.forEach(r => Object.keys(r.types).forEach(k => { types[k] = (types[k] || 0) + r.types[k]; }));
  ok(['battle', 'elite', 'event', 'rest', 'treasure', 'shop', 'boss'].every(k => types[k] > 0), '방 7종이 모두 나온다 ' + JSON.stringify(types));
});

test('원정 기록: 방 수·쓰러뜨린 적·카드 횟수·잃은 대원·실패 원인', () => {
  const ev = load();
  ev(AUTO);
  ev(EASY);
  ev(`var lose = null, win = null; for (var s = 1; s <= 150 && !(lose && win); s++) { var r = playAct1(s * 7); if (r.end === 'lose' && !lose) lose = [Run.record(), Run.log().lost.length]; if (r.end === 'act2' && !win) win = Run.record(); }`);
  const win = ev('win'), lose = ev('lose');
  ok(win && lose, '이긴 판과 진 판을 모두 찾았다');
  ok(win.rooms > 3 && win.kills >= win.wins && win.wins >= 2, JSON.stringify(win));
  ok(win.top && GAME_CARDS_OK(ev, win.top[0]) && win.top[1] > 0, '가장 많이 쓴 카드');
  eq(win.act, 2);
  eq(win.cause, null, '이긴 판은 실패 원인이 없다');
  ok(['battle', 'elite', 'boss', 'hunger'].indexOf(lose[0].cause) >= 0, '실패 원인 ' + lose[0].cause);
  ok(lose[0].lost.length >= 2, '전멸하면 잃은 대원에 모두 들어간다');
});
function GAME_CARDS_OK(ev, id) { return ev(`!!GAME_CARDS[${JSON.stringify(id)}]`); }

test('굶주림으로 전멸하면 실패 원인은 굶주림, 잃은 대원이 기록된다', () => {
  const ev = load();
  ev(`Run.create(5); run.food = 0; run.party.members.forEach(function (m) { m.hp = 5; }); Run.enter(Run.explore()[0])`);
  eq(ev('[run.over, Run.record().cause, Run.record().lost.length, Run.record().rooms]'), ['lose', 'hunger', 2, 1]);
});

test('이벤트방: 나올 이벤트가 없으면 빈 방. 지나가면 방이 끝나고 끝낸 방 수가 오른다', () => {
  const ev = load();
  ev(`Run.create(9); run.done = 1; Object.keys(GAME_EVENTS).forEach(function (k) { RunEvent.ev().seen[k] = 9; }); var e = Run.addRoom('event', true); Run.enter(e.id)`);
  eq(ev('Run.passEvent()'), true);
  ok(ev('run.inNode === null && run.done === 2'));
  eq(ev('Run.passEvent()'), false, '방 밖에서는 안 된다');
});

test('보스를 쓰러뜨리면 남은 적은 사라지고, 사라진 적은 쓰러뜨린 적 수에 넣지 않는다', () => {
  const ev = load();
  ev(`Run.create(3); run.pieces = Run.need(); var id = Run.explore()[0]; Run.enter(id);
      var st = Combat.begin(Object.assign({ seed: 1 }, Run.battleSetup(id)));
      var others = st.enemies.filter(function (e) { return !Boss.is(e); }).length;
      st.enemies.filter(Boss.is).forEach(function (e) { e.hp = 0; }); Combat.result(st); var r = Run.afterBattle(st);`);
  eq(ev('[r.result, r.actClear, run.act, Run.record().kills]'), ['win', 1, 2, ev('st.enemies.filter(Boss.is).length')]);
  ok(ev('others') >= 0);
});

test('카드를 쓰면 카드별 횟수가 쌓인다 (전투 뒤 원정 기록으로)', () => {
  const ev = load();
  ev(`Run.create(4); var id = Run.explore()[0]; Run.enter(id); var st = Combat.begin(Object.assign({ seed: 2 }, Run.battleSetup(id)));
      var c = st.hand.find(function (x) { return Combat.data(x).target === 'self' || !Combat.needsTarget(st, x); }) || st.hand[0];
      var p = Combat.needsTarget(st, c) ? Combat.targets(st, c).slice(0, Combat.pickCount(st, c)) : undefined; Combat.play(st, c.uid, p);
      st.enemies.forEach(function (e) { e.hp = 0; }); Combat.result(st); Run.afterBattle(st);`);
  eq(ev('Run.log().cards[c.id]'), 1);
});

test('옛 저장(기록 없음)도 읽고, 기록을 새로 만든다', () => {
  const ev = load();
  ev(`Run.create(2); delete run.log; var t = Run.write(); Run.read(t)`);
  eq(ev('JSON.stringify(Run.record())'), JSON.stringify({ act: 1, rooms: 0, kills: 0, wins: 0, top: null, lost: [], cause: null }));
});
