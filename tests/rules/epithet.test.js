// 수식어 (2026-12-23, data/epithets.js, js/engine/epithet.js, data/events3.js): 종류마다 특성 하나, 이벤트에서만 바뀐다
'use strict';
const { load, test, eq, ok } = require('../lib');

// 수식어 하나씩 단 아군 A(1열)·B(2열)와 적 둘. pct = A가 적 1에게 주는 피해 %, 카드 id를 주면 그 카드로
const SETUP = `Run.create(7); var P = run.party, M = P.members;
  function fight(key, opt) { var o = opt || {}; M[0].title = EPITHETS[key].name; M[1].title = '시험';  M.forEach(function (m) { m.hp = m.maxHp; m.marks = []; m.essences = []; });
    if (o.marks) o.marks.forEach(function (k) { Mark.add(M[0], k, 'perm'); });
    var st = Combat.begin({ allies: Party.battleAllies(P), enemies: ['graveKeeper', 'archer'], seed: 3 }); return st; }
  function calc(src, t, card, kind) { return Fx.pct(src, t, 'dmg', { op: 'dmg', kind: kind || 'phys', stat: 'atk', k: 1 }, card); }
  function room(key) { run.rooms = []; run.inNode = null; if (!run.map) Run.explore(); var r = run.map.cells.find(function (c) { return !c.goal && !c.done; });
    r.type = 'event'; r.known = true; r.terrain = []; run.rooms = [r]; Run.enter(r.id); RunEvent.start(); r.event = { key: key, page: null }; return r; }
  function pick(label, who) { var i = RunEvent.scene().choices.findIndex(function (c) { return c.label === label; }); if (i < 0) throw new Error('선택지 없음 ' + label); return RunEvent.choose(i, who); }`;
const fresh = () => { const ev = load(); ev(SETUP); return ev; };

test('자료: 긍정·중립·부정이 14개 이상씩, 이름이 겹치지 않고, 저마다 다른 특성과 설명이 있다. 부정은 모두 뒤집힐 긍정이 있다', () => {
  const ev = load();
  const E = ev('EPITHETS'), K = Object.keys(E);
  ['good', 'zero', 'bad'].forEach(t => ok(K.filter(k => E[k].type === t && !E[k].only).length >= 14, t));
  eq(new Set(K.map(k => E[k].name)).size, K.length);
  eq(new Set(K.map(k => JSON.stringify(E[k].trait))).size, K.length);
  ok(K.every(k => E[k].desc && E[k].line && Object.keys(E[k].trait).length));
  eq(K.filter(k => (E[k].type === 'bad') !== !!E[k].turn), []);
  ok(K.filter(k => E[k].turn).every(k => E[E[k].turn].type === 'good'));
  eq(['회색', '말없는', '재투성이', '창백한', '외눈', '낡은', '눈먼', '절름발이', '맨발의', '검은', '수척한', '늙은', '떠돌이', '그을린', '이름 없는', '마지막', '젖은', '굶주린', '쉰 목소리', '부러진'].filter(n => !K.some(k => E[k].name === n)), [], '옛 저장의 수식어가 모두 남아 있다');
});

test('자료: 특성의 효과 이름은 모두 규칙 코드가 읽는 것이다 (오타면 아무 일도 일어나지 않는다)', () => {
  const fs = require('fs'), path = require('path'), { ROOT } = require('../lib'), ev = load();
  const src = ['js/engine/epithet.js', 'js/engine/trait.js', 'js/engine/status.js', 'js/engine/combat.js', 'js/engine/effects.js', 'js/run.js', 'js/runmap.js'].map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  const bad = [];
  ev('Object.keys(EPITHETS).map(function (k) { return [k, EPITHETS[k].trait]; })').forEach(([k, t]) => Object.keys(t).forEach(x => { if (!new RegExp('[.]' + x + '\\b|"' + x + '"').test(src)) bad.push(k + '.' + x); }));
  eq(bad, []);
  ok(ev('Object.keys(EPITHETS).every(function (k) { return Object.keys(EPITHETS[k].trait.startStatus || {}).concat(Object.keys(EPITHETS[k].trait.statusPlus || {})).every(function (s) { return !!GAME_STATUS[s]; }); })'));
});

