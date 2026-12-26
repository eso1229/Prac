// 도감 자료 (구현 60번, content/exploration.md): data/의 내용을 탭 5개로 묶는다. 화면을 모른다 (화면은 js/codexview.js)
// 묶음 하나 = { title, keys: [키] }. 개발용·임시 자료(data/game_dev.js, game_temp.js, dev 이벤트)는 조합표·정수 묶음에 없어서 빠진다
const Codex = {
  TABS: ["enemy", "ess", "epi", "event", "relic", "gear"],
  groups: function (tab) { return Codex[tab]().filter(function (g) { return g.keys.length; }); },
  uniq: function (l) { return l.filter(function (k, i) { return k && l.indexOf(k) === i; }); },

  // ---- 적 ----
  enemy: function () {
    const T = TEXT.codex.group, out = [], used = [];
    const add = function (title, keys) { keys = Codex.uniq(keys).filter(function (k) { return used.indexOf(k) < 0; }); keys.forEach(function (k) { used.push(k); }); out.push({ title: title, keys: keys }); };
    Object.keys(GAME_ENCOUNTERS).forEach(function (a) {
      const E = GAME_ENCOUNTERS[a], foes = [].concat.apply([], (E.solo || []).concat(E.first, E.two, E.three).map(function (c) { return c.enemies; }));
      add(T.normal(a), Object.keys(GAME_ENEMIES).filter(function (k) { return foes.indexOf(k) >= 0; })); // 데이터에 적힌 순서로
      add(T.elite(a), E.elite.map(function (e) { return e.id; }));
      add(T.boss(a), [].concat.apply([], (BOSS_POOL[a] || []).map(function (k) { return [k, GAME_ENEMIES[k].twin]; })));
    });
    add(TEXT.wearer.secret, ["kingWearer"]);
    add(T.chase, [CHASE_CONFIG.enemy]);
    add(T.summon, Object.keys(GAME_ENEMIES).filter(function (k) { return GAME_ENEMIES[k].summon; }));
    add(T.eventFoe, Object.keys(Codex.eventFoes()));
    return out;
  },
  // 이벤트가 정한 적 { 적 키: 이벤트 키 }
  eventFoes: function () {
    const out = {};
    Codex.events().forEach(function (k) { Codex.walk(GAME_EVENTS[k], function (f) { if (f.op === "battle") (f.enemies || []).forEach(function (e) { if (!out[e]) out[e] = k; }); }); });
    return out;
  },
  // 그 적이 처음 나오는 곳 { act, type }: 스탯을 게임에서 보이는 값(막·종류 보정)으로 보여 주려고 쓴다
  place: function (key) {
    if (key === "kingWearer") return {act:5,type:"boss"};
    const d = GAME_ENEMIES[key], type = d.boss ? "boss" : d.elite ? "elite" : "battle";
    const act = Object.keys(GAME_ENCOUNTERS).find(function (a) {
      const E = GAME_ENCOUNTERS[a];
      return (BOSS_POOL[a] || []).some(function (b) { return b === key || GAME_ENEMIES[b].twin === key; }) || E.elite.some(function (e) { return e.id === key; }) ||
        (E.solo || []).concat(E.first, E.two, E.three).some(function (c) { return c.enemies.indexOf(key) >= 0; });
    });
    if (act) return { act: Number(act), type: type };
    const ev = GAME_EVENTS[Codex.eventFoes()[key]], s = ev && ev.series;
    return { act: s ? EVENT_SERIES[s.key].act || s.part : 1, type: type }; // 막을 넘는 시리즈는 한 막에 한 편
  },
  // 게임에서 만나는 스탯의 유닛 (행동 글의 숫자 계산용)
  unit: function (key) {
    const d = GAME_ENEMIES[key], p = Codex.place(key), s = Run.scaled(key, p.act, p.type);
    if (key === "kingCrown" || key === "courtServant") {
      const king = Run.scaled("lateKing",5,"boss");
      s.hp = Math.floor(king.hp*(key === "kingCrown" ? KING.crownHp : KING.servantHp));
      s.atk = key === "courtServant" ? Math.round(king.atk*KING.servantAtk) : 0;
    }
    return BattleState.makeUnit({ nextUid: 0 }, "enemy", { key: key, name: d.name, hp: s.hp || d.hp, atk: s.atk === undefined ? d.atk || 0 : s.atk, def: d.def || 0, mag: s.mag === undefined ? d.mag || 0 : s.mag, size: d.size }, 1);
  },
  // 행동표 묶음 [{ kind: 'acts'|'pos'|'phase'|'extra', n?, below?, line?, actions?, enter?, acts }]
  tables: function (key) {
    const d = GAME_ENEMIES[key], out = [];
    if (d.acts && d.acts.length) out.push({ kind: d.demonActs ? "person" : "acts", n: d.host, acts: d.acts });
    if (d.soloActs) out.push({ kind: "solo", acts: d.soloActs });
    if (d.demonActs) out.push({ kind: "demon", face: !!Mon.passive({ side: "enemy", key: key }).face, acts: d.demonActs }); // 4막: 악마로 변한 뒤
    if (d.posActs) Object.keys(d.posActs).reverse().forEach(function (n) { out.push({ kind: "pos", n: Number(n), acts: d.posActs[n] }); });
    (d.phases || []).forEach(function (p, i) { if (i || p.acts) out.push({ kind: "phase", n: i + 1, below: p.below, line: p.line, actions: p.actions, enter: p.enter, acts: p.acts || [] }); });
    if (d.extraActs) out.push({ kind: "extra", acts: d.extraActs });
    return out;
  },
  // 그 적이 주는 정수 (성상은 둘이 하나) 또는 null, 고유 장비 목록
  main: function (key) { return Object.keys(GAME_ENEMIES).find(function (k) { return GAME_ENEMIES[k].twin === key && GAME_ENEMIES[k].lineup; }) || key; },
  dropEss: function (key) { const k = Codex.main(key); return GAME_ESSENCES[k] && Codex.essKeys().indexOf(k) >= 0 ? k : null; },
  dropGear: function (key) { const k = Codex.main(key); return Object.keys(GAME_EQUIPMENT).filter(function (g) { return GAME_EQUIPMENT[g].from === k; }); },

  // 마지막 막은 보상 추첨 전 원정이 끝난다. 다음 막이 열리면 자동으로 해제한다.
  finalDrop: function (key) {
    const p = Codex.place(Codex.main(key));
    return p.type === "boss" && p.act === MAP_CONFIG.acts;
  },
  relicSources: function (key) {
    const T = TEXT.codex, d = GAME_RELICS[key], idx = REWARD_CONFIG.gradeOrder.indexOf(d.grade);
    const list = [T.fromAct(d.from || 1), T.relicSources];
    if (RELIC_CONFIG.grades.elite[idx]) list.push(T.kind.elite);
    if (RELIC_CONFIG.grades.boss[idx] && (d.from || 1) < MAP_CONFIG.acts) list.push(T.kind.boss + " (" + T.beforeFinal + ")");
    return list.join(" · ");
  },

  // ---- 정수 ----
  essKeys: function () { return [].concat.apply([], Codex.ess().map(function (g) { return g.keys; })); },
  ess: function () {
    const T = TEXT.codex.group, G = ESSENCE_GROUPS, out = [];
    REWARD_CONFIG.gradeOrder.forEach(function (g) { out.push({ title: T.common(TEXT.grade[g]), keys: G.common.filter(function (k) { return GAME_ESSENCES[k].grade === g; }) }); });
    Object.keys(GAME_ENCOUNTERS).forEach(function (a) {
      out.push({ title: T.normal(a), keys: G["act" + a] || [] }, { title: T.elite(a), keys: G["act" + a + "Elite"] || [] }, { title: T.boss(a), keys: G["act" + a + "Boss"] || [] });
    });
    out.push({ title: T.eventOnly, keys: G.event }, { title: TEXT.town.guestGroup, keys: G.guests });
    return out;
  },

  // ---- 이벤트 ----
  events: function () { return Object.keys(GAME_EVENTS).filter(function (k) { return !GAME_EVENTS[k].dev; }); },
  event: function () {
    const T = TEXT.codex.group, all = Codex.events(), by = function (f) { return all.filter(function (k) { return f(GAME_EVENTS[k]); }); };
    return [{ title: T.eventCommon, keys: by(function (d) { return d.pool === "common"; }) },
      { title: TEXT.town.storyGroup, keys: by(function (d) { return d.pool === "town"; }) }]
      .concat(Object.keys(GAME_ENCOUNTERS).map(function (a) { return { title: T.eventAct(a), keys: by(function (d) { return d.pool === Number(a); }) }; }))
      .concat(Object.keys(EVENT_SERIES).map(function (s) { return { title: T.series(EVENT_SERIES[s].name), keys: by(function (d) { return d.series && d.series.key === s; }) }; }))
      .concat([{ title: T.later, keys: by(function (d) { return d.pool === "later"; }) }, { title: T.piece, keys: by(function (d) { return d.pool === "piece"; }) }]);
  },
  // 자료 안의 모든 결과(op가 있는 것)를 돈다
  walk: function (o, fn) {
    if (!o || typeof o !== "object") return;
    if (o.op) fn(o);
    Object.keys(o).forEach(function (k) { Codex.walk(o[k], fn); });
  },
  // 그 정수·장비를 주는 이벤트 이름들
  fromEvents: function (op, key) {
    return Codex.uniq(Codex.events().map(function (k) { let hit = false; Codex.walk(GAME_EVENTS[k], function (f) { if (f.op === op && f.key === key) hit = true; }); return hit ? GAME_EVENTS[k].name : null; }));
  },

  // ---- 수식어 ----
  epi: function () { return ["good", "zero", "bad"].map(function (t) { return { title: TEXT.epi.type[t], keys: Object.keys(EPITHETS).filter(function (k) { return EPITHETS[k].type === t; }) }; }); },

  // ---- 유물·장비 ----
  relic: function () { return REWARD_CONFIG.gradeOrder.map(function (g) { return { title: TEXT.grade[g], keys: Object.keys(GAME_RELICS).filter(function (k) { return GAME_RELICS[k].grade === g; }) }; }); },
  gear: function () {
    const T = TEXT.codex.group, G = GEAR_GROUPS;
    return REWARD_CONFIG.gradeOrder.map(function (g) { return { title: T.common(TEXT.grade[g]), keys: G.common.filter(function (k) { return GAME_EQUIPMENT[k].grade === g; }) }; })
      .concat(Object.keys(GAME_ENCOUNTERS).map(function (a) { return { title: T.unique(a), keys: G["act" + a] || [] }; }))
      .concat([{ title: T.eventOnly, keys: Object.keys(GAME_EQUIPMENT).filter(function (k) { return GAME_EQUIPMENT[k].event; }) }]);
  },
};
