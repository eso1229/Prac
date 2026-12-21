// 파티 (구현 9번): 시작 2명, 이름, 최대 4명, 앞칸부터, 사망
'use strict';
const { load, test, eq, ok } = require('../lib');

test('새 파티: 무작위 이름 2명, 정수 없음, 기본 스탯', () => {
  const ev = load();
  ev('var p = Party.create(5)');
  eq(ev('p.members.length'), 2);
  eq(ev('p.members.map(function (m) { return [m.hp, m.maxHp, m.atk, m.def, m.mag, m.essences.length]; })'), [[100, 100, 10, 10, 10, 0], [100, 100, 10, 10, 10, 0]]);
  ok(ev('p.members.every(function (m) { return NAMES.first.indexOf(m.name) >= 0 && NAMES.title.indexOf(m.title) >= 0; })'), '이름은 목록에서');
  ok(ev('Party.fullName(p.members[0]) === p.members[0].title + " " + p.members[0].name'));
  eq(ev('Combat.buildDeck(Party.battleAllies(p)).length'), 16, '기본 공격 4 + 방어 4, 2명');
});

test('같은 시드면 같은 이름, 다른 시드면 대체로 다르다', () => {
  const ev = load();
  eq(ev('Party.fullName(Party.create(9).members[0])'), ev('Party.fullName(Party.create(9).members[0])'));
  ok(ev('var s = {}; for (var i = 1; i <= 20; i++) s[Party.fullName(Party.create(i).members[0])] = 1; Object.keys(s).length') > 10);
});

test('최대 4명. 다섯 번째는 영입되지 않는다', () => {
  const ev = load();
  ev('var p = Party.create(1); Party.recruit(p); Party.recruit(p)');
  eq(ev('p.members.length'), 4);
  eq(ev('Party.recruit(p)'), null);
  eq(ev('p.members.length'), 4);
});

test('한 런 안에서 이름과 별칭이 겹치지 않는다 (죽은 대원의 이름도 다시 안 쓴다)', () => {
  const ev = load();
  ev('var p = Party.create(2); var all = []; for (var i = 0; i < 12; i++) { while (p.members.length < 4) all.push(Party.recruit(p)); Party.kill(p, p.members[0].key); }');
  const names = ev('all.map(function (m) { return m.name; })'), titles = ev('all.map(function (m) { return m.title; })');
  eq(new Set(names).size, names.length, '이름');
  eq(new Set(titles).size, titles.length, '별칭');
});

test('영입 대원은 맨 뒤 칸, 사망하면 뒤 대원이 앞칸으로 (전투에서 1번 칸부터)', () => {
  const ev = load();
  ev('var p = Party.create(3); var c = Party.recruit(p); var keys = p.members.map(function (m) { return m.key; })');
  eq(ev('p.members[2] === c'), true);
  ev('Party.kill(p, keys[0]); var st = Combat.begin({ seed: 1, allies: Party.battleAllies(p), enemies: [{ key: "x", hp: 10 }] })');
  eq(ev('st.allies.map(function (u) { return [u.key, u.pos]; })'), ev('[[keys[1], 1], [keys[2], 2]]'));
});

test('사망하면 장착 정수도 함께 사라진다', () => {
  const ev = load();
  ev('var p = Party.create(4); p.members[0].essences.push({ key: "x", lv: 0 }); var dead = Party.kill(p, p.members[0].key)');
  eq(ev('p.members.length'), 1);
  eq(ev('p.inv.length'), 0, '보유 칸으로 돌아오지 않는다');
  eq(ev('p.members.some(function (m) { return m.essences.length; })'), false);
});

test('전투에서 쓰러진 대원의 카드는 덱·손패·버림 더미에서 제외된다', () => {
  const ev = load();
  ev(`var p = Party.create(6); var st = Combat.begin({ seed: 2, allies: Party.battleAllies(p), enemies: [{ key: "x", hp: 50 }] });
      var a = st.allies[0]; Combat.endTurn(st); Combat.damage(st, null, a, 999, "phys")`);
  eq(ev('st.deck.concat(st.hand, st.discard).filter(function (c) { return c.owner === a.uid; }).length'), 0);
  eq(ev('st.exile.filter(function (c) { return c.owner === a.uid; }).length'), 8);
  eq(ev('st.deck.length + st.hand.length + st.discard.length'), 8, '남은 대원의 8장');
});

test('전투가 끝나면 체력을 이어 가고, 쓰러진 대원은 파티에서 사라진다', () => {
  const ev = load();
  ev(`var p = Party.create(7); var k0 = p.members[0].key; var st = Combat.begin({ seed: 2, allies: Party.battleAllies(p), enemies: [{ key: "x", hp: 50 }] });
      st.allies[0].hp = 0; st.allies[1].hp = 37; var dead = Party.afterBattle(p, st)`);
  eq(ev('dead.length'), 1);
  eq(ev('dead[0].key === k0'), true);
  eq(ev('p.members.map(function (m) { return m.hp; })'), [37]);
});

test('파티는 저장(v2)했다 읽어도 그대로다', () => {
  const ev = load();
  ev('var p = Party.create(8); Party.recruit(p); var back = SaveData.read(SaveData.write({ party: p }))');
  eq(ev('JSON.stringify(back.party) === JSON.stringify(p)'), true);
});
