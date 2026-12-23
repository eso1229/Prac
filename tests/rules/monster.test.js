// 1막 일반 적 (구현 18번): 막 보정, 조합표, 패시브, 조건 행동, 되살리기, 저주 옮기기
'use strict';
const { load, test, eq, ok } = require('../lib');

// 아군 2명(체력 100) 대 주어진 적들. 적 스탯은 데이터 그대로(보정 없음)
function setup(enemies) {
  const ev = load();
  ev(`var st = Combat.begin({ seed: 2, allies: [{ key: 'a', name: '갑' }, { key: 'b', name: '을' }], enemies: ${JSON.stringify(enemies.map(k => ({ key: k })))}, deck: [] });
      var A = st.allies[0], B = st.allies[1], E = st.enemies;
      function act(u, id, target) { u.intent = { act: id, target: target ? target.uid : null }; Combat.enemyAct(st, u); }`);
  return ev;
}

test('막 보정 × 일반 보정: 체력 버림, 공격·마법 반올림 (1막 부푼 시체 75/6/10 → 112/17/29)', () => {
  const ev = load();
  eq(ev(`Run.scaled('bloated', 1, 'battle')`), { key: 'bloated', hp: 112, atk: 17, mag: 29 });
  eq(ev(`Run.scaled('bloated', 1, 'boss')`), { key: 'bloated', hp: 100, atk: 12, mag: 20 }, '보스 전투는 막 보정 × 1.12');
});

test('조합표: 1막 처음 3번은 서로 다른 1마리, 4번째는 첫 방 풀, 바로 앞 조합은 다시 안 나온다', () => {
  const ev = load();
  ev(`Run.create(3); var ids = []; var n = { id: 'x', act: 1, floor: 1 };
      for (var i = 0; i < 30; i++) { n.id = 'x' + i; ids.push(Run.pickCombo(n).id); }`);
  eq(ev(`ids.slice(0, 3).filter(function (id, i, l) { return l.indexOf(id) === i && GAME_ENCOUNTERS[1].solo.some(function (c) { return c.id === id && c.enemies.length === 1; }); }).length`), 3, '1마리 3번');
  ok(ev(`GAME_ENCOUNTERS[1].first.some(function (c) { return c.id === ids[3]; })`), '4번째 전투');
  ok(ev(`ids.slice(4).every(function (id) { return !GAME_ENCOUNTERS[1].first.some(function (c) { return c.id === id; }); })`), '그 뒤는 2·3마리 풀');
  ok(ev(`ids.every(function (id, i) { return i === 0 || id !== ids[i - 1]; })`), '연속 같은 조합 없음');
  eq(ev(`Run.pickCombo({ id: 'x29', act: 1, floor: 1 }).id`), ev('ids[29]'), '같은 칸은 같은 조합 (이어하기)');
});

test('1마리 전투 3번이 끝나기 전에는 엘리트 방이 나오지 않는다. 2막은 1마리 전투가 없다', () => {
  const ev = load();
  ev(`Run.create(3); run.done = 1; function el(n) { run.combos = { act: run.act, last: null, seen: [], n: n }; for (var i = 0; i < 400; i++) if (Run.rollType() === 'elite') return true; return false; }`);
  eq(ev('[el(0), el(2), el(3)]'), [false, false, true]);
  eq(ev('run.act = 2; [Run.soloLeft(), el(0)]'), [false, true]);
});

test('녹슨 방패: 적 턴 시작에 방어막이 절반 남는다', () => {
  const ev = setup(['graveKeeper']);
  ev(`E[0].shield = 15; E[0].intent = null; Combat.endTurn(st)`);
  eq(ev('E[0].shield'), 7);
});

test('묘지기의 외침: 이미 도발 중이면 방패 세우기로 바뀐다', () => {
  const ev = setup(['graveKeeper']);
  ev(`Status.apply(st, E[0], 'taunt', 2); act(E[0], 'shout')`);
  eq(ev('E[0].shield'), 15);
});

test('터지는 배: 방어막을 얻지 않고, 쓰러지면 아군 전원 중독 (뒤 칸이 당겨지기 전에)', () => {
  const ev = setup(['bloated', 'archer']);
  ev(`Combat.gainShield(st, E[0], 10)`);
  eq(ev('E[0].shield'), 0);
  ev(`Events.take(st); Combat.damage(st, A, E[0], 999)`);
  eq(ev('[A.status.poison, B.status.poison]'), [2, 2]);
  const order = ev(`Events.take(st).map(function (e) { return e.type; }).filter(function (t) { return t === 'status' || t === 'move'; })`);
  eq(order.indexOf('status') < order.indexOf('move'), true, '중독 → 당겨짐');
});

