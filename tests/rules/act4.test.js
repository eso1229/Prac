// 4막 적과 규칙 (4막 구현 1번, content/enemies-act4.md, js/engine/host.js)
'use strict';
const { load, test, eq, ok } = require('../lib');

// 아군 셋(갑·을·병, 체력 100)과 4막 적들. 적은 보정 전 스탯
function setup(keys) {
  const ev = load();
  ev(`var st = Combat.begin({ seed: 11, allies: [{ key: 'a', name: '갑', hp: 100, atk: 20 }, { key: 'b', name: '을', hp: 100 }, { key: 'c', name: '병', hp: 100 }], enemies: ${JSON.stringify(keys)}.map(function (k) { return { key: k }; }) });
      var E = st.enemies, A = st.allies[0], B = st.allies[1], C = st.allies[2];
      st.allies.forEach(function (u) { u.maxHp = u.hp = 100; });
      function act(u, id, t) { u.intent = { act: id, target: t ? t.uid : null }; Combat.enemyAct(st, u); }
      function host() { return E.map(function (e) { return e.demon ? 'x' : e.host || 0; }); }
      function wsp() { return st.allies.map(function (u) { return u.status.whisper || 0; }); }
      function lost() { return st.allies.reduce(function (s, u) { return s + u.maxHp - u.hp; }, 0); }
      function kill(u) { u.hp = 1; u.shield = 0; Combat.damage(st, A, u, 50, 'phys'); }
      function idle() { E.forEach(function (e) { e.intent = null; }); Combat.endTurn(st); }`);
  return ev;
}

test('4막 조합표: 첫 방 3·2마리 5·3마리 7, 적 키가 모두 있다. 게임은 아직 3막까지다', () => {
  const ev = load();
  eq(ev('["first", "two", "three"].map(function (p) { return GAME_ENCOUNTERS[4][p].length; })'), [3, 5, 7]);
  ok(ev('["first", "two", "three"].every(function (p) { return GAME_ENCOUNTERS[4][p].every(function (c) { return c.enemies.every(function (k) { return !!GAME_ENEMIES[k]; }); }); })'));
  eq(ev('["first", "two", "three"].map(function (p) { return GAME_ENCOUNTERS[4][p].reduce(function (s, c) { return s + c.w; }, 0); })'), [100, 100, 100]);
  ok(ev('Run.scaled("kneeler", 4, "battle").hp > Run.scaled("kneeler", 3, "battle").hp'));
});

test('깃듦: 적 턴이 끝날 때마다 1 줄고, 다 되면 악마로 변해 체력을 30% 회복하고 행동표가 바뀐다. 걸린 상태는 남는다', () => {
  const ev = setup(['kneeler', 'throneBearer']);
  eq(ev('host()'), [3, 0]);
  ev('idle(); idle()');
  eq(ev('host()'), [1, 0]);
  ev('E[0].hp = 10; Status.apply(st, E[0], "poison", 3, A); E[0].status.poison = 3; E[1].shield = 0; Host.enemyTurnEnd(st)');
  eq(ev('[host(), E[0].hp, Status.has(E[0], "poison"), E[1].shield]'), [['x', 0], 25, true, 30], '가마꾼은 방어막 30');
  eq(ev('Combat.acts(E[0]).map(function (a) { return a.id; })'), ['devour', 'leap']);
  ok(ev('(function () { for (var i = 0; i < 30; i++) if (["devour", "leap"].indexOf(Combat.pickIntent(st, E[0], null).act) < 0) return false; return true; })()'));
  eq(ev('[Mon.dmgPct(E[0], A), Mon.dmgPct(A, E[0])]'), [30, 20]);
});

