// 4막 고유 장비 15 (4막 구현 5번, content/equipment-act4.md)
'use strict';
const { load, test, eq, ok } = require('../lib');

// 아군 갑(장비 gearA)·을·병: 체력 100, 스탯 10. 장비 스탯은 더하지 않고 특수효과만. 적: 자루(체력 1000, 스탯 0)
function setup(gearA, opt) {
  const ev = load(), o = opt || {};
  ev(`GAME_ENEMIES.bag = { name: '자루', hp: 1000, acts: [{ id: 'idle', name: '가만히', w: 1, target: 'self', fx: [] }] };
      GAME_ENEMIES.hitter = { name: '때리는 적', hp: 1000, atk: 20, mag: 20, acts: [{ id: 'hit', name: '때리기', w: 1, target: 'ally', fx: [{ op: 'dmg', kind: '${o.kind || 'phys'}', stat: 'atk', k: 1, hits: ${o.hits || 1} }] }] };
      var st = Combat.begin({ seed: 7, allies: [{ key: 'a', name: '갑', gear: ${JSON.stringify(gearA)}, essences: ${JSON.stringify(o.ess || [])} }, { key: 'b', name: '을' }, { key: 'c', name: '병' }],
        enemies: ${JSON.stringify((o.enemies || ['bag', 'bag', 'bag']).map(k => ({ key: k })))}, deck: [] });
      st.ap = 100; st.hand = []; st.deck = []; st.discard = [];
      var A = st.allies[0], B = st.allies[1], C = st.allies[2], E = st.enemies;
      function give(id, who) { var c = { uid: st.nextUid++, id: id, owner: (who || A).uid }; st.hand.push(c); return c; }
      function play(id, who, t) { st.ap = 100; var c = give(id, who); return Combat.play(st, c.uid, t ? [t.uid] : undefined); }
      function hitBy(e, t) { e.intent = { act: 'hit', target: t.uid }; var p = st.phase; st.phase = 'enemy'; Combat.enemyActOne(st, e); st.phase = p; }
      function lost(u) { return u.maxHp - u.hp; }
      function dmg(id, who, t) { var h = t.hp; play(id, who, t); return h - t.hp; }`);
  return ev;
}

test('4막 고유 장비 15: 엘리트 2개씩, 보스 3개씩. 효과마다 설명이 있고, 이긴 적의 장비가 떨어진다', () => {
  const ev = load();
  eq(ev('GEAR_GROUPS.act4.length'), 15);
  eq(ev('["twoFaced", "secretKeeper", "fleshTailor", "standIn", "crownPriest", "mergedCrowd"].map(function (m) { return GEAR_GROUPS.act4.filter(function (k) { return GAME_EQUIPMENT[k].from === m; }).length; })'), [2, 2, 2, 3, 3, 3]);
  ok(ev('GEAR_GROUPS.act4.every(function (k) { var d = GAME_EQUIPMENT[k], boss = !!GAME_ENEMIES[d.from].boss; return (boss ? ["epic", "legend"] : ["rare", "epic"]).indexOf(d.grade) >= 0 && d.price > 0 && d.desc && Object.keys(d.fx).length === d.fxText.length && (d.grade !== "legend" || d.up3Text); })'));
  ev('Run.create(3); run.gearMiss = { elite: 0, boss: 0 }; GEAR_CONFIG.unique.boss.chance = 1');
  eq(ev('GAME_EQUIPMENT[Run.uniqueDrop({ enemies: [{ key: "crownPriest" }] }, "boss").key].from'), 'crownPriest');
});

