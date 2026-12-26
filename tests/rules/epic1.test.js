// 공용 정수 에픽 9개 (구현 34번): 특성과 카드 (content/essences-list-3.md·-7.md·-8.md)
'use strict';
const { load, test, eq, ok } = require('../lib');

// 아군: 기본 스탯(체력 100, ATK·DEF·MAG 10). 적: 자루(체력 1000, 스탯 0), 때리는 적(1열 공격 ATK 10)
function setup(essA, essB, enemies, extra) {
  const ev = load();
  ev(`GAME_ENEMIES.bag = { name: '자루', hp: 1000, acts: [{ id: 'idle', name: '가만히', w: 1, target: 'self', fx: [] }] };
      GAME_ENEMIES.hitter = { name: '때리는 적', hp: 1000, atk: 10, acts: [{ id: 'hit', name: '때리기', w: 1, target: 'allyFront', fx: [{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1 }] }] };
      var st = Combat.begin(Object.assign({ seed: 7, allies: [{ key: 'a', name: '갑', essences: ${JSON.stringify(essA || [])} }, { key: 'b', name: '을', essences: ${JSON.stringify(essB || [])} }],
        enemies: ${JSON.stringify((enemies || ['bag', 'bag', 'bag']).map(k => ({ key: k })))}, deck: [] }, ${JSON.stringify(extra || {})}));
      st.ap = 100; st.hand = []; st.deck = []; st.discard = [];
      var A = st.allies[0], B = st.allies[1], E = st.enemies;
      function give(id, who, temp) { var c = { uid: st.nextUid++, id: id, owner: (who || A).uid }; if (temp) c.temp = true; st.hand.push(c); return c; }
      function play(id, who, picks) { var c = give(id, who); return Combat.play(st, c.uid, picks === undefined ? undefined : picks.map(function (u) { return u.uid; })); }
      function filler(n, id) { for (var i = 0; i < n; i++) st.deck.push({ uid: st.nextUid++, id: id || 'basicAttack', owner: A.uid }); }
      function enemyHit(e) { e.intent = { act: Combat.acts(e)[0].id, target: null }; Combat.enemyActOne(st, e); }`);
  return ev;
}
const ALL = ['bloodKnight', 'tactician', 'wraithHunter', 'archivist', 'mercySaint', 'curseWeaver', 'duelist', 'ashMage', 'astrologer'];

test('공용 에픽 정수 9개: 에픽 등급, 카드 데이터·카드 글·대상 이름이 모두 있다. 공용 풀 36종 이상', () => {
  const ev = load();
  eq(ev('ESSENCE_GROUPS.epic1'), ALL);
  ok(ev(`${JSON.stringify(ALL)}.every(function (k) { var d = GAME_ESSENCES[k]; return d.grade === 'epic' && !!d.trait.name && ESSENCE_GROUPS.common.indexOf(k) >= 0; })`));
  ok(ev('ESSENCE_GROUPS.common.length') >= 36);
  eq(ev(`${JSON.stringify(ALL)}.map(function (k) { return GAME_ESSENCES[k].cards.reduce(function (n, c) { return n + c.n; }, 0); })`), [5, 5, 5, 5, 5, 5, 5, 5, 3]);
  const miss = ev(`var miss = [], ids = [];
    ${JSON.stringify(ALL)}.forEach(function (k) { GAME_ESSENCES[k].cards.forEach(function (c) { ids.push(c.id); }); });
    ids.forEach(function (id) { var d = GAME_CARDS[id];
      if (!d) { miss.push(id); return; }
      if (TEXT.target[d.target] === undefined) miss.push(id + ' 대상 ' + d.target);
      d.fx.concat(d.onDrawn || []).forEach(function (f) { if (!TEXT.fx[f.op]) miss.push(id + ' ' + f.op); (f.fx || []).forEach(function (g) { if (!TEXT.fx[g.op]) miss.push(id + ' ' + g.op); }); }); }); miss`);
  eq(miss, []);
});

