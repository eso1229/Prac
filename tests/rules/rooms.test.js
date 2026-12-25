// 야영지·보물방 (구현 29번): 식량 3으로 쉬기·지나가기, 상자 4종(장비·유물은 임시 골드, 정수 3개 중 1개, 함정) (content/rooms.md)
'use strict';
const { load, test, eq, ok } = require('../lib');

function newRun(seed) {
  const ev = load();
  ev(`Run.create(${seed || 7}); var M = run.party.members;
      function room(type) { run.rooms = []; var r = Run.addRoom(type, true); Run.enter(r.id); return r; }`);
  return ev;
}

test('야영지: 쉬면 식량 -3, 살아 있는 대원이 최대 체력의 30% 회복, 방이 끝난다', () => {
  const ev = newRun();
  ev('room("rest"); M[0].hp = 20; M[1].hp = 90; var f = run.food, r = Run.camp(true)');
  eq(ev('[run.food, f - run.food, M[0].hp, M[1].hp, r.healed, r.used, run.inNode]'), [13, 3, 50, 100, 40, 3, null]);
  ok(ev('run.done >= 1'), '방이 끝난다');
});

test('야영지: 요리사가 있으면 45%. 그냥 지나가면 식량·체력 그대로', () => {
  const ev = newRun();
  ev('M[0].essences.push({ key: "cook", lv: 0 }); room("rest"); M[1].hp = 10; Run.camp(true)');
  eq(ev('M[1].hp'), 55);
  ev('room("rest"); M[1].hp = 10; var f = run.food; Run.camp(false)');
  eq(ev('[M[1].hp, run.food === f, run.inNode]'), [10, true, null]);
});

test('야영지: 식량이 3보다 적으면 쉴 수 없고(방은 그대로), 지나갈 수는 있다', () => {
  const ev = newRun();
  ev('room("rest"); run.food = 2');
  eq(ev('[Run.camp(true), run.food, run.inNode !== null]'), [null, 2, true]);
  ok(ev('Run.camp(false) !== null && run.inNode === null'));
});

test('보물방 상자 확률: 장비 45 / 정수 30 / 유물 15 / 함정 10', () => {
  const ev = newRun();
  const r = ev(`var c = {}, N = 3000; for (var i = 0; i < N; i++) { room("treasure"); var o = Run.openChest(); c[o.kind] = (c[o.kind] || 0) + 1; run.pendingReward = null; M.forEach(function (m) { m.hp = 100; }); }
    [c.equip / N, c.essence / N, c.relic / N, c.trap / N]`);
  ok(Math.abs(r[0] - 0.45) < 0.03 && Math.abs(r[1] - 0.3) < 0.03 && Math.abs(r[2] - 0.15) < 0.025 && Math.abs(r[3] - 0.1) < 0.02, JSON.stringify(r));
});

test('장비 상자: 공용 장비 1개를 보유 칸으로 (41번). 1막 장비 등급 55/30/12/3, 2막은 -10/+4/+4/+2. 유물 상자는 진짜 유물 (39번)', () => {
  const ev = newRun();
  eq(ev('[Run.chestGrades("equip", 1), Run.chestGrades("equip", 2), Run.chestGrades("relic", 3), Run.chestGrades("essence", 4), Run.chestGrades("essence", 5)]'),
    [[55, 30, 12, 3], [45, 34, 16, 5], [20, 42, 27, 11], [20, 38, 29, 13], [10, 38, 35, 17]]);
  const r = ev(`var bad = 0, gold = 0; for (var i = 0; i < 300; i++) { room("treasure"); var g0 = run.gold, o = Run.openChest(); run.pendingReward = null;
      if (o.kind === 'equip') { gold++; if (run.gold !== g0 || GEAR_GROUPS.common.indexOf(o.gear.key) < 0 || GAME_EQUIPMENT[o.gear.key].grade !== o.grade) bad++; run.party.gear = []; }
      if (o.kind === 'relic' && !(o.relic.gold || run.relics.indexOf(o.relic.key) >= 0)) bad++; } [bad, gold]`);
  eq(r[0], 0); ok(r[1] > 80);
});

test('정수 상자: 공용 정수 3개(서로 다름) 보상 창, 고르거나 넘길 수 있다. 방은 끝났다', () => {
  const ev = newRun();
  const c = ev(`var o; do { room("treasure"); o = Run.openChest(); run.pendingReward = o.kind === 'essence' ? run.pendingReward : null; } while (o.kind !== 'essence'); run.pendingReward`);
  eq(c.choices.length, 3); eq(new Set(c.choices).size, 3); eq(c.src, 'chest'); eq(c.gold, 0);
  ok(c.choices.every(k => ev(`ESSENCE_GROUPS.common.indexOf('${k}') >= 0`)));
  eq(ev('[run.inNode, Run.explore().length]'), [null, 0], '보상을 고르기 전에는 탐색하지 않는다');
  ok(ev(`Run.takeReward(run.pendingReward.choices[0], M[0].key)`));
  ok(ev('Run.explore().length >= 2'));
});

test('함정 상자: 살아 있는 대원 전원 피해 20, 체력 1은 남는다', () => {
  const ev = newRun();
  ev(`var o; do { run.food = 50; M[0].hp = 100; M[1].hp = 5; room("treasure"); o = Run.openChest(); run.pendingReward = null; } while (o.kind !== 'trap')`);
  eq(ev('[o.dmg, M[0].hp, M[1].hp, run.party.members.length]'), [20, 80, 1, 2]);
});

test('상자를 열지 않고 지나가면 아무 일도 없고 방이 끝난다. 끄고 이어하면 같은 방 창 (방을 끝내기 전)', () => {
  const ev = newRun();
  ev('room("treasure"); var g = run.gold; var t = Run.write(); Run.create(1); Run.read(t)');
  eq(ev('Run.node(run.inNode).type'), 'treasure');
  ok(ev('Run.passChest() && run.gold === g && run.inNode === null'));
  eq(ev('[Run.openChest(), Run.camp(true)]'), [null, null], '방 밖에서는 열 수 없다');
});
