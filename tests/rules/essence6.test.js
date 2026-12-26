// 3막 엘리트·보스 정수 6종 (3막 구현 4번, content/essences-list-9.md)
'use strict';
const { load, test, eq, ok } = require('../lib');

function setup(ess, enemies) {
  const ev = load();
  ev(`var st = Combat.begin({ seed: 3, allies: [{ key: 'a', name: '갑', essences: ${JSON.stringify(ess[0] || [])} }, { key: 'b', name: '을', essences: ${JSON.stringify(ess[1] || [])} }, { key: 'c', name: '병', essences: ${JSON.stringify(ess[2] || [])} }],
        enemies: ${JSON.stringify((enemies || ['cursedXbow', 'cursedXbow']).map(k => ({ key: k, hp: 500 })))}, deck: [] });
      var A = st.allies[0], B = st.allies[1], C = st.allies[2], E = st.enemies; st.ap = 100;
      function give(id, owner) { var c = { uid: 'c' + Math.random(), id: id, owner: owner.uid }; st.hand.push(c); return c; }
      function play(id, owner, picks) { return Combat.play(st, give(id, owner).uid, picks ? picks.map(function (u) { return u.uid; }) : undefined); }
      function lost(u, fn) { var h = u.hp; fn(); return h - u.hp; }`);
  return ev;
}

test('3막 엘리트·보스 정수: 카드가 모두 있고 강화할 수 없다. 이긴 엘리트·보스의 정수가 첫 후보', () => {
  const ev = load();
  ok(ev('ESSENCE_GROUPS.act3Elite.concat(ESSENCE_GROUPS.act3Boss).every(function (k) { return GAME_ENEMIES[k] && GAME_ESSENCES[k].cards.every(function (c) { return !!GAME_CARDS[c.id]; }) && !EssUp.can(k); })'));
  eq(ev('ESSENCE_GROUPS.act3Elite.concat(ESSENCE_GROUPS.act3Boss).map(function (k) { return GAME_ESSENCES[k].grade; }).join()'), 'epic,epic,epic,legend,epic,legend');
  ev('Run.create(3)');
  eq(ev('Run.rewardChoices({ enemies: [{ key: "blizzardHunter" }] }, "elite", 3)[0]'), 'blizzardHunter');
  const b = ev('Run.rewardChoices({ enemies: [{ key: "mirrorLady" }] }, "boss", 3)');
  eq(b[0], 'mirrorLady'); ok(ev(`ESSENCE_GROUPS.act3Elite.indexOf('${b[1]}') >= 0`));
});

test('근위: 적 턴에 맞고도 체력을 안 잃으면 다음 턴 첫 공격 카드 +60%. 체력을 잃거나 맞지 않으면 없다', () => {
  const ev = setup([['frozenCaptain']]);
  const turn = (sh, n) => ev(`st.phase = "enemy"; A.shield = ${sh}; A.hp = 100; if (${n}) Combat.damage(st, E[0], A, ${n}, "phys"); Trait.turnEnd(st); Trait3.turnStart(st); st.phase = "player"; st.ap = 100; A.intact`);
  eq(turn(20, 10), true);
  eq(ev('[1, 2].map(function () { return lost(E[1], function () { play("fcSpear", A, [E[1]]); }); })'), [38, 24]);
  eq([turn(5, 10), turn(20, 0)], [false, false]);
});

test('눈보라: 이번 턴 누구든 쓴 공격 카드마다 +10% (최대 40%), 지금 카드는 안 센다. 흰 발자국은 다음 공격 카드만 -10', () => {
  const ev = setup([['blizzardHunter']]);
  eq(ev('[A, B, A].map(function (u) { return lost(E[1], function () { play("bhArrow", u, [E[1]]); }); })'), [10, 10, 12]);
  ev('A.flurryN = 9'); eq(ev('Trait3.dmgPct(A, E[1])'), 40);
  ev('play("bhTrack", A); var s = give("bhTrack", A), a = give("fcSpear", B)');
  eq(ev('[Combat.cost(st, s), Combat.cost(st, a)]'), [10, 10]);
  ev('Combat.play(st, a.uid, [E[1].uid])');
  eq(ev('Combat.cost(st, give("fcSpear", B))'), 20);
  ev('Trait.turnEnd(st)'); eq(ev('A.flurryN'), 0);
});

