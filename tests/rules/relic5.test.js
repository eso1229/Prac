// 4막부터 나오는 유물 8 (4막 구현 5번, content/relics.md)
'use strict';
const { load, test, eq, ok } = require('../lib');

function setup(relics) {
  const ev = load();
  ev(`GAME_ENEMIES.bag = { name: '자루', hp: 1000, acts: [{ id: 'idle', name: '가만히', w: 1, target: 'self', fx: [] }] };
      var D = []; for (var i = 0; i < 40; i++) D.push({ id: 'basicDefense', owner: 'a' });
      var st = Combat.begin({ seed: 3, relics: ${JSON.stringify(relics)}, allies: [{ key: 'a', name: '갑' }, { key: 'b', name: '을', mag: 20 }], enemies: [{ key: 'bag' }, { key: 'bag' }], deck: D });
      var A = st.allies[0], B = st.allies[1], E = st.enemies;
      function give(id, who) { var c = { uid: 'c' + Math.random(), id: id, owner: (who || A).uid }; st.hand.push(c); return c; }
      function play(id, who, t) { return Combat.play(st, give(id, who).uid, t ? [t.uid] : undefined); }`);
  return ev;
}

test('4막부터 나온다: 3막까지는 뽑히지 않는다', () => {
  const ev = load();
  ev('function draw(act) { var r = Rng.make(9), n = {}; for (var i = 0; i < 3000; i++) { var k = Relic.roll(r, [100, 0, 0, 0], [], act); n[k] = (n[k] || 0) + 1; } return n; }');
  eq(ev('[draw(3).breadTicket || 0, Object.keys(draw(4)).length]'), [0, 14]);
});

test('맨발의 흙: 카드를 쓰지 않은 대원만 방어막 8. 거꾸로 단 문장: 세 종류를 쓰면 행동력 10', () => {
  const ev = setup(['barefootDirt', 'upsideCrest']);
  ev('st.ap = 100; play("basicDefense", A, A); play("prArms"); var a = st.ap; A.shield = B.shield = 0; play("piStep", A, E[0])'); eq(ev('st.ap - a'), 0, '10을 내고 10을 얻는다');
  ev('Relic4.turnEnd(st)'); eq(ev('[A.shield, B.shield]'), [0, 8]);
});

test('무릎 닳은 방석: 처음 절반 아래면 카드 1장과 행동력 10, 적 턴이면 다음 턴에', () => {
  const ev = setup(['wornCushion']);
  ev('st.ap = 0; var n = st.hand.length; Combat.damage(st, E[0], A, 60, "phys")'); eq(ev('[st.ap, st.hand.length - n]'), [10, 1]);
  ev('Combat.damage(st, E[0], A, 5, "phys")'); eq(ev('st.ap'), 10);
  ev('GAME_ENEMIES.bag.acts = [{ id: "hit", name: "때리기", w: 1, target: "ally", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 6 }] }]; E[1].hp = 0; E[0].atk = 10; E[0].intent = { act: "hit", target: B.uid }; st.ap = 0; Combat.endTurn(st)');
  eq(ev('[B.hp, st.ap, st.hand.length]'), [40, 50, 6], '적 턴에 떨어지면 다음 턴에 40+10, 5+1장');
});

test('왕의 발자국: 네 번째 턴에 행동력 20과 카드 2장. 빈 왕좌: 매 턴 1장 더', () => {
  const ev = setup(['kingsFootprint', 'emptyThrone']);
  eq(ev('st.hand.length'), 6);
  ev('st.turn = 3; st.ap = 0; Combat.endTurn(st)'); eq(ev('[st.turn, st.ap, st.hand.length]'), [4, 60, 8]);
});

test('귀가 달린 상자: 적의 디버프가 사라질 때마다 가장 높은 마력의 80%', () => {
  const ev = setup(['earBox']);
  ev('Status.apply(st, E[0], "weak", 1, A); Status.apply(st, E[0], "rot", 1, A); Status.apply(st, E[1], "weak", 2, A); Combat.endTurn(st)');
  eq(ev('[1000 - E[0].hp, 1000 - E[1].hp]'), [32, 0]);
  ev('Status.remove(st, E[1], "weak")'); eq(ev('1000 - E[1].hp'), 16);
});

test('벗어 둔 왕관: 턴마다 첫 비용 30 이상 카드 -15', () => {
  const ev = setup(['doffedCrown']);
  ev('st.ap = 100'); eq(ev('[Combat.cost(st, give("thSlam")), Combat.cost(st, give("crRend"))]'), [35, 25]);
  ev('play("thSlam", A, E[0])'); eq(ev('[st.ap, Combat.cost(st, give("thSlam"))]'), [65, 50]);
  ev('Combat.endTurn(st)'); eq(ev('Combat.cost(st, give("thSlam"))'), 35);
});

test('빈 왕좌: 대원마다 정수 칸 +1, 나중에 들어온 대원도. 빵 배급표: 5턴 안에 이기면 식량 4', () => {
  const ev = load();
  ev('Run.create(3); var m = run.party.members[0], n = Level.slots(m); Run.gainRelic("emptyThrone")'); eq(ev('Level.slots(m) - n'), 1);
  ev('var x = Party.recruit(run.party, {}); Relic4.seats(run.relics, run.party.members); Relic4.seats(run.relics, run.party.members)'); eq(ev('Level.slots(x) - Level.slotsAt(Level.of(x))'), 1);
  eq(ev('[Relic4.winFood(["breadTicket"], 5), Relic4.winFood(["breadTicket"], 6), Relic4.winFood([], 1)]'), [4, 0, 0]);
});
