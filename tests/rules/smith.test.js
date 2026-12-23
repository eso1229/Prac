// 대장간·신전 (구현 50번, content/town.md): 장비 강화 귀환마다 1번(기본가 × 목표 단계), 정수 제거 귀환마다 3번(집게면 반값), 저주 지우기 40
'use strict';
const { load, test, eq, ok } = require('../lib');

function town(seed) {
  const ev = load();
  ev(`Run.create(${seed || 3}); Party.recruit(run.party); run.gold = 1000; run.act = 2; Run.arriveTown(1); var P = run.party, M = P.members;`);
  return ev;
}

test('대장간: 강화 비용 = 기본가 × 목표 단계, 확정 성공, 귀환마다 1번 (다음 귀환에 다시)', () => {
  const ev = town();
  ev('Gear.gain(P, "devSword", 0, 1); Gear.equip(P, M[0].key, P.gear.length - 1); var it = Gear.slotOf(M[0], "weapon")');
  eq(ev('[Run.smithPrice({ key: it.key, lv: 0 }), Run.smithPrice({ key: it.key, lv: 2 })]'), [15, 45]);
  ev('var ref = Run.smithTargets()[0].ref, g0 = run.gold, atk0 = Gear.stats(it).atk; Run.smithUp(ref)');
  eq(ev('[it.lv, g0 - run.gold, Run.smithLeft()]'), [1, 15, 0]);
  eq(ev('[Run.smithUp(ref), Run.smithWhy(ref)]'), [null, '이번에는 이미 하나를 벼렸다. 다음에 돌아오면 다시 맡길 수 있다.']);
  ev('Run.leaveTown(); run.act = 3; Run.arriveTown(2)');
  eq(ev('Run.smithLeft()'), 1);
  ev('Run.smithUp(Run.smithTargets()[0].ref)'); eq(ev('it.lv'), 2);
});

test('대장간: 착용 장비 강화는 체력도 함께 오른다, 3강이면 대상에서 빠진다', () => {
  const ev = town(4);
  ev('Gear.gain(P, "devMail", 0, 1); Gear.equip(P, M[1].key, P.gear.length - 1); var it = Gear.slotOf(M[1], Gear.data("devMail").slot), hp0 = M[1].maxHp');
  ev('Run.smithUp(Run.smithTargets().find(function (x) { return x.it === it; }).ref)');
  ok(ev("M[1].maxHp > hp0"), "최대 체력");
  ev('it.lv = 3');
  eq(ev('Run.smithTargets().some(function (x) { return x.it === it; })'), false);
});

test('신전: 정수 제거 가격(등급), 귀환마다 3번. 장의사의 집게가 있으면 반값', () => {
  const ev = town(5);
  ev('["porter", "herald", "hunter", "drummer"].forEach(function (k, i) { Party.equipNew(P, M[i % 2].key, k); })');
  eq(ev('Run.templePrice("porter")'), ev('TEMPLE_CONFIG.removePrice[GAME_ESSENCES.porter.grade]'));
  ev('var g0 = run.gold, k0 = M[0].essences[0].key, n0 = M[0].essences.length; Run.templeRemove(M[0].key, 0)');
  eq(ev('[M[0].essences.length, g0 - run.gold, Run.templeLeft()]'), [ev('n0 - 1'), ev('Run.templePrice(k0)'), 2]);
  ev('Run.templeRemove(M[0].key, 0); Run.templeRemove(M[1].key, 0)');
  eq(ev('[Run.templeLeft(), Run.templeRemove(M[1].key, 0)]'), [0, null]);
  ev('run.relics.push("undertakerTongs")');
  eq(ev('Run.templePrice("porter")'), ev('Math.floor(TEMPLE_CONFIG.removePrice[GAME_ESSENCES.porter.grade] / 2)'));
});

test('신전: 저주 지우기 1개 40골드, 횟수 제한 없음. 축복은 지우지 않는다', () => {
  const ev = town(6);
  ev('Mark.add(M[0], "plague", 3); Mark.add(M[0], "frailty", "act"); Mark.add(M[0], "steelSkin", 2); var g0 = run.gold');
  ev('Run.cureCurse(M[0].key, 0); Run.cureCurse(M[0].key, 0)');
  eq(ev('[Mark.list(M[0]).map(function (x) { return x.key; }).join(), g0 - run.gold]'), ['steelSkin', 80]);
  eq(ev('Run.cureCurse(M[0].key, 0)'), false, '축복');
  ev('Mark.add(M[1], "dimEyes", 2); run.gold = 39');
  eq(ev('Run.cureCurse(M[1].key, 0)'), false, '골드 부족');
});
