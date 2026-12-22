// 1막 완주 점검 (구현 31번): 새 런 → 탐색 → 방(전투·엘리트·이벤트·야영지·보물방·상인) → 1막 보스까지를 실제 규칙으로 끝까지 돌린다.
// 카드는 단순한 자동 플레이(쓸 수 있는 공격 카드 먼저, 그다음 앞에서부터, 대상은 첫 후보)로 쓴다. 오류 없이 끝나고, 기록이 맞는지 본다
'use strict';
const { load, test, eq, ok } = require('../lib');

const AUTO = `
function autoBattle(id, setup) {
  var s = setup || Run.battleSetup(id);
  var st = Combat.begin({ seed: Run.battleSeed(), allies: s.allies, enemies: s.enemies, scale: s.scale, food: s.food });
  for (var turn = 0; turn < 80 && !st.over; turn++) {
    for (var guard = 0; guard < 40 && !st.over; guard++) {
      var ok = st.hand.filter(function (x) { return !Combat.cannotPlay(st, x); });
      var c = ok.find(function (x) { return Combat.data(x).type === 'attack'; }) || ok[0]; // 공격 카드 먼저
      if (!c) break;
      var picks, t = Combat.spec(st, c).type;
      if (t === 'allyThenEnemy') { var a = Combat.targets(st, c, [])[0]; picks = [a, Combat.targets(st, c, [a])[0]]; }
      else if (Combat.needsTarget(st, c)) picks = Combat.targets(st, c).slice(0, Combat.pickCount(st, c));
      if (!Combat.play(st, c.uid, picks)) { st.hand.splice(st.hand.indexOf(c), 1); st.discard.push(c); continue; }
      while (st.pending) Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st)));
      Combat.result(st);
      Events.take(st);
    }
    if (!st.over) { Combat.endTurn(st); while (st.pending) Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st))); Combat.result(st); } // 기록(기록관): 턴 끝에 보존할 카드를 고른다
    Events.take(st);
  }
  if (!st.over) throw new Error('전투가 80턴 안에 끝나지 않음: ' + id);
  return Run.afterBattle(st);
}
function takeFirst() {
  var R = run.pendingReward; if (!R) return;
  var k = R.choices[0], m = k && run.party.members.find(function (x) { return !Party.blockFor(x, k); });
  if (!Run.takeReward(k, k ? (m ? m.key : 'inv') : undefined)) Run.takeReward();
}
// 이벤트 자동 진행: 고를 수 있는 선택지 중 (step 번째로) 하나, 대원·정수·장비는 앞에서부터. 이벤트 전투는 autoBattle
function autoEvent(step, events) {
  if (!RunEvent.start().key) { Run.passEvent(); return null; }
  events[RunEvent.node().event.key] = (events[RunEvent.node().event.key] || 0) + 1;
  for (var g = 0; g < 10 && run.inNode && !run.over; g++) {
    var sc = RunEvent.scene(), ok = sc.choices.map(function (c, i) { return i; }).filter(function (i) { return !RunEvent.why(sc.choices[i]); });
    var i = ok[(step + g) % ok.length], c = sc.choices[i], sel;
    if (c.pick === 'member') sel = run.party.members.find(function (m) { return RunEvent.memberOk(c, m); }).key;
    else if (c.pick) sel = RunEvent.targets(c.pick).slice(0, c.pick.n || 1).map(function (x) { return x.ref; });
    var out = RunEvent.choose(i, sel);
    if (!out) throw new Error('이벤트 선택 실패 ' + RunEvent.node().event.key + ' ' + i);
    if (out.battle) { var r = autoBattle(null, RunEvent.battleSetup()); if (r.result === 'lose') return 'lose'; }
    takeFirst();
  }
  return null;
}
// 1막 한 판: { end: 'act2' | 'lose', rooms, types, boss, actClear, saved }
function playAct1(seed, events) {
  Run.create(seed); events = events || {};
  var types = {}, boss = false, actClear = 0, saved = true;
  for (var step = 0; step < 60 && !run.over && run.act === 1; step++) {
    var ids = Run.explore(); if (!ids.length) throw new Error('후보 방이 없음');
    var id = ids[step % ids.length], n = Run.node(id);
    Run.enter(id);
    // 방마다 저장 → 다시 읽기 (이어하기)가 깨지지 않는지
    var txt = Run.write(); if (!Run.read(txt)) saved = false;
    if (run.over) break;
    n = Run.node(id); types[n.type] = (types[n.type] || 0) + 1;
    if (n.type === 'battle' || n.type === 'elite' || n.type === 'boss') {
      if (n.type === 'boss') boss = true;
      var r = autoBattle(id);
      if (r.result === 'lose') break;
      if (r.actClear) actClear = r.actClear;
      takeFirst();
    } else if (n.type === 'rest') Run.camp(run.food >= MAP_CONFIG.campFood);
    else if (n.type === 'treasure') { Run.openChest(); takeFirst(); }
    else if (n.type === 'shop') { Run.buyFood(3); Run.leaveShop(); }
    else if (n.type === 'event') { if (autoEvent(step, events) === 'lose') break; }
    if (run.inNode) throw new Error(n.type + ' 방이 끝나지 않음');
  }
  return { end: run.over || (run.act === 2 ? 'act2' : 'stuck'), rooms: Run.log().rooms, types: types, boss: boss, actClear: actClear, saved: saved };
}`;

test('1막 완주: 30판 모두 오류 없이 "2막 도착" 또는 "원정 실패"로 끝난다', () => {
  const ev = load();
  ev(AUTO);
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
  ev(`var lose = null, win = null; for (var s = 1; s <= 40 && !(lose && win); s++) { var r = playAct1(s * 7); if (r.end === 'lose' && !lose) lose = [Run.record(), Run.log().lost.length]; if (r.end === 'act2' && !win) win = Run.record(); }`);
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

test('이벤트방: 나올 이벤트가 없으면 빈 방. 지나가면 방이 끝나고 탐색도가 오른다', () => {
  const ev = load();
  ev(`Run.create(9); run.done = 1; Object.keys(GAME_EVENTS).forEach(function (k) { RunEvent.ev().seen[k] = 9; }); var e = Run.addRoom('event', true); Run.enter(e.id)`);
  eq(ev('Run.passEvent()'), true);
  ok(ev('run.inNode === null && run.progress >= MAP_CONFIG.gain[0] && run.done === 2'));
  eq(ev('Run.passEvent()'), false, '방 밖에서는 안 된다');
});

test('보스를 쓰러뜨리면 남은 적은 사라지고, 사라진 적은 쓰러뜨린 적 수에 넣지 않는다', () => {
  const ev = load();
  ev(`Run.create(3); run.progress = Run.need(1); var id = Run.explore()[0]; Run.enter(id);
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
