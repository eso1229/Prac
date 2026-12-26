// node tools/sim/party-choice.js 36 > party.csv
// 정수 편성 대안의 독립 전투 비교. 파일에서 읽은 규칙을 별도 공간에서 실행한다.
// 테스트 AI는 공개 의도만 보고 중독 누적, 아군 방어, 저체력 적 마무리를 우선한다.
// 실제 원정 승률이 아니다. 파티 크기가 같은 행끼리만 같은 자원이다.
'use strict';
const fs=require('node:fs');
const {ROOT,RULE_FILES}=require('../../tests/lib');
const {AI}=require('./real');
const rules=RULE_FILES.map(f=>fs.readFileSync(ROOT+'/'+f,'utf8')).join('\n;\n');

function compare(N) {
  // 같은 이름이 반복되면 그 장수까지 우선한다.
  const keep={
    sentinel:['sentinelShout','holdFast'], gatekeeper:['shieldWall','counterStance','shieldWall'],
    graveKeeper:['shieldUp','keeperCry','shieldBash'], shieldKnight:['shieldCharge','stepIn','steadfast'],
    viperTamer:['venom','poisonFog','poisonBlade'], bloated:['rotBreath','burst'], apprentice:['manaBolt','manaBolt'],
    herald:['dispatch','throwDagger'], hunter:['aimShot','aimShot'], archer:['fireArrow','arrowRain'],
    wanderSoldier:['slash','slash'], pilgrim:['pilgrimage','staffStrike'],
    drummer:['warDrum','restBeat','marchDrum'], corpsePriest:['blessing','blackPrayer','blessing']
  };
  const builds=[['sentinel','gatekeeper','graveKeeper','shieldKnight'],['viperTamer','bloated','apprentice','herald'],
    ['hunter','archer','wanderSoldier'],['drummer','corpsePriest','pilgrim']];
  const spread=BattleState.spread, act2=ENEMY_SCALE.act[2].kind;
  const normal=()=>{};
  const shield=c=>GAME_CARDS[c.id].fx.some(f=>f.op==='shield');
  const damage=c=>GAME_CARDS[c.id].fx.some(f=>f.op==='dmg'||f.key==='poison');
  function decide(st){
    const A=BattleState.living(st,'ally'), E=BattleState.living(st,'enemy');
    const pressure=E.some(u=>[u.intent,u.intent2].some(it=>it&&Combat.act(u,it.act)?.fx.some(f=>f.op==='dmg')));
    let best=0,move=null;
    for(const c of st.hand) {
      if(Combat.cannotPlay(st,c)) continue;
      const u=BattleState.unitById(st,c.owner), d=GAME_CARDS[c.id], cost=Combat.cost(st,c);
      for(const p of pickSets(st,c)) {
        const t=p?BattleState.unitById(st,p[0]):null;
        const attack=t && t.side==='enemy';
        let value=0;
        if (shield(c)) {
          const targets=t?[t]:A;
          for(const a of targets) {
            const need=Math.max(0, (a.status.taunt?56:34)-a.shield);
            value+=Math.min(need,Fx.calc(u,a,d.fx.find(f=>f.op==='shield'),c)) *
              (pressure?1.12:0.1)*(1.6-a.hp/a.maxHp*0.6);
          }
          if(pressure && d.fx.some(f=>f.key==='taunt') && !u.status.taunt) value+=18;
        }
        if (d.type==='attack') {
          const f=d.fx.find(f=>f.op==='dmg');
          if(f) for(const a of attack?[t]:E) {
            const n=Fx.calc(u,a,f,c);
            value+=Math.min(n,a.hp+a.shield)+(a.hp+a.shield<=n?65:0)+6*(1-a.hp/a.maxHp);
          }
        }
        for(const f of d.fx) if(f.key==='poison') {
          for(const a of attack?[t]:E) {
            const n=f.op==='multStatus'?Math.min(a.status.poison||0,f.cap??Infinity):Fx.statusAmount(u,f);
            value+=Math.min(a.hp,n*3.6);
          }
        }
        if(c.id==='dispatch'||c.id==='pilgrimage') value+=20;
        if(['blessing','restBeat','swell'].includes(c.id)) {
          const a=t||u;
          if(!a.status.regen) value+=Math.min(30,a.maxHp-a.hp);
        }
        if(['steadfast','warDrum','blackPrayer','marchDrum'].includes(c.id)) value+=16;
        value-=cost*0.49;
        if(value>best){best=value;move={c,p};}
      }
    }
    return move;
  }
  function runFight(setup) {
    const st=Combat.begin(setup);
    let up=0,both=0,all=0,n=0;
    for(;n<80 && !st.over;n++) {
      autoPending(st);
      const live=BattleState.living(st,'ally');
      if(st.hand.some(shield)) up++;
      if(st.hand.some(shield)&&st.hand.some(damage)) both++;
      if(live.every(u=>st.hand.some(c=>c.owner===u.uid))) all++;
      for(let j=0;j<40 && !st.over;j++){
        const m=decide(st);
        if(!m) {
          const swap=st.hand.find(c=>Piles.canRedraw(st,c));
          if(swap && Piles.redraw(st,swap.uid)) continue;
          break;
        }
        if(!Combat.play(st,m.c.uid,m.p)) throw Error(m.c.id);
        autoPending(st); Combat.result(st);
      }
      if(!st.over){Combat.endTurn(st);autoPending(st);Combat.result(st);}
      st.events=[];
    }
    if(!st.over) throw Error('unfinished');
    const ratio=st.allies.reduce((s,a)=>s+Math.max(0,a.hp),0)/setup.allies.reduce((s,a)=>s+a.maxHp,0);
    return [+ (st.over==='win'),+(st.over==='win'&&st.allies.every(u=>u.hp>0)),ratio.toFixed(4),n,up,both,all];
  }
  console.log('act,kind,size,seed,mode,deck,win,clean,hp,turns,shield,both,all');
  for(const act of [2,3]) for(const kind of ['elite','boss']) for(let i=0;i<N;i++) for(const size of [1,2,3,4]) {
    const seed=1709+i*7919;
    Run.create(seed);run.act=act;
    const p=run.party;
    if(size===1) Party.release(p,p.members[1].key);
    while(p.members.length<size) Party.recruit(p);
    p.soul=500;
    p.members.forEach((m,j)=>{
      const ess=size===1?['graveKeeper','gatekeeper','viperTamer','bloated']:builds[j];
      for(let y=0;y<act+1;y++) if(!Level.up(p,m.key,size===1 && y%2?'mag':['def','mag','atk','mag'][j]))throw Error('level');
      for(const k of ess) if(!Party.equipNew(p,m.key,k)) throw Error(k);
      for(const k of ['rustySword','ironHelm','quiltedArmor','greaves']) if(!Gear.gain(p,k,0,act)||!Gear.equip(p,m.key,0)) throw Error(k);
      m.hp=m.maxHp;
    });
    const pool=GAME_ENCOUNTERS[act].elite;
    const keys=kind==='boss'?Run.bossLineup(act):pool[i%pool.length][i%2?'strong':'base'];
    for(const mode of ['base','pick','once','spread','slots','crew','combined','opening','hard','hardOpen','live']) {
      // opening은 3인 이상 첫 턴만, hard는 2막 엘리트 수치까지 올린 대조군.
      if(mode==='opening' && size<3 || ['hard','hardOpen'].includes(mode) && (act!==2 || kind!=='elite')) continue;
      ENEMY_SCALE.act[2].kind=['hard','hardOpen','live'].includes(mode)?act2:undefined;
      BattleState.spread=['spread','combined','live'].includes(mode)?spread:normal;
      if (size>=3 && ['opening','hardOpen'].includes(mode)) BattleState.spread=(st,n)=>{if(st.turn===1) spread(st,n);};
      for(const id of ['dispatch','steadfast','warDrum']) GAME_CARDS[id].once=!['base','pick','spread','slots'].includes(mode);
      for(const m of p.members) for(const e of m.essences) {
        delete e.bench;
        if(!['pick','slots','crew','combined','opening','hard','hardOpen','live'].includes(mode))continue;
        const ids=EssUp.cards(e).flatMap(c=>Array(c.n).fill(c.id));
        const cut=mode==='pick'?ids.length-Math.ceil(ids.length/2):EssUp.plan(e,size).limit;
        for(const id of keep[e.key].slice(0,ids.length-cut)){
          const j=ids.indexOf(id); if(j<0)throw Error(id); ids.splice(j,1);
        }
        ids.length=cut;
        if(mode==='pick') e.bench=ids;
        else if(!Party.setBench(p,m.key,e,ids)) throw Error(e.key);
      }
      const allies=Party.battleAllies(p),deck=Combat.buildDeck(allies);
      if(mode==='pick'){ // 동료 수 제한 없이 3·4장 중 2장, 5장 중 3장. 이 조합에는 기본·장비 카드가 없다.
        deck.length=0;
        for(const a of allies)for(const e of a.essences)for(const c of EssUp.inDeck(e,4))
          for(let x=0;x<c.n;x++)deck.push({id:c.id,owner:a.key});
      }
      const row=runFight({seed,allies,deck,grow:Level.party(p),enemies:keys.map(k=>Run.scaled(k,act,kind)),scale:Run.scale(act,kind),food:40,gold:80});
      console.log([act,kind,size,seed,mode,deck.length,...row].join(','));
    }
  }
}
new Function('N',rules+'\n;'+AI+'\n;('+compare.toString()+')(N)')(+process.argv[2]||36);
