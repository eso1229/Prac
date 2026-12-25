// 공용 장비 31 (구현 37번): 데이터, 특수효과, 3강 효과, 2막 보정, 일반 전투 드랍 (content/equipment-common.md)
'use strict';
const { load, test, eq, ok } = require('../lib');

// 아군 갑(장비 gearA)·을(장비 없음): 기본 스탯(체력 100, ATK·DEF·MAG 10). 적: 자루(체력 1000, 스탯 0)
function setup(gearA, enemies) {
  const ev = load();
  ev(`GAME_ENEMIES.bag = { name: '자루', hp: 1000, acts: [{ id: 'idle', name: '가만히', w: 1, target: 'self', fx: [] }] };
      GAME_ENEMIES.twig = { name: '잔가지', hp: 5, acts: [{ id: 'idle', name: '가만히', w: 1, target: 'self', fx: [] }] };
      GAME_ENEMIES.hitter = { name: '때리는 적', hp: 1000, atk: 10, acts: [{ id: 'hit', name: '때리기', w: 1, target: 'allyFront', fx: [{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1 }] }] };
      GAME_ENEMIES.brute = { name: '센 적', hp: 1000, atk: 25, acts: [{ id: 'hit', name: '때리기', w: 1, target: 'allyFront', fx: [{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1 }] }] };
      GAME_CARDS.big30 = { name: '큰 공격', type: 'attack', cost: 30, target: 'enemy1', fx: [{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1 }] };
      GAME_CARDS.zap = { name: '번개', type: 'attack', cost: 0, target: 'enemy1', fx: [{ op: 'dmg', kind: 'mag', stat: 'mag', k: 1 }] };
      GAME_CARDS.wave = { name: '물결', type: 'attack', cost: 30, target: 'enemyAll', fx: [{ op: 'dmg', kind: 'mag', stat: 'mag', k: 1 }] };
      var st = Combat.begin({ seed: 7, allies: [{ key: 'a', name: '갑', gear: ${JSON.stringify(gearA || [])} }, { key: 'b', name: '을' }],
        enemies: ${JSON.stringify((enemies || ['bag', 'bag', 'bag']).map(k => ({ key: k })))}, deck: [] });
      st.ap = 100; st.hand = []; st.deck = []; st.discard = [];
      var A = st.allies[0], B = st.allies[1], E = st.enemies;
      function give(id, who) { var c = { uid: st.nextUid++, id: id, owner: (who || A).uid }; st.hand.push(c); return c; }
      function play(id, who, picks) { var c = give(id, who); return Combat.play(st, c.uid, picks !== undefined ? picks.map(function (u) { return u.uid; }) : Combat.needsTarget(st, c) ? [Combat.targets(st, c)[0]] : undefined); } // 고르는 카드는 첫 후보
      function filler(n) { for (var i = 0; i < n; i++) st.deck.push({ uid: st.nextUid++, id: 'basicAttack', owner: A.uid }); }
      function enemyHit(e) { e.intent = { act: Combat.acts(e)[0].id, target: null }; Combat.enemyActOne(st, e); }
      function lost(u) { return u.maxHp - u.hp; }`);
  return ev;
}

test('공용 장비 31개: 일반 8 / 희귀 10 / 에픽 8 / 레전더리 5, 칸·스탯·글이 맞고, 레전더리는 3강 효과가 있다', () => {
  const ev = load();
  eq(ev('GEAR_GROUPS.common.length'), 31);
  eq(ev('["common", "rare", "epic", "legend"].map(function (g) { return GEAR_GROUPS.common.filter(function (k) { return GAME_EQUIPMENT[k].grade === g; }).length; })'), [8, 10, 8, 5]);
  ok(ev('GEAR_GROUPS.common.every(function (k) { var d = GAME_EQUIPMENT[k]; return d.name && d.desc && GEAR_CONFIG.slots.indexOf(d.slot) >= 0 && Object.keys(d.stats).every(function (s) { return !!TEXT.gear.stat[s]; }); })'));
  ok(ev('GEAR_GROUPS.common.every(function (k) { var d = GAME_EQUIPMENT[k]; return d.grade === "common" ? !d.fx : (d.fx ? Object.keys(d.fx).length : 0) <= { rare: 1, epic: 2, legend: 2 }[d.grade]; })'), '효과 개수');
  ok(ev('GEAR_GROUPS.common.every(function (k) { var d = GAME_EQUIPMENT[k]; return !d.fx || (d.fxText && d.fxText.length === Object.keys(d.fx).length); })'), '효과마다 글');
  ok(ev('GEAR_GROUPS.common.filter(function (k) { return GAME_EQUIPMENT[k].grade === "legend"; }).every(function (k) { return GAME_EQUIPMENT[k].up3 && GAME_EQUIPMENT[k].up3Text; })'));
  ok(ev('DEV_GEAR_KEYS.every(function (k) { return GEAR_GROUPS.common.indexOf(k) < 0; })'), '시험 장비는 풀에 없다');
  eq(ev('Combat.buildDeck([{ key: "a", gear: [{ key: "throwingKnives", lv: 0 }] }]).filter(function (c) { return c.id === "gearKnife"; }).length'), 1);
});

