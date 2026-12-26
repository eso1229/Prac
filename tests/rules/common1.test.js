// 공용 정수 일반 13개 (구현 25번): 특성과 카드 (content/essences-list-3.md·-7.md·-8.md)
'use strict';
const { load, test, eq, ok } = require('../lib');

// 아군: 기본 스탯(체력 100, ATK·DEF·MAG 10). 적: 자루(체력 1000, 스탯 0), 때리는 적(1열 공격 ATK 10)
function setup(essA, essB, enemies, extra) {
  const ev = load();
  ev(`GAME_ENEMIES.bag = { name: '자루', hp: 1000, acts: [{ id: 'idle', name: '가만히', w: 1, target: 'self', fx: [] }] };
      GAME_ENEMIES.hitter = { name: '때리는 적', hp: 1000, atk: 10, acts: [{ id: 'hit', name: '때리기', w: 1, target: 'allyFront', fx: [{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1 }] }] };
      var st = Combat.begin(Object.assign({ seed: 7, allies: [{ key: 'a', name: '갑', essences: ${JSON.stringify(essA || [])} }, { key: 'b', name: '을', essences: ${JSON.stringify(essB || [])} }],
        enemies: ${JSON.stringify((enemies || ['bag', 'bag', 'bag']).map(k => typeof k === 'string' ? { key: k } : k))}, deck: [] }, ${JSON.stringify(extra || {})}));
      st.ap = 100; st.hand = []; st.deck = []; st.discard = [];
      var A = st.allies[0], B = st.allies[1], E = st.enemies;
      function give(id, who) { var c = { uid: st.nextUid++, id: id, owner: (who || A).uid }; st.hand.push(c); return c; }
      function play(id, who, picks) { var c = give(id, who); return Combat.play(st, c.uid, picks === undefined ? undefined : picks.map(function (u) { return u.uid; })); }
      function filler(n, id) { for (var i = 0; i < n; i++) st.deck.push({ uid: st.nextUid++, id: id || 'basicAttack', owner: A.uid }); }
      function enemyHit(e) { e.intent = { act: Combat.acts(e)[0].id, target: null }; Combat.enemyActOne(st, e); }`);
  return ev;
}
const ALL = ['wanderSoldier', 'hunter', 'herbalist', 'jailer', 'herald', 'pilgrim', 'apprentice', 'sentinel', 'wanderPriest', 'thief', 'porter', 'torchbearer', 'cook'];

// ---------- 공통 ----------
test('공용 일반 정수 13개: 모두 일반 등급, 카드 데이터·카드 글·대상 이름이 모두 있다', () => {
  const ev = load();
  eq(ev('ESSENCE_GROUPS.common1'), ALL);
  ok(ev(`${JSON.stringify(ALL)}.every(function (k) { return GAME_ESSENCES[k].grade === 'common' && !!GAME_ESSENCES[k].trait.name; })`));
  const miss = ev(`var miss = [];
    ${JSON.stringify(ALL)}.forEach(function (k) { GAME_ESSENCES[k].cards.forEach(function (c) { var d = GAME_CARDS[c.id];
      if (!d) { miss.push(c.id); return; }
      if (TEXT.target[d.target] === undefined) miss.push(c.id + ' 대상 ' + d.target);
      d.fx.concat(d.onDrawn || [], d.onDiscard || []).forEach(function (f) { if (!TEXT.fx[f.op]) miss.push(c.id + ' ' + f.op); }); }); }); miss`);
  eq(miss, []);
});

test('모든 카드를 쓸 수 있고 행동력이 비용만큼 준다 (푸짐한 스튜는 식량 2가 있을 때)', () => {
  const ev = load();
  const bad = ev(`var bad = [];
    ${JSON.stringify(ALL)}.forEach(function (k) { GAME_ESSENCES[k].cards.forEach(function (c) {
      var st = Combat.begin({ seed: 3, allies: [{ key: 'a', name: '갑', essences: [k] }, { key: 'b', name: '을' }], enemies: [{ key: 'graveKeeper' }, { key: 'ghoul' }], deck: [], food: 2 });
      st.ap = 100; var A = st.allies[0]; A.status.taunt = 1; st.enemies[0].status.rage = 2;
      var card = { uid: st.nextUid++, id: c.id, owner: A.uid }; st.hand.push(card);
      var picks = []; for (var i = 0; i < Combat.pickCount(st, card); i++) picks.push(Combat.targets(st, card, picks)[0]);
      var before = st.ap, okk = Combat.play(st, card.uid, picks.length ? picks : undefined);
      if (st.pending) Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st)));
      if (!okk) bad.push(c.id + ' 못 씀: ' + Combat.cannotPlay(st, card));
      else if (before - st.ap !== GAME_CARDS[c.id].cost && ['dispatch', 'pourOil', 'heartyStew'].indexOf(c.id) < 0) bad.push(c.id + ' 비용 ' + (before - st.ap));
    }); }); bad`);
  eq(bad, []);
});

