// 2막 엘리트 정수 3 (구현 56번, content/essences-list-6.md): 결속·질풍·성물함
'use strict';
const { load, test, eq, ok } = require('../lib');

function setup(ess, enemies) {
  const ev = load();
  ev(`var st = Combat.begin({ seed: 3, allies: [{ key: 'a', name: '갑', essences: ${JSON.stringify(ess[0] || [])} }, { key: 'b', name: '을', essences: ${JSON.stringify(ess[1] || [])} }, { key: 'c', name: '병', essences: ${JSON.stringify(ess[2] || [])} }],
        enemies: ${JSON.stringify((enemies || ['cryptKnight', 'choirWraith', 'embalmer']).map(k => ({ key: k, hp: 500 })))}, deck: [] });
      var A = st.allies[0], B = st.allies[1], C = st.allies[2], E = st.enemies; st.ap = 100;
      function play(id, owner, picks) { var c = { uid: 'c' + Math.random(), id: id, owner: owner.uid }; st.hand.push(c); Combat.play(st, c.uid, picks ? picks.map(function (u) { return u.uid; }) : undefined); return c; }
      function act(u, id, target) { u.intent = { act: id, target: target ? target.uid : null }; Combat.enemyAct(st, u); }`);
  return ev;
}

test('2막 엘리트 정수 3종: 카드가 모두 있고 강화할 수 없다 (결속 에픽·질풍 희귀·성물함 에픽)', () => {
  const ev = load();
  ok(ev('ESSENCE_GROUPS.act2Elite.every(function (k) { return GAME_ESSENCES[k].cards.every(function (c) { return !!GAME_CARDS[c.id]; }) && !EssUp.can(k); })'));
  eq(ev('ESSENCE_GROUPS.act2Elite.map(function (k) { return GAME_ESSENCES[k].grade; }).join()'), 'epic,rare,epic');
});

test('결속: 다른 아군 1명당 받는 피해 -10%. 지휘 검은 다른 아군 1명당 +ATK×0.3. 기사단 돌격은 1열 적만 밀기', () => {
  const ev = setup([['deathCommander']]);
  eq(ev('[A.allyN, Trait.dmgPct(E[0], A, {})]'), [2, -20]);
  ev('Combat.damage(st, null, B, 999, "phys", true); Mon.refresh(st)');
  eq(ev('Trait.dmgPct(E[0], A, {})'), -10);
  ev('var h = E[0].hp; play("cmSword", A, [E[0]])');
  eq(ev('h - E[0].hp'), 28 + 3, '다른 아군 1명');
  ev('var k1 = E[1].key; play("cmCharge", A)');
  eq(ev('[E[0].pos, E[1].pos, E[1].key === k1]'), [2, 1, true]);
});

test('질풍: 적 턴마다 처음 받는 단일 공격은 -70%. 창 돌격은 이번 턴 자리를 옮겼으면 +ATK×0.9. 선회는 맨 뒤로 (맨 뒤면 맨 앞)', () => {
  const ev = setup([['wraithRider']]);
  ev('Mon.enemyTurnStart(st); act(E[0], "cleave", A); var l1 = 100 - A.hp; act(E[0], "cleave", A); var l2 = 100 - A.hp - l1');
  eq(ev('[l1, l2]'), [Math.floor(14 * 0.3), 14]);
  ev('Mon.allyTurnStart(st); var h = E[0].hp; play("rdLance", A, [E[0]])');
  eq(ev('h - E[0].hp'), 21);
  ev('play("rdWheel", A)');
  eq(ev('[A.pos, Status.has(A, "rage"), Combat.cannotPlay(st, { id: "cmOath", owner: A.uid }) ? 1 : 0]'), [3, true, 1]);
  ev('h = E[0].hp; play("rdLance", A, [E[0]])');
  eq(ev('h - E[0].hp'), Math.floor(30 * 1.25), '자리를 옮긴 뒤 +9, 격앙 +25%');
  ev('play("rdWheel", A)');
  eq(ev('A.pos'), 1);
});

test('성물함 세우기: 이번 전투 쓰러질 피해를 받으면 체력 1 (1번). 봉인된 이름: 일회용 카드가 제외될 때 뽑기 1 + 행동력 +5 + 방어막', () => {
  const ev = setup([['archbishop']]);
  ev('st.deck = [{ uid: "d1", id: "basicAttack", owner: B.uid }, { uid: "d2", id: "basicAttack", owner: B.uid }, { uid: "d3", id: "basicAttack", owner: B.uid }]; st.ap = 50; play("abRelic", A)');
  eq(ev('[st.ap, st.hand.length, A.shield, st.exile.length]'), [50 - 20 + 5, 1, 8, 1]);
  ev('Combat.damage(st, null, A, 999, "phys", true)');
  eq(ev('A.hp'), 1);
  ev('Combat.damage(st, null, A, 999, "phys", true)');
  eq(ev('A.hp'), 0);
  ev('play("abRelics", B)');
  eq(ev('st.hand.length'), 1 + 2, '봉인된 대원이 쓰러지면 더는 뽑지 않는다');
});

// ---- 2막 보스 정수 3 (일월·판결·지휘) ----
test('2막 보스 정수 3종: 카드가 모두 있고 강화할 수 없다 (일월 에픽·판결 레전더리·지휘 에픽). 보스를 이기면 1번 자리', () => {
  const ev = load();
  ok(ev('ESSENCE_GROUPS.act2Boss.every(function (k) { return GAME_ESSENCES[k].cards.every(function (c) { return !!GAME_CARDS[c.id]; }) && !EssUp.can(k); })'));
  eq(ev('ESSENCE_GROUPS.act2Boss.map(function (k) { return GAME_ESSENCES[k].grade; }).join()'), 'epic,legend,epic');
  ok(ev('Object.keys(GAME_ESSENCES).every(function (k) { return !!TEXT.grade[GAME_ESSENCES[k].grade]; })'), '모든 정수 등급에 이름이 있다');
  ev('Run.create(3)');
  const r = ev('Run.rewardChoices({ enemies: [{ key: "sunStatue" }, { key: "moonStatue" }] }, "boss", 2)');
  eq(r[0], 'sunStatue');
  ok(ev('ESSENCE_GROUPS.act2Elite').indexOf(r[1]) >= 0, '2번은 2막 엘리트 정수');
});

