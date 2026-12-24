// 레벨 (content/growth.md, 수치는 data/level.js). 화면을 모른다
// 대원 m.lv (없으면 1), 파티 p.soul = 가진 혼불, p.ups = 이번 원정에서 레벨을 올린 횟수
const Level = {
  STATS: ["atk", "mag", "def"],
  of: function (m) { return (m && m.lv) || 1; },
  max: function () { return LEVEL_CONFIG.slots.length; },
  slotsAt: function (lv) { return LEVEL_CONFIG.slots[Math.min(lv, LEVEL_CONFIG.slots.length) - 1]; },
  // 이 대원의 정수 칸
  slots: function (m) { return Level.slotsAt(Level.of(m)) + (m.seat || 0); },
  // 다음 레벨에 드는 혼불 (최대 레벨이면 null)
  cost: function (m) { return Level.of(m) >= Level.max() ? null : LEVEL_CONFIG.cost[Level.of(m) - 1]; },
  can: function (p, m) { const c = Level.cost(m); return c !== null && (p.soul || 0) >= c; },
  // 레벨 lv가 될 때 오르는 양 { hp, stat } (7부터 더 크다)
  gives: function (lv) { const C = LEVEL_CONFIG; return lv >= C.high.from ? C.high : C; },
  // 레벨 1을 올릴 때 붙는 능력치
  grow: function (m, stat) { m.lv = Level.of(m) + 1; const g = Level.gives(m.lv); m.maxHp += g.hp; m.hp += g.hp; m[stat] += g.stat; },
  // 혼불을 써서 레벨을 올린다. stat = atk | mag | def. 성공하면 true
  up: function (p, key, stat) {
    const m = Party.member(p, key);
    if (!m || Level.STATS.indexOf(stat) < 0 || !Level.can(p, m)) return false;
    p.soul -= Level.cost(m);
    p.ups = (p.ups || 0) + 1;
    Level.grow(m, stat);
    return true;
  },
  // 혼불 없이 한 레벨 (이벤트). 가장 높은 능력치가 오른다. 오른 능력치 또는 null (최대 레벨)
  free: function (p, m) {
    if (Level.of(m) >= Level.max()) return null;
    const s = Level.STATS.slice().sort(function (a, b) { return m[b] - m[a]; })[0];
    p.ups = (p.ups || 0) + 1;
    Level.grow(m, s);
    return s;
  },
  // 원정대 전체의 성장: 전투에 넘긴다 { hand: 손패 +n, ap: 매 턴 행동력 +n }
  party: function (p) {
    const n = p.ups || 0, C = LEVEL_CONFIG, cnt = function (L) { return L.filter(function (x) { return n >= x; }).length; };
    return { hand: cnt(C.hand), ap: cnt(C.ap) * C.apStep };
  },
  // 다음 성장까지: { what: "hand" | "ap", left: 남은 횟수 } 또는 null
  next: function (p) {
    const n = p.ups || 0, C = LEVEL_CONFIG;
    const L = C.hand.map(function (x) { return ["hand", x]; }).concat(C.ap.map(function (x) { return ["ap", x]; })).filter(function (x) { return x[1] > n; }).sort(function (a, b) { return a[1] - b[1]; })[0];
    return L ? { what: L[0], left: L[1] - n } : null;
  },
  // 이긴 전투의 혼불. type = battle | chase | elite | boss
  gain: function (type, act) { const C = LEVEL_CONFIG; return (C.gain[type] || C.gain.battle) + (type === "boss" ? 0 : C.perAct * (act - 1)); },
  // 보유 정수를 태우면 나오는 혼불
  burnValue: function (e) { return LEVEL_CONFIG.burn[GAME_ESSENCES[e.key].grade] + EssUp.lv(e); },
  // 보유 정수를 태운다 (되돌릴 수 없다). 얻은 혼불 또는 0
  burn: function (p, invIdx, k) { // k = 배수 (등지기)
    const e = p.inv[invIdx];
    if (!e) return 0;
    const n = Level.burnValue(e) * (k || 1);
    Party.discard(p, invIdx);
    p.soul = (p.soul || 0) + n;
    return n;
  },
  // 레벨이 없던 저장: 막에 맞는 레벨과 혼불을 준다
  fix: function (p, act) {
    if (p.soul !== undefined) return;
    const o = LEVEL_CONFIG.old[Math.min(2, act || 1)];
    p.soul = o.soul; p.ups = 0;
    p.members.forEach(function (m) { if (!m.lv) m.lv = o.lv; });
  },
};