// ---------- 떠돌이 병사 · 마도 견습생 ----------
test('선제공격: 매 턴 처음 쓰는 공격 카드 +15% (베기 12 → 13), 둘째는 12, 다음 턴에 다시', () => {
  const ev = setup(['wanderSoldier'], [], ['bag', 'bag']);
  ev('play("slash", A, [E[0]])'); eq(ev('E[0].hp'), 987);
  ev('play("slash", A, [E[0]])'); eq(ev('E[0].hp'), 975);
  ev('Trait.turnEnd(st); play("slash", A, [E[0]])'); eq(ev('E[0].hp'), 962);
  ev('play("raiseShield", A, [A])'); eq(ev('A.shield'), 13);
});

test('마력 집중: 매 턴 처음 쓰는 마법 공격 +15% (마력 화살 12 → 13). 물리 공격을 먼저 써도 첫 마법은 오른다', () => {
  const ev = setup(['apprentice'], [], ['bag', 'bag']);
  ev('play("slash", A, [E[1]]); play("manaBolt", A, [E[0]])'); eq(ev('E[0].hp'), 987);
  ev('play("manaBolt", A, [E[0]])'); eq(ev('E[0].hp'), 975);
  ev('play("manaWard", A, [A])'); eq(ev('A.shield'), 13);
});

// ---------- 사냥꾼 ----------
test('원거리: 3·4열이면 공격 피해 +20% (조준 사격 13 → 15). 후퇴: 자신 뒤로 1칸 + 방어막 5', () => {
  const ev = setup([], ['hunter'], ['bag']);
  ev('play("aimShot", B, [E[0]])'); eq(ev('E[0].hp'), 987);
  ev('st.allies.push({ uid: st.nextUid++, key: "c", name: "병", side: "ally", hp: 100, maxHp: 100, atk: 10, def: 10, mag: 10, pos: 3, status: {}, shield: 0 })');
  ev('play("fallBack", B, [B])'); eq(ev('[B.pos, B.shield]'), [3, 5]);
  ev('play("aimShot", B, [E[0]])'); eq(ev('E[0].hp'), 972);
});

// ---------- 약초꾼 · 떠돌이 사제 ----------
test('약초 지식: 이 대원의 회복 +20% (약초 찜질 16 → 19). 해독제: 가장 긴 디버프 해독 + 뽑기 1', () => {
  const ev = setup(['herbalist'], [], ['bag']);
  ev('B.hp = 50; play("herbPack", A, [B])'); eq(ev('B.hp'), 69);
  ev('filler(3); B.status.weak = 1; B.status.burn = 3; play("antidote", A, [B])');
  eq(ev('[!!B.status.burn, B.status.weak, st.hand.length]'), [false, 1, 1]);
});

test('깊은 재생: 이 대원이 건 재생은 7% (축복의 물 재생 3). 다른 대원의 재생은 5% 그대로', () => {
  const ev = setup(['wanderPriest'], [], ['bag']);
  ev('B.hp = 50; play("holyWater", A, [B])'); eq(ev('B.status.regen'), 3);
  ev('Status.tick(st, "ally")'); eq(ev('B.hp'), 57);
  ev('B.status = {}; delete B.regenRate; Status.apply(st, B, "regen", 2, B); Status.tick(st, "ally")'); eq(ev('B.hp'), 62);
  ev('A.hp = 50; B.hp = 50; B.status = {}; play("endureTogether")'); eq(ev('[A.status.regen, B.status.regen]'), [2, 2]);
  ev('play("shortPrayer", A, [A])'); eq(ev('A.hp'), 64);
});

