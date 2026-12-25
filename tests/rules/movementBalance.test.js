// 이동 밸런스. 공개된 범위 연계와 개인을 따라가는 예고를 구별한다.
'use strict';
const { load, test, eq, ok } = require('../lib');

function battle(keys) {
  const ev = load();
  ev(`var st = Combat.begin({seed: 7, allies: ['가','나','다','라'].map(key => ({key, name:key})),
    enemies: ${JSON.stringify(keys)}.map(key => ({key})), deck: []});
    var A = st.allies, E = st.enemies; st.ap = 100;
    function card(id) { const c = {uid:st.nextUid++, id, owner:A[0].uid}; st.hand.push(c); return c; }
    function act(id, i) { E[0].intent = {act:id, target:A[i].uid}; Combat.enemyActOne(st, E[0]); }
    function follow() { E[0].intent = Combat.pickIntent(st, E[0]); return E[0].intent.act; }
    function preview(c, u) { return Combat.preview(st, c.uid, [u.uid])[u.uid].move; }`);
  return ev;
}

test('당기기 두 장은 15. 맨 앞을 골라도 할인이 없고 한 칸만 당겨져도 이동에 성공한다', () => {
  const ev = battle(['graveKeeper', 'archer']);
  ev('var c = card("chainPull"), w = card("chainWhip")');
  eq(ev('[Combat.cost(st,c), Combat.cost(st,w), preview(c,E[0]).to]'), [15,15,1]);
  ev('Combat.play(st,c.uid,[E[0].uid]); Combat.play(st,w.uid,[E[1].uid])');
  eq(ev('[st.ap,E[1].pos,Mon.willHide(st,E[1])]'), [70,1,true]);
});

test('당길 대상이 없을 때는 10. 빙판길, 도발, 단독 보스와 추가 할인도 반영한다', () => {
  const ev = battle(['cryptKnight', 'archer']);
  ev('var c = card("chainPull"); st.terrain = ["iceRoad"]');
  eq(ev('[Combat.cost(st,c),preview(c,E[1]).to]'), [10,2]);
  ev('st.terrain = []; E[0].status.taunt = 1');
  eq(ev('Combat.cost(st,c)'), 10);
  eq(ev('st.nextCut=20;Combat.cost(st,c)'), 0);
  for (const key of ['funeralBell','frozenColossus','executioner']) {
    const boss = battle([key]);
    eq(boss('var c=card("chainWhip"); [Combat.cost(st,c),preview(c,E[0]).to]'), [10,1]);
    eq(boss('Combat.play(st,c.uid,[E[0].uid]); st.ap'), 90);
  }
});

test('당기기 미리보기는 호위 해제와 위력 감소를 보여 주며 원본과 난수를 보존한다', () => {
  const ev = battle(['cryptKnight','cursedXbow']);
  ev('var c=card("chainPull"), old=JSON.stringify(st), m=preview(c,E[1])');
  eq(ev('old===JSON.stringify(st)'), true);
  eq(ev('[m.from,m.to,m.changes.map(x=>x.key)]'), [2,1,['guard','weak']]);
  eq(ev('Combat.play(st,c.uid,[E[1].uid]); [E[1].pos,Mon.guardOf(st,E[1]),Mon.displaced(E[1])]'), [1,null,30]);
});

test('3·4막의 밀기 한 번으로 앞뒤 두 적의 위력이 줄고 다음 아군 턴에는 복구된다', () => {
  for (const pair of [['frostWarden','icicleThrower'], ['crestKnight','mutePreacher'], ['crestKnight','censerBearer']]) {
    const ev = battle(pair);
    ev('var c=card("shieldBash"); Combat.play(st,c.uid,[E[0].uid])');
    eq(ev('E.map(Mon.displaced)'), [30,30]);
    eq(ev('Mon.allyTurnStart(st); E.map(Mon.displaced)'), [0,0]);
  }
  const ev = battle(['graveKeeper','icicleThrower']);
  ev('var shot=Combat.act(E[1],"icicle").fx[0]; function dmg(){return Fx.calc(E[1],A[0],shot)}');
  eq(ev('[dmg(),Pos.shift(st,E[1],-1,1),dmg(),Pos.shift(st,E[1],1,1),dmg()]'), [15,1,10,1,15]);
  eq(ev('Mon.allyTurnStart(st); E[0].hp=0; Pos.fill(st,"enemy"); dmg()'),15);
});

test('얼음 세공사와 혀 없는 설교자는 1열에서 받는 피해가 20% 늘고 행동은 유지된다', () => {
  for (const key of ['iceCarver','mutePreacher']) {
    const ev = battle(['graveKeeper', key]);
    ev('var old=E[1].intent, basic=GAME_CARDS.basicAttack.fx[0]; function hit(){return Fx.calc(A[0],E[1],basic)}');
    eq(ev('[hit(),Pos.shift(st,E[1],-1,2),hit(),old===E[1].intent]'), [10,1,12,true]);
  }
});

