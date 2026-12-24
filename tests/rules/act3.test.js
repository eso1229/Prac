// 3막 일반 적 (3막 구현 1번, content/enemies-act3.md): 얼음 껍질·서리·벼린 얼음, 빙결을 쓰는 적 8종, 3막 조합표
'use strict';
const { load, test, eq, ok } = require('../lib');

// 아군 3명(체력 100) 대 주어진 적들. 적 스탯은 데이터 그대로(보정 없음)
function setup(enemies) {
  const ev = load();
  ev(`var st = Combat.begin({ seed: 2, allies: [{ key: 'a', name: '갑' }, { key: 'b', name: '을' }, { key: 'c', name: '병' }], enemies: ${JSON.stringify(enemies.map(k => ({ key: k })))}, deck: [] });
      var A = st.allies[0], B = st.allies[1], C = st.allies[2], E = st.enemies;
      function act(u, id, target) { u.intent = { act: id, target: target ? target.uid : null }; Combat.enemyAct(st, u); }
      function fz() { return st.allies.map(function (u) { return u.status.freeze || 0; }); }
      function hit(t, k) { Fx.run(st, { owner: A, targets: [t], kills: 0, single: true }, [{ op: 'dmg', stat: 'atk', k: k || 1 }]); }`);
  return ev;
}

test('3막 조합표: 첫 방 3·2마리 5·3마리 7, 적 키가 모두 있고 칸이 4 이하. 첫 전투는 첫 방 풀, 3막 보정이 걸린다', () => {
  const ev = load();
  eq(ev('["first", "two", "three"].map(function (p) { return GAME_ENCOUNTERS[3][p].length; })'), [3, 5, 7]);
  ok(ev('["first", "two", "three"].every(function (p) { return GAME_ENCOUNTERS[3][p].every(function (c) { return c.enemies.length <= 4 && c.enemies.every(function (k) { return !!GAME_ENEMIES[k]; }); }); })'));
  ev('Run.create(3)');
  ok(ev('GAME_ENCOUNTERS[3].first.some(function (c) { return c.id === Run.pickCombo({ id: "z", act: 3, floor: 1 }).id; })'));
  ok(ev('Run.scaled("glacierButcher", 3, "battle").hp > Run.scaled("glacierButcher", 2, "battle").hp'));
});

test('얼음 껍질: 공격 피해 절반, 맞을 때마다 1겹. 연타는 여러 겹. 상태 이상 피해는 그대로, 화상을 걸면 1겹 더', () => {
  const ev = setup(['frostWarden']);
  eq(ev('E[0].status.iceShell'), 3);
  ev('A.atk = 20; hit(E[0])');
  eq(ev('[E[0].maxHp - E[0].hp, E[0].status.iceShell]'), [10, 2]);
  ev('Fx.run(st, { owner: A, targets: [E[0]], kills: 0, single: true }, [{ op: "dmg", stat: "atk", k: 1, hits: 3 }])');
  eq(ev('[E[0].maxHp - E[0].hp, Status.has(E[0], "iceShell")]'), [10 + 10 + 10 + 20, false], '두 번은 절반, 껍질이 없어진 뒤는 그대로');
  ev('E[0].hp = 85; act(E[0], "brace")');
  eq(ev('[E[0].status.iceShell, Status.has(E[0], "taunt")]'), [2, true]);
  ev('Combat.damage(st, null, E[0], 6, "poison", true)');
  eq(ev('[E[0].hp, E[0].status.iceShell]'), [79, 2]);
  ev('Status.apply(st, E[0], "burn", 2, A)');
  eq(ev('E[0].status.iceShell'), 1);
  ev('act(E[0], "brace"); act(E[0], "brace")');
  eq(ev('E[0].status.iceShell'), 4, '최대 4겹');
});

