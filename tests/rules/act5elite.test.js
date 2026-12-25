// 해 뜨지 않는 궁정 2단계
'use strict';
const {load, test, eq, ok} = require('../lib');

function setup(...keys) {
  const ev = load();
  ev(`var st=Combat.begin({seed:1, allies:Array.from({length:4},(_,i)=>({key:'a'+i,hp:1000})),
    enemies:${JSON.stringify(keys)}.map(key=>({key,hp:1000}))});
    var A=st.allies,E=st.enemies,u=E[0],v=E[1];
    function act(e,act){e.intent={act}; Combat.enemyAct(st,e)}
    function down(e){for(const a of A){Court.touch(st,[e]);Court.finish(st,{owner:a.uid})}}
    function moves(){return Events.take(st).filter(x=>x.type==="enemy_act").map(x=>x.act)}
    moves();`);
  return ev;
}
test('5막 재상 · 맨 앞의 실제 행동만, 재무관의 셈은 한 번만 쓴다',()=>{
  const ev=setup('courtTreasurer','redChancellor','hornedServant');
  eq(ev('u.tally=90;act(u,"levy");act(E[2],"deepBow");act(v,"courtOrder");moves()'),['levy','deepBow','courtOrder','levy']);
  eq(ev('[u.tally,1000-A[0].hp]'),[0,Math.floor(ev("u.mag")*.4*1.9)+Math.floor(ev("u.mag")*.4)]);
  eq(ev('st.turn++;act(v,"courtOrder");CourtElite.end(st);[moves(),!!st.pendingOrder]'),[['courtOrder'],false]);
});
test('5막 재상 · 시종이 꿇으면 뒤의 전령이 내리꽂기 대신 실제로 쓴 깃털 반복, 전원 무릎이면 무효',()=>{
  const ev=setup('hornedServant','redChancellor','tornHerald');
  eq(ev('down(u);CourtElite.receiver(st,v,true).key'),'tornHerald');
  eq(ev('act(v,"courtOrder");act(E[2],"heraldDive");moves()'),['courtOrder','feather','feather']);
  eq(ev('down(E[2]);act(v,"courtOrder");CourtElite.end(st);moves()'),['courtOrder']);
});
test('5막 재상 · 혼자 남아도 예고는 유지하고 다음 예고부터 교체',()=>{
  const ev=setup('redGuard','redChancellor');
  eq(ev('v.intent={act:"courtOrder"};Combat.damage(st,null,u,1000,"phys",true);Mon.refresh(st);Combat.acts(v).map(a=>a.id)'),['redBlade','fell']);
  eq(ev('Combat.enemyAct(st,v);CourtElite.end(st);moves()'),['courtOrder']);
  ok(ev('Combat.chooseIntents(st);["redBlade","fell"].includes(v.intent.act)'));
});
test('5막 서기관 · 그을음만 수집, 원래 비용, 3장 초과 시 가장 오래된 재부터 버린다',()=>{
  const ev=setup('burningScribe');
  eq(ev(`function add(id){let c={uid:st.nextUid++,id,owner:A[0].uid,free:true,sootTurn:st.turn};st.hand.push(c);return c}
    Piles.exileCard(st,add("devStab"));u.ashCards.length`),1);
  eq(ev(`for(const id of ["devStab","devFreeze","devStab"])add(id);Court.handEnd(st);
    u.ashCards.map(c=>[c.id,c.cost===GAME_CARDS[c.id].cost])`),[['devStab',true],['devFreeze',true],['devStab',true]]);
});
test('5막 서기관 · 첫 공격, 빈손, 공격 상한, 방어와 스킬 되읽기',()=>{
  const ev=setup('burningScribe');
  eq(ev('act(u,"reread");[4000-A.reduce((s,a)=>s+a.hp,0),Combat.acts(u).map(a=>a.id)]'),[22,['emberCopy','underline']]);
  eq(ev('u.ashCards=[{type:"attack",cost:100},{type:"defense"},{type:"skill"}];act(u,"reread");4000-A.reduce((s,a)=>s+a.hp,0)'),52);
  eq(ev('act(u,"reread");u.shield'),32);
  eq(ev('act(u,"reread");[st.soot,u.ashCards.length,4000-A.reduce((s,a)=>s+a.hp,0)]'),[2,0,76]);
});
test('5막 검 · 세 걸음 반복, 무릎 즉시 초기화, 일으켜도 심판 취소',()=>{
  const ev=setup('throneSword','hornedServant');
  eq(ev('Array.from({length:5},()=>{let id=u.intent.act;Combat.enemyAct(st,u);Combat.chooseIntents(st);return id})'),['swordAim','swordLift','throneJudgment','swordAim','swordLift']);
  eq(ev('down(u);[u.swordStep,!!u.intent]'),[1,false]);
  eq(ev('act(v,"deepBow");[!!u.kneelUntil,!!u.intent]'),[false,false]);
  eq(ev('Combat.chooseIntents(st);u.intent.act'),'swordAim');
});
test('5막 엘리트 · 도감과 기본·강화 여섯 조합 저장 복사 및 완주',()=>{
  const ev=load();
  eq(ev(`var elite=GAME_ENCOUNTERS[5].elite, combos=elite.flatMap(c=>[c.base,c.strong].map(enemies=>({name:c.name,enemies})));
    combos.map(c=>c.enemies.length)`),[2,3,2,3,2,3]);
  ok(ev('Codex.groups("enemy").some(g=>elite.every(c=>g.keys.includes(c.id)))'));
  eq(ev(`combos.map((c,i)=>{
    let s=Combat.begin({ ...DEV_SETUPS.court, seed: i+1, enemies:c.enemies.map(k=>Run.scaled(k,5,"elite")), scale:Run.scale(5,"elite") });
    for(let j=0;j<500 && !s.over;j++){
      s=JSON.parse(JSON.stringify(s));
      if(s.pending){ Piles.choose(s,s.pending.options.slice(0,Piles.chooseCount(s)));continue; }
      let card=s.hand.find(c=>!Combat.cannotPlay(s,c) && Combat.data(c).type==="attack") || s.hand.find(c=>!Combat.cannotPlay(s,c));
      if(!card){Combat.endTurn(s);continue;}
      let picks=[];
      for(let i=0;i<Combat.pickCount(s,card);i++) picks.push(Combat.targets(s,card,picks).find(id=>!picks.includes(id)));
      if(!Combat.play(s,card.uid,picks)) throw Error(c.name);
      Events.take(s);
    }
    return s.over ? null : c.name;
  }).filter(Boolean)`),[]);
});