test('모든 카드를 쓸 수 있고 행동력이 비용만큼 준다 (행동력을 주는 카드 제외)', () => {
  const ev = load();
  const bad = ev(`var bad = [];
    ${JSON.stringify(ALL)}.forEach(function (k) { GAME_ESSENCES[k].cards.forEach(function (c) {
      var st = Combat.begin({ seed: 3, allies: [{ key: 'a', name: '갑', essences: [k] }, { key: 'b', name: '을' }], enemies: [{ key: 'graveKeeper' }, { key: 'ghoul' }], deck: [] });
      st.ap = 60; var A = st.allies[0], B = st.allies[1]; st.hand = []; st.deck = [{ uid: st.nextUid++, id: 'basicAttack', owner: A.uid }, { uid: st.nextUid++, id: 'basicDefense', owner: A.uid }];
      var card = { uid: st.nextUid++, id: c.id, owner: A.uid }; st.hand.push(card); st.hand.push({ uid: st.nextUid++, id: 'basicAttack', owner: A.uid }); st.hand.push({ uid: st.nextUid++, id: 'basicAttack', owner: B.uid });
      var picks = []; for (var i = 0; i < Combat.pickCount(st, card); i++) picks.push(Combat.targets(st, card, picks).filter(function (id) { return picks.indexOf(id) < 0; })[0]);
      var before = st.ap, okk = Combat.play(st, card.uid, picks.length ? picks : undefined);
      while (st.pending) Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st)));
      if (!okk) bad.push(c.id + ' 못 씀: ' + Combat.cannotPlay(st, card));
      else if (before - st.ap !== GAME_CARDS[c.id].cost && ['bloodOath', 'readStars'].indexOf(c.id) < 0) bad.push(c.id + ' 비용 ' + (before - st.ap));
    }); }); bad`);
  eq(bad, []);
});

test('피의 기사: 체력 50% 이하면 주는 피해·받는 회복 +30%. 갈증 20 → 26 (흡수 26 × 1.3 = 33), 붉은 갑주 = 방어력 + 잃은 체력 30%, 피의 서약 희생 10 + 행동력 30', () => {
  const ev = setup(['bloodKnight']);
  ev('play("thirst", A, [E[0]])'); eq(ev('1000 - E[0].hp'), 20);
  ev('A.hp = 50; play("thirst", A, [E[0]])'); eq(ev('[1000 - E[0].hp, A.hp]'), [46, 83]);
  ev('A.hp = 40; play("crimsonArmor")'); eq(ev('A.shield'), 28);
  ev('A.hp = 100; st.ap = 0; play("bloodOath")'); eq(ev('[A.hp, st.ap]'), [90, 30]);
  ev('play("bloodStrike", A, [E[1]])'); eq(ev('[A.hp, 1000 - E[1].hp]'), [85, 22]);
});

test('전술가: 턴 끝 남은 행동력 20마다 다음 턴 손패 +1 (최대 +2). 기회 포착 = 다음 카드(비용 0 제외) -10, 명령 = 그 대원 카드 1장 비용 0, 진형 정비 = 자리 교환 + 방어막 8', () => {
  const ev = setup(['tactician']);
  ev('filler(20); st.ap = 45; Combat.endTurn(st)'); eq(ev('st.hand.length'), 7);
  ev('st.hand = []; filler(20); st.ap = 20; Combat.endTurn(st)'); eq(ev('st.hand.length'), 6);
  ev('st.hand = []; st.ap = 100; play("seizeChance")'); eq(ev('st.nextCut'), 10);
  const c = ev('var c1 = give("bloodOath"), c2 = give("judgment"); [Combat.cost(st, c1), Combat.cost(st, c2)]'); eq(c, [0, 30]);
  ev('play("warCouncil")'); eq(ev('st.nextCut'), 10, '비용 0 카드는 할인을 쓰지 않는다');
  ev('Combat.play(st, c2.uid, [E[0].uid])'); eq(ev('[st.nextCut, 100 - st.ap]'), [0, 30]);
  ev('st.hand = []; var b1 = give("judgment", B), a1 = give("judgment", A); play("command", A, [B])');
  eq(ev('st.pending.options'), ev('[b1.uid]'));
  ev('Piles.choose(st, [b1.uid])'); eq(ev('[Combat.cost(st, b1), Combat.cost(st, a1)]'), [0, 40]);
  ev('play("formation", A, [A, B])'); eq(ev('[A.pos, B.pos, A.shield, B.shield]'), [2, 1, 8, 8]);
});

