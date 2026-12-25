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
  badge(u) {
    if (!u.authority && !u.waxModel) return "";
    const st = BattleView.st, T = TEXT.court;
    const guard = Court.guard(st, u), pct = u.ashPct || u.tally;
    const side = guard ? '<span class="court-block" data-i="word:' + T.guard + '">' + T.guarded + '</span>' : "";
    const plus = pct ? '<span class="court-power">+' + pct + '%</span>' : "";
    if (!u.authority) return side;
    const dots = u.touchedBy.map(id => '<i style="background:' + BattleView.color(BattleState.unitById(st, id)) + '"></i>').join("");
    const k = u.kneelUntil ? "kneeling" : "authority";
    return '<span class="court-badge" data-i="word:' + GAME_STATUS[k].name + '">' + signArt(k) +
      (u.kneelUntil ? T.down : Court.left(st, u) + dots) + '</span>' + side + plus;
  },
  lines(u) {
    if (!u.authority) return [];
    const st = BattleView.st, T = TEXT.court;
    const who = u.touchedBy.map(id => BattleState.unitById(st, id).name);
    const desc = u.kneelUntil ? GAME_STATUS.kneeling : GAME_STATUS.authority;
    const line = '<b>' + desc.name + (u.kneelUntil ? "" : " " + Court.left(st, u) + " / " + u.authority) + '</b> · ' + desc.desc;
    return [line, who.length ? T.counted + who.join(", ") : "", Court.guard(st, u) ? T.guardedLine : "",
      u.mask ? T.either : "", u.mold ? T.mold : ""].filter(Boolean);
  },
  warning(st) {
    if (!st.hand.some(c => Court.isMarked(st, c))) return "";
    return '<span class="court-warning" data-i="word:' + GAME_STATUS.soot.name + '">' +
      signArt("soot") + TEXT.court.warning + '</span>';
  },
};
