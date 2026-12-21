// 보스 공통 규칙과 장송의 종 (구현 21번): 큰 보스 2칸, 페이즈, 다중 행동, 기절 내성, 보스 승리, 타종·종 멈추기·장송, 공명, 보스 고르기
'use strict';
const { load, test, eq, ok } = require('../lib');
const BOSSES_ACT1 = ['ashBride', 'funeralBell', 'graveDigger'];

// 시험용 보스: 3페이즈(60%·30%), 3페이즈는 행동 2개
const TEST_BOSS = `GAME_ENEMIES.testBoss = { name: '시험 보스', boss: true, hp: 100, atk: 10, phases: [
    { below: 1, acts: [{ id: 'hit', name: '때리기', w: 1, target: 'allyFront', fx: [{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1 }] }] },
    { below: 0.6, line: '둘', enter: [{ op: 'gimmick', key: 'mark', add: 1 }], acts: [{ id: 'hit2', name: '때리기2', w: 1, target: 'allyFront', fx: [{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1 }] }] },
    { below: 0.3, line: '셋', actions: 2, enter: [{ op: 'gimmick', key: 'mark', add: 10 }], acts: [
      { id: 'a', name: '가', w: 1, target: 'allyFront', fx: [{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1 }] },
      { id: 'b', name: '나', w: 1, target: 'allyFront', fx: [{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1 }] }] },
  ] };`;

function setup(enemies) {
  const ev = load();
  ev(TEST_BOSS + `
      var st = Combat.begin({ seed: 3, allies: [{ key: 'a', name: '갑' }, { key: 'b', name: '을' }], enemies: ${JSON.stringify((enemies || ['funeralBell', 'archer']).map(k => ({ key: k })))}, deck: [] });
      var A = st.allies[0], B = st.allies[1], E = st.enemies, bell = E[0];
      function card(fx, target) { GAME_CARDS.t = { name: '시험', type: 'skill', cost: 0, target: target || 'enemyAny', fx: fx };
        var c = { uid: st.nextUid++, id: 't', owner: A.uid }; st.hand.push(c); st.ap = 100; return c; }`);
  return ev;
}

// ---------- 큰 보스 ----------
test('큰 보스: 1·2열 2칸을 차지하고 동반 적은 3열. 어느 칸을 지정해도 보스, 전체 공격은 한 번만', () => {
  const ev = setup();
  eq(ev('[bell.pos, bell.size, E[1].pos, BattleState.slots(st, "enemy")]'), [1, 2, 3, 3]);
  eq(ev('[BattleState.unitAt(st, "enemy", 1).key, BattleState.unitAt(st, "enemy", 2).key, BattleState.unitAt(st, "enemy", 3).key]'), ['funeralBell', 'funeralBell', 'archer']);
  eq(ev('Combat.targets(st, card([], "enemy12"))'), ev('[bell.uid]'), '1·2열 = 보스만 (궁수는 3열)');
  ev(`Combat.play(st, card([{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1 }], 'enemyAll').uid)`);
  eq(ev('[bell.maxHp - bell.hp, 30 - E[1].hp]'), [10, 10]);
});

test('큰 보스: 밀기·당기기로 움직이지 않고 다른 유닛과 자리를 바꾸지 않는다. 앞 칸이 비면 통째로 당겨진다', () => {
  const ev = setup(['archer', 'funeralBell']);
  eq(ev('[E[0].pos, E[1].pos]'), [1, 2]);
  ev(`Pos.shift(st, E[1], -1, 1); Pos.shift(st, E[0], 1, 1); Pos.swap(st, E[0], E[1])`);
  eq(ev('[E[0].pos, E[1].pos]'), [1, 2], '그대로');
  ev(`Combat.damage(st, A, E[0], 999, 'phys', true)`);
  eq(ev('[E[1].pos, BattleState.unitAt(st, "enemy", 2).key]'), [1, 'funeralBell']);
});

