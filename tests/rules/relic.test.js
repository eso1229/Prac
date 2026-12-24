// 유물 구조 + 일반·희귀 14 (구현 39번): 얻기(엘리트·보스 확정, 유물 상자, 중복 없음), 전투 효과, 런 효과 (content/relics.md)
'use strict';
const { load, test, eq, ok } = require('../lib');

// 아군 갑·을 (기본 스탯), 적: 자루(체력 1000). relics = 유물 키 목록
function setup(relics, enemies) {
  const ev = load();
  ev(`GAME_ENEMIES.bag = { name: '자루', hp: 1000, acts: [{ id: 'idle', name: '가만히', w: 1, target: 'self', fx: [] }] };
      GAME_ENEMIES.twig = { name: '잔가지', hp: 5, acts: [{ id: 'idle', name: '가만히', w: 1, target: 'self', fx: [] }] };
      GAME_ENEMIES.brute = { name: '장정', hp: 1000, atk: 25, acts: [{ id: 'idle', name: '가만히', w: 1, target: 'self', fx: [] }] };
      GAME_CARDS.zero = { name: '빈 손', type: 'skill', cost: 0, target: 'none', fx: [] };
      GAME_CARDS.cheer = { name: '응원', type: 'skill', cost: 0, target: 'ally', fx: [{ op: 'status', key: 'rage', n: 1 }] };
      GAME_CARDS.shove = { name: '밀치기', type: 'skill', cost: 0, target: 'enemy1', fx: [{ op: 'push', n: 1 }] };
      var st = Combat.begin({ seed: 7, allies: [{ key: 'a', name: '갑' }, { key: 'b', name: '을' }], relics: ${JSON.stringify(relics || [])},
        enemies: ${JSON.stringify((enemies || ['bag', 'bag', 'bag']).map(k => ({ key: k })))}, deck: [] });
      st.ap = 100; st.hand = []; st.deck = []; st.discard = [];
      var A = st.allies[0], B = st.allies[1], E = st.enemies;
      function give(id, who) { var c = { uid: st.nextUid++, id: id, owner: (who || A).uid }; st.hand.push(c); return c; }
      function play(id, who, picks) { var c = give(id, who); return Combat.play(st, c.uid, picks !== undefined ? picks.map(function (u) { return u.uid; }) : Combat.needsTarget(st, c) ? [Combat.targets(st, c)[0]] : undefined); }
      function filler(n) { for (var i = 0; i < n; i++) st.deck.push({ uid: st.nextUid++, id: 'basicAttack', owner: A.uid }); }`);
  return ev;
}

test('유물 44개 (일반 12 · 희귀 14 · 에픽 13 · 레전더리 5): 이름·등급·효과·글. 엘리트 55/35/10, 보스 40/45/15', () => {
  const ev = load();
  eq(ev('RELIC_GROUPS.all.length'), 44);
  eq(ev('["common", "rare", "epic", "legend"].map(function (g) { return RELIC_GROUPS.all.filter(function (k) { return GAME_RELICS[k].grade === g; }).length; })'), [12, 14, 13, 5]);
  ok(ev('RELIC_GROUPS.all.every(function (k) { var d = GAME_RELICS[k]; return d.name && d.desc && d.line && Object.keys(d.fx).length === 1; })'));
  eq(ev('[RELIC_CONFIG.grades.elite, RELIC_CONFIG.grades.boss]'), [[55, 35, 10, 0], [0, 40, 45, 15]]);
});

test('얻기: 가진 유물은 다시 나오지 않고, 등급이 떨어지면 아래 등급(그다음 위), 모두 가지면 골드 100', () => {
  const ev = load();
  ev('run = Run.create(4); var seen = []; for (var i = 0; i < 32; i++) seen.push(Run.relicDrop([0, 0, 100, 0]).key)');
  eq(ev('new Set(seen).size'), 32);
  eq(ev('seen.map(function (k) { return GAME_RELICS[k].grade; }).join(",")'), Array(9).fill('epic').concat(Array(10).fill('rare'), Array(10).fill('common'), Array(3).fill('legend')).join(','), '에픽 → 아래 등급(희귀·일반) → 위 등급(레전더리)');
  eq(ev('run.relics.length'), 32);
  ev('var g0 = run.gold, last = Run.relicDrop([55, 35, 10, 0])');
  eq(ev('[last.gold, run.gold - g0]'), [100, 100]);
});

