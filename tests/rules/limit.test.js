// 턴 제한 (잿바람): 25턴(보스 30턴)이 지나면 아군만 최대 체력 10%, 3턴마다 +10%p. 끝나지 않는 전투가 없다
'use strict';
const { load, test, eq, ok } = require('../lib');
function setup(boss, code) {
  const ev = load();
  ev(`GAME_ENEMIES.bag = { name: '자루', hp: 9999, atk: 0, def: 0, mag: 0, boss: ${!!boss}, acts: [{ id: 'idle', name: '가만히', w: 1, target: 'self', fx: [] }] };
      var st = Combat.begin({ seed: 3, allies: [{ key: 'a', name: '갑' }, { key: 'b', name: '을' }], enemies: [{ key: 'bag' }], deck: [] });
      var A = st.allies[0], E = st.enemies[0]; function to(n) { while (st.turn < n && !st.over) Combat.endTurn(st); } ${code || ''}`);
  return ev;
}
test('일반 전투: 25턴까지 피해 없음, 26~28턴 10%, 29턴부터 20%, 방어막 무시, 적은 받지 않는다. 결국 패배로 끝난다', () => {
  const ev = setup(false, 'to(25)');
  eq(ev('A.hp'), 100);
  eq(ev('to(26), A.hp'), 90);
  eq(ev('to(28), A.hp'), 70);
  eq(ev('to(29), A.hp'), 50);
  eq(ev('to(200), [st.over, st.turn, E.hp]'), ['lose', 32, 9999], '50 → 30 → 10 → 쓰러진다');
});
test('보스 전투는 30턴까지. 표시는 3턴 전부터 (다음에 받을 피해)', () => {
  const ev = setup(true, 'to(27)');
  eq(ev('Limit.info(st)'), null);
  eq(ev('to(28), Limit.info(st)'), { stage: 1, pct: 0.1, left: 3 });
  eq(ev('to(30), [A.hp, Limit.info(st).left]'), [100, 1]);
  eq(ev('to(31), [A.hp, Limit.info(st)]'), [90, { stage: 1, pct: 0.1, left: 0 }]);
  eq(ev('to(33), Limit.info(st).stage'), 2);
});
test('회복이 많아도 끝난다: 매 턴 체력을 가득 채워도 단계가 올라 쓰러진다', () => {
  const ev = setup(false, 'for (var i = 0; i < 100 && !st.over; i++) { st.allies.forEach(function (u) { if (u.hp > 0) u.hp = u.maxHp; }); Combat.endTurn(st); }');
  eq(ev('st.over'), 'lose');
  ok(ev('st.turn <= 55'));
});
