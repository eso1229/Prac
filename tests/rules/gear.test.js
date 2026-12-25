// 장비 구조 (구현 36번): 4칸 착용, 보유 30칸, 판매 20%, 강화 +15%, 장비 스탯·카드가 전투로 (content/equipment.md)
'use strict';
const { load, test, eq, ok } = require('../lib');

function newRun(seed) {
  const ev = load();
  ev(`Run.create(${seed || 7}); var P = run.party, M = P.members, A = M[0], B = M[1];
      function shopRoom() { run.rooms = []; var r = Run.addRoom('shop', true); Run.enter(r.id); return r; }`);
  return ev;
}

test('설정: 4칸(무기·머리·상체·하체), 보유 30, 강화 3번 +15%, 판매 20%, 등급 기준 가격 40/80/140/240. 새 파티는 장비가 비어 있다', () => {
  const ev = newRun();
  eq(ev('GEAR_CONFIG.slots'), ['weapon', 'head', 'body', 'legs']);
  eq(ev('[GEAR_CONFIG.invMax, GEAR_CONFIG.upMax, GEAR_CONFIG.upPct, GEAR_CONFIG.sellPct]'), [30, 3, 15, 20]);
  eq(ev('GEAR_CONFIG.price'), { common: 40, rare: 80, epic: 140, legend: 240 });
  eq(ev('[P.gear, A.gear, B.gear]'), [[], {}, {}]);
  ok(ev('DEV_GEAR_KEYS.every(function (k) { var d = GAME_EQUIPMENT[k]; return GEAR_CONFIG.slots.indexOf(d.slot) >= 0 && !!TEXT.grade[d.grade] && Object.keys(d.stats).every(function (s) { return !!TEXT.gear.stat[s]; }); })'));
});

test('보유 칸: 30개까지, 가득 차면 얻지 못한다. 버리기', () => {
  const ev = newRun();
  ev('for (var i = 0; i < 30; i++) Gear.gain(P, "devSword")');
  eq(ev('[P.gear.length, Gear.gain(P, "devHood"), Gear.invFull(P)]'), [30, false, true]);
  ev('Gear.discard(P, 0)'); eq(ev('[P.gear.length, Gear.gain(P, "devHood")]'), [29, true]);
});

test('착용: 칸에 맞게 들어가고 같은 칸이면 맞바꾸며 체력 비율을 유지한다. 피해 뒤에도 새 비율로 벗는다', () => {
  const ev = newRun();
  ev('Gear.gain(P, "devMail"); Gear.gain(P, "devSword"); Gear.equip(P, A.key, 0)');
  eq(ev('[A.gear.body.key, A.maxHp, A.hp, P.gear.length]'), ['devMail', 160, 160, 1]);
  ev('Gear.equip(P, A.key, 0)'); eq(ev('[A.gear.weapon.key, P.gear.length]'), ['devSword', 0]);
  ev('Gear.gain(P, "devMail"); Gear.equip(P, A.key, 0)'); eq(ev('[A.maxHp, P.gear.length, P.gear[0].key]'), [160, 1, 'devMail'], '같은 칸은 맞바꾼다');
  ev('A.hp = 150; Gear.unequip(P, A.key, "body")'); eq(ev('[A.maxHp, A.hp, A.gear.body]'), [100, 94, undefined]);
  ev('Gear.equip(P, A.key, 0); A.hp = 30; Gear.unequip(P, A.key, "body")'); eq(ev('[A.maxHp, A.hp]'), [100, 19]);
  ev('for (var i = P.gear.length; i < 30; i++) Gear.gain(P, "devHood")'); eq(ev('Gear.unequip(P, A.key, "weapon")'), false, '보유 칸이 가득 차면 벗을 수 없다');
});

test('옮기기: 다른 대원에게 옮기면 그 대원의 같은 칸 장비와 맞바꾼다 (체력 스탯도 따라간다)', () => {
  const ev = newRun();
  ev('Gear.gain(P, "devMail"); Gear.gain(P, "devBoots"); Gear.equip(P, A.key, 0); Gear.equip(P, B.key, 0); Gear.move(P, A.key, "body", B.key)');
  eq(ev('[A.gear.body, B.gear.body.key, A.maxHp, B.maxHp]'), [undefined, 'devMail', 100, 270]);
  ev('Gear.gain(P, "devMail"); Gear.equip(P, A.key, 0); Gear.gain(P, "devHood"); Gear.equip(P, A.key, 0); Gear.move(P, A.key, "body", B.key)');
  eq(ev('[A.gear.body.key, B.gear.body.key, A.maxHp, B.maxHp]'), ['devMail', 'devMail', 160, 270]);
});

test('강화: 1번마다 스탯 +15% (반올림, 그대로면 하나가 1 오른다), 최대 3번. 착용 중이면 늘어난 체력도 바로', () => {
  const ev = newRun();
  ev('Gear.gain(P, "devBoots"); var it = P.gear[0]');
  eq(ev('Gear.stats(it)'), { hp: 110, atk: 5 });
  ev('Gear.equip(P, A.key, 0); Gear.upgrade(it, A)'); eq(ev('[Gear.stats(it), A.maxHp, A.hp]'), [{ hp: 127, atk: 6 }, 227, 227]);
  ev('Gear.upgrade(it, A); Gear.upgrade(it, A)'); eq(ev('[it.lv, Gear.stats(it), Gear.upgrade(it, A)]'), [3, { hp: 160, atk: 7 }, false]);
  eq(ev('[1, 2, 3].map(function (lv) { return Gear.stats({ key: "devSword", lv: lv }).atk; })'), [3, 4, 5], '낮은 스탯도 강화할 때마다 1은 오른다');
  eq(ev(`Object.keys(GAME_EQUIPMENT).filter(function (k) { return GAME_EQUIPMENT[k].stats && [undefined, 2].some(function (act) { return [1, 2, 3].some(function (lv) {
    var a = Gear.stats({ key: k, lv: lv - 1, act: act }), b = Gear.stats({ key: k, lv: lv, act: act }), n = Object.keys(a);
    return n.some(function (s) { return b[s] < a[s]; }) || !n.some(function (s) { return b[s] > a[s]; }); }); }); })`), [], '모든 장비가 단계마다 좋아진다');
});