test('망령 사냥꾼: 대상의 디버프 1종당 +10%. 은 화살 18 → 디버프 2종이면 21. 성수 = 낙인 2 + 버프 빼앗기', () => {
  const ev = setup(['wraithHunter']);
  ev('play("silverArrow", A, [E[0]])'); eq(ev('1000 - E[0].hp'), 18);
  ev('Status.apply(st, E[1], "weak", 2); Status.apply(st, E[1], "rot", 2); play("silverArrow", A, [E[1]])'); eq(ev('1000 - E[1].hp'), 21);
  ev('Status.apply(st, E[2], "rage", 2); play("blessedWater", A, [E[2]])'); eq(ev('[E[2].status.brand, Status.has(E[2], "rage")]'), [2, false]);
});

test('기록관: 턴을 끝낼 때 손패 1장을 골라 보존. 책갈피 = 보존 1장 고르고 뽑기 2. 무거운 책 = 보존 손패 1장당 +1.0. 필사 = 고른 카드의 임시 사본 (주인은 원래 주인)', () => {
  const ev = setup(['archivist']);
  ev('filler(20); var k = give("judgment"), o = give("basicDefense"); Combat.endTurn(st)');
  eq(ev('[st.phase, st.pending.kind]'), ['choose', 'keep']);
  ev('Piles.choose(st, [k.uid])'); eq(ev('[st.turn, st.hand.indexOf(k) >= 0, st.hand.indexOf(o) >= 0, st.hand.length]'), [2, true, false, 5]);
  ev('st.hand = []; st.ap = 100; var r1 = give("judgment"); play("bookmark")'); eq(ev('st.pending.kind'), 'retain');
  ev('Piles.choose(st, [r1.uid])'); eq(ev('[r1.retain, st.hand.length]'), [true, 3]);
  ev('give("basicAttack").retain = true; play("heavyTome", A, [E[0]])'); eq(ev('1000 - E[0].hp'), 27 + 20);
  ev('st.hand = []; var src = give("judgment", B); play("transcribe")'); ev('Piles.choose(st, [src.uid])');
  eq(ev('var t = st.hand[1]; [st.hand.length, t.id, t.temp, t.owner === B.uid, t.by === A.uid]'), [2, 'judgment', true, true, true]);
});

test('자비의 성녀: 넘친 회복은 체력 비율이 가장 낮은 다른 아군에게. 치유의 손 20, 대신 아파하기 = 희생 10 + 그 아군 회복 20, 성역 13 + 수호 (넘친 양은 을에게)', () => {
  const ev = setup(['mercySaint'], [], ['bag', 'bag', 'bag']);
  ev('A.hp = 90; B.hp = 50; play("healingHand", A, [A])'); eq(ev('[A.hp, B.hp]'), [100, 60]);
  ev('play("sufferFor", A, [B])'); eq(ev('[A.hp, B.hp]'), [90, 80]);
  ev('play("sanctuary")'); eq(ev('[A.hp, B.hp, B.status.ward]'), [100, 96, 1], '갑이 넘친 3도 을에게');
  eq(ev('Trait.best([{ hp: 1, essences: ["mercySaint"] }], "care")'), 0.12);
});

test('저주 직조사: 살아 있으면 디버프 2종 이상인 적이 주는 피해 -25%. 저주 엮기, 고통 잇기, 저주 터뜨리기 = 디버프 1종당 +1.2 뒤 정화', () => {
  const ev = setup(['curseWeaver'], [], ['hitter', 'bag', 'bag']);
  ev('Status.apply(st, E[0], "weak", 3); A.shield = 0; enemyHit(E[0])'); eq(ev('100 - A.hp'), 7, '디버프 1종: 약화만');
  ev('A.hp = 100; Status.apply(st, E[0], "rot", 3); enemyHit(E[0])'); eq(ev('100 - A.hp'), 5, '디버프 2종: 약화 -25 + 쇠약 -25');
  ev('play("weaveCurse", A, [E[1]])'); eq(ev('[1000 - E[1].hp, E[1].status.weak, E[1].status.rot, E[1].status.brand]'), [10, 1, 1, 1]);
  ev('play("linkPain", A, [E[1], E[2]])'); eq(ev('[E[2].status.weak, E[2].status.rot, E[2].status.brand]'), [1, 1, 1]);
  ev('var h = E[2].hp; play("curseBurst", A, [E[2]])'); eq(ev('[h - E[2].hp, Status.debuffs(E[2]).length]'), [63, 0]);
});

