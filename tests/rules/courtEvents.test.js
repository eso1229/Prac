'use strict';
const {load,test,ok,eq}=require('../lib');
const keys=['endlessFeast','fittingSeat','callingVoice','threeDoors','shortVault','walledWindow'];
function newRun(){
  const ev=load();
  ev(`function reset(seed=6){
    Run.create(seed);run.act=5;run.bosses=['funeralBell','sunStatue','frozenColossus','standIn','lateKing'];
    run.gold=700;run.food=30;run.party.soul=0;
    Party.gain(run.party,'archer');
  }
  function room(key){
    run.rooms=[];run.inNode=null;
    const n=Run.addRoom('event',true);Run.enter(n.id);n.event=null;return RunEvent.start(key);
  }
  function choose(i){
    const c=RunEvent.scene().choices[i], p=c.pick;
    const out=RunEvent.choose(i,p==='member'?run.party.members[0].key:p?[RunEvent.targets(p)[0].ref]:undefined);
    if(!out) throw Error(c.label);
    return out;
  }
  function king(){
    run.rooms=[];run.inNode=null;
    const b=Run.addRoom("boss",true),setup=Run.battleSetup(b.id);
    setup.allies.forEach(u=>u.hp=5000);
    return Combat.begin({...setup,seed:3,deck:[]});
  }
  reset();`);
  return ev;
}
test('궁정 이벤트 6개는 5막에서만 가중치 3, 방 세 개 후 어울리는 자리 보장',()=>{
  const e=newRun();
  eq(e('Object.keys(GAME_EVENTS).filter(k=>GAME_EVENTS[k].pool===5)'),keys);
  ok(e('Object.keys(GAME_EVENTS).filter(k=>GAME_EVENTS[k].pool===5).every(k=>!RunEvent.can(k,4)&&RunEvent.can(k,5)&&RunEvent.weight(GAME_EVENTS[k])===3)'));
  eq(e('run.done=2;RunEvent.dueStep();RunEvent.dueKeys().includes("fittingSeat")'),false);
  ok(e('run.done=3;RunEvent.dueStep();RunEvent.dueKeys().includes("fittingSeat")'));
});
test('궁정 이벤트 모든 장면 39개 선택. 대원, 보유 정수, 등지기, 업, 4막 보스와 유품 조건 포함',()=>{
  const e=newRun();
  eq(e(`var nChoices=0;
    for(const key of ${JSON.stringify(keys)}){
      const d=GAME_EVENTS[key];
      for(const [page,sc] of Object.entries({main:d,...d.pages})){
        for(const c of sc.choices){
          reset();run.keep=[1,2,3,4];RunEvent.remember("lamp","fed");
          if(c.when?.boss)run.bosses[3]=c.when.boss[1];
          if(page==='missing')RunEvent.deed(3,"한 일");
          if(page==='ready')RunEvent.deed(-1,"한 일");
          room(key);
          if(page==='second'||page==='third')choose(0);
          if(page==='third')choose(0);
          if(page==='story')choose(2);
          const i=RunEvent.scene().choices.indexOf(c);
          if(i<0)throw Error(key+" "+c.label);
          const out=choose(i);
          if(!out.text || out.lines.some(s=>!s || s.includes('undefined')))throw Error(c.label+" "+out.lines);
          if(c.go && RunEvent.node().event.page!==c.go)throw Error(c.go);
          if(run.keep.length!==4)throw Error('유품 소모');
          nChoices++;
        }
      }
    }
    nChoices`),39);
});
test('업의 경계, 등지기의 등잔, 유품이 없는 원정, 4막 보스에 따른 대화',()=>{
  const e=newRun();
  eq(e('[0,2,3,-1].map(n=>{reset();if(n)RunEvent.deed(n,"한 일");return room("fittingSeat").page})'),[null,null,'missing','ready']);
  ok(e(`["endlessFeast","callingVoice","threeDoors","walledWindow"].every(key=>{
    reset();room(key);if(key==="walledWindow")choose(1);
    return !RunEvent.scene().choices.some(c=>c.when?.keep);
  })`));
  eq(e('reset();room("walledWindow");RunEvent.scene().choices.length'),2);
  eq(e('RunEvent.remember("lamp","fed");RunEvent.scene().choices.length'),3);
  eq(e('choose(2);BOSS_POOL[4].map(k=>{run.bosses[3]=k;return RunEvent.scene().choices.filter(c=>c.when?.boss).map(c=>c.when.boss[1])})'),[['standIn'],['crownPriest'],['mergedCrowd']]);
  eq(e('reset();room("callingVoice");run.party.members.length=1;RunEvent.scene().choices.length'),3);
});
test('연회는 세 번째 접시의 두 결과와 세 적 전투, 금고는 정수 보상과 소각',()=>{
  const e=newRun();
  eq(e(`var results=new Set();
    for(let i=1;i<25;i++){
      reset(i);room("endlessFeast");choose(0);choose(0);const o=choose(0);
      if(o.reward && (o.reward.length!==3||o.reward.some(k=>!["epic","legend"].includes(GAME_ESSENCES[k].grade))))throw Error("등급");
      results.add(o.reward?"정수":run.party.soul);
    }
    results.size`),2);
  eq(e('reset();room("endlessFeast");choose(2);RunEvent.battleSetup().enemies.length'),3);
  eq(e('reset();room("shortVault");choose(1).reward.length'),3);
  ok(e('reset();room("shortVault");var before=run.party.inv.length;choose(2);run.party.inv.length===before-1 && run.party.soul>0'));
});
test('촛불의 문은 첫 번째 큰 한 방만 거르고 갑옷의 문은 2페이즈 첫 두 행동만 거른다',()=>{
  const e=newRun();
  ok(e('room("threeDoors");choose(0);var st=king(),u=King.get(st);Combat.endTurn(st);Combat.endTurn(st);u.king.step===3 && !u.intent'));
  ok(e('for(let i=0;i<3;i++)Combat.endTurn(st);u.king.step===3 && !!u.intent'));
  ok(e('reset();room("threeDoors");choose(1);st=king();u=King.get(st);Combat.damage(st,null,u,Math.floor(u.hp*0.4),"phys",true);u.phase===1&&!u.intent&&!u.intent2'));
  ok(e('Combat.endTurn(st);!!u.intent && !!u.intent2'));
});
test('왕의 전투는 run.keep의 유품 수를 읽는다',()=>{
  const e=newRun();
  eq(e('var hp0=King.get(king()).maxHp;run.keep=[1,3];Math.round(King.get(king()).maxHp/hp0*100)'),92);
});
test('조용한 문과 눈물은 3페이즈에만 6%씩. 왕 이외의 전투는 바뀌지 않는다',()=>{
  const e=newRun();
  for(const index of [2,3]){
    e('reset();run.keep=[3];room("threeDoors");RunEvent.setFlag("kingDark");var hp=run.party.members[0].maxHp;choose('+index+');var st=king(),u=King.get(st);');
    eq(e('EVENT_CONFIG.act5.doors.filter(RunEvent.flag)'),['kingSlow']);
    eq(e('run.party.members[0].maxHp===hp'),index===3);
    eq(e('u.phase=2;King.enter(st,u);KingSide.acts(u)[0].fx[0].k/Boss.phaseData(u).acts[0].fx[0].k'),1.06);
    ok(e('!Combat.begin({allies:[{key:"a"}],enemies:[{key:"ghoul"}],kingDoor:"kingSlow",seed:1}).enemies[0].door'));
  }
});
