// 2막 보스 1 (구현 55번, content/bosses-act2.md): 해와 달의 성상(균형·홀로 남음·월식), 이단 재판장(죄목 카드·판결·화형)
'use strict';
const { load, test, eq, ok } = require('../lib');

function setup(enemies, deck) {
  const ev = load();
  ev(`var B0 = { sunStatue: { hp: 165, atk: 20 }, moonStatue: { hp: 165, mag: 20 }, heresyJudge: { hp: 265, mag: 25 }, choirMaster: { hp: 300, mag: 26 } }; Object.keys(B0).forEach(function (k) { Object.assign(GAME_ENEMIES[k], B0[k]); })`); // 규칙만 본다: 밸런스 수치가 바뀌어도 깨지지 않게 고정
  ev(`var st = Combat.begin({ seed: 2, allies: [{ key: 'a', name: '갑' }, { key: 'b', name: '을' }, { key: 'c', name: '병' }], enemies: ${JSON.stringify(enemies.map(k => ({ key: k })))}, deck: ${deck ? 'undefined' : '[]'} });
      var A = st.allies[0], B = st.allies[1], C = st.allies[2], E = st.enemies;
      function act(u, id, target) { u.intent = { act: id, target: target ? target.uid : null }; Combat.enemyAct(st, u); }
      function hit(t, n) { Combat.damage(st, A, t, n, 'phys'); }`);
  return ev;
}

test('2막 보스 후보: 해와 달의 성상·이단 재판장·성가대장. 성상은 둘이 한 보스 (이름 "해와 달의 성상", 시작 배치 해·달)', () => {
  const ev = load();
  eq(ev('BOSS_POOL[2]'), ['sunStatue', 'heresyJudge', 'choirMaster']);
  ev('Run.create(3); run.bosses = ["funeralBell", "sunStatue"]');
  eq(ev('[Run.bossName(2), Run.bossLineup(2)]'), ['해와 달의 성상', ['sunStatue', 'moonStatue']]);
  eq(ev('Run.bossLineup(2) && (run.bosses[1] = "heresyJudge", Run.bossLineup(2))'), ['cryptKnight', 'heresyJudge', 'inquisitor']);
});

test('균형: 아군 턴 끝에 체력 비율 차이가 20%p를 넘으면 낮은 쪽이 회복해 20%p로 (높은 쪽은 그대로)', () => {
  const ev = setup(['sunStatue', 'moonStatue']);
  ev('E[0].hp = 132; E[1].hp = 66; Boss.allyTurnEnd(st)');
  eq(ev('[E[0].hp, E[1].hp]'), [132, 100], '해 80%, 달 40% → 달 60%');
  ev('E[1].hp = 100; Boss.allyTurnEnd(st)');
  eq(ev('E[1].hp'), 100, '차이 20%p 이하면 그대로');
});

test('홀로 남음: 한쪽이 쓰러지면 남은 성상은 격앙 2턴 + 한 턴에 행동 2개, 균형은 끝난다. 둘 다 쓰러져야 승리', () => {
  const ev = setup(['sunStatue', 'moonStatue']);
  ev('hit(E[1], 999)');
  eq(ev('[Combat.result(st), Status.has(E[0], "rage"), Boss.actionCount(E[0])]'), [null, true, 2]);
  ev('E[0].hp = 10; Boss.allyTurnEnd(st)');
  eq(ev('E[0].hp'), 10);
  ev('Combat.chooseIntents(st)');
  ok(ev('!!E[0].intent2'), '행동 2개');
  ev('hit(E[0], 999)');
  eq(ev('Combat.result(st)'), 'win');
});

test('월식: 파티에 망각 1 + 해의 성상에게 방어막 (홀로 남으면 자신). 성상마다 체력 50%에서 2페이즈', () => {
  const ev = setup(['sunStatue', 'moonStatue']);
  ev('act(E[1], "eclipse")');
  eq(ev('[A.status.oblivion, E[0].shield, E[1].shield]'), [1, 16, 0]);
  ev('hit(E[1], 90)');
  eq(ev('[E[0].phase || 0, E[1].phase]'), [0, 1]);
  ev('hit(E[0], 999); E[1].shield = 0; act(E[1], "eclipse2")');
  eq(ev('E[1].shield'), 16);
});

