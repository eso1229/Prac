// 궁정 전투 표시. 거짓 예고는 조준, 머리 위, 설명에서 같은 순서로만 보여 준다.
const CourtView = {
  intents(u) {
    if (!u.intent && !u.intent2) return [];
    return u.mask || [u.intent, u.intent2].filter(Boolean);
  },
  aim(u, it) {
    const st = BattleView.st;
    if (u.key === "tornHerald") return Combat.aimAlly(st, u);
    return it.target ? BattleState.unitById(st, it.target) : null;
  },
  intent(u, it) {
    const a = Court.herald(BattleView.st, u, Combat.act(u, it.act));
    const who = CourtView.aim(u, it);
    const target = who ? TEXT.court.pos(who.pos) : a.target === "allyAll" ? TEXT.battle.allTargets : TEXT.court.random;
    return '<span class="court-act">' + BattleView.intentPower(u, it, a) +
      '<small' + (who ? ' style="color:' + BattleView.color(who) + '"' : "") + '>' + target + '</small></span>';
  },
  command(u) {
    const t = CourtElite.receiver(BattleView.st, u, true), T = TEXT.court;
    return '<span class="b2-int k-charge">' + (t ? T.command + " → " + T.pos(t.pos) : T.emptyOrder) + '</span>';
  },
  read(u) {
    const a = Combat.act(u, u.intent.act);
    if (!a) return "";
    const power = BattleView.intentPower(u, u.intent, a);
    const hint = a.kind === "defense" ? TEXT.cardType.defense : power + (a.target === "allyAll" ? TEXT.battle.allTargets : "");
    return '<span class="b2-int k-' + a.kind + '">' + TEXT.court.read + " " + hint + '</span>';
  },
  eliteBadge(st, u) {
    const T = TEXT.court;
    if (u.swordStep) return '<span class="court-steps">' + T.step(u.swordStep) + '</span>';
    if (u.ashCards) {
      const cards = u.ashCards.map(c => '<span class="ash-' + c.type + '">' + T.ashLabel(c) + '</span>');
      return '<span class="court-ashes">' + (cards.join("") || '<span>' + T.empty + '</span>') + '</span>';
    }
    if (st.enemies.some(m => m.hp > 0 && m.intent && m.intent.act === "courtOrder" &&
        Status.canAct(m) && CourtElite.receiver(st, m, true) === u)) {
      return '<span class="court-chosen">' + T.receive + '</span>';
    }
    return "";
  },
  badge(u) {
    if (!u.authority && !u.waxModel) return "";
    const st = BattleView.st, T = TEXT.court;
    const guard = Court.guard(st, u), pct = u.ashPct || u.tally;
    const side = guard ? '<span class="court-block" data-i="word:' + T.guard + '">' + T.guarded + '</span>' : "";
    const plus = pct ? '<span class="court-power">+' + pct + '%</span>' : "";
    if (!u.authority) return side + CourtView.eliteBadge(st, u);
    const dots = u.touchedBy.map(id => '<i style="background:' + BattleView.color(BattleState.unitById(st, id)) + '"></i>').join("");
    const k = u.kneelUntil ? "kneeling" : "authority";
    return '<span class="court-badge" data-i="word:' + GAME_STATUS[k].name + '">' + signArt(k) +
      (u.kneelUntil ? T.down : Court.left(st, u) + dots) + '</span>' + side + plus + CourtView.eliteBadge(st, u);
  },
  lines(u) {
    if (!u.authority) return [];
    const st = BattleView.st, T = TEXT.court;
    const who = u.touchedBy.map(id => BattleState.unitById(st, id).name);
    if (u.extraTouch) who.push(TEXT.court.extraTouch + u.extraTouch);
    const desc = u.kneelUntil ? GAME_STATUS.kneeling : GAME_STATUS.authority;
    const line = '<b>' + desc.name + (u.kneelUntil ? "" : " " + Court.left(st, u) + " / " + u.authority) + '</b> · ' + desc.desc;
    const notes = [];
    if (u.ashCards) notes.push(T.ashes + " · " + (u.ashCards.map(T.ashName).join(" → ") || T.empty), T.ashHint);
    if (u.swordStep) notes.push(T.stepTitle(u.swordStep) + " · " + CourtElite.step(u).name);
    if (u.intent && u.intent.act === "courtOrder" && Status.canAct(u)) {
      const t = CourtElite.receiver(st, u, true);
      notes.push(t ? T.commander + t.name : T.failed);
    }
    return [line, ...notes, who.length ? T.counted + who.join(", ") : "", Court.guard(st, u) ? T.guardedLine : "",
      u.mask ? T.either : "", u.mold ? T.mold : ""].filter(Boolean);
  },
  warning(st) {
    if (!st.hand.some(c => Court.isMarked(st, c))) return "";
    return '<span class="court-warning" data-i="word:' + GAME_STATUS.soot.name + '">' +
      signArt("soot") + TEXT.court.warning + '</span>';
  },
};
