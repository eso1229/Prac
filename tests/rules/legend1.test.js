// 공용 정수 레전더리 4개 (구현 35번): 특성과 카드 (content/essences-list-3.md·-7.md)
'use strict';
const { load, test, eq, ok } = require('../lib');

// 아군: 기본 스탯(체력 100, ATK·DEF·MAG 10). 적: 자루(체력 1000, 스탯 0), 때리는 적(1열 공격 ATK 10)
function setup(essA, essB, enemies, extra) {
  const ev = load();
  ev(`GAME_ENEMIES.bag = { name: '자루', hp: 1000, acts: [{ id: 'idle', name: '가만히', w: 1, target: 'self', fx: [] }] };
      GAME_ENEMIES.duo = { name: '둘', hp: 1000, atk: 10, acts: [{ id: 'a1', name: '하나', w: 1, target: 'self', fx: [] }, { id: 'a2', name: '둘', w: 1, target: 'self', fx: [] }, { id: 'big', name: '큰 것', w: 0, target: 'self', telegraph: true, fx: [] }] };
      GAME_ENEMIES.hitter = { name: '때리는 적', hp: 1000, atk: 10, acts: [{ id: 'hit', name: '때리기', w: 1, target: 'allyFront', fx: [{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1 }] }] };
      var st = Combat.begin(Object.assign({ seed: 7, allies: [{ key: 'a', name: '갑', essences: ${JSON.stringify(essA || [])} }, { key: 'b', name: '을', essences: ${JSON.stringify(essB || [])} }],
        enemies: ${JSON.stringify((enemies || ['bag', 'bag', 'bag']).map(k => ({ key: k })))}, deck: [] }, ${JSON.stringify(extra || {})}));
      st.ap = 100; st.hand = []; st.deck = []; st.discard = [];
      var A = st.allies[0], B = st.allies[1], E = st.enemies;
      function give(id, who, temp) { var c = { uid: st.nextUid++, id: id, owner: (who || A).uid }; if (temp) c.temp = true; st.hand.push(c); return c; }
      function play(id, who, picks) { var c = give(id, who); return Combat.play(st, c.uid, picks === undefined ? undefined : picks.map(function (u) { return u.uid; })); }
      function filler(n, id) { for (var i = 0; i < n; i++) st.deck.push({ uid: st.nextUid++, id: id || 'basicAttack', owner: A.uid }); }
      function enemyHit(e) { e.intent = { act: Combat.acts(e)[0].id, target: null }; Combat.enemyActOne(st, e); }`);
  return ev;
}
const ALL = ['oldCommander', 'ashProphet', 'timeThief', 'atoningSaint'];

test('공용 레전더리 정수 4개: 레전더리 등급, 카드 5장씩, 카드 글·대상 이름이 모두 있다. 공용 풀 42종', () => {
  const ev = load();
  eq(ev('ESSENCE_GROUPS.legend1'), ALL);
  ok(ev(`${JSON.stringify(ALL)}.every(function (k) { var d = GAME_ESSENCES[k]; return d.grade === 'legend' && !!d.trait.name && ESSENCE_GROUPS.common.indexOf(k) >= 0; })`));
  eq(ev('ESSENCE_GROUPS.common.length'), 42);
  eq(ev(`${JSON.stringify(ALL)}.map(function (k) { return GAME_ESSENCES[k].cards.reduce(function (n, c) { return n + c.n; }, 0); })`), [5, 5, 5, 5]);
  const miss = ev(`var miss = [], ids = [];
    ${JSON.stringify(ALL)}.forEach(function (k) { GAME_ESSENCES[k].cards.forEach(function (c) { ids.push(c.id); }); });
    ids.forEach(function (id) { var d = GAME_CARDS[id];
      if (!d) { miss.push(id); return; }
      if (TEXT.target[d.target] === undefined) miss.push(id + ' 대상 ' + d.target);
      d.fx.forEach(function (f) { if (!TEXT.fx[f.op]) miss.push(id + ' ' + f.op); }); }); miss`);
  eq(miss, []);
});

