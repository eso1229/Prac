// 3막 정수 (3막 구현 4번, content/essences-list-9.md): 일반 몬스터 8종
'use strict';
const { load, test, eq, ok } = require('../lib');

function setup(ess, enemies) {
  const ev = load();
  ev(`var st = Combat.begin({ seed: 3, allies: [{ key: 'a', name: '갑', essences: ${JSON.stringify(ess[0] || [])} }, { key: 'b', name: '을', essences: ${JSON.stringify(ess[1] || [])} }, { key: 'c', name: '병', essences: ${JSON.stringify(ess[2] || [])} }],
        enemies: ${JSON.stringify((enemies || ['cryptKnight', 'choirWraith']).map(k => ({ key: k, hp: 500 })))}, deck: [] });
      var A = st.allies[0], B = st.allies[1], C = st.allies[2], E = st.enemies; st.ap = 100;
      function give(id, owner) { var c = { uid: 'c' + Math.random(), id: id, owner: owner.uid }; st.hand.push(c); return c; }
      function play(id, owner, picks) { return Combat.play(st, give(id, owner).uid, picks ? picks.map(function (u) { return u.uid; }) : undefined); }
      function hit(src, t, n) { var h = t.hp; Combat.damage(st, src, t, n, 'phys'); return h - t.hp; }`);
  return ev;
}

test('3막 몬스터 정수 8종: 카드가 모두 있고 강화할 수 없다. 3막 적 정수가 보상 후보에 나온다', () => {
  const ev = load();
  eq(ev('ESSENCE_GROUPS.act3.length'), 8);
  ok(ev('ESSENCE_GROUPS.act3.every(function (k) { return GAME_ENEMIES[k] && GAME_ESSENCES[k].cards.every(function (c) { return !!GAME_CARDS[c.id]; }) && !EssUp.can(k); })'));
  eq(ev('ESSENCE_GROUPS.act3.map(function (k) { return GAME_ESSENCES[k].grade; }).join()'), 'rare,common,common,rare,rare,rare,epic,rare');
  ev('Run.create(3); run.wins = 0');
  eq(ev('Run.rewardChoices({ enemies: [{ key: "snowHound" }] }, "battle", 3)[0]'), 'snowHound');
});

test('서리 껍질: 껍질 2겹으로 시작(최대 3겹), 받는 피해 -30%, 깨질 때마다 때린 적에게 빙결', () => {
  const ev = setup([['frostWarden']]);
  eq(ev('A.status.iceShell'), 2);
  eq(ev('[hit(E[0], A, 20), A.status.iceShell, E[0].status.freeze]'), [14, 1, 1]);
  ev('play("fwWrap", A, [A]); play("fwWrap", A, [A])');
  eq(ev('A.status.iceShell'), 3);
});

test('한기 가죽: 적 전원의 빙결마다 -3% (최대 30%). 들이마시기는 빙결을 없애고 스택마다 회복', () => {
  const ev = setup([['iceGorger']]);
  ev('E[0].status.freeze = 4; E[1].status.freeze = 1');
  eq(ev('hit(E[0], A, 100)'), 85);
  ev('E[0].status.freeze = 4; E[1].status.freeze = 4; A.hp = 10; play("igInhale", A)');
  eq(ev('[A.hp, E[0].status.freeze || 0, E[1].status.freeze || 0]'), [10 + 26, 0, 0], '8 + 6스택 × 3');
});

test('언 냄새: 빙결에 걸린 적이 있으면 이 대원의 공격 카드 비용 -5 (최소 5), 다른 대원은 그대로', () => {
  const ev = setup([['snowHound']]);
  ev('var a = give("shBite", A), p = give("shPounce", A), b = give("shBite", B), h = give("shHowl", A)');
  eq(ev('[a, p, b, h].map(function (c) { return Combat.cost(st, c); })'), [10, 20, 10, 10]);
  ev('E[1].status.freeze = 1');
  eq(ev('[a, p, b, h].map(function (c) { return Combat.cost(st, c); })'), [5, 15, 10, 10]);
});

