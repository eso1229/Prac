// 공용 정수 희귀 1차 7개 (구현 32번): 상태 이상 계열 특성과 카드 (content/essences-list-3.md·-7.md)
'use strict';
const { load, test, eq, ok } = require('../lib');

// 아군: 기본 스탯(체력 100, ATK·DEF·MAG 10). 적: 자루(체력 1000, 스탯 0)
function setup(essA, essB, enemies) {
  const ev = load();
  ev(`GAME_ENEMIES.bag = { name: '자루', hp: 1000, acts: [{ id: 'idle', name: '가만히', w: 1, target: 'self', fx: [] }] };
      var st = Combat.begin({ seed: 7, allies: [{ key: 'a', name: '갑', essences: ${JSON.stringify(essA || [])} }, { key: 'b', name: '을', essences: ${JSON.stringify(essB || [])} }],
        enemies: ${JSON.stringify((enemies || ['bag', 'bag', 'bag']).map(k => ({ key: k })))}, deck: [] });
      st.ap = 100; st.hand = []; st.deck = []; st.discard = [];
      var A = st.allies[0], B = st.allies[1], E = st.enemies;
      function give(id, who) { var c = { uid: st.nextUid++, id: id, owner: (who || A).uid }; st.hand.push(c); return c; }
      function play(id, who, picks) { var c = give(id, who); return Combat.play(st, c.uid, picks === undefined ? undefined : picks.map(function (u) { return u.uid; })); }
      function text(id, who) { var o = who || A; return GAME_CARDS[id].fx.map(function (f) { // 카드 글 (battleview.js fxText와 같은 값)
        var v = f.op === 'status' ? Fx.statusAmount(o, f) : f.stat ? Fx.calc(o, null, f) : f.n; return TEXT.fx[f.op](v, f, o); }).join(', '); }`);
  return ev;
}
const ALL = ['viperTamer', 'flameMonk', 'stormMage', 'frostHunter', 'frostMage', 'hammerMonk', 'thunderKnight'];

test('공용 희귀 정수 7개: 희귀 등급, 카드 4장씩, 카드 데이터·카드 글·대상 이름이 모두 있다. 보상·상점 풀에 들어간다', () => {
  const ev = load();
  eq(ev('ESSENCE_GROUPS.rare1'), ALL);
  ok(ev(`${JSON.stringify(ALL)}.every(function (k) { var d = GAME_ESSENCES[k]; return d.grade === 'rare' && !!d.trait.name && d.cards.reduce(function (n, c) { return n + c.n; }, 0) === 4; })`));
  ok(ev(`${JSON.stringify(ALL)}.every(function (k) { return ESSENCE_GROUPS.common.indexOf(k) >= 0; }) && ESSENCE_GROUPS.common.length >= 20`));
  const miss = ev(`var miss = [];
    ${JSON.stringify(ALL)}.forEach(function (k) { GAME_ESSENCES[k].cards.forEach(function (c) { var d = GAME_CARDS[c.id];
      if (!d) { miss.push(c.id); return; }
      if (TEXT.target[d.target] === undefined) miss.push(c.id + ' 대상 ' + d.target);
      d.fx.forEach(function (f) { if (!TEXT.fx[f.op]) miss.push(c.id + ' ' + f.op); }); }); }); miss`);
  eq(miss, []);
});

