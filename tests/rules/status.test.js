// 상태 1 (구현 13번): 격앙·재생·도발·반격·수호, 약화·화상·중독·기절, 지속 감소 규칙
'use strict';
const { load, test, eq, ok } = require('../lib');

function setup() {
  const ev = load();
  ev(`GAME_ENEMIES.hit = { name: '때리는 적', hp: 100, atk: 10, acts: [{ id: 'hit', name: '때리기', w: 1, target: 'allyFront', fx: [{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1 }] }] };
      var st = Combat.begin({ seed: 4, allies: [{ key: 'a', name: '갑' }, { key: 'b', name: '을' }], enemies: [{ key: 'hit' }, { key: 'x', name: '허수', hp: 100 }], deck: [] });
      st.ap = 100; var A = st.allies[0], B = st.allies[1], E = st.enemies[0], X = st.enemies[1];
      function card(fx, target, who) { GAME_CARDS.t = { name: '시험', type: 'skill', cost: 0, target: target || 'enemyAny', fx: fx };
        var c = { uid: st.nextUid++, id: 't', owner: st.allies[who || 0].uid }; st.hand.push(c); return c; }`);
  return ev;
}

test('약화: 가하는 피해 -25%, 격앙: +25% (합연산)', () => {
  const ev = setup();
  eq(ev(`Status.apply(st, A, 'weak', 2); Fx.calc(A, X, { op: 'dmg', stat: 'atk', k: 2 })`), 15);
  eq(ev(`Status.apply(st, A, 'rage', 2); Fx.calc(A, X, { op: 'dmg', stat: 'atk', k: 2 })`), 20, '-25% + 25% = 0%');
});

test('지속 턴은 합연산, 기절·도발은 더 긴 쪽만', () => {
  const ev = setup();
  ev(`Status.apply(st, X, 'weak', 2); Status.apply(st, X, 'weak', 4); Status.apply(st, X, 'stun', 2); Status.apply(st, X, 'stun', 1)`);
  eq(ev('[X.status.weak, X.status.stun]'), [6, 2]);
});

test('지속 턴은 대상의 턴이 끝날 때 줄고, 자기 턴에 새로 건 것은 그 턴 끝에 줄지 않는다', () => {
  const ev = setup();
  ev(`Status.apply(st, A, 'rage', 2); Status.apply(st, X, 'weak', 2); Combat.endTurn(st)`);
  eq(ev('A.status.rage'), 2, '아군 턴에 스스로 건 격앙: 이번 턴 끝에는 그대로');
  eq(ev('X.status.weak'), 1, '아군 턴에 적에게 건 약화: 적 턴 끝에 1 줄어듦');
  ev('Combat.endTurn(st)');
  eq(ev('[A.status.rage, X.status.weak]'), [1, undefined]);
});

test('화상: 턴 시작에 최대 체력 1% (방어막 무시), 중독: X 피해 · 줄지 않음, 재생: 5% 회복', () => {
  const ev = setup();
  ev(`X.shield = 50; Status.apply(st, X, 'burn', 2); Status.apply(st, X, 'poison', 3); Status.apply(st, X, 'poison', 2); Combat.endTurn(st)`);
  eq(ev('[X.hp, X.shield]'), [94, 0], '1 + 5, 방어막은 무시 (적 턴 시작에 방어막도 사라짐)');
  eq(ev('X.status.poison'), 5, '중독은 줄지 않는다');
  ev(`A.hp = 50; Status.apply(st, A, 'regen', 2); Combat.endTurn(st)`);
  ok(ev('A.hp') >= 55 - 10, '재생으로 회복');
  eq(ev(`Events.take(st).filter(function (e) { return e.type === 'heal' && e.unit === A.uid; })[0].amount`), 5);
});

test('턴 시작 순서: 화상 → 중독 → 재생', () => {
  const ev = setup();
  ev(`Status.apply(st, X, 'regen', 3); Status.apply(st, X, 'poison', 2); Status.apply(st, X, 'burn', 3); Events.take(st); Combat.endTurn(st)`);
  const seq = ev(`Events.take(st).filter(function (e) { return (e.type === 'damage' || e.type === 'heal') && e.unit === X.uid; }).map(function (e) { return e.kind || e.type; })`);
  eq(seq, ['burn', 'poison', 'heal']);
});

test('기절: 적은 행동을 건너뛰고, 대원이면 그 대원의 카드를 못 쓴다', () => {
  const ev = setup();
  ev(`Status.apply(st, E, 'stun', 1); Combat.endTurn(st)`);
  eq(ev('A.hp'), 100, '기절한 적은 때리지 않는다');
  eq(ev('E.status.stun'), undefined, '적 턴 끝에 풀림');
  ev(`Combat.endTurn(st)`);
  eq(ev('A.hp'), 90);
  ev(`Status.apply(st, B, 'stun', 1); var c = card([{ op: 'draw', n: 1 }], 'none', 1)`);
  eq(ev('Combat.cannotPlay(st, c)'), ev('TEXT.battle.stunnedCard'));
});

test('도발: 아군은 받는 피해 -20%, 적의 도발에는 없다', () => {
  const ev = setup();
  ev(`Status.apply(st, A, 'taunt', 2); Status.apply(st, X, 'taunt', 2)`);
  eq(ev(`Fx.calc(E, A, { op: 'dmg', stat: 'atk', k: 1 })`), 8);
  eq(ev(`Fx.calc(A, X, { op: 'dmg', stat: 'atk', k: 1 })`), 10);
});

