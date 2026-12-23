// 왕의 묘혈꾼 (구현 22번): 빈 관(끼워 넣기·세 번째 적 턴에 구울), 묘혈 → 매장(칸을 친다), 묻힘, 구덩이에서 끌어내기, 2페이즈
'use strict';
const { load, test, eq, ok } = require('../lib');

function setup(n, scale) {
  const ev = load();
  ev(`var st = Combat.begin({ seed: 5, allies: ${JSON.stringify([{ key: 'a', name: '갑' }, { key: 'b', name: '을' }, { key: 'c', name: '병' }].slice(0, n || 2))},
        enemies: GAME_ENEMIES.graveDigger.lineup.map(function (k) { return { key: k }; }), deck: [], scale: ${JSON.stringify(scale || null)} || undefined });
      var A = st.allies[0], B = st.allies[1], C = st.allies[2], E = st.enemies, D = E[2];
      function quiet() { st.enemies.forEach(function (e) { e.intent = null; e.intent2 = null; }); }
      function act(id) { D.intent = { act: id, target: null }; Combat.enemyActOne(st, D); }
      function card(fx, target) { GAME_CARDS.t = { name: '시험', type: 'skill', cost: 0, target: target || 'self', fx: fx };
        var c = { uid: st.nextUid++, id: 't', owner: A.uid }; st.hand.push(c); return c; }`);
  return ev;
}

test('시작 배치: 빈 관 1·2열, 묘혈꾼 3열. 관은 소환체, 체력 20, 3턴 뒤 열린다', () => {
  const ev = setup();
  eq(ev('E.map(function (e) { return [e.key, e.pos, e.summon || false, e.openIn || 0]; })'), [['coffin', 1, true, 3], ['coffin', 2, true, 3], ['graveDigger', 3, false, 0]]);
  eq(ev('Combat.targets(st, card([], "enemy12"))'), ev('[E[0].uid, E[1].uid]'), '기본 공격은 관부터');
});

test('빈 관: 세 번째 적 턴 시작에 열려 굶주린 구울이 된다 (최대 체력, 막 보정)', () => {
  const ev = setup(2, { hp: 1.12, atk: 1.3 });
  ev('quiet(); Combat.endTurn(st)');
  eq(ev('E[0].openIn'), 2);
  ev('quiet(); Combat.endTurn(st); quiet(); Combat.endTurn(st)');
  eq(ev('[E[0].key, E[0].hp, E[0].maxHp, E[0].atk, E[0].summon, E[0].pos]'), ['ghoul', 47, 47, 12, false, 1], '42×1.12, 9×1.3');
  ok(ev('st.events.some(function (e) { return e.type === "transform"; })'));
});

test('관 놓기: 1열에 끼워 넣고 다른 적은 1칸씩 뒤로. 칸이 가득 차면 흙 뿌리기', () => {
  const ev = setup();
  ev("act('coffin')");
  eq(ev('BattleState.living(st, "enemy").map(function (e) { return e.key + e.pos; })'), ['coffin1', 'coffin2', 'coffin3', 'graveDigger4']);
  eq(ev('BattleState.unitAt(st, "enemy", 1).openIn'), 3);
  eq(ev('Mon.resolve(st, D, Combat.act(D, "coffin")).id'), 'dirt');
});

test('묘혈 파기: 아군 칸 하나에 묘혈, 다음 행동은 매장. 묘혈이 있으면 대신 삽 휘두르기', () => {
  const ev = setup();
  ev("act('dig')");
  ok(ev('[1, 2].indexOf(Boss.get(D, "grave")) >= 0'));
  eq(ev('D.nextAct'), 'bury');
  eq(ev('Mon.resolve(st, D, Combat.act(D, "dig")).id'), 'swing');
});

test('매장: 대원이 아니라 칸을 친다. 자리를 바꾸면 다른 대원이 맞는다. 피해 32 + 묻힘 1턴, 묘혈은 사라진다', () => {
  const ev = setup();
  ev(`D.gimmick = { grave: 1 }; Pos.swap(st, A, B)`);
  ev("act('bury')");
  eq(ev('[A.hp, B.hp, B.status.buried, Boss.get(D, "grave")]'), [100, 68, 1, 0]);
});

test('매장: 칸이 비었으면 헛친다', () => {
  const ev = setup();
  ev(`D.gimmick = { grave: 3 }; Events.take(st)`);
  ev("act('bury')");
  eq(ev('[A.hp, B.hp, Boss.get(D, "grave")]'), [100, 100, 0]);
  ok(ev('st.events.some(function (e) { return e.type === "miss"; })'));
});

test('묻힘: 카드를 못 쓰고, 움직이지 않고, 적의 단일 대상 공격을 받지 않는다 (전체 공격은 받는다). 다음 아군 턴이 끝나면 풀린다', () => {
  const ev = setup();
  ev(`st.phase = 'enemy'; Status.apply(st, A, 'buried', 1); st.phase = 'player'`);
  eq(ev(`Combat.cannotPlay(st, card([]))`), ev('TEXT.battle.buriedCard'));
  eq(ev(`[Pos.swap(st, A, B), Pos.shift(st, A, 1, 1), A.pos]`), [false, 0, 1]);
  eq(ev(`[Combat.aimAlly(st, D).key, Combat.enemyTargets(st, D, { target: 'allyFront' })[0].key, Combat.enemyTargets(st, D, { target: 'allyAll' }).length]`), ['b', 'b', 2]);
  ev(`Status.apply(st, B, 'buried', 1)`);
  eq(ev('Combat.aimAlly(st, D) !== null'), true, '모두 묻힘이면 노릴 수 있다');
  ev(`delete B.status.buried; quiet(); Combat.endTurn(st)`);
  eq(ev('A.status.buried'), undefined);
});

