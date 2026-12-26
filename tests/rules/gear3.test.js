// 1막 고유 장비 15 (구현 38번): 데이터, 특수효과, 3강, 엘리트·보스 드랍 (content/equipment-act1.md, equipment.md "드랍 설계")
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

test('1막 고유 장비 15개: 엘리트 8(희귀·에픽)·보스 7(에픽·레전더리), 몬스터마다 1~3개, 가격은 장비마다, 레전더리 3강', () => {
  const ev = load();
  eq(ev('GEAR_GROUPS.act1.length'), 15);
  ok(ev('GEAR_GROUPS.act1.every(function (k) { return GEAR_GROUPS.common.indexOf(k) < 0; })'), '공용 풀에 섞이지 않는다');
  eq(ev('["gatekeeper", "executioner", "necromancer", "funeralBell", "graveDigger", "ashBride"].map(function (m) { return GEAR_GROUPS.act1.filter(function (k) { return GAME_EQUIPMENT[k].from === m; }).length; })'), [3, 2, 3, 3, 2, 2]);
  ok(ev('GEAR_GROUPS.act1.every(function (k) { var d = GAME_EQUIPMENT[k], boss = !!GAME_ENEMIES[d.from].boss; return (boss ? ["epic", "legend"] : ["rare", "epic"]).indexOf(d.grade) >= 0 && d.price > 0 && d.desc && (!d.fx || d.fxText.length === Object.keys(d.fx).length); })'));
  ok(ev('GEAR_GROUPS.act1.filter(function (k) { return GAME_EQUIPMENT[k].grade === "legend"; }).every(function (k) { return GAME_EQUIPMENT[k].up3Text; })'));
  eq(ev('[Gear.sellPrice({ key: "gateSpear" }), Gear.sellPrice({ key: "ashVeil" })]'), [18, 54]);
});

test('수문장: 창끝 반격(방어막이 있을 때 맞으면 ATK×0.3), 불굴(전투당 1번 체력 1, 방어막 DEF×1.5), 문지기(1열이면 내 카드 방어막 +15%)', () => {
  let ev = setup(['gateSpear'], ['hitter', 'bag']);
  ev('enemyHit(E[0]); var a = lost(E[0]); A.shield = 5; enemyHit(E[0])');
  eq(ev('[a, lost(E[0])]'), [0, 3]);
  ev = setup(['gatePlate'], ['hitter', 'bag']);
  ev('Combat.damage(st, E[0], A, 500, "phys")');
  eq(ev('[A.hp, A.shield]'), [1, 15]);
  ev('A.shield = 0; Combat.damage(st, E[0], A, 500, "phys")'); eq(ev('A.hp'), 0, '두 번째는 쓰러진다');
  ev = setup(['gatePlate']);
  ev('play("basicDefense", A, [A]); var a = A.shield; play("basicDefense", B, [A])');
  eq(ev('[a, A.shield - a]'), [11, 10], '이 대원의 카드만');
});

test('처형인: 처형자(체력 30% 이하 +30%), 다음 목(처치하면 행동력 +10, 턴당 2번), 사슬 감기(당긴 적 약화)', () => {
  let ev = setup(['execAxe'], ['twig', 'twig', 'twig', 'bag']);
  ev('E[3].hp = 300; st.ap = 50; play("basicAttack"); play("basicAttack"); play("basicAttack")');
  eq(ev('st.ap'), 50 - 30 + 20, '세 번 처치해도 +10은 두 번');
  ev('play("basicAttack")'); eq(ev('300 - E[3].hp'), 13, '체력 30%');
  ev = setup(['bloodHood']);
  ev('play("chainPull", A, [E[2]])');
  eq(ev('[E[2].pos, E[2].status.weak]'), [1, 1]);
});

test('강령술사: 생명 흡수(마법 피해 15% → 가장 낮은 아군), 망자의 몫(적이 쓰러지면 3% 회복), 뼈를 깎는(희생하면 뽑기, 턴당 2번)', () => {
  let ev = setup(['boneStaff']);
  ev('B.hp = 40; play("zap")');
  eq(ev('B.hp'), 41, '10의 15% = 1');
  ev = setup(['necroShroud'], ['twig', 'bag']);
  ev('A.hp = 50; Combat.damage(st, B, E[0], 50, "phys")');
  eq(ev('A.hp'), 53);
  ev = setup(['boneBoots']);
  ev('filler(10); play("bloodPrice"); play("bloodPrice"); play("bloodPrice")');
  eq(ev('st.hand.length'), 2);
});

