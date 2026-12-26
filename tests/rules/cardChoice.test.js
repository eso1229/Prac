'use strict';
const {load,test,eq,ok}=require('../lib');

function scene() {
  const ev=load();
  ev(`Run.create(15);
    const p=run.party, a=p.members[0], b=p.members[1];
    Party.equipNew(p,a.key,'viperTamer'); Party.equipNew(p,a.key,'gatekeeper');
    const [v,g]=a.essences, set=(e,ids)=>Party.setBench(p,a.key,e,ids);
    const deck=()=>Combat.buildDeck(Party.battleAllies(p)).filter(c=>c.owner===a.key).map(c=>c.id);`);
  return ev;
}

test('편성은 대원·정수별로 적용하고 동료 수가 줄면 넘친 장수만 복귀한다',()=>{
  const ev=scene();
  eq(ev('deck().length'),8);
  ok(ev('!set(v,["venom","poisonBlade"]) && !set(v,["shieldWall"]) && !Party.setBench(p,b.key,v,["venom"])'));
  ok(ev('set(v,["poisonBlade"]) && set(g,["shieldWall"])'));
  eq(ev('deck().filter(k=>k==="poisonBlade"||k==="shieldWall")'),['poisonBlade','shieldWall']);
  ok(ev('Party.recruit(p); set(v,["poisonBlade","poisonBlade"])'));
  ok(ev('!set(g,["counterStance","counterStance"]) && !set(g,["shieldWall","shieldWall","counterStance"])'));
  eq(ev('deck().length'),5);
  ev('Party.release(p,p.members[2].key)');
  eq(ev('deck().length'),6);
  ev('Party.release(p,b.key)');
  eq(ev('deck().length'),8);
  ok(ev('!set(v,["venom"])'));
  ev('Party.recruit(p);Party.recruit(p)');
  eq(ev('deck().length'),5);
  ok(ev('set(g,[]) && set(v,[]) && !v.bench && !g.bench'));
  eq(ev('deck().length'),8);
});

test('강화·저장·이어하기에도 선택 유지, 실제 첫 덱·특성·정수 제거 반영',()=>{
  const ev=scene();
  ok(ev('set(v,["poisonBlade"]) && EssUp.upgrade(v,a)'));
  eq(ev('deck().filter(id=>EssUp.baseId(id)==="poisonBlade")'),['poisonBlade~1']);
  ok(ev('Run.read(Run.write())'));
  eq(ev(`const restored=Party.battleAllies(run.party), st=Combat.begin({seed:3,allies:restored,enemies:[{key:'graveKeeper'}]});
    st.deck.concat(st.hand).filter(c=>c.owner===st.allies[0].uid && c.id==="poisonBlade~1").length`),1);
  ok(ev('Trait.get(st.allies[0]).statusStat.poison.k===0.2'));
  ev('Party.removeEssence(run.party,a.key,0)');
  eq(ev('Combat.buildDeck(Party.battleAllies(run.party)).filter(c=>c.id==="poisonBlade~1").length'),0);
});

test('모든 정수와 강화 단계에서 2장 이상·반복 카드 1장 이상 유지, 일회용과 없는 카드를 제외한 잘못된 선택 거부',()=>{
  const ev=scene();
  ok(ev(`Object.keys(GAME_ESSENCES).filter(k=>!k.startsWith("dev")).every(key=>{
    for(let lv=0;lv<=EssUp.max(key);lv++){
      const e={key,lv}, ids=EssUp.cards(e).flatMap(c=>Array(c.n).fill(EssUp.baseId(c.id)));
      for(let n=1;n<=4;n++)for(const k of ids){
        const plan=EssUp.plan(e,n,['missing',k,...ids]);
        if(plan.count<2 || plan.out.length>Math.min(2,n-1) || !plan.rows.some(c=>c.n&&!GAME_CARDS[c.id].once))return false;
      }
    }
    return true;
  })`));
  ok(ev(`Party.equipNew(p,a.key,'cook') && !set(a.essences[2],["kitchenKnife"])`));
  ok(ev(`["dispatch","warDrum","steadfast","venom"].every(id=>GAME_CARDS[id].once)`));
});

test('턴 시작은 없는 대원을 먼저 뽑고 보존과 원래 순서를 지킨다. 교체와 효과 뽑기는 순서 그대로다',()=>{
  const ev=scene();
  ev(`const s=BattleState.create({seed:7,allies:Party.battleAllies(p),enemies:[],deck:[]});
    const [x,y]=s.allies, cards=[y,x,x,x].map((m,i)=>({uid:50+i,id:'basicAttack',owner:m.uid}));
    s.deck=cards.slice(); s.hand=[{uid:9,id:'basicDefense',owner:x.uid}];
    const rng=s.rng;
    BattleState.draw(s,2,true)`);
  eq(ev('[s.hand.map(c=>c.uid),s.deck.map(c=>c.uid),s.rng===rng]'),[[9,50,53],[51,52],true]);
  ev('s.deck=cards.slice();s.hand=[];BattleState.draw(s,2,false)');
  eq(ev('s.hand.map(c=>c.uid)'),[53,52]);
  ev('s.deck=cards.slice();s.hand=[];BattleState.draw(s,3,true)');
  eq(ev('s.hand.map(c=>c.uid)'),[53,50,52]);
  ev('s.deck=cards.slice();s.hand=[];y.hp=0;BattleState.draw(s,2,true)');
  eq(ev('s.hand.map(c=>c.uid)'),[53,52]);
});

test('2막 엘리트 보정은 추격자와 일반전·보스전에 적용되지 않는다',()=>{
  const ev=load();
  eq(ev('[Run.scale(2,"elite").hp,Run.scale(2,"elite").atk]'),[1.8*1.25,2.15*1.7]);
  eq(ev('Run.scale(2,"elite",true).hp'),1.8*1.15);
  eq(ev('Run.scale(2,"battle").atk'),2.15*1.65);
  eq(ev('Run.scale(2,"boss").atk'),2.15*1.12);
  eq(ev('Run.scale(1,"elite").atk'),1.75*1.6);
});