test('모든 카드를 쓸 수 있고 행동력이 비용에서 방전 환급을 뺀 만큼 준다', () => {
  const ev = load();
  const bad = ev(`var bad = [];
    ${JSON.stringify(ALL)}.forEach(function (k) { GAME_ESSENCES[k].cards.forEach(function (c) {
      var st = Combat.begin({ seed: 3, allies: [{ key: 'a', name: '갑', essences: [k] }, { key: 'b', name: '을' }], enemies: [{ key: 'graveKeeper' }, { key: 'ghoul' }], deck: [] });
      st.ap = 100; var A = st.allies[0]; st.enemies[0].status.poison = 3; st.enemies[0].status.shock = 1;
      var card = { uid: st.nextUid++, id: c.id, owner: A.uid }; st.hand.push(card);
      var picks = []; for (var i = 0; i < Combat.pickCount(st, card); i++) picks.push(Combat.targets(st, card, picks)[0]);
      var before = st.ap, okk = Combat.play(st, card.uid, picks.length ? picks : undefined);
      if (!okk) bad.push(c.id + ' 못 씀: ' + Combat.cannotPlay(st, card));
      else if (before - st.ap !== GAME_CARDS[c.id].cost - (c.id === 'discharge' ? 10 : 0)) bad.push(c.id + ' 비용 ' + (before - st.ap));
    }); }); bad`);
  eq(bad, []);
});

test('독사 조련사: 독 묻은 칼 피해 8 + 중독 5 (3 + 특성 2), 독안개 적 전원 중독 5, 맹독 = 중독 2배. 카드 글에 특성이 든 값', () => {
  const ev = setup(['viperTamer']);
  ev('play("poisonBlade", A, [E[0]])'); eq(ev('[E[0].hp, E[0].status.poison]'), [992, 5]);
  ev('play("poisonFog")'); eq(ev('E.map(function (e) { return e.status.poison; })'), [10, 5, 5]);
  ev('play("venom", A, [E[0]])'); eq(ev('E[0].status.poison'), 20);
  eq(ev('text("poisonBlade")'), '물리 피해 8, 중독 5');
  eq(ev('text("venom")'), '중독 2배 (최대 +15)');
  ok(ev('st.exile.some(c=>c.id==="venom") && !st.discard.some(c=>c.id==="venom")'));
  ev('st.ap=100; E[0].status.poison=70; play("venom", A, [E[0]])');
  eq(ev('E[0].status.poison'),85);
  ev('EssUp.cards({key:"viperTamer",lv:3})');
  ok(ev('GAME_CARDS["venom~3"].once && GAME_CARDS["venom~3"].fx[0].cap===15'));
  ev('play("poisonBlade", B, [E[1]])'); eq(ev('E[1].status.poison'), 8, '특성이 없는 대원은 3');
  ev('play("venom", A, [E[2]]); E[2].status = {}; play("venom", A, [E[2]])'); ok(ev('!E[2].status.poison'), '중독이 없으면 아무 일도 없다');
});

test('불꽃 수도사: 불꽃 주먹 12 + 화상 2, 화상 걸린 적에게 +20% (12 → 14), 화염 고리 1·2열 마법 12(화상이면 14), 내면의 불 = 자신 격앙 2·화상 2', () => {
  const ev = setup(['flameMonk']);
  ev('play("flameFist", A, [E[0]])'); eq(ev('[E[0].hp, E[0].status.burn]'), [988, 2]);
  ev('play("flameFist", A, [E[0]])'); eq(ev('E[0].hp'), 974);
  ev('play("fireRing")'); eq(ev('[E[0].hp, E[1].hp, E[2].hp, E[1].status.burn]'), [960, 988, 1000, 2]);
  ev('play("innerFire")'); eq(ev('[A.status.rage, A.status.burn]'), [2, 2]);
});

