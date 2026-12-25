'use strict';
const {load,test,ok,eq}=require('../lib');
function setup(count=4) {
  const ev=load();
  ev("Object.assign(GAME_ENEMIES.kingWearer,{hp:800,atk:49,mag:49})"); // 규칙 시험용으로 묶어 둔 값. 난이도를 고쳐도 시험이 바뀌지 않는다
  ev(`var s=Combat.begin({seed:7,allies:Array.from({length:${count}},(_,i)=>({key:"a"+i,hp:1000,atk:100})),
    enemies:[{key:"kingWearer"}]}),u=s.enemies[0],w=s.wearer,[a,b,c,d]=s.allies;
    function end(){Combat.endTurn(s)}
    function play(x,id="basicDefense"){
      const t={id,owner:x.uid,temp:true,uid:s.nextUid++};
      s.hand.push(t);s.ap=100;
      return Combat.play(s,t.uid,[id==="basicDefense"?x.uid:u.uid]);
    }
    function locked(x){return Combat.cannotPlay(s,{id:"basicAttack",owner:x.uid})===TEXT.wearer.lock}
    function hit(x,n){Combat.damage(s,null,x,n,"phys",true)}
    function take(){end();w.want="basicAttack";end()}
    function plan(){return Wearer.plan(s)}
    function use(i){return Wearer.use(s,i)}`);
  return ev;
}
test('눈길 · 사용이 가장 적은 앞 칸, 직전 대상과 빼앗긴 몸 제외. 도발은 공격만 바꾼다',()=>{
  const e=setup();
  ok(e('play(a);end();w.aim===b.uid'));
  ok(e('b.status.taunt=1;w.want="arrowRain";plan().targets.length===3 && !plan().targets.includes(b)'));
  ok(e('d.status.taunt=1;w.want="basicAttack";plan().targets[0]===d && w.aim===b.uid'));
  ok(e('w.last=c.uid;w.host=a.uid;w.plays[b.uid]=2;Wearer.mark(s);w.aim===d.uid'));
  ok(e('hit(d,d.hp);!w.aim'));
  ok(e('hit(a,a.hp);!w.host && !u.hungry'));
});
test('버티기 · 임시 카드 두 장이면 2턴 잠기고 세 장이면 할퀴기와 굶주림',()=>{
  const e=setup();
  ok(e('end();play(a)&&play(a)&&!Wearer.resist(w)'));
  eq(e('end();[locked(a),w.turns,locked(b)]'),[true,2,false]);
  ok(e('s.hand.push({owner:a.uid,id:"basicAttack"});Court.addSoot(s,9);Court.mark(s);!s.hand.at(-1).sootTurn'));
  eq(e('end();var left=w.turns;end();[left,locked(a),plan().name]'),[1,false,'ash']);
  const f=setup();
  ok(f('end();play(a)&&play(a)&&play(a)&&Wearer.resist(w)&&!use(2)'));
  eq(f('[plan().name,plan().targets.length]'),['claw',2]);
  eq(f('end();[w.host,u.hungry,u.hp]'),[null,true,760]);
  ok(f('end();!u.hungry && w.aim===b.uid'));
});
test('빌린 손 · 비용 구간과 공격 종류, 강화 전 카드, 저주·임시 카드 제외, 빈 덱',()=>{
  const e=setup();
  for(const [i,cost] of [0,10,20,30,50].entries()){
    const j=Math.min(i,3);
    e('GAME_CARDS.test={type:"attack",cost:'+cost+',target:"enemy",fx:[{op:"dmg",kind:"mag"}]}');
    eq(e('var h=Wearer.hand("test");[h.k,h.mag]'),[[.9,1.2,1.5,1.8][j],true]);
    eq(e('GAME_CARDS.test.target="enemyAll";Wearer.hand("test").k'),[.45,.6,.75,.9][j]);
    eq(e('GAME_CARDS.test.type="defense";Wearer.hand("test")'),{k:.5,shield:[.03,.06,.09,.12][j]});
    eq(e('GAME_CARDS.test.type="skill";Wearer.hand("test")'),{k:.45,mag:true,all:true,soot:2});
  }
  eq(e('s.deck=[];s.discard=[];s.hand=[{owner:a.uid,id:"basicAttack",temp:true},{owner:a.uid,id:"sinCharge",sin:true}];Wearer.hand(Wearer.borrow(s,a.uid)).k'),.9);
  eq(e('GAME_CARDS.test.base="basicDefense";s.discard.push({owner:a.uid,id:"test"});Wearer.borrow(s,a.uid)'),'basicDefense');
});
test('피해 나누기 · 방어막과 턴 상한, 지속 피해 제외. 보스의 한 방은 방어막보다 먼저 75% 제한',()=>{
  const e=setup();
  ok(e('take();a.shield=100;play(b,"basicAttack") && w.shared>0 && a.shield===100-w.shared'));
  eq(e('var old=w.shared;Combat.damage(s,null,u,20,"poison",true);w.shared'),e('old'));
  eq(e('Wearer.share(s,u,1100);[w.shared,Wearer.share(s,u,100)]'),[300,100]);
  eq(e('end();w.shared'),0);
  eq(e('b.shield=100;b.hp=1000;Combat.damage(s,u,b,9999,"phys");b.hp'),350);
});
test('유품 · 쓸 때와 횟수, 부고 즉시 해방, 신발 두 배, 편지로 빼앗긴 몸도 회복',()=>{
  const e=setup();
  ok(e('!use(1)&&!use(2)'));
  eq(e('take();a.hp=b.hp=300;var before=s.ap;[use(4),a.hp,b.hp,use(1),before===s.ap]'),[true,500,500,false,true]);
  ok(e('end();!use(4)&&use(1)&&!locked(a)&&u.hungry&&u.hp===760&&play(a)'));
  ok(e('end();!u.hungry&&!use(1)&&use(2)'));
  eq(e('end();[u.hp,u.hungry,w.host]'),[680,true,null]);
});
test('기절과 눈물 · 눈길 유지, 사용 횟수 초기화, 머문 턴 차감. 기절한 대원은 버티지 못한다',()=>{
  const e=setup();
  ok(e('end();play(a);use(3)&&plan().name==="wait"'));
  ok(e('end();!use(3)&&w.aim===a.uid&&!w.plays[a.uid]'));
  ok(e('u.status.stun=1;end();w.aim===a.uid&&!w.host'));
  ok(e('a.status.stun=1;!play(a)'));
  eq(e('end();u.status.stun=1;end();w.turns'),1);
});
test('60% 미만 즉시 해방, 넘친 피해 유지, 한 턴에 한 번 공격하고 몸 교체, 매번 6% 증가',()=>{
  const e=setup();
  eq(e('take();hit(u,320);[u.phase,locked(a)]'),[0,true]);
  eq(e('hit(u,17);[u.phase,u.hp,w.host,w.aim,plan().fx.k]'),[1,463,null,null,.5]);
  eq(e('end();w.want="basicAttack";[w.rounds,plan().fx.k]'),[1,1.2*1.06]);
  ok(e('end();!!w.host&&!!w.aim&&w.host!==w.aim'));
  eq(e('var next=w.aim;Events.take(s);end();[w.host===next,Events.take(s).filter(x=>x.type==="enemy_act").length]'),[true,1]);
});
test('혼자 · 첫 재 뿌리기 뒤 할퀴기, 4% 소모, 신발과 부고의 굶주림은 막타 불가',()=>{
  const e=setup(1);
  eq(e('[u.hp,plan().name]'),[336,'ash']);
  eq(e('end();[u.hp,plan().name,w.aim,!!u.hungry,use(2)]'),[323,'claw',null,false,true]);
  eq(e('end();[u.hp,u.hungry]'),[290,true]);
  eq(e('u.hp=2;[use(1),u.hp]'),[true,1]);
});
test('1~4명 · 인원별 체력과 공격력, 전투가 끝날 때까지 카드와 유품 사용',()=>{
  for(let i=1;i<=4;i++){
    const e=setup(i);
    eq(e('[u.maxHp,plan().fx.k]'),[[336,463,600,800][i-1],.4*[.42,.66,.82,1][i-1]]);
    ok(e(`for(let turn=0;turn<80&&!s.over;turn++){
      [1,2,3,4].some(use);
      for(const t of s.hand.slice()) {
        if(s.over) break;
        Combat.play(s,t.uid,[t.id==="basicAttack"?u.uid:t.owner]);
      }
      if(!s.over) end();
    } !!s.over`));
  }
});
test('왕전 뒤 유품 네 개만 연전. 쓰러진 대원 제외, 회복은 한 번만, 저장 후 같은 손패, 승패 모두 원정 완료',()=>{
  for(const result of ["normal","true","fallen"]){
    const e=load();
    e(`Run.create(2);run.act=5;run.keep=${result==="normal"?"[1,2,3]":"[1,2,3,4]"};
      Party.recruit(run.party);Run.nearBoss();Run.enter(Run.explore()[0]);
      var s=Combat.begin({...Run.battleSetup(run.inNode),seed:1});
      s.enemies.forEach(a=>a.hp=0);s.allies[0].hp=1;s.allies[1].hp=45;s.allies[2].hp=0;
      s.allies[0].status.stun=1;s.allies[0].shield=90;
      Combat.result(s);var r=Run.afterBattle(s)`);
    if(result==="normal"){
      eq(e('[r.result,run.over,run.wins]'),['clear','clear',1]);
      continue;
    }
    eq(e('[r.result,run.wins,run.party.members.map(a=>a.hp)]'),['wearer',1,[50,75]]);
    ok(e(`function next(){return Combat.begin({...Run.battleSetup(run.inNode),seed:Run.node(run.inNode).wearer.seed})}
      var before=next();readSlot(Run.write(),true) && JSON.stringify(before.hand)===JSON.stringify(next().hand)`));
    eq(e('s=next();[s.enemies[0].key,s.allies.map(a=>a.hp),!!s.allies[0].status.stun,s.allies[0].shield]'),['kingWearer',[50,75],false,0]);
    e(result==="true"?'s.enemies[0].hp=0':'s.allies.forEach(a=>a.hp=0)');
    eq(e('Combat.result(s);[Run.afterBattle(s).result,run.ending,run.over,run.wins,!!run.pendingReward]'),['clear',result,'clear',result==="true"?2:1,false]);
  }
});
