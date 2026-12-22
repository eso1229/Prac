// 정비 화면 정리 (구현 51번): 정수 합치기(같은 정수 → +1, 몬스터 정수·최대 단계는 안 된다), 대원 방출(정수는 사라지고 장비는 보유 칸, 마지막 1명은 안 된다)
'use strict';
const { load, test, eq, ok } = require('../lib');

function party() {
  const ev = load();
  ev('var P = Party.create(3); Party.recruit(P); Party.recruit(P); var M = P.members;');
  return ev;
}

test('합치기: 보유 칸 정수를 장착 중인 같은 정수에 합치면 +1, 보유 칸 정수는 사라진다 (특성도 강화)', () => {
  const ev = party();
  ev('Party.equipNew(P, M[0].key, "porter"); Party.gain(P, "porter"); Party.gain(P, "herald")');
  const t = ev('Party.mergeTargets(P, 0)');
  eq([t.length, t[0].m.key], [1, ev('M[0].key')]);
  eq(ev('Party.mergeTargets(P, 1).length'), 0, '같은 정수가 없다');
  ev('var e = Party.merge(P, 0, 0)');
  eq(ev('[e.lv, M[0].essences[0].lv, P.inv.map(function (x) { return x.key; }).join()]'), [1, 1, 'herald']);
});

test('합치기: 보유 칸끼리도 된다. 최대 단계·몬스터 정수는 대상이 아니다', () => {
  const ev = party();
  ev('Party.gain(P, "herald"); Party.gain(P, "herald"); Party.merge(P, 0, 0)');
  eq(ev('[P.inv.length, P.inv[0].lv]'), [1, 1]);
  ev('P.inv[0].lv = EssUp.max("herald"); Party.gain(P, "herald")');
  eq(ev('Party.mergeTargets(P, 1).length'), 0, '최대 단계');
  ev('Party.equipNew(P, M[1].key, "ghoul"); Party.gain(P, "ghoul")');
  eq(ev('Party.mergeTargets(P, P.inv.length - 1).length'), 0, '몬스터 정수');
});

test('방출: 장착 정수는 사라지고 장비는 보유 칸으로. 마지막 1명은 내보낼 수 없다', () => {
  const ev = party();
  ev('Party.equipNew(P, M[1].key, "porter"); Gear.gain(P, "devSword", 0, 1); Gear.equip(P, M[1].key, P.gear.length - 1); var n0 = M.length, k = M[1].key, inv0 = P.inv.length, g0 = Gear.fix(P).gear.length');
  ev('Party.release(P, k)');
  eq(ev('[n0 - M.length, !!Party.member(P, k), P.inv.length - inv0, P.gear.length - g0]'), [1, false, 0, 1]);
  ev('while (M.length > 1) Party.release(P, M[0].key)');
  eq(ev('[M.length, Party.release(P, M[0].key)]'), [1, null]);
});
