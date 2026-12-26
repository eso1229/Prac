// 2막 몬스터 정수 8 (구현 54번, content/essences-list-5.md): 특성 8개와 카드 24장
'use strict';
const { load, test, eq, ok } = require('../lib');

// a(앞)·b·c 대원, 적은 시험용 대상(공격하지 않는 뼈 무더기 대신 성물함처럼 체력 많은 적)
function setup(ess, enemies) {
  const ev = load();
  ev(`var st = Combat.begin({ seed: 3, allies: [{ key: 'a', name: '갑', essences: ${JSON.stringify(ess[0] || [])} }, { key: 'b', name: '을', essences: ${JSON.stringify(ess[1] || [])} }, { key: 'c', name: '병', essences: ${JSON.stringify(ess[2] || [])} }],
        enemies: ${JSON.stringify((enemies || ['cryptKnight', 'choirWraith']).map(k => ({ key: k, hp: 500 })))}, deck: [] });
      var A = st.allies[0], B = st.allies[1], C = st.allies[2], E = st.enemies; st.ap = 100;
      function play(id, owner, picks) { var c = { uid: 'c' + Math.random(), id: id, owner: owner.uid }; st.hand.push(c); Combat.play(st, c.uid, picks ? picks.map(function (u) { return u.uid; }) : undefined); }
      function act(u, id, target) { u.intent = { act: id, target: target ? target.uid : null }; Combat.enemyAct(st, u); }`);
  return ev;
}

test('2막 몬스터 정수 8종: 카드가 모두 있고 몬스터 정수라 강화할 수 없다. 2막 적 정수가 보상 후보에 나온다', () => {
  const ev = load();
  eq(ev('ESSENCE_GROUPS.act2.length'), 8);
  ok(ev('ESSENCE_GROUPS.act2.every(function (k) { return GAME_ENEMIES[k] && GAME_ESSENCES[k].cards.every(function (c) { return !!GAME_CARDS[c.id]; }) && !EssUp.can(k); })'));
  eq(ev('ESSENCE_GROUPS.act2.map(function (k) { return GAME_ESSENCES[k].grade; }).join()'), 'rare,common,common,rare,rare,common,rare,rare');
  ev('Run.create(3); run.wins = 0');
  eq(ev('Run.rewardChoices({ enemies: [{ key: "skelSpear" }] }, "battle", 2)[0]'), 'skelSpear', '첫 전투는 그 몬스터 정수');
});

test('호위 기사: 바로 뒤 칸 대원이 받는 단일 대상 피해의 45%를 대신 받는다. 성벽 세우기는 뒤 칸에도 방어막', () => {
  const ev = setup([['cryptKnight']]);
  ev('act(E[0], "cleave", B)');
  eq(ev('[100 - B.hp, 100 - A.hp]'), [14 - 6, 6]);
  ev('play("kgRampart", A, [A])');
  eq(ev('[A.shield, B.shield, C.shield]'), [19, 15, 0]);
});

test('뼈 무더기: 한 번에 잃는 체력 최대 15%, 다시 쌓기 뒤에는 10%. 상태 이상 피해는 제한 없음', () => {
  const ev = setup([['bonePile']]);
  ev('E[0].atk = 100; act(E[0], "cleave", A)');
  eq(ev('100 - A.hp'), 15);
  ev('play("bpRestack", A); A.hp = 100; act(E[0], "cleave", A)');
  eq(ev('100 - A.hp'), 10);
  ev('A.hp = 100; Combat.damage(st, null, A, 40, "poison", true)');
  eq(ev('A.hp'), 60);
});

test('창병: 단일 대상 공격이 바로 뒤 칸 적에게도 50%. 석궁: 방어막이 없는 적에게 +35%, 철갑 볼트는 방어막 파괴', () => {
  const ev = setup([['skelSpear'], ['cursedXbow']]);
  ev('play("spThrust", A, [E[0]])');
  eq(ev('[500 - E[0].hp, 500 - E[1].hp]'), [14, 7], '뒤 칸 50%');
  ev('E[0].hp = 500; play("xbBolt", B, [E[0]])');
  eq(ev('500 - E[0].hp'), 18);
  ev('E[0].hp = 500; E[0].shield = 30; play("xbApBolt", B, [E[0]])');
  eq(ev('[E[0].shield, 500 - E[0].hp]'), [0, 20]);
});

test('광신: 희생하면 격앙 2턴, 채찍 광란은 타격마다 무작위 적, 순교의 일격은 잃은 체력만큼 세진다', () => {
  const ev = setup([['bloodZealot']]);
  ev('play("zlLash", A)');
  eq(ev('[A.hp, A.status.rage]'), [92, 2]);
  ev('A.status = {}; play("zlFrenzy", A)');
  eq(ev('1000 - E[0].hp - E[1].hp'), 33);
  eq(ev('Fx.calc(A, null, GAME_CARDS.zlMartyr.fx[0])'), 31);
  ev('A.hp = 40');
  eq(ev('Fx.calc(A, null, GAME_CARDS.zlMartyr.fx[0])'), 42, '잃은 체력 60% → +ATK×1.1(최대)');
});

test('진혼곡: 적 전원 카드를 쓰면 뽑기 (턴당 2번)', () => {
  const ev = setup([[], [], ['choirWraith']]);
  ev('st.deck = [1, 2, 3, 4, 5].map(function (i) { return { uid: "d" + i, id: "basicAttack", owner: A.uid }; }); st.hand = []');
  ev('play("rqRequiem", C); play("rqLyric", C); play("rqRequiem", C)');
  eq(ev('st.hand.length'), 2);
});

test('방부: 아군 디버프를 해제하면 수호 3턴, 수의 감기는 디버프가 있으면 방어막 +DEF×1.5', () => {
  const ev = setup([['embalmer']]);
  ev('Status.apply(st, B, "weak", 2); Status.apply(st, B, "burn", 3); play("emShroud", A, [B])');
  eq(ev('B.shield'), 22 + 15);
  ev('play("emEmbalm", A, [B])');
  eq(ev('[Status.has(B, "burn"), Status.has(B, "weak"), B.status.ward]'), [false, true, 3]);
  ev('play("emShroud", A, [C])');
  eq(ev('C.shield'), 22);
});

test('심문: 버프를 가진 적을 공격하면 버프 1종을 빼앗는다 (턴당 2번). 화형대는 디버프 1종당 더 세다', () => {
  const ev = setup([['inquisitor']]);
  ev('Status.apply(st, E[1], "anoint", 2); Status.apply(st, E[1], "rage", 3); play("iqAccuse", A, [E[1]])');
  eq(ev('[A.status.rage, Status.has(E[1], "rage"), Status.has(E[1], "anoint")]'), [3, false, true]);
  ev('play("iqAccuse", A, [E[1]]); Status.apply(st, E[1], "regen", 2); play("iqAccuse", A, [E[1]])');
  eq(ev('[A.status.anoint, Status.has(E[1], "regen")]'), [2, true], '턴당 2번');
  eq(ev('Fx.calc(A, E[0], Fx.adjust(st, GAME_CARDS.iqStake.fx[0], E[0])) - Fx.calc(A, E[0], GAME_CARDS.iqStake.fx[0])'), 0);
  ev('Status.apply(st, E[0], "weak", 1); Status.apply(st, E[0], "burn", 1)');
  ok(ev('Fx.calc(A, E[0], Fx.adjust(st, GAME_CARDS.iqStake.fx[0], E[0])) > Fx.calc(A, E[0], GAME_CARDS.iqStake.fx[0])'));
});