test('결대로 쪼개기: 적의 빙결이 5스택이 될 때마다 공격력 ×2 (턴당 2번). 산산조각은 스택마다 더 아프고 빙결을 지운다', () => {
  const ev = setup([['glacierButcher']], ['cursedXbow', 'cursedXbow']);
  const full = ev('E[0].status.freeze = 4; var h = E[0].hp; Status.apply(st, E[0], "freeze", 1, B); h - E[0].hp');
  eq(full, 25 + 20, '최대 체력 5% + 공격력 ×2');
  eq(ev('[1, 2].map(function () { E[1].status = { freeze: 4, stunGuard: 3 }; var h = E[1].hp; Status.apply(st, E[1], "freeze", 1, B); return h - E[1].hp; })'), [45, 25], '기절 내성이어도, 세 번째는 없다');
  ev('E[0].status = { freeze: 3 }; h = E[0].hp; play("gbShatter", A, [E[0]])');
  eq(ev('[h - E[0].hp, E[0].status.freeze || 0]'), [51, 0]);
});

test('높은 곳: 3·4열 적에게 +30%. 얇은 숨: 빙결에 걸린 적이 주는 피해 -12%. 한파는 이미 걸린 적에게 2', () => {
  const ev = setup([['icicleThrower'], ['frostBreath']], ['cursedXbow', 'cursedXbow', 'cursedXbow']);
  eq(ev('[E[1], E[2]].map(function (t) { return Trait.dmgPct(A, t, {}); })'), [0, 30]);
  ev('E[0].status.freeze = 1; Trait.aura(st, E[0]); Trait.aura(st, E[1])');
  eq(ev('[E[0].aura, E[1].aura]'), [-12, 0]);
  ev('play("fbSnap", B)');
  eq(ev('E.map(function (u) { return u.status.freeze; })'), [3, 1, 1]);
});

test('덧입히기: 아군 턴 시작에 껍질 없는 가장 위험한 아군에게 1겹. 날 벼리기는 이번 턴만, 카드 한 장에 대상마다 1번', () => {
  const ev = setup([['iceCarver']]);
  ev('st.allies.forEach(function (u) { u.status = {}; }); B.hp = 50; C.hp = 20; C.status.iceShell = 1; Trait3.allyTurnStart(st)');
  eq(ev('[A, B, C].map(function (u) { return u.status.iceShell || 0; })'), [0, 1, 1]);
  ev('E[0].status = {}; play("icHone", A); play("shBite", B, [E[0]])');
  eq(ev('E[0].status.freeze'), 1);
  ev('Trait.turnEnd(st)');
  eq(ev('B.status.honed || 0'), 0);
});

test('온기 도둑: 누구든 언 카드를 쓰면 1장 뽑는다 (턴당 2번). 입김 뺏기는 서리가 걸려 있으면 못 쓴다. 숨 막기는 언 카드를 쓴 턴에 +', () => {
  const ev = setup([['breathThief']]);
  ev('st.deck = [1, 2, 3, 4].map(function (i) { return { uid: "d" + i, id: "basicAttack", owner: B.uid }; }); st.hand = []; function iced() { var c = give("basicAttack", B); c.ice = st.turn; Combat.play(st, c.uid, [E[0].uid]); return st.hand.length; }');
  eq(ev('[iced(), iced(), iced()]'), [1, 2, 2]);
  eq(ev('Fx.calc(A, null, Fx.adjust(st, GAME_CARDS.btChoke.fx[0], E[0]))'), 17);
  ev('st.ap = 0; var r1 = play("btSteal", A), ap = st.ap, r2 = play("btSteal", A)');
  eq(ev('[r1, ap, r2, A.status.frost]'), [true, 15, false, 2]);
});
