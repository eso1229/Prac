// 설명 창 (2026-12-23 사용자 요청): 눌러서 뜻을 보는 것들의 공용 창. 지금 화면 위에 덧띄우고, 누르면 그 창만 닫힌다. 화면 전용
// 쓰는 법: Explain.tag(종류, 값, 글, 클래스)로 버튼을 만들거나, 아무 요소에 data-i="종류:값"을 단다. 글 속 굵은 키워드(b.kw)는 어디서든 저절로 눌린다
const Explain = {
  // 아이템에 딸린 한마디. 능력치, 효과, 조작 안내와 분리한다.
  flavor: function (text) {
    return text ? '<span class="flavor">“' + text + '”</span>' : "";
  },
  // 본문 중 대사만 표시한다. 이름 태그의 속성, 작은따옴표로 적은 물건 이름은 그대로 둔다.
  dialogue: function (text) {
    return text.replace(/<[^>]*>|"((?:[^"<]|<[^>]*>)+)"|“([^”]+)”|'([^'<>]+[.!?…])'/g,
      function (part, plain, curly, old) {
        return part.startsWith("<") ? part : '<span class="spoken">“' + (plain || curly || old) + '”</span>';
      });
  },
  tag: function (kind, arg, label, cls) { return '<button type="button" class="' + (cls || "ex-see") + '" data-i="' + kind + ":" + arg + '">' + label + "</button>"; },
  // 고르는 버튼 옆에 [설명]을 붙인 줄 (정수의 [카드 보기]와 같은 모양). 버튼이 흐려도 볼 수 있다
  row: function (btnHtml, kind, arg) { return '<div class="ess-row">' + btnHtml + Explain.tag(kind, arg, TEXT.explain.see) + "</div>"; },
  // 글 속의 이름 <span class="g-등급">이름</span>을 눌러 볼 수 있게 (정수·장비·유물)
  names: function (html) {
    return html.replace(/<span class="(g-\w+)">([^<]+)<\/span>/g, function (all, g, name) {
      const base = name.replace(/\+\d+$/, ""), lv = name.slice(base.length + 1), of = function (o) { return Object.keys(o).find(function (k) { return o[k].name === base; }); };
      const e = of(GAME_ESSENCES), q = of(GAME_EQUIPMENT), r = of(GAME_RELICS), k = e ? "ess:" + e : q ? "gear:" + q : r ? "relic:" + r : "";
      return k ? '<span class="' + g + ' ex-name" data-i="' + k + (lv ? ":" + lv : "") + '">' + itemArt(e ? "ess" : q ? "gear" : "relic", e || q || r) + name + "</span>" : all;
    });
  },
  gradeName: function (d, lv) { return '<span class="g-' + d.grade + '">' + d.name + (+lv ? "+" + lv : "") + "</span>"; },

  // 종류마다 { title, lines }. arg = data-i의 ":" 뒤, lv = 두 번째 ":" 뒤
  kinds: {
    guest: function (k) {
      if (!TOWN_GUESTS[k]) return null;
      const o = Run.guestOffer(k), T = TEXT.town;
      return { title: Party.fullName(o), sub: TEXT.level.lv(o.lv),
        lines: [T.baseHire(Run.offerPrice(o, true)), T.stats(o), Kw.mark(EPITHETS[k].desc),
          o.essences.map(key => Explain.tag("ess", key, itemArt("ess", key) + GAME_ESSENCES[key].name, "guest-ess")).join(""),
          TEXT.party.baseStats, ...CardInfo.essLines(k, CardInfo.unitOf(null, null))] };
    },
    wearer: () => WearView.help(BattleView.st),
    keepsakes: () => KeepView.list(),
    royal: function (key) {
      const [phase,a,b] = key.split(",");
      const pair = (phase === "1" ? KING.first : KING.second)[a][b];
      return {title:pair[0], lines:KingView.guide(+phase,a,b,pair)};
    },
    king: function () { const u = King.get(BattleView.st); return {title: King.pair(u)[0], lines:KingView.lines(u)}; },
    word: function (k) { const w = Kw.get(k); return w && { title: signArt(w.statusKey) + w.name, lines: [Explain.other(w.desc, w.name)] }; },
    terrain: function (k) { const l = k.split(",").filter(function (x) { return GAME_TERRAIN[x]; }); return l.length && { title: TEXT.terrain.title, lines: l.map(function (x) { return Explain.terrainLine(x); }) }; },
    relic: function (k) { const d = GAME_RELICS[k]; return d && { title: itemArt("relic", k) + Explain.gradeName(d), sub: TEXT.grade[d.grade] + " · " + TEXT.relic.title, lines: [Kw.mark(d.desc), Explain.flavor(d.line)] }; },
    mark: function (k) { const l = k.split(",").filter(function (x) { return Mark.data(x); }); return l.length && { title: TEXT.event.markKind[Mark.data(l[0]).type], lines: l.map(function (x) { return Explain.markLine(x); }) }; },
    gear: function (k, lv, act) {
      const d = GAME_EQUIPMENT[k];
      return d && { title: itemArt("gear", k) + Explain.gradeName(d, lv), sub: TEXT.grade[d.grade] + " · " + TEXT.gear.slot[d.slot], lines: Explain.gearLines(k, lv, act) };
    },
    ess: function (k, lv) {
      const d = GAME_ESSENCES[k];
      return d && { title: itemArt("ess", k) + Explain.gradeName(d, lv), sub: TEXT.grade[d.grade] + " · " + TEXT.party.baseStats, lines: CardInfo.essLines({ key: k, lv: +lv || 0 }, CardInfo.unitOf(null, null)) };
    },
    epi: function (k) { const d = EPITHETS[k]; return d && { title: epiName(d), sub: TEXT.epi.title + " · " + TEXT.epi.type[d.type], lines: [Kw.mark(d.desc), Explain.flavor(d.line), TEXT.epi.onlyEvent] }; },
    note: function (k) { const n = TEXT.explain.note[k]; return n && { title: n.t, lines: n.d().map(function (l) { return Kw.mark(l); }) }; },
    vow: function () { return { title: TEXT.boss.vow, lines: Explain.vowLines(BattleView.st) }; },
    // 전투의 카드 더미: 그 카드 한 장 (uid)
    card: function (uid) { return BattleView.cardExplain(+uid); },
  },
  // 다른 낱말만 굵게 (자기 설명 속의 자기 이름은 빼고)
  other: function (html, self) { return Kw.mark(html).split('<b class="kw" data-kw="' + self + '">' + self + "</b>").join(self); },
  terrainLine: function (k, setup, brief) {
    const d = GAME_TERRAIN[k], round = k === "graveyard" && setup?.graveRound, T = TEXT.terrain;
    const desc = round === 2 ? (setup.combined ? T.last : T.legacy) : d.desc;
    return '<div class="terrain-line">' + terrainSign(k) + '<div><b class="kw">' + d.name + '</b>' +
      (round ? '<strong>' + T.round(round) + '</strong>' : '') + '<div>' + (brief ? desc : Kw.mark(desc)) + '</div>' +
      (brief ? '' : Explain.flavor(d.line)) + '</div></div>';
  },
  epiLine: function (k) { const d = EPITHETS[k]; return '<b class="epi-' + d.type + '">' + TEXT.epi.title + " · " + d.name + "</b> " + Kw.mark(d.desc); },
  markLine: function (k) { const m = Mark.data(k); return '<b class="mk-' + m.type + '">' + signArt(k, true) + TEXT.event.markKind[m.type] + " · " + m.name + "</b> " + Kw.mark(m.desc); },
  // 장비: 스탯, 특수효과, 3강 효과, 카드, 글, 나온 키워드 설명
  gearLines: function (k, lv, act) {
    const G = TEXT.gear, B = TEXT.battle, d = GAME_EQUIPMENT[k], out = [G.statList(Gear.stats({ key: k, lv: +lv || 0, act: +act }))];
    (d.fxText || []).forEach(function (x) { out.push('<b class="kw-kw">' + x[0] + "</b> " + Kw.mark(x[1])); });
    if (d.up3Text) out.push('<b class="kw-kw">' + G.fxUp3 + "</b> " + Kw.mark(d.up3Text));
    (d.cards || []).forEach(function (c) {
      const cd = GAME_CARDS[c.id];
      out.push('<div class="ci-card t-' + cd.type + '"><b>' + cd.name + " ×" + c.n + "</b>" + CardInfo.lines(cd, CardInfo.unitOf(null, null), null, null, cd.once ? B.tagOnce : cd.retain ? B.tagRetain : "").map(function (l) { return "<div>" + l + "</div>"; }).join("") + "</div>");
    });
    if (d.desc) out.push(Explain.flavor(d.desc));
    return out.concat(CodexView.words((d.fxText || []).map(function (x) { return x[1]; }).concat(d.up3Text || "").join(" ")).map(Kw.line));
  },
  // 지금 걸린 서약: 서약마다 지킬 것, 어기면·지키면 (보스의 패시브 글 또는 정수의 특성 글)
  vowLines: function (st) {
    return [].concat.apply([], Vow.holders(st).map(function (h) {
      const V = Vow.kinds(h), P = Mon.data(h), t = (h.ess || []).map(function (k) { return (GAME_ESSENCES[k] || {}).trait; }).find(function (x) { return x && x.desc.indexOf(TEXT.boss.vow) >= 0; });
      return ["<b>" + (h.side === "ally" ? TEXT.boss.vowOf(h.name) : h.name) + "</b>"].concat(h.vows.map(function (k) { return '<b class="kw">' + V[k].name + "</b> · " + V[k].desc; }), h.side === "ally" ? (t ? [t.desc] : []) : P.passiveDesc ? [P.passiveDesc] : []);
    }));
  },

  pop: function (r) {
    const el = document.createElement("div");
    el.className = "relic-pop explain-pop";
    el.innerHTML = '<div class="popup relic-list ci-box"><h3>' + r.title + (r.sub ? " <small>" + r.sub + "</small>" : "") + "</h3>" + r.lines.map(function (l) { return "<div>" + l + "</div>"; }).join("") +
      '<div class="ess-close"><button class="rchoice rest-go">' + TEXT.party.close + "</button></div></div>";
    el.onclick = function (ev) { ev.stopPropagation(); el.remove(); };
    document.body.appendChild(el);
  },
  open: function (kind, arg, lv, act) {
    const r = Explain.kinds[kind] && Explain.kinds[kind](arg, lv, act);
    if (r) Explain.pop(r);
    return !!r;
  },
};
// 어느 화면에서나: data-i가 달린 것과 글 속 키워드를 누르면 설명. 고르는 버튼 안의 글은 빼고 (버튼은 그대로 눌린다), 전투 카드는 길게 눌러 본다
document.addEventListener("click", function (ev) {
  const t = ev.target.closest && ev.target.closest("[data-i], b.kw[data-kw]"), b = t && t.closest("button, .b2-card");
  if (!t || (b && b !== t)) return;
  const a = t.dataset.i ? t.dataset.i.split(":") : ["word", t.dataset.kw];
  if (Explain.open(a[0], a[1], a[2], a[3])) { ev.stopPropagation(); ev.preventDefault(); }
}, true);