test('두 번 벼린 칼: 방어 카드를 쓴 다음 턴 첫 공격 +30%, 쓰러뜨리면 방어막 15. 반쪽 투구: 공격하지 않은 턴 뒤 -12%', () => {
  const ev = setup(['twiceForged', 'halfHelm'], { enemies: ['bag', 'hitter'] });
  ev('play("basicDefense", A, A)'); const base = ev('dmg("thSlam", B, E[0])'); eq(base, 80);
  ev('Combat.endTurn(st); A.hp = 100; st.hand = []');
  eq(ev('A.edgeOn'), true); eq(ev('dmg("thSlam", A, E[0])'), 104); eq(ev('dmg("thSlam", A, E[0])'), 80);
  ev('E[0].hp = 10; A.shield = 0; play("thSlam", A, E[0])'); eq(ev('A.shield'), 15);
  const v = setup(['halfHelm'], { enemies: ['hitter'] });
  v('GearFx.turnEnd(st); hitBy(E[0], A)'); eq(v('lost(A)'), 17);
  v('A.hp = 100; GearFx.turnStart(st); play("thClear", A); GearFx.turnEnd(st); hitBy(E[0], A)'); eq(v('lost(A)'), 20);
});

test('열두 귀의 두건: 아군이 건 디버프마다 다음 마법 공격 +5%, 받는 마법 피해 -12%. 고백이 적힌 천: 디버프 1턴 줄이기', () => {
  const ev = setup(['twelveEars'], { enemies: ['hitter', 'bag'], kind: 'mag' });
  ev('Status.apply(st, E[0], "weak", 1, B); Status.apply(st, E[1], "burn", 1, C)'); eq(ev('A.heardP'), 10);
  eq(ev('dmg("cpOil", A, E[1])'), 35, '32 × 1.1'); eq(ev('A.heardP'), 5, '이 카드가 건 화상부터 다시 센다');
  ev('delete E[0].status.weak; hitBy(E[0], A)'); eq(ev('lost(A)'), 17);
  const v = setup(['confessCloth']);
  v('Status.apply(st, A, "weak", 3); play("basicDefense", A, A)'); eq(v('A.status.weak'), 2); v('play("basicDefense", A, A)'); eq(v('A.status.weak'), 2);
});

test('휜 바늘: 같은 정수의 두 장째부터 +20%, 약화·부패 적 +10%. 기운 앞치마: 적이 쓰러질 때마다 방어막 12', () => {
  const ev = setup(['bentNeedle', 'patchApron'], { ess: ['throneBearer', 'kneeler'] });
  ev('A.traits = {}'); eq(ev('dmg("thSlam", A, E[0])'), 80); eq(ev('dmg("piStep", A, E[0])'), 14); eq(ev('dmg("thSlam", A, E[0])'), 96);
  ev('Status.apply(st, E[1], "weak", 1)'); eq(ev('dmg("thSlam", A, E[1])'), 104);
  ev('Combat.damage(st, B, E[2], 5000, "phys")'); eq(ev('A.shield'), 12);
});

test('도금한 왕관: 첫 카드 비용 -10 (3강이면 두 장), 체력 비율이 가장 높으면 +20%, 가장 낮으면 받는 피해 -20%', () => {
  const ev = setup(['giltCrown'], { enemies: ['hitter', 'bag'] });
  eq(ev('[Combat.cost(st, give("thSlam", A)), Combat.cost(st, give("thSlam", B))]'), [40, 50]);
  eq(ev('dmg("thSlam", A, E[1])'), 96); eq(ev('Combat.cost(st, give("thSlam", A))'), 50);
  ev('A.hp = 50; Combat.result(st)'); eq(ev('dmg("thSlam", A, E[1])'), 80);
  ev('hitBy(E[0], A)'); eq(ev('A.hp'), 34);
  const v = setup([{ key: 'giltCrown', lv: 3 }]); v('play("basicDefense", A, A)'); eq(v('Combat.cost(st, give("thSlam", A))'), 40);
});

test('떨리는 왕홀: 공격한 적은 다른 아군에게 +12%, 비용 30 이상 뒤 다른 대원의 다음 카드 -5', () => {
  const ev = setup(['shakyScepter']);
  ev('play("thSlam", A, E[0])'); eq(ev('[Combat.cost(st, give("thSlam", B)), Combat.cost(st, give("thSlam", A))]'), [45, 50]);
  eq(ev('dmg("thSlam", B, E[0])'), 89); eq(ev('dmg("thSlam", A, E[0])'), 80);
  ev('play("thSlam", C, E[1])'); eq(ev('Combat.cost(st, give("thSlam", C))'), 50, '턴당 1번');
});

