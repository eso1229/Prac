// 5막 완주 점검 (구현 58번, 4막 2026-12-24): 새 원정 → 1막 → 마을(게시판·선술집·상점·대장간) → 2막 → 마을 → 3막 → 마을 → 4막 보스 → 마을 → 전대 왕 → 원정 완료를 실제 규칙으로 끝까지 돌린다.
// 자동 플레이(tests/autoplay.js)는 서툴러서 2막까지 잘 못 간다. 그래서 대원을 세게 한 판(strong)으로 5막 내용을 모두 지나가 보고,
// 보통 판으로는 오류 없이 끝나는지만 본다
'use strict';
const { load, test, eq, ok } = require('../lib');
const { AUTO } = require('../autoplay');

test('5막 완주 (강한 파티 40판): 모두 원정 완료 또는 실패로 끝난다. 마을을 거치고, 2·3·4막 보스 3종씩과 방이 모두 나온다', () => {
  const ev = load();
  ev(AUTO);
  const res = ev('var out = []; for (var s = 1; s <= 40; s++) out.push(playRun(s * 131, {}, true)); out');
  const ends = {}, bosses = {}, types = {};
  res.forEach(r => { ends[r.end + r.act] = (ends[r.end + r.act] || 0) + 1; r.bosses.forEach(b => { bosses[b] = (bosses[b] || 0) + 1; }); Object.keys(r.types).forEach(k => { types[k] = (types[k] || 0) + r.types[k]; }); });
  ok(res.every(r => (r.end === 'clear' || r.end === 'lose') && r.act >= 2), JSON.stringify(ends));
  ok(ends.clear5 >= 26, // 난이도가 아니라 흐름을 보는 시험이라 우연에 걸리지 않게 여유를 둔다
    '대부분 원정 완료 ' + JSON.stringify(ends));
  ok(res.every(r => r.saved), '방마다 저장·이어하기');
  ok(res.every(r => r.town && r.town.indexOf('board') >= 0 && r.town.indexOf('tavern') >= 0 && r.town.indexOf('shop') >= 0), '마을의 게시판·선술집·상점');
  ok(['sunStatue', 'heresyJudge', 'choirMaster'].every(k => bosses[k] > 0), '2막 보스 3종 ' + JSON.stringify(bosses));
  ok(['frozenColossus', 'mirrorLady', 'frostBroker'].every(k => bosses[k] > 0), '3막 보스 3종 ' + JSON.stringify(bosses));
  ok(['standIn', 'crownPriest', 'mergedCrowd'].every(k => bosses[k] > 0), '4막 보스 3종 ' + JSON.stringify(bosses));
  ok(bosses.lateKing >= 26, '5막 전대 왕');
  ok(['battle', 'elite', 'event', 'rest', 'treasure', 'shop', 'boss'].every(k => types['2' + k] > 0 && types['3' + k] > 0 && types['4' + k] > 0 && types['5' + k] > 0), '2·3·4·5막 방 7종 ' + JSON.stringify(types));
  const win = res.find(r => r.end === 'clear').record;
  eq([win.act, win.cause], [5, null]);
  ok(win.rooms > 10 && win.wins > 5, JSON.stringify(win));
});

test('보통 파티 40판 이상: 오류 없이 원정 완료·실패로 끝나고, 2막에 도착한 판이 있다', () => {
  const ev = load();
  ev(AUTO);
  const res = ev('var out = []; for (var s = 1; s <= 40 || (s <= 160 && !out.some(function (r) { return r.act === 2; })); s++) out.push(playRun(s * 131)); out'); // 서툰 자동 플레이는 20판에 1판쯤 2막에 간다
  ok(res.every(r => r.end === 'clear' || r.end === 'lose'), JSON.stringify(res.map(r => r.end)));
  ok(res.some(r => r.act === 2), '2막 도착');
  ok(res.filter(r => r.end === 'lose').every(r => ['battle', 'elite', 'boss', 'hunger', 'event'].indexOf(r.record.cause) >= 0), '실패 원인 (이벤트 전투 포함)');
});

test('마지막 막(5막) 보스를 이기면 원정 완료: 보상·마을 없이 끝나고 기록은 5막', () => {
  const ev = load();
  ev(`Run.create(3); run.act = 5; Run.nearBoss(); var id = Run.explore()[0]; Run.enter(id);
      var st = Combat.begin(Object.assign({ seed: 1 }, Run.battleSetup(id))); st.enemies.forEach(function (e) { e.hp = 0; }); Combat.result(st); var r = Run.afterBattle(st);`);
  eq(ev('[Run.node(id).type, r.result, run.over, run.town || null, run.pendingReward || null, Run.record().act]'), ['boss', 'clear', 'clear', null, null, 5]);
});
