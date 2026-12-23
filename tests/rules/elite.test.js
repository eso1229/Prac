// 1막 엘리트 (구현 19번): 불굴, 처형자·처형 선고, 강령·소환·뼈 폭발·생명 흡수, 엘리트 조합
'use strict';
const { load, test, eq, ok } = require('../lib');

function setup(enemies) {
  const ev = load();
  ev(`var st = Combat.begin({ seed: 2, allies: [{ key: 'a', name: '갑' }, { key: 'b', name: '을' }], enemies: ${JSON.stringify(enemies.map(k => ({ key: k })))}, deck: [] });
      var A = st.allies[0], B = st.allies[1], E = st.enemies;
      function act(u, id, target) { u.intent = { act: id, target: target ? target.uid : null }; Combat.enemyAct(st, u); }`);
  return ev;
}

test('불굴: 처음으로 쓰러질 때 체력 1로 버티고 방어막 DEF×2, 두 번째는 쓰러진다', () => {
  const ev = setup(['gatekeeper', 'archer']);
  ev(`Combat.damage(st, A, E[0], 999)`);
  eq(ev('[E[0].hp, E[0].shield]'), [1, 30]);
  ev(`Combat.damage(st, A, E[0], 999, 'phys', true)`);
  eq(ev('E[0].hp'), 0);
});

test('방패벽: 적 전원 방어막, 반격 태세: 도발 + 반격', () => {
  const ev = setup(['gatekeeper', 'archer']);
  ev(`act(E[0], 'wall'); act(E[0], 'stance')`);
  eq(ev('[E[0].shield, E[1].shield, E[0].status.taunt, E[0].status.counter]'), [12, 12, 2, 2]);
});

test('처형자: 체력 30% 이하인 아군에게 피해 +50%', () => {
  const ev = setup(['executioner']);
  eq(ev(`Fx.calc(E[0], A, { op: 'dmg', stat: 'atk', k: 1 })`), 14);
  eq(ev(`A.hp = 30; Fx.calc(E[0], A, { op: 'dmg', stat: 'atk', k: 1 })`), 21);
});

test('처형 선고: 체력 비율이 가장 낮은 아군을 공개하고, 다음 턴 참수가 그 아군을 친다', () => {
  const ev = setup(['executioner']);
  ev(`B.hp = 60; var u = E[0]; u.hist = []; while (!u.intent || u.intent.act !== 'sentence') { u.nextAct = null; Combat.chooseIntents(st); }`);
  eq(ev('E[0].intent.target'), ev('B.uid'));
  ev(`A.hp = 10; Combat.enemyAct(st, E[0]); Combat.chooseIntents(st)`);
  eq(ev('[E[0].intent.act, E[0].intent.target]'), ['behead', ev('B.uid')], '대상은 바뀌지 않는다');
});

test('사슬 끌기: 노린 아군을 앞으로 2칸 당긴다', () => {
  const ev = load();
  ev(`var st = Combat.begin({ seed: 2, allies: ['a', 'b', 'c'].map(function (k) { return { key: k, name: k }; }), enemies: [{ key: 'executioner' }], deck: [] });
      st.allies[2].status.taunt = 1; st.enemies[0].intent = { act: 'chain' }; Combat.enemyAct(st, st.enemies[0])`);
  eq(ev(`BattleState.living(st, 'ally').map(function (u) { return u.name; }).join('')`), 'cab');
});

test('뼈 일으키기: 맨 뒤 빈 칸에 소환, 최대 2마리. 강령: 소환체가 있으면 받는 피해 -20%', () => {
  const ev = setup(['graveKeeper', 'necromancer']);
  eq(ev(`Fx.calc(A, E[1], { op: 'dmg', stat: 'atk', k: 1 })`), 10);
  ev(`act(E[1], 'raise')`);
  eq(ev(`[E.length, E[2].key, E[2].pos, E[2].summon]`), [3, 'risenBone', 3, true]);
  eq(ev(`Fx.calc(A, E[1], { op: 'dmg', stat: 'atk', k: 1 })`), 8);
  ev(`act(E[1], 'raise'); act(E[1], 'raise', A)`);
  eq(ev(`BattleState.living(st, 'enemy').length`), 4, '최대 2마리, 그 다음은 생명 흡수');
  ok(ev('A.hp < 100'), '대체 행동 생명 흡수');
});

test('뼈 폭발: 소환체 1마리를 터뜨리고 아군 전원 마법 피해 + 부패. 소환체가 없으면 생명 흡수', () => {
  const ev = setup(['graveKeeper', 'necromancer']);
  ev(`act(E[1], 'burst', A)`);
  eq(ev('[A.hp, B.hp, A.status.rot || 0]'), [88, 100, 0], '소환체가 없으면 생명 흡수 (MAG 12)');
  ev(`act(E[1], 'raise'); act(E[1], 'burst')`);
  eq(ev(`[BattleState.living(st, 'enemy').length, A.hp, B.hp, A.status.rot, B.status.rot]`), [2, 79, 91, 1, 1]);
});

test('생명 흡수: 깎은 체력만큼 체력 비율이 가장 낮은 적을 회복', () => {
  const ev = setup(['graveKeeper', 'necromancer']);
  ev(`E[0].hp = 20; act(E[1], 'drain', A)`);
  eq(ev('E[0].hp'), 32);
});

test('강령술사가 쓰러지면 소환체도 모두 쓰러진다', () => {
  const ev = setup(['graveKeeper', 'necromancer']);
  ev(`act(E[1], 'raise'); act(E[1], 'raise'); Combat.damage(st, A, E[1], 999, 'phys', true)`);
  eq(ev(`BattleState.living(st, 'enemy').map(function (u) { return u.key; })`), ['graveKeeper']);
});

test('소환체는 막 보정을 받지 않고, 되살리기 대상이 아니다', () => {
  const ev = load();
  eq(ev(`Run.scaled('risenBone', 1, 'elite')`), { key: 'risenBone' });
  const ev2 = setup(['ghoul', 'necromancer', 'corpsePriest']);
  ev2(`act(E[1], 'raise'); var s = BattleState.living(st, 'enemy')[3]; Combat.damage(st, A, s, 999)`);
  eq(ev2(`Mon.deadOf(st, 'enemy').length`), 0);
});

test('엘리트 조합: 지도 조각 2개 미만은 기본, 2개부터 강화 (같은 방은 같은 엘리트)', () => {
  const ev = load();
  ev(`Run.create(4); run.pieces = 1`);
  const base = ev(`Run.pickElite({ id: 'e1', act: 1 })`);
  ok(base.length === 2, JSON.stringify(base));
  eq(ev(`Run.pickElite({ id: 'e1', act: 1 })`), base);
  eq(ev(`run.pieces = 2; Run.pickElite({ id: 'e2', act: 1 }).length`), 3);
});