test('대역의 예복: 손패 3장 이상이면 방어막 15, 아군 3명이면 -10%. 닳은 무릎 덮개: 정수마다 최대 체력 2%, 행동력이 적으면 방어막', () => {
  const ev = setup(['standInRobe'], { enemies: ['hitter'] });
  ev('give("basicAttack", A); give("basicAttack", A); give("basicAttack", A); GearFx.turnEnd(st)'); eq(ev('A.shield'), 15);
  ev('A.shield = 0; hitBy(E[0], A)'); eq(ev('lost(A)'), 18);
  ev('C.hp = 0; Combat.result(st); A.hp = 100; hitBy(E[0], A)'); eq(ev('lost(A)'), 20);
  const v = load();
  v('Run.create(3); var p = run.party, m = p.members[0]; m.maxHp = m.hp = 120; m.essences = ["kneeler", "crestKnight", "throneBearer"].map(function (k) { return { key: k, lv: 0 }; }); Gear.gain(p, "wornKneepads"); Gear.equip(p, m.key, p.gear.length - 1)');
  eq(v('m.maxHp'), 212, '(120 + 80) × 1.06'); v('m.essences.pop(); Gear.unequip(p, m.key, "legs")'); eq(v('m.maxHp'), 120);
  const w = setup(['wornKneepads']); w('st.ap = 10; GearFx.turnEnd(st)'); eq(w('A.shield'), 12); w('A.shield = 0; st.ap = 11; GearFx.turnEnd(st)'); eq(w('A.shield'), 0);
});

test('빈 관: 시작할 때 12% 희생하고 피해 +25%, 30% 아래로 떨어지면 30% 회복과 격앙 (1번)', () => {
  const ev = setup(['hollowCirclet']);
  eq(ev('A.hp'), 88); eq(ev('dmg("thSlam", A, E[0])'), 100);
  ev('Combat.damage(st, E[0], A, 60, "phys")'); eq(ev('[A.hp, A.status.rage]'), [58, 2]);
  ev('Combat.damage(st, E[0], A, 40, "phys")'); eq(ev('A.hp'), 18);
});

test('사제의 촛대: 화상 +1턴, 화상 걸린 적 마법 +15%. 손을 얹는 띠: 다음 카드 +20%, 아직 안 쓴 아군 방어막·회복 +20%', () => {
  const ev = setup(['priestCandle']);
  ev('play("cpOil", A, E[0])'); eq(ev('E[0].status.burn'), 3); eq(ev('dmg("piStep", A, E[0])'), 16);
  const v = setup(['layingSash']);
  v('play("thLend", A, B)'); eq(v('[B.shield, B.handsOn]'), [33, 20]);
  eq(v('dmg("thSlam", B, E[0])'), 96); eq(v('dmg("thSlam", B, E[0])'), 80);
  v('B.shield = 0; play("thLend", A, B)'); eq(v('[B.shield, B.handsOn]'), [28, 0], 'B는 이미 썼고 턴당 1번');
  v('C.hp = 50; play("baWrap", A, C)'); eq(v('C.hp'), 64);
});

test('맞잡은 손: 정수마다 ATK·MAG +1, 카드 5장째에 8 × 3회. 여러 겹의 옷: 두 번째 타격부터 -30%, 큰 피해 뒤 방어막', () => {
  const ev = setup(['claspedHand'], { ess: ['throneBearer', 'kneeler'] });
  ev('A.traits = {}; A.poss = 0'); eq(ev('[A.atk, A.mag]'), [12, 12]);
  ev('for (var i = 0; i < 4; i++) play("basicDefense", B, B)'); eq(ev('E.reduce(function (s, e) { return s + lost(e); }, 0)'), 0);
  ev('play("basicDefense", B, B)'); eq(ev('E.reduce(function (s, e) { return s + lost(e); }, 0)'), 27);
  const v = setup(['layeredCoat'], { enemies: ['hitter'], hits: 3 });
  v('hitBy(E[0], A)'); eq(v('[lost(A), A.shield]'), [23, 0], '20 → 방어막 25 → 14 × 2가 방어막부터 깎는다');
});