test('결투사: 같은 적을 연달아 공격하면 +15%씩 (최대 +45%), 다른 적이면 처음부터. 찌르고 빠지기는 일대일 중이면 뽑기, 결판은 가득 찬 적을 쓰러뜨리면 행동력 30', () => {
  const ev = setup(['duelist']);
  const hits = ev('var out = []; for (var i = 0; i < 5; i++) { var h = E[0].hp; play("thrustRetreat", A, [E[0]]); out.push(h - E[0].hp); } out');
  eq(hits, [19, 21, 24, 27, 27]);
  ev('filler(3); st.ap = 100; var n = st.hand.length; play("thrustRetreat", A, [E[1]])'); eq(ev('[1000 - E[1].hp, st.hand.length - n, A.duelN]'), [19, 0, 1]);
  ev('play("thrustRetreat", A, [E[1]])'); eq(ev('st.hand.length - n'), 1, '일대일 중이면 뽑기 1');
  ev('play("takeAim", A, [E[2]])'); eq(ev('[A.duelT === E[2].uid, A.duelN, E[2].status.brand]'), [true, 1, 1]);
  ev('A.duelN = 3; E[2].hp = 10; st.ap = 50; play("showdown", A, [E[2]])'); eq(ev('st.ap'), 30);
  ev('A.duelT = E[1].uid; A.duelN = 1; E[1].hp = 10; st.ap = 50; play("showdown", A, [E[1]])'); eq(ev('st.ap'), 0, '가득 차지 않으면 행동력 없음');
  ev('st.ap = 100; play("parry", A, [A])'); eq(ev('[A.status.counter, A.shield]'), [2, 8]);
});

test('재의 마도사: 비용 30 이상 마법 공격 카드를 쓰면 비축 10. 응축 = 다음 마법 공격 +50%, 이번 턴 방어 카드 불가. 재 폭풍 24 전원, 마력 장막 22', () => {
  const ev = setup(['ashMage']);
  ev('play("manaShot", A, [E[0]])'); eq(ev('[1000 - E[0].hp, st.reserve || 0]'), [13, 0]);
  ev('play("ashStorm")'); eq(ev('[1000 - E[1].hp, st.reserve]'), [24, 10]);
  ev('play("condense")'); eq(ev('Combat.cannotPlay(st, give("manaVeil"))'), ev('TEXT.battle.noDefense'));
  ev('var h = E[0].hp; play("basicAttack", A, [E[0]]); var h2 = E[0].hp; play("manaShot", A, [E[0]])'); eq(ev('[h - h2, h2 - E[0].hp]'), [10, 19]);
  ev('Combat.endTurn(st); st.ap = 100; play("manaVeil", A, [B])'); eq(ev('B.shield'), 22);
});

test('점성술사: 3번째 아군 턴마다 행동력 +20. 별자리 읽기 = 지금 +20 하고 다시 센다 (일회용), 뽑히면 행동력 10', () => {
  const ev = setup(['astrologer']);
  const gains = ev('var g = []; for (var i = 0; i < 6; i++) { st.ap = 0; Combat.endTurn(st); g.push(st.ap); st.hand = []; } g');
  eq(gains, [40, 60, 40, 40, 60, 40]);
  ev('st.ap = 0; play("readStars")'); eq(ev('[st.ap, A.starBase, st.exile.some(function (c) { return c.id === "readStars"; })]'), [20, 7, true]);
  const g2 = ev('var g = []; for (var i = 0; i < 3; i++) { st.ap = 0; Combat.endTurn(st); g.push(st.ap); st.hand = []; } g');
  eq(g2, [40, 40, 60]);
  ev('st.ap = 0; st.deck = [{ uid: st.nextUid++, id: "readStars", owner: A.uid }]; Piles.draw(st, 1)'); eq(ev('st.ap'), 10);
});

