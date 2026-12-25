// 5막부터 나오는 유물. 남은 더미와 손패는 턴 시작 뽑기를 마친 뒤 본다.
const Relic5 = {
  seats(st) {
    const f = Relic.fx(st).chairs;
    if (!f) return;
    const pct = BattleState.living(st, "ally").length === f.count ? f.pct : 0;
    for (const a of st.allies) a.chairPct = pct;
  },
  start(st) {
    const r = Relic.fx(st);
    Relic5.seats(st);
    if (r.feast) {
      const f = r.feast, pct = Math.min(f.max, Math.floor(st.deck.length / f.every) * f.per);
      for (const a of st.allies) a.feastPct = pct;
      if (pct) Relic.emit(st, "feastList");
    }
    if (r.candleCut && st.hand.length) {
      const c = st.hand.reduce((best, x) => Combat.cost(st, x) > Combat.cost(st, best) ? x : best);
      c.candle = { turn: st.turn, n: r.candleCut };
      Relic.emit(st, "heavyCandle");
    }
  },
  lay(st, c, d) {
    const r = Relic.fx(st);
    if (!r.plateHit || d.type !== "attack" || st.rc.plateUsed) return;
    st.rc.plateUsed = true;
    if (st.lastEnemyDeath >= st.turn - 1) return;
    c.platePct = r.plateHit;
    Relic.emit(st, "coldPlate");
  },
  end(st) {
    const f = Relic.fx(st).barShield;
    if (!f || st.ap < f.every) return;
    const n = Math.min(f.max, Math.floor(st.ap / f.every) * f.n);
    Relic.emit(st, "rustyBar");
    for (const u of BattleState.living(st, "ally")) Combat.gainShield(st, u, n);
  },
  // 희생은 Combat.damage를 거치지 않는다. 대속보다 먼저 판정하고 회복량 보정 없이 체력을 정한다.
  recover(st, u, heart) {
    if (!heart) return;
    const amount = heart - u.hp;
    u.hp = heart;
    Events.emit(st, "heal", { unit: u.uid, amount, left: u.hp });
  },
  save(st, u) {
    const f = Relic.fx(st).reviveHeart;
    if (!f || u.side !== "ally" || (st.heartUses || 0) >= f.max) return 0;
    st.heartUses = (st.heartUses || 0) + 1;
    st.heartAp = (st.heartAp || 0) + f.ap;
    st.heartTurn = st.turn + 1;
    Relic.emit(st, "beatingHeart");
    return Math.max(1, Math.floor(u.maxHp * f.hp));
  },
  pay(st) {
    if (st.heartAp && st.heartTurn === st.turn) {
      st.reserve = (st.reserve || 0) + st.heartAp;
      st.heartAp = 0;
    }
  }
};
