// 전대 왕. 전투에는 앞 네 막의 보스 키와 이번 페이즈에 필요한 값만 저장한다.
const King = {
  get(st) { return st.kingId && BattleState.unitById(st, st.kingId); },
  prepare(st, opt) {
    const u = st.enemies.find(e => e.key === "lateKing");
    if (!u) return;
    st.kingId = u.uid;
    if (EVENT_CONFIG.act5.doors.includes(opt.kingDoor)) u.door = opt.kingDoor;
    const past = [1,2,3,4].map(i => (opt.bosses || [])[i-1] || BOSS_POOL[i][0]);
    if (opt.keepsakeCount) {
      u.maxHp = Math.max(1,Math.floor(u.maxHp*(1-KING.keepsake*opt.keepsakeCount)));
      u.hp = Math.min(u.hp,u.maxHp);
    }
    u.phase = 0;
    u.king = { past, step:1, sun:true, sins:0, used:{} };
  },
  pair(u) {
    const [a,b,c,d] = u.king.past;
    if (u.phase === 2) return KING.last;
    if (u.phase === 1) return KING.second[c][d];
    return KING.first[a][b];
  },
  note(st, u, what, n) { Events.emit(st, "king", {unit:u.uid, what, n}); },
  light(u) {
    const k = u.king, [a,b] = k.past;
    if (u.phase || b !== "sunStatue") return "";
    return a === "funeralBell" && k.step === 3 ? "eclipse" : k.sun ? "phys" : "mag";
  },
  damagePct(t, f) {
    if (t && t.king && t.king.crown) return -KING.crownCut;
    return t && t.king && King.light(t) === (f && f.kind || "phys") ? -KING.resist : 0;
  },
  // 고정 순서. 효과가 바뀌어도 표시와 실제 행동은 같은 표를 읽는다.
  acts(u) {
    const k = u.king, [a,b] = k.past, list = Boss.phaseData(u).acts;
    if (u.phase) return KingSide.acts(u);
    const last = KING.finish[a], bell = a === "funeralBell";
    let n = last.k, stat = last.stat;
    if (bell && b === "sunStatue" && k.sun) stat = "atk";
    if (bell && b === "heresyJudge") n *= 1 + k.sins * KING.sinPct / 100;
    if (a === "graveDigger" && b === "heresyJudge" && !k.left) n *= KING.spare;
    if (a === "ashBride" && k.broke) n = KING.broken;
    return [list[0], list[1], {id:last.id, name:last.name, step:3, target:last.target, telegraph:true,
      fx:[{op:"dmg", kind:stat === "mag" ? "mag" : "phys", stat, k:n}]}];
  },
  growth(u) { return u.door === "kingSlow" ? EVENT_CONFIG.act5.kingSlow * 100 : KING.growth; },
  // 문 효과는 무릎·기절로 이미 쉬어도 그 차례에 소모된다. 다음 세 걸음으로 미루지 않는다.
  rest(u) {
    return (u.door === "kingDark" && !u.phase && u.king.step === 3) ||
      (u.door === "kingLoose" && u.phase === 1 && u.king.step === 1);
  },
  intent(st, u) {
    if (King.rest(u)) {
      u.intent = u.intent2 = null;
      King.note(st, u, u.door);
      return;
    }
    if (u.phase) return KingSide.intent(st,u);
    const a = King.acts(u)[u.king.step-1];
    u.intent = {act:a.id, chain:true, target:a.id === "kingGrave" ? u.king.aim : null};
    u.intent2 = null;
    Events.emit(st, "intent", {unit:u.uid, act:a.id, target:u.intent.target, kind:Combat.actKind(a)});
  },
  // 무덤은 예고한 대원을 끝까지 따른다. 그 대원이 쓰러졌을 때만 다시 고른다.
  grave(st, u) {
    const k = u.king, b = k.past[1], l = BattleState.living(st, "ally");
    if (b === "heresyJudge") return Rng.pick(st.rng,l);
    const value = x => b === "choirMaster" ? k.used[x.uid] || 0 : k.sun ? x.atk : x.mag;
    return l.slice().sort((x,y) => value(y) - value(x))[0];
  },
  sinDue(st) {
    const u = King.get(st);
    return u && !u.phase && u.king.step > 1 && u.king.past[1] === "heresyJudge";
  },
  // 지금 턴을 끝낼 경우의 예고. 죄목을 지우면 즉시 원래 값으로 돌아온다.
  preview(st,u,id) {
    if (!King.sinDue(st) || u.king.step !== 3) return Combat.act(u,id);
    const left = st.hand.filter(c => c.sin === u.uid).length;
    const king = {...u.king, left, sins:Math.min(KING.sinMax,u.king.sins+left), broke:!!left};
    return Combat.act({...u,king}, id);
  },
  allyTurnStart(st, u) {
    const k = u.king, [a,b] = k.past;
    if (u.phase) return KingSide.start(st,u);
    k.used = {};
    k.left = 0;
    k.broke = false;
    k.count = 0;
    k.vow = "";
    if (King.sinDue(st) && st.hand.length < GAME_RULES.handMax) {
      // 죄목은 보통 뽑기와 별도로 손에 들어온다. 다음 손패로 넘기지 않는다.
      const c = {uid:st.nextUid++, id:Mon.data(u).sinCard, owner:Rng.pick(st.rng,BattleState.living(st,"ally")).uid, sin:u.uid};
      st.hand.push(c);
      Events.emit(st, "sin", {unit:u.uid, card:c.uid, owner:c.owner, where:"hand"});
    }
    if (!King.rest(u) && k.step === 3 && a === "ashBride") {
      k.vow = b === "sunStatue" ? King.light(u) : b === "heresyJudge" ? "sin" : "five";
      King.note(st,u,"vow",k.vow);
    }
  },
  play(st, owner, d) {
    const u = King.get(st);
    if (!u) return;
    if (u.phase) return KingSide.play(st,u,st.playing);
    const k = u.king;
    k.used[owner.uid] = (k.used[owner.uid] || 0) + 1;
    if (!k.vow || k.broke) return;
    if (d.fx.some(f => f.op === "dmg" && (f.kind || "phys") === k.vow)) k.count++;
    if (k.count > KING.maxKind || (k.vow === "five" && st.turnPlays > KING.maxPlays)) {
      k.broke = true;
      King.note(st,u,"broken");
    }
  },
  handEnd(st,u) {
    if (u.phase) return;
    const k = u.king;
    k.left = st.hand.filter(c => c.sin === u.uid).length;
    if (k.left) {
      st.hand = st.hand.filter(c => c.sin !== u.uid);
      if (k.past[0] === "funeralBell") k.sins = Math.min(KING.sinMax, k.sins + k.left);
      if (k.vow === "sin") k.broke = true;
      King.note(st,u,"left",k.left);
    }
  },
  acted(st,u,act,targets) {
    const k = u.king, [a,b] = k.past, allies = BattleState.living(st,"ally");
    if (u.phase === 1 && act.id === "kingSide" && u.hp>0 && !st.over) KingSide.call(st,u);
    if (u.phase || !allies.length) return;
    if (act.id === "kingGrave" && targets[0] && targets[0].hp > 0 && allies.length > 1)
      Status.apply(st,targets[0],"buried",KING.bury,u);
    if (act.id === "kingBell") k.sins = 0;
    if (b === "choirMaster" && act.id === (a === "funeralBell" ? "kingBell" : "kingBind"))
      Status.apply(st,allies[0],"oblivion",a === "graveDigger" ? KING.lightForget : KING.forget,u);
  },
  allyTurnEnd(st,u) {
    if (u.phase===1) KingSide.allyEnd(st,u);
  },
  enemyTurnEnd(st,u) {
    const k = u.king;
    if (!u.phase) {
      if (k.step === 2 && k.past[0] === "graveDigger" && u.door !== "kingDark") {
        k.aim = King.grave(st,u).uid;
        King.note(st,u,"aim",k.aim);
      }
      k.sun = !k.sun;
    }
    if (u.phase===1) KingSide.enemyEnd(st,u);
    if (k.changedDuringAct) { delete k.changedDuringAct; return; }
    if (King.rest(u)) delete u.door;
    if (u.phase===2) k.turns++;
    else k.step = k.step % 3 + 1;
  },
  enter(st,u) {
    for (const zone of ["hand","deck","discard","exile"]) st[zone] = st[zone].filter(c => c.sin !== u.uid);
    for (const t of st.allies) for (const s of ["buried","oblivion"]) if (Status.has(t,s)) Status.remove(st,t,s);
    if (u.phase===2) KingSide.clear(st,u);
    u.king = { past:u.king.past, step:1, turns:1 };
    if (st.phase==="enemy" && u.kingActed===st.turn) u.king.changedDuringAct=true;
    u.intent = u.intent2 = null;
    if (!(u.kneelUntil > st.turn)) King.intent(st,u);
  },
};
Boss.gimmicks.king = King;
