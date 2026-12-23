// 피해 미리보기가 실제와 같은가 (2026-12-23): 카드 쓰기와 미리보기가 Combat.lay를 함께 쓴다
'use strict';
const { load, test, eq, ok } = require('../lib');

test('미리보기: 호위·질풍처럼 한 명을 노리는 공격에만 듣는 적 능력도 반영한다', () => {
  const ev = load();
  const go = (enemies, i) => {
    ev(`var st = Combat.begin({ seed: 2, allies: [{ key: 'a', atk: 20 }], enemies: ${JSON.stringify(enemies.map(key => ({ key })))}, deck: [] });
        GAME_CARDS.tHit = { name: '찌르기', type: 'attack', cost: 0, target: 'enemyAny', fx: [{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1 }] };
        var c = { uid: 990, id: 'tHit', owner: st.allies[0].uid }; st.hand = [c]; var E = st.enemies[${i}], before = JSON.stringify(st), p = Combat.preview(st, 990, [E.uid])[E.uid].hp, same = JSON.stringify(st) === before;`);
    ok(ev('same'), '미리보기는 전투를 바꾸지 않는다');
    return ev('[p, (Combat.play(st, 990, [E.uid]), E.maxHp - E.hp)]');
  };
  eq(go(['cryptKnight', 'choirWraith'], 1), [10, 10], '호위');
  const r = go(['wraithRider'], 0);
  eq(r[0], r[1], '질풍');
  ok(r[0] < 20, '질풍이 줄인다 ' + r);
});

test('미리보기: 정수·장비를 섞은 전투 150판에서 적이 받는 피해가 실제와 99% 넘게 같다', () => {
  const ev = load();
  const r = ev(`(function () {
    var rng = Rng.make(77), R = function (n) { return Math.floor(Rng.next(rng) * n); }, pick = function (a) { return a[R(a.length)]; }, real = function (k) { return !/^(dev|temp)/.test(k); };
    var ESS = Object.keys(GAME_ESSENCES).filter(real), GEAR = Object.keys(GAME_EQUIPMENT).filter(real), EN = Object.keys(GAME_ENEMIES).filter(function (k) { return real(k) && !GAME_ENEMIES[k].lineup && !GAME_ENEMIES[k].boss; }), n = 0, bad = {}, badN = 0;
    for (var b = 0; b < 150; b++) {
      Run.create(1 + R(1e6)); var P = run.party;
      P.members.forEach(function (m) { for (var i = 0; i < 4; i++) Party.equipNew(P, m.key, pick(ESS)); for (i = 0; i < 2; i++) if (Gear.gain(P, pick(GEAR), 3)) Gear.equip(P, m.key, P.gear.length - 1); });
      var st = Combat.begin({ seed: 1 + R(1e6), allies: Party.battleAllies(P), enemies: [pick(EN), pick(EN), pick(EN)].map(function (k) { return { key: k }; }), food: 9 });
      for (var t = 0; t < 8 && !st.over; t++) {
        for (var g = 0; g < 12 && !st.over; g++) {
          var can = st.hand.filter(function (c) { return !Combat.cannotPlay(st, c); }); if (!can.length) break;
          var c = pick(can), type = Combat.spec(st, c).type, pk = [], id = c.id;
          for (var i = Combat.pickCount(st, c); i > 0; i--) { var L = Combat.targets(st, c, pk).filter(function (x) { return pk.indexOf(x) < 0; }); if (L.length) pk.push(pick(L)); }
          var p = Combat.preview(st, c.uid, pk); Events.take(st);
          if (!Combat.play(st, c.uid, pk)) { st.hand.splice(st.hand.indexOf(c), 1); continue; }
          var got = {}; Events.take(st).forEach(function (e) { if (e.type === 'damage') got[e.unit] = (got[e.unit] || 0) + e.hp + e.blocked; });
          if (type !== 'enemyRandom' && !st.pending && st.phase === 'player' && GAME_CARDS[id].fx.every(function (f) { return f.op !== 'endTurn'; })) { n++; if (st.enemies.some(function (u) { var q = p[u.uid] || { hp: 0, blocked: 0 }; return (got[u.uid] || 0) !== q.hp + q.blocked; })) { badN++; bad[id] = (bad[id] || 0) + 1; } }
          while (st.pending) Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st)));
          Combat.result(st);
        }
        if (!st.over) { Combat.endTurn(st); while (st.pending) Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st))); Combat.result(st); }
        Events.take(st);
      }
    }
    return { n: n, badN: badN, bad: bad };
  })()`);
  ok(r.n > 1500 && r.badN / r.n < 0.01, JSON.stringify(r));
});