test('반격: 공격받을 때마다(타격마다) 공격자에게 ATK×0.5, 반격으로 반격하지 않는다', () => {
  const ev = setup();
  ev(`Status.apply(st, X, 'counter', 2); Status.apply(st, A, 'counter', 2); Combat.play(st, card([{ op: 'dmg', kind: 'phys', stat: 'atk', k: 0.5, hits: 2 }]).uid, X.uid)`);
  eq(ev('A.hp'), 90, '5 × 2번 반격 (A의 반격은 다시 발동하지 않음)');
  eq(ev('X.hp'), 90);
});

test('수호: 새 디버프에 걸리지 않는다 (버프는 걸린다)', () => {
  const ev = setup();
  ev(`Status.apply(st, A, 'ward', 2)`);
  eq(ev(`Status.apply(st, A, 'weak', 2)`), false);
  eq(ev(`Status.apply(st, A, 'rage', 2)`), true);
});

test('카드로 걸기: 중독 X는 MAG × 계수', () => {
  const ev = setup();
  ev(`Combat.play(st, card([{ op: 'status', key: 'poison', stat: 'mag', k: 0.5 }], 'enemyAll').uid)`);
  eq(ev('[E.status.poison, X.status.poison]'), [5, 5]);
});

// ---- 상태 2 (구현 14번) ----
test('탈진·좌절·골절은 아군에게만 걸린다', () => {
  const ev = setup();
  eq(ev(`[Status.apply(st, X, 'exhaust', 2), Status.apply(st, X, 'despair', 2), Status.apply(st, X, 'fracture', 2)]`), [false, false, false]);
  eq(ev(`Status.apply(st, A, 'exhaust', 2)`), true);
});

test('탈진: 턴 시작 행동력이 절반 (40 → 20). 대원 한 명만 걸려도 파티 전체', () => {
  const ev = setup();
  ev(`st.ap = 0; Status.apply(st, B, 'exhaust', 2); st.phase = 'enemy'; st.phase = 'player'; Combat.endTurn(st)`);
  eq(ev('st.ap'), 20);
});

test('좌절: 턴 시작에 보유 행동력이 절반 (받은 뒤에)', () => {
  const ev = setup();
  ev(`st.ap = 40; Status.apply(st, A, 'despair', 2); Combat.endTurn(st)`);
  eq(ev('st.ap'), 40, '(40 + 40) / 2');
});

test('골절: 그 대원의 카드를 쓸 때마다 최대 체력 1% 피해 (방어막 무시)', () => {
  const ev = setup();
  ev(`A.shield = 20; Status.apply(st, A, 'fracture', 2); Combat.play(st, card([{ op: 'draw', n: 0 }], 'none').uid); Combat.play(st, card([{ op: 'draw', n: 0 }], 'none', 1).uid)`);
  eq(ev('[A.hp, A.shield, B.hp]'), [99, 20, 100]);
});

test('빙결: 4스택이면 가하는 피해 -25%, 5스택이면 기절 1턴 + 5% 피해 후 0스택', () => {
  const ev = setup();
  ev(`Status.apply(st, X, 'freeze', 4)`);
  eq(ev(`Fx.calc(X, A, { op: 'dmg', stat: 'atk', k: 2 })`), 15);
  ev(`Status.apply(st, X, 'freeze', 3)`);
  eq(ev('[X.status.freeze, X.status.stun, X.hp]'), [undefined, 1, 95]);
});

test('감전: 4스택이면 받는 피해 +25%, 5스택이면 기절 2턴. 스택은 턴 끝마다 1씩 준다', () => {
  const ev = setup();
  ev(`Status.apply(st, X, 'shock', 4)`);
  eq(ev(`Fx.calc(A, X, { op: 'dmg', stat: 'atk', k: 2 })`), 25);
  ev('Combat.endTurn(st)');
  eq(ev('X.status.shock'), 3);
  ev(`Status.apply(st, X, 'shock', 2)`);
  eq(ev('[X.status.shock, X.status.stun]'), [undefined, 2]);
});

test('부패: 얻는 방어막 -30% (소수점 버림), 낙인: 받는 피해 +25%', () => {
  const ev = setup();
  ev(`Status.apply(st, A, 'rot', 2); Combat.play(st, card([{ op: 'shield', stat: 'def', k: 1.5 }], 'ally').uid, A.uid)`);
  eq(ev('A.shield'), 10, '15 × 0.7 = 10.5 → 10');
  eq(ev(`Status.apply(st, X, 'brand', 2); Fx.calc(A, X, { op: 'dmg', stat: 'atk', k: 1 })`), 12);
});

test('해제: 정화(디버프 모두, 버프는 남김) · 해독(1종) · 감소(턴·X·스택을 n만큼)', () => {
  const ev = setup();
  ev(`['weak', 'burn', 'rage'].forEach(function (k) { Status.apply(st, A, k, 3); }); Status.apply(st, A, 'poison', 6);
      Combat.play(st, card([{ op: 'cleanse' }], 'ally').uid, A.uid)`);
  eq(ev('Object.keys(A.status)'), ['rage']);
  ev(`Status.apply(st, B, 'poison', 6); Status.apply(st, B, 'weak', 2); Combat.play(st, card([{ op: 'cure', key: 'poison' }], 'ally').uid, B.uid)`);
  eq(ev('Object.keys(B.status)'), ['weak']);
  ev(`Status.apply(st, B, 'poison', 6); Status.apply(st, B, 'freeze', 3); Combat.play(st, card([{ op: 'reduce', key: 'poison', n: 4 }, { op: 'reduce', key: 'freeze', n: 1 }, { op: 'reduce', key: 'weak', n: 5 }], 'ally').uid, B.uid)`);
  eq(ev('[B.status.poison, B.status.freeze, B.status.weak]'), [2, 2, undefined]);
});