test('폭풍 술사: 마법 공격마다 감전 +1 (번개 14), 연쇄 번개 전원 12 + 감전, 방전 = 전원 마법 10 + 감전 1스택당 12 그리고 감전 0', () => {
  const ev = setup(['stormMage']);
  ev('play("lightning", A, [E[1]])'); eq(ev('[E[1].hp, E[1].status.shock]'), [986, 1]);
  ev('play("chainLightning")'); eq(ev('E.map(function (e) { return [e.hp, e.status.shock]; })'), [[988, 1], [974, 2], [988, 1]]);
  ev('play("lightning", A, [E[1]])'); eq(ev('E[1].status.shock'), 3);
  ev('play("discharge", A, [E[1]])');
  eq(ev('E.map(t=>[t.hp,t.status.shock||0])'), [[966,0],[960-46,0],[966,0]]);
  eq(ev('st.ap'),40);
  eq(ev('text("discharge")'), '마법 피해 10 (감전마다 +12), 해독: 감전');
  ev('play("lightning", B, [E[2]])'); eq(ev('E[2].status.shock || 0'), 0, '특성이 없는 대원의 번개는 감전을 걸지 않는다');
  ev('st.ap = 100; E[0].status.shock = 4; play("lightning", A, [E[0]])'); eq(ev('[E[0].status.shock || 0, E[0].status.stun]'), [0, 2], '5스택이면 기절 2턴');
});

test('서리 사냥꾼: 서리 화살 12 + 빙결 1, 얼음 감옥 빙결 3, 깨뜨리기 18 (빙결 4 이상이면 +100% + 특성 +40% = 43)', () => {
  const ev = setup(['frostHunter']);
  ev('play("shatter", A, [E[0]])'); eq(ev('E[0].hp'), 982);
  ev('play("frostArrow", A, [E[1]]); play("iceJail", A, [E[1]])'); eq(ev('[E[1].hp, E[1].status.freeze]'), [988, 4]);
  ev('play("shatter", A, [E[1]])'); eq(ev('E[1].hp'), 988 - 43);
  ev('st.ap = 100; play("shatter", B, [E[1]])'); eq(ev('E[1].hp'), 945 - 36, '특성이 없으면 +100%만');
  ok(ev('text("shatter")').includes('빙결 4 이상이면 +100%'));
});

test('서리 술사: 냉기 화살 18 + 빙결 1, 혹한 = 그 적의 다음 턴 끝에 빙결이 줄지 않는다 (그다음 턴에는 준다). 눈보라 전원 9 + 빙결, 얼음 방패 18', () => {
  const ev = setup(['frostMage'], ['frostHunter']);
  ev('play("coldBolt", A, [E[0]])'); eq(ev('[E[0].hp, E[0].status.freeze]'), [982, 1]);
  ev('play("frostArrow", B, [E[1]])');
  ev('Status.turnEnd(st, "enemy")'); eq(ev('[E[0].status.freeze, E[1].status.freeze || 0]'), [1, 0], '혹한이 건 빙결만 남는다');
  ev('Status.turnEnd(st, "enemy")'); eq(ev('E[0].status.freeze || 0'), 0);
  ev('play("blizzard")'); eq(ev('E.map(function (e) { return [e.hp, e.status.freeze]; })'), [[973, 1], [979, 1], [991, 1]]);
  ev('play("iceShield", A, [B])'); eq(ev('B.shield'), 18);
});

test('망치 수도사: 흔들기 14 + 이번 턴 정수리 치기 비용 -10 (2번이면 -20), 정수리 치기 20 + 기절, 기절한 적에게 +30%, 다음 턴 비용은 원래대로. 수행 방어막 18 + 수호', () => {
  const ev = setup(['hammerMonk']);
  ev('var cs = give("crownStrike")');
  eq(ev('Combat.cost(st, cs)'), 30);
  ev('play("rattle", A, [E[0]])'); eq(ev('[E[0].hp, Combat.cost(st, cs)]'), [986, 20]);
  ev('play("rattle", A, [E[0]])'); eq(ev('Combat.cost(st, cs)'), 10);
  ev('var ap = st.ap; Combat.play(st, cs.uid, [E[0].uid])'); eq(ev('[ap - st.ap, E[0].hp, E[0].status.stun]'), [10, 952, 1]);
  ev('play("rattle", A, [E[0]])'); eq(ev('E[0].hp'), 952 - 18, '기절한 적 14 → 18');
  ev('Trait.turnEnd(st); var cs2 = give("crownStrike")'); eq(ev('Combat.cost(st, cs2)'), 30);
  ev('play("discipline", A, [A])'); eq(ev('[A.shield, A.status.ward]'), [18, 1]);
  eq(ev('text("rattle")'), '물리 피해 14, 이번 턴 정수리 치기 비용 -10');
});