test('모든 카드를 쓸 수 있고 행동력이 비용만큼 준다 (행동력을 주는 카드 제외)', () => {
  const ev = load();
  const bad = ev(`var bad = [];
    ${JSON.stringify(ALL)}.forEach(function (k) { GAME_ESSENCES[k].cards.forEach(function (c) {
      var st = Combat.begin({ seed: 3, allies: [{ key: 'a', name: '갑', essences: [k] }, { key: 'b', name: '을' }], enemies: [{ key: 'graveKeeper' }, { key: 'ghoul' }], deck: [] });
      st.ap = 60; var A = st.allies[0], B = st.allies[1]; st.hand = []; st.deck = [{ uid: st.nextUid++, id: 'basicAttack', owner: A.uid }, { uid: st.nextUid++, id: 'basicDefense', owner: A.uid }];
      st.discard = [{ uid: st.nextUid++, id: 'basicAttack', owner: B.uid }, { uid: st.nextUid++, id: 'basicDefense', owner: B.uid }];
      var card = { uid: st.nextUid++, id: c.id, owner: A.uid }; st.hand.push(card); st.hand.push({ uid: st.nextUid++, id: 'basicAttack', owner: A.uid });
      var picks = []; for (var i = 0; i < Combat.pickCount(st, card); i++) picks.push(Combat.targets(st, card, picks).filter(function (id) { return picks.indexOf(id) < 0; })[0]);
      var before = st.ap, okk = Combat.play(st, card.uid, picks.length ? picks : undefined);
      while (st.pending) Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st)));
      if (!okk) bad.push(c.id + ' 못 씀: ' + Combat.cannotPlay(st, card));
      else if (before - st.ap !== GAME_CARDS[c.id].cost && ['stolenBreath', 'lastOrder'].indexOf(c.id) < 0) bad.push(c.id + ' 비용 ' + (before - st.ap));
    }); }); bad`);
  eq(bad, []);
});

test('옛 기사단장: 살아 있으면 턴 행동력 +10 (40 → 50). 진격 명령 격앙 2, 군기 전원 15, 기사단의 검 20 (격앙이면 25), 마지막 명령 = 행동력 100 (일회용)', () => {
  const ev = setup(['oldCommander']);
  ev('st.ap = 0; Combat.endTurn(st)'); eq(ev('st.ap'), 50);
  ev('A.hp = 0; st.ap = 0; Combat.endTurn(st); A.hp = 100'); eq(ev('st.ap'), 40, '쓰러지면 +10 없음');
  ev('st.ap = 100; play("advanceOrder"); play("warBanner")'); eq(ev('[A.status.rage, B.status.rage, A.shield, B.shield]'), [2, 2, 15, 15]);
  ev('play("knightSword", A, [E[0]])'); eq(ev('1000 - E[0].hp'), 25, '20 + 격앙 25%');
  ev('st.ap = 5; play("lastOrder")'); eq(ev('[st.ap, st.exile.some(function (c) { return c.id === "lastOrder"; })]'), [100, true]);
});

test('재의 예언자: 턴 시작 손패 6장. 예지 = 덱 위 3장 중 1장을 손패로, 나머지 2장은 덱 맨 아래로. 재의 비 24 + 약화, 되감기 = 버림 더미 2장을 손패로', () => {
  const ev = setup(['ashProphet']);
  ev('filler(20); Combat.endTurn(st)'); eq(ev('st.hand.length'), 6);
  ev('st.hand = []; st.ap = 100; st.deck = []; ["basicAttack", "basicDefense", "knightSword", "judgment", "meteor"].forEach(function (id) { st.deck.push({ uid: st.nextUid++, id: id, owner: A.uid }); }); play("foresight")');
  eq(ev('[st.pending.kind, st.pending.options.map(function (id) { return st.deck.find(function (c) { return c.uid === id; }).id; })]'), ['foresee', ['meteor', 'judgment', 'knightSword']]);
  ev('Piles.choose(st, [st.pending.options[1]])');
  eq(ev('[st.hand.map(function (c) { return c.id; }), st.deck.map(function (c) { return c.id; })]'), [['judgment'], ['knightSword', 'meteor', 'basicAttack', 'basicDefense']]);
  ev('play("ashRain")'); eq(ev('[1000 - E[1].hp, E[1].status.weak]'), [24, 1]);
  ev('st.hand = []; st.discard = []; filler(0); var d1 = { uid: 701, id: "judgment", owner: A.uid }, d2 = { uid: 702, id: "meteor", owner: A.uid }; st.discard.push(d1, d2); play("rewind")');
  ev('Piles.choose(st, [701, 702])'); eq(ev('[st.hand.length, st.discard.length]'), [2, 0]);
});

