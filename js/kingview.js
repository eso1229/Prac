// 왕의 전투 안내와 시험용 보스 선택. 조합 이름과 설명은 규칙 표를 함께 읽는다.
const KingView = {
  picker() {
    return '<div class="king-picker">' + [1,2,3,4].map(i =>
      '<label>' + TEXT.codex.where(i) + ' <select class="king-past">' + BOSS_POOL[i].map(key =>
        '<option value="' + key + '">' + (GAME_ENEMIES[key].title || GAME_ENEMIES[key].name) + '</option>'
      ).join("") + '</select></label>').join("") + '</div><div class="king-preview"></div>';
  },
  link(phase,a,b) {
    const pair = (phase===1 ? KING.first : KING.second)[a][b];
    return Explain.tag("royal",[phase,a,b].join(","),pair[0],"king-link");
  },
  board(past) {
    return '<div class="king-board">' + TEXT.king.board + ' ' + KingView.link(1,past[0],past[1]) + KingView.link(2,past[2],past[3]) + '</div>';
  },
  allPairs() {
    return [1,2].map(i => {
      const pool=i===1 ? KING.first : KING.second;
      return '<details class="cx-max"><summary>' + TEXT.king.stages[i-1] + '</summary>' +
        Object.keys(pool).map(a=> Object.keys(pool[a]).map(b=>KingView.link(i,a,b)).join("")).join("<br>") + '</details>';
    }).join("");
  },
  log(st,e) {
    const T = TEXT.king;
    if (e.what === "rite") return T.rite + " · " + BattleState.unitById(st,e.n).name;
    if (e.what === "aim") return T.aim + " · " + BattleState.unitById(st,e.n).name;
    return T[e.what] + (e.n ? " · " + (T.vows[e.n] || e.n) : "");
  },
  detail(st,u) {
    const T = TEXT.king, k = u.king, out = [];
    if (King.rest(u)) return T.restDoor[u.door];
    if (u.phase===2) return T.rage(k.turns*King.growth(u));
    if (u.phase===1) {
      if (k.crown) out.push(T.crown);
      if (k.number) out.push(T.reflects(k.number) + " (" + st.turnPlays + ")");
      if (k.rite) {
        const value=KingSide.remaining(u);
        out.push(T.rite + " " + BattleState.unitById(st,k.rite.target).name + " · " +
          (k.past[2]==="frozenColossus" ? T.shell(value) : T.remaining(value)));
      }
      if (k.due) out.push(T.due(k.due) + " · " + KING.deals[k.past[3]].price);
      return out.join(" · ");
    }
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
    const offer = KingSide.offer(st);
    return '<div class="king-bar"><button data-i="king:now"><b>' + King.pair(u)[0] + '  ' +
      (u.phase===2 ? "" : T.steps[u.king.step-1]) + '</b><span>' + KingView.detail(st,u) + '</span>' +
      (offer ? '<small>' + offer.gain + ' · ' + T.later(offer.delay) + ' ' + offer.price + '</small>' : "") + '</button>' +
      (offer ? '<button class="king-take">' + T.take + '</button>' : "") + '</div>';
  },
  lines(u) {
    if (!u.king) return [];
    const [a,b,c,d] = u.king.past;
    return KingView.guide(u.phase+1, u.phase ? c : a, u.phase ? d : b, King.pair(u));
  },
  guide(phase,a,b,pair) {
    const T = TEXT.king, lines = phase===3 ? [] : [
      (GAME_ENEMIES[a].title || GAME_ENEMIES[a].name) + " × " + GAME_ENEMIES[b].name
    ];
    if (phase===1) {
      lines.push(T.cycle);
      if (a==="graveDigger") lines.push(Kw.mark(T.grave));
      if (a==="ashBride") lines.push(Kw.mark(T.penalty));
      if (b==="heresyJudge") lines.push(T.sinTip);
    } else if (phase===2) {
      lines.push(T.sideCycle,T.side[b]);
      if (b==="crownPriest" && a!=="frozenColossus") lines.push(T.riteTip);
      if (a==="mirrorLady") lines.push(T.mirrorTip);
      if (a==="frostBroker") lines.push(T.brokerTip);
    }
    return lines.concat('<b>'+T.rule+'</b> · '+Kw.mark(pair[1]),'<b>'+T.hint+'</b> · '+pair[2]);
  },
};