test('엘리트·보스를 이기면 유물 확정, 일반 전투는 없다. 유물 상자는 진짜 유물. 저장·옛 저장', () => {
  const ev = load();
  ev(`run = Run.create(5);
      function winAt(type, enemies) { run.rooms = []; var nd = Run.addRoom(type, true); run.inNode = nd.id;
        var st = { over: 'win', gold: 0, food: 0, allies: run.party.members.map(function (m) { return { key: m.key, hp: m.hp }; }), enemies: enemies.map(function (k) { return { key: k }; }) };
        return Run.afterBattle(st); }
      winAt('battle', ['ghoul']); var b = run.pendingReward.relic; run.pendingReward = null;
      winAt('elite', ['gatekeeper']); var e = run.pendingReward.relic; run.pendingReward = null;`);
  eq(ev('b'), undefined);
  ok(ev('!!e.key && run.relics[0] === e.key'));
  ev('var o; do { run.rooms = []; var nd = Run.addRoom("treasure", true); run.inNode = nd.id; o = Run.openChest(); run.pendingReward = null; } while (o.kind !== "relic")');
  ok(ev('run.relics.indexOf(o.relic.key) >= 0 && o.grade === GAME_RELICS[o.relic.key].grade'));
  ev('var t = Run.write(); Run.create(3); Run.read(t)'); eq(ev('run.relics.length'), 2);
  ev('var j = JSON.parse(Run.write()); delete j.run.relics; Run.read(JSON.stringify(j))'); eq(ev('run.relics'), []);
  eq(ev('Party.battleAllies && Run.battleSetup(Run.addRoom("battle", true).id).relics'), []);
});

test('여행자의 지팡이: 방에 들어갈 때 식량 -1 (최소 1). 장의사의 집게: 얻으면 정수 1개 제거 대기. 재 묻은 향로: 야영지에서 정수 제거', () => {
  const ev = load();
  ev('run = Run.create(6); Party.recruit(run.party); run.food = 10; Run.eat()'); eq(ev('run.food'), 7);
  ev('run.relics = ["walkerStaff"]; Run.eat()'); eq(ev('run.food'), 5);
  ev('run.party.members = run.party.members.slice(0, 1); Run.eat()'); eq(ev('run.food'), 4, '최소 1');
  ev('run = Run.create(6); var M = run.party.members; Party.equipNew(run.party, M[0].key, "hunter"); run.relics = ["walkerStaff", "rustyDrum", "keeperLamp", "rustyShackle", "frostBell", "funeralWeight", "candleStub", "thornKnocker", "tornBanner"]; var d = Run.relicDrop([100, 0, 0, 0])');
  eq(ev('[d.key, run.tongs]'), ['undertakerTongs', true]);
  eq(ev('[Run.tongsRemove(M[0].key, 0).key, M[0].essences.length, run.tongs]'), ['hunter', 0, false]);
  ev('Party.equipNew(run.party, M[0].key, "hunter"); run.rooms = []; var r = Run.addRoom("rest", true); run.inNode = r.id');
  eq(ev('Run.campRemove(M[0].key, 0)'), null, '향로가 없으면 안 된다');
  ev('run.relics.push("ashCenser"); var f0 = run.food');
  eq(ev('[Run.campRemove(M[0].key, 0).key, M[0].essences.length, run.food === f0, run.inNode]'), ['hunter', 0, true, null]);
});

test('일반 유물 전투 효과: 장례 종의 추(효과 버림 +5, 턴당 15), 녹슨 족쇄(밀기·당기기 약화, 턴당 2), 묘지기의 등잔(넘친 회복 → 방어막, 10%까지), 녹슨 북(다른 아군 버프 → 방어막 5), 서리 낀 방울(빙결·감전 4스택 → 뽑기)', () => {
  let ev = setup(['funeralWeight']);
  ev('st.ap = 0; for (var i = 0; i < 5; i++) give("basicAttack"); Fx.run(st, { owner: A, targets: [A], kills: 0, noWait: true }, [{ op: "discard", n: 4, random: true }])');
  eq(ev('st.ap'), 15);
  ev('Piles.endTurnHand(st)'); eq(ev('st.ap'), 15, '턴 끝 버림은 제외');
  ev = setup(['rustyShackle']);
  ev('play("shove"); play("shove"); play("shove")');
  eq(ev('E.map(function (e) { return e.status.weak || 0; })'), [1, 1, 0], '턴당 2번');
  ev = setup(['keeperLamp']);
  ev('A.hp = 95; Fx.heal(st, A, 30); B.hp = 100; Fx.heal(st, B, 4)');
  eq(ev('[A.hp, A.shield, B.shield]'), [100, 10, 4]);
  ev = setup(['rustyDrum']);
  ev('play("cheer", A, [B]); play("cheer", A, [A])');
  eq(ev('[B.shield, A.shield]'), [5, 0], '자신에게 건 버프는 아니다');
  ev = setup(['frostBell']);
  ev('filler(10); Status.apply(st, E[0], "freeze", 3, A); var h = st.hand.length; Status.apply(st, E[0], "freeze", 1, A); Status.apply(st, E[1], "shock", 4, A); Status.apply(st, E[2], "shock", 4, A)');
  eq(ev('st.hand.length - h'), 2, '턴당 2번');
});

