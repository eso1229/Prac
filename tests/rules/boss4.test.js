// 4막 보스 (4막 구현 3번, content/bosses-act4.md, js/engine/boss4.js)
'use strict';
const { load, test, eq, ok } = require('../lib');

function setup(keys, scale) {
  const ev = load();
  ev(`var st = Combat.begin({ seed: 3, scale: ${JSON.stringify(scale || null)} || undefined, allies: [{ key: 'a', name: '갑', hp: 400, atk: 20 }, { key: 'b', name: '을', hp: 400 }, { key: 'c', name: '병', hp: 400 }], enemies: ${JSON.stringify(keys)}.map(function (k) { return { key: k }; }), deck: [] });
      var E = st.enemies, A = st.allies[0], B = st.allies[1], C = st.allies[2], S = E.find(function (x) { return Boss.is(x); });
      function act(u, id, t) { u.intent = { act: id, target: t ? t.uid : null }; u.intent2 = null; Combat.enemyAct(st, u); }
      function hit(u, n) { Combat.damage(st, A, u, n, 'phys'); }
      function kill(u) { u.shield = 0; hit(u, 9999); }
      function idle() { E.forEach(function (e) { e.intent = e.intent2 = null; }); Combat.endTurn(st); }
      function crown() { return E.filter(function (x) { return x.hp > 0; }).map(function (x) { return x.crowned; }); }
      function lost() { return st.allies.map(function (u) { return u.maxHp - u.hp; }); }`);
  return ev;
}

test('왕관: 대역 → 기사 → 대역 → 백성 순서로 적 턴 두 번마다 옮겨 간다. 쓴 적은 주는 피해 +25%, 안 쓴 적은 받는 피해 -50%', () => {
  const ev = setup(['crestKnight', 'standIn', 'kneeler']);
  eq(ev('[crown(), S.crownLeft, E[0].crownNext]'), [[-1, 1, -1], 2, true]);
  eq(ev('[Mon.dmgPct(S, A), Mon.dmgPct(A, S), Mon.dmgPct(E[0], A), Mon.dmgPct(A, E[0])]'), [25, 0, 0, -50]);
  ev('idle()'); eq(ev('S.crownLeft'), 1);
  ev('idle()'); eq(ev('[crown(), S.crownNext]'), [[1, -1, -1], true]);
  ev('idle(); idle()'); eq(ev('[crown(), E[2].crownNext]'), [[-1, 1, -1], true]);
  ev('idle(); idle()'); eq(ev('crown()'), [-1, -1, 1]);
});

test('왕관을 쓴 적이 쓰러지면 바로 대역에게 돌아가고, 혼자 남은 대역은 한 턴에 두 번 움직인다', () => {
  const ev = setup(['crestKnight', 'standIn', 'kneeler']);
  ev('Crown.give(st, S, E[0]); kill(E[0])');
  eq(ev('[crown(), S.crownLeft]'), [[1, -1], 2]);
  ev('kill(E[2])');
  eq(ev('[Boss.actionCount(S), S.crownLeft, Boss.gauges(S)[0].key]'), [2, 0, 'alone']);
  ev('idle(); idle(); idle()');
  eq(ev('S.crowned'), 1, '왕관을 벗지 못한다');
  ok(ev('!!S.intent2'));
});

test('대역 2페이즈: 백성 한 명을 부르고(막 보정), 왕관은 적 턴마다 옮겨 간다. 어명은 왕관을 쓴 적에게', () => {
  const ev = setup(['crestKnight', 'standIn', 'kneeler'], { hp: 2, atk: 2 });
  ev('kill(E[2]); hit(S, 90)');
  eq(ev('[S.phase, E.filter(function (x) { return x.hp > 0; }).map(function (x) { return [x.key, x.summon ? x.maxHp : 0, x.host || 0]; }), S.crownLeft]'), [1, [['crestKnight', 0, 3], ['standIn', 0, 0], ['kneeler', 100, 3]], 1]);
  ev('idle()'); eq(ev('crown()'), [1, -1, -1]);
  ev('act(S, "decree2")');
  eq(ev('[Status.has(E[0], "rage"), Status.has(S, "rage")]'), [true, false]);
});

