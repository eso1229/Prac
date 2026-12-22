// 재의 신부 (구현 23번): 서약(침묵·평화·순종·절제), 위반의 벌, 지킴, 면사포, 하객 부르기, 배신자의 벌, 3페이즈
'use strict';
const { load, test, eq, ok } = require('../lib');

function setup(n) {
  const ev = load();
  ev(`var st = Combat.begin({ seed: 5, allies: ${JSON.stringify([{ key: 'a', name: '갑' }, { key: 'b', name: '을' }, { key: 'c', name: '병' }].slice(0, n || 2))},
        enemies: GAME_ENEMIES.ashBride.lineup.map(function (k) { return { key: k }; }), deck: [] });
      var A = st.allies[0], B = st.allies[1], C = st.allies[2], E = st.enemies, R = E[1];
      st.ap = 100;
      function vows(list) { R.vows = list; R.vowTurn = { attack: 0, cost: 0, broke: 0 }; }
      function card(type, cost, fx, target, who) { var id = 't' + st.nextUid;
        GAME_CARDS[id] = { name: '시험', type: type, cost: cost, target: target || 'self', fx: fx || [{ op: 'shield', stat: 'def', k: 1 }], n: (target === 'allyN' ? 2 : 1) };
        var c = { uid: st.nextUid++, id: id, owner: (who || A).uid }; st.hand.push(c); return c; }
      function play(c, picks) { return Combat.play(st, c.uid, picks); }
      function act(id) { R.intent = { act: id, target: null }; Combat.enemyActOne(st, R); }`);
  return ev;
}

test('시작: 무덤지기 해골 1열, 신부 2열, 시체 사제 3열. 면사포 2스택, 첫 아군 턴에 서약 1개 공개', () => {
  const ev = setup();
  eq(ev('E.map(function (e) { return e.key + e.pos; })'), ['graveKeeper1', 'ashBride2', 'corpsePriest3']);
  eq(ev('[R.status.veil, R.vows.length]'), [2, 1]);
  ok(ev('st.events.some(function (e) { return e.type === "vow" && e.vows.length === 1; })'));
});

test('면사포: 스택당 받는 피해 10% 감소 (2스택 = 20%), 턴이 지나도 줄지 않는다', () => {
  const ev = setup();
  const f = '{ op: "dmg", kind: "phys", stat: "atk", k: 1 }';
  ev('A.atk = 20');
  eq(ev(`Fx.calc(A, R, ${f})`), 16);
  ev('Status.turnEnd(st, "enemy"); Status.turnEnd(st, "enemy")');
  eq(ev('R.status.veil'), 2);
});

test('침묵: 스킬 카드를 쓰면 위반. 카드는 그대로 발동하고, 그 대원이 마법 피해 8(방어막 무시), 면사포 +1', () => {
  const ev = setup();
  ev(`vows(["silence"]); A.shield = 30; play(card("skill", 10, [{ op: "shield", stat: "def", k: 1 }]))`);
  eq(ev('[A.hp, A.vowBreaks, R.status.veil, R.vowTurn.broke]'), [92, 1, 3, 1]);
  ok(ev('A.shield >= 30'), '방어막은 그대로이고 카드의 방어막도 들어갔다');
  ev(`play(card("defense", 10))`);
  eq(ev('[A.hp, A.vowBreaks]'), [92, 1], '방어 카드는 괜찮다');
});

test('평화: 공격 카드 첫 장은 괜찮고 두 번째부터 위반', () => {
  const ev = setup();
  ev(`vows(["peace"]); play(card("attack", 10, [{ op: "dmg", stat: "atk", k: 0.1 }], "enemyAll"))`);
  eq(ev('A.vowBreaks || 0'), 0);
  ev(`play(card("attack", 10, [{ op: "dmg", stat: "atk", k: 0.1 }], "enemyAll", B))`);
  eq(ev('[A.vowBreaks || 0, B.vowBreaks, B.hp]'), [0, 1, 92], '위반은 카드 주인');
});

test('절제: 이번 턴 비용 합이 40을 넘는 카드부터 위반 (비용 0은 괜찮다)', () => {
  const ev = setup();
  ev(`vows(["temper"]); play(card("defense", 30)); play(card("defense", 10))`);
  eq(ev('A.vowBreaks || 0'), 0, '합 40');
  ev(`play(card("defense", 0))`);
  eq(ev('A.vowBreaks || 0'), 0);
  ev(`play(card("defense", 10))`);
  eq(ev('A.vowBreaks'), 1, '합 50');
});