test('큰 보스가 있으면 칸이 2개로 센다: 소환은 남은 빈 칸만큼 (보스 2 + 궁수 1 + 뼈 1 = 4)', () => {
  const ev = setup();
  ev(`Mon.summon(st, bell, 'risenBone'); Mon.summon(st, bell, 'risenBone')`);
  eq(ev('[E.length, E[2].pos, BattleState.slots(st, "enemy")]'), [3, 4, 4]);
});

// ---------- 페이즈 ----------
test('페이즈: 체력 50% 이하가 되면 바로 2페이즈. 전환 효과(뼈 소환·타종 +1)와 새 행동표, 이미 공개한 행동은 그대로 찾는다', () => {
  const ev = setup();
  ev(`bell.intent = { act: 'strike', target: null }; Combat.damage(st, A, bell, 110, 'phys', true)`);
  eq(ev('[bell.phase, Boss.get(bell, "toll"), E.filter(function (e) { return e.summon && e.hp > 0; }).length]'), [1, 1, 1], '칸이 1개뿐이라 뼈 1마리');
  eq(ev('Combat.acts(bell).map(function (a) { return a.id; })'), ['strike2', 'ring2', 'pull2', 'call']);
  eq(ev('Combat.act(bell, "strike").name'), '종 내려치기');
  ok(ev('st.events.some(function (e) { return e.type === "phase" && e.line.indexOf("금이 간다") >= 0; })'), '전환 문구');
});

test('페이즈: 적 턴 중에 넘으면 지금 행동이 끝난 뒤 전환한다', () => {
  const ev = setup();
  ev(`st.phase = 'enemy'; Combat.damage(st, A, bell, 110, 'phys', true)`);
  eq(ev('[bell.phase || 0, bell.phaseDue]'), [0, true]);
  ev('Boss.flush(st)');
  eq(ev('bell.phase'), 1);
});

test('페이즈: 한 번에 여러 문턱을 넘으면 전환 효과를 차례로 모두 발동한다', () => {
  const ev = setup(['testBoss']);
  ev(`Combat.damage(st, A, E[0], 80, 'phys', true)`);
  eq(ev('[E[0].phase, Boss.get(E[0], "mark")]'), [2, 11]);
  eq(ev('st.events.filter(function (e) { return e.type === "phase"; }).map(function (e) { return e.line; })'), ['둘', '셋']);
});

test('다중 행동: 행동 2개를 서로 다르게 고르고 둘 다 공개, 적 턴에 차례로 한다', () => {
  const ev = setup(['testBoss']);
  ev(`E[0].hp = 20; E[0].phase = 2; Combat.chooseIntents(st)`);
  const acts = ev('[E[0].intent.act, E[0].intent2.act]');
  eq(acts.slice().sort(), ['a', 'b']);
  ev(`Events.take(st); Combat.endTurn(st)`);
  eq(ev('st.events.filter(function (e) { return e.type === "enemy_act"; }).map(function (e) { return e.act; })').slice(0, 2), acts);
});

test('기절 내성: 보스가 기절에서 풀리면 2턴 동안 기절에 걸리지 않는다 (빙결 5스택은 피해만)', () => {
  const ev = setup(['testBoss']);
  ev(`Status.apply(st, E[0], 'stun', 1); Combat.endTurn(st)`);
  eq(ev('[E[0].status.stun, E[0].status.stunGuard]'), [undefined, 2]);
  eq(ev(`Status.apply(st, E[0], 'stun', 1)`), false);
  ev(`var h = E[0].hp; Status.apply(st, E[0], 'freeze', 5)`);
  eq(ev('[E[0].status.stun, h - E[0].hp]'), [undefined, 5], '최대 체력 5% 피해는 들어간다');
  ev(`Combat.endTurn(st); Combat.endTurn(st)`);
  eq(ev('E[0].status.stunGuard'), undefined, '2턴 뒤 사라진다');
  ok(ev(`Status.apply(st, E[0], 'stun', 1)`));
});

