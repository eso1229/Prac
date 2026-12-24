// 3막 고유 장비 15 (3막 구현 5번, content/equipment-act3.md)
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

test('3막 고유 장비 15: 엘리트 2개씩(희귀·에픽), 보스 3개씩(에픽·레전더리). 설명과 가격이 있고, 이긴 적의 장비가 떨어진다. 3막 공용 장비 ×1.5', () => {
  const ev = load();
  eq(ev('GEAR_GROUPS.act3.length'), 15);
  eq(ev('["frozenCaptain", "blizzardHunter", "frostMidwife", "frozenColossus", "mirrorLady", "frostBroker"].map(function (m) { return GEAR_GROUPS.act3.filter(function (k) { return GAME_EQUIPMENT[k].from === m; }).length; })'), [2, 2, 2, 3, 3, 3]);
  ok(ev('GEAR_GROUPS.act3.every(function (k) { var d = GAME_EQUIPMENT[k], boss = !!GAME_ENEMIES[d.from].boss; return (boss ? ["epic", "legend"] : ["rare", "epic"]).indexOf(d.grade) >= 0 && d.price > 0 && d.desc && d.fxText.length && (d.grade !== "legend" || d.up3Text) && GEAR_GROUPS.common.indexOf(k) < 0 && GEAR_GROUPS.act2.indexOf(k) < 0; })'));
  ev('Run.create(3); run.gearMiss = { elite: 0, boss: 0 }; GEAR_CONFIG.unique.boss.chance = 1');
  eq(ev('GAME_EQUIPMENT[Run.uniqueDrop({ enemies: [{ key: "mirrorLady" }] }, "boss").key].from'), 'mirrorLady');
  ev('var k = GEAR_GROUPS.common.find(function (x) { return GAME_EQUIPMENT[x].stats.atk >= 2; }), a = GAME_EQUIPMENT[k].stats.atk');
  eq(ev('Gear.stats({ key: k, act: 3 }).atk === Math.round(a * 1.5)'), true);
});

test('근위대장의 창: 도발·반격 중 공격 +20%, 방어 카드 뒤 다음 공격 비용 -5 (턴당 1번). 얼어붙은 흉갑: 껍질 1겹', () => {
  const ev = setup(['capSpear', 'frozenPlate']);
  eq(ev('A.status.iceShell'), 1);
  ev('play("basicDefense", A); var c = give("basicAttack", A)');
  eq(ev('[Combat.cost(st, c), Combat.cost(st, give("basicAttack", B))]'), [5, 10]);
  ev('Combat.play(st, c.uid, [E[0].uid]); play("basicDefense", A)');
  eq(ev('Combat.cost(st, give("basicAttack", A))'), 10);
  ev('Status.apply(st, A, "counter", 1, A); var h = E[1].hp; play("basicAttack", A, [E[1]])'); eq(ev('h - E[1].hp'), 12);
});

test('눈보라 활: 연타 카드 한 번 더(절반), 빙결 걸린 적 +10%. 눈신발: 빙결 1 덜 걸린다 (턴당 1번)', () => {
  const ev = setup(['blizzardBow', 'snowShoes']);
  ev('var h = E[0].hp; play("shBite", A, [E[0]])'); eq(ev('h - E[0].hp'), 7 + 7 + 3);
  ev('h = E.reduce(function (s, u) { return s + u.hp; }, 0); play("bhStorm", A, [])'); eq(ev('h - E.reduce(function (s, u) { return s + u.hp; }, 0)'), 11 * 4 + 5);
  ev('E[1].status.freeze = 1; h = E[1].hp; play("basicAttack", A, [E[1]])'); eq(ev('h - E[1].hp'), 11);
  ev('Status.apply(st, A, "freeze", 1, E[0]); Status.apply(st, A, "freeze", 2, E[0])'); eq(ev('A.status.freeze'), 2);
});