test('대원이 두른 껍질은 30%만 줄인다. 미리보기도 껍질을 계산하고 원래 상태는 그대로다', () => {
  const ev = setup(['frostWarden']);
  ev('Status.apply(st, B, "iceShell", 1); Combat.damage(st, E[0], B, 20, "phys")');
  eq(ev('[B.maxHp - B.hp, Status.has(B, "iceShell")]'), [14, false]);
  ev('st.hand = [{ uid: 900, id: "attack", owner: A.uid }]; if (!GAME_CARDS.attack) st.hand[0].id = Object.keys(GAME_CARDS).find(function (k) { return GAME_CARDS[k].target === "enemyAny" && GAME_CARDS[k].fx.length === 1 && GAME_CARDS[k].fx[0].op === "dmg" && !GAME_CARDS[k].fx[0].hits; }); var f = GAME_CARDS[st.hand[0].id].fx[0]');
  eq(ev('Combat.preview(st, 900, [E[0].uid])[E[0].uid].hp'), ev('Math.floor(Fx.calc(A, E[0], f) / 2)'));
  eq(ev('E[0].status.iceShell'), 3);
});

test('한기 가죽: 아군 빙결 1스택마다 -4%, 최대 40%. 들이마시기: 빙결을 1씩 없애고 스택마다 최대 체력 3% 회복, 빙결이 없으면 짓밟기', () => {
  const ev = setup(['iceGorger']);
  ev('A.atk = 50; A.status.freeze = 2; B.status.freeze = 3; hit(E[0])');
  eq(ev('E[0].maxHp - E[0].hp'), 40, '50 × 80%');
  ev('A.status.freeze = B.status.freeze = C.status.freeze = 4; hit(E[0])');
  eq(ev('E[0].maxHp - E[0].hp'), 40 + 22, '빙결 4스택인 갑의 피해 -25%(37) × 60%');
  ev('C.status = {}; E[0].hp = 50; act(E[0], "inhale")');
  eq(ev('[fz(), E[0].hp]'), [[3, 3, 0], 56]);
  ev('st.allies.forEach(function (u) { u.status = {}; }); act(E[0], "inhale")');
  eq(ev('[E[0].hp, 300 - A.hp - B.hp - C.hp]'), [56, 15]);
});

test('사냥개: 빙결이 가장 많은 아군을 물고, 2스택 이상이면 골절. 도발이 먼저다', () => {
  const ev = setup(['snowHound']);
  ev('A.status.freeze = 1; C.status.freeze = 2; act(E[0], "pounce")');
  eq(ev('[C.maxHp - C.hp, Status.has(C, "fracture")]'), [18, true]);
  ev('Status.apply(st, B, "taunt", 1); act(E[0], "pounce")');
  eq(ev('[B.hp < 100, Status.has(B, "fracture")]'), [true, false]);
});

test('도살자: 2스택 이상이 있어야 깨뜨리기를 고르고 그 대원을 예고한다. 예고한 빙결은 줄지 않고, 실행하면 스택만큼 아프다. 빙결을 풀면 약해진다', () => {
  const ev = setup(['glacierButcher']);
  const pick = () => ev('(function () { var n = 0; for (var i = 0; i < 200; i++) { E[0].hist = []; var it = Combat.pickIntent(st, E[0], null); if (it.act === "shatter") { n++; if (it.target !== B.uid) return -1; } } return n; })()');
  ev('B.status.freeze = 1');
  eq(pick(), 0);
  ev('B.status.freeze = 3; A.status.freeze = 1; A.fresh = {}; B.fresh = {}');
  const n = pick();
  ok(n > 110 && n < 170, '70%쯤: ' + n);
  ev('Status.turnEnd(st, "ally")');
  eq(ev('fz()'), [0, 3, 0], '예고한 대상만 그대로');
  ev('act(E[0], "shatter", B)');
  eq(ev('[B.maxHp - B.hp, Status.has(B, "freeze")]'), [27, false], '16 × (0.8 + 0.3 × 3)');
  ev('B.hp = 100; act(E[0], "shatter", B)');
  eq(ev('B.maxHp - B.hp'), 12, '빙결을 풀어 두면 0.8만');
});