test('균형(일월): 카드 한 장이 적 2명 이상에게 피해를 주면 +25%. 1명이면 그대로', () => {
  const ev = setup([['sunStatue']], ['choirWraith', 'embalmer', 'cursedXbow']);
  ev('var h0 = E[0].hp, h1 = E[1].hp; play("smSunMoon", A, [E[0], E[1]])');
  eq(ev('[h0 - E[0].hp, h1 - E[1].hp]'), [Math.floor(19 * 1.25), Math.floor(19 * 1.25)]);
  ev('E[1].hp = 0; E[2].hp = 0; Combat.damage(st, null, E[1], 1, "phys", true); Combat.damage(st, null, E[2], 1, "phys", true); h0 = E[0].hp; play("smNoon", A)');
  eq(ev('h0 - E[0].hp'), 20, '남은 적 1명');
  ev('play("smShield", A, [B, C])');
  eq(ev('[B.shield, C.shield]'), [18, 18]);
});

test('판결(판결의 정수): 아군 카드가 제외될 때마다 판결 +1 (최대 5), 1당 피해 +10%. 죄목 기록은 골라 제외하고 2장 뽑기', () => {
  const ev = setup([['heresyJudge']]);
  ev('st.deck = [1, 2, 3, 4].map(function (i) { return { uid: "d" + i, id: "basicAttack", owner: B.uid }; }); st.hand = [{ uid: "h1", id: "basicAttack", owner: B.uid }]; play("jdRecord", A)');
  eq(ev('st.phase'), 'choose');
  ev('Piles.choose(st, ["h1"])');
  eq(ev('[A.verdictN, st.hand.length, st.exile.length]'), [1, 2, 1]);
  eq(ev('Trait.dmgPct(A, E[0], {}, null)'), 10);
  ev('var h = E[0].hp; play("jdInterrogate", A, [E[0]])');
  eq(ev('h - E[0].hp'), Math.floor((21 + 2) * 1.1));
  ev('for (var i = 0; i < 6; i++) Piles.exileCard(st, st.hand[0] || (st.hand.push({ uid: "x" + i, id: "basicAttack", owner: B.uid }), st.hand[0]))');
  eq(ev('A.verdictN'), 5);
});

test('판결: 아군 턴을 끝낼 때 손패 1장을 골라 제외할 수 있다 (안 골라도 된다, 전투당 3번). 장부 덮기는 제외 더미에서 1장을 비용 0으로', () => {
  const ev = setup([['heresyJudge']]);
  ev('st.hand = [{ uid: "h1", id: "basicAttack", owner: B.uid }, { uid: "h2", id: "basicAttack", owner: B.uid }]; E.forEach(function (u) { u.intent = null; }); Combat.endTurn(st)');
  eq(ev('[st.phase, st.pending.kind]'), ['choose', 'vexile']);
  ev('Piles.choose(st, ["h1"])');
  eq(ev('[st.verdictCut, A.verdictN, st.exile.map(function (c) { return c.uid; })]'), [1, 1, ['h1']]);
  ok(ev('st.phase === "player" && st.turn === 2'), '턴이 마저 끝났다');
  ev('st.ap = 100; st.hand = []; play("jdClose", A)');
  ev('Piles.choose(st, ["h1"])');
  eq(ev('[st.hand.map(function (c) { return c.uid; }).join(), Combat.cost(st, st.hand[0]), A.verdictN]'), ['h1', 0, 2]);
});

test('지휘대: 1열 공격 +25% / 2열 다른 아군 방어막 +25% / 3·4열 매 턴 첫 스킬 -15. 지휘봉은 칸마다 다른 효과', () => {
  const ev = setup([[], [], ['choirMaster']]);
  ev('var D = C; var h = E.map(function (u) { return u.hp; }); play("cdBaton", D, [E[2]])');
  eq(ev('E.map(function (u, i) { return h[i] - u.hp; })'), [0, 0, 19]);
  eq(ev('Combat.cost(st, { id: "cdChorus", owner: D.uid })'), 15);
  ev('play("cdTempo", D, [D, B])');
  eq(ev('[D.pos, Combat.cost(st, { id: "cdChorus", owner: D.uid })]'), [2, 30]);
  ev('play("cdChorus", D)');
  eq(ev('[A.shield, D.shield]'), [Math.floor(7 * 1.25), 7]);
  ev('h = E.map(function (u) { return u.hp; }); play("cdBaton", D)');
  eq(ev('E.map(function (u, i) { return h[i] - u.hp; })'), [16, 16, 16].map(n => Math.floor(13 * 1.25)));
});

test('마지막 악장: 이번 턴 다음 지휘봉이 세 칸의 효과를 모두 낸다 (일회용)', () => {
  const ev = setup([[], [], ['choirMaster']]);
  ev('st.deck = [{ uid: "d1", id: "basicAttack", owner: A.uid }]; play("cdFinale", C); var h = E.map(function (u) { return u.hp; }); play("cdBaton", C, [E[2]])');
  eq(ev('E.map(function (u, i) { return h[i] - u.hp; })'), [32 + 13, 32 + 13, 13 + 19]);
  eq(ev('[C.finale, st.hand.length]'), [false, 1]);
});
