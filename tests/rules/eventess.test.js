// 이벤트 전용 정수 6종 (구현 45번, content/essences-list-4.md): 특성과 새 카드 효과
'use strict';
const { load, test, eq, ok } = require('../lib');

// 아군 갑(정수 ess)·을·병, 적 자루 3 (체력 1000). give/play 도우미
function setup(ess, opt) {
  const ev = load();
  ev(`GAME_ENEMIES.bag = { name: '자루', hp: 1000, acts: [{ id: 'idle', name: '가만히', w: 1, target: 'self', fx: [] }] };
      GAME_ENEMIES.twig = { name: '잔가지', hp: 5, acts: [{ id: 'idle', name: '가만히', w: 1, target: 'self', fx: [] }] };
      var st = Combat.begin({ seed: 7, allies: [{ key: 'a', name: '갑', essences: ${JSON.stringify(ess)} }, { key: 'b', name: '을' }, { key: 'c', name: '병' }],
        enemies: ${JSON.stringify(((opt && opt.enemies) || ['bag', 'bag', 'bag']).map(k => ({ key: k })))}, deck: [] });
      if (st.pending) Piles.choose(st, []);
      st.ap = 100; st.hand = []; st.deck = []; st.discard = [];
      var A = st.allies[0], B = st.allies[1], C = st.allies[2], E = st.enemies;
      function give(id, who) { var c = { uid: st.nextUid++, id: id, owner: (who || A).uid }; st.hand.push(c); return c; }
      function play(id, picks, who) { var c = give(id, who); return Combat.play(st, c.uid, picks !== undefined ? picks.map(function (u) { return u.uid; }) : Combat.needsTarget(st, c) ? [Combat.targets(st, c)[0]] : undefined); }`);
  return ev;
}

test('이벤트 정수는 공용 풀(상자·상인·보상)에 없고, 강화할 수 없다. 이미 받은 강화는 유지한다', () => {
  const ev = load();
  eq(ev('ESSENCE_GROUPS.event.filter(function (k) { return ESSENCE_GROUPS.common.indexOf(k) >= 0; }).length'), 0);
  eq(ev('ESSENCE_GROUPS.event.map(function (k) { return EssUp.max(k); })'), [0, 0, 0, 0, 0, 0]);
  ok(ev('ESSENCE_GROUPS.event.every(k=>!EssUp.upgrade({key:k,lv:0}) && !ESSENCE_UP[k])'));
  eq(ev('EssUp.trait({key:"lantern",lv:1}).lantern'),1);
  ok(ev('EssUp.cards({key:"arena",lv:1}).some(c=>c.id==="gladiator~1")'));
});

test('투기장: 처치하면 행동력 +20 (전투당 3번), 검투 처치하면 뽑기, 관중의 환호는 처치 1명당 방어막', () => {
  const ev = setup(['arena'], { enemies: ['twig', 'twig', 'twig', 'twig'] });
  ev('st.ap = 50; st.deck = [give("basicAttack", B)]; st.hand.pop(); play("gladiator", [E[0]])');
  eq(ev('[st.ap, st.hand.length]'), [50 - 20 + 20, 1]);
  ev('E.forEach(function (e) { e.hp = 1; }); st.ap = 50; play("gladiator", [E[1]]); play("gladiator", [E[2]]); play("gladiator", [E[3]])');
  eq(ev('st.ap'), 50 - 60 + 40, '3번까지 (앞에서 1번 썼다)');
  eq(ev('A.killsBattle'), 4);
});

test('관중의 환호: 격앙 + 처치 수 × DEF×1.2 방어막', () => {
  const ev = setup(['arena']);
  ev('A.killsBattle = 2; play("crowdCheer")');
  eq(ev('[A.shield, A.status.rage > 0]'), [24, true]);
});

test('꺼진 등불: 효과로 버려지면 무작위 적에게 MAG×0.7, 카드의 "버림:"도 함께 (턴 끝 버림은 아니다)', () => {
  const ev = setup(['lantern']);
  ev('var c = give("emptyPalanquin"); var hp0 = E.reduce(function (s, e) { return s + e.hp; }, 0); Piles.discardCard(st, c)');
  eq(ev('[hp0 - E.reduce(function (s, e) { return s + e.hp; }, 0), A.shield]'), [7, 12]);
  ev('give("reachOut"); hp0 = E.reduce(function (s, e) { return s + e.hp; }, 0); Combat.endTurn(st)');
  eq(ev('hp0 - E.reduce(function (s, e) { return s + e.hp; }, 0)'), 0, '턴 끝 버림은 아니다');
});

