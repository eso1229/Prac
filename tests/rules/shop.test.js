// 방랑 상인 (구현 30번): 공용 정수 3개 진열(더 희귀), 식량 7골드, 정수 제거 1번, 떠나기 (content/rooms.md·economy.md)
'use strict';
const { load, test, eq, ok } = require('../lib');

function newRun(seed) {
  const ev = load();
  ev(`Run.create(${seed || 7}); var M = run.party.members;
      function shopRoom(act) { run.rooms = []; if (act) run.act = act; var r = Run.addRoom('shop', true); Run.enter(r.id); return r; }`);
  return ev;
}

test('진열: 공용 정수 3개(서로 다름), 등급별 값 50/90/150/250. 다시 열어도·이어해도 같은 진열', () => {
  const ev = newRun();
  ev('var r = shopRoom(); var sh = Run.shop()');
  eq(ev('sh.stock.length'), 3);
  eq(ev('new Set(sh.stock.map(function (x) { return x.key; })).size'), 3);
  ok(ev('sh.stock.every(function (x) { return ESSENCE_GROUPS.common.indexOf(x.key) >= 0 && x.price === SHOP_CONFIG.essPrice[GAME_ESSENCES[x.key].grade] && !x.sold; })'));
  ev('var keys = JSON.stringify(sh.stock); var t = Run.write(); Run.create(1); Run.read(t)');
  eq(ev('JSON.stringify(Run.shop().stock) === keys'), true);
});

test('진열 등급: 30/40/24/6 (1막), 막 보정은 보물방과 같다', () => {
  const ev = newRun();
  eq(ev('[Run.chestGrades(SHOP_CONFIG.grades, 1), Run.chestGrades(SHOP_CONFIG.grades, 2)]'), [[30, 40, 24, 6], [20, 44, 28, 8]]);
});

test('정수 사기: 골드가 빠지고 고른 대원에게 바로 장착(또는 보유 칸). 팔린 것·골드 모자람·같은 정수는 안 된다', () => {
  const ev = newRun();
  ev('shopRoom(); var sh = Run.shop(); run.gold = 60; sh.stock[0].price = 50; sh.stock[1].price = 90');
  ok(!ev('Run.buyEssence(1, M[0].key)'), '골드 모자람');
  ok(ev('Run.buyEssence(0, M[0].key)'));
  eq(ev('[run.gold, sh.stock[0].sold, M[0].essences[0].key === sh.stock[0].key]'), [10, true, true]);
  ok(!ev('run.gold = 500; Run.buyEssence(0, M[1].key)'), '팔린 것');
  ev('sh.stock[2].key = sh.stock[0].key');
  ok(!ev('Run.buyEssence(2, M[0].key)'), '같은 정수가 있는 대원');
  eq(ev('run.gold'), 500, '못 사면 골드 그대로');
  ok(ev('Run.buyEssence(2, "inv") && run.party.inv.length === 1'));
});

test('식량: 1개 7골드, 골드와 최대 60까지만', () => {
  const ev = newRun();
  ev('shopRoom(); run.food = 10; run.gold = 30');
  eq(ev('[Run.buyFood(5), run.food, run.gold]'), [4, 14, 2]);
  ev('run.gold = 1000; run.food = 58');
  eq(ev('[Run.buyFood(5), run.food, run.gold]'), [2, 60, 986]);
});

test('정수 제거: 들를 때마다 1번, 값은 제거할 정수 등급 (일반 35). 골드가 모자라면 안 된다', () => {
  const ev = newRun();
  ev('shopRoom(); M[0].essences.push({ key: "hunter", lv: 0 }, { key: "cook", lv: 0 }); run.gold = 30');
  eq(ev('Run.shopRemove(M[0].key, 0)'), null);
  ev('run.gold = 100');
  eq(ev('Run.shopRemove(M[0].key, 0).key'), 'hunter');
  eq(ev('[run.gold, M[0].essences.length, Run.shop().removed]'), [65, 1, true]);
  eq(ev('Run.shopRemove(M[0].key, 0)'), null, '두 번째는 안 된다');
  eq(ev('shopRoom(); Run.shop().removed'), false, '다음 상인에서는 다시 된다');
});

test('떠나면 방이 끝난다 . 상인 밖에서는 사고팔 수 없다', () => {
  const ev = newRun();
  ev('shopRoom(); run.gold = 999; Run.leaveShop()');
  eq(ev('[run.inNode, Run.shop(), Run.buyFood(1), Run.buyEssence(0, "inv")]'), [null, null, 0, false]);
  ok(ev('run.done >= 1'));
});

test('열쇠: 들를 때마다 1개, 60골드. 이어해도 산 것으로 남고, 다음 상인은 다시 판다', () => {
  const ev = newRun();
  ev('shopRoom(); run.gold = 59; run.keys = 0');
  eq(ev('Run.buyKey()'), false, '골드 모자람');
  ev('run.gold = 200');
  eq(ev('[Run.buyKey(), Run.buyKey(), run.keys, run.gold]'), [true, false, 1, 140]);
  ev('var t = Run.write(); Run.create(1); Run.read(t)');
  eq(ev('Run.shop().key'), true);
  eq(ev('Run.leaveShop(); Run.buyKey()'), false, '상인 밖');
  eq(ev('shopRoom(); [Run.buyKey(), run.keys]'), [true, 2]);
});

test('유물: 안 가진 유물 1개, 등급별 80/130/200/320. 한 번만 살 수 있고 이어해도 같다. 새로고침은 안 산 유물만 바꾼다', () => {
  const ev = newRun();
  ev('run.relics = ["walkerStaff"]; shopRoom(); var sh = Run.shop(), k = sh.relic.key; run.gold = 0');
  eq(ev('[Run.buyRelic(), k !== "walkerStaff", sh.relic.price === SHOP_CONFIG.relicPrice[GAME_RELICS[k].grade]]'), [false, true, true]);
  ev('run.gold = sh.relic.price + 100');
  eq(ev('[Run.buyRelic(), Run.buyRelic(), run.relics.length, run.relics.indexOf(k) >= 0, run.gold]'), [true, false, 2, true, 100]);
  ev('var t = Run.write(); Run.create(1); Run.read(t)');
  eq(ev('[Run.shop().relic.key === k, Run.refreshShop(), Run.shop().relic.key === k, Run.shop().relic.sold]'), [true, true, true, true]);
  ev('Run.leaveShop(); shopRoom(); run.gold = 99');
  eq(ev('[Run.shop().relic.sold, run.relics.indexOf(Run.shop().relic.key), Run.refreshShop(), run.relics.indexOf(Run.shop().relic.key)]'), [false, -1, true, -1]);
  ev('run.relics = Object.keys(GAME_RELICS); Run.leaveShop(); shopRoom()');
  eq(ev('[Run.shop().relic, Run.buyRelic()]'), [null, false], '다 가졌으면 팔지 않는다');
});

test('방랑 상인 새로고침: 20 → 40, 산 자리는 남는다. 다음 상인은 다시 20', () => {
  const ev = newRun();
  ev('shopRoom(); var sh = Run.shop(); run.gold = 999; Run.buyGear(0); var g0 = sh.gear[0].key; run.gold = 65');
  eq(ev('[Run.refreshShop(), run.gold, Run.refreshShop(), run.gold, Run.refreshShop()]'), [true, 45, true, 5, false]);
  eq(ev('[sh.gear[0].key === g0, sh.gear[0].sold, sh.stock.length, sh.gear.length]'), [true, true, 3, 2]);
  eq(ev('Run.leaveShop(); shopRoom(); Run.shopRefreshPrice()'), 20);
});