test('2막에서 얻은 장비는 스탯 ×1.25 (반올림), 3강이면 up3가 효과를 덮어쓴다, 전투로 강화 단계가 넘어간다', () => {
  const ev = load();
  eq(ev('Gear.stats({ key: "dawnBlade", lv: 0, act: 2 })'), { atk: 13, hp: 25 });
  eq(ev('[Gear.fxOf([{ key: "dawnBlade", lv: 2 }]).lateTurn.from, Gear.fxOf([{ key: "dawnBlade", lv: 3 }]).lateTurn.from]'), [4, 3]);
  ev('Run.create(3); var A = run.party.members[0]; Gear.gain(run.party, "dawnBlade", 3); Gear.equip(run.party, A.key, 0)');
  eq(ev('Party.battleAllies(run.party)[0].gear'), [{ key: 'dawnBlade', lv: 3 }]);
  eq(ev('Party.battleAllies(run.party)[0].atk'), 10 + 15);
});

test('희귀: 가벼운 손(+3), 날 세우기(격앙 1턴), 불길 막이(화상·중독 절반), 굳은 발(골절·탈진), 약초 냄새(회복 +20%)', () => {
  let ev = setup(['rustyDagger']);
  ev('play("basicAttack", A); play("basicAttack", B, [E[0]]); play("big30", A)');
  eq(ev('lost(E[0])'), 13 + 10 + 10, '비용 10 이하만 +3');
  ev = setup(['whetstone']);
  eq(ev('[A.status.rage, B.status.rage]'), [1, undefined]);
  ev('Combat.endTurn(st)'); eq(ev('A.status.rage'), undefined, '첫 아군 턴 끝에 사라진다');
  ev = setup(['scorchedHood']);
  ev('A.status.poison = 9; Status.apply(st, A, "burn", 2, { mag: 20 }); Status.tick(st, "ally")');
  eq(ev('lost(A)'), 4 + 4, '화상 8 → 4, 중독 9 → 4');
  ev = setup(['pilgrimShoes']);
  eq(ev('[Status.apply(st, A, "fracture", 2), Status.apply(st, A, "exhaust", 1), Status.apply(st, B, "fracture", 2)]'), [false, false, true]);
  ev = setup(['herbBelt']);
  ev('A.hp = 50; B.hp = 50; Fx.heal(st, A, 10); Fx.heal(st, B, 10)');
  eq(ev('[A.hp, B.hp]'), [62, 60]);
});

test('희귀: 남은 기도(턴 끝 손패의 내 카드 1장당 방어막, 최대 2장), 버티기(체력 50% 이하 -10%), 끊어진 고리(손패 +1), 빈손(4장 이하면 1장 더)', () => {
  let ev = setup(['monkBeads']);
  ev('give("basicAttack"); give("basicAttack"); give("basicAttack"); give("basicAttack", B); GearFx.turnEnd(st)');
  eq(ev('A.shield'), 6, 'DEF 10 × 0.3 × 2장');
  ev = setup(['raggedCloak'], ['hitter', 'bag']);
  ev('enemyHit(E[0]); A.hp = 50; enemyHit(E[0])');
  eq(ev('A.hp'), 41, '처음 10, 50% 이하에서는 9');
  ev = setup(['chainShirt'], ['hitter', 'bag']);
  ev('filler(20); A.shield = 5; enemyHit(E[0]); A.shield = 5; enemyHit(E[0])');
  eq(ev('A.ringHand'), 1, '턴당 1번');
  ev('E[0].hp = 0; Combat.endTurn(st)');
  eq(ev('st.hand.length'), 6);
  ev = setup(['gamblerPants']);
  ev('filler(20); st.handDebt = 2; Combat.endTurn(st)');
  eq(ev('st.hand.length'), 4, '3장 뽑고 4장 이하라 1장 더');
});

