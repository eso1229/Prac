'use strict';
const {load,test,eq,ok}=require('../lib');
function setup(gear=[],relics=[]) {
  const e=load();
  e(`GAME_ENEMIES.bag={name:'자루',hp:2000,acts:[{id:'idle',name:'기다림',w:1,target:'self',fx:[]}]};
    var st=Combat.begin({seed:1,allies:[0,1,2,3].map(i=>({key:'a'+i,hp:100,atk:10,mag:10,def:10,gear:i?[]:${JSON.stringify(gear)}})),
      enemies:[{key:'bag'},{key:'bag'}],relics:${JSON.stringify(relics)}}),
      [a,b,c,d]=st.allies,[x,y]=st.enemies;
    function give(id,u=a){const k={uid:st.nextUid++,id,owner:u.uid};st.hand.push(k);return k}
    function play(id,u=a,t=x){
      st.ap=100; const before=t.hp,k=give(id,u);
      if(!Combat.play(st,k.uid,Combat.needsTarget(st,k)?t.uid:undefined))throw Error(id);
      return before-t.hp;
    }
    function hit(n=100){return Combat.damage(st,x,b,n,"phys")}`);
  return e;
}
test('궁정 장비는 각 엘리트 희귀·에픽 둘. 유물 6개는 4막까지 추첨하지 않는다',()=>{
  const e=setup();
  eq(e('GEAR_GROUPS.act5.length'),6);
  ok(e('ESSENCE_GROUPS.act5Elite.every(k=>GEAR_GROUPS.act5.map(g=>GAME_EQUIPMENT[g]).filter(d=>d.from===k && d.fxText.length===Object.keys(d.fx).length).map(d=>d.grade).sort().join()==="epic,rare")'));
  eq(e('var owned=RELIC_GROUPS.all.filter(k=>GAME_RELICS[k].from!==5);RELIC_GROUPS.all.length-owned.length'),6);
  eq(e('Relic.roll(st.rng,[1,0,0,0],owned,4)'),null);
  eq(e('Relic.roll(st.rng,[0,0,0,1],owned,5)'),'beatingHeart');
});
test('붉은 인장 반지는 다른 대원의 공격과 처음 도운 아군의 다음 비용만 바꾼다',()=>{
  const e=setup(['courtRing']);
  eq(e('play("ctLedger");play("ctLedger",b)'),23);
  eq(e('play("ctLedger")'),20);
  eq(e('play("wsCast",a,b);play("ctLedger",b,y);st.ap'),90);
  eq(e('play("ctLedger",b);st.ap'),85);
});
test('긴 소매는 한 장 이하일 때만, 다음 아군 턴까지',()=>{
  const e=setup(['longSleeves']);
  eq(e('play("ctLedger");GearFx5.end(st);Fx.calc(x,a,{op:"dmg",stat:"maxHp",k:0.05})'),85);
  eq(e('GearFx5.start(st);play("ctLedger");GearFx5.end(st);Fx.calc(x,a,{op:"dmg",stat:"maxHp",k:0.05})'),100);
});
test('깃펜은 두 번째 공격과 아군의 첫 두 번 제외만 강화한다',()=>{
  const e=setup(['eternalQuill']);
  eq(e('play("ctLedger");play("ctLedger")'),26);
  eq(e('play("ctLedger")'),20);
  eq(e('for(let i=0;i<3;i++)Piles.exileCard(st,give("ctLedger",b));4000-x.hp-y.hp'),82);
});
test('그을린 장부 덮개는 본인 손패 세 장이 한도',()=>{
  const e=setup(['burntCover']);
  eq(e('st.hand=[];for(let i=0;i<4;i++)give("ctLedger");GearFx5.end(st);a.shield'),12);
});
test('옥좌 앞의 대검은 턴을 넘어 세 번째 공격 강화, 턴 첫 공격만 위세 추가 감소',()=>{
  const e=setup(['throneBlade']);
  eq(e('x.authority=4;x.touchedBy=[];play("ctLedger");play("ctLedger");Court.left(st,x)'),2);
  eq(e('Combat.endTurn(st);play("ctLedger",a,y)'),30);
  eq(e('y.status.weak'),1);
});
test('빈 갑옷의 각반은 다른 아군이 30% 미만으로 내려갈 때 전투 중 한 번',()=>{
  const e=setup(['hollowGreaves']);
  eq(e('hit(70);b.shield'),0);
  eq(e('hit(1);b.shield'),20);
  eq(e('Combat.damage(st,x,c,80,"phys");c.shield'),0);
});
test('식은 은접시는 한 턴 첫 공격만, 지난 턴에 쓰러진 적이 있으면 쉰다',()=>{
  const e=setup([],['coldPlate']);
  eq(e('play("ctLedger")'),24);
  eq(e('play("ctLedger")'),20);
  eq(e('Combat.damage(st,a,y,2000,"phys");Combat.endTurn(st);play("ctLedger")'),20);
  eq(e('Combat.endTurn(st);play("ctLedger")'),24);
});
test('빗장은 남긴 행동력 10마다 전원 방어막 4, 최대 12',()=>{
  const e=setup([],['rustyBar']);
  eq(e('st.ap=19;Relic5.end(st);b.shield'),4);
  eq(e('st.ap=55;Relic5.end(st);d.shield'),16);
});
test('네 의자는 넷이 살아 있을 때만 공방 양쪽에 적용',()=>{
  const e=setup([],['fourChairs']);
  eq(e('Fx.calc(x,b,{op:"dmg",stat:"maxHp",k:0.05})'),92);
  eq(e('Fx.calc(a,x,{op:"dmg",stat:"maxHp",k:1})'),108);
  eq(e('hit();Fx.calc(a,x,{op:"dmg",stat:"maxHp",k:1})'),100);
});
test('연회표는 손패를 뽑은 뒤의 더미를 세며 상한은 28%',()=>{
  const e=setup([],['feastList']);
  eq(e('a.feastPct'),8);
  eq(e('st.deck=Array(80).fill(st.deck[0]);Relic5.start(st);c.feastPct'),28);
});
test('촛대는 가장 비싼 카드 한 장의 비용만 줄인다',()=>{
  const e=setup([],['heavyCandle']);
  eq(e('st.hand=[];var lo=give("ctLedger"),hi=give("tsJudge");Relic5.start(st);Combat.cost(st,hi)'),35);
  eq(e('Combat.cost(st,lo)'),15);
});
test('심장은 대속보다 먼저 체력 절반과 다음 턴 행동력을 두 번 준다',()=>{
  const e=setup([],['beatingHeart']);
  eq(e('a.traits=Trait.of(["atoningSaint"]);hit();hit();b.hp'),50);
  eq(e('a.hp'),100);
  eq(e('hit();b.hp'),1);
  eq(e('a.hp'),85);
  eq(e('st.ap=0;Combat.endTurn(st);st.ap'),80);
});
test('깃펜은 쓰러진 대원의 카드를 다 옮긴 뒤에 쏜다. 그 피해로 왕의 페이즈가 바뀌어도 사라진 죄목이 돌아오지 않는다',()=>{
  const e=load();
  e(`var st=Combat.begin({seed:1,bosses:["funeralBell","heresyJudge","frozenColossus","standIn"],enemies:[{key:"lateKing",hp:3000}],
      allies:[0,1,2,3].map(i=>({key:'a'+i,hp:1000,atk:20,mag:20,gear:i?[]:["eternalQuill"]}))}),u=King.get(st),b=st.allies[1];
    Combat.endTurn(st);const sin=st.hand.find(c=>c.sin);sin.owner=st.allies[0].uid;
    st.deck=[];st.discard=[];st.hand=[sin,{uid:st.nextUid++,id:"ctLedger",owner:b.uid}];u.hp=1955;Combat.damage(st,null,b,5000,"phys",true)`);
  eq(e('[u.phase,st.hand.length,st.exile.filter(c=>c.owner===b.uid).length]'),[1,0,1]);
});
