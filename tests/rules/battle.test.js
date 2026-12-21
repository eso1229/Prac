// 지금 전투 규칙(1차 프로토타입) 테스트. 구현 순서 4번에서 새 엔진으로 바꿀 때 함께 고친다.
'use strict';
const { load, test, eq, ok } = require('../lib');

function newBattle() {
  const ev = load();
  ev('newRun(); resetBattle(ENCOUNTERS.battle[0], 1)');
  return ev;
}

test('전투 시작: 손패가 정해진 장수만큼 찬다', () => {
  const ev = newBattle();
  eq(ev('battle.hand.length'), ev('RULES.handSize'));
});

test('전투 시작: 에너지가 정해진 값이다', () => {
  const ev = newBattle();
  eq(ev('battle.energy'), ev('RULES.energyMax'));
});

test('덱·손패·버림 카드 수의 합은 덱 전체와 같다', () => {
  const ev = newBattle();
  const total = ev('battle.deck.length + battle.hand.length + battle.discard.length');
  eq(total, ev('buildDeckCards().length'));
});

test('카드를 쓰면 에너지가 비용만큼 줄고 손패에서 빠진다', () => {
  const ev = newBattle();
  const i = ev('battle.hand.findIndex(function (c) { return canPlay(c); })');
  ok(i >= 0, '쓸 수 있는 카드가 있어야 한다');
  const cost = ev(`CARDS[battle.hand[${i}].id].cost`);
  const e0 = ev('battle.energy'), h0 = ev('battle.hand.length');
  ev(`(function () { const c = battle.hand[${i}]; const t = validTargets(c)[0]; playCard(${i}, t); })()`);
  eq(ev('battle.energy'), e0 - cost, '에너지');
  eq(ev('battle.hand.length'), h0 - 1, '손패');
});

test('턴을 끝내면 손패가 모두 버림 더미로 간다', () => {
  const ev = newBattle();
  const h0 = ev('battle.hand.length'), d0 = ev('battle.discard.length');
  ev('endPlayerTurn()');
  eq(ev('battle.hand.length'), 0);
  eq(ev('battle.discard.length'), d0 + h0);
});
