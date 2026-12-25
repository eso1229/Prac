// 5막 4단계. 껍질, 왕관, 의식, 거래는 실제 턴 경계를 통과시켜 확인한다.
'use strict';
const {load,test,eq,ok}=require('../lib');
function second(i,j,n=4){
  const ev=load();
  ev(`var st=Combat.begin({seed:1,allies:Array.from({length:${n}},(_,i)=>({key:'a'+i,hp:10000,atk:100})),
      bosses:["ashBride","heresyJudge",BOSS_POOL[3][${i}],BOSS_POOL[4][${j}]],
      enemies:[{key:"lateKing",hp:2000,atk:100,mag:100}]}),
      u=King.get(st),A=st.allies;
    function end(){Combat.endTurn(st)}
    function hit(t,n=100){Combat.damage(st,A[0],t,n,"phys")}
    function extras(){return Mon.summonsOf(st,u)}
    function reflect(){u.king.number=1; st.playing={uid:997,owner:A[0].uid};st.turnPlays=1;KingSide.play(st,u,st.playing)}
    function deal(){return KingSide.take(st)}
    function finish(){st.playing=null;KingSide.allyEnd(st,u)}
    hit(u,700);end();var k=u.king,x=extras()[0];`);
  return ev;
}
test('왕 · 얼음 왕관. 왕관만 껍질 3겹, 왕 보호는 다음 적 턴 끝까지',()=>{
  const ev=second(0,0);
  eq(ev('[x.hp,x.status.iceShell,!!u.status.iceShell,King.damagePct(u,{})]'),[220,3,false,-50]);
  eq(ev('hit(x);[x.hp,x.status.iceShell]'),[170,2]);
  eq(ev('end();[x.hp,King.damagePct(u,{}),extras().length]'),[0,0,0]);
});
test('왕 · 언 그릇. 세 번 치면 체력 손실이 작아도 중단, 실패하면 한 턴 묻힘',()=>{
  const ev=second(0,1);
  eq(ev('hit(u,2);hit(u,2);KingSide.remaining(u)'),1);
  eq(ev('hit(u,2);end();[!!k.rite,A.some(a=>a.status.buried)]'),[false,false]);
  const miss=second(0,1);
  eq(miss('var v=BattleState.unitById(st,k.rite.target);end();[v.status.buried,A.some(a=>a.hp<6001)]'),[1,true]);
  ok(miss('end();!v.status.buried'));
  ok(second(0,1,1)('!k.rite'));
});
test('왕 · 얼음 속의 신하. 두 신하의 체력과 공격력은 왕을 따르고 한 명이 죽으면 왕의 껍질 해제',()=>{
  const ev=second(0,2);
  eq(ev('[u.status.iceShell,extras().map(t=>[t.hp,t.atk,t.status.iceShell])]'),[1,[[120,9,1],[120,9,1]]]);
  eq(ev('hit(x,300);[!!u.status.iceShell,extras().length]'),[false,1]);
});
test('왕 · 비친 왕관. 왕관 피해 제외, 왕의 여러 타격은 합산, 방어막으로 막는다',()=>{
  const ev=second(1,0);
  ok(ev('KING.mirror.includes(k.number)'));
  eq(ev('reflect();hit(x,180);hit(u,41);hit(u,19);A[0].shield=20;var hp=A[0].hp;finish();hp-A[0].hp'),40);
});
test('왕 · 거울 속의 그릇. 방어막을 제외한 실제 손실의 두 배, 의식은 턴 끝에만 판정',()=>{
  const ev=second(1,1);
  eq(ev('reflect();u.shield=20;hit(u,90);KingSide.remaining(u)'),20);
  ok(ev('hit(u,10);!!k.rite'));
  ok(ev('finish();!k.rite'));
});
test('왕 · 늘어선 얼굴. 적별 합계의 최댓값을 돌려주며 신하가 없으면 비치지 않는다',()=>{
  const ev=second(1,2);
  eq(ev('reflect();hit(x,50);hit(u,80);var hp=A[0].hp;finish();hp-A[0].hp'),80);
  eq(ev('extras().forEach(t=>hit(t,200));end();[k.number,extras().length]'),[0,0]);
});
test('왕 · 저당 잡힌 왕관. 왕관이 사라지고 두 턴 뒤 방어막, 중복 거래 차단',()=>{
  const ev=second(2,0);
  eq(ev('[deal(),deal(),x.hp,k.due,st.turn]'),[true,false,0,4,2]);
  eq(ev('end();var shield=u.shield;end();[shield,u.shield,!!k.due]'),[0,200,false]);
});
test('왕 · 몸을 담보로. 의식은 즉시 끝나고 세 턴 뒤 행동력 차감',()=>{
  const ev=second(2,1);
  eq(ev('[deal(),!!k.rite,k.due]'),[true,false,5]);
  eq(ev('end();end();st.ap=100;end();[st.ap,!!k.due]'),[80,false]);
  ok(second(2,1,1)('!KingSide.offer(st)'));
});
test('왕 · 삯꾼. 신하 하나를 보내고 두 턴 뒤 빈 칸에 한 명만 돌아온다',()=>{
  const ev=second(2,2);
  eq(ev('deal();extras().length'),1);
  eq(ev('end();end();[extras().length,!!extras()[1].intent]'),[2,true]);
});
test('왕 · 2페이즈 홀짝과 곁 순서는 별개, 3페이즈는 거래·소환·의식·껍질 정리와 두 행동 강화',()=>{
  const ev=second(2,2);
  eq(ev('[u.intent.act,u.intent2.act]'),['kingSweep','kingSoot']);
  eq(ev('deal();end();[u.intent.act,u.intent2.act]'),['kingSlash','kingStab']);
  eq(ev('hit(u,700);[u.phase,!!u.king.due,extras().length,u.intent.act,u.intent2.act]'),[2,false,0,'kingLeak','kingEmpty']);
  eq(ev('function rates(){return Combat.acts(u).map(a=>Math.round(a.fx[0].k*1000))};rates()'),[448,896]);
  eq(ev('end();rates()'),[496,992]);
  eq(second(0,1)('Combat.damage(st,null,u,700,"phys",true);[!!u.king.rite,!!u.status.iceShell]'),[false,false]);
});
test('왕 · 유품은 하나마다 최대 체력 4% 차감. 정식 원정은 5막까지',()=>{
  const ev=load();
  eq(ev('var s=Combat.begin({seed:4,allies:[{key:"a"}],enemies:[{key:"lateKing"}],keepsakeCount:4});[s.enemies[0].maxHp,s.enemies[0].hp,MAP_CONFIG.acts]'),[504,504,5]);
});
test('왕 · 적 턴에 문턱을 넘을 때. 지속 피해면 새 페이즈의 ①부터 행동하고, 행동 중 반격이면 남은 행동을 버린다',()=>{
  const at=(hp,prep)=>{
    const ev=second(0,0);
    ev(`var log=()=>Events.take(st).filter(e=>e.type==="enemy_act"||e.type==="phase").map(e=>e.act||e.type);
      st=Combat.begin({seed:3,bosses:["funeralBell","heresyJudge","frozenColossus","mergedCrowd"],allies:Array.from({length:4},(_,i)=>({key:'a'+i,hp:3000,atk:100})),enemies:[{key:"lateKing",hp:4000,atk:50,mag:50}]});
      u=King.get(st);${prep};u.hp=${hp};log();end()`);
    return ev('[log(),u.phase,u.phase===2?u.king.turns:u.king.step]');
  };
  eq(at(2610,'u.status.poison=60'),[['phase','kingSlash','kingSide'],1,2]);
  eq(at(2610,'st.allies.forEach(a=>a.status.counter=3)'),[['kingBind','phase'],1,1]);
  eq(at(1205,'Combat.damage(st,null,u,1440,"phys",true);st.allies.forEach(a=>a.status.counter=3)'),[['kingSlash','phase'],2,1]);
});
test('왕 · 진짜 카드로 비침. 그 순서의 카드만 쓴 대원에게 돌아온다',()=>{
  const ev=second(1,1);
  eq(ev(`u.king.number=2;var from=[];
    for(let i=0;i<3;i++){const c={uid:st.nextUid++,id:"devStab",owner:A[i].uid};st.hand.push(c);st.ap=100;const h=u.hp;Combat.play(st,c.uid,[u.uid]);from.push(h-u.hp)}
    var hp=A.map(a=>a.hp);KingSide.allyEnd(st,u);A.map((a,i)=>hp[i]-a.hp).join()===[0,from[1],0,0].join()&&from[1]>0`),true);
});
test('왕 · 보스 81조합 모두 저장 복사와 실제 전투 완주',()=>{
  const ev=load();
  eq(ev(`var count=0, names=[new Set(),new Set()];
    for(const a of BOSS_POOL[1])for(const b of BOSS_POOL[2])for(const c of BOSS_POOL[3])for(const d of BOSS_POOL[4]){
      let s=Combat.begin({...DEV_SETUPS.court, seed:count+1, bosses:[a,b,c,d],
        allies:DEV_SETUPS.court.allies.map(x=>({...x,hp:x.hp*2})), // 난이도가 아니라 흐름을 보는 시험: 막 보정이 올라도 2페이즈까지 가게
        enemies:[Run.scaled("lateKing",5,"boss")],scale:Run.scale(5,"boss")});
      for(let j=0;j<500 && !s.over;j++){
        s=JSON.parse(JSON.stringify(s));
        const u=King.get(s);
        if (u.phase<2) names[u.phase].add(King.pair(u)[0]);
        if(s.pending){Piles.choose(s,s.pending.options.slice(0,Piles.chooseCount(s)));continue}
        if(KingSide.offer(s)) KingSide.take(s);
        const cards=s.hand.filter(x=>!Combat.cannotPlay(s,x));
        const card=cards.find(x=>Combat.data(x).type==="attack")||cards[0];
        if(!card){Combat.endTurn(s);continue}
        const picks=[];
        for(let i=0;i<Combat.pickCount(s,card);i++) picks.push(Combat.targets(s,card,picks).find(id=>!picks.includes(id)));
        if(!Combat.play(s,card.uid,picks)) throw Error([a,b,c,d,card.id]);
        Events.take(s);
      }
      if(!s.over)throw Error([a,b,c,d]);
      count++;
    }
    [count,names[0].size,names[1].size]`),[81,9,9]);
});
