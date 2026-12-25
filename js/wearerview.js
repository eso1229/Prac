// 노린 대원, 잠긴 손패, 실제로 맞을 대상을 따로 보인다.
const WearView = {
  log(e,u) {
    const T=TEXT.wearer;
    return T.log[e.what] ? u.name+" · "+T.log[e.what] : EVENT_CONFIG.keep.rooms[e.what.slice(4)].name;
  },
  badge(st,u) {
    const w=st.wearer, T=TEXT.wearer;
    if (!w) return "";
    if (w.aim===u.uid) return '<span class="wear-aim">'+T.marked+" · "+Math.min(WEARER.resist,w.plays[u.uid] || 0)+"/"+WEARER.resist+"</span>";
    if (w.host===u.uid) return '<span class="wear-lock">'+T.stolen+" · "+w.turns+"</span>";
    return "";
  },
  forecast(st) {
    const p=Wearer.plan(st), T=TEXT.wearer, u=Wearer.boss(st);
    const damage=a=>Math.min(Math.floor(a.maxHp*WEARER.cap),Fx.calc(u,a,p.fx));
    const hits=p.targets.map(damage);
    const range=hits.every(n=>n===hits[0]) ? hits[0] : Math.min(...hits)+"~"+Math.max(...hits);
    const target=p.all ? T.all+" "+range : p.targets.map((a,i)=>a.name+" "+hits[i]).join(" · ");
    return T[p.name] + (p.shield ? " · "+TEXT.wearer.guard+Math.floor(u.maxHp*p.shield) : "") +
      (target ? " · "+target : "") + (p.soot ? " · "+TEXT.wearer.soot+p.soot : "");
  },
  bar(st) {
    const w=st.wearer,T=TEXT.wearer;
    if (!w || st.over) return "";
    const u=Wearer.boss(st), name=id=>BattleState.unitById(st,id).name;
    const card=id=>id ? GAME_CARDS[id].name : T.empty;
    const mark=w.aim ? name(w.aim)+" · "+T.resist(w.plays[w.aim] || 0)+" · "+card(w.want) :
      w.host ? name(w.host)+" · "+T.stolen+" · "+card(w.card) : T.phase[u.phase];
    return '<div class="wear-bar">'+Explain.tag("wearer","now","<b>"+mark+"</b>"+
      (u.hungry ? " · "+T.hungry : "")+"<small>"+WearView.forecast(st)+"</small>","wear-plan")+
      '<div class="wear-items">'+T.names.map((title,j)=>'<button data-use="'+(j+1)+'"'+
        (Wearer.can(st,j+1)?"":" disabled")+'>'+KeepView.icon(j+1)+title+'</button>').join("")+'</div></div>';
  },
  help(st) {
    const T=TEXT.wearer, w=st.wearer, u=Wearer.boss(st);
    const list=[WearView.forecast(st), GAME_ENEMIES.kingWearer.passiveDesc,T.guide,T.phases,T.weakness];
    if (u.phase) list.unshift(T.power(Math.round(w.rounds*WEARER.growth*100)));
    if (w.host) list.unshift(BattleState.unitById(st,w.host).name+" · "+T.stolen+" · "+ (w.card ? GAME_CARDS[w.card].name : T.empty));
    return {title:T.phase[u.phase], lines:list.concat(T.rules,T.effects.map((s,j)=>T.names[j]+" · "+s))};
  },
  bind(el,st) {
    for (const b of el.querySelectorAll("[data-use]")) b.onclick=()=>{
      if (BattleFx.busy) return;
      const i=+b.dataset.use,T=TEXT.wearer;
      const box=roomPopup('<h3>'+KeepView.icon(i)+EVENT_CONFIG.keep.rooms[i].name+'</h3>'+eventText(T.effects[i-1])+
        '<p class="ptrait">'+T.rules+'</p><button class="punequip" id="wear-use">'+T.use+'</button>'+essBtn("rest-go",' id="wear-back"',TEXT.run.back));
      box.querySelector("#wear-back").onclick=()=>{box.hidden=true;};
      box.querySelector("#wear-use").onclick=()=>{
        box.hidden=true;
        if (!Wearer.use(st,i)) return;
        BattleView.cancel(); BattleView.refresh();
      };
    };
  },
};
