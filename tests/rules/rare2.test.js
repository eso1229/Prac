// 공용 정수 희귀 2차 7개 (구현 33번): 방어·버프·유틸 특성과 카드 (content/essences-list-3.md·-7.md·-8.md)
'use strict';
const { load, test, eq, ok } = require('../lib');

// 아군: 기본 스탯(체력 100, ATK·DEF·MAG 10). 적: 자루(체력 1000, 스탯 0), 때리는 적(1열 공격 ATK 10)
function setup(essA, essB, enemies, extra) {
  const ev = load();
  ev(`GAME_ENEMIES.bag = { name: '자루', hp: 1000, acts: [{ id: 'idle', name: '가만히', w: 1, target: 'self', fx: [] }] };
      GAME_ENEMIES.hitter = { name: '때리는 적', hp: 1000, atk: 10, acts: [{ id: 'hit', name: '때리기', w: 1, target: 'allyFront', fx: [{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1 }] }] };
      var st = Combat.begin(Object.assign({ seed: 7, allies: [{ key: 'a', name: '갑', essences: ${JSON.stringify(essA || [])} }, { key: 'b', name: '을', essences: ${JSON.stringify(essB || [])} }],
        enemies: ${JSON.stringify((enemies || ['bag', 'bag', 'bag']).map(k => ({ key: k })))}, deck: [] }, ${JSON.stringify(extra || {})}));
      st.ap = 100; st.hand = []; st.deck = []; st.discard = [];
      var A = st.allies[0], B = st.allies[1], E = st.enemies;
      function give(id, who, temp) { var c = { uid: st.nextUid++, id: id, owner: (who || A).uid }; if (temp) c.temp = true; st.hand.push(c); return c; }
      function play(id, who, picks) { var c = give(id, who); return Combat.play(st, c.uid, picks === undefined ? undefined : picks.map(function (u) { return u.uid; })); }
      function filler(n, id) { for (var i = 0; i < n; i++) st.deck.push({ uid: st.nextUid++, id: id || 'basicAttack', owner: A.uid }); }
      function enemyHit(e) { e.intent = { act: Combat.acts(e)[0].id, target: null }; Combat.enemyActOne(st, e); }
      function text(id, who) { var o = who || A; return GAME_CARDS[id].fx.map(function (f) {
        var v = f.op === 'status' ? Fx.statusAmount(o, f) : (f.stat || f.fromShield) ? Fx.calc(o, null, f) : f.n; return TEXT.fx[f.op](v, f, o); }).join(', '); }`);
  return ev;
}
const ALL = ['shieldKnight', 'alchemist', 'giant', 'warSmith', 'drummer', 'silentMonk', 'moneyChanger'];

test('공용 희귀 정수 2차 7개: 희귀 등급, 카드 데이터·카드 글·대상 이름이 모두 있다. 공용 풀 27종 이상', () => {
  const ev = load();
  eq(ev('ESSENCE_GROUPS.rare2'), ALL);
  ok(ev(`${JSON.stringify(ALL)}.every(function (k) { var d = GAME_ESSENCES[k]; return d.grade === 'rare' && !!d.trait.name && ESSENCE_GROUPS.common.indexOf(k) >= 0; })`));
  ok(ev('ESSENCE_GROUPS.common.length') >= 27);
  eq(ev(`${JSON.stringify(ALL)}.map(function (k) { return GAME_ESSENCES[k].cards.reduce(function (n, c) { return n + c.n; }, 0); })`), [4, 4, 4, 4, 4, 3, 4]);
  const miss = ev(`var miss = [], ids = [];
    ${JSON.stringify(ALL)}.forEach(function (k) { GAME_ESSENCES[k].cards.forEach(function (c) { ids.push(c.id); }); });
    ids.concat(['potionVital', 'potionAwaken', 'potionCatalyst']).forEach(function (id) { var d = GAME_CARDS[id];
      if (!d) { miss.push(id); return; }
      if (TEXT.target[d.target] === undefined) miss.push(id + ' 대상 ' + d.target);
      d.fx.concat(d.onDrawn || []).forEach(function (f) { if (!TEXT.fx[f.op]) miss.push(id + ' ' + f.op); }); }); miss`);
  eq(miss, []);
});

