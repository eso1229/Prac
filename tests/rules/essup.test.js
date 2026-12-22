// 정수 강화 (구현 43번 전): 데이터 점검, 카드·특성 반영, 큰 몸집 체력 다시 계산, 물약 2장 중 고르기 (content/essences.md "강화")
'use strict';
const { load, test, eq, ok } = require('../lib');

test('강화 데이터: 모든 공용 정수가 3단계, 카드·효과 번호·고칠 값이 실제로 있다', function () {
  const ev = load();
  const bad = ev(`var bad = [];
    ESSENCE_GROUPS.common.forEach(function (k) { if (!ESSENCE_UP[k] || ESSENCE_UP[k].length !== 3) bad.push(k + ' 단계 수'); });
    Object.keys(ESSENCE_UP).forEach(function (k) {
      var d = GAME_ESSENCES[k];
      if (!d) { bad.push(k + ' 정수 없음'); return; }
      ESSENCE_UP[k].forEach(function (s, i) {
        if (!s.d) bad.push(k + i + ' 글 없음');
        if (s.t) Object.keys(s.t).forEach(function (t) { if (!(t in d.trait) && t !== 'sturdyFracture' && t !== 'smithMax') bad.push(k + i + ' 특성 ' + t); });
        if (s.c) {
          if (!d.cards.some(function (c) { return c.id === s.c; })) bad.push(k + i + ' 카드 ' + s.c);
          var cd = GAME_CARDS[s.c];
          if (s.set) { var f = cd.fx[s.i]; if (!f) bad.push(k + i + ' 효과 번호'); else Object.keys(s.set).forEach(function (x) { if (!(x in f) && x !== 'n' && x !== 'ids') bad.push(k + i + ' 값 ' + x); }); }
        }
      });
    });
    bad`);
  eq(bad.length, 0, bad.join(', '));
});

test('강화 반영: 카드 수치·비용·장수가 바뀐 덱, 원래 카드는 그대로', function () {
  const ev = load();
  const r = ev(`var deck = Combat.buildDeck([{ key: 'a', essences: [{ key: 'wanderSoldier', lv: 3 }] }]);
    var slash = deck.filter(function (c) { return GAME_CARDS[c.id].base === 'slash'; });
    var raise = deck.filter(function (c) { return EssUp.baseId(c.id) === 'raiseShield'; });
    ({ n: slash.length, k: GAME_CARDS[slash[0].id].fx[0].k, name: GAME_CARDS[slash[0].id].name, base: GAME_CARDS.slash.fx[0].k, raise: raise.length,
       trait: Trait.of([{ key: 'wanderSoldier', lv: 2 }]).firstAttack, trait0: Trait.of([{ key: 'wanderSoldier', lv: 0 }]).firstAttack,
       cost: GAME_CARDS[EssUp.cards({ key: 'thief', lv: 3 }).find(function (c) { return EssUp.baseId(c.id) === 'smokeBomb'; }).id].cost })`);
  eq(r.n, 2); eq(r.k, 1.5); eq(r.name, '베기+'); eq(r.base, 1.2); eq(r.raise, 2);
  eq(r.trait, 30); eq(r.trait0, 15); eq(r.cost, 0);
});

test('강화: 최대 3단계, 몬스터 정수는 안 된다, 큰 몸집은 최대 체력을 다시 계산', function () {
  const ev = load();
  const r = ev(`var p = Party.create(1); var m = Party.recruit(p, { essences: ['giant'] }), e = m.essences[0];
    var hp0 = m.maxHp, a = EssUp.upgrade(e, m), hp1 = m.maxHp, b = EssUp.upgrade(e, m), hp2 = m.maxHp;
    EssUp.upgrade(e, m); var c = EssUp.upgrade(e, m);
    var mon = Object.keys(GAME_ESSENCES).find(function (k) { return !ESSENCE_UP[k]; });
    ({ hp0: hp0, hp1: hp1, hp2: hp2, a: a, b: b, c: c, lv: e.lv, mon: EssUp.room({ key: mon, lv: 0 }), list: EssUp.list(p).length })`);
  eq(r.a, true); eq(r.hp1, r.hp0); ok(r.hp2 > r.hp1, '큰 몸집 +25%'); eq(r.c, false); eq(r.lv, 3); eq(r.mon, false); eq(r.list, 0);
});

test('물약 조제 강화: 2장을 만들어 1장을 고르고 나머지는 사라진다', function () {
  const ev = load();
  const r = ev(`var st = Combat.begin({ seed: 3, allies: [{ key: 'a', name: '갑', essences: [{ key: 'alchemist', lv: 1 }] }], enemies: [{ key: Object.keys(GAME_ENEMIES)[0] }], deck: [] });
    st.ap = 100; st.hand = []; st.deck = []; st.discard = [];
    var id = EssUp.cards({ key: 'alchemist', lv: 1 }).find(function (c) { return EssUp.baseId(c.id) === 'brewPotion'; }).id;
    var c = { uid: st.nextUid++, id: id, owner: st.allies[0].uid }; st.hand.push(c);
    Combat.play(st, c.uid);
    var p = st.pending, n = st.hand.length, pick = p && p.options[0];
    Piles.choose(st, [pick]);
    ({ kind: p && p.kind, n: n, after: st.hand.length, kept: st.hand[0] && st.hand[0].uid === pick })`);
  eq(r.kind, 'brew'); eq(r.n, 2); eq(r.after, 1); eq(r.kept, true);
});
