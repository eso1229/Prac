// 해 뜨지 않는 궁정 1단계. 실제 카드 사용과 턴 경계를 포함한다.
'use strict';
const { load, test, eq, ok } = require('../lib');

function setup(keys, size = 4) {
  const ev = load();
  ev(`var st = Combat.begin({seed: 5, allies: Array.from({length: ${size}}, (_,i) => ({ key: 'a'+i, hp: 500, atk: 10, mag: 10 })),
        enemies: ${JSON.stringify(keys)}.map(key => ({key, hp: 1000, maxHp: 1000})) });
      var A = st.allies, E = st.enemies, u = E[0], v = E[1];
      function act(e, act) { e.intent = {act}; Combat.enemyAct(st, e); }
      function hit(i, t=u, id="devStab") {
        const c = {uid:st.nextUid++, id, owner:A[i].uid}; st.hand.push(c); st.ap=100;
        if (!Combat.play(st, c.uid, Combat.needsTarget(st,c) ? [t.uid] : [])) throw Error("사용 실패 " + id);
      }`);
  return ev;
}

for (const n of [1, 2, 3, 4]) test('5막 위세 · ' + n + '명, 같은 대원 중복 제외와 피해 적용 시점, 행동 취소와 복귀', () => {
  const ev = setup(['redGuard'], n);
  ev('u.status.stunGuard=3; hit(0)');
  if (n > 1) {
    ev('hit(0)');
    eq(ev('Court.left(st,u)'), n - 1);
    ev('for(let i=1;i<A.length;i++)hit(i)');
  }
  eq(ev('[u.hp, u.kneelUntil, u.intent, !!u.status.stun]'), [1000 - 15 * (n === 1 ? n : n + 1), 2, null, false]);
  ev('Combat.endTurn(st);hit(0)');
  eq(ev('[A[0].hp,u.hp,u.touchedBy.length]'), [500, 1000 - 15 * (n === 1 ? n : n + 1) - 21, 0]);
  ev('Combat.endTurn(st)');
  eq(ev('[st.turn, !!u.kneelUntil,Court.left(st,u),st.events.filter(e=>e.type==="enemy_act").length]'), [3,false,n,1]);
});
test('5막 위세 · 대상 선택 디버프, 전체 카드, 대원 사망 뒤 다음 카드로 다시 판정', () => {
  const ev = setup(['tornHerald','fireCook'], 3);
  ev(`GAME_CARDS.curseTest={cost:1,type:'skill',target:'enemyAny',fx:[{op:'status',key:'weak',n:1}]};
      hit(0,u,'curseTest');hit(1,u,'devStorm');Combat.damage(st,null,A[2],A[2].hp,'phys',true)`);
  eq(ev('[u.touchedBy.length,v.touchedBy.length,!!u.kneelUntil]'), [2,1,false]);
  ok(ev('hit(0); !!u.kneelUntil'));
});
test('5막 위세 · 무작위 연타는 실제로 맞은 적만 센다. 효과 선택이 끝나기 전에는 꿇지 않는다', () => {
  const ev=setup(['fireCook','ashMaid','hornedServant']);
  ev(`GAME_CARDS.fanTest={cost:1,type:'attack',target:'enemyAll',fx:[{op:'dmg',stat:'atk',k:1,randomHits:2}]};
      hit(0,u,'fanTest')`);
  ok(ev('E.every(t => t.touchedBy.length === +(t.hp<1000))'));
  const one=setup(['redGuard'],1);
  one(`GAME_CARDS.waitTest={cost:1,type:'attack',target:'enemyAny',fx:[{op:'dmg',stat:'atk',k:1},{op:'discard',n:1},{op:'dmg',stat:'atk',k:1}]};
       hit(0,u,'waitTest')`);
  eq(one('[!!st.pending,!!u.kneelUntil,u.hp]'),[true,false,990]);
  eq(one('Piles.choose(st,[st.pending.options[0]]); [!!u.kneelUntil,u.hp]'),[true,980]);
});
test('5막 시종 · 체력이 많이 남은 악마부터 일으킨 후 자신도 행동. 사라진 행동은 돌아오지 않는다', () => {
  const ev=setup(['hornedServant','ashMaid','redGuard'],1);
  ev('hit(0,u,"devStorm"); Court.rise(st,u); v.hp=200;act(u,"hornButt");Combat.enemyAct(st,E[2])');
  eq(ev('[!!v.kneelUntil,!!E[2].kneelUntil,Court.left(st,E[2]),st.events.filter(e=>e.type==="enemy_act").length]'),[true,false,1,1]);
});
test('5막 근위 · 앞 근위 한 명만 방어막으로 대신 받는다. 위세·중독·다른 근위 제외', () => {
  const ev=setup(['redGuard','redGuard','hornedServant']);
  ev('u.shield=10;hit(0,E[2],"devWeak");Combat.damage(st,null,E[2],30,"poison",true)');
  eq(ev('[u.shield,u.touchedBy.length,v.hp,E[2].hp]'),[9,0,1000,966]);
  eq(ev('hit(0); [v.hp,u.touchedBy.length]'),[1000,1]);
  eq(ev('u.kneelUntil=2; v.kneelUntil=2; hit(0,E[2],"devWeak");E[2].hp'),961);
});
test('5막 그을음과 하녀 · 뽑은 뒤 최대 2장, 보존·사용은 안전, 남은 카드는 재, 체력 하한과 피해 상한', () => {
  const ev=setup(['ashMaid','laughingJester']);
  ev('act(u,"tipStove");act(v,"confetti");Combat.endTurn(st);var marked=st.hand.filter(c=>Court.isMarked(st,c))');
  eq(ev('marked.length'),2);
  ev('marked[0].retain=true; var o=BattleState.unitById(st,marked[1].owner); o.shield=80;o.hp=4;Court.handEnd(st)');
  eq(ev('[st.hand.includes(marked[0]),st.exile.includes(marked[1]),o.hp,o.shield,u.ashPct]'),[true,true,1,80,15]);
  ev('o.hp=500;for(let i=0;i<7;i++){st.hand.push({uid:st.nextUid++,id:"basicAttack",owner:o.uid,sootTurn:st.turn}); Court.handEnd(st)}');
  eq(ev('[u.ashPct,o.hp]'),[90,325]);
  eq(ev('var c={uid:st.nextUid++,id:"devStab",owner:o.uid,sootTurn:st.turn};st.hand.push(c);Combat.play(st,c.uid,[u.uid]);Court.handEnd(st);[st.discard.includes(c),!!c.sootTurn,o.hp]'),[true,false,325]);
});
test('5막 광대 · 서로 다른 예고 둘, 둘째 대원에 드러나며 실제 행동은 하나만', () => {
  const ev=setup(['laughingJester']);
  ok(ev('u.mask.length===2 && u.mask[0].act!==u.mask[1].act && u.mask.some(x=>x.act===u.intent.act) && !st.events.some(e=>e.type==="intent")'));
  eq(ev('var real=u.intent.act; hit(0);hit(0);!!u.mask'),true);
  eq(ev('hit(1);[!!u.mask,u.intent.act===real]'),[false,true]);
  eq(ev('Combat.enemyAct(st,u);st.events.filter(e=>e.type==="enemy_act").map(e=>e.act)'),[ev('real')]);
});
test('5막 재무관 · 5씩 세고 녹봉에는 유지, 공격 후 초기화. 거두기는 겹치지 않는다', () => {
  const ev=setup(['courtTreasurer','courtTreasurer']);
  eq(ev('st.ap=14;Court.allyEnd(st);act(u,"payroll");u.tally'),30);
  eq(ev('st.ap=100;Court.allyEnd(st);u.tally'),90);
  eq(ev('act(u,"levy");act(v,"levy");st.ap=0;Combat.startTurn(st);[u.tally,v.tally,st.ap]'),[0,0,35]);
  eq(ev('st.ap=0;Combat.startTurn(st);st.ap'),40);
});
test('5막 전령 · 체력 비율, 회복 뒤 대상과 행동 교체, 도발 우선', () => {
  const ev=setup(['tornHerald']);
  eq(ev('A[0].maxHp=100;A[0].hp=80;A[2].hp=250;act(u,"heraldDive");A[2].hp'),228);
  eq(ev('A[2].hp=500;act(u,"heraldDive");A[0].hp'),65);
  eq(ev('A[1].status.taunt=1;act(u,"badNews");A[1].status.brand'),1);
});
test('5막 요리사 · 지속 피해 전에 종류별로 먹고 셋이면 쉰다. 무릎 꿇으면 먹지 못한다', () => {
  const ev=setup(['fireCook','ashMaid']);
  ev('u.hp=400;u.status.poison=30;v.status.poison=10;v.status.burn=2;v.intent=null;Combat.enemyTurn(st)');
  eq(ev('[u.hp,v.hp,!!v.status.burn,!!u.status.poison,st.events.some(e=>e.type==="enemy_act")]'),[580,1000,false,false,false]);
  eq(ev('u.kneelUntil=2;v.status.poison=6;Combat.enemyTurn(st);v.hp'),994);
});
test('5막 조각가 · 빈 자리에 첫 행동만 쓰는 인형 하나, 위세 없음, 화상 즉시 소멸', () => {
  const ev=setup(['hornedServant','tornHerald','waxSculptor']);
  ev('Combat.damage(st,null,u,1000,"phys",true);act(E[2],"pourWax");var x=BattleState.unitAt(st,"enemy",1)');
  eq(ev('[x.key,x.hp,!!x.authority,Combat.acts(x).length,A.every(a=>a.hp===500)]'),['waxDoll',300,false,1,true]);
  eq(ev('act(x,"hornButt");500-Math.min(...A.map(a=>a.hp))'),9);
  eq(ev('x.shield=100;Status.apply(st,x,"burn",1,A[0]);[x.hp,!!E[2].mold]'),[0,false]);
  eq(ev('Combat.chooseIntents(st);act(E[2],"pourWax");E.length'),4);
});
test('5막 일반 조합 15개 · 4막 원정 유지, 보정, 도감, 저장 복사 및 자동 전투 완주', () => {
  const ev=load();
  eq(ev('var pools=GAME_ENCOUNTERS[5];[MAP_CONFIG.acts,pools.first.length,pools.two.length,pools.three.length,ENEMY_SCALE.act[5]]'),
    [4,3,5,7,{hp:6.2,atk:8.5,kind:{boss:{hp:1.2,atk:1.35}}}]);
  eq(ev(`var combos=pools.first.concat(pools.two,pools.three);
    var foes=[...new Set(combos.flatMap(c=>c.enemies))];foes.length`),8);
  ok(ev('Codex.groups("enemy").some(g=>g.keys.length===8 && foes.every(k=>g.keys.includes(k)))'));
  eq(ev(`combos.map((c,i)=>{
    let s=Combat.begin({ ...DEV_SETUPS.court, seed: i+1, enemies:c.enemies.map(k=>Run.scaled(k,5,"battle")), scale:Run.scale(5,"battle") });
    for(let j=0;j<500 && !s.over;j++){
      s=JSON.parse(JSON.stringify(s));
      if(s.pending){ Piles.choose(s,s.pending.options.slice(0,Piles.chooseCount(s)));continue; }
      let card=s.hand.find(c=>!Combat.cannotPlay(s,c) && Combat.data(c).type==="attack") || s.hand.find(c=>!Combat.cannotPlay(s,c));
      if(!card){Combat.endTurn(s);continue;}
      let picks=[];
      for(let i=0;i<Combat.pickCount(s,card);i++) picks.push(Combat.targets(s,card,picks).find(id=>!picks.includes(id)));
      if(!Combat.play(s,card.uid,picks)) throw Error(c.id);
      Events.take(s);
    }
    return s.over ? null : c.name;
  }).filter(Boolean)`),[]);
});