test('피해: 늘 붙는 %, 자리, 체력, 방어막, 카드 비용과 순서', () => {
  const ev = fresh();
  ev(`function A(key, f, opt) { var st = fight(key, opt), a = st.allies[0], b = st.allies[1], e = st.enemies[0]; e.shield = 0; return f(a, b, e, st); }
    var atk = Object.keys(GAME_CARDS).find(function (k) { return GAME_CARDS[k].type === 'attack' && GAME_CARDS[k].cost === 10; }), big = Object.keys(GAME_CARDS).find(function (k) { return GAME_CARDS[k].type === 'attack' && GAME_CARDS[k].cost >= 40; });
    var one = { id: atk, multi: false }, many = { id: atk, multi: true };`);
  const v = c => ev(c);
  eq(v("A('gray', function (a, b, e) { return [calc(a, e), calc(e, a)]; })"), [-8, -12]);
  eq(v("A('black', function (a, b, e) { return [calc(a, e, null, 'mag'), calc(a, e)]; })"), [14, -14]);
  eq(v("A('brave', function (a, b, e) { var x = calc(a, e); a.pos = 2; return [x, calc(a, e)]; })"), [14, 0]);
  eq(v("A('limping', function (a, b, e) { var x = [calc(a, e), calc(e, a)]; a.pos = 3; return x.concat(calc(a, e), calc(e, a)); })"), [0, 18, 10, 0]);
  eq(v("A('scared', function (a, b, e) { var x = calc(a, e); a.hp = a.maxHp / 2; return [x, calc(a, e)]; })"), [12, -25]);
  eq(v("A('steadfast', function (a, b, e) { var x = calc(a, e); a.shield = 5; return [x, calc(a, e)]; })"), [0, 14]);
  eq(v("A('oneEyed', function (a, b, e) { var x = calc(a, e); e.shield = 5; return [x, calc(a, e)]; })"), [25, -10]);
  eq(v("A('trembling', function (a, b, e) { var x = calc(a, e, one); a.atkUsed = true; return [x, calc(a, e, one)]; })"), [-22, 12]);
  eq(v("A('blind', function (a, b, e) { return [calc(a, e, one), calc(a, e, many)]; })"), [-14, 16]);
  eq(v("A('heavy', function (a, b, e) { return [calc(a, e, one), calc(a, e, { id: big })]; })"), [-12, 18]);
});

test('시너지: 저주, 내 디버프, 화상, 빈 정수 칸, 남은 아군 수에 따라 달라진다', () => {
  const ev = fresh();
  eq(ev("[[], ['plague'], ['plague', 'dimEyes', 'dryWound', 'hungerMark']].map(function (l) { var st = fight('cursed', { marks: l }); return calc(st.allies[0], st.enemies[0]); })"), [0, 12, 36]);
  eq(ev("var st = fight('crushed'), a = st.allies[0], x = calc(a, st.enemies[0]); Status.apply(st, a, 'poison', 3); [Status.has(a, 'rot'), x, calc(a, st.enemies[0])]"), [true, 7, 14]);
  eq(ev("var st = fight('scorched'), e = st.enemies[0], x = calc(st.allies[0], e); Status.apply(st, e, 'burn', 2); [Status.has(st.allies[0], 'burn'), x, calc(st.allies[0], e)]"), [true, 0, 22]);
  eq(ev("var st = fight('nameless'), a = st.allies[0], x = [calc(a, st.enemies[0]), calc(st.enemies[0], a)]; a.ess = ['x', 'y', 'z', 'w']; x.concat(calc(a, st.enemies[0]))"), [16, -16, 0]);
  eq(ev("var st = fight('last'); [0, 1, 2, 3].map(function (n) { st.allies[0].allyN = n; return calc(st.allies[0], st.enemies[0]); })"), [20, 10, 0, -10]);
  eq(ev("var st = fight('forsaken'); [Status.has(st.allies[0], 'counter'), calc(st.enemies[0], st.allies[0])]"), [true, 5]);
  eq(ev("var st = fight('hoarse'), a = st.allies[0]; [Fx.pct(a, st.allies[1], 'heal'), Fx.pct(a, a, 'heal')]"), [-30, 0]);
  eq(ev("var st = fight('silent'), a = st.allies[0]; [Fx.pct(a, a, 'shield'), Fx.pct(a, st.allies[1], 'shield')]"), [25, -20]);
});

test('정수 특성과 더해진다: 같은 이름의 숫자는 합, 상태 지속도 합', () => {
  const ev = fresh();
  eq(ev("[Trait.of([], 'swift').firstAttack, Trait.of([], 'embered').statusPlus.burn, Trait.of([], null).firstAttack === undefined]"), [18, 1, true]);
  const k = ev("Object.keys(GAME_ESSENCES).find(function (k) { return (GAME_ESSENCES[k].trait || {}).firstAttack; })");
  eq(ev(`Trait.of(['${k}'], 'swift').firstAttack`), ev(`GAME_ESSENCES['${k}'].trait.firstAttack`) + 18);
});

