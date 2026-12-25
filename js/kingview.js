// 왕의 전투 안내와 시험용 보스 선택. 조합 이름과 설명은 규칙 표를 함께 읽는다.
const KingView = {
  picker() {
    return '<div class="king-picker">' + [1,2,3,4].map(i =>
      '<label>' + TEXT.codex.where(i) + ' <select class="king-past">' + BOSS_POOL[i].map(key =>
        '<option value="' + key + '">' + (GAME_ENEMIES[key].title || GAME_ENEMIES[key].name) + '</option>'
      ).join("") + '</select></label>').join("") + '</div>';
  },
  log(st,e) {
    const T = TEXT.king;
    if (e.what === "aim") return T.aim + " · " + BattleState.unitById(st,e.n).name;
    return T[e.what] + (e.n ? " · " + (T.vows[e.n] || e.n) : "");
  },
  detail(st,u) {
    const T = TEXT.king, k = u.king, out = [];
    if (u.phase) return T.stages[u.phase];
    if (King.light(u)) out.push(T.light[King.light(u)]);
    if (k.past[1] === "heresyJudge") {
      const n = st.hand.filter(c => c.sin === u.uid).length;
      if (k.step > 1) out.push(T.sin + " " + n);
      if (k.past[0] === "funeralBell") out.push(T.bell + " +" + Math.min(KING.sinMax,k.sins+n)*KING.sinPct + "%");
    }
    if (k.step === 3 && k.aim) out.push(T.aim + " · " + BattleState.unitById(st,k.aim).name);
    if (k.vow) out.push(k.broke ? T.broken : T.vows[k.vow] + (k.vow === "sin" ? "" : " (" + (k.vow === "five" ? st.turnPlays : k.count) + ")"));
    return out.join(" · ");
  },
  bar(st) {
    const u = King.get(st);
    if (!u || !u.hp) return "";
    const T = TEXT.king;
    return '<div class="king-bar"><button data-i="king:now"><b>' + King.pair(u)[0] + '  ' +
      T.steps[u.king.step-1] + '</b><span>' + KingView.detail(st,u) + '</span></button></div>';
  },
  lines(u) {
    if (!u.king) return [];
    const T = TEXT.king, k = u.king, [name,rule,hint] = King.pair(u);
    const lines = [T.stages[u.phase] + " · " + name, T.cycle, '<b>' + T.rule + '</b> · ' + Kw.mark(rule)];
    if (k.past[0] === "graveDigger") lines.push(Kw.mark(T.grave));
    if (k.past[0] === "ashBride") lines.push(Kw.mark(T.penalty));
    if (k.past[1] === "heresyJudge") lines.push(T.sinTip);
    return lines.concat('<b>' + T.hint + '</b> · ' + hint);
  },
};
