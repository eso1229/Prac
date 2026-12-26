// 1막 엘리트·보스 정수 6개 (구현 24번): 특성과 카드, 타종·묘혈·서약·뼈 하수인 (content/essences-list-2.md)
'use strict';
const { load, test, eq, ok } = require('../lib');

// 아군: 기본 스탯(체력 100, ATK·DEF·MAG 10). 적: 허수아비(체력 1000, 스탯 0), 때리는 적(1열 공격 ATK 10), 다 때리는 적
function setup(essA, essB, enemies) {
  const ev = load();
  ev(`GAME_ENEMIES.bag = { name: '자루', hp: 1000, acts: [{ id: 'idle', name: '가만히', w: 1, target: 'self', fx: [] }] };
      GAME_ENEMIES.hitter = { name: '때리는 적', hp: 1000, atk: 10, acts: [{ id: 'hit', name: '때리기', w: 1, target: 'allyFront', fx: [{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1 }] }] };
      GAME_ENEMIES.sweeper = { name: '쓸어치는 적', hp: 1000, atk: 10, acts: [{ id: 'sweep', name: '쓸기', w: 1, target: 'allyAll', fx: [{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1 }] }] };
      var st = Combat.begin({ seed: 7, allies: [{ key: 'a', name: '갑', essences: ${JSON.stringify(essA || [])} }, { key: 'b', name: '을', essences: ${JSON.stringify(essB || [])} }],
        enemies: ${JSON.stringify((enemies || ['bag', 'bag', 'bag']).map(k => typeof k === 'string' ? { key: k } : k))}, deck: [] });
      st.ap = 100; st.hand = []; st.deck = []; st.discard = [];
      var A = st.allies[0], B = st.allies[1], E = st.enemies;
      function give(id, who) { var c = { uid: st.nextUid++, id: id, owner: (who || A).uid }; st.hand.push(c); return c; }
      function play(id, who, picks) { var c = give(id, who); return Combat.play(st, c.uid, picks === undefined ? undefined : picks.map(function (u) { return u.uid; })); }
      function filler(n) { for (var i = 0; i < n; i++) st.deck.push({ uid: st.nextUid++, id: 'basicAttack', owner: A.uid }); }
      function enemyHit(e) { e.intent = { act: Combat.acts(e)[0].id, target: null }; Combat.enemyActOne(st, e); }`);
  return ev;
}
const ALL = ['gatekeeper', 'executioner', 'necromancer', 'funeralBell', 'graveDigger', 'ashBride'];

// ---------- 공통 ----------
test('엘리트·보스 정수 6개: 희귀 1·에픽 4·레전더리 1, 키 = 몬스터 키, 카드 데이터·카드 글·대상 이름이 모두 있다', () => {
  const ev = load();
  eq(ev('ESSENCE_GROUPS.act1Elite.concat(ESSENCE_GROUPS.act1Boss)'), ALL);
  eq(ev(`${JSON.stringify(ALL)}.map(function (k) { return GAME_ESSENCES[k].grade; })`), ['rare', 'epic', 'epic', 'epic', 'epic', 'legend']);
  ok(ev(`${JSON.stringify(ALL)}.every(function (k) { return !!GAME_ENEMIES[k] && !!GAME_ESSENCES[k].trait.name; })`));
  const miss = ev(`var miss = [];
    ${JSON.stringify(ALL)}.forEach(function (k) { GAME_ESSENCES[k].cards.forEach(function (c) { var d = GAME_CARDS[c.id];
      if (!d) { miss.push(c.id); return; }
      if (TEXT.target[d.target] === undefined) miss.push(c.id + ' 대상 ' + d.target);
      d.fx.forEach(function (f) { if (!TEXT.fx[f.op]) miss.push(c.id + ' ' + f.op); }); }); }); miss`);
  eq(miss, []);
});