test('전투 시작: 체력 잃기는 1을 남기고, 중독·격앙이 걸린다. 전투 밖: 식량, 시야, 골드', () => {
  const ev = fresh();
  eq(ev("var st = fight('bleeding'); st.allies[0].hp"), 92);
  eq(ev("M[0].title = '피 흘리는'; M[0].hp = 3; var s2 = Combat.begin({ allies: Party.battleAllies(P), enemies: ['archer'], seed: 1 }); s2.allies[0].hp"), 1);
  eq(ev("var st = fight('feverish'); [st.allies[0].status.poison, Status.has(st.allies[0], 'rage')]"), [3, true]);
  eq(ev("M[0].title = M[1].title = '시험'; var n = Run.eatNeed(), s = Run.sight(); M[0].title = '굶주린'; M[1].title = '떠돌이'; [Run.eatNeed() - n, Math.round((Run.sight() - s) * 100), Epithet.partySum(P, 'winGold')]"), [1, 25, 0]);
});

test('새 원정: 수식어는 겹치지 않고, 처음 둘이 모두 부정이지는 않다. 선술집 값은 긍정이 비싸고 부정이 싸다', () => {
  const ev = load();
  ok(ev("(function () { for (var s = 1; s <= 300; s++) { Run.create(s); var t = run.party.members.map(function (m) { return Epithet.of(m); }); if (!t[0] || !t[1] || t[0] === t[1] || (t[0].type === 'bad' && t[1].type === 'bad')) return false; } return true; })()"));
  eq(ev("['단단한', '회색', '눈먼'].map(function (t) { return Run.offerPrice({ title: t, hp: 100, atk: 10, def: 10, mag: 10, essences: [] }); })"), [55, 40, 25]);
});

test('수식어를 바꾸는 이벤트: 고르기 3개, 맞바꾸기, 오명 뒤집기, 이름 지우기. 바뀐 이름은 파티 안에서 겹치지 않는다', () => {
  const ev = fresh();
  ev("run.gold = 300; run.food = 15; M[0].title = '절름발이'; M[1].title = '회색'; room('nameMason'); pick('새 이름을 새긴다', M[0].key); var sc = RunEvent.scene()");
  eq(ev("[sc.choices.length, sc.choices.every(function (c) { return EPITHETS[c.epiKey].type === 'good'; }), M[0].title]"), [3, true, '절름발이']);
  ev('var want = sc.choices[1].label; RunEvent.choose(1)'); eq(ev('[M[0].title === want, run.inNode]'), [true, null]);
  ev("room('namesWell'); M[0].title = '검은'; pick('맨 앞 대원과 맞바꾼다', M[1].key)"); eq(ev('[M[0].title, M[1].title]'), ['회색', '검은']);
  eq(ev("room('namesWell'); pick('맨 앞 대원과 맞바꾼다', M[0].key)"), null, '맨 앞 대원은 고를 수 없다');
  ev("M[1].title = '절름발이'; var r = room('washTrial'); pick('그 이름을 걸고 싸운다', M[1].key); RunEvent.battleWon(r, null)"); eq(ev('M[1].title'), '굳센');
  eq(ev("RunEvent.can('washTrial', 1)"), false, '부정 수식어가 없으면 나오지 않는다');
  ev("room('nameStone'); pick('이름을 긁어낸다', M[0].key)"); eq(ev('[M[0].title, RunEvent.mem("stone")]'), ['이름 없는', 'erased']);
  ev("run.party.members.forEach(function (m) { m.title = '시험'; }); for (var i = 0; i < 40; i++) RunEvent.apply({ op: 'epi', who: 'all' }, { out: { lines: [] } });");
  ok(ev('M[0].title !== M[1].title && !!Epithet.of(M[0]) && !!Epithet.of(M[1])'));
});

test('수식어는 수식어 이벤트와 망각의 우물에서만 바뀐다', () => {
  const ev = load();
  eq(ev("Object.keys(GAME_EVENTS).filter(function (k) { var hit = false; Codex.walk(GAME_EVENTS[k], function (f) { if (/^epi/.test(f.op)) hit = true; }); return hit; }).sort()"), ['lethe', 'nameMason', 'nameStone', 'namesWell', 'rumorCrow', 'stoneAgain', 'washTrial']);
});
