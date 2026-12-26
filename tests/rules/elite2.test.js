// 2막 엘리트 (구현 53번, content/enemies-act2-elite.md): 결속·돌격·결투 신청, 질풍·짓밟기·선회, 성물함, 2막 엘리트 조합
'use strict';
const { load, test, eq, ok } = require('../lib');

function setup(enemies) {
  const ev = load();
  ev(`var st = Combat.begin({ seed: 2, allies: [{ key: 'a', name: '갑' }, { key: 'b', name: '을' }, { key: 'c', name: '병' }], enemies: ${JSON.stringify(enemies.map(k => ({ key: k })))}, deck: [] });
      var A = st.allies[0], B = st.allies[1], C = st.allies[2], E = st.enemies;
      function act(u, id, target) { u.intent = { act: id, target: target ? target.uid : null }; Combat.enemyAct(st, u); }
      function hit(t, k, hits) { Fx.run(st, { owner: A, targets: [t], kills: 0, single: true }, [{ op: 'dmg', stat: 'atk', k: k || 1, hits: hits || 1 }]); }`);
  return ev;
}

test('2막 엘리트 조합: 3종, 기본·강화 모두 데이터에 있는 적. 엘리트 표시', () => {
  const ev = load();
  eq(ev('GAME_ENCOUNTERS[2].elite.map(function (e) { return e.id; })'), ['deathCommander', 'wraithRider', 'archbishop']);
  ok(ev('GAME_ENCOUNTERS[2].elite.every(function (e) { return e.base.concat(e.strong).every(function (k) { return !!GAME_ENEMIES[k]; }) && GAME_ENEMIES[e.id].elite; })'));
});

test('결속: 다른 적이 살아 있으면 받는 피해 -30%, 혼자 남으면 없다', () => {
  const ev = setup(['deathCommander', 'cursedXbow']);
  eq(ev('Fx.pct(A, E[0], "dmg", {})'), -30);
  ev('A.atk = 999; hit(E[1])');
  eq(ev('Fx.pct(A, E[0], "dmg", {})'), 0);
});

test('돌격: 아군 1·2열을 치고 1열만 1칸 민다. 결투 신청: 공격력 또는 마력이 가장 높은 대원에게 결투 2턴', () => {
  const ev = setup(['deathCommander']);
  ev('act(E[0], "charge")');
  eq(ev('[A.hp, B.hp, C.hp, A.pos, B.pos]'), [83, 83, 100, 2, 1]);
  ev('A.hp=150; A.status.taunt=3; B.atk=20; C.mag=21; act(E[0], "challenge")');
  eq(ev('[C.status.challenge, C.challengeBy === E[0].uid]'), [2, true]);
  ev('E[0].intent=Combat.pickIntent(st,E[0],null)');
  eq(ev('[E[0].intent.act,E[0].intent.target===C.uid]'),['duelStrike',true]);
  eq(ev('Combat.aimAlly(st,E[0])===C'),true);
  ev('Combat.enemyAct(st,E[0])');
  eq(ev('[A.hp,C.hp]'),[150,71]);
  eq(ev('Fx.pct(E[0], C, "dmg", {}) - Fx.pct(E[0], B, "dmg", {})'), 25);
});

test('질풍: 아군 턴마다 처음 받는 단일 대상 공격의 첫 타격만 절반', () => {
  const ev = setup(['wraithRider']);
  ev('A.atk = 20; hit(E[0], 1, 2)');
  eq(ev('E[0].maxHp - E[0].hp'), 10 + 20);
  ev('hit(E[0])');
  eq(ev('E[0].maxHp - E[0].hp'), 50);
  ev('Mon.allyTurnStart(st); hit(E[0])');
  eq(ev('E[0].maxHp - E[0].hp'), 60, '다음 턴에 다시');
});

test('짓밟기는 칸마다 약해진다. 선회: 맨 뒤로 가서 격앙, 이미 맨 뒤면 맨 앞으로 돌진하며 창 돌격', () => {
  const ev = setup(['wraithRider', 'bloodZealot']);
  ev('act(E[0], "trample")');
  eq(ev('[100 - A.hp, 100 - B.hp, 100 - C.hp]'), [15, 12, 9]);
  ev('act(E[0], "wheel")');
  eq(ev('[E[0].pos, E[1].pos, Status.has(E[0], "rage")]'), [2, 1, true]);
  ev('E[0].status = {}; var hp0 = A.hp + B.hp + C.hp; act(E[0], "wheel")');
  eq(ev('[E[0].pos, E[1].pos, hp0 - A.hp - B.hp - C.hp]'), [1, 2, 15]);
});

test('성물함: 있으면 대주교가 체력 1 아래로 안 내려간다. 동시에 1개, 전투당 2번. 대주교가 쓰러지면 성물함도 사라진다', () => {
  const ev = setup(['archbishop']);
  ev('act(E[0], "raiseRelic")');
  eq(ev('E.map(function (u) { return u.key; })'), ['archbishop', 'reliquary']);
  ev('A.atk = 999; hit(E[0])');
  eq(ev('E[0].hp'), 1);
  ev('act(E[0], "raiseRelic")');
  eq(ev('[E.length, Status.has(A, "oblivion") || Status.has(B, "oblivion")]'), [2, true], '이미 있으면 파문');
  ev('hit(E[1]); act(E[0], "raiseRelic"); hit(E[2]); act(E[0], "raiseRelic")');
  eq(ev('E.filter(function (u) { return u.key === "reliquary"; }).length'), 2, '두 번까지');
  ev('act(E[0], "raiseRelic"); hit(E[0])');
  eq(ev('[E[0].hp, Combat.result(st)]'), [0, 'win']);
});

test('결투가 도발보다 먼저다. 다른 적은 도발을 따르고 결투가 풀리면 기사단장도 다시 도발을 따른다',()=>{
  const ev=setup(['deathCommander','cursedXbow']);
  ev('A.status.taunt=3; E[1].status.taunt=2; B.atk=25; act(E[0],"challenge");var c={uid:998,id:"basicAttack",owner:B.uid}');
  eq(ev('Combat.targets(st,c)'),ev('[E[0].uid]'));
  ok(ev('Combat.aimAlly(st,E[1])===A && Combat.aimAlly(st,E[0])===B'));
  ev('Status.remove(st,B,"challenge")');
  eq(ev('Combat.targets(st,c)'),ev('[E[1].uid]'));
  ok(ev('Combat.aimAlly(st,E[0],B.uid)===A'));
});