test('보스가 쓰러지면 승리하고, 남은 동반 적·소환체는 함께 사라진다', () => {
  const ev = setup();
  ev(`Mon.summon(st, bell, 'risenBone'); Combat.damage(st, A, bell, 999, 'phys', true); Combat.result(st)`);
  eq(ev('[st.over, E.filter(function (e) { return e.hp > 0; }).length]'), ['win', 0]);
});

// ---------- 장송의 종 ----------
test('공명: 스택당 받는 마법 피해 +6% (물리는 그대로), 최대 5스택, 대상의 턴 끝에 1씩 준다', () => {
  const ev = setup();
  ev(`Status.apply(st, A, 'resonance', 3)`);
  eq(ev(`Fx.calc(bell, A, { op: 'dmg', kind: 'mag', stat: 'mag', k: 1 })`), 16, '14 × 1.18');
  eq(ev(`Fx.calc(bell, A, { op: 'dmg', kind: 'phys', stat: 'atk', k: 1 })`), 14);
  ev(`Status.apply(st, A, 'resonance', 9)`);
  eq(ev('A.status.resonance'), 5);
  ev(`A.fresh = {}; bell.intent = null; E[1].intent = null; Combat.endTurn(st)`); // 적이 건 것처럼 (자기 턴에 걸린 것은 그 턴 끝에 줄지 않는다)
  eq(ev('A.status.resonance'), 4);
});

test('타종: 적 턴이 끝날 때마다 +1, 4가 되면 다음 행동이 장송(예고)으로 고정된다', () => {
  const ev = setup();
  ev(`bell.intent = { act: 'stagger' }; E[1].intent = null; Combat.endTurn(st)`);
  eq(ev('Boss.get(bell, "toll")'), 1);
  ev(`bell.gimmick.toll = 3; bell.intent = { act: 'stagger' }; E[1].intent = null; Combat.endTurn(st)`);
  eq(ev('[Boss.get(bell, "toll"), bell.intent.act]'), [4, 'knell']);
  ok(ev('Combat.act(bell, "knell").telegraph'), '예고형');
});

test('장송: 아군 전원 마법 피해 MAG×1.3 + 공명 스택 × 3, 그 뒤 공명과 타종이 0', () => {
  const ev = setup();
  ev(`bell.gimmick = { toll: 4 }; A.status.resonance = 2; bell.intent = { act: 'knell' }; Combat.enemyActOne(st, bell)`);
  eq(ev('[A.maxHp - A.hp, B.maxHp - B.hp]'), [26, 18], '14×1.3 = 18, 공명 2: 18.2×1.12 = 20 + 6');
  eq(ev('[A.status.resonance, Boss.get(bell, "toll")]'), [undefined, 0]);
});

test('종 멈추기: 한 아군 턴에 종의 체력을 30 이상 깎으면 그 턴 끝에 타종 -1 (29면 그대로)', () => {
  const ev = setup();
  ev(`bell.gimmick = { toll: 2 }; Combat.damage(st, A, bell, 29); Boss.allyTurnEnd(st)`);
  eq(ev('Boss.get(bell, "toll")'), 2);
  ev(`Combat.damage(st, A, bell, 30); Boss.allyTurnEnd(st)`);
  eq(ev('[Boss.get(bell, "toll"), bell.turnDmg]'), [1, 0]);
});

test('종 멈추기: 장송 예고 중이면 장송이 취소되고 종은 비틀거린다(행동 없음), 타종은 문턱 -2', () => {
  const ev = setup();
  ev(`bell.gimmick = { toll: 4 }; bell.intent = { act: 'knell' }; E[1].intent = null; Combat.damage(st, A, bell, 30); Events.take(st); Combat.endTurn(st)`);
  eq(ev('st.events.filter(function (e) { return e.type === "enemy_act" && e.unit === bell.uid; }).map(function (e) { return e.act; })'), ['stagger']);
  eq(ev('[A.hp, B.hp]'), [100, 100], '장송이 들어가지 않았다');
  eq(ev('Boss.get(bell, "toll")'), 3, '4 - 2 = 2, 적 턴 끝 +1');
});