test('피 냄새: 구울은 체력 비율이 가장 낮은 아군을 노린다', () => {
  const ev = setup(['ghoul']);
  ev(`B.hp = 30; act(E[0], 'bite')`);
  eq(ev('[A.hp, B.hp]'), [100, 21]);
  eq(ev('E[0].hp'), 42, '흡혈은 최대 체력을 넘지 않는다');
});

test('앞열 기피: 궁수가 1열이면 행동 대신 뒤 칸과 자리를 바꾼다 (뒤가 비었으면 그냥 행동)', () => {
  const ev = setup(['archer', 'graveKeeper']);
  ev(`E[0].intent = { act: 'shoot' }; E[1].intent = null; Combat.endTurn(st)`);
  eq(ev('[E[0].pos, E[1].pos, A.hp + B.hp]'), [2, 1, 200]);
  const ev2 = setup(['archer']);
  ev2(`E[0].intent = { act: 'shoot', target: null }; Combat.endTurn(st)`);
  eq(ev2('A.hp + B.hp'), 192);
});

test('비물질: 원혼은 물리 피해 50% 감소, 마법은 그대로', () => {
  const ev = setup(['weeper']);
  eq(ev(`Fx.calc(A, E[0], { op: 'dmg', stat: 'atk', k: 1 })`), 5);
  eq(ev(`Fx.calc(A, E[0], { op: 'dmg', kind: 'mag', stat: 'mag', k: 1 })`), 10);
});

test('힘 모으기: 다음 분쇄 대상을 미리 공개하고, 분쇄는 그 대상을 친다', () => {
  const ev = setup(['crusher']);
  ev(`E[0].nextAct = null; E[0].hist = []; st.rng.s = 1; while (!E[0].intent || E[0].intent.act !== 'gather') Combat.chooseIntents(st);`);
  const t = ev('E[0].intent.target');
  ok(t, '힘 모으기 때 대상 공개');
  ev(`Combat.enemyAct(st, E[0]); Combat.chooseIntents(st)`);
  eq(ev('[E[0].intent.act, E[0].intent.target]'), ['smash', t]);
});

test('되살리기: 가장 최근에 쓰러진 적을 최대 체력 40%로 맨 뒤 칸에, 전투당 1번. 쓰러진 적이 없으면 지팡이 치기', () => {
  const ev = setup(['bloated', 'corpsePriest', 'archer']);
  ev(`act(E[1], 'revive')`);
  eq(ev('A.hp + B.hp'), 196, '쓰러진 적이 없으면 지팡이 치기 (ATK 4)');
  ev(`Combat.damage(st, A, E[2], 999); Combat.damage(st, A, E[0], 999); act(E[1], 'revive')`);
  eq(ev('[E[0].hp, E[0].pos, E[1].pos, E[2].hp]'), [30, 2, 1, 0]);
  eq(ev(`Mon.ok(st, E[1], Combat.act(E[1], 'revive'))`), false, '두 번째는 안 된다');
});

test('망자의 축복: 체력 비율이 가장 낮은 적에게 방어막·재생 (부푼 시체는 재생만)', () => {
  const ev = setup(['bloated', 'corpsePriest', 'archer']);
  ev(`E[2].hp = 10; act(E[1], 'bless')`);
  eq(ev('[E[2].shield, E[2].status.regen]'), [12, 2]);
  ev(`E[0].hp = 5; act(E[1], 'bless')`);
  eq(ev('[E[0].shield, E[0].status.regen]'), [0, 2]);
});

test('저주 옮기기: 적 전원의 디버프를 지우고 하나를 같은 값으로 아군에게. 없으면 시드는 손길', () => {
  const ev = setup(['graveWitch', 'archer']);
  ev(`act(E[0], 'transfer', A)`);
  eq(ev('[A.hp, A.status.weak]'), [95, 1], '지울 것이 없으면 시드는 손길');
  ev(`Status.apply(st, E[1], 'poison', 6); act(E[0], 'transfer', B)`);
  eq(ev('[E[1].status.poison || 0, B.status.poison]'), [0, 6]);
});
