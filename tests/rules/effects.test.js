// 효과 1 (구현 11번): 물리·마법 피해, 연타, 방어막, 회복, 희생, 흡수, 처치, 방어막 파괴, 계산 규칙
'use strict';
const { load, test, eq, ok } = require('../lib');

function setup() {
  const ev = load();
  ev(`var st = Combat.begin({ seed: 4, allies: [{ key: 'a', name: '갑', hp: 50, maxHp: 100 }, { key: 'b', name: '을', mag: 14 }],
        enemies: [{ key: 'x', name: '적1', hp: 30 }, { key: 'y', name: '적2', hp: 30 }, { key: 'z', name: '적3', hp: 30 }], deck: [] }); st.ap = 100;
      function card(fx, target, who) { GAME_CARDS.t = { name: '시험', type: 'attack', cost: 10, target: target || 'enemyAny', fx: fx };
        var c = { uid: st.nextUid++, id: 't', owner: st.allies[who || 0].uid }; st.hand.push(c); return c; }
      function E(i) { return st.enemies[i]; } function A(i) { return st.allies[i]; }`);
  return ev;
}

test('마법 피해는 MAG × 계수', () => {
  const ev = setup();
  ok(ev(`Combat.play(st, card([{ op: 'dmg', kind: 'mag', stat: 'mag', k: 1.5 }], 'enemyAny', 1).uid, E(0).uid)`));
  eq(ev('E(0).hp'), 9, '14 × 1.5 = 21');
});

test('연타: 타격마다 따로 계산하고 방어막도 타격마다 깎인다', () => {
  const ev = setup();
  ev(`E(0).shield = 6; Combat.play(st, card([{ op: 'dmg', kind: 'phys', stat: 'atk', k: 0.5, hits: 3 }]).uid, E(0).uid)`);
  eq(ev('[E(0).hp, E(0).shield]'), [21, 0], '5·5·5: 첫 타 막힘 5, 둘째 1 막힘 + 4, 셋째 5');
  eq(ev(`Events.take(st).filter(function (e) { return e.type === 'damage'; }).length`), 3);
});

test('연타 도중 쓰러지면 남은 타격은 없다', () => {
  const ev = setup();
  ev(`E(0).hp = 7; Combat.play(st, card([{ op: 'dmg', kind: 'phys', stat: 'atk', k: 0.5, hits: 3 }]).uid, E(0).uid)`);
  eq(ev(`Events.take(st).filter(function (e) { return e.type === 'damage'; }).length`), 2);
});

test('회복은 최대 체력을 넘지 않고, 쓰러진 유닛은 회복하지 않는다', () => {
  const ev = setup();
  ev(`Combat.play(st, card([{ op: 'heal', stat: 'mag', k: 5 }], 'ally', 1).uid, A(0).uid)`);
  eq(ev('A(0).hp'), 100, '50 + 70 → 100에서 멈춤');
  eq(ev(`Events.take(st).filter(function (e) { return e.type === 'heal'; })[0].amount`), 50, '실제로 찬 양');
  eq(ev(`A(0).hp = 0; Fx.heal(st, A(0), 30)`), 0);
});

test('흡수: 체력이 실제로 줄어든 양의 X%만큼 쓰는 사람이 회복한다 (방어막에 막힌 양은 빼고)', () => {
  const ev = setup();
  ev(`E(0).shield = 4; Combat.play(st, card([{ op: 'dmg', kind: 'phys', stat: 'atk', k: 2, drain: 0.5 }]).uid, E(0).uid)`);
  eq(ev('E(0).hp'), 14, '20 중 4 막힘 → 16');
  eq(ev('A(0).hp'), 58, '16 × 50% = 8 회복');
});

test('희생: 최대 체력 × 계수를 잃는다. 남은 체력이 희생량 이하이면 쓸 수 없다', () => {
  const ev = setup();
  ev(`A(0).shield = 50; var c = card([{ op: 'sacrifice', k: 0.1 }, { op: 'dmg', kind: 'phys', stat: 'atk', k: 2 }])`);
  ok(ev('Combat.play(st, c.uid, E(0).uid)'));
  eq(ev('[A(0).hp, A(0).shield]'), [40, 50], '피해가 아니라서 방어막과 무관');
  ev(`A(0).hp = 10; var d = card([{ op: 'sacrifice', k: 0.1 }])`);
  eq(ev('Combat.cannotPlay(st, d)'), ev('TEXT.battle.noHp'));
  ev('A(0).hp = 11');
  eq(ev('Combat.cannotPlay(st, d)'), null);
});

test('방어막 파괴: 피해 전에 방어막을 모두 없앤다', () => {
  const ev = setup();
  ev(`E(0).shield = 25; Combat.play(st, card([{ op: 'breakShield' }, { op: 'dmg', kind: 'phys', stat: 'atk', k: 1 }]).uid, E(0).uid)`);
  eq(ev('[E(0).shield, E(0).hp]'), [0, 20]);
});

test('처치: 쓰러뜨렸을 때만 안의 효과가 실행된다', () => {
  const ev = setup();
  const fx = `[{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1 }, { op: 'onKill', fx: [{ op: 'ap', n: 20 }] }]`;
  ev(`Combat.play(st, card(${fx}).uid, E(0).uid)`);
  eq(ev('st.ap'), 90, '살아남음: 행동력 +20 없음');
  ev(`E(1).hp = 5; Combat.play(st, card(${fx}).uid, E(1).uid)`);
  eq(ev('st.ap'), 100, '80 + 20');
});

test('계산 규칙: % 증감을 더해 곱하고 소수점은 버린다. 합계가 -100% 아래면 0', () => {
  const ev = setup();
  const f = `{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1.3 }`;
  eq(ev(`Fx.calc(A(0), E(0), ${f})`), 13);
  eq(ev(`A(0).mods = { dmgOut: 25 }; E(0).mods = { dmgIn: 10 }; Fx.calc(A(0), E(0), ${f})`), 17, '13 × 1.35 = 17.55 → 17');
  eq(ev(`Fx.calc(A(0), null, ${f})`), 16, '받는 쪽 없이: 13 × 1.25 = 16.25');
  eq(ev(`E(0).mods = { dmgIn: -150 }; Fx.calc(A(0), E(0), ${f})`), 0);
});

test('적 행동도 같은 효과를 쓴다 (흡수 공격)', () => {
  const ev = load();
  ev(`GAME_ENEMIES.vamp = { name: '흡혈귀', hp: 50, atk: 10, acts: [{ id: 'bite', name: '물기', w: 1, target: 'ally', fx: [{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1, drain: 0.5 }] }] };
      var st = Combat.begin({ seed: 1, allies: [{ key: 'a' }], enemies: [{ key: 'vamp', hp: 30, maxHp: 50 }], deck: [] }); Combat.endTurn(st)`);
  eq(ev('[st.allies[0].hp, st.enemies[0].hp]'), [90, 35]);
});

test('미리보기에 희생(쓰는 사람)과 회복이 보인다', () => {
  const ev = setup();
  ev(`var c = card([{ op: 'sacrifice', k: 0.1 }, { op: 'dmg', kind: 'phys', stat: 'atk', k: 1, drain: 1 }])`);
  const p = ev('Combat.preview(st, c.uid, [E(0).uid])');
  eq(p[ev('A(0).uid')].hp, 10);
  eq(p[ev('A(0).uid')].heal, 10);
  eq(p[ev('E(0).uid')].hp, 10);
});