test('기절한 적은 깃듦이 줄지 않는다. 기사는 변하는 순간 방어막과 도발을 버린다', () => {
  const ev = setup(['crestKnight']);
  ev('E[0].status.stun = 1; Host.enemyTurnEnd(st)');
  eq(ev('host()'), [4]);
  ev('E[0].status = {}; act(E[0], "showCrest")');
  eq(ev('[E[0].shield, Status.has(E[0], "taunt")]'), [30, true]);
  ev('E[0].host = 1; Host.enemyTurnEnd(st)');
  eq(ev('[host(), E[0].shield, Status.has(E[0], "taunt")]'), [['x'], 0, false]);
  ev('act(E[0], "twoCuts")');
  eq(ev('lost()'), 26, '10의 130% = 13씩 두 번');
});

test('순교: 사람이 쓰러지면 남은 사람들의 깃듦이 1 앞당겨지고, 적 턴이 끝나야 변한다. 악마는 순교하지 않는다', () => {
  const ev = setup(['kneeler', 'crestKnight', 'mutePreacher']);
  ev('kill(E[0])');
  eq(ev('[host()[1], host()[2]]'), [3, 4]);
  ev('E[1].host = 1; E[2].host = 1');
  ev('kill(E[1])');
  eq(ev('[E[2].host, !!E[2].demon]'), [1, false], '1보다 줄지 않는다');
  const e2 = setup(['kneeler', 'crestKnight']);
  e2('Host.become(st, E[0]); kill(E[0])');
  eq(e2('E[1].host'), 4);
});

test('빈 몸: 받는 피해 +20%, 쓰러지면 깃듦이 가장 많이 남은 사람이 2 앞당겨진다. 순교는 없다', () => {
  const ev = setup(['hollowBody', 'kneeler', 'mutePreacher']);
  eq(ev('[Mon.dmgPct(A, E[0]), Mon.dmgPct(E[0], A)]'), [20, 0]);
  ev('kill(E[0])');
  eq(ev('[E[1].host, E[2].host]'), [3, 3]);
});

test('순례자: 제 살을 베어 가장 많이 남은 다른 사람을 2 앞당긴다. 남은 사람이 없으면 고르지 않는다', () => {
  const ev = setup(['kneeler', 'crestKnight', 'barefootPilgrim']);
  ev('act(E[2], "offerFlesh")');
  eq(ev('[host(), E[2].hp]'), [[3, 2, 5], 38]);
  ev('E[2].hp = 2; act(E[2], "offerFlesh")');
  eq(ev('[host(), E[2].hp]'), [[1, 2, 5], 1], '스스로 쓰러지지 않는다');
  ev('Host.become(st, E[0]); Host.become(st, E[1])');
  ok(ev('(function () { for (var i = 0; i < 60; i++) { E[2].hist = []; if (Combat.pickIntent(st, E[2], null).act === "offerFlesh") return false; } return true; })()'));
  ev('act(E[2], "offerFlesh")');
  ok(ev('lost()') > 0, '피 묻은 발자국으로 바뀐다');
});

test('속삭임: 그 대원의 카드를 쓸 때마다 1 줄고, 턴 끝에 4 이상이면 동료를 최대 체력의 20%만큼 때리고 사라진다. 방어막으로 막는다', () => {
  const ev = setup(['mutePreacher']);
  ev('Status.apply(st, A, "whisper", 4)');
  ev('st.ap = 100; st.hand = [{ uid: 900, id: Object.keys(GAME_CARDS).find(function (k) { var d = GAME_CARDS[k]; return d.target === "self" && d.type === "defense" && d.fx.length === 1 && d.fx[0].op === "shield" && !d.need; }), owner: A.uid }]; Combat.play(st, 900, [])');
  eq(ev('wsp()'), [3, 0, 0]);
  ev('Host.allyTurnEnd(st)');
  eq(ev('[wsp(), lost()]'), [[3, 0, 0], 0], '3이면 터지지 않는다');
  ev('Status.apply(st, A, "whisper", 1); B.shield = C.shield = 5; Host.allyTurnEnd(st)');
  eq(ev('[wsp(), lost(), A.hp]'), [[0, 0, 0], 15, 100]);
  ev('B.hp = C.hp = 0; Status.apply(st, A, "whisper", 5); A.shield = 0; Host.allyTurnEnd(st)');
  eq(ev('A.hp'), 80, '혼자면 자신을');
});

