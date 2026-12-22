// 유물 규칙 (구현 39번~, content/relics.md). 화면을 모른다. 데이터는 data/relics.js.
// 런: run.relics = [유물 키] (파티의 것, 대원이 죽어도 남는다). 전투: st.relics = 같은 목록, st.rfx = 합친 효과, st.rc = 이번 아군 턴 횟수 세기
// 전투 규칙(combat.js·effects.js·status.js·piles.js)과 런 진행(run.js)이 정해진 때에 여기 함수를 부른다.
const Relic = {
  data: function (key) { return GAME_RELICS[key] || null; },
  fxOf: function (keys) {
    const t = {};
    (keys || []).forEach(function (k) { const d = GAME_RELICS[k]; if (d) Object.assign(t, d.fx); });
    return t;
  },
  fx: function (st) { return (st && st.rfx) || {}; },
  has: function (list, fxKey) { return Relic.fxOf(list)[fxKey] !== undefined; },

  // ---- 얻기 ----
  // 등급 확률표 w로 등급을 정하고, 가지지 않은 유물 중 무작위. 그 등급이 다 떨어지면 아래 등급부터, 그래도 없으면 위 등급. 모두 가졌으면 null
  roll: function (rng, w, owned) {
    const order = ["common", "rare", "epic", "legend"];
    let r = Rng.next(rng) * w.reduce(function (a, b) { return a + b; }, 0), gi = 0;
    while (gi < w.length - 1 && r >= w[gi]) { r -= w[gi]; gi++; }
    const left = function (g) { return RELIC_GROUPS.all.filter(function (k) { return GAME_RELICS[k].grade === order[g] && owned.indexOf(k) < 0; }); };
    const tries = [];
    for (let g = gi; g >= 0; g--) tries.push(g);
    for (let g = gi + 1; g < order.length; g++) tries.push(g);
    for (let i = 0; i < tries.length; i++) { const l = left(tries[i]); if (l.length) return Rng.pick(rng, l); }
    return null;
  },

  // ---- 전투 ----
  emit: function (st, key) { Events.emit(st, "relic", { key: key }); },
  count: function (st, name, max) { // 이번 아군 턴 횟수 세기: 남았으면 하나 쓰고 true
    st.rc = st.rc || {};
    if ((st.rc[name] || 0) >= max) return false;
    st.rc[name] = (st.rc[name] || 0) + 1;
    return true;
  },
  // 전투 시작 (Combat.begin): 낡은 성의 (아군 전원 수호, 첫 적 턴까지 간다)
  begin: function (st, keys) {
    st.relics = (keys || []).slice();
    st.rfx = Relic.fxOf(st.relics);
    st.rc = {};
    const R = st.rfx;
    if (R.startWard) { Relic.emit(st, "oldVestment"); BattleState.living(st, "ally").forEach(function (u) { Status.apply(st, u, "ward", R.startWard); }); }
  },
  // 아군 턴 시작 (행동력 받기 전): 횟수 세기를 지우고, 약초 주머니 (아군 전용 디버프 1종)
  turnStart: function (st) {
    st.rc = {};
    const hp = Relic.fx(st).herbPouch;
    if (!hp) return;
    const A = BattleState.living(st, "ally"), k = hp.find(function (key) { return A.some(function (u) { return Status.has(u, key); }); });
    if (!k) return;
    Relic.emit(st, "herbPouch");
    A.forEach(function (u) { Status.remove(st, u, k); });
  },
  keepShield: function (st) { return Relic.fx(st).keepShield || 0; }, // 빗장 걸린 문짝
  // 카드가 효과·특성으로 버려질 때 (Piles.discardCard): 장례 종의 추
  onDiscard: function (st) {
    const d = Relic.fx(st).discardAp;
    if (d && Relic.count(st, "discardAp", d.max / d.n)) { Relic.emit(st, "funeralWeight"); Fx.addAp(st, d.n); }
  },
  // 아군이 적을 밀거나 당겼을 때: 녹슨 족쇄
  onMove: function (st, owner, t) {
    const s = Relic.fx(st).shackle;
    if (s && owner.side === "ally" && t.side === "enemy" && t.hp > 0 && Relic.count(st, "shackle", s.perTurn)) { Relic.emit(st, "rustyShackle"); Status.apply(st, t, "weak", s.n, owner); }
  },
  // 아군 회복이 넘쳤을 때 (Fx.heal): 묘지기의 등잔
  onOverheal: function (st, u, over) {
    const k = Relic.fx(st).lamp, n = k ? Math.min(over, Math.floor(u.maxHp * k)) : 0;
    if (n > 0 && u.side === "ally") { Relic.emit(st, "keeperLamp"); Combat.gainShield(st, u, n); }
  },
  // 상태를 걸 때 (Status.apply): 받는 양 더하기 (약사의 붕대: 아군 재생 +1턴)
  statusPlus: function (st, u, key) { return key === "regen" && u.side === "ally" ? Relic.fx(st).bandage || 0 : 0; },
  // 상태가 걸린 뒤: 녹슨 북 (다른 아군에게 버프), 서리 낀 방울 (적 빙결·감전이 4스택 이상이 됨)
  onApply: function (st, src, u, key, cur, next) {
    const R = Relic.fx(st), d = GAME_STATUS[key];
    if (R.drum && src && src.side === "ally" && u.side === "ally" && u !== src && d.type === "buff" && Relic.count(st, "drum", R.drum.perTurn)) {
      Relic.emit(st, "rustyDrum");
      Combat.gainShield(st, u, R.drum.n);
    }
    if (R.frostBell && u.side === "enemy" && (key === "freeze" || key === "shock") && cur < d.at.stacks && next >= d.at.stacks && Relic.count(st, "frostBell", R.frostBell.perTurn)) {
      Relic.emit(st, "frostBell");
      Piles.draw(st, R.frostBell.n);
    }
  },
  // 아군이 희생했을 때: 피 묻은 그릇 (희생한 양의 50% 방어막)
  onSacrifice: function (st, owner, n) {
    const k = Relic.fx(st).bloodBowl, s = k ? Math.floor(n * k) : 0;
    if (s > 0 && owner.side === "ally" && owner.hp > 0) { Relic.emit(st, "bloodBowl"); Combat.gainShield(st, owner, s); }
  },
  // 카드를 쓸 때 (비용을 낸 뒤): 비뚤어진 저울 (이번 턴 처음 쓰는 비용 0 카드)
  onPlay: function (st, cost) {
    const z = Relic.fx(st).zeroDraw;
    if (z && cost === 0 && Relic.count(st, "zeroDraw", 1)) { Relic.emit(st, "crookedScale"); Piles.draw(st, z); }
  },
};