test('벼락 기사: 전류 창 13 + 감전 1, 도체 = 감전 걸린 적을 치면 +1 (턴당 2번), 낙뢰 35 + 감전 2배 (5가 되면 기절 2턴), 도체 갑옷 16 + 반격', () => {
  const ev = setup(['thunderKnight']);
  ev('play("shockSpear", A, [E[0]])'); eq(ev('[E[0].hp, E[0].status.shock]'), [987, 1], '감전이 없던 적은 도체 없음');
  ev('E[1].status.shock = 1; play("shockSpear", A, [E[0]]); play("shockSpear", A, [E[1]])'); eq(ev('[E[0].status.shock, E[1].status.shock]'), [3, 3]);
  ev('E[2].status.shock = 1; var t3 = E[2]; t3.pos = 2; E[1].pos = 3;');
  ev('play("shockSpear", A, [t3])'); eq(ev('t3.status.shock'), 2, '이번 턴 도체 2번을 다 써서 카드의 1만');
  ev('Trait.turnEnd(st); t3.status.shock = 2; play("thunderbolt", A, [t3])'); eq(ev('[t3.hp, t3.status.shock || 0, t3.status.stun]'), [987 - 35, 0, 2], '2 → 도체 3 → 2배 6 (최대 5) → 기절 2턴');
  ev('st.ap = 100; play("conductArmor", A, [A])'); eq(ev('[A.shield, A.status.counter]'), [16, 1]);
});

test('공용 희귀 정수 시험 파티로 여러 시드 전투: 무작위로 써도 오류 없이 끝나고 카드가 사라지지 않는다, 상태 5종이 모두 걸린다', () => {
  const ev = load();
  const out = ev(`var seen = { win: 0, status: {}, total: [], size: 0 };
    for (var seed = 1; seed <= 30; seed++) {
      var S = DEV_SETUPS.rare1, st = Combat.begin({ seed: seed, allies: S.allies, enemies: S.enemies });
      seen.size = st.deck.length + st.hand.length;
      var r = Rng.make(seed * 17), guard = 0;
      while (!st.over && st.turn < 40 && guard++ < 2000) {
        if (st.pending) { Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st))); continue; }
        var can = st.hand.filter(function (c) { return !Combat.cannotPlay(st, c); });
        if (!can.length || Rng.next(r) < 0.1) { Combat.endTurn(st); continue; }
        var c = Rng.pick(r, can), picks = [];
        for (var i = 0; i < Combat.pickCount(st, c); i++) { var t = Combat.targets(st, c, picks).filter(function (id) { return picks.indexOf(id) < 0; }); picks.push(Rng.pick(r, t)); }
        if (!Combat.play(st, c.uid, picks.length ? picks : undefined)) throw new Error('못 씀 ' + c.id);
        st.enemies.forEach(function (e) { Object.keys(e.status).forEach(function (k) { seen.status[k] = 1; }); });
      }
      if (st.over === 'win') seen.win++;
      seen.total.push(st.deck.length + st.hand.length + st.discard.length + st.exile.length + (st.playing ? 1 : 0));
    } seen`);
  out.total.forEach(n => eq(n, out.size, '카드가 사라지거나 늘지 않는다'));
  ok(['poison', 'burn', 'shock', 'freeze', 'stun'].every(k => out.status[k]), JSON.stringify(out.status));
  ok(out.win > 0, '이기는 판이 있다');
});