test('공용 에픽 정수 시험 파티로 여러 시드 전투: 무작위로 써도 오류 없이 끝나고 카드가 사라지지 않는다 (임시 카드 제외)', () => {
  const ev = load();
  const out = ev(`var seen = { win: 0, total: [], size: 0, keep: 0, star: 0 };
    for (var seed = 1; seed <= 30; seed++) {
      var S = DEV_SETUPS.epic1, st = Combat.begin({ seed: seed, allies: S.allies, enemies: S.enemies });
      seen.size = st.deck.length + st.hand.length;
      var r = Rng.make(seed * 23), guard = 0;
      while (!st.over && st.turn < 40 && guard++ < 2000) {
        if (st.pending) { Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st))); continue; }
        var can = st.hand.filter(function (c) { return !Combat.cannotPlay(st, c); });
        if (!can.length || Rng.next(r) < 0.1) { Combat.endTurn(st); continue; }
        var c = Rng.pick(r, can), picks = [];
        for (var i = 0; i < Combat.pickCount(st, c); i++) { var t = Combat.targets(st, c, picks).filter(function (id) { return picks.indexOf(id) < 0; }); picks.push(Rng.pick(r, t)); }
        if (!Combat.play(st, c.uid, picks.length ? picks : undefined)) throw new Error('못 씀 ' + c.id);
      }
      st.events.forEach(function (e) { if (e.type === 'choose' && e.kind === 'keep') seen.keep++; if (e.type === 'star') seen.star++; });
      if (st.over === 'win') seen.win++;
      var all = st.deck.concat(st.hand, st.discard, st.exile, st.playing ? [st.playing] : []);
      seen.total.push(all.filter(function (c) { return !c.temp; }).length);
    } seen`);
  out.total.forEach(n => eq(n, out.size, '카드가 사라지거나 늘지 않는다'));
  ok(out.keep > 0 && out.star > 0, JSON.stringify(Object.assign({}, out, { total: 0 })));
  ok(out.win > 0, '이기는 판이 있다');
});

test('저사용 카드 조정: 정화의 빛으로 전원 정화, 정화의 기도는 정화 뒤 마력 방어막을 주고 제외', () => {
  const ev = setup([]);
  ev('st.ap=20; A.status.weak=2; B.status.rot=1; play("purifyingLight")');
  eq(ev('[st.ap,Status.debuffs(A).length,Status.debuffs(B).length]'), [0,0,0]);
  ev('st.ap=20; B.status.rot=2; A.mag=12; play("purifyPrayer", A, [B])');
  eq(ev('[st.ap, Status.debuffs(B).length, B.shield, A.shield, st.exile.some(c => c.id === "purifyPrayer")]'), [0,0,18,0,true]);
});

test('붉은 갑주는 체력이 가득 차도 방어력만큼 막고 명령 3강은 기본보다 저렴하다', () => {
  const ev = setup([]);
  ev('A.def=13; play("crimsonArmor")');
  eq(ev('A.shield'),13);
  eq(ev('[GAME_CARDS.command.cost, GAME_CARDS.sandFlip.cost, GAME_CARDS.coHold.cost]'), [15,10,15]);
  eq(ev('GAME_CARDS[EssUp.cards({key:"tactician",lv:3}).find(c=>EssUp.baseId(c.id)==="command").id].cost'),10);
});

test('방어 후 남은 손패가 3장이면 한 장을 보충하고 4장이면 뽑지 않는다', () => {
  const ev = setup([]);
  for (const id of ['stepIn','iceShield','kgRampart']) {
    for (const n of [3,4]) {
      ev(`st.ap=100; st.hand=[]; st.deck=[]; filler(3); A.shield=B.shield=0;
          for(let i=0;i<${n};i++) give('basicAttack');
          play('${id}', A, [B])`);
      eq(ev('[A.shield+B.shield>0,st.hand.length,st.deck.length]'),[true,4,n===3?2:3],id);
    }
  }
});

test('후반 방어막 6종은 15로 아군 한 명에게 원래 방어량을 준다', () => {
  const ev = setup([]);
  for (const [id, value] of [['faVow',30],['mlShield',30],['thLend',28],
      ['cpLay',32],['rgRed',30],['wsCast',29]]) {
    ev(`st.ap=15; A.shield=B.shield=0; play('${id}', A, [B])`);
    eq(ev('[st.ap,A.shield,B.shield]'),[0,0,value],id);
  }
});

test('책갈피와 기록은 함께 고르고, 카드 2장을 뽑은 뒤 턴 끝에 다시 묻지 않는다', () => {
  for (const lv of [0, 2]) {
    const ev = setup([{key:'archivist', lv}]);
    const n = lv ? 3 : 2;
    ev('filler(16); for(let i=0;i<4;i++)give("basicDefense"); var saved=give("judgment"); saved.retain=true; play("bookmark")');
    eq(ev('[st.pending.kind,Piles.chooseCount(st),st.pending.options.includes(saved.uid)]'), ['retain',n,false]);
    ok(ev('var ids=st.pending.options.slice(0,Piles.chooseCount(st)); !Piles.choose(st,ids.concat(saved.uid)) && st.keepUsed===0'));
    ok(ev('Piles.choose(st,ids) && !Piles.choose(st,ids)'));
    eq(ev('[st.hand.length,st.hand.filter(c=>c.retain).length,st.keepUsed]'),[7,n+1,n-1]);
    eq(ev('Combat.endTurn(st); [st.turn,st.phase,st.hand.filter(c=>ids.includes(c.uid)).length,st.keepUsed]'),[2,'player',n,0]);
    eq(ev('Combat.endTurn(st); [st.pending.kind,Piles.chooseCount(st)]'),['keep',n-1]);
  }
});

