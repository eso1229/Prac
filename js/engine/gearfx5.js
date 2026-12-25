// 궁정 장비. 횟수는 카드 기준으로 세고 연타 중에는 같은 보너스를 쓴다.
const GearFx5 = {
  start(st) {
    for (const u of st.allies) {
      delete u.sleevePct;
      delete u.inkCount;
      delete u.quillHits;
      delete u.sentOrder;
      delete u.stamped;
    }
  },
  lay(st, c, u, d, targets) {
    const s = GearFx.get(u);
    delete u.ringCut;
    if (d.type !== "attack") {
      const ally = s.orderCut && !u.sentOrder && targets.find(t => t !== u && t.side === "ally");
      if (ally) {
        u.sentOrder = true;
        ally.ringCut = (ally.ringCut || 0) + s.orderCut;
        GearFx.fire(st, u, "orderCut");
      }
      return;
    }
    if (s.secondInk) {
      u.inkCount = (u.inkCount || 0) + 1;
      if (u.inkCount === 2) { c.courtPower = s.secondInk; GearFx.fire(st, u, "secondInk"); }
    }
    if (s.thirdEdge) {
      u.edgeCount = (u.edgeCount || 0) + 1;
      if (u.edgeCount % s.thirdEdge.every === 0) { c.courtPower = s.thirdEdge.pct; GearFx.fire(st, u, "thirdEdge"); }
    }
  },
  hit(st, ctx, t) {
    const u = ctx.owner, c = ctx.card, s = GearFx.get(u);
    if (!c || t.side !== "enemy" || GAME_CARDS[c.id].type !== "attack") return;
    if (s.stampName && !u.stamped) {
      u.stamped = true;
      (t.ringMarks || (t.ringMarks = [])).push({ by: u.uid, pct: s.stampName });
      GearFx.fire(st, u, "stampName");
    }
    if (s.bowDown && !u.atkUsed && t.hp && !t.kneelUntil) {
      const seen = c.commandHits || (c.commandHits = []);
      if (seen.includes(t.uid)) return;
      seen.push(t.uid);
      Court.reduce(st, u, t, s.bowDown);
      GearFx.fire(st, u, "bowDown");
    }
  },
  pct(src, t, card) {
    let p = (card && card.courtPower) || 0;
    if (!src || !t || src.side === t.side) return p;
    if (t.sleevePct) p += t.sleevePct;
    if (src.side === "ally" && t.ringMarks) for (const mark of t.ringMarks) if (mark.by !== src.uid) p += mark.pct;
    return p;
  },
  end(st) {
    for (const t of st.enemies) delete t.ringMarks;
    for (const u of GearFx.allies(st)) {
      delete u.ringCut;
      const s = GearFx.get(u);
      if (s.sleeveGuard && (u.sealPlays || 0) <= s.sleeveGuard.limit) {
        u.sleevePct = s.sleeveGuard.pct;
        GearFx.fire(st, u, "sleeveGuard");
      }
      if (s.lastPage) {
        const n = Math.min(s.lastPage.max, st.hand.filter(c => c.owner === u.uid).length);
        if (n) {
          GearFx.fire(st, u, "lastPage");
          Combat.gainShield(st, u, Math.floor(u.def * s.lastPage.k * n));
        }
      }
    }
  },
  exile(st, c) {
    if (!c.owner || st.over) return;
    for (const u of GearFx.allies(st)) {
      const f = GearFx.get(u).ashInk;
      if (!f || (u.quillHits || 0) >= f.limit) continue;
      const foes = BattleState.living(st, "enemy");
      if (!foes.length) return;
      u.quillHits = (u.quillHits || 0) + 1;
      GearFx.fire(st, u, "ashInk");
      const t = Rng.pick(st.rng, foes);
      Combat.damage(st, u, t, Fx.calc(u, t, { op: "dmg", kind: "mag", stat: "mag", k: f.k }), "mag");
    }
  },
  loss(st, t, n) {
    if (t.side !== "ally" || !t.hp || !n) return;
    for (const u of GearFx.allies(st)) {
      const f = GearFx.get(u).saveOther;
      if (!f || u === t || u.savedOther || t.hp >= t.maxHp * f.below || t.hp + n < t.maxHp * f.below) continue;
      u.savedOther = true;
      GearFx.fire(st, u, "saveOther");
      Combat.gainShield(st, t, Math.floor(u.def * f.k));
    }
  }
};