test('에픽: 짓누름(비용 30 이상 → 부패), 남은 힘(남은 피해 50% → 뒤 칸), 깨뜨림(방어막을 깨면 약화), 넘치는 손(손패 7장 이상 마법 +15%)', () => {
  let ev = setup(['heavyBlade']);
  ev('play("basicAttack"); play("big30")');
  eq(ev('E[0].status.rot'), 1);
  ev = setup(['heavyBlade'], ['twig', 'bag']);
  ev('play("basicAttack")');
  eq(ev('[E[0].hp, lost(E[1])]'), [0, 2], '10 - 5 = 5의 절반');
  ev = setup(['witchStaff']);
  ev('E[0].shield = 5; play("basicAttack"); E[1].shield = 50; play("basicAttack")');
  eq(ev('E[0].status.weak'), 1);
  ev('for (var i = 0; i < 6; i++) give("basicDefense", B); play("zap"); var a = lost(E[0]); st.hand = []; play("zap")');
  eq(ev('[a, lost(E[0]) - a]'), [5 + 10 + 11, 10], '방어막 5를 깬 5 + 10, 손패 6 + 번개 = 7장이면 11');
});

test('에픽: 얼음 꽃(빙결 +1), 전류(감전된 적 피해 20% → 옆 칸), 독가시(공격한 적에게 중독 1, 턴당 1번), 불씨(화상 걸린 적이 쓰러지면 옆에 화상 2턴)', () => {
  let ev = setup(['frostCrown', 'rodHelm']);
  ev('E[0].status.freeze = 1; E[0].status.shock = 1; play("basicAttack")');
  eq(ev('[E[0].status.freeze, lost(E[0]), lost(E[1])]'), [2, 10, 2]);
  ev = setup(['thornArmor'], ['hitter', 'bag']);
  ev('enemyHit(E[0]); enemyHit(E[0])');
  eq(ev('E[0].status.poison'), 1);
  ev = setup(['stokerBoots']);
  ev('E[0].status.burn = 1; Combat.damage(st, A, E[0], 2000, "phys")');
  eq(ev('[E[1].status.burn, E[1].burnDmg, E[2].status.burn]'), [2, 4, undefined]);
});

test('에픽: 고립(혼자 남으면 받는 피해 -20%, 주는 피해 +20%), 버틴 만큼(적 턴에 20 이상 잃으면 다음 턴 행동력 +10)', () => {
  let ev = setup(['martyrPlate'], ['hitter', 'bag']);
  eq(ev('A.alone'), false);
  ev('Combat.damage(st, null, B, 500, "phys")');
  eq(ev('A.alone'), true);
  ev('play("basicAttack"); enemyHit(E[0])');
  eq(ev('[lost(E[0]), lost(A)]'), [12, 8]);
  ev = setup(['knightGreaves'], ['brute', 'bag']);
  ev('st.ap = 0; Combat.endTurn(st)');
  eq(ev('[lost(A), st.ap]'), [25, 50]);
  ev = setup(['knightGreaves'], ['hitter', 'bag']);
  ev('st.ap = 0; Combat.endTurn(st)');
  eq(ev('st.ap'), 40, '10만 잃으면 그대로');
});

test('레전더리: 해 뜨기 전의 칼(4턴째부터 +20%, 3강 3턴째, 첫 턴 첫 공격 비용 0), 정적의 홀(남은 행동력 → 첫 마법 공격 +%, 적 전원 마법 비용 -10)', () => {
  let ev = setup(['dawnBlade']);
  eq(ev('[Combat.cost(st, give("basicAttack")), Combat.cost(st, give("basicAttack", B))]'), [0, 10]);
  ev('st.hand = []; play("basicAttack")');
  eq(ev('[st.ap, Combat.cost(st, give("basicAttack"))]'), [100, 10]);
  ev('A.bTurn = 3; st.hand = []; play("basicAttack"); var a = lost(E[0]); A.bTurn = 4; play("basicAttack")');
  eq(ev('[a, lost(E[0]) - a]'), [20, 12], '3턴째까지 10');
  ev = setup([{ key: 'dawnBlade', lv: 3 }]);
  ev('A.bTurn = 3; play("basicAttack")');
  eq(ev('lost(E[0])'), 12);
  ev = setup(['stillScepter']);
  eq(ev('Combat.cost(st, give("wave"))'), 20);
  ev('st.ap = 35; Combat.endTurn(st)');
  eq(ev('A.stillPct'), 30);
  ev('st.hand = []; play("zap"); var a = lost(E[0]); play("zap")');
  eq(ev('[a, lost(E[0]) - a, A.stillPct]'), [13, 10, 0]);
  ev = setup([{ key: 'stillScepter', lv: 3 }]);
  ev('st.ap = 100; GearFx.turnEnd(st)');
  eq(ev('A.stillPct'), 60);
});