test('전투: 장비 ATK·DEF·MAG가 대원 스탯에 더해지고, 장비 카드가 덱에 들어간다 (기본 카드는 그대로)', () => {
  const ev = newRun();
  ev('Gear.gain(P, "devSword"); Gear.gain(P, "devHood"); Gear.gain(P, "devMail"); Gear.equip(P, A.key, 0); Gear.equip(P, A.key, 0); Gear.equip(P, A.key, 0)');
  const al = ev('Party.battleAllies(P)[0]');
  eq([al.atk, al.def, al.mag, al.maxHp], [12, 15, 14, 160]);
  eq(ev('Party.battleAllies(P)[1].atk'), 10);
  const deck = ev(`var d = Combat.buildDeck(Party.battleAllies(P)).filter(function (c) { return c.owner === A.key; }); d.map(function (c) { return c.id; })`);
  eq([deck.filter(x => x === 'basicAttack').length, deck.filter(x => x === 'basicDefense').length, deck.filter(x => x === 'bodyBlock').length], [4, 4, 1]);
  ev('var s = Run.battleSetup(Run.addRoom("battle", true).id); var st = Combat.begin({ seed: 1, allies: s.allies, enemies: s.enemies })');
  eq(ev('[st.allies[0].atk, st.allies[0].def, st.allies[0].mag]'), [12, 15, 14]);
});

test('사망: 그 대원의 장비는 보유 칸으로 (한도를 넘어도). 저장·불러오기, 장비가 없던 옛 저장도 읽는다', () => {
  const ev = newRun();
  ev('for (var i = 0; i < 30; i++) Gear.gain(P, "devSword"); A.gear.body = { key: "devMail", lv: 1 }; A.maxHp += 69; Party.kill(P, A.key)');
  eq(ev('[P.gear.length, P.gear[30].key, P.gear[30].lv]'), [31, 'devMail', 1]);
  eq(ev('Gear.gain(P, "devHood")'), false);
  ev('var t = Run.write(); Run.create(3); Run.read(t)'); eq(ev('run.party.gear.length'), 31);
  ev('var o = JSON.parse(Run.write()); delete o.run.party.gear; o.run.party.members.forEach(function (m) { delete m.gear; }); Run.read(JSON.stringify(o))');
  eq(ev('[run.party.gear, run.party.members[0].gear]'), [[], {}]);
});

test('방랑 상인에서 장비 팔기: 기준 가격의 20% (버림), 골드가 는다', () => {
  const ev = newRun();
  ev('shopRoom(); run.gold = 0; Gear.gain(P, "devSword"); Gear.gain(P, "devBoots")');
  eq(ev('[Gear.sellPrice(P.gear[0]), Gear.sellPrice(P.gear[1])]'), [8, 48]);
  eq(ev('Run.sellGear(1)'), 48); eq(ev('[run.gold, P.gear.length]'), [48, 1]);
  eq(ev('Run.sellGear(5)'), 0);
});

test('모든 도감 장비를 100번 탈착하고 옮겨도 두 대원의 체력이 변하지 않는다', () => {
  const ev = newRun();
  eq(ev(`Codex.groups('gear').flatMap(g=>g.keys).filter(function (key) {
    const p = Party.create(7), a = p.members[0], b = p.members[1], slot = Gear.data(key).slot;
    a.hp = 20; b.hp = 1;
    if (!Gear.gain(p, key)) return true;
    for (let i = 0; i < 100; i++) {
      if (!Gear.equip(p, a.key, 0) || !Gear.move(p, a.key, slot, b.key) || !Gear.unequip(p, b.key, slot)) return true;
      if (a.hp !== 20 || b.hp !== 1 || a.maxHp !== 100 || b.maxHp !== 100) return true;
    }
    return false;
  })`), []);
});

test('반올림 전 체력은 맞교환·강화·저장 후에도 보존하고 치료하면 새 비율을 쓴다', () => {
  const ev = newRun();
  ev(`Gear.gain(P, 'devMail'); Gear.gain(P,'quiltedArmor'); Gear.equip(P,A.key,0); Gear.equip(P,B.key,0);
    A.hp=1; B.hp=47; Gear.move(P,A.key,'body',B.key); saveRun()`);
  ok(ev('loadRun()'));
  eq(ev(`P=run.party; A=P.members[0]; B=P.members[1]; Gear.move(P,A.key,'body',B.key); [A.hp,B.hp]`), [1,47]);
  eq(ev("Gear.upgrade(A.gear.body,A); Gear.unequip(P,A.key,'body'); Gear.equip(P,A.key,0); A.hp"), 1);
  eq(ev("A.hp=A.maxHp; Gear.unequip(P,A.key,'body'); A.hp"), 100);
});
