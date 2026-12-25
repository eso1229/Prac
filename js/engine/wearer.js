// 새 그릇. 노린 몸과 이미 들어간 몸을 따로 기억한다. 예고를 그리거나 피해를 미리 볼 때는 난수를 쓰지 않는다.
const Wearer = {
  boss(st) { return st.wearer && BattleState.unitById(st, st.wearer.uid); },
  living(st) { return BattleState.living(st,"ally"); },
  prepare(st) {
    const u = st.enemies.find(e => e.key === "kingWearer");
    if (!u) return;
    u.phase = 0;
    u.hp = u.maxHp = Math.floor(u.maxHp * WEARER.hp[Wearer.living(st).length-1]);
    st.wearer = {uid:u.uid, aim:null, last:null, host:null, turns:0, used:[], plays:{}, shared:0, rounds:0};
  },
  note(st,what,id) { Events.emit(st,"wearer",{what, unit:id || st.wearer.uid}); },
  start(st) {
    const w = st.wearer;
    w.plays = {};
    w.shared = 0;
    // 할퀴기는 두 번 따로 뽑는다. 도발이나 사망이 있어도 살아 있는 후보 중 같은 순위로 정한다.
    w.targets = Array.from({length:WEARER.hits},()=>Rng.shuffle(st.rng,Wearer.living(st).map(a=>a.uid)));
  },
  played(st,u) {
    const w = st.wearer;
    w.plays[u.uid] = (w.plays[u.uid] || 0) + 1;
    if (w.aim===u.uid && w.plays[u.uid]===WEARER.resist) Wearer.note(st,"resist",u.uid);
  },
  resist(w) { return !!w.aim && w.plays[w.aim] >= WEARER.resist; },
  borrow(st,id) {
    const pool = st.hand.concat(st.deck,st.discard).filter(c => {
      if (c.owner!==id || c.temp || c.sin) return false;
      const d = GAME_CARDS[EssUp.baseId(c.id)];
      return !d.curse && !d.sin && ["attack","defense","skill"].includes(d.type);
    });
    return pool.length ? EssUp.baseId(Rng.pick(st.rng,pool).id) : null;
  },
  mark(st) {
    const w = st.wearer, live = Wearer.living(st);
    if (live.length < 2) return;
    const pool = live.filter(a=>a.uid!==w.host);
    const fresh = pool.filter(a=>a.uid!==w.last);
    const first = (fresh.length ? fresh : pool).sort((a,b)=>
      (w.plays[a.uid] || 0)-(w.plays[b.uid] || 0) || a.pos-b.pos)[0];
    w.last = w.aim = first.uid;
    w.want = Wearer.borrow(st,w.aim);
    Wearer.note(st,"aim",w.aim);
  },
  leave(st) {
    const w = st.wearer;
    if (w.host) Wearer.note(st,"free",w.host);
    w.host = w.card = null;
    w.turns = 0;
  },
  clean(st) {
    const w = st.wearer, solo = Wearer.living(st).length < 2;
    if (w.host && (solo || !BattleState.unitById(st,w.host).hp)) Wearer.leave(st);
    if (w.aim && (solo || !BattleState.unitById(st,w.aim).hp)) w.aim = w.want = null;
  },
  phase(st,u) {
    if (u.phase || !u.hp || u.hp >= u.maxHp * WEARER.phase) return;
    Wearer.leave(st);
    st.wearer.aim = st.wearer.want = null;
    u.phase = 1;
    Events.emit(st,"phase",{unit:u.uid,phase:2,line:WEARER.phaseLine});
  },
  // 배고픔과 혼자일 때의 소모는 방어막을 무시하지만 막타가 되지는 않는다.
  lose(st,u,pct,hungry) {
    const n = Math.min(u.hp-1, Math.floor(u.maxHp*pct));
    if (n>0) {
      u.hp -= n;
      Events.emit(st,"sacrifice",{unit:u.uid,amount:n,left:u.hp});
    }
    if (hungry) { u.hungry=true; Wearer.note(st,"hungry"); }
    Wearer.phase(st,u);
  },
  share(st,t,n) {
    const w = st.wearer;
    if (t.uid!==w.uid || !w.host) return n;
    const a = BattleState.unitById(st,w.host);
    const part = Math.min(Math.floor(n*WEARER.share),Math.floor(a.maxHp*WEARER.shareCap)-w.shared);
    if (part<=0) return n;
    w.shared += part;
    Combat.damage(st,null,a,part,"mag");
    return n-part;
  },
  hand(id) {
    const b = WEARER.borrow, d = GAME_CARDS[id] || {type:"attack",cost:0,fx:[]};
    const i = Math.min(b.attack.length-1,Math.floor(d.cost/b.costStep));
    if (d.type==="defense") return {k:b.defense, shield:b.shield[i]};
    if (d.type==="skill") return {k:b.skill,mag:true,all:true,soot:b.soot};
    const all = /All/.test(d.target?.type || d.target);
    return {k:(all ? b.all : b.attack)[i], mag:(d.fx || []).some(f=>f.op==="dmg" && f.kind==="mag"), all};
  },
  // 한 턴에 공격은 한 종류. 2페이즈에는 이전 몸의 공격을 먼저 하고 새 몸으로 넘어간다.
  plan(st) {
    const w=st.wearer, u=Wearer.boss(st), live=Wearer.living(st);
    if (!u.hp || !live.length || !Status.canAct(u) || w.ice) return {name:"wait", targets:[]};
    const solo=live.length===1, enter=!solo && w.aim && !w.shoe && !Wearer.resist(w);
    const host=w.host || (enter ? w.aim : null);
    const ash=!u.phase && !host && !w.aim && (!solo || st.turn===1);
    const id=w.host ? w.card : w.want;
    const f=host ? Wearer.hand(id) : ash ? {k:WEARER.ash,mag:true,all:true,soot:WEARER.soot} : {k:WEARER.claw};
    const pool=live.filter(a=>a.uid!==host);
    const taunt=pool.find(a=>Status.has(a,"taunt"));
    const targets=f.all ? pool : w.targets.slice(0,host?1:WEARER.hits).map(order =>
      taunt || pool.slice().sort((a,b)=>order.indexOf(a.uid)-order.indexOf(b.uid))[0]);
    const growth=u.phase ? 1+w.rounds*WEARER.growth : 1;
    const k=f.k*growth*WEARER.power[live.length-1];
    const fx={op:"dmg",k,stat:f.mag?"mag":"atk",kind:f.mag?"mag":"phys"};
    return {...f, name:host?"hand":ash?"ash":"claw", id, targets, fx};
  },
  strike(st,u,p) {
    if (!u.hp || !p.targets.length) return;
    Events.emit(st,"enemy_act",{unit:u.uid,act:p.name,name:TEXT.wearer[p.name],kind:"attack",targets:p.targets.map(a=>a.uid)});
    if (p.shield) Combat.gainShield(st,u,Math.floor(u.maxHp*p.shield));
    u.aoeAct=!!p.all;
    for (const t of p.targets) {
      if (!u.hp || st.over) break;
      const target=t.hp ? t : !p.all && Wearer.living(st).find(a=>a.uid!==st.wearer.host);
      if (target) Fx.one(st,{owner:u,targets:[target],single:!p.all,kills:0},p.fx);
    }
    u.aoeAct=false;
    if (p.soot) Court.addSoot(st,p.soot);
  },
  act(st,u) {
    const w=st.wearer, phase=u.phase, p=Wearer.plan(st), shoe=w.shoe;
    w.ice=w.shoe=false;
    if (phase) w.rounds++;
    if (p.name==="wait") {
      if (w.host && --w.turns<=0) Wearer.leave(st);
      Wearer.note(st,"wait");
      return;
    }
    if (Wearer.living(st).length===1) {
      Wearer.strike(st,u,p);
      if (u.hp) Wearer.lose(st,u,shoe ? WEARER.hunger*WEARER.shoes : WEARER.alone,shoe);
      return;
    }
    const inside=!!w.host;
    if (inside) {
      Wearer.strike(st,u,p);
      if (w.host && --w.turns<=0) Wearer.leave(st);
      if (!phase || !u.hp) return;
    }
    if (w.aim) {
      if (shoe || Wearer.resist(w)) Wearer.lose(st,u,WEARER.hunger*(shoe?WEARER.shoes:1),true);
      else {
        w.host=w.aim; w.card=w.want; w.turns=WEARER.stay[phase];
        Wearer.note(st,"enter",w.host);
      }
      w.aim=w.want=null;
    }
    if (!inside) Wearer.strike(st,u,p);
    if (u.hp && u.phase===phase && (phase || p.name==="ash")) Wearer.mark(st);
  },
  can(st,i) {
    const w=st.wearer;
    if (!w || st.over || st.phase!=="player" || st.pending || w.usedTurn===st.turn || w.used.includes(i) || !EVENT_CONFIG.keep.rooms[i]) return false;
    if (Wearer.living(st).length===1) return true;
    return i===1 ? !!w.host : i===2 ? !!w.aim && !Wearer.resist(w) : true;
  },
  use(st,i) {
    if (!Number.isInteger(i) || !Wearer.can(st,i)) return false;
    const w=st.wearer;
    w.usedTurn=st.turn; w.used.push(i);
    Wearer.note(st,"keep"+i);
    if (i===1) { Wearer.leave(st); Wearer.lose(st,Wearer.boss(st),WEARER.hunger,true); }
    if (i===2) w.shoe=true;
    if (i===3) w.ice=true;
    if (i===4) Wearer.living(st).forEach(a=>Fx.heal(st,a,Math.floor(a.maxHp*WEARER.letter),true));
    return true;
  },
};
