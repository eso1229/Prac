// 도감 화면 (구현 60번): 시작 화면의 [도감]. 탭 5개, 묶음마다 이름 칸, 누르면 설명 창. 자료는 js/codex.js, 글은 TEXT.codex
const CodexView = {
  tab: "enemy",
  from: "title", // 닫으면 돌아갈 화면 (시작 화면, 또는 설정에서 열었으면 탐색·마을)
  open: function () {
    CodexView.from = ["map", "town"].find(function (id) { return !document.getElementById(id).hidden; }) || "title";
    CodexView.tab = "enemy"; showScreen("codex"); CodexView.render();
  },
  // 다른 탭과 상세창은 바로 그린다. 적 목록에서만 다음 두 줄까지 미리 읽는다.
  observer: null,
  stopImages: function () {
    if (CodexView.observer) CodexView.observer.disconnect();
    CodexView.observer = null;
  },
  render: function () {
    const el = document.getElementById("codex"), T = TEXT.codex, V = CodexView;
    V.stopImages();
    const defer = V.tab === "enemy" && typeof IntersectionObserver === "function";
    el.innerHTML = '<div class="p2-top"><span>' + T.title + "</span></div>" +
      '<div class="p2-tabs">' + Codex.TABS.map(function (t) { return '<button class="p2-tab' + (t === V.tab ? " on" : "") + '" data-tab="' + t + '">' + T.tab[t] + "</button>"; }).join("") + "</div>" +
      '<div class="cx-list">' + Codex.groups(V.tab).map(function (g) {
        if (g.keys[0] === "kingWearer" && !(run && run.ending)) return "";
        return '<div class="cx-h">' + g.title + " <small>" + g.keys.length + '</small></div><div class="cx-grid">' + g.keys.map(function (k) {
          const c = V.cell[V.tab](k);
          return '<button class="cx-cell' + (c.grade ? " g-" + c.grade : "") + (c.cls || "") + '" data-key="' + k + '">' + itemArt(V.tab, k, defer) + '<b>' + c.name + "</b><small>" + c.sub + "</small></button>";
        }).join("") + "</div>";
      }).join("") + "</div>" +
      '<div class="p2-bottom"><button class="cx-close">' + TEXT.party.close + '</button></div><div class="p2-pop" hidden></div>';
    if (defer) {
      const list = el.querySelector(".cx-list");
      V.observer = new IntersectionObserver(function (entries, observer) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting || !entry.target.isConnected) return;
          const img = entry.target;
          img.src = img.dataset.src;
          observer.unobserve(img);
        });
      }, { root: list, rootMargin: "140px 0px" });
      list.querySelectorAll("img[data-src]").forEach(img => V.observer.observe(img));
    }
    el.querySelectorAll(".p2-tab").forEach(function (b) { b.onclick = function () { V.tab = b.dataset.tab; V.render(); }; });
    el.querySelectorAll(".cx-cell").forEach(function (b) { b.onclick = function () { V.show(b.dataset.key); }; });
    el.querySelector(".cx-close").onclick = function () { V.stopImages(); if (CodexView.from === "title") showTitle(); else showScreen(CodexView.from); };
  },
  // 목록의 칸: 이름과 한 줄
  cell: {
    enemy: function (k) { const u = Codex.unit(k); return { name: u.name, sub: k === "waxDoll" ? TEXT.court.dollHp() : TEXT.codex.short(u) }; },
    ess: function (k) { const d = GAME_ESSENCES[k]; return { name: d.name, sub: d.trait ? d.trait.name : TEXT.grade[d.grade], grade: d.grade }; },
    event: function (k) { const d = GAME_EVENTS[k]; return { name: d.name, sub: (d.series ? TEXT.codex.part(d.series.part) + " · " : "") + TEXT.codex.tone[d.tone], cls: " tone-" + d.tone }; },
    epi: function (k) { const d = EPITHETS[k]; return { name: epiName(d), sub: d.desc }; },
    relic: function (k) { const d = GAME_RELICS[k]; return { name: d.name, sub: d.desc, grade: d.grade }; },
    gear: function (k) { const d = GAME_EQUIPMENT[k]; return { name: d.name, sub: TEXT.gear.slot[d.slot] + (d.fxText ? " · " + d.fxText[0][0] : ""), grade: d.grade }; },
  },
  // 설명 창
  link: function (tab, key, text) {
    return '<button class="cx-link" data-to="' + tab + '" data-ref="' + key + '">' + text + ' ›</button>';
  },
  origin: function (k, gear) {
    const T = TEXT.codex, p = Codex.place(k), foe = GAME_ENEMIES[k];
    const label = T.where(p.act) + " " + T.kind[p.type] + " · " + CodexView.link("enemy", k, foe.title || foe.name);
    if (Codex.finalDrop(k)) return label + '<div class="cx-locked">' + T.finalDrop + "</div>";
    return label + (gear ? " · " + T.gearChance : p.type === "elite" && p.act < MAP_CONFIG.acts ? " · " + T.moreElite : "");
  },
  combo: function (tab, key) {
    const T = TEXT.codex, hint = T.combos[tab] && T.combos[tab][key];
    if (!hint) return "";
    const links = hint.links.map(function ([dest, ref, card]) {
      const item = dest === "ess" ? GAME_ESSENCES[ref] : GAME_RELICS[ref];
      return CodexView.link(dest, ref, card ? item.name.replace(/의 정수$/, "") + " · " + GAME_CARDS[card].name : item.name);
    });
    return '<details class="cx-combo"><summary>' + T.comboTitle + '</summary><p>' +
      (typeof hint.note === "function" ? hint.note() : hint.note) + '</p><div>' + links.join("") + '</div></details>';
  },
  show: function (key, tab, history, restore) {
    tab = tab || CodexView.tab;
    history = history || [];
    const pop = document.querySelector("#codex .p2-pop"), r = CodexView.detail[tab](key);
    const combo = CodexView.combo(tab, key);
    if (combo) r.lines.splice(tab === "ess" ? 1 : 2, 0, combo);
    pop.innerHTML = '<div class="p2-pbox ci-box"><h3>' + itemArt(tab, key) + r.title + " <small>" + r.sub + "</small></h3>" + r.lines.map(function (l) { return "<div>" + l + "</div>"; }).join("") +
      '<div class="p2-pbtns">' + (history.length ? '<button class="cx-back">' + TEXT.codex.backDetail + '</button>' : '') + '<button class="p2-no">' + TEXT.party.close + "</button></div></div>";
    pop.hidden = false;
    const box = pop.querySelector(".ci-box");
    if (restore) {
      box.querySelectorAll("details").forEach(function (d, i) { d.open = restore.open[i]; });
      box.scrollTop = restore.top;
    }
    pop.querySelectorAll(".cx-link").forEach(function (b) {
      b.onclick = function () {
        const prev = { key: key, tab: tab, top: box.scrollTop, open: Array.from(box.querySelectorAll("details"), d => d.open) };
        CodexView.show(b.dataset.ref, b.dataset.to, history.concat(prev));
      };
    });
    if (history.length) pop.querySelector(".cx-back").onclick = function () {
      const prev = history.pop();
      CodexView.show(prev.key, prev.tab, history, prev);
    };
    pop.onclick = function (ev) { if (ev.target === pop || ev.target.closest(".p2-no")) pop.hidden = true; }; // 글을 읽다 눌러도 닫히지 않는다
  },
  gradeName: function (d) { return '<span class="g-' + d.grade + '">' + d.name + "</span>"; },
  head: function (s) { return '<b class="kw-kw">' + s + "</b> "; },

  // 글에 나온 키워드. "받는 피해 50% 감소"의 감소는 키워드(감소: 상태)가 아니다
  words: function (html) { return Kw.find(html); },

  // ---- 적 행동 글 (적 쪽에서 본 대상 이름을 쓴다) ----
  fx: function (u, list) {
    const T = TEXT.codex;
    return list.map(function (f) {
      f = Crowd.fx(u, f);
      let s = T.fx[f.op] ? T.fx[f.op](f) : CardInfo.fxText(u, [Object.assign({}, f, { to: undefined })], null, null).replace(/<\/?b[^>]*>/g, "").replace("무작위 적", "무작위 아군");
      if (!s) return "";
      if (f.ignoreShield) s += T.ignoreShield;
      if (f.shieldMul) s += T.shieldMul;
      if (f.byHands) s += T.perHand;
      if (f.op === "status" && f.max) s += " (최대 " + f.max + "겹)";
      if (f.perDebt) s += T.perDebt(Math.floor(u.mag * f.perDebt));
      if (f.brokenCut) s += T.brokenCut(f.brokenCut);
      if (f.ifHas) s += T.ifHas(f.ifHas);
      if (f.behind) s += T.behind(f.behind);
      if (f.plusMul) s = s.replace(" X", "×" + f.plusMul);
      if (f.plusGimmick) s += "+" + TEXT.boss.gauge[f.plusGimmick.key] + "×" + f.plusGimmick.mul;
      return s + (T.to[f.to] || "");
    }).filter(Boolean).join(", ");
  },
  // 거래 한 줄 (서리 계약자): 이름, 얻는 것 → n턴 뒤 대가. 도감과 전투 화면이 함께 쓴다
  dealText: function (d, mul) {
    const B = TEXT.boss, list = function (o, T) { const a = Pact.amount(o, mul); return Object.keys(a).map(function (k) { return T[k](a[k]); }).join(", "); };
    return "<b>" + d.name + "</b> " + Kw.mark(list(d.gain, B.pactGain) + " → " + B.pactLeft(d.days) + " " + list(d.pay, B.pactCost));
  },
  // 행동표 하나: 이름, 확률(확률로 안 나오면 연계·대신·특별), 대상, 효과, 다음 행동
  actsHtml: function (u, key, acts) {
    const T = TEXT.codex, total = acts.reduce(function (s, a) { return s + a.w; }, 0), all = [].concat.apply([], Codex.tables(key).map(function (t) { return t.acts; }));
    return acts.map(function (a) {
      const nx = a.next && all.find(function (x) { return x.id === a.next; }), fx = CodexView.fx(u, a.fx), to = a.target === "self" && a.fx[0] && T.fx[a.fx[0].op] ? "" : T.target[a.aim || a.target]; // 관 놓기처럼 글이 스스로 말하면 "자신"을 뺀다
      const body = [to && fx ? to + " · " + fx : fx, nx ? (a.needShift ? TEXT.battle.shiftNext(nx.name) : T.next(nx.name)) : "", a.once ? T.limit(1) : a.limit ? T.limit(a.limit) : ""].filter(Boolean).join(" · ");
      return '<div class="cx-act"><b>' + a.name + "</b> <em>" + (a.step ? TEXT.court.stepTitle(a.step) : a.w ? Math.round(100 * a.w / total) + "%" : all.some(function (x) { return x.next === a.id; }) ? T.chain : all.some(function (x) { return x.alt === a.id; }) ? T.instead : T.special) + "</em><div>" + Kw.mark(body || T.noFx) + "</div></div>";
    }).join("");
  },

  detail: {
    enemy: function (k) {
      const T = TEXT.codex, V = CodexView, d = GAME_ENEMIES[k], u = Codex.unit(k), p = Codex.place(k), out = [k === "waxDoll" ? TEXT.court.dollStats() : T.stats(u)];
      const from = Codex.eventFoes()[k], onlyEv = from && !d.summon && !Object.keys(GAME_ENCOUNTERS).some(function (a) { return JSON.stringify(GAME_ENCOUNTERS[a]).indexOf('"' + k + '"') >= 0; });
      if (d.authority) out.push('<span data-i="word:' + GAME_STATUS.authority.name + '">' + signArt("authority") + GAME_STATUS.authority.name + " " + d.authority + '</span> · ' + GAME_STATUS.authority.desc);
      if (k === "lateKing") out.push(KingView.allPairs());
      if (d.intro) out.push('<span class="cx-line">' + Explain.dialogue(d.intro) + "</span>");
      if (d.passiveName) out.push(V.head(TEXT.battle.passive + " · " + d.passiveName) + Kw.mark(d.passiveDesc));
      if (d.vows) out.push(V.head(TEXT.boss.vowKinds) + Object.keys(d.vows).map(function (v) { return d.vows[v].name + " (" + d.vows[v].desc + ")"; }).join(", "));
      if (d.pact) out.push(V.head(TEXT.boss.pactDeals) + d.pact.deals.map(function (x) { return "<br>" + CodexView.dealText(x, 1); }).join("")); // 서리 계약자
      Codex.tables(k).forEach(function (t) {
        out.push('<div class="cx-sub">' + T.table[t.kind](t) + "</div>" + (t.line ? '<span class="cx-line">' + Explain.dialogue(t.line) + "</span>" : "") + (t.enter ? '<div class="cx-act">' + T.enter + Kw.mark(V.fx(u, t.enter)) + "</div>" : "") + V.actsHtml(t.kind === "demon" ? Object.assign({}, u, { demon: true }) : u, k, t.acts));
      });
      if (!Codex.tables(k).length && k !== "waxDoll") out.push(T.noActs);
      const kws = CodexView.words(out.join(" ")); // 드랍 이름은 빼고 찾는다
      const ess = Codex.dropEss(k), gear = Codex.dropGear(k);
      if (ess || gear.length) {
        const final = Codex.finalDrop(k), links = ess ? [V.link("ess", ess, V.gradeName(GAME_ESSENCES[ess]))] : [];
        gear.forEach(function (g) { links.push(V.link("gear", g, V.gradeName(GAME_EQUIPMENT[g]))); });
        out.push('<div class="cx-sub">' + (final ? T.related : T.drop) + "</div>" + links.join(" ") + (final ? '<div class="cx-locked">' + T.finalDrop + "</div>" : ""));
      }
      return { title: d.name, sub: d.summon ? T.kind.summon : T.where(p.act) + " · " + (onlyEv ? T.kind.event(GAME_EVENTS[from].name) : T.kind[p.type]), lines: out.concat(kws.length ? ['<div class="cx-sub">' + T.words + "</div>"] : [], kws.map(Kw.line)) };
    },
    ess: function (k) {
      const T = TEXT.codex, d = GAME_ESSENCES[k], ev = Codex.fromEvents("essGain", k);
      const src = TOWN_GUESTS[k] ? TEXT.town.guestSource(k) : ESSENCE_GROUPS.common.includes(k) ? T.src.common : ESSENCE_GROUPS.event.includes(k) ? T.src.event(ev) : CodexView.origin(k);
      const owner = CardInfo.unitOf(null, null), lines = [T.src.label + src], max = EssUp.max(k);
      if (k === "lateLetter") lines.push(T.letter);
      if (max) lines.push('<details class="cx-max"><summary>' + T.maxCards(max) + '</summary>' +
        CardInfo.essCards({ key: k, lv: max }, owner).join("") + '</details>');
      return { title: CodexView.gradeName(d), sub: TEXT.grade[d.grade] + " · " + TEXT.party.baseStats, lines: lines.concat(CardInfo.essLines(k, owner)) };
    },
    event: function (k) {
      const T = TEXT.codex, d = GAME_EVENTS[k], marks = [], foes = [];
      const scene = function (s) {
        return eventText(RunEvent.fill(s.text)) + s.choices.map(function (c) {
          if (!c.roll) Codex.walk(c.fx, function (f) { if (f.op === "mark" && marks.indexOf(f.key) < 0) marks.push(f.key); if (f.op === "battle") (f.enemies || []).forEach(function (e) { foes.push(GAME_ENEMIES[e].name); }); });
          const hint = eventHint(c);
          return '<div class="cx-act"><b>' + eventLabel(c) + "</b>" + (hint ? "<div>" + hint + "</div>" : "") + "</div>";
        }).join("");
      };
      const lines = [eventArt(k) + scene(d)];
      if (TOWN_GUESTS[k]) lines.push(Explain.tag("guest", k, Party.fullName(Run.guestOffer(k)), "guest-ess"));
      Object.keys(d.pages || {}).forEach(function (p) { lines.push('<div class="cx-sub">' + T.page + "</div>" + scene(d.pages[p])); });
      if (foes.length) lines.push(T.foes + Codex.uniq(foes).join(", "));
      marks.forEach(function (m) { const x = MARK_DATA[m]; lines.push('<b class="mk-' + x.type + '">' + TEXT.event.markKind[x.type] + " · " + x.name + "</b> " + Kw.mark(x.desc)); });
      const pool = d.pool === "town" ? (TOWN_GUESTS[k] ? T.where(TOWN_GUESTS[k].act) : TEXT.town.guildActs) :
        d.series ? EVENT_SERIES[d.series.key].name + " " + T.part(d.series.part) : d.pool === "piece" ? TEXT.piece.room : d.pool === "later" ? T.group.later : d.pool === "common" ? T.poolCommon : T.where(d.pool);
      return { title: '<span class="ev-title tone-' + d.tone + '">' + d.name + "</span>", sub: pool + " · " + T.tone[d.tone], lines: lines };
    },
    epi: function (k) { const r = Explain.kinds.epi(k), d = EPITHETS[k]; return { title: r.title, sub: TEXT.epi.type[d.type], lines: r.lines.slice(0, 2).concat(d.turn ? [TEXT.epi.turn(epiName(EPITHETS[d.turn]))] : [], CodexView.words(d.desc).map(Kw.line)) }; },
    relic: function (k) { const d = GAME_RELICS[k]; return { title: CodexView.gradeName(d), sub: TEXT.grade[d.grade] + (d.from ? " · " + TEXT.codex.fromAct(d.from) : ""), lines: [TEXT.codex.src.label + Codex.relicSources(k), Kw.mark(d.desc), Explain.flavor(d.line)] }; },
    gear: function (k) {
      const T = TEXT.codex, G = TEXT.gear, d = GAME_EQUIPMENT[k], foe = d.from && GAME_ENEMIES[d.from], out = [T.src.label + (foe ? CodexView.origin(d.from, true) : d.event ? T.src.event(Codex.fromEvents("gearKey", k)) : T.src.gear), G.statList(d.stats)];
      const max = GEAR_CONFIG.upMax, stats = function (act) { return G.statList(Gear.stats({ key: k, lv: max, act: act })); };
      if (foe) out.push(CodexView.head(T.maxStats(max)) + stats());
      else out.push('<details class="cx-max"><summary>' + T.maxStats(max) + '</summary>' + T.byAct +
        Array.from({ length: MAP_CONFIG.acts }, function (_, i) { return "<div>" + T.where(i + 1) + " · " + stats(i + 1) + "</div>"; }).join("") + "</details>");
      (d.fxText || []).forEach(function (x) { out.push(CodexView.head(x[0]) + Kw.mark(x[1])); });
      if (d.up3Text) out.push(CodexView.head(G.fxUp3) + Kw.mark(d.up3Text));
      if (d.cards) d.cards.forEach(function (c) { const cd = GAME_CARDS[c.id]; out.push('<div class="ci-card t-' + cd.type + '"><b>' + cd.name + " ×" + c.n + "</b>" + CardInfo.lines(cd, CardInfo.unitOf(null, null), null, null, cd.once ? TEXT.battle.tagOnce : cd.retain ? TEXT.battle.tagRetain : "").map(function (l) { return "<div>" + l + "</div>"; }).join("") + "</div>"); });
      out.push(T.sell(Gear.sellPrice({ key: k })));
      if (d.desc) out.push(Explain.flavor(d.desc));
      const kws = CodexView.words((d.fxText || []).map(function (x) { return x[1]; }).concat(d.up3Text || "").join(" "));
      return { title: CodexView.gradeName(d), sub: TEXT.grade[d.grade] + " · " + G.slot[d.slot], lines: out.concat(kws.map(Kw.line)) };
    },
  },
};