test('뼈 엮은 지팡이 + 생명 흡수: 본인 100%와 최저 체력 비율 아군 15%를 따로 계산하고 예고한다', () => {
  const ev = setup(['boneStaff']);
  ev('A.mag=20; A.hp=60; B.hp=10; var c=give("lifeDrain"), p=Combat.preview(st,c.uid,[E[0].uid])');
  eq(ev('[p[A.uid].heal, p[B.uid].heal, A.hp, B.hp]'), [30, 4, 60, 10]);
  ev('Combat.play(st,c.uid,[E[0].uid])');
  eq(ev('[E[0].hp, A.hp, B.hp]'), [970, 90, 14]);
  ev('A.hp=30; B.hp=40; E[0].shield=10; play("lifeDrain")');
  eq(ev('[E[0].hp, A.hp, B.hp]'), [950, 50, 43], '방어막을 제외한 20 기준, 자신이 회복한 뒤 최저 비율을 다시 고른다');
  ev('E[0].shield=30; play("lifeDrain")');
  eq(ev('[A.hp, B.hp]'), [50, 43], '모두 막히면 둘 다 회복하지 않는다');
  ev('A.hp=10; B.hp=70; play("lifeDrain")');
  eq(ev('[A.hp, B.hp]'), [44, 70], '본인이 여전히 최저라면 두 효과를 모두 받는다');
});

test('장송의 종: 여운(마법 피해 → 공명 1, 턴당 2번), 종지기의 귀(받는 마법 -10%), 타종(카드마다 +1, 3에서 공격 +100%), 멈추지 않는 종(40 이상 → 비축 10), 울림 막기(전원 공격 -25%)', () => {
  let ev = setup(['ringerHood']);
  ev('play("zap"); play("zap"); play("zap")');
  eq(ev('E[0].status.resonance'), 2);
  ev('Combat.damage(st, E[0], A, Fx.calc(B, A, { op: "dmg", kind: "mag", stat: "mag", k: 1 }), "mag")'); eq(ev('lost(A)'), 9);
  ev = setup(['bellMace']);
  ev('play("basicDefense", A, [A]); play("basicDefense", A, [A]); play("basicDefense", A, [A])');
  eq(ev('[A.gToll, Boss.gauges(A)[0].key]'), [3, 'gToll']);
  ev('play("basicAttack")');
  eq(ev('[lost(E[0]), A.gToll]'), [20, 0]);
  ev('play("basicAttack"); play("basicAttack"); GearFx.turnEnd(st)');
  eq(ev('[A.dealt, st.reserve]'), [40, 10]);
  ev = setup([{ key: 'bellMace', lv: 3 }]);
  ev('A.gToll = 3; play("basicAttack")'); eq(ev('lost(E[0])'), 25);
  ev = setup(['belfryMail']);
  ev(`GAME_ENEMIES.boom = { name: '울림', hp: 100, atk: 20, acts: [{ id: 'boom', name: '울림', w: 1, target: 'allyAll', fx: [{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1 }] }] };
      E[0].key = 'boom'; E[0].atk = 20; enemyHit(E[0])`);
  eq(ev('[lost(A), lost(B), E[0].aoeAct]'), [15, 20, false]);
});

test('묘혈꾼: 흙 파기(맨 앞 적 기절 1턴, 보스는 약화 2턴, 3강 2명), 산 채로 묻기(기절한 적 +50%), 발 묶기(적의 밀기·당기기), 흙을 털고(기절·묻힘 -1)', () => {
  let ev = setup(['diggerSpade']);
  eq(ev('[E[0].status.stun, E[1].status.stun]'), [1, undefined]);
  ev('play("basicAttack")'); eq(ev('lost(E[0])'), 15);
  ev = setup([{ key: 'diggerSpade', lv: 3 }]);
  eq(ev('[E[0].status.stun, E[1].status.stun, E[2].status.stun]'), [1, 1, undefined]);
  ev = setup(['diggerSpade'], ['funeralBell']);
  eq(ev('[E[0].status.stun, E[0].status.weak]'), [undefined, 2]);
  ev = setup(['muddyBoots']);
  ev('Fx.run(st, { owner: E[0], targets: [A], kills: 0 }, [{ op: "push", n: 1 }]); Fx.run(st, { owner: B, targets: [A], kills: 0 }, [{ op: "push", n: 1 }])');
  eq(ev('A.pos'), 2, '적에게는 버티고, 아군 카드로는 움직인다');
  eq(ev('[Status.apply(st, A, "stun", 1), Status.apply(st, A, "buried", 2), A.status.buried]'), [false, true, 1]);
});