test('투척꾼: 도발에 끌리지 않는다. 쪼개지는 고드름은 옆 칸에 절반, 얼음 송곳은 방어막을 두 배로 깎는다', () => {
  const ev = setup(['icicleThrower']);
  ev('Status.apply(st, A, "taunt", 2)');
  eq(ev('[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20].some(function () { return Combat.aimAlly(st, E[0]) !== A; })'), true);
  ev('act(E[0], "splitIcicle", B)');
  eq(ev('st.allies.map(function (u) { return u.maxHp - u.hp; })'), [4, 12, 6], '옆 칸도 (도발한 갑은 20% 덜 맞는다)');
  ev('st.allies.forEach(function (u) { u.status = {}; u.hp = 100; u.shield = 10; }); act(E[0], "iceAwl")');
  eq(ev('st.allies.map(function (u) { return [u.shield, 100 - u.hp]; }).sort()'), [[0, 7], [10, 0], [10, 0]], '방어막 10이 5만 막는다');
  ev('st.allies.forEach(function (u) { u.hp = 100; u.shield = 30; }); act(E[0], "iceAwl")');
  eq(ev('st.allies.map(function (u) { return [u.shield, 100 - u.hp]; }).sort()'), [[30, 0], [30, 0], [6, 0]]);
});

test('숨결: 한파는 이미 언 아군에게 2. 세공사: 껍질은 가장 적은 다른 적에게, 벼린 얼음은 다음 적 턴 끝까지 공격마다 빙결 +1', () => {
  const ev = setup(['frostWarden', 'iceCarver', 'snowHound', 'frostBreath']);
  ev('A.status.freeze = 1; act(E[3], "coldSnap")');
  eq(ev('fz()'), [3, 1, 1]);
  ev('act(E[1], "coat"); act(E[1], "coat")');
  eq(ev('E.map(function (e) { return e.status.iceShell || 0; })'), [3, 0, 2, 2], '사냥개 다음 숨결');
  ev('st.phase = "enemy"; act(E[1], "hone"); Status.turnEnd(st, "enemy")');
  eq(ev('E.map(function (e) { return e.status.honed; })'), [1, 1, 1, 1]);
  ev('st.allies.forEach(function (u) { u.status = {}; }); Status.apply(st, C, "taunt", 2); act(E[2], "tear")');
  eq(ev('fz()'), [0, 0, 1], '두 번 물어도 1스택');
  ev('st.allies.forEach(function (u) { u.status = {}; }); act(E[0], "iceShards"); Status.turnEnd(st, "enemy")');
  eq(ev('[fz(), Status.has(E[0], "honed")]'), [[1, 1, 1], false]);
});

test('서리: 다음 턴에 뽑은 카드 N장이 얼어 비용 +10, 턴이 끝나면 녹는다. 화상 카드를 쓰면 모두 녹는다. 남긴 언 카드는 도둑의 방어막', () => {
  const ev = load();
  ev(`var st = Combat.begin({ seed: 4, allies: [{ key: 'a', name: '갑' }, { key: 'b', name: '을' }], enemies: [{ key: 'breathThief', hp: 900 }] }), E = st.enemies, A = st.allies[0];
      function iced() { return st.hand.filter(function (c) { return Frost.iced(st, c); }); }
      function next(id) { E[0].intent = id ? { act: id, target: null } : null; Combat.endTurn(st); }`);
  ev('next("stealBreath")');
  eq(ev('[iced().length, Status.has(A, "frost"), Combat.cost(st, iced()[0]) - Combat.data(iced()[0]).cost]'), [2, false, 10]);
  ev('next(null)');
  eq(ev('[E[0].shield, iced().length]'), [16, 0], '언 카드 2장을 남겼다');
  ev('next("stealBreath")');
  const burn = ev('Object.keys(GAME_CARDS).find(function (k) { var d = GAME_CARDS[k]; return d.target === "enemyAny" && Frost.burns(d.fx); })');
  ok(burn, '화상을 거는 카드가 있다');
  ev(`st.hand.push({ uid: 990, id: ${JSON.stringify(burn)}, owner: A.uid }); st.ap = 100; Combat.play(st, 990, E[0].uid)`);
  eq(ev('iced().length'), 0);
  ev('Status.apply(st, A, "frost", 2); Status.apply(st, A, "frost", 2)');
  eq(ev('A.status.frost'), 3, '최대 3');
});