test('희귀 유물 전투 효과: 피 묻은 그릇(희생 50% 방어막), 비뚤어진 저울(첫 비용 0 카드 뽑기), 빗장 걸린 문짝(방어막 30% 남음), 낡은 성의(수호 1턴), 약초 주머니(아군 전용 디버프 1종), 약사의 붕대(재생 +1)', () => {
  let ev = setup(['bloodBowl']);
  ev('play("bloodPrice")'); eq(ev('A.shield'), 4, '8의 50%');
  ev = setup(['crookedScale']);
  ev('filler(10); play("zero"); var h = st.hand.length; play("zero")');
  eq(ev('[h, st.hand.length]'), [1, 1], '처음 한 장만');
  ev = setup(['barredDoor']);
  ev('A.shield = 25; filler(10); Combat.endTurn(st)'); eq(ev('A.shield'), 7);
  ev = setup(['oldVestment']);
  eq(ev('[A.status.ward, B.status.ward, Status.apply(st, A, "weak", 1)]'), [1, 1, false]);
  ev('filler(10); Combat.endTurn(st)'); eq(ev('A.status.ward'), 1, '첫 적 턴까지 남는다');
  ev = setup(['herbPouch']);
  ev('Status.apply(st, A, "exhaust", 2); Status.apply(st, B, "fracture", 2); st.ap = 0; filler(10); Combat.endTurn(st)');
  eq(ev('[A.status.exhaust, B.status.fracture > 0, st.ap]'), [undefined, true, 40], '탈진을 먼저 지워 행동력 40');
  ev = setup(['apothecaryBandage']);
  ev('Status.apply(st, A, "regen", 2, A); Status.apply(st, E[0], "regen", 2, E[0])'); eq(ev('[A.status.regen, E[0].status.regen]'), [3, 2]);
});

test('에픽: 모래시계(최대 130), 검은 성배(디버프 +1, 중독은 MAG×0.1), 처형대의 밧줄·멈춘 시계(행동력 +10·뽑기, 턴당 2번)', () => {
  let ev = setup(['bellHourglass']);
  eq(ev('[st.apMax, (st.ap = 120, Fx.addAp(st, 30), st.ap)]'), [130, 130]);
  ev = setup(['blackChalice']);
  ev('A.mag = 20; Status.apply(st, E[0], "weak", 1, A); Status.apply(st, E[0], "freeze", 1, A); Status.apply(st, E[0], "poison", 3, A); Status.apply(st, A, "weak", 1, E[0]); Status.apply(st, E[1], "weak", 1)');
  eq(ev('[E[0].status.weak, E[0].status.freeze, E[0].status.poison, A.status.weak, E[1].status.weak]'), [2, 2, 5, 1, 1], '적이 아군에게, 건 쪽 없음은 그대로');
  ev = setup(['gallowsRope'], ['twig', 'twig', 'twig', 'bag']);
  ev('st.ap = 0; filler(10); E.slice(0, 3).forEach(function (e) { e.hp = 1; }); for (var i = 0; i < 3; i++) Fx.run(st, { owner: A, targets: [E[i]], kills: 0, noWait: true }, [{ op: "dmg", kind: "phys", stat: "atk", k: 1 }])');
  eq(ev('[st.ap, st.hand.length]'), [20, 2], '턴당 2번');
  ev = setup(['stoppedClock']);
  ev('st.ap = 0; filler(10); Status.apply(st, E[0], "stun", 1, A); Status.apply(st, E[1], "shock", 5, A); Status.apply(st, E[2], "stun", 1, A)');
  eq(ev('[st.ap, st.hand.length, E[1].status.stun]'), [20, 2, 2], '감전 가득 기절도 센다, 턴당 2번');
});