test('모든 카드를 쓸 수 있고 행동력이 비용만큼 준다 (금화 뿌리기는 골드가 있을 때)', () => {
  const ev = load();
  const bad = ev(`var bad = [];
    ${JSON.stringify(ALL)}.forEach(function (k) { GAME_ESSENCES[k].cards.forEach(function (c) {
      var st = Combat.begin({ seed: 3, allies: [{ key: 'a', name: '갑', essences: [k] }, { key: 'b', name: '을' }], enemies: [{ key: 'graveKeeper' }, { key: 'ghoul' }], deck: [], gold: 50 });
      st.ap = 60; var A = st.allies[0]; st.hand = [];
      var card = { uid: st.nextUid++, id: c.id, owner: A.uid }; st.hand.push(card); st.hand.push({ uid: st.nextUid++, id: 'basicAttack', owner: A.uid });
      var picks = []; for (var i = 0; i < Combat.pickCount(st, card); i++) picks.push(Combat.targets(st, card, picks)[0]);
      var before = st.ap, turn = st.turn, okk = Combat.play(st, card.uid, picks.length ? picks : undefined);
      if (st.pending) Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st)));
      if (!okk) bad.push(c.id + ' 못 씀: ' + Combat.cannotPlay(st, card));
      else if (before - st.ap !== GAME_CARDS[c.id].cost && ['scatterCoins', 'distill', 'meditate'].indexOf(c.id) < 0) bad.push(c.id + ' 비용 ' + (before - st.ap));
    }); }); bad`);
  eq(bad, []);
});

test('방패 기사: 다른 아군에게 막아서기 15 → 자신도 7, 자신에게는 15만. 방패 돌진 = 내 방어막만큼 (최대 30), 방어막은 남는다. 굳건함 반격 2·수호 2', () => {
  const ev = setup(['shieldKnight']);
  ev('play("stepIn", A, [B])'); eq(ev('[B.shield, A.shield]'), [15, 7]);
  ev('play("stepIn", A, [A])'); eq(ev('A.shield'), 22);
  eq(ev('text("shieldCharge")'), '물리 피해 22 (내 방어막만큼, 최대 30)');
  ev('play("shieldCharge", A, [E[0]])'); eq(ev('[E[0].hp, A.shield]'), [978, 22]);
  ev('A.shield = 50; play("shieldCharge", A, [E[0]])'); eq(ev('E[0].hp'), 948);
  ev('play("steadfast")'); eq(ev('[A.status.counter, A.status.ward]'), [2, 2]);
  ev('play("stepIn", B, [A])'); eq(ev('B.shield'), 15, '특성이 없는 대원은 나누지 않는다');
});

test('연금술사: 물약 조제 = 임시 물약 1장 (연금술사가 만들면 비용 0, 다른 대원의 임시 카드는 원래 비용). 물약 3종, 산성 플라스크, 증류', () => {
  const ev = setup(['alchemist']);
  ev('play("brewPotion")');
  ok(ev('st.hand.length === 1 && st.hand[0].temp && ["potionVital", "potionAwaken", "potionCatalyst"].indexOf(st.hand[0].id) >= 0'));
  eq(ev('Combat.cost(st, st.hand[0])'), 0);
  eq(ev('Combat.cost(st, give("potionAwaken", B, true))'), 10, '다른 대원의 임시 카드');
  ev('st.hand = []; A.hp = 50; var ap0 = st.ap; Combat.play(st, give("potionVital", A, true).uid, [A.uid])'); eq(ev('[A.hp, st.ap]'), [62, ev('ap0')]);
  ev('st.ap = 50; Combat.play(st, give("potionAwaken", A, true).uid)'); eq(ev('st.ap'), 65);
  ev('filler(3); Combat.play(st, give("potionCatalyst", A, true).uid)'); eq(ev('st.hand.length'), 2);
  ev('play("acidFlask", A, [E[1]])'); eq(ev('[E[1].hp, E[1].status.rot]'), [988, 2]);
  ev('st.hand = []; st.ap = 10; var hb = give("heavyBlow"); play("distill")'); eq(ev('st.pending && st.pending.kind'), 'discard');
  ev('Piles.choose(st, [hb.uid])'); eq(ev('[st.ap, st.discard.indexOf(hb) >= 0]'), [30, true], '비용 40의 절반 +20');
  ev('st.ap = 0; var a = give("heavyBlow"); var b2 = give("chainLightning"); GAME_CARDS.big = { name: "큰", type: "attack", cost: 90, target: "none", fx: [] }; var big = give("big"); play("distill"); Piles.choose(st, [big.uid])');
  eq(ev('st.ap'), 35, '최대 +35');
});

