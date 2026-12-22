// 2막 고유 장비 15 (구현 57번, content/equipment-act2.md)
'use strict';
const { load, test, eq, ok } = require('../lib');

// 아군 갑(장비 gearA)·을·병: 기본 스탯(체력 100, ATK·DEF·MAG 10). 시험 전투라 장비 스탯은 더하지 않고 특수효과만. 적: 자루(체력 1000, 스탯 0)
function setup(gearA, enemies, essA, gearB) {
  const ev = load();
  ev(`GAME_ENEMIES.bag = { name: '자루', hp: 1000, acts: [{ id: 'idle', name: '가만히', w: 1, target: 'self', fx: [] }] };
      GAME_ENEMIES.hitter = { name: '때리는 적', hp: 1000, atk: 20, acts: [{ id: 'hit', name: '때리기', w: 1, target: 'ally', fx: [{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1 }] }] };
      var st = Combat.begin({ seed: 7, allies: [{ key: 'a', name: '갑', gear: ${JSON.stringify(gearA || [])}, essences: ${JSON.stringify(essA || [])} }, { key: 'b', name: '을', gear: ${JSON.stringify(gearB || [])} }, { key: 'c', name: '병' }],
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

// ---- 보스 장비 9 ----
test('2막 보스 장비 9: 보스마다 3개(에픽·레전더리), 레전더리는 3강 글이 있다. 성상 전투는 해의 성상이 떨어뜨린다', () => {
  const ev = load();
  eq(ev('GEAR_GROUPS.act2.length'), 15);
  eq(ev('["sunStatue", "heresyJudge", "choirMaster"].map(function (m) { return GEAR_GROUPS.act2.filter(function (k) { return GAME_EQUIPMENT[k].from === m; }).length; })'), [3, 3, 3]);
  ok(ev('GEAR_GROUPS.act2.filter(function (k) { return GAME_EQUIPMENT[k].grade === "legend"; }).every(function (k) { return GAME_EQUIPMENT[k].up3Text; })'));
  ev('Run.create(3); run.gearMiss = { elite: 0, boss: 0 }; GEAR_CONFIG.unique.boss.chance = 1');
  eq(ev('GAME_EQUIPMENT[Run.uniqueDrop({ enemies: [{ key: "sunStatue" }, { key: "moonStatue" }] }, "boss").key].from'), 'sunStatue');
});

test('해의 파편: 카드 한 장이 적 2명 이상에게 피해를 주면 맞은 적마다 화상 1턴 (1명이면 없음)', () => {
  const ev = setup(['sunShard']);
  ev('play("smSunMoon", A, [E[0], E[2]])');
  eq(ev('[E[0].status.burn, E[1].status.burn, E[2].status.burn]'), [1, undefined, 1]);
  ev('play("basicAttack", A, [E[1]])');
  eq(ev('E[1].status.burn'), undefined);
});

test('달의 파편: 아군 턴 끝에 가장 높은·낮은 체력 비율 차이가 30%p 이상이면 가장 낮은 대원 회복 MAG×0.8', () => {
  const ev = setup(['moonShard']);
  ev('B.hp = 75; C.hp = 60; GearFx2.turnEnd(st)');
  eq(ev('[B.hp, C.hp]'), [75, 68]);
  ev('A.hp = 95; GearFx2.turnEnd(st)');
  eq(ev('C.hp'), 68, '차이 27%p');
});

test('일식의 흉갑: 공격 뒤 방어 카드 방어막 +40%, 방어 뒤 공격 카드 +25% (3강 +60%/+40%). 다른 아군이 쓰러지면 격앙 2턴 + 20% 회복', () => {
  let ev = setup(['eclipsePlate']);
  ev('play("basicAttack", A, [E[0]]); play("devBrace"); var s1 = A.shield; var h = E[0].hp; play("basicAttack", A, [E[0]])');
  eq(ev('[s1, h - E[0].hp]'), [Math.floor(15 * 1.4), Math.floor(10 * 1.25)]);
  ev('A.hp = 50; Combat.damage(st, null, B, 999, "phys", true)');
  eq(ev('[Status.has(A, "rage"), A.hp]'), [true, 70]);
  ev = setup([{ key: 'eclipsePlate', lv: 3 }]);
  ev('play("basicAttack", A, [E[0]]); play("devBrace")');
  eq(ev('A.shield'), Math.floor(15 * 1.6));
});

test('재판장의 장부: 아군 턴 시작에 임시 카드 판결문 (손패 1장 제외 + 1장 뽑기, 3강 2장). 제외된 아군 카드 1장당 마법 피해 +3% (최대 30%)', () => {
  const ev = setup(['judgeLedger']);
  ev('E.forEach(function (u) { u.intent = null; }); st.deck = [1, 2, 3, 4, 5, 6, 7].map(function (i) { return { uid: "d" + i, id: "basicAttack", owner: B.uid }; }); Combat.endTurn(st)');
  var w = 'st.hand.find(function (c) { return c.id === "ledgerWrit"; })';
  ok(ev(`!!${w} && ${w}.temp`), '판결문');
  ev(`var n0 = st.hand.length; Combat.play(st, ${w}.uid); Piles.choose(st, [st.hand.find(function (c) { return c.id === "basicAttack"; }).uid])`);
  eq(ev('[st.hand.length, A.exN]'), [ev('n0') - 2 + 1, 2], '판결문(임시)과 고른 1장이 제외');
  eq(ev('GearFx2.dmgPct(A, E[0], { kind: "mag" }, null)'), 6);
  ev('A.exN = 20');
  eq(ev('GearFx2.dmgPct(A, E[0], { kind: "mag" }, null)'), 30);
});

test('심문관의 법의: 버프를 가진 적에게 +20%. 낙인 걸린 적을 공격하면 약화 1턴 (턴당 1번)', () => {
  const ev = setup(['inqRobe']);
  ev('Status.apply(st, E[0], "rage", 2); Status.apply(st, E[1], "brand", 2); Status.apply(st, E[2], "brand", 2)');
  eq(ev('GearFx2.dmgPct(A, E[0], {}, null)'), 20);
  ev('play("basicAttack", A, [E[1]]); play("smSunMoon", A, [E[1], E[2]])');
  eq(ev('[E[1].status.weak, E[2].status.weak]'), [1, undefined]);
});

test('판관의 두건: 카드를 안 쓴 턴 다음 첫 카드 비용 -15. 매 턴 첫 공격에 맞은 적에게 낙인 1턴', () => {
  const ev = setup(['judgeHood']);
  ev('play("basicAttack", A, [E[0]]); play("basicAttack", A, [E[1]])');
  eq(ev('[E[0].status.brand, E[1].status.brand]'), [1, undefined]);
  ev('E.forEach(function (u) { u.intent = null; }); Combat.endTurn(st)');
  eq(ev('Combat.cost(st, { id: "devBrace", owner: A.uid })'), 10, '카드를 썼던 턴 뒤');
  ev('E.forEach(function (u) { u.intent = null; }); Combat.endTurn(st)');
  eq(ev('Combat.cost(st, { id: "devBrace", owner: A.uid })'), 0);
  ev('play("devBrace")');
  eq(ev('Combat.cost(st, { id: "devBrace", owner: A.uid })'), 10, '처음 쓰는 카드만');
});

test('지휘봉: 아군 턴에 이동하면 다음 카드 비용 -10 (턴당 1번, 3강 2번). 서로 다른 대원 3명이 카드를 쓰면 행동력 +15 (턴당 1번)', () => {
  const ev = setup(['batonGear']);
  ev('Pos.swap(st, A, B)');
  eq(ev('Combat.cost(st, { id: "devBrace", owner: A.uid })'), 0);
  ev('play("devBrace"); Pos.swap(st, A, B)');
  eq(ev('Combat.cost(st, { id: "devBrace", owner: A.uid })'), 10, '턴당 1번');
  ev('st.ap = 50; play("devBrace", B); play("devBrace", C)');
  eq(ev('st.ap'), 50 - 10 - 10 + 15);
});

test('성가대의 장화: 아군 전원 카드를 쓰면 뽑기 1 (턴당 1번). 3·4열이면 받는 피해 -10%', () => {
  const ev = setup(['choirBoots']);
  ev('st.deck = [1, 2, 3].map(function (i) { return { uid: "d" + i, id: "basicAttack", owner: B.uid }; }); play("cmOath"); play("cmOath")');
  eq(ev('st.hand.length'), 1);
  eq(ev('GearFx2.dmgPct(E[0], A, {}, null)'), 0);
  ev('Pos.swap(st, A, C)');
  eq(ev('GearFx2.dmgPct(E[0], A, {}, null)'), -10);
});

test('성가대의 제의: 살아 있으면 파티가 받는 망각 -1. 바로 앞뒤 칸 아군이 받는 마법 피해 -10%', () => {
  const ev = setup([], null, null, ['choirRobe']);
  ok(ev('!Status.apply(st, A, "oblivion", 1)'), '망각 1은 걸리지 않는다');
  ev('Status.apply(st, C, "oblivion", 2)');
  eq(ev('C.status.oblivion'), 1);
  eq(ev('[GearFx2.dmgPct(E[0], A, { kind: "mag" }), GearFx2.dmgPct(E[0], C, { kind: "mag" }), GearFx2.dmgPct(E[0], A, { kind: "phys" })]'), [-10, -10, 0]);
  ev('Combat.damage(st, null, B, 999, "phys", true)');
  eq(ev('[GearFx2.dmgPct(E[0], A, { kind: "mag" }), C.pos]'), [0, 2]);
});