test('3막 조합마다 자동 전투가 끝까지 간다', () => {
  const ev = load();
  ev(`function run1(ids, seed) { var st = Combat.begin({ seed: seed, allies: ['graveKeeper', 'archer', 'fireMonk', 'ghoul'].map(function (e, i) { return { key: 'h' + i, name: 'h' + i, hp: 260, atk: 40, mag: 40, essences: GAME_ESSENCES[e] ? [e] : [] }; }), enemies: ids.map(function (k) { return Run.scaled(k, 3, "battle"); }) });
    for (var t = 0; t < 40 && !st.over; t++) { for (var i = 0; i < 30 && !st.over; i++) { if (st.pending) { Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st))); continue; }
      var c = st.hand.find(function (x) { return !Combat.cannotPlay(st, x); }); if (!c) break; var n = Combat.pickCount(st, c), p = []; while (p.length < n) { p.push(Combat.targets(st, c, p).filter(function (x) { return p.indexOf(x) < 0; })[0]); } if (!Combat.play(st, c.uid, p)) break; }
      if (st.over) break; if (st.pending) continue; Combat.endTurn(st); while (st.pending) Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st))); }
    return st.over || "none"; }`);
  const bad = ev('(function () { var out = []; ["first", "two", "three"].forEach(function (p) { GAME_ENCOUNTERS[3][p].forEach(function (c, i) { var r = run1(c.enemies, 7 + i); if (r === "none") out.push(c.id); }); }); return out; })()');
  eq(bad, []);
});

test('3막 엘리트 조합: 3종, 기본·강화 모두 데이터에 있는 적', () => {
  const ev = load();
  eq(ev('GAME_ENCOUNTERS[3].elite.map(function (e) { return e.id; })'), ['frozenCaptain', 'blizzardHunter', 'frostMidwife']);
  ok(ev('GAME_ENCOUNTERS[3].elite.every(function (e) { return e.base.length === 2 && e.strong.length === 3 && e.base.concat(e.strong).every(function (k) { return !!GAME_ENEMIES[k]; }) && GAME_ENEMIES[e.id].elite; })'));
});

test('근위대장: 껍질을 깨면 깨어나되 그 턴은 쉰다. 두 번째 적 턴까지 못 깨면 스스로 깨어나 바로 움직이고 격앙', () => {
  const ev = setup(['frozenCaptain']);
  eq(ev('[E[0].sleep, E[0].intent.act, Boss.gauges(E[0])[0].key]'), [2, 'iceStance', 'wake']);
  ev('Combat.endTurn(st)');
  eq(ev('[300 - A.hp - B.hp - C.hp, E[0].sleep, E[0].intent.act !== "iceStance"]'), [0, 1, true], '깨어나서 할 행동을 미리 보여 준다');
  ev('for (var i = 0; i < 3; i++) hit(E[0], 0.1)');
  eq(ev('[E[0].sleep, E[0].intent.act]'), [0, 'iceStance']);
  ev('Combat.endTurn(st)');
  eq(ev('[300 - A.hp - B.hp - C.hp, Status.has(E[0], "rage"), E[0].intent.act !== "iceStance"]'), [0, false, true]);
  const e2 = setup(['frozenCaptain']);
  e2('Combat.endTurn(st); E[0].intent = { act: "guardSpear", target: null }; Combat.endTurn(st)');
  eq(e2('[300 - A.hp - B.hp - C.hp, E[0].status.rage, E[0].status.iceShell]'), [29, 2, 3], '17 × (1 + 기세 50% + 격앙 25%)');
});