test('모든 카드를 쓸 수 있고 행동력이 비용만큼 준다 (뼈 폭발은 하수인, 매장은 묘혈 칸의 적이 있을 때)', () => {
  const ev = load();
  const bad = ev(`var bad = [];
    ${JSON.stringify(ALL)}.forEach(function (k) { GAME_ESSENCES[k].cards.forEach(function (c) {
      var st = Combat.begin({ seed: 3, allies: [{ key: 'a', name: '갑', essences: [k] }, { key: 'b', name: '을' }], enemies: [{ key: 'graveKeeper' }, { key: 'ghoul' }], deck: [] });
      st.ap = 100; var A = st.allies[0]; A.status.boneMinion = 1; A.graveMark = 1;
      var card = { uid: st.nextUid++, id: c.id, owner: A.uid }; st.hand.push(card);
      var picks = []; for (var i = 0; i < Combat.pickCount(st, card); i++) picks.push(Combat.targets(st, card, picks)[0]);
      var before = st.ap, okk = Combat.play(st, card.uid, picks.length ? picks : undefined);
      if (st.pending) Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st)));
      if (!okk) bad.push(c.id + ' 못 씀: ' + Combat.cannotPlay(st, card));
      else if (before - st.ap !== GAME_CARDS[c.id].cost && c.id !== 'bloodPrice' && c.id !== 'behead') bad.push(c.id + ' 비용');
    }); }); bad`);
  eq(bad, []);
});

// ---------- 수문장의 정수 ----------
test('수문장: 방패벽 아군 전원 방어막 16, 반격 태세 도발 2·반격 2·방어막 11, 창 찌르기 18 + 밀기', () => {
  const ev = setup(['gatekeeper'], [], ['bag', 'bag']);
  ev('play("shieldWall")');
  eq(ev('[A.shield, B.shield]'), [16, 16]);
  ev('A.shield = 0; play("counterStance", A, [A])');
  eq(ev('[A.status.taunt, A.status.counter, A.shield]'), [2, 2, 11]);
  ev('var f = E[0]; play("spearThrust", A, [f])');
  eq(ev('[f.hp, f.pos]'), [982, 2]);
});

test('수문장의 의지: 방어막이 있는 동안 반격 피해 2배 (ATK×1.0), 없으면 ATK×0.5', () => {
  const ev = setup(['gatekeeper'], [], ['hitter']);
  ev('A.status.counter = 2; A.shield = 30; enemyHit(E[0])');
  eq(ev('E[0].hp'), 990);
  ev('A.shield = 0; enemyHit(E[0])');
  eq(ev('E[0].hp'), 985);
});

// ---------- 처형인의 정수 ----------
test('처형자: 체력 40% 이하 적에게 피해 +50% (도끼질 23 → 34). 처형 선고 낙인 2, 사슬 끌기 9 + 당기기 2', () => {
  const ev = setup(['executioner'], [], ['bag', 'bag', 'bag']);
  ev('play("axeChop", A, [E[0]])');
  eq(ev('E[0].hp'), 977);
  ev('E[0].hp = 400; play("axeChop", A, [E[0]])');
  eq(ev('E[0].hp'), 366);
  ev('play("sentence", A, [E[1]])');
  eq(ev('E[1].status.brand'), 2);
  ev('var back = E[2]; play("chainPull", A, [back])');
  eq(ev('[back.hp, back.pos]'), [991, 1]);
});

test('참수: 55 피해, 처치하면 행동력 +30', () => {
  const ev = setup(['executioner'], [], ['bag']);
  ev('E[0].hp = 40; st.ap = 60; play("behead", A, [E[0]])');
  eq(ev('[E[0].hp, st.ap]'), [0, 30]);
});

// ---------- 강령의 정수 ----------
test('뼈 일으키기: 하수인 +1, 강령이면 최대 4 (없으면 최대 3)', () => {
  const ev = setup(['necromancer'], [], ['bag']);
  ev('for (var i = 0; i < 5; i++) play("raiseBone")');
  eq(ev('A.status.boneMinion'), 4);
  ev('Status.apply(st, B, "boneMinion", 5)');
  eq(ev('B.status.boneMinion'), 3);
  ev('Status.turnEnd(st, "ally")');
  eq(ev('A.status.boneMinion'), 4, '턴이 지나도 줄지 않는다');
});

test('뼈 하수인: 턴 끝에 하수인 1개당 무작위 적 1명에게 물리 피해 (강령 MAG×0.6 = 6, 기본 ×0.4 = 4)', () => {
  const ev = setup(['necromancer'], [], ['bag', 'bag']);
  ev('A.status.boneMinion = 2; B.status.boneMinion = 1; Status.minionTurn(st, "ally")');
  eq(ev('E[0].hp + E[1].hp'), 1984);
  ev('for (var i = 0; i < 20; i++) Status.minionTurn(st, "ally")');
  ok(ev('E[0].hp < 950 && E[1].hp < 950'), '앞뒤 칸 모두 맞는다');
});