test('끌어내기: 행동력 10, 묘혈 칸 대원과 옆 칸 대원의 자리를 바꾼다. 턴당 1번, 다음 턴에 다시 된다', () => {
  const ev = setup(3);
  ev(`st.ap = 40; D.gimmick = { grave: 2 }`);
  eq(ev('Boss.pullOptions(st)'), ev('[A.uid, C.uid]'));
  ok(ev('Boss.pullOut(st, C.uid)'));
  eq(ev('[st.ap, B.pos, C.pos]'), [30, 3, 2]);
  eq(ev('Boss.pullBlock(st)'), ev('TEXT.boss.pulledAlready'));
  eq(ev('Boss.pullOut(st, A.uid)'), false);
  ev(`quiet(); D.gimmick.grave = 2; Combat.endTurn(st); D.gimmick = { grave: 2 }`);
  eq(ev('Boss.pullBlock(st)'), null, '다음 턴');
});

test('끌어내기: 묘혈이 없거나, 행동력이 모자라거나, 묻힌 대원은 안 된다', () => {
  const ev = setup(3);
  eq(ev('Boss.pullBlock(st)'), ev('TEXT.boss.noGrave'));
  ev(`D.gimmick = { grave: 2 }; st.ap = 5`);
  eq(ev('Boss.pullBlock(st)'), ev('TEXT.battle.apShort(5)'));
  ev(`st.ap = 40; st.phase = 'enemy'; Status.apply(st, A, 'buried', 1); st.phase = 'player'`);
  eq(ev('Boss.pullOptions(st)'), ev('[C.uid]'), '묻힌 옆 칸 대원은 빠진다');
});

test('2페이즈 (50%): 남은 관이 모두 열리고, 묘혈꾼이 1열로 끼어들고, 격앙 3턴', () => {
  const ev = setup();
  ev(`Combat.damage(st, A, D, 125, 'phys', true)`);
  eq(ev('BattleState.living(st, "enemy").map(function (e) { return e.key + e.pos; })'), ['graveDigger1', 'ghoul2', 'ghoul3']);
  eq(ev('[D.phase, D.status.rage]'), [1, 3]);
});

test('2페이즈 매장은 옆 칸 대원에게도 피해 14 (묻힘 없음), 삽 내리찍기는 대원 1명 28 + 밀기', () => {
  const ev = setup(3);
  ev(`D.gimmick = { grave: 2 }`);
  ev("act('bury2')");
  eq(ev('[A.hp, B.hp, C.hp, B.status.buried, A.status.buried]'), [86, 68, 86, 1, undefined]);
  ev(`A.hp = 100; A.status.taunt = 1; delete B.status.buried`); // 도발로 갑을 노리게 한다 (도발 중 받는 피해 -20%). 묻힌 대원과는 자리를 바꾸지 않으므로 풀어 둔다
  ev("act('smash')");
  eq(ev('[A.hp, A.pos]'), [77, 2], '28.8 × 0.8 = 23');
});

test('묘혈꾼이 쓰러지면 승리, 관과 구울은 함께 사라진다', () => {
  const ev = setup();
  ev(`Combat.damage(st, A, D, 999, 'phys', true); Combat.result(st)`);
  eq(ev('[st.over, BattleState.living(st, "enemy").length]'), ['win', 0]);
});

test('묘혈꾼과 여러 시드로 무작위 전투 (끌어내기 포함): 오류 없이 끝나고 관 열림·매장·끌어내기가 일어난다', () => {
  const ev = load();
  const out = ev(`var seen = { transform: 0, bury: 0, pull: 0, phase: 0, win: 0, lose: 0 };
    for (var seed = 1; seed <= 30; seed++) {
      var st = Combat.begin({ seed: seed, allies: DEV_SETUPS.ess1.allies.slice(0, 2), enemies: Run.bossLineup ? GAME_ENEMIES.graveDigger.lineup.map(function (k) { return Run.scaled(k, 1, 'boss'); }) : [], scale: Run.scale(1, 'boss') });
      var r = Rng.make(seed * 11), guard = 0;
      while (!st.over && st.turn < 60 && guard++ < 3000) {
        if (st.pending) { Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st))); continue; }
        if (!Boss.pullBlock(st) && Rng.next(r) < 0.5) { Boss.pullOut(st, Rng.pick(r, Boss.pullOptions(st))); continue; }
        var can = st.hand.filter(function (c) { return !Combat.cannotPlay(st, c); });
        if (!can.length || Rng.next(r) < 0.1) { Combat.endTurn(st); continue; }
        var c = Rng.pick(r, can), picks = [];
        for (var i = 0; i < Combat.pickCount(st, c); i++) { var t = Combat.targets(st, c, picks).filter(function (id) { return picks.indexOf(id) < 0; }); picks.push(Rng.pick(r, t)); }
        if (!Combat.play(st, c.uid, picks.length ? picks : undefined)) throw new Error('못 씀 ' + c.id);
      }
      st.events.forEach(function (e) { if (e.type === 'transform') seen.transform++; if (e.type === 'enemy_act' && /^bury/.test(e.act)) seen.bury++; if (e.type === 'pull_out') seen.pull++; if (e.type === 'phase') seen.phase++; });
      if (st.over) seen[st.over]++;
    } seen`);
  ok(out.transform > 0 && out.bury > 0 && out.pull > 0 && out.phase > 0, JSON.stringify(out));
  eq(out.win + out.lose, 30, JSON.stringify(out));
});