// ---------- 쇠사슬 간수 ----------
test('쇠사슬: 이 대원이 적을 밀거나 당기면 그 적에게 ATK×0.5. 걷어차기 13 + 밀기 + 5, 갈고리 11 + 당기기 + 5. 못 움직이면 없음', () => {
  const ev = setup(['jailer'], [], ['bag', 'bag', 'bag']);
  ev('var f = E[0]; play("kick", A, [f])'); eq(ev('[f.hp, f.pos]'), [982, 2]);
  ev('var g = E[2]; play("chainHook", A, [g])'); eq(ev('[g.hp, g.pos]'), [984, 2]);
  ev('var h = BattleState.unitAt(st, "enemy", 3); var hp = h.hp; play("kick", A, [BattleState.unitAt(st, "enemy", 1)])');
  ok(ev('h.hp === hp'), '밀려난 적만 맞는다');
});

// ---------- 전령 ----------
test('빠른 발: 전투 시작 때 1장 더 뽑는다', () => {
  const ev = load();
  const n = ev(`var deck = []; for (var i = 0; i < 12; i++) deck.push({ id: 'basicAttack', owner: 'a' });
    [[], ['herald']].map(function (e) { var s = Combat.begin({ seed: 2, allies: [{ key: 'a', name: '갑', essences: e }], enemies: [{ key: 'ghoul' }], deck: deck }); return s.hand.length; })`);
  eq(n[1] - n[0], 1);
});

test('급보: 뽑기 2 + 뽑은 스킬 1장당 행동력 +5. 질주: 옆 칸 아군과 자리 교환 + 뽑기 1. 단검 던지기는 버려지면 무작위 적 9', () => {
  const ev = setup(['herald'], [], ['bag', 'bag']);
  ev('st.ap = 50; filler(2, "smokeBomb"); play("dispatch")'); eq(ev('[st.hand.length, st.ap]'), [2, 60]);
  ev('st.hand = []; filler(1); play("dash", A, [B])'); eq(ev('[A.pos, B.pos, st.hand.length]'), [2, 1, 1]);
  eq(ev('Combat.targets(st, give("dash")).length'), 1);
  ev('st.hand = []; var d = give("throwDagger"); filler(1); play("dropLoad"); Piles.choose(st, [d.uid])');
  eq(ev('E[0].hp + E[1].hp'), 1991);
});

// ---------- 순례자 ----------
test('고행: 아군 턴 시작에 받기 전 행동력이 20 이하이면 +15 (10 → 65), 21이면 없음', () => {
  const ev = setup(['pilgrim'], [], ['bag']);
  ev('filler(20); st.ap = 10; Combat.endTurn(st)'); eq(ev('st.ap'), 65);
  ev('st.ap = 21; Combat.endTurn(st)'); eq(ev('st.ap'), 61);
});

test('순례길: 뽑기 2, 다음 턴 손패 -1. 지팡이 짚기: 손패가 없으면 뽑기 2. 기도문 외기: 방어막 16 + 손패 3장 이하면 뽑기 1', () => {
  const ev = setup(['pilgrim'], [], ['bag']);
  ev('filler(30); play("pilgrimage")'); eq(ev('st.hand.length'), 2);
  ev('st.discard = st.discard.concat(st.hand); st.hand = []; Combat.endTurn(st)'); eq(ev('st.hand.length'), ev('GAME_RULES.handSize') - 1);
  ev('st.hand = []; play("staffStrike", A, [E[0]])'); eq(ev('st.hand.length'), 2);
  ev('give("slash"); play("staffStrike", A, [E[0]])'); eq(ev('st.hand.length'), 3);
  ev('play("recitePrayer", A, [A])'); eq(ev('[A.shield, st.hand.length]'), [16, 4]);
  ev('play("recitePrayer", A, [A])'); eq(ev('st.hand.length'), 4);
});

// ---------- 파수꾼 ----------
test('버팀목: 도발 중이면 받는 피해 -35% (10 → 6), 도발이 없으면 10. 외침 도발 2 + 방어막 10, 버티기 방어막 14 + 반격 2', () => {
  const ev = setup(['sentinel'], [], ['hitter']);
  ev('enemyHit(E[0])'); eq(ev('A.hp'), 90);
  ev('A.status.taunt = 1; enemyHit(E[0])'); eq(ev('A.hp'), 84);
  ev('A.status = {}; play("sentinelShout", A, [A])'); eq(ev('[A.status.taunt, A.shield]'), [2, 10]);
  ev('A.shield = 0; play("holdFast", A, [A])'); eq(ev('[A.shield, A.status.counter]'), [14, 2]);
  ev('A.shield = 0; play("shieldPush", A, [A])'); eq(ev('A.shield'), 18);
});

