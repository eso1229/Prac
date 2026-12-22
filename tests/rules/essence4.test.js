// 2막 엘리트 정수 3 (구현 56번, content/essences-list-6.md): 결속·질풍·성물함
'use strict';
const { load, test, eq, ok } = require('../lib');

function setup(ess, enemies) {
  const ev = load();
  ev(`var st = Combat.begin({ seed: 3, allies: [{ key: 'a', name: '갑', essences: ${JSON.stringify(ess[0] || [])} }, { key: 'b', name: '을', essences: ${JSON.stringify(ess[1] || [])} }, { key: 'c', name: '병', essences: ${JSON.stringify(ess[2] || [])} }],
        enemies: ${JSON.stringify((enemies || ['cryptKnight', 'choirWraith', 'embalmer']).map(k => ({ key: k, hp: 500 })))}, deck: [] });
      var A = st.allies[0], B = st.allies[1], C = st.allies[2], E = st.enemies; st.ap = 100;
      function play(id, owner, picks) { var c = { uid: 'c' + Math.random(), id: id, owner: owner.uid }; st.hand.push(c); Combat.play(st, c.uid, picks ? picks.map(function (u) { return u.uid; }) : undefined); return c; }
      function act(u, id, target) { u.intent = { act: id, target: target ? target.uid : null }; Combat.enemyAct(st, u); }`);
  return ev;
}

test('2막 엘리트 정수 3종: 카드가 모두 있고 강화할 수 없다 (결속 에픽·질풍 희귀·성물함 에픽)', () => {
  const ev = load();
  ok(ev('ESSENCE_GROUPS.act2Elite.every(function (k) { return GAME_ESSENCES[k].cards.every(function (c) { return !!GAME_CARDS[c.id]; }) && !EssUp.can(k); })'));
  eq(ev('ESSENCE_GROUPS.act2Elite.map(function (k) { return GAME_ESSENCES[k].grade; }).join()'), 'epic,rare,epic');
});

test('결속: 다른 아군 1명당 받는 피해 -10%. 지휘 검은 다른 아군 1명당 +ATK×0.3. 기사단 돌격은 1열 적만 밀기', () => {
  const ev = setup([['deathCommander']]);
  eq(ev('[A.allyN, Trait.dmgPct(E[0], A, {})]'), [2, -20]);
  ev('Combat.damage(st, null, B, 999, "phys", true); Mon.refresh(st)');
  eq(ev('Trait.dmgPct(E[0], A, {})'), -10);
  ev('var h = E[0].hp; play("cmSword", A, [E[0]])');
  eq(ev('h - E[0].hp'), 23 + 3, '다른 아군 1명');
  ev('var k1 = E[1].key; play("cmCharge", A)');
  eq(ev('[E[0].pos, E[1].pos, E[1].key === k1]'), [2, 1, true]);
});

test('질풍: 적 턴마다 처음 받는 단일 공격은 -70%. 창 돌격은 이번 턴 자리를 옮겼으면 +ATK×0.9. 선회는 맨 뒤로 (맨 뒤면 맨 앞)', () => {
  const ev = setup([['wraithRider']]);
  ev('Mon.enemyTurnStart(st); act(E[0], "cleave", A); var l1 = 100 - A.hp; act(E[0], "cleave", A); var l2 = 100 - A.hp - l1');
  eq(ev('[l1, l2]'), [Math.floor(14 * 0.3), 14]);
  ev('Mon.allyTurnStart(st); var h = E[0].hp; play("rdLance", A, [E[0]])');
  eq(ev('h - E[0].hp'), 21);
  ev('play("rdWheel", A)');
  eq(ev('[A.pos, Status.has(A, "rage"), Combat.cannotPlay(st, { id: "cmOath", owner: A.uid }) ? 1 : 0]'), [3, true, 1]);
  ev('h = E[0].hp; play("rdLance", A, [E[0]])');
  eq(ev('h - E[0].hp'), Math.floor(30 * 1.25), '자리를 옮긴 뒤 +9, 격앙 +25%');
  ev('play("rdWheel", A)');
  eq(ev('A.pos'), 1);
});

test('성물함 세우기: 이번 전투 쓰러질 피해를 받으면 체력 1 (1번). 봉인된 이름: 일회용 카드가 제외될 때 뽑기 1 + 행동력 +5 + 방어막', () => {
  const ev = setup([['archbishop']]);
  ev('st.deck = [{ uid: "d1", id: "basicAttack", owner: B.uid }, { uid: "d2", id: "basicAttack", owner: B.uid }, { uid: "d3", id: "basicAttack", owner: B.uid }]; st.ap = 50; play("abRelic", A)');
  eq(ev('[st.ap, st.hand.length, A.shield, st.exile.length]'), [50 - 20 + 5, 1, 8, 1]);
  ev('Combat.damage(st, null, A, 999, "phys", true)');
  eq(ev('A.hp'), 1);
  ev('Combat.damage(st, null, A, 999, "phys", true)');
  eq(ev('A.hp'), 0);
  ev('play("abRelics", B)');
  eq(ev('st.hand.length'), 1 + 2, '봉인된 대원이 쓰러지면 더는 뽑지 않는다');
});