test('훔친 지도: 첫 턴 손패에 임시 카드 앞선 발 (다른 아군과 자리 교환). 지름길도 자리 교환 + 뽑기', () => {
  const ev = load();
  ev(`GAME_ENEMIES.bag = { name: '자루', hp: 1000, acts: [{ id: 'idle', name: '가만히', w: 1, target: 'self', fx: [] }] };
      var st = Combat.begin({ seed: 7, allies: [{ key: 'a', name: '갑' }, { key: 'b', name: '을', essences: ['stolenMap'] }], enemies: [{ key: 'bag' }], deck: [] });
      var c = st.hand.find(function (x) { return x.id === 'freeStep'; })`);
  eq(ev('[!!c, c && c.temp]'), [true, true]);
  ev('st.ap = 100; Combat.play(st, c.uid, [st.allies[0].uid])');
  eq(ev('[st.allies[1].pos, st.allies[0].pos]'), [1, 2]);
});

test('혼주: 턴 시작에 가장 아픈 다른 아군의 디버프 1종을 가져오고, 내 디버프 1종당 받는 피해 -8%. 가마 메기·혼서 태우기·늦은 배웅', () => {
  const ev = setup(['bridalHost']);
  ev('B.hp = 30; Status.apply(st, B, "weak", 2); Status.apply(st, B, "poison", 5); Trait.allyTurnStart(st)');
  eq(ev('[Object.keys(A.status).filter(function (k) { return A.status[k] > 0; }).length, Status.debuffs(B).length]'), [1, 1]);
  eq(ev('Trait.dmgPct(E[0], A, { kind: "phys" })'), -8);
  ev('play("carryPalanquin", [B])');
  eq(ev('[Status.debuffs(B).length, Status.debuffs(A).length, B.shield]'), [0, 2, 20]);
  ev('var hp0 = E[0].hp; play("lateFarewell", [E[0]])');
  eq(ev('hp0 - E[0].hp'), Math.floor((24 + 28) * 0.75), '디버프 2종 × MAG×1.4, 약화로 -25%');
  ev('st.ap = 50; play("burnLetter")');
  eq(ev('[Status.debuffs(A).length, st.ap]'), [0, 70]);
});

test('늦은 혼서: 희생하면 50%만큼 가장 아픈 다른 아군 회복. 늦은 참회는 희생한 체력의 50%를 더한다 (최대 ATK×3)', () => {
  const ev = setup(['lateLetter']);
  ev('B.hp = 50; play("signLetter")');
  eq(ev('[A.hp, B.hp, A.sacTotal]'), [90, 55, 10]);
  ev('var hp0 = E[0].hp; play("latePenance", [E[0]])');
  eq(ev('hp0 - E[0].hp'), 10 + 5);
  ev('A.sacTotal = 200; hp0 = E[0].hp; play("latePenance", [E[0]])');
  eq(ev('hp0 - E[0].hp'), 10 + 30, '최대 ATK×3');
  ev('C.hp = 40; play("becomeAsh")');
  eq(ev('[A.hp, C.hp >= 50, C.status.rage, A.status.rage || 0]'), [60, true, 2, 0]);
});

test('측량사: 턴 시작에 덱 맨 위 카드를 보고 버릴 수 있다. 지도 그리기는 가장 비싼 카드 + 이번 턴 -10. 마지막 눈금. 멀리 보일 확률 +25%p', () => {
  const ev = setup(['surveyor']);
  ev('st.deck = [give("gladiator"), give("basicAttack"), give("wail")]; st.hand = []; Trait.allyTurnStart(st)');
  eq(ev('[st.pending.kind, st.pending.options[0] === st.deck[2].uid]'), ['peek', true]);
  ev('Piles.choose(st, [st.deck[2].uid])');
  eq(ev('[st.deck.length, st.discard[0].id, st.phase]'), [2, 'wail', 'player']);
  ev('play("drawMap")');
  eq(ev('[st.hand[0].id, Combat.cost(st, st.hand[0])]'), ['gladiator', 10]);
  ev('st.turn = 4; st.ap = 10; play("lastMark")');
  eq(ev('st.ap'), 40);
  ev('Run.create(3); Party.equipNew(run.party, run.party.members[0].key, "surveyor")');
  eq(ev('Trait.of(run.party.members[0].essences).scout'), 25);
});

test('줄자 던지기: 밀기·당기기 중 고른다', () => {
  const ev = setup(['surveyor']);
  ev('play("tapeThrow", [E[1]])');
  eq(ev('[st.pending.kind, st.pending.options]'), ['dir', ['push', 'pull']]);
  ev('Piles.choose(st, ["pull"])');
  eq(ev('E[1].pos'), 1);
});

test('이벤트 정수는 한 판에 1번만 얻는다', () => {
  const ev = load();
  ev('Run.create(4); run.rooms = []; var nd = Run.addRoom("event", true); Run.enter(nd.id); var out = { lines: [] }; RunEvent.apply({ op: "essGain", key: "arena" }, { out: out }); RunEvent.apply({ op: "essGain", key: "arena" }, { out: out })');
  eq(ev('[run.party.inv.length, /이미/.test(out.lines[1])]'), [1, true]);
});
