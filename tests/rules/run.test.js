// 한 판 연결 (구현 17번): 새 런 → 지도 → 새 전투 → 체력·사망 반영 → 보상 → 저장·이어하기
'use strict';
const { load, test, eq, ok } = require('../lib');

function newRun() {
  const ev = load();
  ev(`Run.create(7); function win(st) { st.enemies.forEach(function (e) { e.hp = 0; }); Combat.result(st); return st; }
      function battle(id) { Run.enter(id); return Combat.begin(Object.assign({ seed: 1 }, Run.battleSetup(id))); }`);
  return ev;
}

test('새 런: 무작위 이름 2명, 정수 없음, 막의 첫 탐색은 전투만', () => {
  const ev = newRun();
  eq(ev('run.party.members.length'), 2);
  eq(ev('run.party.inv.length'), 0);
  ok(ev(`Run.reachable().every(function (id) { return Run.node(id).type === 'battle'; })`));
});

test('같은 시드면 같은 보스·같은 후보 방', () => {
  const ev = newRun();
  const a = ev('Run.explore(); JSON.stringify([run.bosses, run.rooms])');
  ev('Run.create(7); Run.explore()');
  eq(ev('JSON.stringify([run.bosses, run.rooms])'), a);
});

test('전투 준비: 파티 대원 + 적 1마리 (원정의 처음 3번 전투)', () => {
  const ev = newRun();
  const id = ev('Run.explore()[0]');
  const s = ev(`Run.battleSetup('${id}')`);
  eq(s.allies.length, 2);
  eq(s.enemies.length, 1);
  ok(ev(`GAME_ENCOUNTERS[1].solo.some(function (c) { return c.id === run.pick.combo; })`), '첫 전투는 1마리 풀');
});

test('승리: 체력이 이어지고, 칸을 지나고, 정수 3개 중 하나를 고른다', () => {
  const ev = newRun();
  const id = ev('Run.explore()[0]');
  const r = ev(`var st = battle('${id}'); st.allies[0].hp = 40; Run.afterBattle(win(st))`);
  eq(r.result, 'win');
  eq(ev('[run.party.members[0].hp, run.done, run.inNode, run.rooms.length]'), [40, 1, null, 0]);
  ok(ev('run.progress >= 12 && run.progress <= 22'), '탐색도가 오른다');
  eq(ev('run.pendingReward.choices.length'), 3);
  ev('Run.takeReward(run.pendingReward.choices[0], "inv")');
  eq(ev('[run.party.inv.length, run.pendingReward]'), [1, null]);
});

test('쓰러진 대원은 파티에서 빠지고, 모두 쓰러지면 원정 실패', () => {
  const ev = newRun();
  const id = ev('Run.explore()[0]');
  ev(`var st = battle('${id}'); st.allies[1].hp = 0; Run.afterBattle(win(st))`);
  eq(ev('run.party.members.length'), 1);
  const r = ev(`var s2 = battle(Run.addRoom('boss', true).id); s2.allies.forEach(function (a) { a.hp = 0; }); Combat.result(s2); Run.afterBattle(s2)`);
  eq([r.result, ev('run.over')], ['lose', 'lose']);
});

test('정수를 장착하면 다음 전투 덱에 그 카드가 들어간다', () => {
  const ev = newRun();
  ev(`Party.gain(run.party, 'tempSteel'); Party.equip(run.party, run.party.members[0].key, 0)`);
  const ids = ev(`var st = battle(Run.explore()[0]); st.deck.concat(st.hand).map(function (c) { return c.id; })`);
  eq(ids.filter(i => i === 'tempSlash').length, 2);
  eq(ids.filter(i => i === 'basicAttack').length, 2 + 4, '장착한 대원 2장 + 다른 대원 4장');
});

test('야영지: 식량 3을 써서 살아 있는 대원이 최대 체력의 30% 회복 (최대를 넘지 않음)', () => {
  const ev = newRun();
  ev(`run.party.members[0].hp = 10; run.party.members[1].hp = 95`);
  eq(ev(`var id = Run.addRoom('rest', true).id; Run.enter(id); Run.camp(true).healed`), 30 + 5);
  eq(ev('run.party.members.map(function (m) { return m.hp; })'), [40, 100]);
});

test('저장 v2: 저장하고 다시 읽으면 같은 런 (파티·지도·난수)', () => {
  const ev = newRun();
  ev(`Party.gain(run.party, 'tempEmber'); run.party.members[0].hp = 55; saveRun()`);
  const before = ev('JSON.stringify(run)');
  ev('Run.create(99)');
  ok(ev('loadRun()'), '불러오기 실패');
  eq(ev('JSON.stringify(run)'), before);
  ok(ev(`Run.node(Run.explore()[0]) !== undefined`), '칸 찾기 다시 만들어짐');
});

test('끝난 런은 저장하지 않는다 (이어하기가 사라짐)', () => {
  const ev = newRun();
  ev('saveRun()');
  ok(ev('hasSave()'));
  ev(`run.over = 'lose'; saveRun()`);
  ok(!ev('hasSave()'));
});