test('운명 비틀기: 적의 공개된 행동을 다른 행동으로. 예고형·확정 연계 행동은 바뀌지 않는다', () => {
  const ev = setup(['ashProphet'], [], ['duo', 'duo']);
  ev('E[0].intent = { act: "a1", target: null }; play("fateTwist", A, [E[0]])'); eq(ev('E[0].intent.act'), 'a2');
  ev('E[1].intent = { act: "big", target: null }; play("fateTwist", A, [E[1]])'); eq(ev('E[1].intent.act'), 'big');
  ev('E[0].intent = { act: "a1", target: null, chain: true }; play("fateTwist", A, [E[0]])'); eq(ev('E[0].intent.act'), 'a1');
});

test('시간 도둑: 행동력이 모자라도 최대 30까지 빚. 빚이 남은 채 턴을 끝내면 탈진 1턴 (다음 턴 20 - 빚). 훔친 숨, 모래 뒤집기, 시간의 칼날, 멈춘 순간, 되돌림', () => {
  const ev = setup(['timeThief']);
  ev('st.ap = 10; play("judgment", A, [E[0]])'); eq(ev('st.ap'), -30);
  eq(ev('Combat.cannotPlay(st, give("basicAttack"))'), ev('TEXT.battle.apShort(10)'));
  ev('st.hand = []; filler(10); Combat.endTurn(st)'); eq(ev('[st.ap, A.status.exhaust]'), [-10, 1]);
  ev('st.ap = 0; Combat.endTurn(st)'); eq(ev('[st.ap, A.status.exhaust || 0]'), [40, 0], '탈진은 한 턴');
  ev('st.hand = []; st.ap = 0; play("stolenBreath")'); eq(ev('[st.ap, st.handDebt]'), [20, 1]);
  ev('st.ap = 100; var b = give("basicAttack"); Combat.play(st, b.uid, [E[1].uid]); st.discard.push({ uid: 990, id: "meteor", owner: A.uid }); play("sandFlip")');
  eq(ev('st.pending.options.indexOf(990) < 0 && st.pending.options.indexOf(b.uid) >= 0'), true, '이번 턴 쓴 카드만 (버림 더미의 다른 카드는 아니다)');
  ev('Piles.choose(st, [b.uid])'); eq(ev('st.hand.indexOf(b) >= 0'), true);
  ev('var h = E[0].hp; play("timeBlade", A, [E[0]])'); eq(ev('h - E[0].hp'), 25 + 4 * 3, '이번 턴 이미 쓴 카드 3장 (훔친 숨·기본 공격·모래 뒤집기)');
  ev('play("stoppedMoment", A, [E[1]])'); eq(ev('[E[1].status.stun, st.exile.some(function (c) { return c.id === "stoppedMoment"; })]'), [1, true]);
  ev('filler(2); B.status.exhaust = 2; B.status.fracture = 1; var n = st.hand.length; play("turnBack", A, [B])'); eq(ev('[B.status.exhaust || 0, B.status.fracture, st.hand.length - n]'), [0, 1, 1]);
});

test('짐꾼이 있으면 빚의 탈진이 막힌다 (든든한 등), 시간 도둑이 쓰러지면 빚을 낼 수 없다', () => {
  const ev = setup(['timeThief'], ['porter']);
  ev('st.ap = 0; play("knightSword", A, [E[0]]); filler(10); Combat.endTurn(st)'); eq(ev('[st.ap, A.status.exhaust || 0]'), [20, 0]);
  ev('A.hp = 0; st.ap = 0'); eq(ev('Combat.cannotPlay(st, give("basicAttack", B))'), ev('TEXT.battle.apShort(10)'));
});