test('사슬과 창은 실제 이동에 성공해야 다음 턴 범위를 예고한다. 재배치 후 맞는 대원이 바뀐다', () => {
  for (const [key,id,i,next,zone] of [['executioner','chain',2,'axeSweep',[2,0]], ['skelSpear','trip',1,'rearVolley',[3,1]]]) {
    const ev = battle([key]);
    ev(`act("${id}",${i})`);
    eq(ev('follow()'),next);
    eq(ev('Combat.act(E[0],E[0].intent.act).fx[0].k'), key === 'executioner' ? 0.5 : 0.85);
    eq(ev('Array.from(Combat.zones(st), uid=>A.findIndex(u=>u.uid===uid))'),zone);
    ev('st.terrain=["dark"]');
    eq(ev('Combat.zones(st).size'),0);
    ev('st.terrain=[]; var out=A.find(u=>!Combat.zones(st).has(u.uid)), inside=A.find(u=>Combat.zones(st).has(u.uid)), c=card("formation")');
    ok(ev('Combat.preview(st,c.uid,[inside.uid,out.uid])[inside.uid].move.changes.some(x=>x.key==="zone"&&!x.on)'));
    ev('Pos.swap(st,out,inside); var hp=inside.hp; Combat.enemyActOne(st,E[0])');
    eq(ev('inside.hp===hp && out.hp<out.maxHp'),true);
    const blocked=battle([key]);
    eq(blocked(`st.terrain=["iceRoad"];act("${id}",${i});E[0].nextAct`),null);
  }
});

test('절제는 일회성 할인 뒤 실제 비용 합 39·40·41과 비용 0의 예고대로 판정한다', () => {
  for (const total of [39, 40, 41]) {
    const ev = battle(['ashBride']);
    ev(`E[0].vows=['temper']; E[0].vowTurn.cost=${total-5}; st.nextCut=5; var c=card("basicDefense")`);
    eq(ev('[Combat.cost(st,c),Vow.breaks(st,c)]'), [5,total>40]);
    ok(ev('Combat.play(st,c.uid,[A[0].uid])'));
    eq(ev('[st.ap,E[0].vowTurn.cost,E[0].vowTurn.broke]'), [95,total,total>40?1:0]);
  }
  const ev = battle(['ashBride']);
  ev('E[0].vows=["temper"]; E[0].vowTurn.cost=40;var c=card("basicDefense"), free=card("seizeChance")');
  ok(ev('Combat.play(st,free.uid)'));
  eq(ev('[Combat.cost(st,c),Vow.breaks(st,c)]'), [0,false]);
  ok(ev('Combat.play(st,c.uid,[A[0].uid])'));
  eq(ev('[st.ap,E[0].vowTurn.cost,E[0].vowTurn.broke,A[0].hp]'), [100,40,0,100]);
});

test('선회로 자리를 바꾸면 순종 경고와 벌이 모두 적용된다', () => {
  const ev = battle(['ashBride']);
  ev('E[0].vows=["obey"]; var c=card("rdWheel")');
  ok(ev('Vow.breaks(st,c)'));
  ok(ev('Combat.play(st,c.uid)'));
  eq(ev('[A[0].pos,E[0].vowTurn.broke]'), [4,1]);
});

test('줄자 던지기 진흙 비용, 방향별 예고와 실행, 빙판길·끝 칸·처치', () => {
  for (const dir of ['push','pull']) {
    const ev = battle(['graveKeeper','archer','ghoul']);
    ev('st.terrain=["mud"]; var c=card("tapeThrow")');
    eq(ev('[Combat.cost(st,c),Vow.movesAllies(st,c)]'), [25,false]);
    eq(ev('var p=Combat.preview(st,c.uid,[E[1].uid])[E[1].uid];[p.chooseDirection,!!p.move]'), [true,false]);
    ok(ev('Combat.play(st,c.uid,[E[1].uid])'));
    eq(ev('var before=JSON.stringify(st); [st.ap,Pos.direction(st,"push").to,Pos.direction(st,"pull").to]'), [75,3,1]);
    ok(ev('Pos.direction(st,"pull").changes.some(x=>x.key==="hide"&&x.on)'));
    ok(ev('before===JSON.stringify(st)'));
    ok(ev('Piles.choose(st,["'+dir+'"])'));
    eq(ev('E[1].pos'),dir==='pull'?1:3);
  }
  const ev=battle(['graveKeeper','archer']);
  ev('var c=card("tapeThrow"); Combat.play(st,c.uid,[E[0].uid])');
  eq(ev('Pos.direction(st,"pull").to'),1);
  eq(ev('st.terrain=["iceRoad"];Pos.direction(st,"push").to'),1);
  ev('Piles.choose(st,["pull"]);E[1].hp=1;var k=card("tapeThrow")');
  eq(ev('Combat.play(st,k.uid,[E[1].uid]);[E[1].hp,!!st.pending]'),[0,false]);
});

test('아군 이동 8종과 적 이동 13종의 진흙 비용과 순종 대상을 구분한다', () => {
  const ev=battle(['ashBride','archer','ghoul']);
  ev('E[0].vows=["obey"]');
  for (const [allies, ids] of [
    [true, ['rdWheel','cdTempo','fallBack','dash','lendShoulder','formation','shortcut','freeStep']],
    [false, ['shieldBash','spTrip','cmCharge','spearThrust','chainPull','digSwing','chainHook','kick','bodySlam','throwNet','chainWhip','tapeThrow','gbHook']]
  ]) {
    for (const id of ids) {
      eq(ev(`var c=card("${id}"); st.terrain=[]; var cost=Combat.cost(st,c); st.terrain=["mud"];
        [Combat.cost(st,c)-cost,Vow.breaks(st,c)]`), [10,allies], id);
    }
  }
});
