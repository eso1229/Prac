// 마을 상점 (구현 49번, content/town.md): 정수 3 + 장비 3 (덜 희귀), 식량 5골드, 장비 판매 20%, 진열 새로고침, 귀환마다 새 진열
'use strict';
const { load, test, eq, ok } = require('../lib');

function town(seed) {
  const ev = load();
  ev(`Run.create(${seed || 3}); run.gold = 1000; run.act = 2; Run.arriveTown(1); var P = run.party, S = Run.shop();`);
  return ev;
}

test('마을에서는 Run.shop이 마을 상점: 정수 3 + 장비 3 (서로 다름), 정수 제거 없음', () => {
  const ev = town();
  eq(ev('[S === run.townShop, S.stock.length, S.gear.length, S.removed]'), [true, 3, 3, true]);
  ok(ev('S.stock.every(function (x, i, l) { return ESSENCE_GROUPS.common.indexOf(x.key) >= 0 && x.price === SHOP_CONFIG.essPrice[GAME_ESSENCES[x.key].grade] && l.findIndex(function (y) { return y.key === x.key; }) === i; })'));
  ok(ev('S.gear.every(function (x) { return x.price === Gear.price(x.key); })'));
  eq(ev('Run.shopRemove(P.members[0].key, 0)'), null);
  eq(ev('Run.leaveShop()'), false, '마을 상점은 방이 아니다');
});

test('방랑 상인보다 덜 희귀하다 (일반 정수가 더 많다)', () => {
  let town0 = 0, wander = 0;
  for (let s = 1; s <= 40; s++) {
    const ev = town(s);
    town0 += ev('S.stock.filter(function (x) { return GAME_ESSENCES[x.key].grade === "common"; }).length');
    ev('Run.leaveTown(); run.rooms = []; var r = Run.addRoom("shop", true); Run.enter(r.id)');
    wander += ev('Run.shop().stock.filter(function (x) { return GAME_ESSENCES[x.key].grade === "common"; }).length');
  }
  ok(town0 > wander, '일반 정수 마을 ' + town0 + ' > 방랑 상인 ' + wander);
});

test('식량 1개 5골드 (식량 최대까지), 정수·장비 사기, 장비 팔기 20%', () => {
  const ev = town(4);
  ev('var g0 = run.gold, f0 = run.food; Run.buyFood(10)');
  eq(ev('[run.food - f0, g0 - run.gold]'), [10, 50]);
  ev('run.food = 58; Run.buyFood(10)'); eq(ev('run.food'), 60);
  ev('g0 = run.gold; Run.buyEssence(0, "inv")');
  eq(ev('[S.stock[0].sold, g0 - run.gold, P.inv[P.inv.length - 1].key === S.stock[0].key]'), [true, ev('S.stock[0].price'), true]);
  ev('g0 = run.gold; Run.buyGear(0); var it = P.gear[P.gear.length - 1]');
  eq(ev('[S.gear[0].sold, g0 - run.gold, it.key === S.gear[0].key, it.act]'), [true, ev('S.gear[0].price'), true, 2]);
  ev('g0 = run.gold; Run.sellGear(P.gear.length - 1)');
  eq(ev('run.gold - g0'), ev('Math.floor(Gear.price(S.gear[0].key) * 0.2)'));
});

test('진열 새로고침: 15 → 30, 산 자리는 남고 나머지는 다시. 다음 귀환에는 새 진열·15', () => {
  const ev = town(5);
  ev('Run.buyEssence(0, "inv"); var sold = S.stock[0], g0 = run.gold; Run.refreshShop()');
  eq(ev('[g0 - run.gold, Run.shopRefreshPrice(), S.stock[0] === sold, S.stock.length, S.gear.length]'), [15, 30, true, 3, 3]);
  ok(ev('S.stock.slice(1).every(function (x) { return !x.sold && x.key !== sold.key; })'));
  ev('run.gold = 5'); eq(ev('Run.refreshShop()'), false);
  ev('Run.leaveTown(); run.act = 3; Run.arriveTown(2); var S2 = Run.shop()');
  eq(ev('[S2 !== S, S2.stock.some(function (x) { return x.sold; }), Run.shopRefreshPrice()]'), [true, false, 15]);
});

test('마을 상점은 저장·이어하기에 남는다', () => {
  const ev = town(6);
  ev('Run.buyEssence(1, "inv"); var txt = Run.write(); run = null; Run.read(txt)');
  eq(ev('[Run.shop().stock[1].sold, Run.shop().stock.length]'), [true, 3]);
});
