// 4막 정수 14종 (4막 구현 4번, content/essences-list-11.md): 대원의 깃듦, 적에게 거는 속삭임, 얼굴·왕관·비밀·바늘·많은 손
'use strict';
const { load, test, eq, ok } = require('../lib');

const act4 = 'ESSENCE_GROUPS.act4.concat(ESSENCE_GROUPS.act4Elite, ESSENCE_GROUPS.act4Boss)';
// 갑이 재는 정수를, 을이 ess2를 낀다. 스탯은 모두 10, 체력 100
function setup(ess, ess2, enemies) {
  const ev = load();
  ev(`GAME_ENEMIES.bag = { name: '자루', hp: 1000, acts: [{ id: 'idle', name: '가만히', w: 1, target: 'self', fx: [] }] };
      GAME_ENEMIES.king = { name: '큰 자루', hp: 1000, boss: true, acts: [{ id: 'idle', name: '가만히', w: 1, target: 'self', fx: [] }] };
      GAME_ENEMIES.hit = { name: '주먹', hp: 1000, atk: 20, acts: [{ id: 'h', name: '때리기', w: 1, target: 'allyAll', fx: [{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1 }] }] };
      var D = []; for (var i = 0; i < 40; i++) D.push({ id: 'basicDefense', owner: i % 2 ? 'a' : 'b' });
      function mk(l) { return l.map(function (k) { return { key: k, lv: 0 }; }); }
      var st = Combat.begin({ seed: 7, allies: [{ key: 'a', name: '갑', essences: mk(${JSON.stringify([].concat(ess))}) }, { key: 'b', name: '을', essences: mk(${JSON.stringify([].concat(ess2 || []))}) }], enemies: ${JSON.stringify((enemies || ['bag', 'bag']).map((k) => ({ key: k })))}, deck: D });
      var A = st.allies[0], B = st.allies[1], E = st.enemies, N = 0;
      function play(id, t, who) { st.ap = 100; var c = { uid: 'c' + (N++), id: id, owner: (who || A).uid }; st.hand.push(c); return Combat.play(st, c.uid, t ? [t.uid] : undefined); }
      function costOf(id, who) { return Combat.cost(st, { uid: 'z', id: id, owner: (who || A).uid }); }
      function lost(e) { return 1000 - e.hp; }`);
  return ev;
}

test('4막 정수 14종: 적과 정수의 키가 같고, 카드가 모두 있고, 강화할 수 없다', () => {
  const ev = load();
  eq(ev(act4 + '.length'), 14);
  ok(ev(act4 + '.every(function (k) { return GAME_ENEMIES[k] && GAME_ESSENCES[k].cards.every(function (c) { return !!GAME_CARDS[c.id]; }) && !EssUp.can(k); })'));
  eq(ev(act4 + '.map(function (k) { return GAME_ESSENCES[k].grade; }).join()'), 'rare,rare,rare,rare,epic,rare,epic,epic,epic,epic,epic,legend,legend,epic');
});

test('카드 글: 14종 카드의 모든 효과에 글이 있다', () => {
  const ev = setup('mergedCrowd');
  eq(ev(act4 + `.reduce(function (o, k) { GAME_ESSENCES[k].cards.forEach(function (c) { GAME_CARDS[c.id].fx.forEach(function (f) { var t = TEXT.fx[f.op] ? TEXT.fx[f.op](1, f, A) : ''; if (!t || /undefined|NaN/.test(t)) o.push(c.id + ':' + t); }); }); return o; }, [])`), []);
  ok(/장착한 정수 수/.test(ev('TEXT.fx.dmg(5, GAME_CARDS.mcPour.fx[0], A)')));
  ok(/×1 /.test(ev('TEXT.fx.dmg(5, Trait4.fx(A, GAME_CARDS.mcPour.fx[0]), A)')), '정수 1개를 꼈으니 1번');
});

