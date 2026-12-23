// 유물 추가 10종 (2026-12-23, content/relics.md): 이미 있는 기믹(화상·중독, 반격, 격앙, 큰 비용, 제외, 디버프 겹치기, 방어막, 여러 적 공격, 회복, 디버프)에 이어진다
'use strict';
const { load, test, eq, ok } = require('../lib');

function setup(relics, n) {
  const ev = load();
  ev(`GAME_ENEMIES.bag = { name: '자루', hp: 1000, acts: [{ id: 'idle', name: '가만히', w: 1, target: 'self', fx: [] }] };
      function C(id, o) { GAME_CARDS[id] = Object.assign({ name: id, type: 'skill', cost: 0, target: 'none', fx: [] }, o); }
      C('zero', {}); C('heavy', { cost: 40 }); C('light', { cost: 30 }); C('gone', { once: true });
      C('sweep', { type: 'attack', target: 'enemyAll', fx: [{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1 }] });
      C('poke', { type: 'attack', target: 'enemy1', fx: [{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1 }] });
      C('curseAll', { target: 'enemyAll', fx: [{ op: 'status', key: 'rot', n: 1 }] });
      C('cheer', { target: 'ally', fx: [{ op: 'status', key: 'rage', n: 1 }] });
      C('mend', { target: 'ally', fx: [{ op: 'heal', stat: 'mag', k: 1 }] });
      var st = Combat.begin({ seed: 7, allies: [{ key: 'a', name: '갑' }, { key: 'b', name: '을' }], relics: ${JSON.stringify(relics || [])},
        enemies: ${JSON.stringify(Array(n || 3).fill({ key: 'bag' }))}, deck: [] });
      st.ap = 100; st.hand = []; st.deck = []; st.discard = [];
      var A = st.allies[0], B = st.allies[1], E = st.enemies;
      function give(id, who, temp) { var c = { uid: st.nextUid++, id: id, owner: (who || A).uid }; if (temp) c.temp = true; st.hand.push(c); return c; }
      function play(id, who, picks, temp) { var c = give(id, who, temp); return Combat.play(st, c.uid, picks ? picks.map(function (u) { return u.uid; }) : Combat.needsTarget(st, c) ? [Combat.targets(st, c)[0]] : undefined); }
      function filler(n) { for (var i = 0; i < n; i++) st.deck.push({ uid: st.nextUid++, id: 'basicAttack', owner: A.uid }); }
      function hit(who, t) { var h = t.hp; Fx.run(st, { owner: who, targets: [t], kills: 0, noWait: true }, [{ op: 'dmg', kind: 'phys', stat: 'atk', k: 2 }]); return h - t.hp; }`);
  return ev;
}

test('눌어붙은 촛대: 적의 화상·중독 피해 +2, 아군은 그대로. 가시 돋친 문고리: 반격마다 방어막 5 (턴당 3번)', () => {
  let ev = setup(['candleStub']);
  ev('E[0].status.poison = 3; Status.apply(st, E[1], "burn", 2, A); A.status.poison = 3; var h = [E[0].hp, E[1].hp, A.hp]; Status.tick(st, "enemy"); Status.tick(st, "ally")');
  eq(ev('[h[0] - E[0].hp, h[1] - E[1].hp, h[2] - A.hp, E[2].hp]'), [5, 6, 3, 1000]);
  ev = setup(['thornKnocker']);
  ev('A.status.counter = 2; for (var i = 0; i < 4; i++) Status.counter(st, E[0], A); E[0].status.counter = 1; Status.counter(st, A, E[0])');
  eq(ev('[A.shield, E[0].shield]'), [15, 0], '적의 반격에는 없다');
});

test('찢긴 군기: 아군 격앙마다 행동력 +5 (턴당 2번, 적은 제외). 공성추의 쇠머리: 행동력 40 이상 낸 카드에 뽑기 (턴당 1번)', () => {
  let ev = setup(['tornBanner']);
  ev('st.ap = 0; Status.apply(st, E[0], "rage", 1, E[0]); play("cheer", A, [B]); play("cheer", A, [A]); play("cheer", A, [B])');
  eq(ev('st.ap'), 10);
  ev = setup(['ramHead']);
  ev('filler(10); play("light"); var a = st.hand.length; st.ap = 100; play("heavy"); var b = st.hand.length; st.ap = 100; play("heavy")');
  eq(ev('[a, b, st.hand.length]'), [0, 1, 1]);
});

test('타다 남은 편지: 쓴 카드가 제외되면 체력 비율이 가장 낮은 아군 방어막 5 (턴당 3번). 부검의의 장갑: 디버프 2종 이상인 적에게 +15%', () => {
  let ev = setup(['burntLetters']);
  ev('B.hp = 50; play("zero"); var a = B.shield; play("gone"); play("zero", A, null, true)');
  eq(ev('[a, B.shield, A.shield]'), [0, 10, 0]);
  ev('play("gone"); play("gone")'); eq(ev('B.shield'), 15);
  ev = setup(['autopsyGloves']);
  ev('E[0].status = { poison: 1, rot: 1 }; E[1].status = { rot: 1 }');
  eq(ev('[hit(A, E[0]), hit(A, E[1]), hit(B, E[0])]'), [23, 20, 23]);
});

