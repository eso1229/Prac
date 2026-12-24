// 3막 정수의 특성과 카드 효과 (3막 구현 4번, content/essences-list-9.md). 화면을 모른다. 데이터는 data/game_essences3.js
const Trait3 = {
  living: function (st, key) { return BattleState.living(st, "ally").filter(function (u) { return Trait.get(u)[key]; }); },
  frozen: function (st) { return BattleState.living(st, "enemy").reduce(function (n, u) { return n + (u.status.freeze || 0); }, 0); },
  // 전투 시작: 서리 껍질
  battleStart: function (st) {
    Trait3.living(st, "shellStart").forEach(function (u) { Status.apply(st, u, "iceShell", Trait.get(u).shellStart, u); });
  },
  // 공격으로 받는 피해 % (Frost.hit): 한기 가죽
  hideCut: function (st, t) { const h = Trait.get(t).chillHide; return h ? Math.min(h.max, h.per * Trait3.frozen(st)) : 0; },
  // 껍질이 공격에 깨졌을 때 (Frost.hit): 때린 적에게 빙결
  onPeel: function (st, src, t) { const n = Trait.get(t).shellChill; if (n && src.hp > 0) { Trait.fire(st, t, "shellChill"); Status.apply(st, src, "freeze", n, t); } },
  // 언 냄새: 빙결에 걸린 적이 있으면 공격 카드 비용이 준다
  cost: function (st, o, d, n) {
    const c = o && Trait.get(o).frozenCut;
    return c && d.type === "attack" && n > c.min && Trait3.frozen(st) > 0 ? Math.max(c.min, n - c.n) : n;
  },
  // 적의 빙결이 가득 찼을 때 (Status.afterStack): 결대로 쪼개기
  onFull: function (st, u, key) {
    if (key !== "freeze" || u.side !== "enemy") return;
    Trait3.living(st, "freezeBurst").forEach(function (a) {
      const b = Trait.get(a).freezeBurst;
      if (u.hp <= 0 || (a.burstN || 0) >= b.max) return;
      a.burstN = (a.burstN || 0) + 1;
      Trait.fire(st, a, "freezeBurst");
      Combat.damage(st, a, u, Fx.calc(a, u, { op: "dmg", kind: "phys", stat: "atk", k: b.k }), "phys");
      if (u.hp <= 0) Trait.onKill(st, a);
    });
  },
  // 피해 %: 높은 곳
  dmgPct: function (src, t) { const h = Trait.get(src).farHit; return h && t && t.side !== src.side && t.pos + (t.size || 1) - 1 >= h.from ? h.dmgOut : 0; },
  // 얇은 숨: 빙결에 걸린 적이 주는 피해 % (Trait.aura, 가장 센 것 하나)
  breath: function (st, u) { return u.status.freeze ? BattleState.living(st, "ally").reduce(function (m, a) { return Math.min(m, Trait.get(a).thinBreath || 0); }, 0) : 0; },
  // 아군 턴 시작: 덧입히기
  allyTurnStart: function (st) {
    Trait3.living(st, "shellGift").forEach(function (u) {
      const t = Mon.lowest(BattleState.living(st, "ally").filter(function (x) { return !Status.has(x, "iceShell"); }));
      if (t) { Trait.fire(st, u, "shellGift"); Status.apply(st, t, "iceShell", Trait.get(u).shellGift, u); }
    });
  },
  // 언 카드를 썼다 (Frost.onPlay): 온기 도둑, 숨 막기
  onIced: function (st) {
    st.icedTurn = st.turn;
    const u = Trait3.living(st, "warmDraw").find(function (a) { return (st.warmN || 0) < Trait.get(a).warmDraw.max; });
    if (u) { st.warmN = (st.warmN || 0) + 1; Trait.fire(st, u, "warmDraw"); Piles.draw(st, 1); }
  },
  // 아군 턴 끝: 이번 턴에만 쓰는 것
  turnEnd: function (st) {
    st.warmN = 0;
    st.allies.forEach(function (u) { u.burstN = 0; if (u.hp > 0 && Status.has(u, "honed")) Status.remove(st, u, "honed"); });
  },
  // 얼음 삼키기: 적 전원의 빙결을 없애고 회복
  drainFreeze: function (st, owner, tl, f) {
    const n = tl.reduce(function (s, t) { const v = t.status.freeze || 0; if (v) Status.remove(st, t, "freeze"); return s + v; }, 0);
    Fx.heal(st, owner, Math.floor(owner.maxHp * (f.k + f.per * Math.min(f.max, n)) * (1 + Trait.healPct(owner) / 100)));
  },
};
