// 이벤트방 진행 (구현 42번, content/events.md). 화면을 모른다 (화면은 js/eventview.js). 데이터는 data/events.js
// 런: run.ev = { seen: { 이벤트: 나온 횟수 }, last: 바로 앞 이벤트, town: { 키: 값 } 다음 마을에 남는 표시 }
// 방: node.event = { key, page: 지금 장면(없으면 처음), battle?: 이벤트 전투 중 { win, fx }, result?: 마지막 결과 } (이어하기에도 같은 장면)
const RunEvent = {
  ev: function () { return run.ev || (run.ev = { seen: {}, last: null, town: {} }); },
  node: function () { const n = Run.node(run.inNode); return n && n.type === "event" ? n : null; },
  data: function (key) { return GAME_EVENTS[key] || null; },

  // ---- 뽑기 (events.md "등장 규칙") ----
  // 이벤트가 나올 수 있나: 이번 막에 맞고, 아직 나오지 않았거나(반복은 횟수 안·바로 앞과 다름), 조건이 맞는다
  can: function (key, act) {
    const d = GAME_EVENTS[key], E = RunEvent.ev(), n = E.seen[key] || 0;
    if (!d || d.dev) return false;
    if (d.pool !== "common" && d.pool !== "series" && d.pool !== act) return false;
    if (n >= (d.repeat || 1) || (d.repeat && E.last === key)) return false;
    return RunEvent.needOk(d.need);
  },
  // 조건 { members, gold, food, ess: 'any'|'inv'|'equipped' }
  needOk: function (need) {
    if (!need) return true;
    const p = run.party;
    if (need.members && p.members.length < need.members) return false;
    if (need.gold && run.gold < need.gold) return false;
    if (need.food && run.food < need.food) return false;
    if (need.ess === "inv" && !p.inv.length) return false;
    if (need.ess === "equipped" && !p.members.some(function (m) { return m.essences.length; })) return false;
    if (need.ess === "any" && !p.inv.length && !p.members.some(function (m) { return m.essences.length; })) return false;
    return true;
  },
  weight: function (d) { const W = EVENT_CONFIG.w; return d.w || (d.pool === "common" ? (d.repeat ? W.repeat : W.common) : d.pool === "series" ? W.series : W.act); },
  // 이벤트방에 들어갔을 때: 이벤트를 정한다 (이미 정했으면 그대로). 풀이 비면 key = null (빈 방)
  start: function (devKey) {
    const n = RunEvent.node();
    if (!n) return null;
    if (n.event) return n.event;
    const cand = Object.keys(GAME_EVENTS).filter(function (k) { return RunEvent.can(k, n.act); });
    const key = devKey || (cand.length ? Rng.weighted(run.rng, cand.map(function (k) { return [k, RunEvent.weight(GAME_EVENTS[k])]; })) : null);
    n.event = { key: key, page: null };
    if (key) { const E = RunEvent.ev(); E.seen[key] = (E.seen[key] || 0) + 1; E.last = key; }
    return n.event;
  },
  // 지금 장면 { text, choices } (빈 방이면 null)
  scene: function () {
    const n = RunEvent.node(), e = n && n.event, d = e && RunEvent.data(e.key);
    if (!d) return null;
    return e.page ? d.pages[e.page] : d;
  },
  // 선택지를 고를 수 있나: 값(골드·식량)과 조건. 고를 수 없으면 이유 글, 되면 null
  why: function (c) {
    const T = TEXT.event;
    if (c.cost && c.cost.gold && run.gold < c.cost.gold) return T.noGold;
    if (c.cost && c.cost.food && run.food < c.cost.food) return T.noFood;
    if (!RunEvent.needOk(c.need)) return T.noNeed;
    return null;
  },
  // 빈 방을 지나간다: 식량 +1, 방이 끝난다
  passEmpty: function () {
    const n = RunEvent.node();
    if (!n || (n.event && n.event.key)) return 0;
    const f = Math.min(EVENT_CONFIG.emptyFood, ECONOMY.maxFood - run.food);
    run.food += f;
    Run.resolve();
    return f;
  },

  // ---- 고르기 ----
  // i번 선택지를 고른다. memberKey = 대원 1명을 고르는 선택지의 대원. 결과 { lines: [결과 글], text, battle?, reward?, next?, done }
  // done = 방이 끝났다. battle = 이벤트 전투를 열어야 한다 (화면이 Run.eventBattleSetup으로). next = 다음 장면이 있다
  choose: function (i, memberKey) {
    const n = RunEvent.node(), sc = RunEvent.scene(), c = sc && sc.choices[i];
    if (!c || RunEvent.why(c)) return null;
    if (c.pick === "member" && !Party.member(run.party, memberKey)) return null;
    const out = { lines: [], text: c.text || "" };
    if (c.leave) { Run.resolve(); out.done = true; return out; }
    if (c.cost && c.cost.gold) { run.gold -= c.cost.gold; out.lines.push(TEXT.event.paid("gold", c.cost.gold)); }
    if (c.cost && c.cost.food) { run.food -= c.cost.food; out.lines.push(TEXT.event.paid("food", c.cost.food)); }
    let fx = c.fx || [];
    if (c.roll) { const r = Rng.weighted(run.rng, c.roll.map(function (x) { return [x, x.w]; })); fx = r.fx; out.text = r.text || out.text; }
    const ctx = { pick: memberKey ? Party.member(run.party, memberKey) : null, rand: null, out: out };
    fx.forEach(function (f) { RunEvent.apply(f, ctx); });
    if (out.battle) { n.event.battle = { win: out.battle.win || null, fx: out.battle.fx || [] }; return out; }
    RunEvent.after(n, c.go || null, out);
    return out;
  },
  // 결과 뒤: 다음 장면이 있으면 그 장면, 없으면 방이 끝난다
  after: function (n, go, out) {
    if (go) { n.event.page = go; out.next = true; }
    else if (run.party.members.length) { Run.resolve(); out.done = true; }
    if (out.reward) run.pendingReward = { gold: 0, loot: 0, choices: out.reward, remove: false, src: "event" };
  },
  // 결과 하나를 적용하고 결과 글을 out.lines에 더한다
  apply: function (f, ctx) {
    const T = TEXT.event, L = ctx.out.lines, p = run.party, act = run.act;
    const who = function () {
      if (f.who === "pick") return ctx.pick ? [ctx.pick] : [];
      if (f.who === "random") { if (!ctx.rand || p.members.indexOf(ctx.rand) < 0) ctx.rand = p.members.length ? Rng.pick(run.rng, p.members) : null; return ctx.rand ? [ctx.rand] : []; }
      return p.members.slice();
    };
    switch (f.op) {
      case "gold": run.gold = Math.max(0, run.gold + f.n); L.push(T.gold(f.n)); break;
      case "food": { const b = run.food; run.food = Math.max(0, Math.min(ECONOMY.maxFood, run.food + f.n)); L.push(T.food(run.food - b)); break; }
      case "foodPct": { const k = Math.min(run.food, Math.max(f.min || 0, Math.floor(run.food * f.k))); run.food -= k; L.push(T.food(-k)); break; }
      case "hurt": who().forEach(function (m) { const d = Math.min(m.hp - 1, Math.floor(m.maxHp * f.k)); m.hp -= Math.max(0, d); L.push(T.hurt(Party.fullName(m), Math.max(0, d))); }); break; // 이벤트로는 죽지 않는다
      case "heal": who().forEach(function (m) { const h = Math.min(m.maxHp - m.hp, Math.floor(m.maxHp * f.k)); m.hp += h; L.push(T.heal(Party.fullName(m), h)); }); break;
      case "maxHp": who().forEach(function (m) { const d = Math.trunc(m.maxHp * f.k); m.maxHp = Math.max(1, m.maxHp + d); m.hp = Math.max(1, Math.min(m.maxHp, m.hp + Math.max(0, d))); L.push(T.maxHp(Party.fullName(m), d)); }); break;
      case "mark": who().forEach(function (m) { const ok = Mark.add(m, f.key, f.dur); L.push(T.mark(Party.fullName(m), MARK_DATA[f.key], f.dur, ok)); }); break;
      case "essPick": { const ch = RunEvent.essChoices(f, act); if (ch.length) { ctx.out.reward = ch; L.push(T.essPick(ch.length)); } break; }
      case "essGain": { const k = f.key || RunEvent.essChoices(Object.assign({ n: 1 }, f), act)[0]; if (k) { const ok = Party.gain(p, k); L.push(T.essGain(GAME_ESSENCES[k], ok)); } break; }
      case "loseEss": { const lost = RunEvent.loseRandom(f.from || "any"); ctx.lost = lost; if (lost) L.push(T.loseEss(GAME_ESSENCES[lost.key], lost.who)); break; }
      case "gear": for (let g = 0; g < (f.n || 1); g++) { const k = Gear.rollCommon(run.rng, Run.chestGrades("equip", act)); if (k) L.push(TEXT.gear.drop('<span class="g-' + GAME_EQUIPMENT[k].grade + '">' + GAME_EQUIPMENT[k].name + "</span>", Gear.gain(p, k, 0, act))); } break;
      case "relic": { const r = Run.relicDrop(Run.chestGrades("relic", act)); L.push(r.key ? T.relic(GAME_RELICS[r.key]) : TEXT.relic.allGold(r.gold)); break; }
      case "battle": ctx.out.battle = { pool: f.pool || "two", win: f.win, fx: f.fx }; break;
      case "town": { const E = RunEvent.ev(); E.town = E.town || {}; E.town[f.key] = f.n === undefined ? true : f.n; L.push(T.town(f.key)); break; }
    }
  },
  // 정수 후보 n개 (서로 다름): group common = 공용(grades 등급 확률, 없으면 상자 정수 등급), monster = 이번 막 몬스터 고유 정수
  essChoices: function (f, act) {
    const out = [];
    if (f.group === "monster") {
      const pool = (ESSENCE_GROUPS["act" + act] || ESSENCE_GROUPS.act1).filter(function (k) { return GAME_ENEMIES[k] && !run.party.members.every(function (m) { return Party.has(m, k); }); });
      while (out.length < f.n && out.length < pool.length) { const k = Rng.pick(run.rng, pool); if (out.indexOf(k) < 0) out.push(k); }
      return out;
    }
    const w = f.grades || Run.chestGrades("essence", act);
    for (let g = 0; out.length < f.n && g < 50; g++) { const k = Run.commonPick(w, out); if (k) out.push(k); }
    return out;
  },
  // 무작위 정수 1개 잃기 (from = inv 보유 칸 | equipped 장착 | any 둘 다). { key, grade, who(대원 이름, 보유 칸이면 null) } 또는 null
  loseRandom: function (from) {
    const p = run.party, all = [];
    if (from !== "equipped") p.inv.forEach(function (e, i) { all.push({ inv: i, e: e }); });
    if (from !== "inv") p.members.forEach(function (m) { m.essences.forEach(function (e, i) { all.push({ m: m, i: i, e: e }); }); });
    if (!all.length) return null;
    const x = Rng.pick(run.rng, all), key = x.e.key;
    if (x.m) Party.removeEssence(p, x.m.key, x.i); else p.inv.splice(x.inv, 1);
    return { key: key, grade: GAME_ESSENCES[key].grade, who: x.m ? Party.fullName(x.m) : null };
  },

  // ---- 이벤트 전투 ----
  // 이번 막 조합표의 pool(two·three)에서 한 조합. Run.battleSetup과 같은 모양 (BattleView.open 재료)
  battleSetup: function () {
    const n = RunEvent.node(), b = n && n.event && n.event.battle;
    if (!b) return null;
    const tabs = GAME_ENCOUNTERS, tab = tabs[n.act] || tabs[Math.max.apply(null, Object.keys(tabs).map(Number))];
    if (!b.combo) b.combo = Rng.weighted(run.rng, (tab[b.pool || "two"] || tab.two).map(function (c) { return [c, c.w]; })).id; // 이어하기에도 같은 조합
    const all = tab.first.concat(tab.two, tab.three), c = all.find(function (x) { return x.id === b.combo; });
    return {
      title: TEXT.event.battleTitle(RunEvent.data(n.event.key).name), scale: Run.scale(n.act, "battle"),
      allies: Party.battleAllies(run.party), relics: (run.relics || []).slice(), food: run.food || 0, gold: run.gold || 0,
      enemies: c.enemies.map(function (k) { return Run.scaled(k, n.act, "battle"); }),
    };
  },
  // 이벤트 전투에서 이겼다 (Run.afterBattle이 부른다): 더하는 결과를 적용하고, 다음 장면이 있으면 그 장면(방은 끝나지 않는다). 결과 글
  battleWon: function (n) {
    const b = n.event.battle, out = { lines: [] };
    (b.fx || []).forEach(function (f) { RunEvent.apply(f, { pick: null, rand: null, out: out }); });
    n.event.battle = null;
    n.event.combo = b.combo;
    if (b.win) n.event.page = b.win;
    return { lines: out.lines, keep: !!b.win, reward: out.reward };
  },
};
