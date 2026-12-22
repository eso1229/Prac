// 마을 (구현 47번, content/town.md): 막 보스 → 보스 보상 → 마을(자동 회복, 게시판) → [출발] → 다음 막
'use strict';
const { load, test, eq, ok } = require('../lib');

// 1막 보스를 이긴 상태까지
function bossWin(ev, seed) {
  ev(`Run.create(${seed}); Party.recruit(run.party); run.progress = Run.need(1); var id = Run.explore()[0]; Run.enter(id);
      var st = Combat.begin(Object.assign({ seed: 1 }, Run.battleSetup(id)));
      st.allies[0].hp = 7; st.enemies.filter(Boss.is).forEach(function (e) { e.hp = 0; }); Combat.result(st); var r = Run.afterBattle(st);`);
}

test('1막 보스를 이기면 마을에 도착하고, 살아 있는 대원은 모두 체력 최대. 보스 보상은 그대로 받는다', () => {
  const ev = load();
  bossWin(ev, 3);
  eq(ev('[r.result, r.actClear, run.act, run.town.act, Run.inTown()]'), ['win', 1, 2, 1, true]);
  ok(ev('run.party.members.every(function (m) { return m.hp === m.maxHp; })'), '체력 최대');
  ok(ev('!!run.pendingReward && run.pendingReward.choices.length > 0'), '보스 보상');
  ev('Run.takeReward(null)');
  eq(ev('Run.inTown()'), true, '보상을 받아도 마을에 있다');
});

test('게시판은 다음 막 보스와 기믹 한 줄을 보여 준다', () => {
  const ev = load();
  bossWin(ev, 4);
  const b = ev('Run.board()');
  eq([b.key, b.name], [ev('run.bosses[1]'), ev('Run.bossName(2)')]);
  ok(b.note && b.hint, '게시판 글과 기믹 한 줄');
  ok(ev('BOSS_POOL[1].concat(BOSS_POOL[2]).every(function (k) { return GAME_ENEMIES[k].boardNote && GAME_ENEMIES[k].boardHint; })'), '1막·2막 보스도 게시판 글이 있다');
});

test('마을은 저장·이어하기에 남고, [출발]하면 2막 탐색(탐색도 0)으로', () => {
  const ev = load();
  bossWin(ev, 5);
  ev('Run.takeReward(null); var txt = Run.write(); run = null; Run.read(txt)');
  eq(ev('[Run.inTown(), run.town.act, run.act]'), [true, 1, 2]);
  eq(ev('Run.leaveTown()'), true);
  eq(ev('[Run.inTown(), run.progress, Run.leaveTown()]'), [false, 0, false]);
  ok(ev('Run.explore().length > 0'), '2막 탐색');
});

test('마지막 막 보스를 이기면 마을 없이 원정 완료', () => {
  const ev = load();
  ev(`Run.create(6); run.act = MAP_CONFIG.acts; run.progress = Run.need(run.act); var id = Run.explore()[0]; Run.enter(id);
      var st = Combat.begin(Object.assign({ seed: 1 }, Run.battleSetup(id))); st.enemies.forEach(function (e) { e.hp = 0; }); Combat.result(st); var r = Run.afterBattle(st);`);
  eq(ev('[r.result, run.over, !!run.town]'), ['clear', 'clear', false]);
});
