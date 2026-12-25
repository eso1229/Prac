// 일어선 왕의 곁과 몸. 무릎을 꿇어 행동을 잃어도 이미 시작한 의식·거래의 기한은 흐른다.
const KingSide = {
  summons(st,key) { return BattleState.living(st,"enemy").filter(t => t.key === key); },
  acts(u) {
    const k = u.king, acts = Boss.phaseData(u).acts;
    const factor = u.phase === 2 ? 1 + k.turns * King.growth(u) / 100 : k.past[2] === "frostBroker" ? KING.broker : 1;
    return acts.map(a => ({...a, fx:a.fx.map(f => f.op === "dmg" ? {...f,k:f.k*factor} : f)}));
  },
  intent(st,u) {
    const acts = KingSide.acts(u), k = u.king;
    const ids = u.phase === 2 ? acts.map(a=>a.id) :
      [st.turn % 2 ? "kingSlash" : "kingSweep", acts.find(a=>a.step === k.step).id];
    ids.forEach((id,i) => {
      u[i ? "intent2" : "intent"] = {act:id,chain:true,target:null};
      Events.emit(st,"intent",{unit:u.uid,act:id,kind:Combat.actKind(acts.find(a=>a.id===id)),second:!!i});
    });
  },
  summon(st,u,key) {
    const x = Mon.summon(st,u,key);
    if (!x) return null;
    const crown = key === "kingCrown";
    x.hp = x.maxHp = Math.max(1,Math.floor(u.maxHp*(crown ? KING.crownHp : KING.servantHp)));
    if (!crown) x.atk = Math.round(u.atk*KING.servantAtk);
    return x;
  },
  shell(st,t,n) {
    if (t.status.iceShell) Status.remove(st,t,"iceShell");
    Status.apply(st,t,"iceShell",n,t);
  },
  call(st,u) {
    const k=u.king, [,,body,side]=k.past, frost=body==="frozenColossus";
    if (side === "standIn") {
      if (k.crown) return;
      const crown = KingSide.summon(st,u,"kingCrown");
      if (!crown) return;
      k.crown = crown.uid;
      k.until = st.turn + KING.crownTurns;
      if (frost) KingSide.shell(st,crown,KING.shell);
    } else if (side === "crownPriest") {
      const allies = BattleState.living(st,"ally");
      if (allies.length > 1) {
        k.rite = {target:Rng.pick(st.rng,allies).uid, lost:0, turn:st.turn};
        King.note(st,u,"rite",k.rite.target);
      }
      if (frost) KingSide.shell(st,u,KING.shell);
    } else {
      const group = KingSide.summons(st,"courtServant");
      while (group.length < KING.servants) {
        const x=KingSide.summon(st,u,"courtServant");
        if (!x) break;
        group.push(x);
      }
      if (frost) for (const t of [u,...group]) KingSide.shell(st,t,KING.sharedShell);
    }
  },
  // 사라진 소환물은 처치로 세지 않는다.
  dismiss(st,x) {
    if (!x || !x.hp) return;
    x.hp=0;
    x.diedAt=st.eventSeq;
    x.intent=null;
    x.vanished=true;
    Events.emit(st,"death",{unit:x.uid,vanish:true});
    Pos.fill(st,"enemy");
    Mon.refresh(st);
  },
  onDeath(st,t) {
    const u=King.get(st);
    if (!u || !u.hp) return;
    const k=u.king;
    if (!u.phase && k.step===3 && k.aim===t.uid && BattleState.living(st,"ally").length) {
      k.aim=Combat.aimAlly(st,u).uid;
      if (u.intent) u.intent.target=k.aim;
      King.note(st,u,"aim",k.aim);
    }
    if (u.phase!==1) return;
    if (t.uid===k.crown) delete k.crown;
    if (t.key==="courtServant") {
      if (k.past[2]==="frozenColossus" && u.status.iceShell) Status.remove(st,u,"iceShell");
      if (!KingSide.summons(st,t.key).length) k.number=0;
    }
    if (k.rite && (t.uid===k.rite.target || BattleState.living(st,"ally").length<2)) delete k.rite;
  },
  start(st,u) {
    const k=u.king;
    if (u.phase!==1) return;
    if (k.due && k.due<=st.turn) {
      delete k.due;
      switch (k.past[3]) {
        case "standIn": Combat.gainShield(st,u,Math.floor(u.maxHp*KING.debtShield)); break;
        case "crownPriest": st.ap=Math.max(0,st.ap-KING.debtAp); break;
        case "mergedCrowd": {
          const x=KingSide.summon(st,u,"courtServant");
          if (x) x.intent=Combat.pickIntent(st,x,null);
          break;
        }
      }
      King.note(st,u,"paid");
    }
    if (k.past[2]==="mirrorLady" && (k.past[3]!=="mergedCrowd" || KingSide.summons(st,"courtServant").length)) {
      k.number=Rng.pick(st.rng,KING.mirror);
      King.note(st,u,"mirror",k.number);
    }
  },
  play(st,u,card) {
    const k=u.king;
    if (k.number && st.turnPlays===k.number) k.reflection={uid:card.uid,owner:card.owner,by:{}};
  },
  lost(st,src,t,loss) {
    const u=King.get(st);
    if (!u || u.phase!==1 || !loss || t.side!=="enemy") return;
    const k=u.king, r=k.reflection;
    const mirrored=r && st.playing && st.playing.uid===r.uid && src && src.side==="ally";
    if (k.rite && t===u) k.rite.lost+=loss*(mirrored ? KING.mirroredRite : 1);
    if (mirrored && t.key!=="kingCrown") r.by[t.uid]=(r.by[t.uid]||0)+loss;
  },
  remaining(u) {
    const k=u.king;
    return k.past[2]==="frozenColossus" ? u.status.iceShell||0 : Math.max(0,Math.ceil(u.maxHp*KING.rite)-k.rite.lost);
  },
  allyEnd(st,u) {
    const k=u.king, r=k.reflection;
    if (r) {
      delete k.reflection;
      const a=BattleState.unitById(st,r.owner);
      const n=Math.min(Math.floor(a.maxHp*KING.cap),Math.max(0,...Object.values(r.by)));
      if (a.hp && n) {
        King.note(st,u,"returnHit",n);
        Combat.damage(st,u,a,n,"mag");
      }
    }
    if (k.rite && !KingSide.remaining(u)) {
      delete k.rite;
      King.note(st,u,"stop");
    }
  },
  enemyEnd(st,u) {
    const k=u.king;
    if (k.crown && st.turn>=k.until) {
      KingSide.dismiss(st,BattleState.unitById(st,k.crown));
      delete k.crown;
      King.note(st,u,"gone");
    }
    if (k.rite && st.turn>k.rite.turn) {
      const a=BattleState.unitById(st,k.rite.target), others=BattleState.living(st,"ally").filter(x=>x!==a);
      delete k.rite;
      if (a.hp && others.length) {
        const t=Rng.pick(st.rng,others);
        Events.emit(st,"vessel_hit",{unit:a.uid,target:t.uid});
        Combat.damage(st,a,t,Math.floor(t.maxHp*KING.vesselHit),"phys");
        if (BattleState.living(st,"ally").length>1) Status.apply(st,a,"buried",KING.bury,u);
      }
    }
  },
  offer(st) {
    const u=King.get(st);
    if (!u || !u.hp || u.phase!==1 || st.over || st.phase!=="player" || st.pending) return null;
    const k=u.king;
    if (k.past[2]!=="frostBroker" || k.due || k.took===st.turn) return null;
    return k.crown || k.rite || KingSide.summons(st,"courtServant").length ? KING.deals[k.past[3]] : null;
  },
  take(st) {
    const deal=KingSide.offer(st);
    if (!deal) return false;
    const u=King.get(st), k=u.king;
    if (k.crown) {
      KingSide.dismiss(st,BattleState.unitById(st,k.crown));
      delete k.crown;
    } else if (k.rite) delete k.rite;
    else KingSide.dismiss(st,KingSide.summons(st,"courtServant")[0]);
    k.took=st.turn;
    k.due=st.turn+deal.delay;
    King.note(st,u,"taken",k.due);
    return true;
  },
  clear(st,u) {
    if (u.status.iceShell) Status.remove(st,u,"iceShell");
    for (const x of Mon.summonsOf(st,u)) KingSide.dismiss(st,x);
  },
};
