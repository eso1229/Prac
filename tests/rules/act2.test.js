// 2막 일반 적 (구현 52번, content/enemies-act2.md): 호위·피해 상한·관통·광신·빈틈 노리기·몰수·방부, 상태 망각·결투·성유, 2막 조합표
'use strict';
const { load, test, eq, ok } = require('../lib');

// 아군 3명(체력 100) 대 주어진 적들. 적 스탯은 데이터 그대로(보정 없음)
function setup(enemies) {
  const ev = load();
  ev(`var st = Combat.begin({ seed: 2, allies: [{ key: 'a', name: '갑' }, { key: 'b', name: '을' }, { key: 'c', name: '병' }], enemies: ${JSON.stringify(enemies.map(k => ({ key: k })))}, deck: [] });
      var A = st.allies[0], B = st.allies[1], C = st.allies[2], E = st.enemies;
      function act(u, id, target) { u.intent = { act: id, target: target ? target.uid : null }; Combat.enemyAct(st, u); }
      function hit(t, k) { Fx.run(st, { owner: A, targets: [t], kills: 0, single: true }, [{ op: 'dmg', stat: 'atk', k: k || 1 }]); }`);
  return ev;
}

test('2막 조합표: 첫 방·2마리·3마리 풀이 있고 모든 적 키가 데이터에 있다. 2막 첫 전투는 2막 첫 방 풀', () => {
  const ev = load();
  eq(ev('[GAME_ENCOUNTERS[2].first.length, GAME_ENCOUNTERS[2].two.length, GAME_ENCOUNTERS[2].three.length]'), [3, 5, 7]);
  ok(ev('["first", "two", "three"].every(function (p) { return GAME_ENCOUNTERS[2][p].every(function (c) { return c.enemies.every(function (k) { return !!GAME_ENEMIES[k]; }); }); })'));
  ev('Run.create(3)');
  ok(ev('GAME_ENCOUNTERS[2].first.some(function (c) { return c.id === Run.pickCombo({ id: "y", act: 2, floor: 1 }).id; })'));
  eq(ev('Run.scaled("cryptKnight", 2, "battle")'), { key: 'cryptKnight', hp: 180, atk: 43, mag: 0 }, '2막 보정: 80×1.8×1.25, 12×2.15×1.65');
});

test('호위: 기사 바로 뒤 칸 적이 받는 단일 대상 피해의 절반을 기사가 대신 받는다 (기사 방어막이 먼저)', () => {
  const ev = setup(['cryptKnight', 'choirWraith']);
  ev('A.atk = 20; E[0].shield = 4; hit(E[1])');
  eq(ev('[E[1].maxHp - E[1].hp, E[0].shield, E[0].maxHp - E[0].hp]'), [10, 0, 6]);
  ev('Fx.run(st, { owner: A, targets: [E[1]], kills: 0 }, [{ op: "dmg", stat: "atk", k: 1 }])');
  eq(ev('E[1].maxHp - E[1].hp'), 30, '전체 공격은 호위하지 않는다');
});

test('흩어지는 뼈: 한 번에 최대 12, 다시 쌓기 뒤에는 8 (다음 적 턴 시작에 풀린다)', () => {
  const ev = setup(['bonePile']);
  ev('A.atk = 50; hit(E[0])');
  eq(ev('E[0].maxHp - E[0].hp'), 12);
  ev('act(E[0], "restack")');
  eq(ev('[E[0].hp, Status.has(E[0], "restacked")]'), [70, true], '최대 체력 10% 회복');
  ev('hit(E[0])');
  eq(ev('E[0].hp'), 62);
  ev('Mon.enemyTurnStart(st)');
  eq(ev('Status.has(E[0], "restacked")'), false);
});

test('관통: 찌르기는 바로 뒤 칸 아군에게도 50%. 철갑 볼트는 방어막을 무시한다', () => {
  const ev = setup(['skelSpear', 'cursedXbow']);
  ev('act(E[0], "thrust", A)');
  eq(ev('[A.maxHp - A.hp, B.maxHp - B.hp, C.maxHp - C.hp]'), [14, 7, 0]);
  ev('B.shield = 50; C.shield = 50; A.shield = 50; act(E[1], "apBolt")');
  eq(ev('[A.hp + B.hp + C.hp, A.shield + B.shield + C.shield]'), [86 + 93 + 100 - 10, 150]);
});

