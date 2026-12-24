// 3막 보스 (3막 구현 3번~, content/bosses-act3.md): 얼어붙은 거신(세 부위)
'use strict';
const { load, test, eq, ok } = require('../lib');

function setup(enemies, deck) {
  const ev = load();
  ev(`var st = Combat.begin({ seed: 2, allies: [{ key: 'a', name: '갑', hp: 200 }, { key: 'b', name: '을', hp: 200 }, { key: 'c', name: '병', hp: 200 }], enemies: ${JSON.stringify(enemies.map(k => ({ key: k })))}, deck: ${JSON.stringify(deck || [])} });
      var A = st.allies[0], B = st.allies[1], C = st.allies[2], E = st.enemies;
      function act(u, id, target) { u.intent = { act: id, target: target ? target.uid : null }; u.intent2 = null; Combat.enemyAct(st, u); }
      function hit(t, n) { st.byAim = true; Combat.damage(st, A, t, n, 'phys'); st.byAim = false; }
      function lost() { return [A, B, C].map(function (u) { return u.maxHp - u.hp; }); }`);
  return ev;
}

test('거신: 껍질이 남은 부위는 피해 절반에 1겹, 깨진 부위는 그대로. 심장이 깨지면 받는 피해 +25%', () => {
  const ev = setup(['frozenColossus']);
  eq(ev('[E[0].parts, E[0].size, E[0].aim]'), [{ left: 3, right: 3, heart: 3 }, 2, 'left']);
  ev('hit(E[0], 10); hit(E[0], 10); hit(E[0], 10); hit(E[0], 10)');
  eq(ev('[E[0].parts.left, E[0].maxHp - E[0].hp]'), [0, 25]);
  ev('Colossus.aim(E[0], "heart"); for (var i = 0; i < 3; i++) hit(E[0], 10); var h = E[0].hp; hit(E[0], 20)');
  eq(ev('[E[0].parts.heart, h - E[0].hp]'), [0, 25]);
});

test('거신: 대상을 고르지 않는 공격은 가장 얇은 부위에. 화상은 때린 부위를 1겹 더, 화상·중독 피해는 껍질과 상관없다', () => {
  const ev = setup(['frozenColossus']);
  ev('E[0].parts.right = 1; Combat.damage(st, A, E[0], 10, "phys")');
  eq(ev('E[0].parts'), { left: 3, right: 0, heart: 3 });
  ev('Colossus.aim(E[0], "heart"); hit(E[0], 10); Status.apply(st, E[0], "burn", 1, A)');
  eq(ev('E[0].parts.heart'), 1);
  ev('var h = E[0].hp; Combat.damage(st, null, E[0], 9, "burn", true)');
  eq(ev('[h - E[0].hp, E[0].parts]'), [9, { left: 3, right: 0, heart: 1 }]);
});

test('거신: 카드로 고른 부위에 맞고, 전체 공격은 가장 얇은 부위에 맞는다', () => {
  const ev = setup(['frozenColossus'], [{ id: 'basicAttack', owner: 'a' }]);
  ev('Colossus.aim(E[0], "heart"); E[0].parts.left = 1; Combat.play(st, st.hand[0].uid, [E[0].uid])');
  eq(ev('E[0].parts'), { left: 1, right: 3, heart: 2 });
  ev('Fx.run(st, { owner: A, targets: E, kills: 0 }, [{ op: "dmg", stat: "atk", k: 1 }])');
  eq(ev('E[0].parts'), { left: 0, right: 3, heart: 2 });
});

test('거신: 두 팔이 성하면 서로 다른 부위로 두 번. 깨진 부위의 예고는 사라지고, 하나뿐이면 몸부림', () => {
  const ev = setup(['frozenColossus']);
  ok(ev(`(function () { for (var i = 0; i < 60; i++) { Combat.chooseIntents(st); var a = Combat.act(E[0], E[0].intent.act), b = Combat.act(E[0], E[0].intent2.act); if (!a.part || !b.part || a.part === b.part) return false; } return true; })()`));
  ev('E[0].intent = { act: "slam" }; E[0].intent2 = { act: "chill" }; Colossus.peel(st, E[0], "left", 3)');
  eq(ev('[E[0].intent.act, E[0].intent2]'), ['chill', null]);
  ev('Colossus.peel(st, E[0], "heart", 3)');
  eq(ev('E[0].intent.act'), 'flail');
  ok(ev(`(function () { for (var i = 0; i < 60; i++) { Combat.chooseIntents(st); if (E[0].intent2 || ["flail", "sweep", "pillar"].indexOf(E[0].intent.act) < 0) return false; } return true; })()`), '한 번만, 깨진 부위 대신 몸부림');
  ev('var e2 = E[0]; e2.parts = { left: 3, right: 3, heart: 3 }; e2.intent = { act: "chill" }; e2.intent2 = { act: "sweep" }; Colossus.peel(st, e2, "left", 3)');
  eq(ev('[e2.intent.act, e2.intent2]'), ['chill', null], '팔이 깨지면 하나만 남는다');
});

test('거신 2페이즈: 부위가 3겹까지 다시 얼고 천장을 짚는다 → 다음 턴 천장 무너뜨리기 (깨진 부위마다 -25%)', () => {
  const ev = setup(['frozenColossus']);
  ev('E[0].parts = { left: 0, right: 3, heart: 1 }; E[0].intent = { act: "sweep" }; Combat.damage(st, null, E[0], 150, "poison", true)');
  eq(ev('[E[0].phase, E[0].parts, E[0].intent.act, E[0].intent2]'), [1, { left: 3, right: 3, heart: 3 }, 'brace', null]);
  ev('Combat.endTurn(st)');
  eq(ev('[lost(), E[0].intent.act, E[0].intent2]'), [[0, 0, 0], 'ceiling', null]);
  ev('E[0].parts.left = 0; E[0].parts.heart = 0; Combat.enemyAct(st, E[0])');
  eq(ev('lost()'), [23, 23, 23]);
});

test('거신: 언 맥박은 성한 부위만 +1(최대 3), 얼음 기둥은 3·4열(없으면 맨 뒤), 쓰러질 때 문구', () => {
  const ev = setup(['frozenColossus']);
  ev('E[0].parts = { left: 0, right: 1, heart: 3 }; act(E[0], "pulse")');
  eq(ev('E[0].parts'), { left: 0, right: 2, heart: 3 });
  ev('act(E[0], "pillar")');
  eq(ev('lost()'), [0, 0, 32]);
  ev('C.hp = 0; act(E[0], "pillar")');
  eq(ev('lost()'), [0, 32, 200]);
  ev('E[0].hp = 0; Combat.result(st)');
  ok(ev('st.over === "win" && st.events.some(function (e) { return e.type === "boss_down" && e.line; })'));
});