test('의식: 첫 적 턴이 끝나면 대원 한 명을 고르고 3부터 센다. 그 안에 체력 20%를 깎으면 끊기고 사제는 움직이지 못한다. 두 턴 뒤 다른 대원으로 다시', () => {
  const ev = setup(['crownPriest']);
  ok(ev('!S.rite.on'));
  ev('idle()');
  eq(ev('[S.rite.left, Rite.need(S), st.allies.filter(function (a) { return a.riteLeft === 3; }).length]'), [3, 54, 1]);
  ev('var first = S.rite.on; S.intent = { act: "crownSong", target: null }; hit(S, 53)');
  eq(ev('[!!S.rite.on, S.intent.act]'), [true, 'crownSong']);
  ev('hit(S, 1)');
  eq(ev('[S.rite.on, S.intent.act, st.allies.some(function (a) { return a.riteLeft; })]'), [0, 'riteStagger', false]);
  ev('Combat.endTurn(st)'); eq(ev('[lost(), S.rite.on]'), [[0, 0, 0], 0], '움직이지 못했다');
  ev('idle()');
  ok(ev('S.rite.on && S.rite.on !== first'));
});

test('그릇: 의식이 끝나면 2턴 동안 카드를 못 쓰고, 노려지지 않고, 아군 턴 끝마다 동료를 최대 체력의 25%만큼 때린다', () => {
  const ev = setup(['crownPriest']);
  ev('idle(); idle(); idle(); idle()');
  eq(ev('st.allies.filter(function (a) { return a.status.vessel === 2; }).length'), 1);
  ev('var V = st.allies.find(function (a) { return Status.has(a, "vessel"); }); st.hand = [{ uid: 900, id: "basicAttack", owner: V.uid }]');
  eq(ev('Combat.cannotPlay(st, st.hand[0])'), ev('TEXT.host.vesselCard'));
  ok(ev('(function () { for (var i = 0; i < 40; i++) if (Combat.aimAlly(st, S) === V) return false; return true; })()'));
  ev('idle()'); eq(ev('[lost().reduce(function (a, b) { return a + b; }, 0), V.hp, V.status.vessel]'), [100, 400, 1]);
  ev('idle()'); eq(ev('[lost().reduce(function (a, b) { return a + b; }, 0), Status.has(V, "vessel")]'), [200, false]);
});

test('사제 2페이즈: 이어지던 의식이 끊기고 이제 2턴·14%. 대원이 한 명이면 의식을 하지 않고 피해 +25%', () => {
  const ev = setup(['crownPriest']);
  ev('idle(); hit(S, 135)');
  eq(ev('[S.phase, S.rite.on, Rite.need(S)]'), [1, 0, 38]);
  ev('idle(); idle()'); eq(ev('S.rite.left'), 2);
  ev('Combat.damage(st, null, B, 999, "phys"); Combat.damage(st, null, C, 999, "phys"); idle()');
  eq(ev('[S.rite.on, Mon.dmgPct(S, A)]'), [0, 25]);
});

test('군중: 남은 체력 20%마다 한 번 때린다. 한 턴에 8%를 잃으면 사람이 떨어지고(한 턴에 1명), 두 턴 뒤 붙어 6% 회복, 먼저 잡으면 4%를 잃는다', () => {
  const ev = setup(['mergedCrowd']);
  eq(ev('Crowd.hands(S)'), 5);
  ev('act(S, "pouringHands")'); eq(ev('lost().reduce(function (a, b) { return a + b; }, 0)'), 75, '15 × 5');
  ev('hit(S, 23)'); eq(ev('E.length'), 1);
  ev('hit(S, 1); hit(S, 50)');
  eq(ev('[E.length, E[1].key, E[1].hp, E[1].joinIn, E[1].pos]'), [2, 'fallenPerson', 90, 2, 3]);
  ev('idle(); idle()');
  eq(ev('[E[1].hp, S.hp]'), [0, 300 - 74 + 18]);
  ev('hit(S, 24); var x = E[2], h = S.hp; kill(x)');
  eq(ev('h - S.hp'), 12);
  eq(ev('[S.hp = 100, Crowd.hands(S)]'), [100, 2]);
});

test('군중 2페이즈: 공격력 +30%, 떨어진 사람은 남고 새로 떨어지지 않는다', () => {
  const ev = setup(['mergedCrowd']);
  ev('hit(S, 30); idle(); hit(S, 160)');
  eq(ev('[S.phase, S.atk, E.length, E[1].joinIn]'), [1, 72, 2, 0]);
  ev('idle(); idle(); idle()');
  ok(ev('E[1].hp > 0'));
});

test('4막 보스마다 미리보기가 상태를 바꾸지 않고, 도감에 행동표가 다 나온다', () => {
  const ev = load();
  eq(ev('BOSS_POOL[4]'), ['standIn', 'crownPriest', 'mergedCrowd']);
  ok(ev('BOSS_POOL[4].every(function (k) { var d = GAME_ENEMIES[k]; return d.intro && d.outro && d.boardNote && d.boardHint && Codex.tables(k).length >= 2 && Codex.place(k).act === 4; })'));
});