test('속삭임은 턴이 지나도 줄지 않고 정화로 지워진다. 설교자는 가장 많은 아군을 고른다', () => {
  const ev = setup(['mutePreacher']);
  ev('Status.apply(st, B, "whisper", 1); act(E[0], "silentWords")');
  eq(ev('wsp()'), [0, 3, 0]);
  ev('Status.turnEnd(st, "ally"); Status.turnEnd(st, "ally")');
  eq(ev('wsp()'), [0, 3, 0]);
  ev('Fx.run(st, { owner: A, targets: [B], kills: 0 }, [{ op: "cleanse", n: 1 }])');
  eq(ev('wsp()'), [0, 0, 0]);
});

test('향로지기: 이번 턴에 카드를 쓰지 않은 대원에게만 속삭임 1. 쓰러지면 걸지 않는다', () => {
  const ev = setup(['censerBearer', 'kneeler']);
  ev('B.playedOn = st.turn; Host.allyTurnEnd(st)');
  eq(ev('wsp()'), [1, 0, 1]);
  ev('kill(E[0]); Host.allyTurnEnd(st)');
  eq(ev('wsp()'), [1, 0, 1]);
});

test('사혈: 다음 회복의 절반을 이발사가 가로채고 사라진다. 이발사가 쓰러지면 사라진다', () => {
  const ev = setup(['bloodBarber', 'kneeler']);
  ev('act(E[0], "bleedKnife", B); B.hp = 40; E[0].hp = 10; Fx.heal(st, B, 20)');
  eq(ev('[B.hp, E[0].hp, Status.has(B, "bled")]'), [50, 20, false]);
  ev('Fx.heal(st, B, 20)');
  eq(ev('[B.hp, E[0].hp]'), [70, 20], '한 번뿐이다');
  ev('act(E[0], "bleedKnife", C); kill(E[0])');
  eq(ev('Status.has(C, "bled")'), false);
  const e2 = setup(['kneeler', 'bloodBarber']);
  e2('E[0].hp = 10; act(E[1], "bandage")');
  eq(e2('E[0].hp'), 16, '제 최대 체력의 12%');
});

test('4막 조합마다 자동 전투가 끝까지 간다', () => {
  const ev = load();
  ev(require('../autoplay').AUTO || require('../autoplay'));
  const bad = ev(`(function () { var out = []; Run.create(5); ["first", "two", "three"].forEach(function (p) { GAME_ENCOUNTERS[4][p].forEach(function (c, i) {
    var st = Combat.begin({ seed: 7 + i, allies: ['graveKeeper', 'archer', 'fireMonk', 'ghoul'].map(function (e, j) { return { key: 'h' + j, name: 'h' + j, hp: 260, atk: 40, mag: 40, essences: GAME_ESSENCES[e] ? [e] : [] }; }), enemies: c.enemies.map(function (k) { return { key: k }; }) });
    for (var t = 0; t < 40 && !st.over; t++) { for (var g = 0; g < 30 && !st.over; g++) {
      if (st.pending) { Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st))); continue; }
      var x = st.hand.find(function (y) { return !Combat.cannotPlay(st, y); }); if (!x) break;
      var n = Combat.pickCount(st, x), q = []; while (q.length < n) q.push(Combat.targets(st, x, q).filter(function (y) { return q.indexOf(y) < 0; })[0]);
      if (!Combat.play(st, x.uid, q)) break; Combat.result(st); }
      if (st.over) break; if (st.pending) continue; Combat.endTurn(st); while (st.pending) Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st))); }
    if (!st.over) out.push(c.id); }); }); return out; })()`);
  eq(bad, []);
});
