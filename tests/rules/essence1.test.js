// 1막 몬스터 정수 8개 (구현 20번): 특성마다, 카드마다 수치와 동작을 확인한다 (content/essences-list-1.md)
'use strict';
const { load, test, eq, ok } = require('../lib');

// 아군: 기본 스탯(체력 100, ATK·DEF·MAG 10). 적: 아무것도 안 하는 큰 허수아비 (체력 1000, 스탯 0)
function setup(essA, essB, enemies) {
  const ev = load();
  ev(`GAME_ENEMIES.bag = { name: '자루', hp: 1000, acts: [{ id: 'idle', name: '가만히', w: 1, target: 'self', fx: [] }] };
      GAME_ENEMIES.hitter = { name: '때리는 적', hp: 1000, atk: 10, acts: [{ id: 'hit', name: '때리기', w: 1, target: 'allyFront', fx: [{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1 }] }] };
      var st = Combat.begin({ seed: 7, allies: [{ key: 'a', name: '갑', essences: ${JSON.stringify(essA || [])} }, { key: 'b', name: '을', essences: ${JSON.stringify(essB || [])} }],
        enemies: ${JSON.stringify((enemies || ['bag', 'bag', 'bag']).map(k => typeof k === 'string' ? { key: k } : k))}, deck: [] });
      st.ap = 100; st.hand = []; st.deck = []; st.discard = [];
      var A = st.allies[0], B = st.allies[1], E = st.enemies;
      function give(id, who) { var c = { uid: st.nextUid++, id: id, owner: (who || A).uid }; st.hand.push(c); return c; }
      function play(id, who, picks) { var c = give(id, who); var r = Combat.play(st, c.uid, picks === undefined ? undefined : picks.map(function (u) { return u.uid; })); return r; }
      function filler(n) { for (var i = 0; i < n; i++) st.deck.push({ uid: st.nextUid++, id: 'basicAttack', owner: A.uid }); }`);
  return ev;
}

// ---------- 공통 ----------
test('1막 정수 8개: 일반 4·희귀 4, 정수마다 특성 1개와 카드 3~5장, 카드 데이터가 모두 있다', () => {
  const ev = load();
  const list = ev('ESSENCE_GROUPS.act1.map(function (k) { var d = GAME_ESSENCES[k]; return [k, d.grade, !!(d.trait && d.trait.name && d.trait.desc), d.cards.reduce(function (s, c) { return s + c.n; }, 0), d.cards.every(function (c) { return !!GAME_CARDS[c.id]; })]; })');
  eq(list.length, 8);
  eq(list.filter(x => x[1] === 'common').length, 4, '일반 4');
  eq(list.filter(x => x[1] === 'rare').length, 4, '희귀 4');
  list.forEach(x => { ok(x[2], x[0] + ' 특성'); ok(x[3] >= 3 && x[3] <= 5, x[0] + ' 카드 수 ' + x[3]); ok(x[4], x[0] + ' 카드 데이터'); });
  ok(ev('ESSENCE_GROUPS.act1.every(function (k) { return !!GAME_ENEMIES[k]; })'), '몬스터 정수 키 = 몬스터 키');
});

test('정수 카드의 모든 효과에 카드 글이 있고, 대상 종류에도 이름이 있다', () => {
  const ev = load();
  const missing = ev(`var miss = [];
    ESSENCE_GROUPS.act1.forEach(function (k) { GAME_ESSENCES[k].cards.forEach(function (c) { var d = GAME_CARDS[c.id];
      if (TEXT.target[d.target] === undefined) miss.push(c.id + ' 대상 ' + d.target);
      d.fx.forEach(function (f) { if (!TEXT.fx[f.op]) miss.push(c.id + ' ' + f.op); }); }); }); miss`);
  eq(missing, []);
});

test('모든 정수 카드: 쓸 수 있고, 행동력이 비용만큼 줄고, 버림 더미로 간다 (고르기가 있으면 고른 뒤)', () => {
  const ev = setup(['corpsePriest'], ['graveWitch']);
  const bad = ev(`var bad = [];
    ESSENCE_GROUPS.act1.forEach(function (k) { GAME_ESSENCES[k].cards.forEach(function (cc) {
      st.ap = 100; delete A.lastDefenseTurn; A.status = {}; A.locked = false; B.status = { weak: 2, burn: 2 }; filler(3);
      E.forEach(function (e) { e.hp = 1000; e.status = {}; });
      var c = give(cc.id), picks = [];
      for (var i = 0; i < Combat.pickCount(st, c); i++) picks.push(Combat.targets(st, c, picks).slice(-1)[0]);
      var ok = Combat.play(st, c.uid, picks.length ? picks : undefined);
      if (!ok) { bad.push(cc.id + ' 못 씀: ' + Combat.cannotPlay(st, c)); return; }
      if (st.pending) Piles.choose(st, [st.pending.options[0]]);
      if (st.ap !== 100 - GAME_CARDS[cc.id].cost) bad.push(cc.id + ' 행동력 ' + st.ap);
      if (st.discard.indexOf(c) < 0 || st.playing || st.pending) bad.push(cc.id + ' 더미');
    }); }); bad`);
  eq(bad, []);
});