test('산파: 다른 아군이 40% 아래로 떨어지면 껍질 2·재생 1 (대원마다 1번, 자신은 아니다). 탯줄 끊기는 30%만큼 약한 아군 회복', () => {
  const ev = setup([['frostMidwife']]);
  ev('B.hp = 45; Combat.damage(st, E[0], B, 10, "phys"); A.hp = 45; Combat.damage(st, E[0], A, 10, "phys")');
  eq(ev('[B.status.iceShell, B.status.regen, A.status.iceShell || 0]'), [2, 1, 0]);
  ev('B.status = {}; B.hp = 45; Combat.damage(st, E[0], B, 10, "phys")');
  eq(ev('B.status.iceShell || 0'), 0);
  ev('A.hp = 90; B.hp = 50; play("fmCut", A, [E[1]])');
  eq(ev('B.hp'), 56);
});

test('거신: 공격 카드에 최대 체력 5% (대상마다 1번, 연타는 첫 타격만). 내려찍기는 방어막과 껍질을 먼저 깬다', () => {
  const ev = setup([['frozenColossus']]);
  eq(ev('[lost(E[1], function () { play("shBite", A, [E[1]]); }), lost(E[1], function () { play("shBite", B, [E[1]]); })]'), [19, 14]);
  ev('E[1].shield = 50; E[1].status.iceShell = 3');
  eq(ev('lost(E[1], function () { play("coSlam", A, [E[1]]); })'), 67);
  ev('A.shield = 0; B.shield = 0; st.ap = 100; play("coHold", A, [A])');
  eq(ev('[A.shield, B.shield]'), [12, 20]);
});

test('거울: 이 턴의 세 번째 카드가 이 대원 것이면 절반의 힘으로 한 번 더 (상태는 한 번만). 미리보기도 같다', () => {
  const ev = setup([['mirrorLady']]);
  eq(ev('[1, 2, 3, 4].map(function () { return lost(E[1], function () { play("mlHand", A, [E[1]]); }); })'), [18, 18, 27, 18]);
  ev('E[1].status = {}; st.turnPlays = 2; var c = give("mlHand", A), pv = Combat.preview(st, c.uid, [E[1].uid])');
  eq(ev('pv[E[1].uid].hp'), 27);
  eq(ev('Trait3.echoes(st, c, A, 3)'), true);
  ev('Combat.play(st, c.uid, [E[1].uid])'); eq(ev('E[1].status.freeze'), 1);
  ev('st.turnPlays = 5; st.ap = 100; B.shield = 0; play("mlDeep", A); play("mlShield", A, [B])');
  eq(ev('[B.shield, A.echoNext]'), [45, false], '깊은 비침 뒤의 카드');
  ev('st.turnPlays = 2; st.ap = 100; B.shield = 0; play("mlShield", C, [B])'); eq(ev('B.shield'), 30, '다른 대원의 카드는 비치지 않는다');
});

test('계약: 2턴 뒤에 대가를 치르고, 치를 때마다 피해 +10%. 체력 대가는 1을 남긴다. 이름 지우기는 고른 대가를 치른 것으로 센다', () => {
  const ev = setup([['frostBroker']]);
  ev('st.ap = 40; play("brFire", A); play("brBlade", A, [E[1]]); play("brHand", A)');
  eq(ev('st.debts.map(function (d) { return [d.kind, d.n, d.left].join(); })'), ['ap,20,2', 'hp,8,2', 'frost,1,2']);
  ev('st.pactAp = 0; A.hp = 5; Trait3.turnStart(st)'); eq(ev('[st.debts[0].left, A.hp]'), [1, 5]);
  ev('Trait3.turnStart(st)');
  eq(ev('[st.debts.length, st.pactAp, A.hp, A.status.frost, A.paidN, Trait3.dmgPct(A, E[1])]'), [0, -20, 1, 1, 3, 30]);
  ev('st.ap = 100; play("brFire", A); play("brBlade", A, [E[1]]); play("brErase", A, [E[1]])');
  eq(ev('st.pending.kind'), 'debt');
  ev('Piles.choose(st, [st.pending.options[1]])');
  eq(ev('[st.debts.map(function (d) { return d.kind; }).join(), A.paidN, E[1].status.brand, st.phase]'), ['ap', 4, 2, 'player']);
});

test('계약: 턴이 시작될 때 받는 행동력에서 빚을 뺀다', () => {
  const ev = setup([['frostBroker']]);
  ev('st.ap = 0; st.debts = [{ id: "x", kind: "ap", n: 20, left: 1, owner: A.uid }]; Combat.startTurn(st)');
  eq(ev('st.ap'), 20);
});