test('순종: 아군의 자리를 바꾸는 카드(자리 교환·후퇴)는 위반, 적을 미는 카드는 괜찮다', () => {
  const ev = setup();
  ev(`vows(["obey"]); play(card("attack", 10, [{ op: "dmg", stat: "atk", k: 0.1 }, { op: "push", n: 1 }], "enemy1"))`);
  eq(ev('A.vowBreaks || 0'), 0);
  ev(`play(card("skill", 10, [{ op: "push", n: 1 }], "self"))`);
  eq(ev('A.vowBreaks'), 1, '후퇴');
  ev(`play(card("skill", 0, [{ op: "swap" }], "allyN"), [A.uid, B.uid])`);
  eq(ev('A.vowBreaks'), 2, '자리 교환');
});

test('한 카드가 서약 둘을 어겨도 위반은 1번. 어기는 카드는 미리 알 수 있다 (Vow.breaksOf)', () => {
  const ev = setup();
  ev(`vows(["silence", "temper"]); var c = card("skill", 50)`);
  eq(ev('Vow.breaksOf(st, R, c)'), ['silence', 'temper']);
  ev('play(c)');
  eq(ev('[A.vowBreaks, A.hp, R.status.veil]'), [1, 92, 3]);
});

test('지킴: 아군 턴에 한 번도 어기지 않으면 면사포 -2, 신부의 방어막이 사라진다. 어겼으면 그대로', () => {
  const ev = setup();
  ev(`R.status.veil = 3; vows(["silence"]); R.shield = 20; Boss.allyTurnEnd(st)`);
  eq(ev('[R.status.veil, R.shield]'), [1, 0]);
  ev(`R.status.veil = 3; R.shield = 20; vows(["silence"]); play(card("skill", 0)); Boss.allyTurnEnd(st)`);
  eq(ev('[R.status.veil, R.shield]'), [4, 20]);
});

test('서약은 아군 턴마다 새로 공개되고, 바로 앞 서약은 다시 나오지 않는다', () => {
  const ev = setup();
  const list = ev(`var seen = [R.vows[0]];
    for (var i = 0; i < 12; i++) { st.enemies.forEach(function (e) { e.intent = null; e.intent2 = null; }); Combat.endTurn(st); if (st.over) break; seen.push(R.vows[0]); } seen`);
  ok(list.length > 5, JSON.stringify(list));
  ok(list.every(function (k, i) { return !i || k !== list[i - 1]; }), JSON.stringify(list));
});

test('하객 부르기: 쓰러진 하객을 최대 체력 30%로 맨 뒤에 (전투당 1번, 없으면 재의 입맞춤)', () => {
  const ev = setup();
  eq(ev('Mon.resolve(st, R, Combat.act(R, "guest")).id'), 'kiss', '쓰러진 하객이 없으면');
  ev(`Combat.damage(st, A, E[0], 999, "phys", true); act("guest")`);
  eq(ev('[E[0].hp, E[0].maxHp, E[0].pos, R.pos]'), [16, 55, 3, 1]);
  ev(`Combat.damage(st, A, E[0], 999, "phys", true)`);
  eq(ev('Mon.resolve(st, R, Combat.act(R, "guest")).id'), 'kiss', '한 번만');
});

test('재의 입맞춤: 마법 피해 12 + 화상 3턴. 부케 던지기: 아군 전원 6', () => {
  const ev = setup();
  ev('act("kiss")');
  ok(ev('[A, B].some(function (x) { return x.hp === 88 && x.status.burn === 3; })'));
  ev('A.hp = 100; B.hp = 100; act("bouquet")');
  eq(ev('[A.hp, B.hp]'), [94, 94]);
});

test('2페이즈(50%): 쓰러진 하객을 모두 되살리고 면사포 +1, 다음 턴부터 서약 2개', () => {
  const ev = setup();
  ev(`Combat.damage(st, A, E[0], 999, "phys", true); Combat.damage(st, A, E[2], 999, "phys", true)`);
  ev(`Combat.damage(st, A, R, 95, "phys", true)`);
  eq(ev('[R.phase, R.status.veil, BattleState.living(st, "enemy").length]'), [1, 3, 3]);
  ev(`st.enemies.forEach(function (e) { e.intent = null; }); var before = R.vows.slice(); Combat.endTurn(st)`);
  eq(ev('R.vows.length'), 2);
  ok(ev('R.vows.every(function (k) { return before.indexOf(k) < 0; })'));
});

