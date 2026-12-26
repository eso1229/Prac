// 고유 정수로 다른 대원의 행동까지 바뀌는지 실제 카드·전투 판정으로 확인한다.
'use strict';
const { load, test, eq, ok } = require('../lib');
function setup(key, solo=false) {
  const ev=load();
  ev(`Run.create(17); var p=run.party; var off=Run.guestOffer("${key}");Party.recruit(p,{...off,maxHp:off.hp});
      p.members.slice(0,2).forEach(m=>m.title="시험");
      var st=Combat.begin({allies:Party.battleAllies(p),enemies:${solo?'["archer"]':'["graveKeeper","archer"]'},seed:4}),
        [a,b,u]=st.allies,[x,y]=st.enemies;
      st.enemies.forEach(t=>t.hp=t.maxHp=1000); st.hand=[]; st.ap=70;
      function card(src,id) { const c={uid:st.nextUid++,id,owner:src.uid};st.hand.push(c);return c.uid; }
      function play(src,id,t) {if (!Combat.play(st,card(src,id),t?.uid)) throw Error(id);}
      function count(key){return st.events.filter(e=>e.type==="guest_bond" && e.key===key).length;}`);
  return ev;
}
test('리브 · 서로 다른 대원의 공격 교대에만 행동력과 뽑기, 턴마다 두 번',()=>{
  const e=setup('brokenIron');
  eq(e('play(a,"basicAttack",x);play(a,"basicAttack",x);[st.ap,st.hand.length]'),[50,0]);
  eq(e('var c=card(b,"basicAttack");Combat.preview(st,c,[x.uid]);[u.relayOwner===a.uid,u.bondUses||0,st.hand.length]'),[true,0,1]);
  eq(e('Combat.play(st,c,x.uid);[st.ap,st.hand.length,count("relayStrike")]'),[50,1,1]);
  eq(e('play(a,"basicAttack",x);play(b,"basicAttack",x);[st.ap,st.hand.length,count("relayStrike")]'),[40,2,2]);
  eq(e('Combat.startTurn(st);play(a,"basicAttack",x);[u.bondUses||0,u.relayOwner===a.uid]'),[0,true]);
  eq(e('u.hp=0;play(b,"basicAttack",x);count("relayStrike")'),2);
});
test('도겐 · 다른 대원이 밀면 전원 방어막, 막히면 방어력 기반 피해. 예고와 일치',()=>{
  const e=setup('lastFerry');
  eq(e('var c=card(a,"shieldBash"),pr=Combat.preview(st,c,[x.uid]);[pr[b.uid].shield,b.shield,u.bondUses||0]'),[12,0,0]);
  eq(e('Combat.play(st,c,x.uid);[x.pos,st.allies.map(v=>v.shield)]'),[2,[12,12,12]]);
  eq(e('c=card(b,"shieldBash");var hp=x.hp;pr=Combat.preview(st,c,[x.uid]); Combat.play(st,c,x.uid);[hp-x.hp===pr[x.uid].hp,count("moorLine"),count("anchorHit"),u.bondUses]'),[true,1,1,2]);
  eq(e('play(a,"shieldBash",x);count("anchorHit")'),1);
  const solo=setup('lastFerry',true);
  eq(solo('play(a,"shieldBash",x); [count("anchorHit"),1000-x.hp]'),[1,38]);
});
test('에이라 · 재생과 초과 회복이 실을 채운다. 개인 방어막 다음에만 흡수하며 관통과 사망을 구분한다',()=>{
  const e=setup('snowThread');
  eq(e('play(u,"eirLeaf");Combat.startTurn(st);[u.thread,st.allies.map(z=>z.hp===z.maxHp)]'),[6,[true,true,true]]);
  eq(e('Fx.heal(st,a,200);[u.thread,u.mag]'),[36,18]);
  eq(e('a.shield=10;Combat.damage(st,x,a,20,"phys");[a.hp,a.shield,u.thread]'),[100,0,26]);
  eq(e('Combat.damage(st,x,b,8,"mag",true);[b.hp,u.thread]'),[92,26]);
  eq(e('Combat.damage(st,y,b,40,"mag");[b.hp,u.thread]'),[78,0]);
  eq(e('Fx.heal(st,b,10);u.hp=0;Combat.damage(st,x,a,9,"phys");[a.hp,u.thread]'),[91,5]);
});
test('카시안 · 지속 턴 수와 종류를 구분하고 세 번째 디버프를 부여한 카드부터 선고한다',()=>{
  const e=setup('falseFace');
  eq(e('x.status.weak=4;x.status.burn=6;play(a,"basicAttack",x); count("royalWrit")'),0);
  eq(e('var c=card(b,"boneBreak"),pr=Combat.preview(st,c,[x.uid]); [pr[y.uid].hp,y.hp,u.bondUses||0]'),[27,1000,0]);
  eq(e('Combat.play(st,c,x.uid);play(a,"basicAttack",x);[count("royalWrit"),1000-y.hp]'),[1,27]);
  const solo=setup('falseFace',true);
  ok(solo('x.status.weak=2;x.status.burn=4;play(a,"boneBreak",x);count("royalWrit")===1 && x.hp===1000-17-54'));
});