test('정수 덱: 정수 2개면 기본 카드 0장, 정수 카드만 들어간다', () => {
  const ev = load();
  eq(ev(`var c = {}; Combat.buildDeck([{ key: 'a', essences: [{ key: 'graveKeeper' }, { key: 'crusher' }] }]).forEach(function (x) { c[x.id] = (c[x.id] || 0) + 1; }); c`),
    { shieldUp: 2, keeperCry: 1, shieldBash: 1, breathe: 1, boneBreak: 1, crush: 2 });
});

// ---------- 무덤지기의 정수 ----------
test('녹슨 방패: 이 대원의 방어막은 아군 턴 시작에 70%가 남는다 (다른 대원은 모두 사라진다)', () => {
  const ev = setup(['graveKeeper']);
  ev(`A.shield = 20; B.shield = 20; Combat.endTurn(st)`);
  eq(ev('[A.shield, B.shield]'), [14, 0]);
});

test('방패 세우기: 방어막 26 / 묘지기의 외침: 도발 2턴 + 방어막 11', () => {
  const ev = setup(['graveKeeper']);
  ok(ev(`play('shieldUp', A, [A])`));
  eq(ev('A.shield'), 26);
  ok(ev(`play('keeperCry', A, [A])`));
  eq(ev('[A.shield, A.status.taunt]'), [37, 2]);
});

test('방패 밀치기: 피해 6 + 내 방어막의 50%, 맞은 적은 1칸 밀린다', () => {
  const ev = setup(['graveKeeper']);
  ev(`A.shield = 26; var first = E[0]`);
  ok(ev(`play('shieldBash', A, [E[0]])`));
  eq(ev('[1000 - first.hp, first.pos, A.shield]'), [19, 2, 26], '6 + 13, 방어막은 줄지 않는다');
});

// ---------- 부패한 살의 정수 ----------
test('부푼 몸: 장착하면 최대 체력과 체력 +35 (영입 대원도)', () => {
  const ev = load();
  ev(`var p = Party.create(1); var m = p.members[0]; m.hp = 80; Party.gain(p, 'bloated'); Party.equip(p, m.key, 0);
      var r = Party.recruit(p, { essences: ['bloated'] })`);
  eq(ev('[m.hp, m.maxHp, r.hp, r.maxHp]'), [115, 135, 135, 135]);
  eq(ev('Party.battleAllies(p)[0].maxHp'), 135, '전투에도 그대로');
});

test('썩은 숨: 중독 MAG×0.8 = 8 / 부풀기: 재생 3턴', () => {
  const ev = setup(['bloated']);
  ok(ev(`play('rotBreath', A, [E[2]])`));
  eq(ev('E[2].status.poison'), 8);
  ok(ev(`play('swell')`));
  eq(ev('A.status.regen'), 3);
});

test('터뜨리기: 피해 11 + 대상의 중독 X, 중독은 남는다', () => {
  const ev = setup(['bloated']);
  ev(`E[1].status.poison = 8`);
  ok(ev(`play('burst', A, [E[1]])`));
  eq(ev('[1000 - E[1].hp, E[1].status.poison]'), [19, 8]);
  ok(ev(`play('burst', A, [E[0]])`));
  eq(ev('1000 - E[0].hp'), 11, '중독이 없으면 11');
});

// ---------- 굶주림의 정수 ----------
test('할퀴기: 피해 8 연타 2 / 물어뜯기: 피해 15, 흡수 50%', () => {
  const ev = setup(['ghoul']);
  ok(ev(`play('claw', A, [E[1]])`));
  eq(ev('1000 - E[1].hp'), 16);
  ev('A.hp = 50');
  ok(ev(`play('bite', A, [E[0]])`));
  eq(ev('[1000 - E[0].hp, A.hp]'), [15, 57]);
});

