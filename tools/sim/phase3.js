// 최종 계획 3단계. node tools/sim/phase3.js start 0 300 > start.jsonl
// node tools/sim/phase3.js compare start.jsonl 1 2 3 step stepbox2 stepbox3 stepsell
// 2막 보스 돌파까지 같은 원정을 진행한 뒤 마을 정비 직전에서 분기한다.
'use strict';
const fs = require('fs'), path = require('path');
const { ROOT, RULE_FILES } = require('../../tests/lib');
const { AI } = require('./real');
const rules = RULE_FILES.map(f => fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');

// 많은 출발 조건을 비교하기 위한 간이 카드 선택. 전투 판정은 게임 엔진을 쓴다.
// 적을 쓰러뜨리는 공격과 부상 회복 우선. 매 턴 사용 불가 카드만 교체한다.
function quick(st) {
  let best = { v:0 };
  for (const c of st.hand) {
    if (Combat.cannotPlay(st,c)) continue;
    const d = Combat.data(c), u = BattleState.unitById(st,c.owner), cost = Combat.cost(st,c);
    for (const p of pickSets(st,c)) {
      const targets = p ? p.map(k => BattleState.unitById(st,k)) : Combat.autoTargets(st,c);
      const t = targets[0] || u;
      let v = d.type==='attack' ? 4 : d.type==='skill' ? 2 : 0;
      for (const f of d.fx) {
        if (f.op==='dmg') {
          for (const foe of targets.length ? targets : [null]) {
            const n = Fx.calc(u,foe,f,c)*(f.hits || 1);
            v += foe ? Math.min(n,foe.hp+foe.shield)+(n >= foe.hp+foe.shield ? 19 : 0) : n;
          }
        } else if (f.op==='heal') {
          for (const a of targets.length ? targets : [u]) v += 1.45*Math.min(a.maxHp-a.hp,Fx.calc(u,a,f,c));
        } else if (f.op==='shield') v += Fx.calc(u,t,f,c)*0.57*(1-t.hp/t.maxHp/2)/(1+t.shield/10);
        else if (f.op==='ap') v += (f.n||0)*0.9;
        else if (f.op==='status') v += f.key==='stun' ? 20 : 4;
        else if (f.op==='draw') v += 3;
      }
      v = (v + (d.sin ? 38 : 0))/(10+Math.max(0,cost));
      if (v>best.v) best={v,c,p};
    }
  }
  return best;
}

function configure() {
  let log, trialDepth=0, row, mode;
  const originalTrial=trial, originalTown=doTown, leave=Run.leaveTown;
  trial = function(f) {
    trialDepth++;
    try { return originalTrial(f); } finally { trialDepth--; }
  };
  // trial에서 가상으로 구매한 내역은 제외한다.
  for (const name of ['hire','refreshTavern','buyFood','buyEssence','buyGear','buyRelic','buyKey','refreshShop','templeRemove','smithUp']) {
    const original=Run[name];
    Run[name]=function(...args) {
      const before=run.gold, inTown=!!run.town;
      const r=original.apply(this,args);
      if (!trialDepth && before>run.gold) {
        const stats=inTown ? row.cost : log.shop;
        stats[name]=(stats[name]||0)+before-run.gold;
        if (name==='smithUp' && r && r.lv===3 && !log.firstMax) log.firstMax=row.act;
      }
      return r;
    };
  }
  const choose=RunEvent.choose;
  RunEvent.choose=function(...args) {
    const before=run.keys||0,act=run.act;
    const out=choose.apply(this,args);
    if (!trialDepth && before>run.keys) log.keys[act]=(log.keys[act]||0)+before-run.keys;
    return out;
  };
  // 비교 조건은 측정 프로세스 안에서만 교체한다.
  Run.smithLeft=()=>run.town ? Math.max(0,(run.town.act===1 ? 1 : mode.startsWith('step') ? Math.min(3,run.town.act) : Number(mode[0]))-(run.town.smith||0)) : 0;
  Run.smithPrice=it=>SMITH_CONFIG.base[Gear.data(it.key).grade]*((it.lv||0)+1)*((run.town.smith||0)+1);
  doTown=function(L) {
    row={act:run.town.act,g:run.gold,k:run.keys||0,n:run.party.members.length,cost:{}};
    log.town.push(row);
    if (row.act>=2) {
      if (mode.endsWith('sell') && run.keys>1) {
        row.sold=run.keys-1; run.gold+=20*row.sold; run.keys=1;
      }
      if (mode.includes('box') && run.keys>=Number(mode.at(-1))) {
        const key=Gear.rollCommon(Rng.make(run.seed+row.act*7919),[0,75,25,0]);
        if (Gear.gain(run.party,key,0,run.act)) {
          row.box=key; run.keys-=Number(mode.at(-1));
        }
      }
    }
    originalTown(L);
  };
  Run.leaveTown=function() {
    for (let i=0;i<2 && Run.smithLeft();i++) {
      const t=Run.smithTargets().filter(x=>x.m && !Run.smithWhy(x.ref)).sort((a,b)=>gearVal(b.it)-gearVal(a.it))[0];
      if (!t || !Run.smithUp(t.ref)) break;
    }
    Object.assign(row,{gold:run.gold,keys:run.keys||0,m:run.party.members.length,smith:run.town.smith||0});
    return leave();
  };
  return function(seed,save,condition) {
    mode=condition; log={seed,mode,town:[],keys:{},shop:{}};
    const r=JSON.parse(realRun(seed,save));
    if (mode==='start' && run.town?.act===2) { run.over=null; log.save=Run.write(); }
    log.act=run.act; log.end=r.end; log.boss=Object.fromEntries(Object.entries(r.f).filter(([k])=>k.endsWith('boss')));
    return log;
  };
}
let ai=AI;
for (const [a,b] of [
  ['if (Run.inTown() && realStop)',"if (Run.inTown() && realStop && run.town.act===2)"],
  ['tryDeal(st); var b = bestPlay(st);',`if (!g) for (const c of st.hand.slice()) if (Combat.cannotPlay(st,c)) Piles.redraw(st,c.uid);
      if (st.wearer) tryKeep(st); var b = quick(st);`],
  ['s = 0, N = 3;', 's = 0, N = 1;']
]) {
  if (ai.split(a).length!==2) throw Error('real.js 측정 위치 확인 '+a);
  ai=ai.replace(a,b);
}
const play=new Function('localStorage','stop',rules+'\n;'+ai+'\n;realStop=stop;choosePending=autoPending;'+quick+'\nreturn ('+configure+')();')({},process.argv[2]==='start');
const [cmd,first,...args]=process.argv.slice(2);
if (cmd==='start') {
  for(let i=Number(first);i<Number(args[0]);i++) console.log(JSON.stringify(play(101+i*7919,null,'start')));
} else if (cmd==='compare') {
  for (const line of fs.readFileSync(first,'utf8').trim().split('\n')) {
    const {seed,save}=JSON.parse(line);
    if(save) for(const mode of args) console.log(JSON.stringify(play(seed,save,mode)));
  }
}