test('무릎: 두 번째 아군 턴이 끝나면 악마의 모습. 체력 15%를 회복하고 주는 피해 +30%, 받는 피해 +10%', () => {
  const ev = setup('kneeler', [], ['hit']);
  eq(ev('[A.poss, !!A.fiend]'), [2, false]);
  ev('Combat.endTurn(st)'); eq(ev('[A.poss, A.hp]'), [1, 80]);
  ev('A.hp = 50; Combat.endTurn(st)');
  eq(ev('[!!A.fiend, A.hp, B.hp]'), [true, 50 + 15 - 22, 60]);
  ev('play("piStep", E[0])'); eq(ev('lost(E[0])'), 18, '14 × 1.3');
});

test('대관식: 원정대 모두 깃듦 3, 낀 대원이 살아 있으면 더 맞지 않는다. 무릎과 함께면 작은 수만', () => {
  const ev = setup('crownPriest', 'kneeler', ['hit']);
  eq(ev('[A.poss, B.poss]'), [3, 2]);
  ev('play("cpBrow", B)'); eq(ev('[!!B.fiend, B.poss]'), [true, 0], '2 앞당기면 바로 변한다');
  ev('play("cpBrow", B)'); eq(ev('B.status.rage'), 1, '이미 변했으면 격앙');
  ev('Combat.endTurn(st)'); eq(ev('B.hp'), 80);
  ev('A.hp = 0; Combat.result(st); B.hp = 100; Combat.endTurn(st)'); eq(ev('B.hp'), 78);
});

test('빈집: 처음부터 악마의 모습이고 회복은 없다', () => {
  const ev = setup('hollowBody');
  eq(ev('[A.fiend, A.hp]'), [true, 100]);
  ev('play("hoThrow", E[0])'); eq(ev('[lost(E[0]), A.hp]'), [49, 94]);
});

test('적의 속삭임: 줄지 않고, 4가 되면 기절하고 다른 적이 최대 체력 10%를 잃는다', () => {
  const ev = setup('mutePreacher');
  ev('play("prPoint", E[0])'); eq(ev('E[0].status.whisper'), 2, '카드 1 + 특성 1');
  ev('Combat.endTurn(st)'); eq(ev('E[0].status.whisper'), 2);
  ev('E[1].shield = 500; play("prPoint", E[0])');
  eq(ev('[E[0].status.whisper || 0, E[0].status.stun, lost(E[1])]'), [0, 1, 100], '방어막으로 막을 수 없다');
});

test('홀린 보스는 약화 1턴, 혼자 남았으면 자신이 5%를 잃는다', () => {
  const ev = setup('mutePreacher', [], ['king']);
  ev('Status.apply(st, E[0], "whisper", 4, A)');
  eq(ev('[E[0].status.stun || 0, E[0].status.weak, lost(E[0])]'), [0, 1, 50]);
});

test('대원에게 걸린 속삭임은 예전 규칙 그대로다', () => {
  const ev = setup('kneeler');
  ev('Status.apply(st, A, "whisper", 4)'); eq(ev('A.status.whisper'), 4);
  ev('Combat.endTurn(st)'); eq(ev('[A.status.whisper || 0, B.hp]'), [0, 80]);
});

test('향 연기: 이번 턴에 맞지 않은 적에게만 속삭임', () => {
  const ev = setup('censerBearer', [], ['bag', 'bag', 'bag']);
  ev('play("ceSwing", E[0]); Combat.endTurn(st)');
  eq(ev('E.map(function (e) { return e.status.whisper || 0; })'), [0, 1, 1]);
});