test('포식: 이 대원의 공격으로 적을 쓰러뜨리면 최대 체력의 8% 회복 (다른 대원이 쓰러뜨리면 없음)', () => {
  const ev = setup(['ghoul']);
  ev(`A.hp = 50; E[0].hp = 5`);
  ok(ev(`play('claw', A, [E[0]])`));
  eq(ev('[E[0].hp, A.hp]'), [0, 58]);
  ev(`E[0].hp = 0; st.enemies[1].hp = 5`);
  ok(ev(`play('basicAttack', B, [st.enemies[1]])`));
  eq(ev('A.hp'), 58);
});

test('허기: 1장 뽑고, 이번 턴 이 대원이 적을 쓰러뜨리면 1장 더 (턴이 끝나면 사라진다)', () => {
  const ev = setup(['ghoul']);
  ev('filler(5)');
  ok(ev(`play('hunger')`));
  eq(ev('st.hand.length'), 1, '먼저 1장');
  ev('E[1].hp = 5');
  ok(ev(`play('claw', A, [E[1]])`));
  eq(ev('st.hand.length'), 2, '처치하면 1장 더');
  ev('E[2].hp = 5');
  ok(ev(`play('claw', A, [E[2]])`));
  eq(ev('st.hand.length'), 2, '한 번만');
});

test('허기: 이번 턴에 이미 쓰러뜨렸으면 바로 1장 더, 다음 턴에는 남지 않는다', () => {
  const ev = setup(['ghoul']);
  ev(`filler(8); E[1].hp = 5`);
  ok(ev(`play('claw', A, [E[1]])`));
  ok(ev(`play('hunger')`));
  eq(ev('st.hand.length'), 2);
  ev(`Combat.endTurn(st)`);
  eq(ev('[A.killsTurn, A.killDraw]'), [0, 0]);
});

// ---------- 분쇄의 정수 ----------
test('힘 모으기: 비용 40 이상 공격 카드만 +30% (분쇄 50 → 65, 뼈 깨기는 그대로), 카드 글에도 보인다', () => {
  const ev = setup(['crusher']);
  ev('E[1].shield = 30');
  ok(ev(`play('crush', A, [E[1]])`));
  eq(ev('[1000 - E[1].hp, E[1].shield]'), [65, 0], '방어막 파괴 뒤 65');
  ok(ev(`play('boneBreak', A, [E[0]])`));
  eq(ev('[1000 - E[0].hp, E[0].status.rot]'), [17, 2], '뼈 깨기: 17 + 부패 2턴');
  eq(ev(`Fx.calc(A, null, GAME_CARDS.crush.fx[1], { id: 'crush' })`), 65);
  eq(ev(`Fx.calc(B, null, GAME_CARDS.crush.fx[1], { id: 'crush' })`), 50, '특성이 없는 대원은 50');
});

test('숨 고르기: 비축 15, 이번 턴 이 대원의 다른 카드는 못 쓴다 (다른 대원은 된다), 다음 턴에 풀린다', () => {
  const ev = setup(['crusher']);
  ok(ev(`play('breathe')`));
  eq(ev('[st.ap, st.reserve]'), [100, 15]);
  ok(ev(`Combat.cannotPlay(st, give('boneBreak'))`) === ev('TEXT.battle.lockedCard'));
  eq(ev(`Combat.cannotPlay(st, give('basicAttack', B))`), null);
  ev(`st.ap = 20; st.hand = []; Combat.endTurn(st)`);
  eq(ev('[st.ap, A.locked]'), [75, false], '20 + 40 + 비축 15');
});

// ---------- 불화살의 정수 ----------
test('불화살: 피해 11 + 화상 3턴 / 화살비: 적 전원 피해 11 + 화상 2턴', () => {
  const ev = setup(['archer']);
  ok(ev(`play('fireArrow', A, [E[2]])`));
  eq(ev('[1000 - E[2].hp, E[2].status.burn]'), [11, 3]);
  ok(ev(`play('arrowRain')`));
  eq(ev('E.map(function (e) { return [1000 - e.hp, e.status.burn]; })'), [[11, 2], [11, 2], [22, 5]]);
});

test('불붙은 화살촉: 이 대원이 건 화상은 턴마다 MAG×0.5 = 5 추가 (다른 대원의 화상은 기본 MAG×0.4 = 4만), 화상이 끝나면 사라진다', () => {
  const ev = setup(['archer']);
  ok(ev(`play('fireArrow', A, [E[0]])`));
  ev(`Status.apply(st, E[1], 'burn', 1, B); var h0 = E[0].hp, h1 = E[1].hp; Combat.endTurn(st)`);
  eq(ev('[h0 - E[0].hp, h1 - E[1].hp]'), [9, 4], 'MAG 10 × 0.4 = 4, +5');
  ev(`Status.cleanse(st, E[0])`);
  eq(ev('E[0].burnExtra'), undefined);
});