test('뼈 하수인: 단일 대상 공격을 대신 맞고 부서진다 (MAG×1.5 = 15까지), 강령이면 1장 뽑기. 전체 공격은 막지 않는다', () => {
  const ev = setup(['necromancer'], [], ['hitter', 'sweeper']);
  ev('filler(3); A.status.boneMinion = 2; enemyHit(E[0])');
  eq(ev('[A.hp, A.status.boneMinion, st.hand.length]'), [100, 1, 1]);
  ev('E[0].atk = 25; enemyHit(E[0])');
  eq(ev('[A.hp, A.status.boneMinion || 0]'), [90, 0], '15를 막고 10');
  ev('A.status.boneMinion = 1; enemyHit(E[1])');
  eq(ev('[A.hp, A.status.boneMinion]'), [80, 1]);
});

test('뼈 폭발: 하수인이 없으면 못 쓴다. 있으면 1개 부수고(뽑기 1) 적 전원 마법 11 + 부패 2', () => {
  const ev = setup(['necromancer'], [], ['bag', 'bag']);
  eq(ev('Combat.cannotPlay(st, give("boneBurst"))'), ev('TEXT.battle.noBone'));
  ev('st.hand = []; filler(2); A.status.boneMinion = 1; play("boneBurst")');
  eq(ev('[A.status.boneMinion || 0, st.hand.length, E[0].hp, E[1].hp, E[1].status.rot]'), [0, 1, 989, 989, 2]);
});

test('생명 흡수: 마법 15, 더 다친 아군이 있어도 자신이 15 회복. 피의 대가: 체력 -8, 행동력 +20', () => {
  const ev = setup(['necromancer'], [], ['bag']);
  ev('A.hp = 85; B.hp = 50; play("lifeDrain", A, [E[0]])');
  eq(ev('[E[0].hp, A.hp, B.hp]'), [985, 100, 50]);
  ev('st.ap = 50; play("bloodPrice")');
  eq(ev('[A.hp, st.ap]'), [92, 70]);
});

// ---------- 조종의 정수 ----------
test('타종: 이 대원의 카드마다 +1 (최대 7), 줄 당기기는 +3, 다른 대원 카드는 세지 않는다. 칸에 "타종 n/7"', () => {
  const ev = setup(['funeralBell'], [], ['bag']);
  ev('play("tollRing")');
  eq(ev('A.toll'), 1);
  ev('play("pullRope")');
  eq(ev('A.toll'), 4);
  ev('play("basicAttack", B, [E[0]])');
  eq(ev('A.toll'), 4);
  ev('play("pullRope"); play("pullRope")');
  eq(ev('A.toll'), 7);
  eq(ev('Boss.gauges(A)'), [{ key: 'toll', value: 7, max: 7 }]);
});

test('메아리: 방어막 11 + 타종 1당 3 (쓰는 카드의 타종 +1 뒤). 울림: 적 전원 마법 9 + 공명 1', () => {
  const ev = setup(['funeralBell'], [], ['bag', 'bag']);
  ev('A.toll = 2; play("echo", A, [A])');
  eq(ev('[A.toll, A.shield]'), [3, 20]);
  ev('play("tollRing")');
  eq(ev('[E[0].hp, E[1].status.resonance]'), [991, 1]);
});

test('장송: 마법 17 + 타종 1당 6 + 대상의 공명 1당 4 (공명은 받는 마법 피해 +6%/스택). 공명과 타종이 0, 장송은 타종을 세지 않는다', () => {
  const ev = setup(['funeralBell'], [], ['bag']);
  ev('A.toll = 3; E[0].status.resonance = 2; st.ap = 100; play("knellCard")');
  eq(ev('[E[0].hp, A.toll, E[0].status.resonance || 0]'), [1000 - Math.floor((17 + 18 + 8) * 1.12), 0, 0]);
});