test('2페이즈: 장송 문턱 3·멈추기 문턱 25, 종소리 부르기는 빈 칸이 없으면 울림', () => {
  const ev = setup();
  ev(`Combat.damage(st, A, bell, 110, 'phys', true)`);
  eq(ev('Boss.gauges(bell).map(function (g) { return g.max; })'), [3, 25]);
  eq(ev('Mon.resolve(st, bell, Combat.act(bell, "call")).id'), 'ring2', '보스 2 + 궁수 + 뼈 = 4칸');
});

// ---------- 런 ----------
test('보스 고르기: 막마다 후보 중 1종을 정해 저장하고, 보스 전투는 보스 + 동반 적 (막 보정, 종류 보정 없음)', () => {
  const ev = load();
  ev(`run = Run.create(9); ok1 = BOSS_POOL[1].indexOf(run.map.acts[0].boss.key) >= 0; run.map.acts[0].boss.key = 'funeralBell'; var id = run.map.acts[0].boss.id; Run.enter(id); var s = Run.battleSetup(id)`);
  ok(ev('ok1'), '1막 후보 중 하나');
  const keys = ev('var k = {}; for (var i = 1; i <= 40; i++) k[Run.create(i).map.acts[0].boss.key] = 1; Object.keys(k).sort()');
  eq(keys, BOSSES_ACT1, '시드가 다르면 다른 보스도 나온다');
  eq(ev('s.enemies.map(function (e) { return e.key; })'), ['funeralBell', 'archer']);
  eq(ev('[s.enemies[0].hp, s.enemies[0].atk, s.enemies[0].mag]'), [235, 18, 18], '210×1.12, 14×1.3');
  ok(ev('s.title.indexOf("장송의 종") >= 0'), '제목에 보스 이름');
  ev('run = Run.create(9); run.map.acts[0].boss.key = "funeralBell"; var saved = JSON.parse(JSON.stringify(run))');
  eq(ev('saved.map.acts[0].boss.key'), 'funeralBell', '저장에 들어간다');
});

test('장송의 종과 여러 시드로 무작위 전투: 오류 없이 끝나고, 2페이즈·장송·종 멈추기가 실제로 일어난다', () => {
  const ev = load();
  const out = ev(`var seen = { phase: 0, knell: 0, stop: 0, win: 0, lose: 0 };
    for (var seed = 1; seed <= 30; seed++) {
      var st = Combat.begin({ seed: seed, allies: DEV_SETUPS.ess1.allies.slice(0, 2), enemies: [Run.scaled('funeralBell', 1, 'boss'), Run.scaled('archer', 1, 'boss')] });
      var r = Rng.make(seed * 7), guard = 0;
      while (!st.over && st.turn < 60 && guard++ < 3000) {
        if (st.pending) { Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st))); continue; }
        var can = st.hand.filter(function (c) { return !Combat.cannotPlay(st, c); });
        if (!can.length || Rng.next(r) < 0.1) { Combat.endTurn(st); continue; }
        var c = Rng.pick(r, can), picks = [];
        for (var i = 0; i < Combat.pickCount(st, c); i++) { var t = Combat.targets(st, c, picks).filter(function (id) { return picks.indexOf(id) < 0; }); picks.push(Rng.pick(r, t)); }
        if (!Combat.play(st, c.uid, picks.length ? picks : undefined)) throw new Error('못 씀 ' + c.id);
      }
      st.events.forEach(function (e) { if (e.type === 'phase') seen.phase++; if (e.type === 'enemy_act' && e.act === 'knell') seen.knell++; if (e.type === 'bell_stop') seen.stop++; });
      if (st.over) seen[st.over]++;
    } seen`);
  ok(out.phase > 0 && out.knell > 0 && out.stop > 0, JSON.stringify(out));
  eq(out.win + out.lose, 30, '모두 승패가 난다: ' + JSON.stringify(out));
});