test('기록: 한 턴에 책갈피를 다시 써도 기록 몫은 한 번, 보존할 카드가 부족하면 남은 몫만 턴 끝에', () => {
  const ev = setup(['archivist']);
  ev('filler(20); give("basicAttack");give("basicDefense");play("bookmark");Piles.choose(st,st.pending.options);play("bookmark")');
  eq(ev('Piles.chooseCount(st)'),1);
  eq(ev('Piles.choose(st,[st.pending.options[0]]); Combat.endTurn(st); [st.turn,st.phase]'),[2,'player']);
  ev('st.hand=[];give("basicAttack");play("bookmark");Piles.choose(st,st.pending.options);Combat.endTurn(st)');
  eq(ev('[st.pending.kind,Piles.chooseCount(st),st.pending.options.length]'),['keep',1,2]);
});

test('기록관 둘과 봉인된 기록함도 한 번에 고른다. 0장도 가능, 임시 카드는 기록으로만 보존', () => {
  const ev = setup(['archivist'],['archivist'],null,{relics:['sealedCase']});
  ev(`filler(18);var ids=[],temps=[]; for(let i=0;i<3;i++){temps.push(give('basicAttack',A,true).uid);ids.push(give('basicDefense').uid)}
    Combat.endTurn(st)`);
  eq(ev('[Piles.chooseMin(st),Piles.chooseCount(st)]'),[0,5]);
  ok(ev('!Piles.choose(st,ids.concat(temps)) && !Piles.choose(st,temps)'));
  ok(ev('Piles.choose(st,temps.slice(0,2).concat(ids))'));
  eq(ev('[st.turn,st.phase,st.hand.length,st.events.filter(e=>e.type==="choose").length]'),[2,'player',10,1]);
  ok(ev('Combat.endTurn(st); Piles.choose(st,st.pending.options.slice(0,2))'));
  eq(ev('[st.turn,st.hand.length]'),[3,7]);
});

test('보존한 카드를 사용하거나 버리면 다음에 다시 뽑을 때까지 보존이 남지 않는다', () => {
  const ev=setup(['archivist']);
  ev('filler(10); var a=give("basicAttack"),b=give("basicDefense");play("bookmark");Piles.choose(st,[a.uid,b.uid])');
  ok(ev('a.retain && b.retain && Combat.play(st,a.uid,[E[0].uid])'));
  ok(ev('Piles.discardCard(st,b); !a.retain && !b.retain'));
});

test('책갈피와 기록에서 0장 또는 일부만 선택해도 2장을 뽑고, 턴 끝에 같은 몫을 다시 묻지 않는다', () => {
  for (const n of [0,1,2]) {
    const ev = setup([{key:'archivist', lv:2}]);
    ev('filler(18); for(let i=0;i<4;i++) give("basicDefense"); play("bookmark")');
    eq(ev('[Piles.chooseMin(st),Piles.chooseCount(st)]'),[0,3]);
    ok(ev(`Piles.choose(st,st.pending.options.slice(0,${n}))`));
    eq(ev('[st.hand.length,st.hand.filter(c=>c.retain).length,st.keepUsed]'),[6,n,2]);
    eq(ev('Combat.endTurn(st); [st.turn,st.phase,st.hand.length]'),[2,'player',5]);
  }
});

test('기록과 기록함이 함께 있어도 0장과 1장 모두 허용한다', () => {
  for (const n of [0,1]) {
    const ev=setup(['archivist'],['archivist'],null,{relics:['sealedCase']});
    ev('filler(18); for(let i=0;i<6;i++) give("basicDefense"); Combat.endTurn(st)');
    ok(ev(`Piles.choose(st,st.pending.options.slice(0,${n}))`));
    eq(ev('[st.turn,st.phase,st.hand.length]'),[2,'player',5+n]);
  }
});