test('죄목: 고발장은 덱 맨 위에 2장, 심문은 손패에 1장. 손패에 남은 채 턴이 끝나면 지목된 대원이 방어막 무시 피해, 판결 +1', () => {
  const ev = setup(['cryptKnight', 'heresyJudge', 'inquisitor']);
  ev('var J = E[1]; act(J, "indict")');
  eq(ev('st.deck.slice(0, 2).map(function (c) { return c.id; })'), ['sinCharge', 'sinCharge']);
  ev('st.hand = []; act(J, "interrogate", A)');
  eq(ev('[st.hand.length, st.hand[0].id, 100 - A.hp]'), [1, 'sinCharge', 25]);
  ev('var who = BattleState.unitById(st, st.hand[0].owner); who.shield = 50; var hp0 = who.hp; [E[0], E[2]].forEach(function (u) { u.intent = null; }); J.intent = null; Combat.endTurn(st)');
  eq(ev('[hp0 - who.hp, Boss.get(J, "verdict")]'), [15, 1]);
  ok(ev('st.discard.concat(st.deck, st.hand).some(function (c) { return c.id === "sinCharge"; })'), '버린 더미로 가서 다시 나온다');
});

test('죄목을 쓰면 제외된다 (속죄). 판결은 스택마다 재판장 피해 +10% (최대 5). 화형은 판결 × 2를 더한다', () => {
  const ev = setup(['cryptKnight', 'heresyJudge', 'inquisitor']);
  ev('var J = E[1]; st.hand = []; st.ap = 100; act(J, "interrogate", A); var c = st.hand[0]; Combat.play(st, c.uid)');
  ok(ev('st.exile.indexOf(c) >= 0'), '제외');
  ev('Boss.set(st, J, "verdict", 3)');
  eq(ev('Mon.dmgPct(J, A, {})'), 30);
  ev('A.hp = B.hp = C.hp = 100; act(J, "pyre")');
  eq(ev('100 - C.hp'), Math.floor(20 * 1.3) + 6);
  ev('Boss.set(st, J, "verdict", 5); act(J, "ledger")');
  eq(ev('Boss.get(J, "verdict")'), 5);
  ev('J.hp = 100; Boss.advance(st, J)');
  eq(ev('[J.phase, Boss.phaseData(J).sinK]'), [1, 1.0]);
});

test('재판장의 마지막 페이즈(30%): 한 턴에 두 번 행동한다. 첫 행동이 화형 선고면 두 번째 행동 뒤에도 다음 턴은 화형', () => {
  const ev = setup(['cryptKnight', 'heresyJudge', 'inquisitor']);
  ev('var J = E[1]; J.hp = Math.floor(J.maxHp * 0.3); Boss.advance(st, J); A.hp = B.hp = C.hp = 100');
  eq(ev('[J.phase, Boss.actionCount(J)]'), [2, 2]);
  ev('J.intent = { act: "sentence3" }; J.intent2 = { act: "indict3" }; Combat.enemyAct(st, J); Combat.chooseIntents(st)');
  eq(ev('[J.intent.act, !!J.intent2]'), ['pyre', true]);
});

test('성가대장 지휘대: 서 있는 칸의 행동표를 쓴다 (3·4열 자장가 / 2열 진혼곡 / 1열 행진곡). 1열이면 받는 피해 +20%', () => {
  const ev = setup(['cryptKnight', 'choirWraith', 'choirMaster']);
  ev('var M = E[2]');
  eq(ev('Combat.acts(M).map(function (a) { return a.id; })'), ['callChoir', 'lullaby', 'cmHighNote']);
  eq(ev('Mon.dmgPct(A, M, {})'), 0);
  ev('Combat.damage(st, null, E[0], 999, "phys", true)');
  eq(ev('[M.pos, Combat.acts(M)[0].id]'), [2, 'cmRequiem']);
  ev('act(M, "stepBack")');
  eq(ev('[M.pos, M.shield]'), [2, 20], '뒤 칸이 없으면 방어막만');
  ev('Combat.damage(st, null, E[1], 999, "phys", true)');
  eq(ev('[M.pos, Combat.acts(M)[0].id, Mon.dmgPct(A, M, {})]'), [1, 'baton', 20]);
  ev('act(M, "cmMarch")');
  eq(ev('300 - A.hp - B.hp - C.hp'), 26, '마법 피해 13 × 2회');
});

test('성가대 부르기: 자기가 부른 성가대는 동시에 2마리, 전투당 3번 (넘으면 자장가). 2페이즈: 성가대 1마리(횟수에 포함) + 행동 2개', () => {
  const ev = setup(['choirMaster']);
  ev('var M = E[0]; act(M, "callChoir"); act(M, "callChoir"); act(M, "callChoir")');
  eq(ev('[Mon.summonsOf(st, M).length, A.status.oblivion || 0]'), [2, 1]);
  ev('Combat.damage(st, null, E[1], 999, "phys", true); M.hp = 100; Boss.advance(st, M)');
  eq(ev('[M.phase, Mon.summonsOf(st, M).length, M.used.callChoir, Boss.actionCount(M)]'), [1, 2, 3, 2]);
  ev('Combat.damage(st, null, E[2], 999, "phys", true); act(M, "callChoir")');
  eq(ev('Mon.summonsOf(st, M).length'), 1, '3번 다 써서 자장가');
});