test('흐트러짐 없이: 체력을 1이라도 잃으면 +50%가 사라진다. 방어막만 깎으면 남는다. 적 턴이 끝나면 다시', () => {
  const ev = setup(['frozenCaptain']);
  eq(ev('Mon.dmgPct(E[0], A, {})'), 0, '얼어 있는 동안에는 없다');
  ev('Status.remove(st, E[0], "iceShell"); E[0].shield = 5; Combat.damage(st, A, E[0], 5, "phys")');
  eq(ev('Mon.dmgPct(E[0], A, {})'), 50);
  ev('Combat.damage(st, null, E[0], 1, "poison", true)');
  eq(ev('Mon.dmgPct(E[0], A, {})'), 0);
  ev('Frost.enemyTurnEnd(st)');
  eq(ev('[Mon.dmgPct(E[0], A, {}), Boss.gauges(E[0])[0].value]'), [50, '+50%']);
});

test('눈발: 2로 시작해 적 턴 끝마다 +2(최대 5), 맞을 때마다 -1, 1마다 +10%. 휘몰아치기는 네 번', () => {
  const ev = setup(['blizzardHunter']);
  eq(ev('[E[0].snow, Mon.dmgPct(E[0], A, {})]'), [2, 20]);
  ev('Fx.run(st, { owner: A, targets: [E[0]], kills: 0 }, [{ op: "dmg", stat: "atk", k: 0.1, hits: 3 }])');
  eq(ev('E[0].snow'), 0);
  ev('act(E[0], "flurry")');
  eq(ev('[300 - A.hp - B.hp - C.hp, st.events.filter(function (e) { return e.type === "damage" && e.src === E[0].uid; }).length]'), [16, 4]);
  ev('for (var i = 0; i < 3; i++) Frost.enemyTurnEnd(st)');
  eq(ev('E[0].snow'), 5);
});

test('산파: 다른 적이 처음 40% 아래로 내려가면 껍질 2. 아이를 공격으로 잡으면 격앙, 소환은 전투에 3번·동시에 2마리. 산파가 쓰러지면 아이도', () => {
  const ev = setup(['iceGorger', 'frostMidwife']);
  ev('E[0].hp = 50; Combat.damage(st, A, E[0], 10, "phys")');
  eq(ev('E[0].status.iceShell'), 2);
  ev('Status.remove(st, E[0], "iceShell"); Combat.damage(st, A, E[0], 1, "phys"); E[1].hp = 10; Combat.damage(st, A, E[1], 1, "phys")');
  eq(ev('[Status.has(E[0], "iceShell"), Status.has(E[1], "iceShell")]'), [false, false], '한 번만, 산파 자신은 아니다');
  ev('E[1].hp = 90; act(E[1], "deliver"); act(E[1], "deliver"); act(E[1], "deliver")');
  eq(ev('E.map(function (u) { return u.key; })'), ['iceGorger', 'frostMidwife', 'frostChild', 'frostChild']);
  ev('Combat.damage(st, null, E[2], 99, "poison", true)');
  eq(ev('Status.has(E[1], "rage")'), false, '중독으로 쓰러지면 아니다');
  ev('Combat.damage(st, A, E[3], 99, "phys")');
  eq(ev('E[1].status.rage'), 1);
  ev('act(E[1], "deliver"); act(E[1], "deliver")');
  eq(ev('E.length'), 5, '네 번째는 없다');
  ev('Combat.damage(st, A, E[1], 999, "phys")');
  eq(ev('BattleState.living(st, "enemy").map(function (u) { return u.key; })'), ['iceGorger']);
});
