// 궁정 정수. 전투를 저장하거나 피해를 미리 볼 때도 카드와 대원은 번호로만 기억한다.
const Trait5 = {
  start(st) {
    const party = BattleState.living(st, "ally"), last = st.lastRealAttack;
    delete st.lastRealAttack;
    for (const u of party) {
      const s = Trait.get(u);
      if (s.tray) {
        Trait.fire(st, u, "tray");
        Combat.gainShield(st, Mon.lowest(party), Math.floor(u.def * s.tray));
      }
      const step = s.threeSteps;
      if (step) {
        u.stepsLeft = (step.every - st.turn % step.every) % step.every;
        Trait.fire(st, u, "threeSteps");
        if (u.stepsLeft) Combat.gainShield(st, u, Math.floor(u.def * step.k));
        else for (const a of party) a.stepPower = Math.max(a.stepPower || 0, a === u ? step.self : step.others);
      }
      if (s.readAgain && last && last.turn === st.turn - 1) {
        Trait5.copy(st, u, last, { cut: { turn: st.turn, n: s.readAgain } }, "readAgain");
      }
    }
  },
  copy(st, by, card, props, key) {
    const owner = BattleState.unitById(st, card.owner);
    if (!owner || !owner.hp || st.hand.length >= GAME_RULES.handMax) return;
    Trait.fire(st, by, key);
    Piles.makeTemp(st, owner, card.id, 1, by);
    Object.assign(st.hand[st.hand.length - 1], props);
  },
  cut(st, owner) {
    if (!owner || owner.sealPlays !== 1) return 0;
    const u = st.allies.find(a => a !== owner && a.hp && Trait.get(a).sealCut);
    return u ? Trait.get(u).sealCut : 0;
  },
  paid(st, owner, cost) {
    if (Trait5.cut(st, owner)) Trait.fire(st, st.allies.find(a => a !== owner && a.hp && Trait.get(a).sealCut), "sealCut");
    owner.sealPlays = (owner.sealPlays || 0) + 1;
    if (!cost) return;
    for (const u of Trait4.living(st, "changeAp")) {
      const f = Trait.get(u).changeAp;
      u.spentAp = (u.spentAp || 0) + cost;
      while (u.spentAp >= f.every) {
        u.spentAp -= f.every;
        Trait.fire(st, u, "changeAp");
        Fx.addAp(st, f.ap);
        Piles.draw(st, f.draw);
      }
    }
  },
  after(st, c, owner) {
    if (st.over || !owner || !owner.hp || GAME_CARDS[c.id].type !== "attack") return;
    if (!c.temp && Trait4.living(st, "readAgain").length) st.lastRealAttack = { id: c.id, owner: c.owner, turn: st.turn };
    const rate = Trait.get(owner).falseCopy;
    if (rate && !owner.atkUsed && !c.falseRate) Trait5.copy(st, owner, c, { falseRate: rate }, "falseCopy");
  },
  ask(st) {
    if (!st.hand.length || st.over) return false;
    const u = Trait4.living(st, "sweepAsh").find(a => a.sweptAt !== st.turn);
    if (!u) return false;
    u.sweptAt = st.turn;
    st.pending = { kind: "sweep", by: u.uid, n: 1, upTo: true, options: st.hand.map(c => c.uid) };
    st.phase = "choose";
    Events.emit(st, "choose", { kind: "sweep", n: 1, options: st.pending.options });
    return true;
  },
  burn(st, by) {
    const u = BattleState.unitById(st, by), f = Trait.get(u).sweepAsh;
    if (!f) return;
    u.burnCount = (u.burnCount || 0) + 1;
    for (const a of st.allies) a.ashPower = Math.min(f.max, (a.ashPower || 0) + f.per);
    Trait.fire(st, u, "sweepAsh");
  },
  // 1회 분담. 대신 받는 피해에도 본인의 방어막과 생존 효과를 적용한다.
  share(st, src, target, n, kind) {
    if (!src || src.side !== "enemy" || target.side !== "ally") return n;
    const u = st.allies.find(a => a !== target && a.hp && Trait.get(a).redArmor);
    if (!u) return n;
    const f = Trait.get(u).redArmor, part = Math.floor(n * f.part);
    if (!part) return n;
    Trait.fire(st, u, "redArmor");
    const taken = Math.floor(part * f.take);
    if (taken) Combat.damage(st, src, u, taken, kind, false, 1, true);
    return n - part;
  },
  feed(st, t, kind, loss) {
    if (!loss || t.side !== "enemy" || (kind !== "burn" && kind !== "poison")) return;
    for (const u of Trait4.living(st, "eatFlame")) {
      const n = Math.floor(loss * Trait.get(u).eatFlame);
      if (n) {
        Trait.fire(st, u, "eatFlame");
        Fx.heal(st, Mon.lowest(BattleState.living(st, "ally")), n);
      }
    }
  },
  wax(st, ctx, targets, n) {
    if (!ctx.card || !n || !Trait.get(ctx.owner).waxCopy || ctx.owner.side !== "ally") return;
    const other = BattleState.living(st, "ally").filter(a => !targets.includes(a) && !ctx.targets.includes(a))
      .sort((a, b) => a.shield - b.shield || a.pos - b.pos)[0];
    if (other) {
      Trait.fire(st, ctx.owner, "waxCopy");
      Combat.gainShield(st, other, n);
    }
  },
  wing(st, src, t) {
    if (!st || src.side !== "ally" || t.side !== "enemy") return 0;
    const u = st.allies.find(a => a.hp && Trait.get(a).diveWing);
    return u && t === Mon.lowest(BattleState.living(st, "enemy")) ? Trait.get(u).diveWing : 0;
  },
  gauges(u) {
    const s = Trait.get(u), out = [];
    if (s.sweepAsh) out.push({ key: "sweepAsh", value: u.burnCount || 0 });
    if (s.changeAp) out.push({ key: "changeAp", value: u.spentAp || 0 });
    if (s.threeSteps) out.push({ key: "threeSteps", value: u.stepsLeft || 0 });
    return out;
  }
};