// ---------- 도둑 ----------
test('첫 일격: 체력이 가득한 적에게 +60% (기습 단검 23 → 36). 처치하면 그 전투 골드 +5', () => {
  const ev = setup(['thief'], [], ['bag', 'bag']);
  ev('play("ambush", A, [E[0]])'); eq(ev('E[0].hp'), 964);
  ev('play("ambush", A, [E[0]])'); eq(ev('E[0].hp'), 941);
  ev('E[1].hp = 5; play("ambush", A, [E[1]])'); eq(ev('st.gold'), 5);
});

test('소매치기: 적의 버프 1종(가장 긴 것) 지우기 + 뽑기 1. 연막: 단일 대상 피해 -50%, 다음 아군 턴 시작에 사라진다', () => {
  const ev = setup(['thief'], [], ['hitter', 'bag']);
  ev('filler(20); E[0].status.rage = 3; E[0].status.counter = 1; play("pickpocket", A, [E[0]])');
  eq(ev('[!!E[0].status.rage, E[0].status.counter, st.hand.length]'), [false, 1, 1]);
  ev('play("smokeBomb")'); eq(ev('A.status.smoke'), 1);
  ev('E[0].status = {}; enemyHit(E[0])'); eq(ev('A.hp'), 95);
  ev('Combat.startTurn(st)'); ok(!ev('A.status.smoke'), '연막이 사라졌다');
});

// ---------- 짐꾼 ----------
test('든든한 등: 짐꾼이 살아 있으면 파티의 탈진·좌절 지속 -1 (1이면 걸리지 않는다). 쓰러지면 없음', () => {
  const ev = setup(['porter'], [], ['bag']);
  ev('Status.apply(st, B, "exhaust", 2); Status.apply(st, B, "despair", 1)'); eq(ev('[B.status.exhaust, !!B.status.despair]'), [1, false]);
  ev('A.hp = 0; B.status = {}; Status.apply(st, B, "despair", 1)'); eq(ev('B.status.despair'), 1);
});

test('짐 내려놓기: 버리기 1 + 비축 15 + 뽑기 1. 어깨 빌려주기: 방어막 12 + 자리 교환. 나눠 먹기: 회복 10 + 탈진·좌절·골절 중 가장 긴 것 해독', () => {
  const ev = setup(['porter'], [], ['bag']);
  ev('filler(5); var x = give("slash"); play("dropLoad"); Piles.choose(st, [x.uid])'); eq(ev('[st.reserve, st.hand.length, st.discard.length]'), [15, 1, 2]);
  ev('play("lendShoulder", A, [B])'); eq(ev('[B.shield, A.pos, B.pos]'), [12, 2, 1]);
  ev('B.hp = 50; B.status.fracture = 2; B.status.exhaust = 3; B.status.weak = 5; play("shareMeal", A, [B])');
  eq(ev('[B.hp, !!B.status.exhaust, B.status.fracture, B.status.weak]'), [60, false, 2, 5]);
});

// ---------- 횃불지기 ----------
test('마지막 불씨: 처음으로 행동력이 0이 되면 +15 (전투당 1번). 기름 붓기: 행동력 +15, 뽑히면 +10', () => {
  const ev = setup(['torchbearer'], [], ['bag', 'bag']);
  ev('st.ap = 15; play("torchSwing", A, [E[0]])'); eq(ev('[st.ap, E[0].status.burn]'), [15, 1]);
  ev('play("torchSwing", A, [E[0]])'); eq(ev('st.ap'), 0);
  ev('st.ap = 10; st.deck.push({ uid: st.nextUid++, id: "pourOil", owner: A.uid }); Piles.draw(st, 1)'); eq(ev('st.ap'), 20);
  ev('Combat.play(st, st.hand[0].uid)'); eq(ev('[st.ap, st.exile.length, st.hand.length]'), [35, 1, 0]);
  ev('filler(1); play("shareEmber")'); eq(ev('[st.hand.length, st.exile.length]'), [1, 2]);
});