test('거한: 장착하면 최대 체력·체력 +15% (제거하면 빠진다), 재생 중 받는 피해 -10%, 버티는 몸·몸으로 막기(DEF 10 + 최대 체력 5%)·육탄 돌진(최대 체력 25% + 밀기)', () => {
  const ev = setup(['giant'], [], ['hitter', 'bag']);
  ev(`var p = Party.create(1), m = p.members[0]; m.hp = 80; Party.gain(p, 'giant'); Party.equip(p, m.key, 0)`);
  eq(ev('[m.hp, m.maxHp]'), [95, 115]);
  ev('Party.removeEssence(p, m.key, 0)'); eq(ev('[m.hp, m.maxHp]'), [95, 100]);
  ev('enemyHit(E[0])'); eq(ev('A.hp'), 90);
  ev('play("endureBody")'); eq(ev('[A.status.regen, A.status.taunt]'), [3, 1]);
  ev('enemyHit(E[0])'); eq(ev('A.hp'), 83, '재생 -10% + 도발 -20% = 10 → 7');
  ev('delete A.status.taunt; enemyHit(E[0])'); eq(ev('A.hp'), 74, '재생만 -10% = 9');
  ev('play("bodyBlock", A, [B])'); eq(ev('B.shield'), 15);
  ev('var bag = E[1]; play("bodySlam", A, [E[0]])'); ok(ev('E.find(function (e) { return e.key === "hitter"; }).hp === 975'), '최대 체력 25% = 25');
  eq(ev('E.find(function (e) { return e.key === "hitter"; }).pos'), 2, '밀기 1칸');
});

test('종군 대장장이: 날 갈기 = 그 대원의 이번 턴 다음 공격 카드 +50% (한 장만), 다른 아군이면 뽑기 1 (턴당 1번). 갑옷 손질 = 다음 방어 카드 +50%. 급조 망치 18', () => {
  const ev = setup(['warSmith']);
  ev('filler(5); play("honeBlade", A, [B])'); eq(ev('[B.nextBuff.attack, st.hand.length]'), [50, 1]);
  ev('var ba = give("basicAttack", B)'); eq(ev('Combat.preview(st, ba.uid, [E[0].uid])[E[0].uid].hp'), 15, '미리보기에도 +50%');
  ev('Combat.play(st, ba.uid, [E[0].uid])'); eq(ev('E[0].hp'), 985);
  ev('play("basicAttack", B, [E[0]])'); eq(ev('E[0].hp'), 975, '둘째 공격은 그대로');
  ev('var h = st.hand.length; play("honeBlade", A, [B])'); eq(ev('st.hand.length'), ev('h'), '뽑기는 턴당 1번');
  ev('play("mendArmor", A, [B]); play("basicAttack", B, [E[0]])'); eq(ev('E[0].hp'), 960, '공격 강화가 남아 있다');
  ev('play("basicDefense", B, [B])'); eq(ev('B.shield'), 15);
  ev('play("honeBlade", A, [A]); Trait.turnEnd(st); play("basicAttack", A, [E[0]])'); eq(ev('E[0].hp'), 950, '턴이 끝나면 강화가 사라진다');
  ev('play("makeshiftHammer", A, [E[0]])'); eq(ev('E[0].hp'), 932);
});

test('군악대 고수: 아군에게 거는 버프 지속 +1 (진군 북 격앙 2, 박자 반격 2 + 방어막 6, 쉼표 재생 2, 결전의 북 격앙 3·수호 3). 카드 글에도', () => {
  const ev = setup(['drummer']);
  ev('play("marchDrum")'); eq(ev('[A.status.rage, B.status.rage]'), [2, 2]);
  ev('play("beat", A, [B])'); eq(ev('[B.status.counter, B.shield]'), [2, 6]);
  ev('play("restBeat")'); eq(ev('[A.status.regen, B.status.regen]'), [2, 2]);
  ev('B.status = {}; play("warDrum", A, [B])'); eq(ev('[B.status.rage, B.status.ward]'), [3, 3]);
  eq(ev('text("warDrum")'), '격앙 3턴, 수호 3턴');
  eq(ev('text("warDrum", B)'), '격앙 2턴, 수호 2턴');
});