// ---------- 원한의 정수 ----------
test('실체 없음: 이 대원이 받는 물리 피해 -35% (마법 피해는 그대로)', () => {
  const ev = setup(['weeper'], [], ['hitter']);
  eq(ev(`Fx.calc(E[0], A, { op: 'dmg', kind: 'phys', stat: 'atk', k: 1 })`), 6);
  eq(ev(`Fx.calc(E[0], B, { op: 'dmg', kind: 'phys', stat: 'atk', k: 1 })`), 10);
  eq(ev(`Fx.calc(E[0], A, { op: 'dmg', kind: 'mag', stat: 'atk', k: 1 })`), 10);
  ev(`Combat.endTurn(st)`);
  eq(ev('A.hp'), 94, '적 턴 공격도 줄어든다');
});

test('흐느낌: 마법 피해 18 / 원한의 울음: 적 전원 약화 2턴 / 저승의 손: 마법 피해 22 + 빙결 2스택', () => {
  const ev = setup(['weeper']);
  ok(ev(`play('sob', A, [E[2]])`));
  eq(ev('1000 - E[2].hp'), 18);
  ok(ev(`play('grudgeWail')`));
  eq(ev('E.map(function (e) { return e.status.weak; })'), [2, 2, 2]);
  ok(ev(`play('netherHand', A, [E[1]])`));
  eq(ev('[1000 - E[1].hp, E[1].status.freeze]'), [22, 2]);
});

// ---------- 검은 경전의 정수 ----------
test('축복: 방어막 17 + 재생 2턴, 망자의 축복으로 다른 아군에게는 방어막 +40% (23)', () => {
  const ev = setup(['corpsePriest']);
  ok(ev(`play('blessing', A, [A])`));
  eq(ev('[A.shield, A.status.regen]'), [17, 2]);
  ok(ev(`play('blessing', A, [B])`));
  eq(ev('[B.shield, B.status.regen]'), [23, 2]);
  eq(ev(`Combat.preview(st, give('blessing').uid, [B.uid])[B.uid].shield`), 23, '미리보기도 23');
});

test('검은 기도: 아군 전원 격앙 2턴 + 1장 뽑기', () => {
  const ev = setup(['corpsePriest']);
  ev('filler(3)');
  ok(ev(`play('blackPrayer')`));
  eq(ev('[A.status.rage, B.status.rage, st.hand.length]'), [2, 2, 1]);
});

test('장례 기도: 아군 전원 회복 22 (다른 아군 30) + 가장 오래 남은 디버프 1종 해독', () => {
  const ev = setup(['corpsePriest']);
  ev(`A.hp = 50; B.hp = 50; A.status = { weak: 1, rot: 3 }; B.status = { burn: 4, poison: 5, weak: 1 }`);
  ok(ev(`play('funeralPrayer')`));
  eq(ev('[A.hp, B.hp]'), [72, 80]);
  eq(ev('[Object.keys(A.status), Object.keys(B.status)]'), [['weak'], ['burn', 'weak']], '부패(3턴), 중독(줄지 않음)이 지워진다');
});

// ---------- 저주받은 흙의 정수 ----------
test('저주 손길: 시드는 손길 마법 피해 12 + 약화 3턴, 부패의 저주 적 전원 마법 피해 4 + 부패 3턴 (카드 글도 3)', () => {
  const ev = setup(['graveWitch']);
  ok(ev(`play('witherTouch', A, [E[2]])`));
  eq(ev('[1000 - E[2].hp, E[2].status.weak]'), [12, 3]);
  ok(ev(`play('rotCurse')`));
  eq(ev('E.map(function (e) { return [1000 - e.hp, e.status.rot]; })'), [[4, 3], [4, 3], [16, 3]]);
  ok(ev(`play('witherTouch', B, [E[0]])`));
  eq(ev('E[0].status.weak'), 1, '특성이 없는 대원은 1턴');
  eq(ev(`Fx.statusAmount(A, GAME_CARDS.witherTouch.fx[1])`), 3);
});

