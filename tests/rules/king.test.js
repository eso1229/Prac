'use strict';
const {load,test,ok,eq}=require('../lib');
function setup(i,j,size=4) {
  const ev=load();
  ev(`var st=Combat.begin({seed:1,allies:Array.from({length:${size}},(_,n)=>({key:'a'+n,hp:2000,atk:10+n,mag:20-n})),
    bosses:[BOSS_POOL[1][${i}],BOSS_POOL[2][${j}]],enemies:[{key:"lateKing",hp:2000,atk:100,mag:100}]}),
    u=King.get(st),A=st.allies;
    function end(){Combat.endTurn(st)}
    function play(id,n=0){
      const c= id==="sinCharge" ? st.hand.find(c=>c.sin) : {uid:st.nextUid++,id,owner:A[n].uid};
      if(!c.sin)st.hand.push(c);
      st.ap=100;
      if(!Combat.play(st,c.uid,Combat.needsTarget(st,c)?[u.uid]:[]))throw Error(id);
    }
    function power(){return King.preview(st,u,u.intent.act).fx[0].k}
    function third(){end();end()}
    function kneel(){for(const a of A){Court.touch(st,[u]);Court.finish(st,{owner:a.uid})}}`);
  return ev;
}
test('왕 · 정오의 종. 해와 달의 저항은 종 직전에 풀리고 종의 피해 종류는 바뀐다',()=>{
  const ev=setup(0,0);
  eq(ev('[King.damagePct(u,{}),King.damagePct(u,{kind:"mag"})]'),[-40,0]);
  eq(ev('end();King.damagePct(u,{kind:"mag"})'),-40);
  eq(ev('end();[King.damagePct(u,{}),Combat.act(u,u.intent.act).fx[0].kind]'),[0,'phys']);
  eq(ev('end();third();Combat.act(u,u.intent.act).fx[0].kind'),'mag');
});
test('왕 · 판결의 종. 죄목이 그을리지 않고 남긴 죄목은 종이 울릴 때만 초기화',()=>{
  const ev=setup(0,1);
  eq(ev('third();[u.king.sins,st.hand.filter(c=>c.sin&&!c.sootTurn).length,Math.round(power()*1000)]'),[1,1,744]);
  eq(ev('kneel();end();[u.king.sins,u.king.step]'),[2,1]);
  eq(ev('third();Math.round(power()*1000)'),806);
  eq(ev('end();u.king.sins'),0);
});
test('왕 · 장송곡. 종 직후에만 망각 2',()=>{
  const ev=setup(0,2);
  eq(ev('end();var n=st.hand.length;end();var m=st.hand.length;end();[n,m,st.hand.length]'),[5,5,3]);
});
test('왕 · 그늘진 무덤. 묻혀 있을 달 차례에 마력이 높은 대원. 혼자면 피해만',()=>{
  const ev=setup(1,0);
  ok(ev('third();u.intent.target===A[0].uid'));
  eq(ev('end();[A[0].status.buried,King.light(u)]'),[1,'mag']);
  eq(setup(1,0,1)('third();var hp=A[0].hp;end();[hp-A[0].hp,!!A[0].status.buried]'),[220+100,false]); // 매장과 그을음 5%
});
test('왕 · 판결 뒤의 매장. 직전 죄목을 지우면 피해 40% 감소',()=>{
  const ev=setup(1,1);
  eq(ev('third();var n=power();play("sinCharge");[n,Math.round(power()*100)]'),[2.2,132]);
  eq(ev('var t=BattleState.unitById(st,u.intent.target),hp=t.hp;end();hp-t.hp'),132);
});
test('왕 · 땅속의 합창. 망각 1과 카드 최다 사용자, 먼저 쓰러지면 다시 선택',()=>{
  const ev=setup(1,2);
  eq(ev('end();st.hand.length'),4);
  ok(ev('play("basicAttack",2);end();u.intent.target===A[2].uid'));
  ok(ev('Combat.damage(st,null,A[2],3000,"phys",true);end();A.some(a=>a.hp&&a.status.buried)'));
});
test('왕 · 해와 달의 맹세. 해당 종류의 두 번째 카드부터 위반',()=>{
  const ev=setup(2,0);
  eq(ev('third();play("devStorm");play("basicAttack");[u.king.vow,power()]'),['phys',0.5]);
  eq(ev('play("basicAttack");power()'),1);
  eq(ev('end();third();play("devStorm");play("devStorm");[u.king.vow,power()]'),['mag',1]);
});
test('왕 · 고백. 죄목 처벌은 서약에만 반영. 10장 손패에서도 직접 지울 수 있다',()=>{
  const ev=setup(2,1);
  eq(ev('st.grow.hand=10;third();[st.hand.length,power()]'),[10,1]);
  eq(ev('play("sinCharge");power()'),0.5);
  eq(ev('var hp=A[0].hp;end();hp-A[0].hp'),50);
});
test('왕 · 묵도. 다섯 장까지 허용하며 여섯 번째부터 위반',()=>{
  const ev=setup(2,2);
  eq(ev('third();for(let i=0;i<5;i++)play("basicAttack");power()'),0.5);
  eq(ev('play("basicAttack");power()'),1);
});
test('왕 · 기절과 무릎은 순서를 늦추지 않는다. 문턱을 한 번에 둘 넘겨도 피해와 무릎은 유지',()=>{
  const ev=setup(2,1);
  eq(ev('u.status.stun=1;end();u.king.step'),2);
  eq(ev('kneel();Combat.damage(st,null,u,1500,"phys",true);[u.hp,u.phase,u.king.step,!!u.kneelUntil,!!u.intent,st.hand.some(c=>c.sin)]'),[500,2,1,true,false,false]);
});
