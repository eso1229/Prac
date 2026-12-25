'use strict';
const { load, test, ok, eq } = require('../lib');
function setup(keys = [], second = [], foe = 'hornedServant') {
  const ev = load();
  ev(`var st=Combat.begin({seed:1, allies:[${JSON.stringify(keys)},${JSON.stringify(second)},[],[]].map((essences,i)=>({
    key:'a'+i,hp:500,def:10,atk:10,mag:10,essences
  })), enemies:[{key:'${foe}',hp:1000},{key:'ghoul',hp:1000}]}),
  [a,b,c,d]=st.allies,[e,g]=st.enemies;
  function give(id,o=a){ const card={uid:st.nextUid++,id,owner:o.uid};st.hand.push(card);return card }
  function play(id,o=a,t=e){
    const card=give(id,o);st.ap=80;
    if(!Combat.play(st,card.uid,Combat.needsTarget(st,card)?[t.uid]:[]))throw Error(id);
  }
  function pick(){if(!Piles.choose(st,[st.pending.options[0]]))throw Error('선택 실패')}`);
  return ev;
}
test('궁정 정수 11종은 강화 불가. 카드 35장을 모두 실제로 쓰고 고르기를 마친다',()=>{
  const ev=setup();
  const keys=ev('ESSENCE_GROUPS.act5.concat(ESSENCE_GROUPS.act5Elite)');
  eq(keys.length,11);
  ok(ev('!GAME_ESSENCES.lateKing && !GAME_ESSENCES.waxDoll'));
  const seen=new Set();
  for(const key of keys){
    ok(!ev('EssUp.can("'+key+'")'));
    for(const {id} of ev('GAME_ESSENCES.'+key+'.cards')){
      const e=setup([key]);
      seen.add(id);
      ok(e(`Piles.exileCard(st,give("tsSlash"));play("${id}",a,GAME_CARDS["${id}"].target==="ally"?b:e);
        if(st.pending)pick();!st.playing && st.phase==="player" && st.played["${id}"]===1`),id);
    }
  }
  eq(seen.size,35);
});
test('은쟁반은 가장 다친 대원에게 방어막. 부축은 디버프 한 종류만 지운다',()=>{
  const ev=setup(['hornedServant']);
  eq(ev('a.shield'),10);
  eq(ev('b.hp=10;Trait5.start(st);b.shield'),10);
  eq(ev('b.status={weak:2,brand:1};play("hsHelp",a,b);Status.debuffs(b).length'),1);
});
test('재는 턴 끝 건너뛰기와 태우기, 아궁이, 피해 상한을 지킨다',()=>{
  const ev=setup(['ashMaid']);
  eq(ev('Combat.endTurn(st);st.pending.kind'),'sweep');
  eq(ev('Piles.choose(st,[]);st.turn'),2);
  eq(ev('Combat.endTurn(st);pick();b.ashPower'),5);
  eq(ev('play("amFire");pick();a.burnCount'),2);
  eq(ev('for(let i=0;i<12;i++)Trait5.burn(st,a.uid);d.ashPower'),50);
});
test('붉은 갑옷 둘도 한 번만 나눠 받고 직접 잃는 체력은 나누지 않는다',()=>{
  const ev=setup(['redGuard'],['redGuard']);
  eq(ev('a.shield=5;Combat.damage(st,e,c,100,"phys")'),70);
  eq(ev('a.hp'),490);eq(ev('b.hp'),500);
  eq(ev('Combat.damage(st,null,c,20,"burn",true)'),20);
});
test('웃음은 첫 공격만 비용 0, 피해 절반. 화상은 그대로',()=>{
  const ev=setup(['laughingJester']);
  eq(ev('play("amBroom");var f=st.hand.find(x=>x.falseRate);Combat.cost(st,f)'),0);
  eq(ev('Combat.play(st,f.uid,[g.uid]);1000-g.hp'),9);
  eq(ev('g.status.burn'),1);
  eq(ev('play("ljStab");st.hand.filter(x=>x.falseRate).length'),0);
});
test('셈은 다른 대원이 실제로 낸 비용을 턴을 넘어 합친다',()=>{
  const ev=setup(['courtTreasurer']);
  eq(ev('play("tsJudge",b);play("tsJudge",b);Combat.endTurn(st);a.spentAp'),90);
  eq(ev('var n=st.hand.length;play("trFeather",c);a.spentAp'),0);
  eq(ev('st.ap'),75);eq(ev('st.hand.length'),ev('n+1'));
});
test('찢긴 날개는 동률이면 앞 열, 이후 매 타격마다 비율을 다시 본다',()=>{
  const ev=setup(['tornHerald']);
  eq(ev('play("ctLedger",b);1000-e.hp'),23);
  eq(ev('g.hp=500;play("ctLedger",c,g);500-g.hp'),23);
});
test('불 먹는 입은 화상과 중독으로 실제 잃은 체력만 센다',()=>{
  const ev=setup(['fireCook']);
  eq(ev('b.hp=10;Combat.damage(st,null,e,10,"burn",true);g.hp=5;Combat.damage(st,null,g,30,"poison",true);b.hp'),19);
});
test('밀랍은 대상 외 방어막 최저 한 명. 전체 방어막은 그대로',()=>{
  const ev=setup(['waxSculptor']);
  eq(ev('a.shield=1;play("wsCast",a,b);c.shield'),29);
  eq(ev('play("ctPay");d.shield'),9);
});
test('붉은 인장은 다른 대원마다 두 번째만. 어명은 이번 턴 다음 카드 할인',()=>{
  const ev=setup(['redChancellor']);
  eq(ev('play("rcOrder");play("rcBlade",b);st.ap'),65);
  eq(ev('play("rcBlade",b);st.ap'),65);
  eq(ev('play("rcBlade",b);st.ap'),50);
  eq(ev('play("rcBlade",a);st.ap'),50);
});
test('타는 글은 임시 카드를 건너뛰고 원래 주인이 쓴다. 탄 자리 읽기는 원래 비용',()=>{
  const ev=setup(['burningScribe']);
  eq(ev('play("tsSlash",b);Piles.makeTemp(st,a,"tsAim",1);Combat.play(st,st.hand.at(-1).uid,[g.uid]);Combat.endTurn(st);var x=st.hand.find(k=>k.temp);x.owner===b.uid && Combat.cost(st,x)'),15);
  eq(ev('var y=give("rcBlade");Piles.exileCard(st,y);play("bsRead");Piles.choose(st,[y.uid]);Combat.cost(st,y)'),30);
});
test('빈 옥좌는 세 번째 턴에만 모두 강화하고 다른 턴에 방어막',()=>{
  const ev=setup(['throneSword']);
  eq(ev('a.shield'),16);
  eq(ev('a.stepsLeft'),2);
  eq(ev('Combat.endTurn(st);Combat.endTurn(st);a.stepPower'),100);
  eq(ev('b.stepPower'),40);
  eq(ev('Combat.endTurn(st);b.stepPower'),0);
});
test('추가 위세는 같은 대원도 가능. 무릎을 꿇은 적과 위세 없는 적을 구별한다',()=>{
  const ev=setup();
  eq(ev('play("hsHorn");Court.left(st,e)'),1);
  ok(ev('play("tsSlash");e.kneelUntil'));
  ok(ev('play("rcStamp");!e.status.weak && !e.extraTouch'));
  eq(ev('play("hsHorn",a,g);g.status.weak'),1);
});
