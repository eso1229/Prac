// 정수 장착 (구현 10번): 슬롯 4, 기본 카드 2장씩 빠짐, 해제 없음, 보유 칸 20
'use strict';
const { load, test, eq, ok } = require('../lib');

function setup() {
  const ev = load();
  ev('var p = Party.create(3); var m = p.members[0];');
  return ev;
}
const deckOf = `function deckOf(key) { var c = {}; Combat.buildDeck(Party.battleAllies(p)).forEach(function (x) { if (x.owner === key) c[x.id] = (c[x.id] || 0) + 1; }); return c; }`;

test('정수를 장착하면 기본 공격·방어가 2장씩 빠지고 정수 카드가 들어온다', () => {
  const ev = setup();
  ev(deckOf + '; Party.gain(p, "devBlade"); Party.equip(p, m.key, 0)');
  eq(ev('deckOf(m.key)'), { basicAttack: 2, basicDefense: 2, devStab: 2, devCleave: 1 });
  ev('Party.gain(p, "devWall"); Party.equip(p, m.key, 0)');
  eq(ev('deckOf(m.key)'), { devStab: 2, devCleave: 1, devBrace: 2, devCover: 1, devRally: 1 }, '정수 2개면 기본 카드 0장');
  eq(ev('deckOf(p.members[1].key)'), { basicAttack: 4, basicDefense: 4 }, '다른 대원은 그대로');
});

test('장착 미리보기: 빠지는 기본 카드와 들어오는 카드 수', () => {
  const ev = setup();
  eq(ev('Party.equipPreview(p, m.key, "devStar")'), { attack: 2, defense: 2, cards: 5 });
  ev('m.essences.push({ key: "devBlade", lv: 0 }, { key: "devWall", lv: 0 })');
  eq(ev('Party.equipPreview(p, m.key, "devStar")'), { attack: 0, defense: 0, cards: 5 }, '이미 0장이면 더 빠지지 않는다');
});

test('레벨 1의 정수 칸은 3개. 가득 차면 장착할 수 없다', () => {
  const ev = setup();
  ev('["devBlade", "devWall", "devStar", "devCrown"].forEach(function (k) { Party.gain(p, k); Party.equip(p, m.key, 0); }); Party.gain(p, "devBlade")');
  eq(ev('m.essences.length'), 3);
  eq(ev('Party.equipBlock(p, m.key, 0)'), ev('TEXT.party.slotsFull'));
  eq(ev('Party.equip(p, m.key, 0)'), false);
  eq(ev('p.inv.length'), 2, '보유 칸에 남는다');
});

test('한 대원은 같은 정수를 2개 장착할 수 없다 (다른 대원은 된다)', () => {
  const ev = setup();
  ev('Party.gain(p, "devBlade"); Party.gain(p, "devBlade"); Party.equip(p, m.key, 0)');
  eq(ev('Party.equipBlock(p, m.key, 0)'), ev('TEXT.party.sameEssence'));
  ok(ev('Party.equip(p, p.members[1].key, 0)'));
});

test('해제 기능은 없다 (장착한 정수는 보유 칸으로 돌아오지 않는다)', () => {
  const ev = setup();
  eq(ev('typeof Party.unequip'), 'undefined');
  ev('Party.gain(p, "devBlade"); Party.equip(p, m.key, 0)');
  eq(ev('p.inv.length'), 0);
});

test('보유 칸은 20개 (같은 종류도 1개당 1칸), 버리면 자리가 난다', () => {
  const ev = setup();
  ev('for (var i = 0; i < 20; i++) Party.gain(p, "devBlade")');
  eq(ev('p.inv.length'), 20);
  eq(ev('Party.gain(p, "devWall")'), false);
  ok(ev('Party.discard(p, 3)'));
  ok(ev('Party.gain(p, "devWall")'));
  eq(ev('p.inv.length'), 20);
});

test('정수 카드도 전투 덱에 들어가고 그 대원이 쓴다', () => {
  const ev = setup();
  ev('Party.gain(p, "devStar"); Party.equip(p, m.key, 0); var st = Combat.begin({ seed: 1, allies: Party.battleAllies(p), enemies: [{ key: "x", hp: 50 }] })');
  eq(ev('st.deck.concat(st.hand).filter(function (c) { return c.id === "devStorm" && c.owner === st.allies[0].uid; }).length'), 2);
  eq(ev('st.deck.length + st.hand.length'), 4 + 5 + 8, '기본 4 + 정수 5 + 다른 대원 8');
});

test('정수 미리보기는 강화·장비를 반영하고 원본을 바꾸지 않으며 실제 덱과 일치한다', () => {
  const ev=load();
  ev('var p=Party.create(7),a=p.members[0];Gear.gain(p,"devSword");Gear.equip(p,a.key,0);Party.gain(p,"wanderSoldier");p.inv[0].lv=2;var old=JSON.stringify(p),d=Party.deckChange(p,a.key,p.inv[0])');
  eq(ev('JSON.stringify(p)===old'),true);
  eq(ev('Party.equip(p,a.key,0);var deck=Combat.buildDeck(Party.battleAllies(p));[deck.length, (deck.reduce((n,c)=>n+GAME_CARDS[c.id].cost,0)/deck.length).toFixed(1)]'),ev('[d.after.total,d.after.cost]'));
  eq(ev('d.after.attack+d.after.defense+d.after.skill'),ev('d.after.total'));
});