test('화상 (조정): 턴마다 건 쪽 MAG × 0.4 (버림, 최소 1, 방어막 무시). 더 센 화상이 남고, 옮긴 화상은 피해도 그대로. 카드 글·상세에 턴당 피해', () => {
  const ev = setup(['flameMonk']);
  ev('A.mag = 25; Status.apply(st, E[0], "burn", 2, A); Status.apply(st, E[0], "burn", 1, B); E[0].shield = 50; var h = E[0].hp; Combat.endTurn(st)');
  eq(ev('[h - E[0].hp, E[0].burnDmg, E[0].shield]'), [10, 10, 0], 'MAG 25 × 0.4 = 10, 더 약한 화상(4)이 덮지 않는다');
  ev('Status.apply(st, E[1], "burn", 1); var h1 = E[1].hp; Combat.endTurn(st)'); eq(ev('h1 - E[1].hp'), 1, '건 쪽이 없으면 최소 1');
  ev('Status.apply(st, B, "burn", 2, A); Status.transfer(st, B, E[2], "burn")'); eq(ev('[E[2].status.burn, E[2].burnDmg, B.burnDmg]'), [2, 10, undefined]);
  eq(ev('TEXT.fx.status(2, { op: "status", key: "burn", n: 2 }, B)'), '화상 2턴 (턴마다 4)');
  eq(ev('GAME_ENEMIES.archer.mag'), 6);
});

test('방전 · 선택한 적의 선행 감전만 환급한다. 미리보기, 상한, 3강, 감전 없이 쓰기',()=>{
  const ev=setup();
  ev('EssUp.cards({key:"stormMage",lv:3}); E[1].status.shock=4;E[2].status.shock=1;var c=give("discharge~3");st.ap=20');
  eq(ev('var pr=Combat.preview(st,c.uid,[E[1].uid]);[st.ap,E[1].status.shock,E.map(t=>pr[t.uid].hp)]'),[20,4,[10,82,24]]); // 감전 4의 받는 피해 +25%까지 적용
  eq(ev('Combat.play(st,c.uid,E[1].uid);[st.ap,E.map(t=>t.status.shock||0)]'),[30,[0,0,0]]);
  eq(ev('E[0].status.shock=3;play("discharge",A,[E[2]]);[st.ap,E.map(t=>1000-t.hp)]'),[10,[56,92,34]]);
});

test('붉은 갑주 · 실제로 희생한 대원만 무료. 아군 전원에게 같은 기준, 다음 턴 초기화',()=>{
  const ev=setup();
  ev('var c=give("crimsonArmor"), b=give("crimsonArmor",B); Trait.afterSacrifice(st,A,0)');
  eq(ev('Combat.cost(st,c)'),20);
  eq(ev('play("bloodOath");[Combat.cost(st,c),Combat.cost(st,b)]'),[0,20]);
  eq(ev('st.ap=0; Combat.play(st,c.uid);[st.ap,A.shield,B.shield]'),[0,13,13]);
  eq(ev('Combat.startTurn(st);Combat.cost(st,give("crimsonArmor"))'),20);
});

test('방패 돌진과 밀치기 · 방어 카드를 쓴 사람만 무료. 2·3강, 다른 할인과 겹침, 턴 경계',()=>{
  const ev=setup();
  ev('EssUp.cards({key:"shieldKnight",lv:2});EssUp.cards({key:"shieldKnight",lv:3});var cards=["shieldCharge","shieldCharge~2","shieldCharge~3","shieldBash"].map(id=>give(id));');
  eq(ev('play("basicDefense",B,[A]);cards.map(c=>Combat.cost(st,c))'),[20,20,20,20]);
  eq(ev('play("basicDefense",A,[B]);st.nextCut=10;cards.map(c=>Combat.cost(st,c))'),[0,0,0,0]);
  eq(ev('st.ap=0;cards.map(c=>Combat.play(st,c.uid,E[0].uid))'),[true,true,true,true]);
  eq(ev('Combat.startTurn(st);cards.map(c=>Combat.cost(st,c))'),[20,20,20,20]);
});