// ---------- 요리사 ----------
test('요리사: 식량이 모자라면 스튜를 못 쓴다. 보존식 +2 → 스튜 (식량 -2, 아군 전원 회복 8, 행동력 +20)', () => {
  const ev = setup(['cook'], [], ['bag']);
  eq(ev('Combat.cannotPlay(st, give("heartyStew"))'), ev('TEXT.battle.noFood'));
  ev('st.hand = []; play("preserveFood")'); eq(ev('st.food'), 2);
  ev('A.hp = 50; B.hp = 50; st.ap = 30; play("heartyStew")'); eq(ev('[st.food, A.hp, B.hp, st.ap]'), [0, 58, 58, 50]);
  ev('play("kitchenKnife", A, [E[0]])'); eq(ev('E[0].hp'), 987);
});

// ---------- 런 ----------
test('런: 이긴 전투 뒤 돌보기 6% (가장 큰 값 하나), 요리사가 있으면 휴식 45%, 식량·금화는 런으로 돌아간다', () => {
  const ev = load();
  ev(`run = Run.create(3); var M = run.party.members; M[0].essences.push({ key: 'herbalist', lv: 0 }); M[1].essences.push({ key: 'wanderPriest', lv: 0 });
      M.forEach(function (m) { m.hp = 50; }); var bossId = Run.addRoom('elite', true).id; run.inNode = bossId; var hp0 = M.map(function (m) { return m.hp; });
      var st = { over: 'win', allies: M.map(function (m) { return { key: m.key, hp: m.hp }; }), enemies: [], food: 3, gold: 10 };
      var r = Run.afterBattle(st)`);
  eq(ev('r.care.pct'), 6);
  ok(ev('M.every(function (m, i) { return m.hp === hp0[i] + Math.floor(m.maxHp * 0.06); })'), '모두 6% 회복');
  eq(ev('[run.food, run.gold]'), [3 + ev('REWARD_CONFIG.food'), 10 + ev('Run.battleGold("elite", 1)')], '전투 중 금화 10 + 엘리트 보상');
  eq(ev('Run.restRate()'), ev('MAP_CONFIG.restHeal'));
  ev('M[0].essences.push({ key: "cook", lv: 0 })'); eq(ev('Run.restRate()'), 0.45);
  ev('M[0].hp = 0'); eq(ev('Run.restRate()'), ev('MAP_CONFIG.restHeal'));
  eq(ev('Run.battleSetup(Run.addRoom("boss", true).id).food'), ev('run.food'));
});

// ---------- 여러 판 ----------
test('공용 일반 정수 시험 파티로 여러 시드 전투: 무작위로 써도 오류 없이 끝나고 카드가 사라지지 않는다', () => {
  const ev = load();
  const out = ev(`var seen = { win: 0, ember: 0, food: 0, total: [], size: 0 };
    for (var seed = 1; seed <= 30; seed++) {
      var S = DEV_SETUPS.common1, st = Combat.begin({ seed: seed, allies: S.allies, enemies: S.enemies, food: S.food });
      seen.size = st.deck.length + st.hand.length;
      var r = Rng.make(seed * 13), guard = 0;
      while (!st.over && st.turn < 40 && guard++ < 2000) {
        if (st.pending) { Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st))); continue; }
        var can = st.hand.filter(function (c) { return !Combat.cannotPlay(st, c); });
        if (!can.length || Rng.next(r) < 0.1) { Combat.endTurn(st); continue; }
        var c = Rng.pick(r, can), picks = [];
        for (var i = 0; i < Combat.pickCount(st, c); i++) { var t = Combat.targets(st, c, picks).filter(function (id) { return picks.indexOf(id) < 0; }); picks.push(Rng.pick(r, t)); }
        if (!Combat.play(st, c.uid, picks.length ? picks : undefined)) throw new Error('못 씀 ' + c.id);
      }
      st.events.forEach(function (e) { if (e.type === 'ember') seen.ember++; if (e.type === 'food') seen.food++; });
      if (st.over === 'win') seen.win++;
      seen.total.push(st.deck.length + st.hand.length + st.discard.length + st.exile.length + (st.playing ? 1 : 0));
    } seen`);
  out.total.forEach(n => eq(n, out.size, '카드가 사라지거나 늘지 않는다'));
  ok(out.ember > 0 && out.food > 0, JSON.stringify(Object.assign({}, out, { total: 0 })));
  ok(out.win > 0, '이기는 판이 있다');
});