test('재의 신부: 면사포(전투 시작 1, 이 장비로는 최대 3, 3강 4), 서약(지키면 +1, 어기면 -1), 맹세의 대가(3스택 +15%), 혼례복(세 종류를 쓰면 다음 턴 손패 +1, 재생 2턴)', () => {
  let ev = setup(['ashVeil']);
  eq(ev('[A.status.veil, A.vows.length]'), [1, 1]);
  ev('filler(30); A.vows = ["silence"]; A.vowTurn = { attack: 0, cost: 0, broke: 0, brokeKeys: {} }; Combat.endTurn(st)');
  eq(ev('A.status.veil'), 2);
  ev('A.vows = ["silence"]; A.vowTurn = { attack: 0, cost: 0, broke: 0, brokeKeys: {} }; st.hand = []; play("bloodPrice", B); Combat.endTurn(st)');
  eq(ev('[A.status.veil, lost(A)]'), [1, 0], '어기면 -1 (체력은 그대로)');
  ev('A.status.veil = 3; A.vows = []; Combat.endTurn(st); A.vows = []; st.hand = []; play("basicAttack")');
  eq(ev('[A.status.veil, lost(E[0])]'), [3, 11]);
  ev = setup([{ key: 'ashVeil', lv: 3 }]);
  ev('A.status.veil = 3; A.vows = ["silence"]; A.vowTurn = { attack: 0, cost: 0, broke: 0, brokeKeys: {} }; filler(30); Combat.endTurn(st)');
  eq(ev('A.status.veil'), 4);
  ev = setup(['weddingGown']);
  eq(ev('A.status.regen'), 2);
  ev('filler(30); play("basicAttack"); play("basicDefense", A, [A]); play("bloodPrice"); Combat.endTurn(st)');
  eq(ev('st.hand.length'), 6);
});

test('엘리트 50%·보스 80%로 그 몬스터의 고유 장비 (희귀 2 : 에픽 1), 연속 미드랍마다 +10%p, 일반 전투는 고유 장비를 주지 않는다', () => {
  const ev = load();
  ev(`run = Run.create(9);
      var n = 0, g = {}; for (var i = 0; i < 3000; i++) { run.party.gear = []; run.gearMiss.elite = 0; var d = Run.uniqueDrop({ enemies: [{ key: 'gatekeeper' }, { key: 'ghoul' }] }, 'elite'); if (d) { n++; g[d.key] = (g[d.key] || 0) + 1; } }`);
  ok(Math.abs(ev('n') / 3000 - 0.5) < 0.03, '엘리트 ' + ev('n'));
  ok(Object.keys(ev('g')).every(k => ev(`GAME_EQUIPMENT["${k}"].from`) === 'gatekeeper'));
  ok(Math.abs(ev('g.gatePlate / n') - 0.2) < 0.04, '에픽 1 / (2+2+1)');
  ev(`var b = 0; for (var i = 0; i < 3000; i++) { run.party.gear = []; run.gearMiss.boss = 0; if (Run.uniqueDrop({ enemies: [{ key: 'coffin' }, { key: 'graveDigger' }] }, 'boss')) b++; }`);
  ok(Math.abs(ev('b') / 3000 - 0.8) < 0.03, '보스 ' + ev('b'));
  ev('run.gearMiss.elite = 3; Rng.next = function () { return 0.75; }');
  eq(ev('[!!Run.uniqueDrop({ enemies: [{ key: "executioner" }] }, "elite"), run.gearMiss.elite]'), [true, 0], '0.5 + 0.3 = 0.8 > 0.75');
  ev('Rng.next = function () { return 0.99; }; Run.uniqueDrop({ enemies: [{ key: "executioner" }] }, "elite")');
  eq(ev('run.gearMiss.elite'), 1);
  eq(ev('Run.uniqueDrop({ enemies: [{ key: "ghoul" }] }, "elite")'), null);
});
