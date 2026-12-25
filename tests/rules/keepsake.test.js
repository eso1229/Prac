// 왕의 흔적. 선택, 저장, 승리 보상을 실제 방으로 확인한다.
'use strict';
const {load,test,ok,eq}=require('../lib');
function enter(a) {
  const e=load();
  e(`Run.create(81); run.act=${a}; run.food=40; Run.makeMap(4);
    var room=run.map.cells.find(c=>c.goal==="keepsake"); run.rooms=[room]; Run.enter(room.id);
    function finish() {
      var s=Combat.begin({...RunKeep.setup(),seed:15});
      s.enemies.forEach(u=>u.hp=0); Combat.result(s); return Run.afterBattle(s);
    }`);
  return e;
}
test('유품은 막마다 입구에서 5걸음 이상, 조각·보스와 겹치지 않고 걸어서 닿는다. 옛 원정과 5막은 제외',()=>{
  const e=load();
  e(`for(let seed=1;seed<=50;seed++) for(let act=1;act<=5;act++){
    Run.create(seed); run.act=act; Run.explore();
    const m=run.map, rooms=m.cells.filter(c=>c.type==="keepsake"), c=rooms[0];
    if(rooms.length!==(act===5?0:1)) throw Error("개수");
    if(!c) continue;
    const d=Run.mapDist(m.cells,m.at)[c.id];
    if(!(d>=5)||c.known||c.goal!=="keepsake"||m.cells.filter(x=>x.goal==="piece").length!==4)throw Error("자리");
    if(["dark","boss","piece"].some(t=>Run.warpTo(t)===c)) throw Error("이동");
    run.pieces=2;Run.mapLook();if(!c.known)throw Error("위치");
  }`);
  ok(e('Run.create(22);delete run.keep;Run.read(Run.write());[1,2,3,4].every(a=>{run.act=a;return !Run.makeMap(4).cells.some(c=>c.type==="keepsake")})'));
});
test('옆에서 발견, 그대로 둔 방은 다시 들어가고 추적만 한 걸음. 다음 막에는 돌아갈 수 없다',()=>{
  const e=enter(1);
  e(`run.inNode=run.room=null;room.known=false;run.map.at=room.to.map(Run.node).find(c=>!c.goal).id;
    Run.node(run.map.at).done=true;Run.mapLook();var left=Run.chase().left, food=run.food;
    Run.enter(room.id);RunKeep.leave();Run.explore()`);
  eq(e('[room.known,run.rooms.includes(room),run.done,run.keep,run.food<food,Run.chase().left===left-1]'),[true,true,0,[],true,true]);
  ok(e('Run.enter(room.id);RunKeep.leave();Run.nearBoss();Run.enter(Run.explore()[0]);Run.resolve();Run.leaveTown();Run.explore();run.act===2 && !Run.node(room.id) && !RunKeep.choose(0,0)'));
});
test('부고는 집게를 제외한 유물로 얻는다. 추가 체력과 유물 정수 칸은 돌려준다',()=>{
  for(const key of ['emptyThrone','colossusNail']){
    const e=enter(1);
    ok(e('Run.gainRelic("undertakerTongs");!RunKeep.choose(0,0)'));
    e(`var m=run.party.members[0], hp=m.maxHp,slots=Level.slots(m); Run.gainRelic("${key}");RunKeep.choose(0,0)`);
    eq(e('[run.keep,run.relics,m.maxHp===hp,Level.slots(m)===slots,RunKeep.choose(0,0)]'),[[1],['undertakerTongs'],true,true,null]);
  }
});
test('어린 왕의 신발은 전원 8% 또는 셋 이상일 때 한 명 20%',()=>{
  const e=enter(2);
  eq(e('RunKeep.choose(1,0)'),null);
  eq(e('RunKeep.choose(0,0);[run.keep,run.party.members.map(m=>m.maxHp)]'),[[2],[92,92]]);
  const f=enter(2);
  eq(f('Party.recruit(run.party);RunKeep.choose(1,1);[run.keep,run.party.members.map(m=>m.hp)]'),[[2],[100,80,100]]);
});
test('부고와 눈물 전투는 이어하기에도 같은 적과 대가. 1막은 유물을 빼고, 3막은 홀로 싸울 때와 불을 피울 때 보정',()=>{
  for(const [a,choice,solo] of [[1,1,false],[3,0,true],[3,0,false],[3,1,false]]){
    const e=enter(a);
    if(solo)e('run.party.members.pop()');
    if(a===3)ok(e('run.food=7;!RunKeep.choose(1,0)'));
    ok(e(`run.food=15;RunKeep.choose(${choice},0).battle`));
    ok(e('var first=RunKeep.setup(); !RunKeep.leave() && readSlot(Run.write(),true) && JSON.stringify(first)===JSON.stringify(RunKeep.setup())'));
    const fire=a===3&&choice===1;
    eq(e(`var u=first.enemies.find(x=>GAME_ENEMIES[x.key].elite),base=Run.scaled(u.key,run.act,"elite");
      [run.food,u.hp,u.atk,run.keep.length]`),[fire?7:15,Math.floor(Math.floor(e('base.hp')*(a===3&&!solo?1.2:1))*(fire?.8:1)),Math.round(e('base.atk')*(a===3&&!solo?1.2:1)),0]);
    eq(e('[finish().result,run.keep,!!run.pendingReward.relic,run.pendingReward.choices[0],run.pendingReward.keepAct]'),['win',[a],a===3,e('u.key'),a]);
  }
});
test('편지는 보유·장착 고급 정수만 태운다. 넷을 모아도 유물이 아니며 이벤트 조건과 길 위의 말은 얻은 막만 열린다',()=>{
  for(const worn of [true,false]){
    const e=enter(4);
    ok(e('run.keep=[1,2,3];Party.gain(run.party,"wanderSoldier");!RunKeep.choose(0,0)'));
    e(worn?'Party.equipNew(run.party,run.party.members[0].key,"crownPriest")':'Party.gain(run.party,"crownPriest")');
    eq(e('RunKeep.choose(0,0);Run.read(Run.write());[run.keep,run.party.inv.length,run.party.members[0].essences.length,run.relics]'),[[1,2,3,4],1,0,[]]);
    eq(e('ROAD_TALK.filter(d=>d.keep && Run.roadWho(d).length && RunEvent.whenOk({keep:d.keep})).length'),4);
  }
});