test('묵언 수도자: 쓴 카드가 2장 이하인 턴이면 다음 턴 비축 10 (3장이면 없음). 명상 = 비축 10 + 턴을 바로 끝낸다. 묵직한 일격 32, 침묵의 맹세 20 + 수호', () => {
  const ev = setup(['silentMonk']);
  ev('play("basicAttack", A, [E[0]]); play("basicAttack", A, [E[0]]); st.ap = 0; Combat.endTurn(st)'); eq(ev('st.ap'), 50);
  ev('play("basicAttack", A, [E[0]]); play("basicAttack", A, [E[0]]); play("basicAttack", A, [E[0]]); st.ap = 0; Combat.endTurn(st)'); eq(ev('st.ap'), 40);
  ev('st.ap = 0; var t = st.turn; play("meditate")'); eq(ev('[st.turn - t, st.ap, st.phase]'), [1, 60, 'player'], '명상 10 + 묵언 10 + 40');
  ev('st.ap = 100; play("heavyBlow", A, [E[0]])'); eq(ev('E[0].hp'), 1000 - 50 - 32);
  ev('play("silentVow", A, [A])'); eq(ev('[A.shield, A.status.ward]'), [20, 1]);
});

test('환전상: 금화 뿌리기 = 골드 -12 → 행동력 +20 (런 골드 + 이 전투 골드가 12 미만이면 못 씀), 뽑히면 행동력 +5. 동전 주머니 14 + 골드 +3', () => {
  const ev = setup(['moneyChanger'], [], null, { gold: 20 });
  ev('st.ap = 50; play("scatterCoins")'); eq(ev('[st.ap, st.gold]'), [70, -12]);
  ev('var sc = give("scatterCoins")'); eq(ev('Combat.cannotPlay(st, sc)'), '골드가 모자라다');
  ev('play("coinPurse", A, [E[0]])'); eq(ev('[E[0].hp, st.gold]'), [986, -9]);
  ev('st.hand = []; st.deck = [{ uid: 999, id: "scatterCoins", owner: A.uid }]; st.ap = 10; Piles.draw(st, 1)'); eq(ev('st.ap'), 15);
});

test('런: 살아 있는 환전상마다 이긴 전투 골드 +8, 전투 중 쓴 골드는 런 골드에서 빠진다. 큰 몸집 체력은 런에서도', () => {
  const ev = load();
  ev(`Run.create(4); run.gold = 30; var M = run.party.members; Party.equipNew(run.party, M[0].key, 'moneyChanger'); Party.equipNew(run.party, M[1].key, 'giant');
      var id = Run.explore()[0]; Run.enter(id); var s = Run.battleSetup(id); var st = Combat.begin(Object.assign({ seed: 1 }, s));`);
  eq(ev('[s.gold, st.purse, M[1].maxHp]'), [30, 30, 115]);
  ev(`st.gold = -12; st.enemies.forEach(function (e) { e.hp = 0; }); Combat.result(st); Run.afterBattle(st)`);
  eq(ev('[run.pendingReward.gold, run.gold]'), [45 + 8, 30 - 12 + 53]);
});

test('공용 희귀 정수 2차 시험 파티로 여러 시드 전투: 무작위로 써도 오류 없이 끝나고 카드가 사라지지 않는다 (임시 물약 제외)', () => {
  const ev = load();
  const out = ev(`var seen = { win: 0, total: [], size: 0, temp: 0, quiet: 0 };
    for (var seed = 1; seed <= 30; seed++) {
      var S = DEV_SETUPS.rare2, st = Combat.begin({ seed: seed, allies: S.allies, enemies: S.enemies, gold: S.gold });
      seen.size = st.deck.length + st.hand.length;
      var r = Rng.make(seed * 19), guard = 0;
      while (!st.over && st.turn < 40 && guard++ < 2000) {
        if (st.pending) { Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st))); continue; }
        var can = st.hand.filter(function (c) { return !Combat.cannotPlay(st, c); });
        if (!can.length || Rng.next(r) < 0.1) { Combat.endTurn(st); continue; }
        var c = Rng.pick(r, can), picks = [];
        for (var i = 0; i < Combat.pickCount(st, c); i++) { var t = Combat.targets(st, c, picks).filter(function (id) { return picks.indexOf(id) < 0; }); picks.push(Rng.pick(r, t)); }
        if (!Combat.play(st, c.uid, picks.length ? picks : undefined)) throw new Error('못 씀 ' + c.id);
      }
      st.events.forEach(function (e) { if (e.type === 'make_temp') seen.temp++; if (e.type === 'reserve' && e.unit) seen.quiet++; });
      if (st.over === 'win') seen.win++;
      var all = st.deck.concat(st.hand, st.discard, st.exile, st.playing ? [st.playing] : []);
      seen.total.push(all.filter(function (c) { return !c.temp; }).length);
    } seen`);
  out.total.forEach(n => eq(n, out.size, '카드가 사라지거나 늘지 않는다'));
  ok(out.temp > 0 && out.quiet > 0, JSON.stringify(Object.assign({}, out, { total: 0 })));
  ok(out.win > 0, '이기는 판이 있다');
});