test('에픽: 방패꾼의 맹세(도발 중 공격받으면 약화, 턴당 2번), 맞물린 반지(같은 적을 두 번째 대원부터 +15%)', () => {
  let ev = setup(['shieldOath'], ['brute', 'brute', 'brute']);
  ev('Status.apply(st, A, "taunt", 2); Combat.damage(st, E[0], B, 5); Combat.damage(st, E[0], A, 5); Combat.damage(st, E[1], A, 5); Combat.damage(st, E[2], A, 5)');
  eq(ev('E.map(function (e) { return e.status.weak || 0; })'), [1, 1, 0]);
  ev = setup(['lockedRings']);
  ev('var hit = function (who, t) { var h = t.hp; Fx.run(st, { owner: who, targets: [t], kills: 0, noWait: true }, [{ op: "dmg", kind: "phys", stat: "atk", k: 2 }]); return h - t.hp; }');
  eq(ev('[hit(A, E[0]), hit(A, E[0]), hit(B, E[0]), hit(A, E[0]), hit(B, E[1])]'), [20, 20, 23, 20, 20]);
  ev('filler(10); Combat.endTurn(st)'); eq(ev('hit(B, E[0])'), 20, '다음 턴에는 다시 센다');
});

test('레전더리: 봉인된 기록함(턴 끝 3장까지 남김·임시 제외, 다음 턴 5장 뽑기), 닳은 기도서(섞을 때 행동력 +20·회복 5%)', () => {
  let ev = setup(['sealedCase']);
  ev('filler(20); for (var i = 0; i < 4; i++) give("zero"); var tmp = give("zero"); tmp.temp = true; Combat.endTurn(st)');
  eq(ev('[st.phase, st.pending.kind, st.pending.options.length, st.pending.options.indexOf(tmp.uid)]'), ['choose', 'seal', 4, -1]);
  ok(ev('Piles.choose(st, st.pending.options.slice(0, 3))'));
  eq(ev('[st.phase, st.hand.length, st.hand.filter(function (c) { return c.id === "zero"; }).length]'), ['player', 8, 3]);
  ev('Combat.endTurn(st)'); ok(ev('!Piles.choose(st, st.pending.options.slice(0, 4))'), '4장은 안 된다');
  ok(ev('Piles.choose(st, [])'), '안 골라도 된다'); eq(ev('st.hand.length'), 5);
  ev = setup(['wornPrayer']);
  ev('A.hp = 50; st.ap = 0; st.discard.push({ uid: st.nextUid++, id: "zero", owner: A.uid }); Piles.draw(st, 1)');
  eq(ev('[st.ap, A.hp, B.hp]'), [20, 55, 100]);
});

test('유물이 없으면 아무 효과도 없다 (전투·런)', () => {
  const ev = setup([]);
  ev('A.hp = 95; Fx.heal(st, A, 30); play("bloodPrice"); A.shield = 0; play("shove")');
  eq(ev('[A.shield, E[0].status.weak]'), [0, undefined]);
});

test('장비 상자: 보유 칸이 가득 차면 두고 온다. 방랑 상인: 공용 장비 2개(서로 다름, 등급 가격), 사면 보유 칸으로, 2막이면 2막 장비, 옛 저장 진열에도 생긴다', () => {
  const ev = load();
  ev('run = Run.create(8); TREASURE_CONFIG.chests = { equip: 1 }; function room(t) { run.rooms = []; var nd = Run.addRoom(t, true); run.inNode = nd.id; return nd; }');
  ev('room("treasure"); var o = Run.openChest()');
  eq(ev('[o.kind, o.gear.got, run.party.gear.length, run.party.gear[0].key === o.gear.key]'), ['equip', true, 1, true]);
  ev('while (!Gear.invFull(run.party)) Gear.gain(run.party, "rustySword"); room("treasure"); var o2 = Run.openChest()');
  eq(ev('[o2.gear.got, run.party.gear.length]'), [false, 30]);
  ev('run.party.gear = []; run.gold = 1000; var nd = room("shop"); nd.act = 2; var sh = Run.shop()');
  eq(ev('sh.gear.length'), 2);
  ok(ev('sh.gear[0].key !== sh.gear[1].key && sh.gear.every(function (g) { return GEAR_GROUPS.common.indexOf(g.key) >= 0 && g.price === GEAR_CONFIG.price[GAME_EQUIPMENT[g.key].grade]; })'));
  ok(ev('Run.buyGear(0)')); ok(ev('!Run.buyGear(0)'), '한 번만');
  eq(ev('[run.gold, run.party.gear[0].key === sh.gear[0].key, run.party.gear[0].act, sh.gear[0].sold]'), [ev('1000 - sh.gear[0].price'), true, 2, true]);
  ev('run.gold = 0'); ok(ev('!Run.buyGear(1)'), '골드가 모자라다');
  ev('delete nd.shop.gear; Run.write(); var sh2 = Run.shop()'); eq(ev('sh2.gear.length'), 2);
});