test('성벽의 파편: 방어막이 있는 대원의 피해 +15%. 못이 든 주머니: 공격 카드로 적 2명 이상이면 행동력 +10 (턴당 2번)', () => {
  let ev = setup(['wallShard']);
  ev('A.shield = 1'); eq(ev('[hit(A, E[0]), hit(B, E[0])]'), [23, 20]);
  ev = setup(['nailPouch']);
  ev('st.ap = 0; play("poke"); play("curseAll"); var a = st.ap; play("sweep"); play("sweep"); play("sweep")');
  eq(ev('[a, st.ap]'), [0, 20], '한 명만 때리거나 공격이 아니면 없다');
  ev = setup(['nailPouch'], 1);
  ev('st.ap = 0; play("sweep")'); eq(ev('st.ap'), 0, '적이 1명뿐이면 없다');
});

test('수혈 바늘: 카드로 다른 아군의 체력을 회복시키면 격앙 1턴 (턴당 1번). 자신·가득 찬 체력은 아니다', () => {
  const ev = setup(['bloodNeedle']);
  ev('A.hp = 50; play("mend", A, [A]); play("mend", A, [B])'); eq(ev('[A.status.rage, B.status.rage]'), [undefined, undefined]);
  ev('B.hp = 50; play("mend", A, [B]); A.hp = 50; play("mend", B, [A])'); eq(ev('[B.status.rage, A.status.rage]'), [1, undefined], '턴당 1번');
});

test('마르지 않는 우물: 아군이 건 디버프가 다른 적 1명에게도 (턴당 2번, 중독은 절반, 기절·적이 건 것은 제외), 다시 퍼지지 않는다', () => {
  let ev = setup(['plagueWell'], 2);
  ev('Status.apply(st, E[0], "weak", 3, A)'); eq(ev('[E[0].status.weak, E[1].status.weak]'), [3, 1]);
  ev('Status.apply(st, E[0], "poison", 5, A); Status.apply(st, E[0], "rot", 1, A)');
  eq(ev('[E[0].status.poison, E[1].status.poison, E[1].status.rot]'), [5, 2, undefined], '턴당 2번');
  ev = setup(['plagueWell'], 2);
  ev('Status.apply(st, E[0], "stun", 1, A); Status.apply(st, A, "weak", 1, E[0]); Status.apply(st, E[0], "brand", 1); Status.apply(st, E[0], "burn", 1, A)');
  eq(ev('[E[1].status.stun, B.status.weak, E[1].status.brand, E[1].status.burn, E[1].burnDmg]'), [undefined, undefined, undefined, 1, 4]);
  ev = setup(['plagueWell'], 1);
  ev('Status.apply(st, E[0], "weak", 1, A)'); eq(ev('[E[0].status.weak, st.rc.well]'), [1, undefined], '적이 1명이면 횟수도 쓰지 않는다');
});

test('새 유물 10종을 모두 들고 실제 카드로 싸워도 끝까지 이어진다', () => {
  const ev = load();
  ev(`var R = ["candleStub", "thornKnocker", "tornBanner", "ramHead", "burntLetters", "autopsyGloves", "wallShard", "nailPouch", "bloodNeedle", "plagueWell"], seen = {}, over = 0;
    var K = ESSENCE_GROUPS.common.concat(ESSENCE_GROUPS.act1, ESSENCE_GROUPS.act2);
    for (var s = 1; s <= 30; s++) {
      var r = Rng.make(s), al = ["a", "b", "c"].map(function (k) { return { key: k, name: k, essences: [Rng.pick(r, K), Rng.pick(r, K)].filter(function (x, i, l) { return l.indexOf(x) === i; }) }; });
      var st = Combat.begin({ seed: s, allies: al, relics: R, enemies: [{ key: "ghoul" }, { key: "graveKeeper" }, { key: "archer" }] });
      for (var t = 0; t < 40 && !st.over; t++) {
        for (var g = 0; g < 30 && !st.over; g++) {
          if (st.pending) { Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st))); continue; }
          var c = st.hand.find(function (x) { return !Combat.cannotPlay(st, x) && (!Combat.needsTarget(st, x) || Combat.targets(st, x).length) && !x.bad; });
          if (!c) break;
          var p = Combat.needsTarget(st, c) ? [Combat.targets(st, c)[0]] : undefined;
          if (!Combat.play(st, c.uid, p)) c.bad = true;
        }
        if (!st.over && !st.pending) Combat.endTurn(st);
      }
      st.events.forEach(function (e) { if (e.type === "relic") seen[e.key] = (seen[e.key] || 0) + 1; });
      if (st.over) over++;
    }`);
  eq(ev('over'), 30);
  ok(ev('R.filter(function (k) { return ["candleStub", "autopsyGloves", "wallShard"].indexOf(k) < 0; }).every(function (k) { return seen[k] > 0; })'), ev('JSON.stringify(seen)'));
});
