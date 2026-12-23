// 골드·식량 (구현 27번): 시작 식량 18·골드 0, 방마다 대원 수만큼 식량, 굶주림, 저장 (content/economy.md)
'use strict';
const { load, test, eq, ok } = require('../lib');

function newRun() {
  const ev = load();
  ev(`Run.create(7); var M = run.party.members;
      function win(st) { st.enemies.forEach(function (e) { e.hp = 0; }); Combat.result(st); return st; }
      function battle(id) { Run.enter(id); return Combat.begin(Object.assign({ seed: 1 }, Run.battleSetup(id))); }`);
  return ev;
}

test('새 런: 식량 18 (최대 60), 골드 0', () => {
  const ev = newRun();
  eq(ev('[run.food, run.gold, ECONOMY.maxFood]'), [18, 0, 60]);
});

test('새 방에 들어가면 살아 있는 대원 수만큼 식량을 먹는다 (2명 → 2, 쓰러져 1명 → 1)', () => {
  const ev = newRun();
  const id = ev('Run.explore()[0]');
  eq(ev(`Run.enter('${id}').ate`), 2);
  eq(ev('run.food'), 16);
  eq(ev(`Run.enter('${id}')`), null, '이어하기로 같은 칸에 다시 들어가면 먹지 않는다');
  eq(ev('run.food'), 16);
  ev(`Run.resolve(); Party.kill(run.party, M[1].key); run.food = 16; run.map.at = run.map.cells[0].id; Run.enter(Run.explore().find(function (i) { return !Run.backSteps(Run.node(i)); }))`);
  eq(ev('run.food'), 15);
});

test('식량이 대원 수보다 적으면 남은 만큼만 먹고, 굶주림은 없다', () => {
  const ev = newRun();
  ev('run.food = 1; var r = Run.enter(Run.explore()[0])');
  eq(ev('[r.ate, r.hunger, run.food, M[0].hp]'), [1, 0, 0, 100]);
});

test('굶주림: 식량 0에서 이동하면 살아 있는 대원 전원 체력 -10, 쓰러지면 영구 사망', () => {
  const ev = newRun();
  ev('run.food = 0; M[1].hp = 7; var a = M[0], r = Run.enter(Run.explore()[0])');
  eq(ev('[r.hunger, r.ate, a.hp, run.party.members.length, r.dead.length, run.over]'), [10, 0, 90, 1, 1, null]);
});

test('굶주림으로 모두 쓰러지면 원정 실패', () => {
  const ev = newRun();
  ev('run.food = 0; M.forEach(function (m) { m.hp = 10; }); Run.enter(Run.explore()[0])');
  eq(ev('[run.party.members.length, run.over]'), [0, 'lose']);
});

test('야영지도 방이라 들어갈 때 식량을 먹는다 (쉬면 3 더)', () => {
  const ev = newRun();
  ev(`var rest = Run.addRoom('rest', true).id; Run.enter(rest); Run.camp(true)`);
  eq(ev('run.food'), 13);
});

test('전투: 런의 식량으로 시작하고, 요리사가 바꾼 식량·도둑의 골드가 끝나면 런으로 (최대 60)', () => {
  const ev = newRun();
  const id = ev('Run.explore()[0]');
  ev(`var st = battle('${id}')`);
  eq(ev('st.food'), 16);
  ev('st.food = 70; st.gold = 5; Run.afterBattle(win(st))');
  eq(ev('[run.food, run.gold]'), [60, 50], '식량 최대 60, 골드 = 도둑 5 + 전투 보상 45');
});

test('저장: 식량·골드가 저장·불러오기 된다. 식량이 없는 옛 저장은 시작 식량 18', () => {
  const ev = newRun();
  ev('run.food = 9; run.gold = 77; var t = Run.write(); run.food = 0; run.gold = 0; Run.read(t)');
  eq(ev('[run.food, run.gold]'), [9, 77]);
  ev('var o = JSON.parse(t); delete o.run.food; delete o.run.gold; Run.read(JSON.stringify(o))');
  eq(ev('[run.food, run.gold]'), [18, 0]);
});

test('한 막을 돌면: 식량이 줄어들고 바닥나면 굶주림이 난다 (지도 따라 끝까지)', () => {
  const ev = newRun();
  const r = ev(`var log = [], guard = 0; run.food = 5; REWARD_CONFIG.food = 0;
    while (!run.over && guard++ < 30) {
      var id = Run.explore()[0]; if (!id) break; var mv = Run.enter(id); log.push([run.food, mv.hunger]);
      if (run.over) break;
      if (Run.node(id).type === 'rest') { Run.camp(run.food >= 3); continue; }
      if (Run.node(id).type === 'treasure') { Run.passChest(); continue; }
      if (Run.node(id).type === 'shop') { Run.leaveShop(); continue; }
      if (Run.node(id).type === 'event') { Run.resolve(); continue; }
      var st = Combat.begin(Object.assign({ seed: guard }, Run.battleSetup(id))); Run.afterBattle(win(st)); Run.takeReward(null);
    } log`);
  ok(r.some(x => x[1] === 10), '굶주림이 한 번은 난다 ' + JSON.stringify(r));
  ok(r[0][0] === 3, '첫 방에서 2 먹음');
});