test('배신자의 벌: 위반이 가장 많은 대원(동점이면 앞 칸)에게 마법 피해 18. 위반이 없으면 부케 던지기', () => {
  const ev = setup();
  eq(ev('Mon.resolve(st, R, Combat.act(R, "punish")).id'), 'bouquet');
  ev('A.vowBreaks = 1; B.vowBreaks = 1');
  eq(ev('Boss.mostBroken(st).uid'), ev('A.uid'));
  ev('B.vowBreaks = 2; act("punish")');
  eq(ev('[A.hp, B.hp]'), [100, 82]);
});

test('3페이즈(20%): 면사포가 모두 사라지고 다시 생기지 않는다, 서약이 끝난다, 한 턴에 행동 2개', () => {
  const ev = setup();
  ev(`Combat.damage(st, A, R, 150, "phys", true)`);
  eq(ev('[R.phase, R.status.veil || 0, R.vows.length, R.veilGone]'), [2, 0, 0, true]);
  ev('act("veil")');
  eq(ev('R.status.veil || 0'), 0, '면사포 고르기도 면사포를 못 만든다');
  ev(`play(card("skill", 0))`);
  eq(ev('A.vowBreaks || 0'), 0);
  ev(`st.enemies.forEach(function (e) { e.intent = null; }); Combat.endTurn(st)`);
  ok(ev('st.over || (R.intent && R.intent2 && R.intent.act !== R.intent2.act)'));
});

test('위반한 카드로 페이즈가 바뀌어 서약이 끝나면 벌은 없다', () => {
  const ev = setup();
  ev(`vows(["silence"]); R.hp = 40; play(card("skill", 0, [{ op: "dmg", stat: "atk", k: 3 }], "enemyAny"), [R.uid])`);
  ok(ev('R.phase === 2'), '3페이즈');
  eq(ev('A.vowBreaks || 0'), 0);
});

test('재의 신부와 여러 시드로 무작위 전투: 오류 없이 끝나고 위반·지킴·페이즈가 일어난다', () => {
  const ev = load();
  const out = ev(`var seen = { brk: 0, kept: 0, phase: 0, guest: 0, punish: 0, win: 0, lose: 0, turns: 0 };
    for (var seed = 1; seed <= 30; seed++) {
      var st = Combat.begin({ seed: seed, allies: DEV_SETUPS.ess1.allies.slice(0, 2), enemies: GAME_ENEMIES.ashBride.lineup.map(function (k) { return Run.scaled(k, 1, 'boss'); }), scale: Run.scale(1, 'boss') });
      var r = Rng.make(seed * 13), guard = 0;
      while (!st.over && st.turn < 60 && guard++ < 3000) {
        if (st.pending) { Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st))); continue; }
        var can = st.hand.filter(function (c) { return !Combat.cannotPlay(st, c); });
        var safe = can.filter(function (c) { return !Vow.breaks(st, c); });
        if (safe.length && Rng.next(r) < 0.85) can = safe; // 대체로 서약을 지키려 한다
        if (!can.length || Rng.next(r) < 0.1) { Combat.endTurn(st); continue; }
        var c = Rng.pick(r, can), picks = [];
        for (var i = 0; i < Combat.pickCount(st, c); i++) { var t = Combat.targets(st, c, picks).filter(function (id) { return picks.indexOf(id) < 0; }); picks.push(Rng.pick(r, t)); }
        if (!Combat.play(st, c.uid, picks.length ? picks : undefined)) throw new Error('못 씀 ' + c.id);
      }
      st.events.forEach(function (e) { if (e.type === 'vow_break') seen.brk++; if (e.type === 'vow_kept') seen.kept++; if (e.type === 'phase') seen.phase++;
        if (e.type === 'enemy_act' && e.act === 'guest') seen.guest++; if (e.type === 'enemy_act' && e.act === 'punish') seen.punish++; });
      if (st.over) seen[st.over]++;
      seen.turns += st.turn;
    } seen`);
  ok(out.brk > 0 && out.kept > 0 && out.phase > 0, JSON.stringify(out));
  eq(out.win + out.lose, 30, JSON.stringify(out));
});
