// 이벤트방 진행 (구현 42번, content/events.md). 화면을 모른다 (화면은 js/eventview.js). 데이터는 data/events.js
// 런: run.ev = { seen: { 이벤트: 나온 횟수 }, last: 바로 앞 이벤트, town: { 키: 값 } 다음 마을에 남는 표시 }
// 방: node.event = { key, page: 지금 장면(없으면 처음), battle?: 이벤트 전투 중 { win, fx }, result?: 마지막 결과 } (이어하기에도 같은 장면)
const RunEvent = {
  ev: function () { return run.ev || (run.ev = { seen: {}, last: null, town: {} }); },
  node: function () { const n = Run.node(run.inNode); return n && n.type === "event" ? n : null; },
  data: function (key) { return GAME_EVENTS[key] || null; },
  // 이번 막에만 남는 표시 (run.ev.act = { act, 키: true }): three 일반 전투 3마리 풀, ash 방마다 식량 +1, bellCut·coffinCut 보스 약화
  // 값이 있는 표시 (구현 46번): rooms 두 칸 앞까지 모두 보인다, scout 멀리 보일 확률 +n%p, brideVeil 재의 신부 시작 면사포 (0도 값이다)
  flag: function (key) { const v = RunEvent.flagVal(key); return v !== undefined && v !== false; },
  flagVal: function (key) { const a = run.ev && run.ev.act; return a && a.act === run.act ? a[key] : undefined; },
  num: function (key) { return Number(RunEvent.flagVal(key)) || 0; },
  setFlag: function (key, n, add) {
    const E = RunEvent.ev();
    if (!E.act || E.act.act !== run.act) E.act = { act: run.act };
    if (EVENT_CONFIG.act5.doors.includes(key)) for (const door of EVENT_CONFIG.act5.doors) delete E.act[door];
    E.act[key] = n === undefined ? true : add ? (Number(E.act[key]) || 0) + n : n;
  },

  // ---- 시리즈 (구현 46번, events.md "시리즈"): run.ev.series = { 시리즈: { route: 갈래, next: 다음 편, at: 앞 편을 한 막, done } } ----
  series: function () { const E = RunEvent.ev(); return E.series || (E.series = {}); },
  // 이번 탐색에 보장할 다음 편 이벤트 키 (없으면 null). 막 고유 시리즈는 막이 바뀌면 끊기고, 막을 넘는 시리즈는 한 막에 한 편
  nextSeries: function () {
    const S = RunEvent.series();
    const keys = Object.keys(S);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i], s = S[k], def = EVENT_SERIES[k];
      if (s.done) continue;
      if (def.act && run.act !== s.at) { s.done = "cut"; continue; }
      if (def.cross && run.act === s.at) continue;
      const ev = Object.keys(GAME_EVENTS).find(function (e) { const x = GAME_EVENTS[e].series; return x && x.key === k && x.part === s.next && (!x.route || x.route.indexOf(s.route) >= 0); });
      if (ev && !RunEvent.ev().seen[ev]) return ev;
    }
    return null;
  },
  // 이번 막 일반 몬스터 n마리 (조합표에 나오는 적, 소환체·엘리트 빼고)
  actMonsters: function (n) {
    const tabs = GAME_ENCOUNTERS, tab = tabs[run.act] || tabs[Math.max.apply(null, Object.keys(tabs).map(Number))], pool = [];
    tab.first.concat(tab.two, tab.three).forEach(function (c) { c.enemies.forEach(function (k) { const d = GAME_ENEMIES[k]; if (pool.indexOf(k) < 0 && !d.summon && !d.elite && !d.boss) pool.push(k); }); });
    const out = [];
    for (let i = 0; i < n && pool.length; i++) out.push(Rng.pick(run.rng, pool));
    return out;
  },
  curses: function (m) { return Mark.list(m).filter(function (x) { return Mark.data(x.key).type === "curse"; }); },

  // ---- 뽑기 (events.md "등장 규칙") ----
  // 이벤트가 나올 수 있나: 이번 막에 맞고, 아직 나오지 않았거나(반복은 횟수 안·바로 앞과 다름), 조건이 맞는다
  can: function (key, act) {
    const d = GAME_EVENTS[key], E = RunEvent.ev(), n = E.seen[key] || 0;
    if (!d || d.dev) return false;
    if (d.pool === "later") return false; // 뒷일은 예약된 방에서만 (js/runmemory.js)
    if (d.pool === "town") {
      const guest = TOWN_GUESTS[key];
      if (act >= MAP_CONFIG.acts || (guest && (guest.act !== act || E.town?.guest))) return false;
    } else if (d.pool !== "common" && d.pool !== "series" && d.pool !== act) return false;
    if (d.series && (d.series.part > 1 || (EVENT_SERIES[d.series.key].act && EVENT_SERIES[d.series.key].act !== act) || RunEvent.series()[d.series.key])) return false; // 시리즈는 아직 시작하지 않은 1편만 (막 고유면 그 막)
    if (d.series) {
      const def = EVENT_SERIES[d.series.key], left = def.parts - 1;
      if (def.cross && MAP_CONFIG.acts - act < left) return false;
      if (def.act && run.map && run.map.cells.filter(function (r) {
        return r.id !== run.inNode && r.id !== run.map.goto && !r.done && !r.goal && !r.series;
      }).length < left) return false;
    }
    if (n >= (d.repeat || 1) || (d.repeat && E.last === key)) return false;
    return RunEvent.needOk(d.need);
  },
  // 조건 { members, gold, food, ess: 'any'|'inv'|'equipped', inv: 보유 정수 n개 이상, up: 강화할 수 있는 장착 정수, gearUp: 강화할 수 있는 장비, forge: 둘 중 하나 }
  needOk: function (need) {
    if (!need) return true;
    const p = run.party;
    if (need.inv && p.inv.length < need.inv) return false;
    if (need.curse && !p.members.some(function (m) { return RunEvent.curses(m).length; })) return false;
    if (need.up && !RunEvent.essTargets({ ess: "equipped", up: true }).length) return false;
    if (need.gearUp && !RunEvent.gearTargets({ up: true }).length) return false;
    if (need.forge && !RunEvent.essTargets({ ess: "equipped", up: true }).length && !RunEvent.gearTargets({ up: true }).length) return false;
    if (need.foe && !Run.chaseAt()) return false;
    if (need.epi && !p.members.some(function (m) { return (Epithet.of(m) || {}).type === need.epi; })) return false;
    if (need.members && p.members.length < need.members) return false;
    if (need.gold && run.gold < need.gold) return false;
    if (need.soul && (run.party.soul || 0) < need.soul) return false;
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
    const debt = n.piece && RunEvent.mem("debt") ? "pieceDebt" : null; // 외상 장부: 다음 조각 방에 서기가 먼저 와 있다
    const key = devKey || n.series || debt || n.pieceEv || (cand.length ? Rng.weighted(run.rng, cand.map(function (k) { return [k, RunEvent.weight(GAME_EVENTS[k])]; })) : null);
    const st = key && (GAME_EVENTS[key].starts || []).find(function (s) { return RunEvent.whenOk(s.when); }); // 앞에서 한 일에 따라 다른 장면으로 시작한다
    n.event = { key: key, page: st ? st.page : null };
    if (key) {
      const past = RunEvent.recall(key, st);
      if (past) n.event.past = past;
    }
    if (key) { const E = RunEvent.ev(); E.seen[key] = (E.seen[key] || 0) + 1; E.last = key; }
    return n.event;
  },
  // 이 이벤트에서 앞 장면에 고른 대원 (뒤 장면의 {고른}과 who: "pick")
  chosen: function () { const e = RunEvent.node().event; return (e.who && Party.member(run.party, e.who)) || null; },
  // 글의 {앞} {고른} {걸린}을 대원 이름으로 바꾼다. 없으면(도감) "대원". {한일} = 원정대가 한 일 (js/runmemory.js)
  fill: function (text, ctx) {
    const c = ctx || {}, who = { "앞": c.front, "고른": c.pick, "걸린": c.rand };
    return (text || "").replace(/\{한일\}/g, c.deed || TEXT.event.deedNone).replace(/\{(앞|고른|걸린)(?::([가-힣]+))?\}/g, function (_, k, josa) {
      const name = who[k] ? Party.fullName(who[k]) : TEXT.event.someone;
      return '<b class="ev-n">' + name + "</b>" + (josa ? Josa.pick(name, josa) : "");
    });
  },
  front: function () { return run.party.members[0] || null; },
  // 지금 장면 { text, choices } (빈 방이면 null)
  scene: function () {
    const n = RunEvent.node(), e = n && n.event, d = e && RunEvent.data(e.key);
    if (!d) return null;
    const sc = e.page === "~offer" ? RunEvent.offerScene(e.offer) : e.page ? d.pages[e.page] : d, used = e.used || [];
    if (!sc.choices.some(function (c) { return c.when || c.once; })) return RunEvent.withExit(sc);
    return RunEvent.withExit(Object.assign({}, sc, { choices: sc.choices.filter(function (c) { return RunEvent.whenOk(c.when) && !(c.once && used.indexOf(c.label) >= 0); }) }));
  },
  // 고를 수 있는 선택지가 하나도 없을 때만 떠나는 선택지를 붙인다 (방에 갇히지 않게)
  withExit: function (sc) {
    if (sc.choices.some(function (c) { return !RunEvent.why(c); })) return sc;
    return Object.assign({}, sc, { choices: sc.choices.concat([{ label: TEXT.event.noWay, leave: true }]) });
  },
  // 고를 대상 (선택지의 pick). ref = 화면이 돌려주는 이름 ("m:대원:번호" 장착 정수, "inv:번호" 보유 칸, 장비는 "m:대원:칸" / "inv:번호")
  // 정수 { ess: 'equipped'|'inv'|'any', up: 강화할 수 있는 것만, n: 고를 개수 }
  essTargets: function (spec) {
    const p = run.party, out = [];
    if (spec.ess !== "inv") p.members.forEach(function (m) { m.essences.forEach(function (e, i) { if (!spec.up || EssUp.room(e)) out.push({ ref: "m:" + m.key + ":" + i, e: e, m: m }); }); });
    if (spec.ess === "inv" || spec.ess === "any") p.inv.forEach(function (e, i) { if (!spec.up || EssUp.room(e)) out.push({ ref: "inv:" + i, e: e, m: null }); });
    return out;
  },
  // 장비 { gear: true, up: 강화할 수 있는 것만 }
  gearTargets: function (spec) {
    const p = run.party, out = [], ok = function (it) { return !spec.up || (it.lv || 0) < GEAR_CONFIG.upMax; };
    p.members.forEach(function (m) { GEAR_CONFIG.slots.forEach(function (s) { const it = Gear.slotOf(m, s); if (it && ok(it)) out.push({ ref: "m:" + m.key + ":" + s, it: it, m: m }); }); });
    Gear.fix(p).gear.forEach(function (it, i) { if (ok(it)) out.push({ ref: "inv:" + i, it: it, m: null }); });
    return out;
  },
  targets: function (pick) { return pick && pick.gear ? RunEvent.gearTargets(pick) : pick && pick.ess ? RunEvent.essTargets(pick) : []; },
  // 대원 고르기의 조건 (pickNeed): up = 강화할 수 있는 장착 정수가 있는 대원, ess = 장착 정수가 있는 대원
  memberOk: function (c, m) {
    if (c.pickNeed === "up") return m.essences.some(function (e) { return EssUp.room(e); });
    if (c.pickNeed === "ess") return m.essences.length > 0;
    if (c.pickNeed && c.pickNeed.epi) return (Epithet.of(m) || {}).type === c.pickNeed.epi;
    if (c.pickNeed === "notBad") return (Epithet.of(m) || {}).type !== "bad";
    if (c.pickNeed === "notFront") return m !== RunEvent.front();
    if (c.pickNeed === "curse") return RunEvent.curses(m).length > 0;
    if (c.pickNeed && c.pickNeed.has) return Party.has(m, c.pickNeed.has);
    if (c.pickNeed && c.pickNeed.stat) return m[c.pickNeed.stat] + Gear.total(m)[c.pickNeed.stat] >= c.pickNeed.n; // 장비까지 더한 능력치
    return true;
  },
  // 장비 3개 중 1개 같은 "고르기 장면" (offer = { kind: 'gear', keys })
  offerScene: function (o) {
    if (o.kind === "epi") return { text: TEXT.epi.offerText, choices: o.keys.map(function (k) { return { label: EPITHETS[k].name, epiKey: k, fx: [{ op: "epi", who: "pick", key: k }] }; }) };
    return { text: TEXT.event.offerText, choices: o.keys.map(function (k) { return { label: GAME_EQUIPMENT[k].name, gearKey: k, fx: [{ op: "gearKey", key: k }] }; }) };
  },
  // 선택지를 고를 수 있나: 값(골드·식량)과 조건. 고를 수 없으면 이유 글, 되면 null
  why: function (c) {
    const T = TEXT.event;
    if (c.cost && c.cost.gold && run.gold < c.cost.gold) return T.noGold;
    if (c.cost && c.cost.food && run.food < c.cost.food) return T.noFood;
    if (c.cost && c.cost.key && (run.keys || 0) < c.cost.key) return T.noKey;
    if (c.cost && c.cost.soul && (run.party.soul || 0) < c.cost.soul) return T.noSoul;
    if (!RunEvent.needOk(c.need)) return T.noNeed;
    if ((c.pick && (c.pick.ess || c.pick.gear) && RunEvent.targets(c.pick).length < (c.pick.n || 1)) || (c.pick === "member" && c.pickNeed && !run.party.members.some(function (m) { return RunEvent.memberOk(c, m); }))) return T.noTarget;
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
  // i번 선택지를 고른다. sel = 대원 1명을 고르는 선택지면 대원 키, 정수·장비를 고르는 선택지면 ref 목록. 결과 { lines: [결과 글], text, battle?, reward?, next?, done }
  // done = 방이 끝났다. battle = 이벤트 전투를 열어야 한다 (화면이 RunEvent.battleSetup으로). next = 다음 장면이 있다
  choose: function (i, sel) {
    const n = RunEvent.node(), sc = RunEvent.scene(), c = sc && sc.choices[i];
    if (!c || RunEvent.why(c)) return null;
    let memberKey = typeof sel === "string" ? sel : null, picks = [];
    if (c.pick === "member" && (!Party.member(run.party, memberKey) || !RunEvent.memberOk(c, Party.member(run.party, memberKey)))) return null;
    if (c.pick && (c.pick.ess || c.pick.gear)) { // 고른 정수·장비: 이름이 맞고, 서로 다르고, 개수가 맞아야 한다
      const all = RunEvent.targets(c.pick), refs = (sel || []).filter(function (r, j, l) { return l.indexOf(r) === j; });
      picks = refs.map(function (r) { return all.find(function (x) { return x.ref === r; }); });
      if (picks.length !== (c.pick.n || 1) || picks.some(function (x) { return !x; })) return null;
      if (picks[0].m) memberKey = picks[0].m.key; // 고른 장착 정수의 대원 = "그 대원"
    }
    const out = { lines: [], text: c.text || "" };
    if (c.leave) { Run.resolve(); out.done = true; return out; }
    if (c.cost && c.cost.gold) { run.gold -= c.cost.gold; out.lines.push(TEXT.event.paid("gold", c.cost.gold)); }
    if (c.cost && c.cost.food) { run.food -= c.cost.food; out.lines.push(TEXT.event.paid("food", c.cost.food)); }
    if (c.cost && c.cost.key) { run.keys -= c.cost.key; out.lines.push(TEXT.event.paid("key", c.cost.key)); }
    if (c.cost && c.cost.soul) { run.party.soul -= c.cost.soul; out.lines.push(TEXT.event.paid("soul", c.cost.soul)); }
    let fx = c.fx || [], go = c.go || null;
    if (c.roll) { const r = Rng.weighted(run.rng, c.roll.map(function (x) { return [x, x.w]; })); fx = r.fx || []; out.text = r.text || out.text; go = r.go || go; }
    if (Array.isArray(go)) go = Rng.pick(run.rng, go); // 여러 장면 중 하나 (수수께끼)
    if (memberKey) n.event.who = memberKey;
    if (c.once) n.event.used = (n.event.used || []).concat(c.label);
    const ctx = { front: RunEvent.front(), pick: memberKey ? Party.member(run.party, memberKey) : RunEvent.chosen(), picks: picks, rand: null, out: out, lost: [] };
    if (c.bet) { const all = RunEvent.essTargets({ ess: c.bet }); ctx.bet = all.length ? Rng.pick(run.rng, all) : null; if (ctx.bet) out.lines.push(TEXT.event.bet(GAME_ESSENCES[ctx.bet.e.key])); } // 해골 도박사: 건 정수 (무작위)
    ctx.choice = { from: n.event.key, label: c.label };
    fx.forEach(function (f) { RunEvent.apply(f, ctx); });
    out.text = RunEvent.fill(out.text, ctx);
    if (out.offer) { n.event.offer = out.offer; RunEvent.after(n, "~offer", out); return out; }
    if (out.battle) { n.event.battle = { pool: out.battle.pool, enemies: out.battle.enemies || null, win: out.battle.win || null, fx: out.battle.fx || [] }; return out; }
    RunEvent.after(n, go, out);
    return out;
  },
  // 결과 뒤: 다음 장면이 있으면 그 장면, 없으면 방이 끝난다
  after: function (n, go, out) {
    if (go) { n.event.page = go; out.next = true; }
    else if (run.party.members.length) {
      const key = n.piece ? null : Run.rollKey("event"); // 이벤트를 치르면 가끔 열쇠 (지나치면 없다)
      if (key) out.lines.push(key);
      Run.resolve(); out.done = true;
    }
    if (out.reward) run.pendingReward = { gold: 0, loot: 0, choices: out.reward, remove: false, src: "event" };
  },
  // 결과 하나를 적용하고 결과 글을 out.lines에 더한다
  gearLine: function (name, got) { return got ? TEXT.gear.drop(name, true) : TEXT.gear.foundOnly(name); },
  apply: function (f, ctx) {
    if (ctx.choice && ["series", "later", "mem", "flag"].includes(f.op)) {
      const E = RunEvent.ev();
      (E.choices || (E.choices = {}))[f.op + ":" + f.key] = ctx.choice;
    }
    const T = TEXT.event, L = ctx.out.lines, p = run.party, act = run.act;
    const who = function () {
      if (f.who === "front") return [RunEvent.front()].filter(Boolean);
      if (f.who === "pick") return ctx.pick ? [ctx.pick] : [];
      if (f.who === "random") { if (!ctx.rand || p.members.indexOf(ctx.rand) < 0) ctx.rand = p.members.length ? Rng.pick(run.rng, p.members) : null; return ctx.rand ? [ctx.rand] : []; }
      return p.members.slice();
    };
    switch (f.op) {
      case "gold": run.gold = Math.max(0, run.gold + f.n); L.push(T.gold(f.n)); break;
      case "food": { const b = run.food; run.food = Math.max(0, Math.min(ECONOMY.maxFood, run.food + f.n)); L.push(T.food(run.food - b)); break; }
      case "soul": p.soul = (p.soul || 0) + f.n; L.push(TEXT.level.got(f.n)); break; // 혼불 (level.js)
      case "burn": ctx.picks.forEach(function (x) { const i = p.inv.indexOf(x.e); if (i >= 0) L.push(TEXT.level.got(Level.burn(p, i, f.k))); }); break; // 고른 보유 정수를 태운다
      case "level": who().forEach(function (m) { // 혼불 없이 레벨 +1 (최대 레벨이면 혼불)
        const s = Level.free(p, m);
        if (s) L.push(TEXT.level.up(Party.fullName(m), Level.of(m), s)); else RunEvent.apply({ op: "soul", n: LEVEL_CONFIG.eventMax }, ctx);
      }); break;
      case "foodPct": { const k = Math.min(run.food, Math.max(f.min || 0, Math.floor(run.food * f.k))); run.food -= k; L.push(T.food(-k)); break; }
      case "hurt": who().forEach(function (m) { const d = Math.min(m.hp - 1, Math.floor(m.maxHp * f.k)); m.hp -= Math.max(0, d); L.push(T.hurt(Party.fullName(m), Math.max(0, d))); }); break; // 이벤트로는 죽지 않는다
      case "heal": who().forEach(function (m) { const h = Math.min(m.maxHp - m.hp, Math.floor(m.maxHp * f.k)); m.hp += h; L.push(T.heal(Party.fullName(m), h)); }); break;
      case "maxHp": who().forEach(function (m) { const d = Math.trunc(m.maxHp * f.k); m.maxHp = Math.max(1, m.maxHp + d); m.hp = Math.max(1, Math.min(m.maxHp, m.hp + Math.max(0, d))); L.push(T.maxHp(Party.fullName(m), d)); }); break;
      case "mark": who().forEach(function (m) { const ok = Mark.add(m, f.key, f.dur); L.push(T.mark(Party.fullName(m), MARK_DATA[f.key], f.dur, ok)); }); break;
      case "essPick": { const ch = RunEvent.essChoices(f, act); if (ch.length) { ctx.out.reward = ch; L.push(T.essPick(ch.length)); } break; }
      case "essGain": { // 정수 1개 보유 칸으로. 이벤트 전용 정수는 한 판에 1번만 (run.ev.got)
        const k = f.key || RunEvent.essChoices(Object.assign({ n: 1 }, f), act)[0], E = RunEvent.ev();
        if (k && GAME_ESSENCES[k].event && (E.got || {})[k]) { L.push(T.essHad(GAME_ESSENCES[k])); break; }
        if (k) { const ok = Party.gain(p, k); L.push(T.essGain(GAME_ESSENCES[k], ok)); if (ok && GAME_ESSENCES[k].event) (E.got = E.got || {})[k] = true; }
        break;
      }
      case "loseEss": { const lost = RunEvent.loseRandom(f.from || "any"); if (lost) { ctx.lost.push(lost); L.push(T.loseEss(GAME_ESSENCES[lost.key], lost.who)); } break; }
      case "remove": { // 고른 정수(또는 all: 고른 대원의 장착 정수 전부)를 잃는다. 장착 정수면 신전 제거와 같다
        const list = f.all ? (ctx.pick ? ctx.pick.essences.map(function (e) { return { e: e, m: ctx.pick }; }) : []) : ctx.picks;
        list.forEach(function (x) {
          if (x.m) Party.removeEssence(p, x.m.key, x.m.essences.indexOf(x.e)); else p.inv.splice(p.inv.indexOf(x.e), 1);
          ctx.lost.push({ key: x.e.key, grade: GAME_ESSENCES[x.e.key].grade, lv: EssUp.lv(x.e) });
          L.push(T.loseEss(GAME_ESSENCES[x.e.key], x.m ? Party.fullName(x.m) : null));
        });
        break;
      }
      case "better": { // 잃은 정수 중 높은 등급보다 한 등급 높은 공용 정수 + 골드 (레전더리를 잃었으면 레전더리 + legendGold)
        if (!ctx.lost.length) break;
        const G = REWARD_CONFIG.gradeOrder, top = Math.max.apply(null, ctx.lost.map(function (x) { return G.indexOf(x.grade); })), gi = Math.min(G.length - 1, top + 1);
        const k = Run.commonPick(G.map(function (g, j) { return j === gi ? 1 : 0; }), []);
        if (k) L.push(T.essGain(GAME_ESSENCES[k], Party.gain(p, k)));
        const g = top === G.length - 1 ? f.legendGold || 0 : f.gold || 0;
        if (g) { run.gold += g; L.push(T.gold(g)); }
        break;
      }
      case "up": { // 정수 강화: target pick = 고른 정수, random = 고른 대원(없으면 파티)의 강화할 수 있는 장착 정수 n개. sure = 확정, 아니면 60% (실패의 30%는 그 대원 저주)
        let list = ctx.picks;
        if (f.target === "random") {
          const pool = (ctx.pick ? [ctx.pick] : p.members).reduce(function (a, m) { return a.concat(m.essences.filter(function (e) { return EssUp.room(e); }).map(function (e) { return { e: e, m: m }; })); }, []);
          list = [];
          while (list.length < (f.n || 1) && pool.length) list.push(pool.splice(Math.floor(Rng.next(run.rng) * pool.length), 1)[0]);
        }
        list.forEach(function (x) { RunEvent.tryUp(x, !!f.sure, L, function (y) { return EssUp.upgrade(y.e, y.m); }, GAME_ESSENCES[x.e.key].name, f.noCurse); });
        if (!list.length) L.push(T.upNone);
        break;
      }
      case "sell": ctx.picks.forEach(function (x) { // 이종족 정수 사냥꾼: 고른 정수를 없애고 상점 가격의 40%
        const g = Math.floor(SHOP_CONFIG.essPrice[GAME_ESSENCES[x.e.key].grade] * EVENT_CONFIG.sellPct / 100);
        if (x.m) Party.removeEssence(p, x.m.key, x.m.essences.indexOf(x.e)); else p.inv.splice(p.inv.indexOf(x.e), 1);
        L.push(T.loseEss(GAME_ESSENCES[x.e.key], x.m ? Party.fullName(x.m) : null)); run.gold += g; L.push(T.gold(g));
      }); break;
      case "sameGrade": { // 해골 도박사: 건 정수와 같은 등급 공용 정수 n개
        if (!ctx.bet) break;
        const G = REWARD_CONFIG.gradeOrder, gi = G.indexOf(GAME_ESSENCES[ctx.bet.e.key].grade), got = [];
        for (let j = 0; j < f.n; j++) { const k = Run.commonPick(G.map(function (g, x) { return x === gi ? 1 : 0; }), got); if (k) { got.push(k); L.push(T.essGain(GAME_ESSENCES[k], Party.gain(p, k))); } }
        break;
      }
      case "loseBet": if (ctx.bet) { const x = ctx.bet; ctx.picks = [x]; RunEvent.apply({ op: "remove" }, ctx); } break;
      case "gearUp": ctx.picks.forEach(function (x) { RunEvent.tryUp(x, !!f.sure, L, function (y) { return Gear.upgrade(y.it, y.m); }, GAME_EQUIPMENT[x.it.key].name); }); break;
      case "offer": { const keys = []; for (let g = 0; g < 20 && keys.length < f.n; g++) { const k = Gear.rollCommon(run.rng, Run.chestGrades("equip", act)); if (k && keys.indexOf(k) < 0) keys.push(k); } if (keys.length) ctx.out.offer = { kind: "gear", keys: keys }; break; }
      case "gearKey": L.push(RunEvent.gearLine('<span class="g-' + GAME_EQUIPMENT[f.key].grade + '">' + GAME_EQUIPMENT[f.key].name + "</span>", Run.offerGear(f.key, act).got)); break;
      case "gear": for (let g = 0; g < (f.n || 1); g++) { const k = Gear.rollCommon(run.rng, Run.chestGrades("equip", act)); if (k) L.push(RunEvent.gearLine('<span class="g-' + GAME_EQUIPMENT[k].grade + '">' + GAME_EQUIPMENT[k].name + "</span>", Run.offerGear(k, act).got)); } break;
      case "relic": { const r = Run.relicDrop(Run.chestGrades("relic", act)); L.push(r.key ? T.relic(GAME_RELICS[r.key]) : TEXT.relic.allGold(r.gold)); break; }
      case "battle": ctx.out.battle = { pool: f.pool || "two", enemies: f.extra ? f.enemies.concat(RunEvent.actMonsters(f.extra)) : f.enemies, win: f.win, fx: f.fx }; break;
      case "series": { // 시리즈를 시작·이어 간다 (다음 탐색에 다음 편 방이 보장된다), end = 끝
        const S = RunEvent.series(), d = RunEvent.data(RunEvent.node().event.key);
        S[f.key] = f.end ? { done: true, route: f.route || (S[f.key] || {}).route } : { route: f.route, next: d.series.part + 1, at: run.act };
        if (!f.end) L.push(T.seriesGo(EVENT_SERIES[f.key].name, !!EVENT_SERIES[f.key].cross));
        break;
      }
      case "payBack": if (run.gold >= f.gold) { run.gold -= f.gold; L.push(T.gold(-f.gold)); } else { const k = Math.min(run.food, f.food); run.food -= k; L.push(T.food(-k)); } break; // 등불을 돌려준다
      case "bossIf": (Run.bossKey(act) === f.boss ? f.fx : f.else || []).forEach(function (g) { RunEvent.apply(g, ctx); }); break; // 이번 막 보스에 따라
      case "flag": RunEvent.setFlag(f.key, f.n, f.add); L.push(typeof T.flag[f.key] === "function" ? T.flag[f.key](f.n) : T.flag[f.key]); break;
      case "key": run.keys = (run.keys || 0) + 1; L.push(TEXT.piece.key(run.keys)); break;
      case "piece": L.push(Run.gainPiece(RunEvent.node())); break; // 지도 조각 1개
      case "mem": RunEvent.remember(f.key, f.v); break;
      case "epi": who().forEach(function (m) { // 수식어 바꾸기: key 그것으로 / turn 오명을 뒤집는다 / type 그 종류에서 무작위 (없으면 아무거나)
        const old = m.title, d = Epithet.of(m), k = f.key || (f.turn && d && d.turn) || Epithet.roll(run.rng, p, f.type, 1)[0];
        if (k) { Epithet.set(m, k); L.push(TEXT.epi.changed(old, m.name, EPITHETS[k])); }
      }); break;
      case "epiOffer": { const keys = Epithet.roll(run.rng, p, f.type, EPITHET_CONFIG.offer); if (keys.length) ctx.out.offer = { kind: "epi", keys: keys }; break; }
      case "epiSwap": { const a = RunEvent.front(), b = ctx.pick; if (a && b && a !== b) { const x = a.title; a.title = b.title; b.title = x; L.push(TEXT.epi.swapped(Party.fullName(a), Party.fullName(b))); } break; } // 고른 대원과 맨 앞 대원이 맞바꾼다
      case "karma": RunEvent.deed(f.n, f.t); break;
      case "later": RunEvent.later(f.key, f.in); L.push(T.later); break;
      case "warp": if (Run.inMap(RunEvent.node()) && Run.warpTo(f.to)) { run.map.warp = f.to; L.push(T.warp[f.to]); } break; // 방이 끝나면 그 방으로 옮겨진다
      case "path": L.push(Run.inMap(RunEvent.node()) && Run.openPath(RunEvent.node()) ? T.path : T.noPath); break; // 가장 가까운 조각 쪽으로 샛길
      case "foeGone": Run.chaseGone(f.n + 1); /* 지금 방을 끝낼 때 하나 줄어든다 */ L.push(T.foeGone(f.n)); break;
      case "chase": { const k = Run.chaseBy(f.n); if (k) L.push(T.chase(k)); break; } // 뒤쫓는 것이 다가오거나 멀어진다
      case "pieceSoon": Run.showPath(); L.push(TEXT.piece.soon); break; // 가장 가까운 조각까지 길이 드러난다
      case "reveal": RunEvent.ev().reveal = true; L.push(T.reveal); break;
      case "cure": who().forEach(function (m) { // 저주 지우기: all = 모두, 아니면 가장 오래 남는 것 1개
        const list = RunEvent.curses(m).sort(function (a, b) { return Mark.rank(b.left) - Mark.rank(a.left); }), gone = f.all ? list : list.slice(0, 1);
        gone.forEach(function (it) { Mark.remove(m, m.marks.indexOf(it)); L.push(T.cured(Party.fullName(m), Mark.data(it.key))); });
      }); break;
      case "town": { const E = RunEvent.ev(); E.town = E.town || {}; E.town[f.key] = f.n === undefined ? true : f.n; L.push(T.town(f.key, f.n)); break; }
    }
  },
  // 강화 시도 하나: sure면 확정, 아니면 성공 60%. 실패하면 30%로 그 대원에게 저주 "마른 상처" 2전투 (EVENT_CONFIG)
  tryUp: function (x, sure, L, doUp, name, noCurse) {
    const T = TEXT.event, C = EVENT_CONFIG;
    if (sure || Rng.next(run.rng) < C.upChance) { doUp(x); L.push(T.upOk(name, x.e ? x.e.lv : x.it.lv)); return true; }
    L.push(T.upFail(name));
    if (x.m && !noCurse && Rng.next(run.rng) < C.upCurse) { const ok = Mark.add(x.m, C.upCurseKey, C.upCurseDur); L.push(T.mark(Party.fullName(x.m), MARK_DATA[C.upCurseKey], C.upCurseDur, ok)); }
    return false;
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
    if (!b.enemies && !b.combo) b.combo = Rng.weighted(run.rng, (tab[b.pool || "two"] || tab.two).map(function (c) { return [c, c.w]; })).id; // 이어하기에도 같은 조합
    const all = tab.first.concat(tab.two, tab.three), c = b.enemies ? { enemies: b.enemies } : all.find(function (x) { return x.id === b.combo; }); // enemies = 이벤트가 정한 적
    return {
      title: TEXT.event.battleTitle(RunEvent.data(n.event.key).name), scale: Run.scale(n.act, "battle"),
      allies: Party.battleAllies(run.party), grow: Level.party(run.party), relics: (run.relics || []).slice(), food: run.food || 0, gold: run.gold || 0,
      enemies: c.enemies.map(function (k) { return Run.scaled(k, n.act, "battle"); }),
    };
  },
  // 이벤트 전투에서 이겼다 (Run.afterBattle이 부른다): 더하는 결과를 적용하고, 다음 장면이 있으면 그 장면(방은 끝나지 않는다). 결과 글
  battleWon: function (n, st) {
    const b = n.event.battle, out = { lines: [] };
    if (st && st.halfDown) n.event.dirty = true; // 이 이벤트의 전투에서 누가 체력 50% 아래로 내려갔다 (투기장의 정수 조건)
    (b.fx || []).forEach(function (f) { if (!f.clean || !n.event.dirty) RunEvent.apply(f, { pick: Party.member(run.party, n.event.who), rand: null, out: out, lost: [], picks: [] }); });
    n.event.battle = null;
    n.event.combo = b.combo;
    if (b.win) n.event.page = b.win;
    return { lines: out.lines, keep: !!b.win, reward: out.reward };
  },
};