test('빈틈 노리기: 방어막이 가장 적은 아군을 노린다. 몰수: 버프를 가진 아군을 먼저 노리고 버프를 빼앗는다', () => {
  const ev = setup(['cursedXbow', 'inquisitor']);
  ev('A.shield = 10; C.shield = 5');
  eq(ev('Combat.aimAlly(st, E[0]).key'), 'b');
  ev('Status.apply(st, C, "regen", 3); Status.apply(st, C, "rage", 2); act(E[1], "seize")');
  eq(ev('[Status.has(C, "regen"), Status.has(C, "rage"), E[1].status.regen, E[1].status.rage]'), [false, false, 3, 2]);
  ev('act(E[1], "seize", A)');
  eq(ev('Status.has(A, "brand")'), true, '버프가 없으면 고발');
});

test('광신: 잃은 체력 25%마다 가하는 피해 +15% (최대 45%). 자기 채찍은 체력 1을 남긴다', () => {
  const ev = setup(['bloodZealot']);
  ev('E[0].hp = 30');
  eq(ev('Mon.dmgPct(E[0], A, {})'), 30);
  ev('E[0].hp = 1');
  eq(ev('Mon.dmgPct(E[0], A, {})'), 45);
  ev('act(E[0], "selfLash")');
  eq(ev('[E[0].hp, Status.has(E[0], "rage")]'), [1, true]);
  ev('E[0].hp = 60; E[0].status = {}; act(E[0], "frenzy")');
  eq(ev('300 - A.hp - B.hp - C.hp'), 18, '6 × 3회, 무작위 대원');
});

test('망각: 파티에 스택(최대 2), 다음 아군 턴 손패가 스택만큼 줄고 뽑은 뒤 사라진다', () => {
  const ev = load();
  ev(`var st = Combat.begin({ seed: 4, allies: [{ key: 'a', name: '갑', essences: ['graveKeeper'] }, { key: 'b', name: '을' }], enemies: [{ key: 'choirWraith' }] });
      var E = st.enemies; E[0].intent = { act: 'lethe' }; Combat.enemyAct(st, E[0]); E[0].intent = { act: 'lethe' }; Combat.enemyAct(st, E[0]); E[0].intent = { act: 'lethe' }; Combat.enemyAct(st, E[0]);`);
  eq(ev('st.allies.map(function (u) { return u.status.oblivion; })'), [2, 2]);
  ev('st.hand.forEach(function (c) { st.discard.push(c); }); st.hand = []; E[0].hp = 999; E[0].intent = null; Combat.endTurn(st)');
  eq(ev('[st.hand.length, Status.has(st.allies[0], "oblivion")]'), [ev('GAME_RULES.handSize') - 2, false]);
});

test('결투: 건 유닛을 고를 수 있으면 그 유닛만 노리고, 건 유닛에게서 받는 피해 +25%. 성유: 받는 피해 -20%', () => {
  const ev = setup(['cryptKnight', 'choirWraith']);
  ev('Status.apply(st, E[1], "challenge", 2, B)');
  eq(ev('Combat.aimAlly(st, E[1]).key'), 'b');
  eq(ev('Fx.pct(B, E[1], "dmg", {}) - Fx.pct(A, E[1], "dmg", {})'), 25);
  ev('Status.apply(st, A, "challenge", 2, E[1])');
  ev('var c = { uid: "x", id: "slash", owner: A.uid }');
  eq(ev('Status.duelFilter(A, E).map(function (u) { return u.key; })'), ['choirWraith']);
  ev('act(E[1], "lethe"); E[0].intent = { act: "rampart" }; Status.apply(st, E[0], "anoint", 2)');
  eq(ev('Fx.pct(A, E[0], "dmg", {})'), -20);
});

test('방부사: 디버프가 가장 많은 적을 정화하고 수호, 없으면 수의 감기(회복 + 최대 체력 +5). 기사 성벽은 뒤 칸에도 방어막', () => {
  const ev = setup(['cryptKnight', 'embalmer']);
  ev('Status.apply(st, E[0], "weak", 2); Status.apply(st, E[0], "burn", 2); act(E[1], "embalm")');
  eq(ev('[Status.debuffs(E[0]).length, Status.has(E[0], "ward")]'), [0, true]);
  ev('E[0].hp = 40; act(E[1], "embalm")');
  eq(ev('[E[0].hp, E[0].maxHp]'), [40 + 18 + 5, 85], '디버프가 없으면 수의 감기');
  ev('act(E[0], "rampart")');
  eq(ev('[E[0].shield, E[1].shield]'), [14, 9]);
});
