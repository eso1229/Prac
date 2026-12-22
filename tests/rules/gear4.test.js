// 2막 고유 장비 15 (구현 57번, content/equipment-act2.md)
'use strict';
const { load, test, eq, ok } = require('../lib');

// 아군 갑(장비 gearA)·을·병: 기본 스탯(체력 100, ATK·DEF·MAG 10). 시험 전투라 장비 스탯은 더하지 않고 특수효과만. 적: 자루(체력 1000, 스탯 0)
function setup(gearA, enemies, essA) {
  const ev = load();
  ev(`GAME_ENEMIES.bag = { name: '자루', hp: 1000, acts: [{ id: 'idle', name: '가만히', w: 1, target: 'self', fx: [] }] };
      GAME_ENEMIES.hitter = { name: '때리는 적', hp: 1000, atk: 20, acts: [{ id: 'hit', name: '때리기', w: 1, target: 'ally', fx: [{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1 }] }] };
      var st = Combat.begin({ seed: 7, allies: [{ key: 'a', name: '갑', gear: ${JSON.stringify(gearA || [])}, essences: ${JSON.stringify(essA || [])} }, { key: 'b', name: '을' }, { key: 'c', name: '병' }],
        enemies: ${JSON.stringify((enemies || ['bag', 'bag', 'bag']).map(k => ({ key: k })))}, deck: [] });
      st.ap = 100; st.hand = []; st.deck = []; st.discard = [];
      var A = st.allies[0], B = st.allies[1], C = st.allies[2], E = st.enemies;
      function give(id, who) { var c = { uid: st.nextUid++, id: id, owner: (who || A).uid }; st.hand.push(c); return c; }
      function play(id, who, picks) { var c = give(id, who); return Combat.play(st, c.uid, picks !== undefined ? picks.map(function (u) { return u.uid; }) : Combat.needsTarget(st, c) ? [Combat.targets(st, c)[0]] : undefined); }
      function hitBy(e, t) { e.intent = { act: Combat.acts(e)[0].id, target: t.uid }; Combat.enemyActOne(st, e); }
      function lost(u) { return u.maxHp - u.hp; }`);
  return ev;
}

test('2막 고유 장비: 엘리트 6(희귀·에픽, 2개씩), 공용 풀에 섞이지 않고 1막 무리와 따로. 엘리트를 이기면 그 장비가 떨어질 수 있다', () => {
  const ev = load();
  ok(ev('GEAR_GROUPS.act2.every(function (k) { return GEAR_GROUPS.common.indexOf(k) < 0 && GEAR_GROUPS.act1.indexOf(k) < 0; })'));
  eq(ev('["deathCommander", "wraithRider", "archbishop"].map(function (m) { return GEAR_GROUPS.act2.filter(function (k) { return GAME_EQUIPMENT[k].from === m; }).length; })'), [2, 2, 2]);
  ok(ev('GEAR_GROUPS.act2.every(function (k) { var d = GAME_EQUIPMENT[k], boss = !!GAME_ENEMIES[d.from].boss; return (boss ? ["epic", "legend"] : ["rare", "epic"]).indexOf(d.grade) >= 0 && d.price > 0 && d.desc && (!d.fx || d.fxText.length === Object.keys(d.fx).length); })'));
  ev('Run.create(3); run.gearMiss = { elite: 0, boss: 0 }; GEAR_CONFIG.unique.elite.chance = 1');
  eq(ev('GAME_EQUIPMENT[Run.uniqueDrop({ enemies: [{ key: "archbishop" }] }, "elite").key].from'), 'archbishop');
});

test('기사단장의 투구: 이 대원이 결투를 건 적에게서 받는 피해 -15% (이 대원이 도발 중이어도)', () => {
  const ev = setup(['cmHelm'], ['hitter', 'bag']);
  ev('hitBy(E[0], A); var l0 = lost(A); A.hp = A.maxHp; Status.apply(st, E[0], "challenge", 2, A); hitBy(E[0], A)');
  eq(ev('[l0, lost(A)]'), [20, 17]);
  ev('A.hp = A.maxHp; Status.remove(st, E[0], "challenge"); Status.apply(st, A, "taunt", 1, A); hitBy(E[0], A)');
  eq(ev('lost(A)'), 13, '도발 -20%와 함께 -35%');
});

test('결속의 방패: 아군 전원 방어 카드 방어막 +15%. 아군 3명 이상이면 아군 턴 시작에 방어막 DEF×0.5', () => {
  const ev = setup(['bondShield']);
  ev('play("cmOath")');
  eq(ev('[A.shield, B.shield]'), [5 + 16, 16], '갑은 첫 턴 시작에 받은 5 (함께 선다) + 14×1.15');
  ev('E.forEach(function (u) { u.intent = null; }); Combat.endTurn(st)');
  eq(ev('A.shield'), 5);
  ev('Combat.damage(st, null, C, 999, "phys", true); E.forEach(function (u) { u.intent = null; }); Combat.endTurn(st)');
  eq(ev('A.shield'), 0, '2명이면 없음');
});

test('기병의 창: 이번 턴 이동했으면 다음 공격 카드 +30% (턴당 1번). 단일 대상 공격에 관통 20%', () => {
  const ev = setup(['riderLance']);
  ev('var h = E[0].hp; play("basicAttack", A, [E[0]]); var d0 = h - E[0].hp; var hb = E[1].hp');
  eq(ev('[d0, 1000 - hb]'), [10, 2], '관통 20%: 뒤 칸 적에게 2');
  ev('Pos.swap(st, A, B); h = E[0].hp; play("basicAttack", A, [E[0]]); var d1 = h - E[0].hp; h = E[0].hp; play("basicAttack", A, [E[0]])');
  eq(ev('[d1, h - E[0].hp]'), [13, 10]);
});

test('말발굽 장화: 이동할 때마다 방어막 DEF×0.6 (턴당 2번, 앞칸 채우기 포함)', () => {
  const ev = setup([[], 'hoofBoots'].slice(1));
  ev('Pos.swap(st, A, B); Pos.swap(st, A, B); Pos.swap(st, A, B)');
  eq(ev('A.shield'), 12, '2번까지');
});

test('대주교의 홀: 이 대원이 아군을 회복하면 성유 1턴 (턴당 2번). 일회용 카드 비용 -10', () => {
  const ev = setup(['bishopStaff']);
  ev('B.hp = 50; play("abConsecrate")');
  eq(ev('[Status.has(A, "anoint"), Status.has(B, "anoint"), !!C.status.anoint]'), [true, true, true]);
  eq(ev('Combat.cost(st, { id: "abRelic", owner: A.uid })'), 10);
});

test('봉인된 제의: 이 대원의 카드가 제외될 때마다 방어막 DEF×0.8 (턴당 2번)', () => {
  const ev = setup(['sealedRobe']);
  ev('play("abRelics"); play("abRelics"); play("abRelics")');
  eq(ev('A.shield'), 16);
  ev('play("abRelics", B)');
  eq(ev('A.shield'), 16, '다른 대원의 카드는 아니다');
});