test('산파의 가위: 디버프 걸린 적을 공격하면 약한 아군 회복 (턴당 2번), 재생하는 아군 방어막 +15%. 얼음 배내옷: 40% 아래로 처음 떨어지면 방어막', () => {
  const ev = setup(['midScissors', 'iceSwaddle']);
  ev('E[0].status.weak = 2; B.hp = 50; [1, 2, 3].forEach(function () { play("basicAttack", A, [E[0]]); })'); eq(ev('B.hp'), 60);
  ev('B.status.regen = 2; play("mlShield", A, [B]); play("mlShield", A, [C])'); eq(ev('[B.shield, C.shield]'), [34, 30]);
  ev('A.shield = 0; A.hp = 45; Combat.damage(st, E[0], A, 10, "phys")'); eq(ev('A.shield'), 20);
  ev('A.shield = 0; Combat.damage(st, E[0], A, 1, "phys")'); eq(ev('A.shield'), 0);
});

test('거신의 주먹: 비용 30 이상 공격이 방어막·껍질 있는 적에게 +35%, 다 깨면 행동력 +10 (턴당 1번, 3강 15)', () => {
  const ev = setup(['colossusFist']);
  ev('E[0].shield = 5; st.ap = 50; var h = E[0].hp; play("coSweep", A, [])');
  eq(ev('[h - E[0].hp + 5, st.ap]'), [25, 30]);
  ev('E[1].status.iceShell = 1; st.ap = 50; play("basicAttack", A, [E[1]])'); eq(ev('st.ap'), 40, '이번 턴에는 이미 받았다');
  eq(ev('Gear.fxOf([{ key: "colossusFist", lv: 3 }]).ruin.ap'), 15);
});

test('언 심장: 최대 체력 +8%는 끼고 벗을 때 정확히 돌아온다. 체력 70% 이상이면 받는 피해 -10%', () => {
  const ev = setup(['frozenHeart']);
  ev('Combat.damage(st, null, B, 0, "phys")');
  eq(ev('[100, 60].map(function (h) { A.hp = h; return Fx.calc(E[0], A, { op: "dmg", kind: "phys", stat: "maxHp", k: 0.02 }); })'), [18, 20]);
  ev('var p = Run.create(5).party, m = p.members[0], m0 = m.maxHp; Gear.gain(p, "frozenHeart"); Gear.equip(p, m.key, 0)');
  eq(ev('m.maxHp - m0'), Math.floor((ev('m0') + 90) * 0.08) + 90);
  ev('Level.grow(m, "atk"); var up = LEVEL_CONFIG.hp; Gear.upgrade(m.gear.body, m); Gear.unequip(p, m.key, "body")'); eq(ev('[m.maxHp - m0 - up, p.gear[0].hpAdd]'), [0, undefined]);
});

test('거신의 발목: 비용 40 이상 카드를 쓰면 방어막 12 (턴당 1번). 기절을 전투당 1번 막는다 (빙결이 가득 차도)', () => {
  const ev = setup(['colossusAnkle']);
  ev('play("coSlam", A, [E[0]]); st.ap = 100; play("coSlam", A, [E[0]])'); eq(ev('A.shield'), 12);
  ev('A.status.freeze = 4; Status.apply(st, A, "freeze", 1, E[0])'); eq(ev('A.status.stun || 0'), 0);
  ev('Status.apply(st, A, "stun", 1, E[0])'); eq(ev('A.status.stun'), 1);
});

test('호수 조각: 마법 피해를 받으면 MAG×0.6 되비춤 (적 턴마다 2번), 이 턴의 세 번째 카드 피해 +25%', () => {
  const ev = setup(['lakeShard']);
  ev('GAME_ENEMIES.hitter.acts[0].fx[0].kind = "mag"; E[0].intent = null');
  ev('var h = E[0].hp; [1, 2, 3].forEach(function () { Fx.run(st, { owner: E[0], targets: [A], kills: 0, single: true }, [{ op: "dmg", kind: "mag", stat: "maxHp", k: 0.001 }]); })');
  eq(ev('h - E[0].hp'), 12);
  eq(ev('[1, 2, 3, 4].map(function () { var x = E[1].hp; play("basicAttack", A, [E[1]]); return x - E[1].hp; })'), [10, 10, 12, 10]);
});