test('레전더리: 성채의 투구(방어막이 남으면 4% 회복, 도발을 걸면 방어막), 생명나무 갑옷(재생 중 방어 +20%, 30% 이하 재생 2턴 전투당 1번), 맹세한 자의 장화(반격 +50%, 반격 중 -10%, 3강 반격 +1턴)', () => {
  let ev = setup(['citadelHelm']);
  ev('A.hp = 50; A.shield = 30; B.hp = 50; B.shield = 30; Combat.endTurn(st)');
  eq(ev('[A.hp, B.hp]'), [54, 50]);
  ev('A.shield = 0; Status.apply(st, A, "taunt", 1, A)');
  eq(ev('A.shield'), 10);
  ev = setup(['lifeTreeArmor']);
  ev('play("basicDefense", A, [A]); Status.apply(st, A, "regen", 1, A); A.shield = 0; play("basicDefense", A, [A])');
  eq(ev('A.shield'), 12);
  ev('A.hp = 20; delete A.status.regen; Combat.endTurn(st)');
  eq(ev('[A.status.regen, A.sproutN]'), [2, 1]);
  ev('A.hp = 20; delete A.status.regen; Combat.endTurn(st)');
  eq(ev('[A.status.regen, A.sproutN]'), [undefined, 1], '전투당 1번');
  ev = setup(['oathBoots'], ['hitter', 'bag']);
  ev('A.status.counter = 2; enemyHit(E[0])');
  eq(ev('[lost(E[0]), lost(A)]'), [7, 9], '반격 5 × 1.5, 받는 피해 10 × 0.9');
  eq(ev('Fx.statusAmount(A, { key: "counter", n: 2 })'), 2);
  ev = setup([{ key: 'oathBoots', lv: 3 }]);
  eq(ev('Fx.statusAmount(A, { key: "counter", n: 2 })'), 3);
});

test('공용 장비 획득 경계는 1막 28%, 2~5막 33%이고 추적자 보너스를 더한다', () => {
  const ev = load();
  ev(`run = Run.create(5);
      function drops(act, bonus, roll) {
        run.party.gear = [];
        Rng.next = () => roll;
        return !!Run.gearDrop(act, bonus);
      }`);
  for (const act of [1, 2, 3, 4, 5]) {
    for (const bonus of [0, 0.05, 0.10]) {
      const rate = (act === 1 ? 0.28 : 0.33) + bonus;
      eq(ev(`[drops(${act},${bonus},${rate - 0.00001}), drops(${act},${bonus},${rate})]`), [true, false], act + '막 보너스 ' + bonus);
    }
  }
});

test('일반 전투 드랍: 1막 28%로 공용 장비 1개 (1막 등급 60/30/9/1), 보유 칸이 가득 차면 교체 대기, 2막 장비는 표시가 남는다', () => {
  const ev = load();
  ev('run = Run.create(11); var n = 0, g = { common: 0, rare: 0, epic: 0, legend: 0 }; for (var i = 0; i < 4000; i++) { run.party.gear = []; var d = Run.gearDrop(1); if (d) { n++; g[GAME_EQUIPMENT[d.key].grade]++; } }');
  const n = ev('n'), g = ev('g');
  ok(Math.abs(n / 4000 - 0.28) < 0.03, '드랍 ' + n);
  ok(Math.abs(g.common / n - 0.6) < 0.04 && Math.abs(g.rare / n - 0.3) < 0.04 && g.legend > 0, JSON.stringify(g));
  ev('run.party.gear = []; var d; do { d = Run.gearDrop(2); } while (!d)');
  eq(ev('[d.got, run.party.gear.length, run.party.gear[0].act]'), [true, 1, 2]);
  ev('for (var i = 0; i < 30; i++) Gear.gain(run.party, "rustySword"); do { d = Run.gearDrop(1); } while (!d)');
  eq(ev('[d.got, run.party.gear.length]'), [false, 30]);
});

test('일반 전투를 이기면 보상에 장비가 붙을 수 있고, 엘리트는 공용 장비를 주지 않는다 (고유 장비만)', () => {
  const ev = load();
  ev(`run = Run.create(5);
      function winAt(type, enemies) { run.rooms = []; var nd = Run.addRoom(type, true); nd.terrain = []; run.inNode = nd.id; // 전투 한 번의 드롭률. 연전의 두 장비는 terrain.test에서 따로 확인
        var st = { over: 'win', gold: 0, food: 0, allies: run.party.members.map(function (m) { return { key: m.key, hp: m.hp }; }), enemies: enemies.map(function (k) { return { key: k }; }) };
        return Run.afterBattle(st); }
      var got = 0; for (var i = 0; i < 40; i++) { run.party.gear = []; winAt('battle', ['ghoul']); if (run.pendingReward.gear) got++; run.pendingReward = null; }
      var elite = 0; for (var j = 0; j < 20; j++) { winAt('elite', ['gatekeeper']); var gd = run.pendingReward.gear; if (gd && !GAME_EQUIPMENT[gd.key].from) elite++; run.pendingReward = null; }`);
  ok(ev('got') > 5 && ev('got') < 25, '40번 중 ' + ev('got'));
  eq(ev('elite'), 0, '엘리트는 고유 장비만 (38번)');
});