test('대속의 성인: 다른 아군이 쓰러질 피해를 받으면 성인이 15 희생, 그 아군은 체력 1 (전투당 2번, 성인 체력이 15 이하면 안 된다). 손을 얹다·수호의 빛·짐을 지다·성인의 행진·마지막 기적', () => {
  const ev = setup([], ['atoningSaint'], ['hitter']);
  ev('A.hp = 5; enemyHit(E[0])'); eq(ev('[A.hp, B.hp, B.atoneN]'), [1, 85, 1]);
  ev('enemyHit(E[0])'); eq(ev('[A.hp, B.hp]'), [1, 70]);
  ev('enemyHit(E[0])'); eq(ev('[A.hp, B.hp]'), [0, 70], '세 번째는 막지 못한다');
  const ev2 = setup([], ['atoningSaint'], ['hitter']);
  ev2('A.hp = 5; B.hp = 15; enemyHit(E[0])'); eq(ev2('[A.hp, B.hp]'), [0, 15], '성인 체력이 희생량 이하');
  ev2('B.hp = 50; play("layHands", B, [B])'); eq(ev2('[B.hp, B.status.regen]'), [68, 2]);
  const ev3 = setup(['atoningSaint'], [], ['bag']);
  ev3('play("guardLight")'); eq(ev3('[A.status.ward, B.status.ward, A.shield, B.shield]'), [2, 2, 6, 6]);
  ev3('A.status = {}; B.status = { weak: 2, exhaust: 1 }; Status.apply(st, B, "burn", 2, A); play("bearBurden", A, [B])');
  eq(ev3('[Status.debuffs(B).length, A.status.weak, A.status.exhaust, A.status.burn, A.burnDmg]'), [0, 2, 1, 2, 4]);
  ev3('A.status = {}; play("saintsMarch")'); eq(ev3('[A.status.rage, B.status.regen]'), [2, 2]);
  ev3('A.hp = 50; B.hp = 50; play("lastMiracle")'); eq(ev3('[A.hp, B.hp]'), [70, 70]);
  eq(ev3('Trait.best([{ hp: 1, essences: ["atoningSaint"] }], "care")'), 0.12);
});

test('공용 레전더리 정수 시험 파티로 여러 시드 전투: 무작위로 써도 오류 없이 끝나고 카드가 사라지지 않는다', () => {
  const ev = load();
  const out = ev(`var seen = { win: 0, total: [], size: 0, debt: 0, choose: 0 };
    for (var seed = 1; seed <= 30; seed++) {
      var S = DEV_SETUPS.legend1, st = Combat.begin({ seed: seed, allies: S.allies, enemies: S.enemies });
      seen.size = st.deck.length + st.hand.length;
      var r = Rng.make(seed * 29), guard = 0;
      while (!st.over && st.turn < 40 && guard++ < 2000) {
        if (st.pending) { seen.choose++; Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st))); continue; }
        var can = st.hand.filter(function (c) { return !Combat.cannotPlay(st, c); });
        if (!can.length || Rng.next(r) < 0.1) { Combat.endTurn(st); continue; }
        var c = Rng.pick(r, can), picks = [];
        for (var i = 0; i < Combat.pickCount(st, c); i++) { var t = Combat.targets(st, c, picks).filter(function (id) { return picks.indexOf(id) < 0; }); picks.push(Rng.pick(r, t)); }
        if (!Combat.play(st, c.uid, picks.length ? picks : undefined)) throw new Error('못 씀 ' + c.id);
      }
      st.events.forEach(function (e) { if (e.type === 'debt') seen.debt++; });
      if (st.over === 'win') seen.win++;
      var all = st.deck.concat(st.hand, st.discard, st.exile, st.playing ? [st.playing] : []);
      seen.total.push(all.filter(function (c) { return !c.temp; }).length);
    } seen`);
  out.total.forEach(n => eq(n, out.size, '카드가 사라지거나 늘지 않는다'));
  ok(out.debt > 0 && out.choose > 0, JSON.stringify(Object.assign({}, out, { total: 0 })));
  ok(out.win > 0, '이기는 판이 있다');
});