test('비친 얼굴: 턴마다 처음 쓴 스킬이 손으로 돌아온다 (비용 +10, 3강은 그대로, 행동력·일회용 제외). 처음 걸리는 디버프를 되돌린다', () => {
  const ev = setup(['mirrorFace']);
  ev('play("shHowl", A, []); var b = st.hand.filter(function (c) { return c.id === "shHowl"; })');
  eq(ev('[b.length, Combat.cost(st, b[0])]'), [1, 20]);
  ev('Combat.play(st, b[0].uid)'); eq(ev('st.hand.filter(function (c) { return c.id === "shHowl"; }).length'), 0, '한 번만');
  ev('Trait.turnEnd(st); GearFx3.clear(st); play("brFire", A, [])'); eq(ev('st.hand.filter(function (c) { return c.id === "brFire"; }).length'), 0, '행동력을 주는 카드');
  ev('Status.apply(st, A, "exhaust", 1, E[0]); Status.apply(st, A, "weak", 2, E[0]); Status.apply(st, A, "rot", 2, E[0])');
  eq(ev('[A.status.weak || 0, E[0].status.weak, A.status.rot]'), [0, 2, 2]);
});

test('물결 옷자락: 아군이 한 턴에 3장 쓰면 방어막 MAG×1. 턴 끝에 빙결 1 더 줄어든다', () => {
  const ev = setup(['waveRobe']);
  ev('play("basicAttack", B, [E[0]]); play("basicAttack", B, [E[0]])'); eq(ev('A.shield'), 0);
  ev('play("basicAttack", C, [E[0]])'); eq(ev('A.shield'), 10);
  ev('A.status.freeze = 3; GearFx.turnEnd(st)'); eq(ev('A.status.freeze'), 2);
});

test('계약자의 깃펜: 희생하면 다음 공격 +25% (턴당 1번), 비용 10 이하 마법 공격 +4', () => {
  const ev = setup(['brokerQuill']);
  ev('play("signLetter", A, []); st.ap = 100; var h = E[0].hp; play("basicAttack", A, [E[0]])'); eq(ev('h - E[0].hp'), 12);
  ev('h = E[0].hp; play("basicAttack", A, [E[0]])'); eq(ev('h - E[0].hp'), 10);
  eq(ev('[GearFx3.flat(A, { op: "dmg", kind: "mag" }, { type: "attack", cost: 10 }), GearFx3.flat(A, { op: "dmg", kind: "mag" }, { type: "attack", cost: 15 })]'), [4, 0]);
});

test('이름 장부: 첫 턴 행동력 +20, 세 번째 턴 -10. 희생하거나 갚을 때마다 방어막 (턴당 2번)', () => {
  const ev = setup(['nameLedger']);
  ev('var s2 = Combat.begin({ seed: 7, allies: [{ key: "a", name: "갑", gear: ["nameLedger"] }], enemies: [{ key: "bag" }], deck: [] }), s3 = Combat.begin({ seed: 7, allies: [{ key: "a", name: "갑" }], enemies: [{ key: "bag" }], deck: [] })');
  eq(ev('s2.ap - s3.ap'), 20);
  ev('[s2, s3].forEach(function (s) { [1, 2].forEach(function () { s.ap = 0; Combat.endTurn(s); }); })'); eq(ev('[s2.turn, s2.ap - s3.ap, s2.allies[0].shield]'), [3, -10, 10]);
  ev('[1, 2, 3].forEach(function () { play("signLetter", A, []); })'); eq(ev('A.shield'), 20);
});

test('외상 장화: 턴마다 한 번 행동력이 10까지 모자라도 쓴다. 다음 턴 행동력이 준다. 갚을 것이 남으면 받는 피해 -8%', () => {
  const ev = setup(['creditBoots']);
  ev('st.ap = 5; var c = give("fcSpear", A), d = give("basicAttack", A)');
  ok(ev('Combat.cannotPlay(st, c)'), '15 모자라면 못 쓴다');
  ev('Combat.play(st, d.uid, [E[0].uid])');
  eq(ev('[st.ap, st.debts[0].n, A.owing, Combat.cannotPlay(st, give("basicAttack", A)) !== null]'), [0, 5, true, true]);
  eq(ev('Fx.calc(E[0], A, { op: "dmg", kind: "phys", stat: "maxHp", k: 0.1 })'), 92);
  ev('E.forEach(function (u) { u.intent = null; }); Combat.endTurn(st)'); eq(ev('[st.ap, st.debts.length, A.owing]'), [35, 0, false]);
});
