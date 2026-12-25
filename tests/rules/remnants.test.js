// 실제 재방문 경로에서 사건, 전투, 이어하기, 방 보상 분리를 확인한다.
'use strict';
const {load, test, eq, ok} = require('../lib');

function revisit(seed) {
  const ev = load();
  ev(`Run.create(7); Run.explore();
      var x = run.rooms[0], dest = run.rooms[1], entrance = run.map.at;
      Run.walk(x.id); x.terrain=[]; Run.resolve(); Run.explore();
      run.food=12; run.gold=40; run.party.members[0].hp=80;
      run.map.returnRng=Rng.make(${seed});
      var route=JSON.stringify(Run.reachable()), rng=JSON.stringify(run.rng), left=Run.chase().left;
      Run.walk(dest.id);`);
  return ev;
}

test('잔당 매복은 피할 수 없고 상대와 전투 난수는 이어하기에도 같다', () => {
  const ev = revisit(7);
  eq(ev('[run.map.returnStory.enemies.length, Run.returnAction("evade"), run.food]'), [1,false,11]);
  ok(ev('Run.read(Run.write()) && Run.returnAction("fight")'));
  const setup = ev('JSON.stringify(Run.battleSetup(run.inNode))');
  ok(ev('Run.read(Run.write()) && !Run.returnAction("fight")'));
  eq(ev('JSON.stringify(Run.battleSetup(run.inNode))'),setup);
  eq(ev('[Run.walk(run.inNode),run.food,JSON.stringify(run.rng)===rng,Run.fights()]'),[null,11,true,0]);
});

test('잔당 승리 시 일반 골드의 30%만 지급하고 지형·드롭·진행·추적자는 반복하지 않는다', () => {
  const ev = revisit(7);
  ev(`Run.returnAction("fight"); var s=Combat.begin(Run.battleSetup(run.inNode));
      s.allies[0].hp=60; s.enemies.forEach(e=>e.hp=0); s.over="win"; Run.afterBattle(s);`);
  eq(ev('[run.gold,run.food,run.party.members[0].hp,run.party.soul||0,run.pendingReward]'),
    [54,11,60,0,{src:'remnant',gold:14,loot:0,choices:[]}]);
  eq(ev('[run.done,Run.log().rooms,run.pieces,run.map.at===entrance,Run.chase().left===left,run.inNode,run.room]'),
    [1,1,0,true,true,null,null]);
  ok(ev('Run.read(Run.write()) && !Run.walk(dest.id) && Run.takeReward() && JSON.stringify(Run.reachable())===route'));
  eq(ev('[run.gold,Run.walk(dest.id).ate,run.inNode===dest.id]'),[54,2,true]);
});

test('잔당 패배는 원정 실패다. 선택 조우는 식량이 있어야 피할 수 있고 그 방에서는 재발하지 않는다', () => {
  const ev = revisit(35);
  ok(ev('run.food=0; !Run.returnAction("evade") && Run.returnAction("fight")'));
  eq(ev('var s=Combat.begin(Run.battleSetup(run.inNode));s.over="lose"; [Run.afterBattle(s).result,run.over,run.pendingReward]'),['lose','lose',null]);
  const other = revisit(35);
  ok(other('Run.returnAction("evade") && !Run.returnAction("evade") && run.food===10'));
  ok(other('ROAD_CONFIG.revisit=1; Run.node(x.id).returnSeen=true; Run.walk(x.id); Run.walk(entrance); !run.map.returnStory'));
});

test('모든 막에서 일반 적 1~2명만 등장하고 시작 체력과 최대 체력은 70%다', () => {
  const ev = load();
  ok(ev(`(function(){
    ROAD_CONFIG.revisit=1; ROAD_CONFIG.remnant.share=1;
    for(let act=1;act<=5;act++){
      Run.create(99);run.act=act;Run.explore();run.combos={act:act,n:5,seen:[]};
      const c=Run.node(run.map.at), tab=GAME_ENCOUNTERS[act], allowed=tab.first.concat(tab.solo||[],tab.two).flatMap(g=>g.enemies);
      for(const pair of [0,1]){
        ROAD_CONFIG.remnant.pair=pair;c.returnSeen=false;Run.returnEvent(c);Run.returnAction('fight');
        const st=Combat.begin(Run.battleSetup(run.inNode));
        if(st.enemies.length!==1+pair || !st.enemies.every(e=>allowed.includes(e.key) && e.hp===e.maxHp && e.hp===Math.floor(Run.scaled(e.key,act,'battle').hp*0.7)))return false;
        run.room=run.inNode=null;Run.buildIndex();
      }
    }return true;
  })()`));
});

test('재방문 일반 사건 15종은 서로 다른 글이며 거래는 거절하거나 한 번만 결제한다', () => {
  const ev = revisit(53);
  eq(ev('new Set(ROAD_RETURN.map(d=>d.t)).size'),15);
  eq(ev('[run.map.returnStory.cost,run.food,run.gold]'),[{gold:-7,food:2},11,40]);
  ok(ev('Run.read(Run.write()) && Run.returnAction("accept") && !Run.returnAction("accept")'));
  eq(ev('Run.read(Run.write());Run.returnAction("leave");[run.food,run.gold]'),[13,33]);
  const no = revisit(130);
  eq(no('[!!run.map.returnStory.offer,Run.returnAction("leave"),run.gold,run.party.members[0].hp]'),[true,true,40,80]);
});