test('문장: 남아 있던 방어막만큼 다음 첫 공격 카드가 세진다 (최대 30, 대상마다 1번)', () => {
  const ev = setup('crestKnight');
  ev('Combat.gainShield(st, A, 24); Combat.endTurn(st)'); eq(ev('[A.shed, A.shield]'), [24, 0]);
  ev('play("crRend")'); eq(ev('[lost(E[0]), lost(E[1])]'), [39, 39]);
  ev('play("crRend")'); eq(ev('lost(E[0])'), 54, '두 번째 공격은 그대로');
  ev('Combat.gainShield(st, A, 90); Combat.endTurn(st); play("crTwice", E[0])'); eq(ev('lost(E[0])'), 54 + 30 + 30);
});

test('받아 둔 피: 체력이 절반 이하인 적을 때리면 때린 대원이 12% 회복, 미리보기도 같다', () => {
  const ev = setup('bloodBarber');
  ev('E[0].hp = 500; B.hp = 50; A.hp = 50; play("thSlam", E[0], B)'); eq(ev('[B.hp, A.hp]'), [59, 50], '80의 12%');
  ev('var c = { uid: "p", id: "thSlam", owner: B.uid }; st.hand.push(c); st.ap = 100;'); eq(ev('Combat.preview(st, "p", [E[0].uid])[B.uid].heal'), 9);
  ev('play("thSlam", E[1], B)'); eq(ev('B.hp'), 59, '체력이 많은 적은 아니다');
});

test('맨발: 첫 희생 뒤 다른 대원의 다음 카드 비용 -10, 희생하면 벌어진 상처가 세진다', () => {
  const ev = setup('barefootPilgrim', 'kneeler');
  ev('play("piWound")'); eq(ev('lost(E[0])'), 15);
  ev('play("piOffer", B)'); eq(ev('[A.hp, B.poss, B.status.rage, costOf("crTwice", B), costOf("crTwice")]'), [94, 1, 1, 10, 20]);
  ev('play("piWound")'); eq(ev('lost(E[0])'), 33);
  eq(ev('costOf("crTwice", B)'), 10); ev('play("crFront", null, B)'); eq(ev('costOf("crTwice", B)'), 20);
  ev('play("piOffer", B)'); eq(ev('costOf("crTwice", B)'), 20, '턴마다 한 번');
});

test('왕좌: 누구든 30 이상을 내면 방어막 12, 한 턴에 2번까지', () => {
  const ev = setup('throneBearer');
  ev('play("siScepter", E[0], B)'); eq(ev('A.shield'), 12);
  ev('play("crTwice", E[0])'); eq(ev('A.shield'), 12);
  ev('play("thSlam", E[0]); play("thSlam", E[0])'); eq(ev('A.shield'), 24);
  ev('Combat.endTurn(st); play("thSlam", E[0])'); eq(ev('A.shield'), 12);
});

test('반쪽: 사람 얼굴이면 받는 피해 -25%, 다음 턴 악마 얼굴이면 주는 피해 +40%. 얼굴 뒤집기', () => {
  const ev = setup('twoFaced', [], ['hit']);
  ev('play("piStep", E[0])'); eq(ev('[A.wild, lost(E[0])]'), [false, 14]);
  ev('Combat.endTurn(st)'); eq(ev('[A.hp, B.hp, A.wild]'), [85, 80, true]);
  ev('play("piStep", E[0])'); eq(ev('lost(E[0])'), 14 + 19);
  ev('play("faTurn"); Combat.endTurn(st)'); eq(ev('[A.hp, A.wild]'), [70, true]);
});

test('비밀: 적 모두의 디버프마다 +6%, 속삭임은 1스택마다. 비밀 낭독은 속삭임을 행동력으로', () => {
  const ev = setup('secretKeeper');
  ev('Status.apply(st, E[0], "whisper", 3, A); Status.apply(st, E[1], "weak", 1, A); Status.apply(st, E[1], "whisper", 1, A); play("piStep", E[0])');
  eq(ev('lost(E[0])'), 18, '5개 = +30%');
  ev('st.ap = 40; var c = { uid: "r", id: "seRecite", owner: A.uid }; st.hand.push(c); Combat.play(st, "r")');
  eq(ev('[st.ap, E[0].status.whisper || 0, E[1].status.whisper || 0]'), [20, 0, 0]);
});