// ---------- 묘혈의 정수 ----------
test('묘혈 파기: 아군 턴 시작에 적이 있는 칸 하나에 묘혈. 묘혈 칸의 적에게 이 대원 피해 +50%, 표시는 칸에 남는다', () => {
  const ev = setup(['graveDigger'], [], ['bag', 'bag']);
  ok(ev('[1, 2].indexOf(A.graveMark) >= 0'));
  ev('A.graveMark = 2; play("basicAttack", A, [E[1]]); play("basicAttack", A, [E[0]])');
  eq(ev('[E[0].hp, E[1].hp]'), [990, 985]);
  ev('Pos.swap(st, E[0], E[1]); play("basicAttack", A, [E[0]])');
  eq(ev('E[0].hp'), 975, '칸에 남으므로 밀려 온 적이 +50%');
});

test('묘혈 옮기기: 고른 적의 칸으로. 매장: 묘혈 칸의 적에게 28 + 기절 1 (칸이 비면 못 쓴다). 삽 휘두르기 20 + 밀기, 흙 덮기 17 + 재생 2', () => {
  const ev = setup(['graveDigger'], [], ['bag', 'bag', 'bag']);
  ev('play("moveGrave", A, [E[2]])');
  eq(ev('A.graveMark'), 3);
  ev('A.graveMark = 1; play("buryCard")');
  eq(ev('[E[0].hp, E[0].status.stun]'), [958, 1], '28 × 1.5 = 42');
  ev('A.graveMark = 4');
  eq(ev('Combat.cannotPlay(st, give("buryCard"))'), '대상이 없다');
  ev('st.hand = []; A.graveMark = 3; var f = E[1]; play("digSwing", A, [f])');
  eq(ev('[f.hp, f.pos]'), [980, 3]);
  ev('play("dirtCover", A, [A])');
  eq(ev('[A.shield, A.status.regen]'), [17, 2]);
});

// ---------- 서약의 정수 ----------
test('서약: 아군 턴 시작에 서약 1개 공개 (바로 앞 서약은 빼고). 서약 띠에 보인다', () => {
  const ev = setup(['ashBride'], [], ['bag']);
  const seen = ev(`var s = [A.vows.slice()]; for (var i = 0; i < 6; i++) { Combat.endTurn(st); s.push(A.vows.slice()); } s`);
  ok(seen.every(v => v.length === 1), JSON.stringify(seen));
  ok(seen.every((v, i) => !i || v[0] !== seen[i - 1][0]), JSON.stringify(seen));
});

test('서약 위반: 누가 어겨도 정수를 가진 대원이 체력 5를 잃는다 (서약마다). 지키면 턴 끝에 비축 20, 면사포 +1 (최대 3)', () => {
  const ev = setup(['ashBride'], [], ['bag']);
  ev('A.vows = ["silence"]; A.vowTurn = { attack: 0, cost: 0, broke: 0, brokeKeys: {} }; play("keeperCry", B, [B])');
  eq(ev('[A.hp, B.hp]'), [95, 100]);
  ev('Vow.allyTurnEnd(st)');
  eq(ev('[st.reserve || 0, A.status.veil || 0]'), [0, 0], '어겼으면 보상 없음');
  ev('A.vows = ["silence"]; A.vowTurn = { attack: 0, cost: 0, broke: 0, brokeKeys: {} }; play("basicAttack", B, [E[0]]); Vow.allyTurnEnd(st)');
  eq(ev('[st.reserve, A.status.veil]'), [20, 1]);
  ev('A.status.veil = 3; A.vows = ["peace"]; A.vowTurn = { attack: 0, cost: 0, broke: 0, brokeKeys: {} }; Vow.allyTurnEnd(st)');
  eq(ev('A.status.veil'), 3, '최대 3');
});

test('혼례: 서약 1개 더. 둘 다 지키면 보상 2배, 한 카드가 둘을 어기면 위반 2번', () => {
  const ev = setup(['ashBride'], [], ['bag']);
  ev('A.vows = ["peace"]; A.vowTurn = { attack: 0, cost: 0, broke: 0, brokeKeys: {} }; play("wedding")');
  eq(ev('A.vows.length'), 2);
  ev('A.vows = ["peace", "obey"]; Vow.allyTurnEnd(st)');
  eq(ev('[st.reserve, A.status.veil]'), [40, 2]);
  ev('st.reserve = 0; A.hp = 100; A.vows = ["silence", "temper"]; A.vowTurn = { attack: 0, cost: 0, broke: 0, brokeKeys: {} }; st.ap = 100;' +
     ' GAME_CARDS.bigSkill = { name: "큰 스킬", type: "skill", cost: 50, target: "self", fx: [] }; play("bigSkill", B)');
  eq(ev('[A.hp, A.vowTurn.broke]'), [90, 2]);
});

