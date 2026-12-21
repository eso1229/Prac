// 위치 (구현 15번): 밀기·당기기(옆과 교환), 자리 교환, 칸 조건, 쓰러지면 앞칸 채우기
'use strict';
const { load, test, eq, ok } = require('../lib');

function setup() {
  const ev = load();
  ev(`GAME_ENEMIES.e = { name: '적', hp: 20, atk: 10, acts: [{ id: 'push', name: '밀치기', w: 1, target: 'allyFront', fx: [{ op: 'dmg', stat: 'atk', k: 0 }, { op: 'push', n: 1 }] }] };
      var st = Combat.begin({ seed: 4, allies: ['a', 'b', 'c', 'd'].map(function (k) { return { key: k, name: k }; }),
        enemies: ['p', 'q', 'r'].map(function (k) { return { key: 'e', name: k }; }), deck: [] });
      st.ap = 100;
      function card(fx, target, who, n) { GAME_CARDS.t = { name: '시험', type: 'skill', cost: 0, target: target || 'enemyAny', n: n, fx: fx };
        var c = { uid: st.nextUid++, id: 't', owner: st.allies[who || 0].uid }; st.hand.push(c); return c; }
      function order(side) { return BattleState.living(st, side).map(function (u) { return u.name; }).join(''); }
      function unit(name) { return st.allies.concat(st.enemies).find(function (u) { return u.name === name; }); }`);
  return ev;
}

test('밀기 1: 바로 뒤 유닛과 자리를 바꾼다. 맨 뒤면 움직이지 않는다', () => {
  const ev = setup();
  ev(`Combat.play(st, card([{ op: 'push', n: 1 }]).uid, unit('p').uid)`);
  eq(ev(`order('enemy')`), 'qpr');
  ev(`Combat.play(st, card([{ op: 'push', n: 1 }]).uid, unit('r').uid)`);
  eq(ev(`order('enemy')`), 'qpr', '맨 뒤');
});

test('밀기 2: 1칸씩 두 번 (매번 옆과 교환), 당기기는 반대', () => {
  const ev = setup();
  ev(`Combat.play(st, card([{ op: 'push', n: 2 }]).uid, unit('p').uid)`);
  eq(ev(`order('enemy')`), 'qrp');
  ev(`Combat.play(st, card([{ op: 'pull', n: 5 }]).uid, unit('p').uid)`);
  eq(ev(`order('enemy')`), 'pqr', '맨 앞에서 멈춤');
});

test('밀기·당기기는 "move" 이벤트를 남긴다', () => {
  const ev = setup();
  ev(`Events.take(st); Combat.play(st, card([{ op: 'pull', n: 1 }]).uid, unit('q').uid)`);
  eq(ev(`Events.take(st).filter(function (e) { return e.type === 'move'; }).map(function (e) { return e.from + '>' + e.to; })`), ['2>1', '1>2']);
});

test('자리 교환: 고른 아군 둘의 자리를 바꾼다', () => {
  const ev = setup();
  ev(`Combat.play(st, card([{ op: 'swap' }], 'allyN', 0, 2).uid, [unit('a').uid, unit('d').uid])`);
  eq(ev(`order('ally')`), 'dbca');
});

test('칸 조건: 쓰는 대원이 그 칸에 있을 때만 그 효과가 들어간다', () => {
  const ev = setup();
  ev(`Combat.play(st, card([{ op: 'shield', stat: 'def', k: 1 }, { op: 'shield', stat: 'def', k: 1, ownerPos: [1] }], 'self', 0).uid)`);
  ev(`Combat.play(st, card([{ op: 'shield', stat: 'def', k: 1 }, { op: 'shield', stat: 'def', k: 1, ownerPos: [1] }], 'self', 1).uid)`);
  eq(ev(`[unit('a').shield, unit('b').shield]`), [20, 10]);
});

test('쓰러지면 뒤 칸이 앞으로 당겨진다 (적·아군 모두)', () => {
  const ev = setup();
  ev(`Combat.play(st, card([{ op: 'dmg', stat: 'atk', k: 9 }]).uid, unit('p').uid)`);
  eq(ev(`order('enemy') + BattleState.living(st, 'enemy').map(function (u) { return u.pos; }).join('')`), 'qr12');
  ev(`Combat.damage(st, null, unit('b'), 999)`);
  eq(ev(`order('ally') + BattleState.living(st, 'ally').map(function (u) { return u.pos; }).join('')`), 'acd123');
  ok(ev(`Combat.targets(st, card([{ op: 'dmg', stat: 'atk', k: 1 }], 'enemy12')).length === 2`), '당겨진 뒤 1·2열 대상이 둘');
});

test('적도 밀기를 쓴다: 맨 앞 대원이 뒤로 밀린다', () => {
  const ev = setup();
  ev(`Combat.endTurn(st)`);
  eq(ev(`order('ally')`), 'bacd', '적 셋이 차례로 그때의 맨 앞 대원을 민다: bacd → abcd → bacd');
});