test('바늘: 처음 쓴 정수 카드의 짝을 뽑을 더미에서 가져오고 비용이 10 줄어든다', () => {
  const ev = setup('fleshTailor');
  ev('st.deck.unshift({ uid: "pair", id: "taSweep", owner: A.uid }, { uid: "not", id: "taSweep", owner: B.uid }); play("basicAttack", E[0])');
  ok(!ev('st.hand.some(function (c) { return c.uid === "pair"; })'), '기본 카드는 세지 않는다');
  ev('play("taNeedle", E[0])'); ok(ev('st.hand.some(function (c) { return c.uid === "pair"; })'));
  eq(ev('[costOf("taSweep"), Combat.cost(st, st.hand.find(function (c) { return c.uid === "pair"; }))]'), [25, 15]);
});

test('빈 왕관: 1열부터 차례로 옮겨 간다. 피해 +30%, 받는 피해 -20%, 첫 카드 비용 -10', () => {
  const ev = setup('standIn', [], ['hit']);
  eq(ev('[!!A.regal, !!B.regal, B.regalNext, costOf("crTwice"), costOf("crTwice", B)]'), [true, false, true, 10, 20]);
  ev('play("piStep", E[0])'); eq(ev('[lost(E[0]), costOf("crTwice")]'), [18, 20]);
  ev('Combat.endTurn(st)'); eq(ev('[A.hp, B.hp, !!B.regal]'), [84, 80, true]);
  ev('play("siCrown", A)'); eq(ev('[!!A.regal, !!B.regal, B.regalNext]'), [true, false, true]);
  ev('Combat.endTurn(st)'); eq(ev('!!B.regal'), true);
  ev('A.hp = 0; Combat.endTurn(st)'); eq(ev('!!B.regal'), false, '낀 대원이 쓰러지면 사라진다');
});

test('많은 손: 정수마다 피해와 방어막 +4%, 쏟아지는 손은 정수의 수만큼 때린다', () => {
  const ev = setup(['mergedCrowd', 'coachman', 'storyteller', 'throneBearer', 'crestKnight'], []);
  ev('st.allies[0].traits = { manyHands: 4 }; play("thSlam", E[0])'); eq(ev('lost(E[0])'), 96);
  ev('play("thLend", A)'); eq(ev('A.shield'), 33);
  ev('st.events.length = 0; play("mcPour")'); eq(ev('st.events.filter(function (e) { return e.type === "damage"; }).length'), 5);
});

test('섞어 끼운 네 명이 4막 전투를 여러 번 해도 오류 없이 돌아간다', () => {
  const ev = load();
  ev(`function go(seed) {
      var K = ${act4}, r = Rng.create ? Rng.create(seed) : null, al = ['a', 'b', 'c', 'd'].map(function (k, i) { return { key: k, name: k, essences: [0, 1, 2, 3].map(function (j) { return { key: K[(seed + i * 4 + j) % 14], lv: 0 }; }) }; });
      var L = GAME_ENCOUNTERS[4].three, st = Combat.begin({ seed: seed, allies: al, enemies: L[seed % L.length].enemies.map(function (k) { return { key: k }; }) });
      for (var i = 0; i < 400 && !st.over; i++) {
        if (st.pending) { Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st))); continue; }
        var c = st.hand.find(function (x) { return !Combat.cannotPlay(st, x); });
        if (!c || i % 9 === 8) { Combat.endTurn(st); continue; }
        var need = Combat.needsTarget(st, c);
        var o = need ? Combat.targets(st, c).slice(0, Combat.pickCount(st, c)) : undefined;
        if (!Combat.play(st, c.uid, o)) Combat.endTurn(st);
      }
      return st.turn; }`);
  for (let s = 1; s <= 14; s++) ok(ev(`go(${s})`) >= 1);
});