test('재의 입맞춤 19 + 화상 3, 부케 던지기 11 (면사포가 있으면 +50% = 16), 면사포 고르기 면사포 +1(최대 3)·방어막 9', () => {
  const ev = setup(['ashBride'], [], ['bag', 'bag']);
  ev('A.vows = []; play("ashKiss", A, [E[0]])');
  eq(ev('[E[0].hp, E[0].status.burn]'), [981, 3]);
  ev('play("bouquetToss")');
  eq(ev('E[1].hp'), 989);
  ev('play("veilMend", A, [A])');
  eq(ev('[A.status.veil, A.shield]'), [1, 9]);
  ev('play("bouquetToss")');
  eq(ev('E[1].hp'), 973);
  ev('A.status.veil = 3; play("veilMend", A, [A])');
  eq(ev('A.status.veil'), 3);
});

// ---------- 보상·전체 ----------
test('엘리트·보스 전투의 보상 후보에는 그 정수가 꼭 들어간다', () => {
  const ev = load();
  ev('run = Run.create(3)');
  for (const [k, comp, type] of [['gatekeeper', ['ghoul', 'archer', 'weeper'], 'elite'], ['ashBride', ['graveKeeper', 'corpsePriest'], 'boss']]) {
    const ch = ev(`Run.rewardChoices({ enemies: ${JSON.stringify(comp.concat(k))}.map(function (x) { return { key: x }; }) }, '${type}', 1)`);
    ok(ch.indexOf(k) >= 0, k + ' ' + JSON.stringify(ch));
  }
});

test('엘리트·보스 정수 시험 파티로 여러 시드 전투: 무작위로 써도 오류 없이 끝나고, 타종·묘혈·서약·하수인이 일어난다', () => {
  const ev = load();
  const out = ev(`var seen = { toll: 0, grave: 0, vow: 0, kept: 0, brk: 0, bone: 0, win: 0, total: [] };
    for (var seed = 1; seed <= 30; seed++) {
      var st = Combat.begin({ seed: seed, allies: DEV_SETUPS.ess2.allies, enemies: DEV_SETUPS.ess2.enemies });
      var r = Rng.make(seed * 17), guard = 0;
      while (!st.over && st.turn < 40 && guard++ < 2000) {
        if (st.pending) { Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st))); continue; }
        var can = st.hand.filter(function (c) { return !Combat.cannotPlay(st, c); });
        if (!can.length || Rng.next(r) < 0.1) { Combat.endTurn(st); continue; }
        var c = Rng.pick(r, can), picks = [];
        for (var i = 0; i < Combat.pickCount(st, c); i++) { var t = Combat.targets(st, c, picks).filter(function (id) { return picks.indexOf(id) < 0; }); picks.push(Rng.pick(r, t)); }
        if (!Combat.play(st, c.uid, picks.length ? picks : undefined)) throw new Error('못 씀 ' + c.id);
      }
      st.events.forEach(function (e) { if (e.type === 'gimmick' && e.key === 'toll') seen.toll++; if (e.type === 'ally_grave') seen.grave++;
        if (e.type === 'vow') seen.vow++; if (e.type === 'vow_kept') seen.kept++; if (e.type === 'vow_break') seen.brk++; if (e.type === 'bone_break' || e.type === 'bone_attack') seen.bone++; });
      if (st.over === 'win') seen.win++;
      seen.total.push(st.deck.length + st.hand.length + st.discard.length + st.exile.length + (st.playing ? 1 : 0));
    } seen`);
  out.total.forEach(n => eq(n, 29, '카드가 사라지거나 늘지 않는다 (9 + 10 + 10장)'));
  ok(out.toll > 0 && out.grave > 0 && out.vow > 0 && out.kept > 0 && out.brk > 0 && out.bone > 0, JSON.stringify(Object.assign({}, out, { total: 0 })));
  ok(out.win > 0, '이기는 판이 있다');
});