test('저주 옮기기: 아군 → 적 순서로 고른다 (아군 후보 다음에 적 후보, 순서가 틀리면 못 쓴다)', () => {
  const ev = setup(['graveWitch']);
  ev('var c = give("curseShift")');
  eq(ev('Combat.pickCount(st, c)'), 2);
  eq(ev('Combat.targets(st, c, [])'), ev('[A.uid, B.uid]'));
  eq(ev('Combat.targets(st, c, [B.uid])'), ev('E.map(function (e) { return e.uid; })'));
  eq(ev('Combat.play(st, c.uid, [E[0].uid, B.uid])'), false, '적을 먼저 고르면 안 된다');
});

test('저주 옮기기: 디버프가 여럿이면 옮길 1종을 고른다. 아군은 모두 지워지고 적은 같은 값을 받는다 (플레이어 전용은 지우기만)', () => {
  const ev = setup(['graveWitch']);
  ev(`B.status = { weak: 2, burn: 3, exhaust: 2 }`);
  ok(ev(`play('curseShift', A, [B, E[1]])`));
  eq(ev('[st.pending.kind, st.pending.options]'), ['status', ['burn', 'weak']], '탈진은 후보가 아니다');
  ok(ev(`Piles.choose(st, ['weak'])`));
  eq(ev('[Object.keys(B.status).length, E[1].status.weak, E[1].status.burn]'), [0, 2, undefined]);
  eq(ev('st.discard.length'), 1);
});

test('저주 옮기기: 옮길 것이 1종이면 바로 옮기고, 플레이어 전용뿐이면 지우기만 한다', () => {
  const ev = setup(['graveWitch']);
  ev(`B.status = { poison: 6, exhaust: 1 }`);
  ok(ev(`play('curseShift', A, [B, E[2]])`));
  eq(ev('[st.pending, Object.keys(B.status).length, E[2].status.poison]'), [null, 0, 6]);
  ev(`A.status = { fracture: 2 }`);
  ok(ev(`play('curseShift', A, [A, E[0]])`));
  eq(ev('[Object.keys(A.status).length, Object.keys(E[0].status).length]'), [0, 0]);
});

// ---------- 런 ----------
test('보상 후보: 런의 첫 전투는 1번 자리가 이 전투 몬스터의 정수 (소환체 제외), 나머지는 몬스터 또는 공용', () => {
  const ev = load();
  ev(`run = Run.create(5); var st = { enemies: [{ key: 'ghoul' }, { key: 'archer' }, { key: 'weeper' }, { key: 'risenBone', summon: true }] }; var r = Run.rewardChoices(st, 'battle', 1)`);
  eq(ev('r.length'), 3);
  ok(ev('["ghoul", "archer", "weeper"].indexOf(r[0]) >= 0'), JSON.stringify(ev('r')));
  ok(ev('r.every(function (k) { return ["ghoul", "archer", "weeper"].indexOf(k) >= 0 || ESSENCE_GROUPS.common.indexOf(k) >= 0; })'));
});

// ---------- 실제 전투에서 막 쓰기 ----------
test('1막 정수 시험 파티로 여러 시드 전투: 쓸 수 있는 카드를 무작위로 써도 오류 없이 끝난다', () => {
  const ev = load();
  const out = ev(`var res = [];
    for (var seed = 1; seed <= 30; seed++) {
      var st = Combat.begin({ seed: seed, allies: DEV_SETUPS.ess1.allies, enemies: DEV_SETUPS.ess1.enemies });
      var r = Rng.make(seed * 13), guard = 0;
      while (!st.over && st.turn < 40 && guard++ < 2000) {
        if (st.pending) { Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st))); continue; }
        var can = st.hand.filter(function (c) { return !Combat.cannotPlay(st, c); });
        if (!can.length || Rng.next(r) < 0.1) { Combat.endTurn(st); continue; }
        var c = Rng.pick(r, can), picks = [];
        for (var i = 0; i < Combat.pickCount(st, c); i++) { var t = Combat.targets(st, c, picks).filter(function (id) { return picks.indexOf(id) < 0; }); picks.push(Rng.pick(r, t)); }
        if (!Combat.play(st, c.uid, picks.length ? picks : undefined)) throw new Error('못 씀 ' + c.id);
      }
      var total = st.deck.length + st.hand.length + st.discard.length + st.exile.length + (st.playing ? 1 : 0);
      res.push([st.over || 'turns', total]);
    } res`);
  out.forEach(x => eq(x[1], 28, '카드가 사라지거나 늘지 않는다 (정수 8개 = 28장)'));
  ok(out.filter(x => x[0] === 'win').length > 0, '이기는 판이 있다');
});
