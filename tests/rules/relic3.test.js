// 3막부터 나오는 유물 8 (3막 구현 5번, content/relics.md)
'use strict';
const { load, test, eq, ok } = require('../lib');

function setup(relics) {
  const ev = load();
  ev(`var st = Combat.begin({ seed: 3, relics: ${JSON.stringify(relics)}, allies: [{ key: 'a', name: '갑' }, { key: 'b', name: '을' }], enemies: [{ key: 'cursedXbow', hp: 500 }, { key: 'cursedXbow', hp: 500 }], deck: [] });
      var A = st.allies[0], B = st.allies[1], E = st.enemies;
      function give(id, owner) { var c = { uid: 'c' + Math.random(), id: id, owner: owner.uid }; st.hand.push(c); return c; }
      function play(id, owner, picks) { st.ap = 100; return Combat.play(st, give(id, owner).uid, picks ? picks.map(function (u) { return u.uid; }) : undefined); }
      function lost(u, fn) { var h = u.hp; fn(); return h - u.hp; }`);
  return ev;
}

test('3막부터: 1·2막에서는 나오지 않고, 3막에서는 2배 잘 나온다', () => {
  const ev = load();
  ev('function draw(act) { var r = Rng.make(9), n = {}; for (var i = 0; i < 4000; i++) { var k = Relic.roll(r, [100, 0, 0, 0], [], act); n[k] = (n[k] || 0) + 1; } return n; } var n2 = draw(2), n3 = draw(3)');
  eq(ev('[n2.meltlessKey || 0, Object.keys(n2).length, Object.keys(n3).length]'), [0, 10, 12]);
  const r = ev('n3.meltlessKey / n3.funeralWeight'); ok(r > 1.6 && r < 2.5, String(r));
  eq(ev('Relic.roll(Rng.make(1), [0, 0, 0, 100], RELIC_GROUPS.all.filter(function (k) { return (GAME_RELICS[k].from || 1) < 3; }), 2)'), null, '2막까지는 36개가 전부');
});

test('녹지 않는 열쇠: 대원의 빙결이 0이 되면 방어막 8 (턴당 2번, 줄어서 사라져도)', () => {
  const ev = setup(['meltlessKey']);
  ev('A.status.freeze = 2; Status.remove(st, A, "freeze"); B.status.freeze = 1; Status.turnEnd(st, "ally"); E[0].status.freeze = 1; Status.remove(st, E[0], "freeze")');
  eq(ev('[A.shield, B.shield, E[0].shield]'), [8, 8, 0]);
  ev('A.status.freeze = 2; Status.remove(st, A, "freeze")'); eq(ev('A.shield'), 8);
});

test('사냥개의 목줄: 카드 한 장으로 같은 적을 2번 이상 때리면 약화 1턴 (턴당 2번)', () => {
  const ev = setup(['houndLeash']);
  ev('play("basicAttack", A, [E[0]]); play("basicAttack", A, [E[0]])'); eq(ev('E[0].status.weak || 0'), 0);
  ev('play("shBite", A, [E[0]]); play("shBite", A, [E[1]]); play("shBite", A, [E[1]])'); eq(ev('[E[0].status.weak, E[1].status.weak]'), [1, 1]);
});

test('금 간 손거울: 이 턴의 세 번째 카드 비용 -10', () => {
  const ev = setup(['crackedMirror']);
  eq(ev('[1, 2, 3, 4].map(function () { var c = Combat.cost(st, give("fcSpear", A)); play("basicAttack", A, [E[0]]); return c; })'), [20, 20, 10, 20]);
});

test('꺼지지 않는 심지: 이길 때마다 혼불 +1. 거신의 손톱: 최대 체력 +15%, 나중에 들어온 대원도 한 번만', () => {
  const ev = load();
  ev('run = Run.create(4); var p = run.party.members, h = p.map(function (m) { return m.maxHp; }); Run.gainRelic("colossusNail")');
  ok(ev('p.every(function (m, i) { return m.maxHp === h[i] + Math.floor(h[i] * 0.15) && m.hp === m.maxHp; })'));
  ev('var x = Party.recruit(run.party, { hp: 100, maxHp: 100 }); Relic.partyHp(run.relics, p); Relic.partyHp(run.relics, p)');
  eq(ev('[x.maxHp, p[0].maxHp - h[0]]'), [115, ev('Math.floor(h[0] * 0.15)')]);
  eq(ev('Relic.fxOf(["lastingWick"]).winSoul'), 1);
});

test('얼음 속의 불씨: 화상과 빙결이 함께 걸린 적에게 +25%', () => {
  const ev = setup(['emberInIce']);
  ev('E[0].status.freeze = 1; E[1].status = { freeze: 1, burn: 2 }');
  eq(ev('E.map(function (t) { return lost(t, function () { play("fcSpear", A, [t]); }); })'), [24, 30]);
});

test('이름 없는 계약서: 턴마다 행동력 +10, 전투 시작에 최대 체력 6%를 잃는다', () => {
  const ev = setup(['namelessDeed']);
  eq(ev('[st.ap - Combat.begin({ seed: 3, allies: [{ key: "a", name: "갑" }], enemies: [{ key: "cursedXbow" }], deck: [] }).ap, A.hp, B.hp]'), [10, 94, 94]);
});

test('깨진 호수: 턴의 첫 공격 카드가 절반의 피해로 한 번 더 (상태는 한 번). 거울의 비침과는 따로 한 번씩', () => {
  const ev = setup(['brokenLake']);
  eq(ev('[1, 2].map(function () { return lost(E[0], function () { play("fbRime", A, [E[0]]); }); })'), [19 + 9, 19]);
  eq(ev('E[0].status.freeze'), 4);
  ev('Trait.turnEnd(st); st.turn++; st.turnPlays = 2; A.echoNext = true; E[1].status = {}'); eq(ev('lost(E[1], function () { play("mlHand", A, [E[1]]); })'), 18 + 9 + 9);
});
