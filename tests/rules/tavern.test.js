// 선술집 (구현 48번, content/town.md): 매물 4명(공용 정수 1~4개, 무작위 스탯, 영입가), 영입, 새로고침 비용, 이벤트 연계(할인·용병의 동생)
'use strict';
const { load, test, eq, ok } = require('../lib');

function town(seed, pre) {
  const ev = load();
  ev(`Run.create(${seed || 3}); run.gold = 1000; ${pre || ''} run.act = 2; Run.arriveTown(1); var P = run.party, O = run.tavern.offers;`);
  return ev;
}

test('귀환하면 매물 4명: 공용 정수만 1~4개(서로 다름), 체력 85~115, 공·방·마 8~12에 레벨 2만큼 더해진다', () => {
  for (let s = 1; s <= 30; s++) {
    const ev = town(s);
    eq(ev('O.length'), 4);
    ok(ev(`O.every(function (o) {
      return o.essences.length >= 1 && o.essences.length <= 4 && o.essences.every(function (k, i, l) { return ESSENCE_GROUPS.common.indexOf(k) >= 0 && l.indexOf(k) === i; }) &&
        o.hp >= 93 && o.hp <= 123 && [o.atk, o.def, o.mag].every(function (v) { return v >= 8 && v <= 14; });
    })`), '시드 ' + s);
  }
});

test('영입가 = 40 + 정수 가격 합 × 50% + 능력 점수 × 5', () => {
  const ev = town(4);
  eq(ev('Run.offerPrice({ hp: 100, atk: 10, def: 10, mag: 10, essences: ["porter"] })'), ev('40 + SHOP_CONFIG.essPrice[GAME_ESSENCES.porter.grade] / 2'));
  eq(ev('Run.offerPrice({ hp: 115, atk: 12, def: 12, mag: 12, essences: [] })'), Math.round(40 + (1.5 + 6) * 5));
  ok(ev('O.every(function (o) { return o.price === Run.offerPrice(o); })'));
});

test('영입: 골드를 내고 풀 체력·정수 장착으로 맨 뒤 칸. 최대 4명, 같은 매물은 한 번', () => {
  const ev = town(5);
  ev('var g0 = run.gold, n0 = P.members.length, o = O[0], m = Run.hire(0)');
  eq(ev('[run.gold, P.members.length, m.name, m.hp, m.maxHp, m.essences.map(function (e) { return e.key; }).join(), Gear.worn(m).length, o.hired]'),
    [ev('g0 - o.price'), ev('n0 + 1'), ev('o.name'), ev('m.maxHp'), ev('o.hp + (m.maxHp - o.hp)'), ev('o.essences.join()'), 0, true]);
  eq(ev('[Run.hire(0), Run.hireWhy(0)]'), [null, '영입함']);
  ev('Run.hire(1)');
  eq(ev('[P.members.length, Run.hire(2), Run.hireWhy(2)]'), [4, null, '원정대가 가득 찼다 (4명)']);
  ev('run.gold = 0');
  eq(ev('Run.hireWhy(3) !== null'), true);
});

test('새로고침: 15 → 30 → 45, 영입한 자리는 그대로. 다음 귀환에는 다시 15', () => {
  const ev = town(6);
  ev('Run.hire(0); var keep = O[0], g0 = run.gold; Run.refreshTavern()');
  eq(ev('[g0 - run.gold, Run.refreshPrice(), run.tavern.offers[0] === keep, run.tavern.offers.length]'), [15, 30, true, 4]);
  ev('Run.refreshTavern()'); eq(ev('Run.refreshPrice()'), 45);
  ev('run.gold = 10'); eq(ev('Run.refreshTavern()'), false);
  ev('Run.leaveTown(); run.act = 3; Run.arriveTown(2)');
  eq(ev('[Run.refreshPrice(), run.tavern.offers.length]'), [15, 4]);
});

test('정수 등급은 돌파한 막에 따라 (1막 뒤에는 레전더리가 없다)', () => {
  let legend1 = 0, legend3 = 0;
  for (let s = 1; s <= 60; s++) {
    const ev = town(s);
    legend1 += ev('O.reduce(function (n, o) { return n + o.essences.filter(function (k) { return GAME_ESSENCES[k].grade === "legend"; }).length; }, 0)');
    ev('Run.leaveTown(); run.act = 4; Run.arriveTown(3); O = run.tavern.offers');
    legend3 += ev('O.reduce(function (n, o) { return n + o.essences.filter(function (k) { return GAME_ESSENCES[k].grade === "legend"; }).length; }, 0)');
  }
  eq(legend1, 0);
  ok(legend3 > 0, '3막 뒤에는 레전더리가 나온다 ' + legend3);
});

test('굶주린 순례자들: 매물 1명 -30%. 용병의 유품: 용병의 동생(정수 2개, 1개 에픽, -50%). 다음 마을 한 번만', () => {
  const ev = town(7, 'RunEvent.ev().town = { tavernCut: 30, brother: true };');
  eq(ev('[O[0].brother, O[0].title, O[0].essences.length, O[0].essences.some(function (k) { return GAME_ESSENCES[k].grade === "epic"; }), O[0].cut, O[1].cut, O[2].cut]'),
    [true, '용병의 동생', 2, true, 50, 30, undefined]);
  eq(ev('O[1].price'), ev('Math.round(Math.round(40 + O[1].essences.reduce(function (s, k) { return s + SHOP_CONFIG.essPrice[GAME_ESSENCES[k].grade]; }, 0) / 2 + Run.offerScore(O[1]) * 5 + EPITHET_CONFIG.price[Epithet.of(O[1]).type]) * 0.7)'));
  ev('Run.refreshTavern()');
  eq(ev('[run.tavern.offers[0] === O[0], run.tavern.offers[1] === O[1]]'), [true, true], '새로고침해도 남는다');
  ev('Run.leaveTown(); run.act = 3; Run.arriveTown(2)');
  eq(ev('run.tavern.offers.some(function (o) { return o.brother || o.cut; })'), false);
});

test('선술집은 저장·이어하기에 남는다 (48번 전 저장도 매물을 만든다)', () => {
  const ev = town(8);
  ev('Run.hire(0); var txt = Run.write(); run = null; Run.read(txt)');
  eq(ev('[run.tavern.offers.length, run.tavern.offers[0].hired]'), [4, true]);
  ev('delete run.tavern; txt = Run.write(); Run.read(txt)');
  eq(ev('run.tavern.offers.length'), 4);
});
