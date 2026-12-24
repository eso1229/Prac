// 4막 고유 장비 특수효과 (4막 구현 5번, content/equipment-act4.md). 화면을 모른다. 데이터는 data/game_equipment4.js의 fx.
// 턴당 횟수와 전투당 횟수는 GearFx3.use·once로 센다. 이 카드만의 보너스는 카드에 적었다가(c.edgeB 등) 다 쓴 뒤 지운다
const GearFx4 = {
  get: function (u) { return (u && u.gfx) || {}; },
  allies: function (st) { return BattleState.living(st, "ally"); },
  shield: function (st, u, k) { Combat.gainShield(st, u, Fx.calc(u, u, { op: "shield", stat: "def", k: k })); },
  // 이 카드가 어느 정수의 것인가 (기본 카드·임시 카드는 null)
  essOf: function (u, id) { const b = EssUp.baseId(id); return (u.ess || []).find(function (k) { return GAME_ESSENCES[k].cards.some(function (x) { return x.id === b; }); }) || null; },

  // ---- 계산 ----
  dmgPct: function (src, t, f, card) {
    const s = GearFx4.get(src), g = GearFx4.get(t), d = card && GAME_CARDS[card.id], atk = d && d.type === "attack", mag = f && f.kind === "mag", foe = !t || (src && t.side !== src.side);
    let p = 0;
    if (t && src && foe) {
      if (t.eyeShut && g.closedEye) p += g.closedEye; // 반쪽 투구
      if (g.unheard && mag) p += g.unheard; // 열두 귀의 두건
      if (g.heavyHead && t.lowHead) p -= g.heavyHead; // 도금한 왕관
      if (g.gathered && (t.mates || 0) >= g.gathered.min) p += g.gathered.dmgIn; // 대역의 예복
      if (t.beckon && t.beckon.by !== src.uid) p += t.beckon.n; // 떨리는 왕홀
    }
    if (!src || !foe) return p;
    if (s.foreEdge && atk && src.edgeOn && !src.atkUsed) p += s.foreEdge; // 두 번 벼린 칼
    if (s.heard && atk && mag) p += card.heardB !== undefined ? card.heardB : src.heardP || 0; // 열두 귀의 두건
    if (s.stitch && d) p += card.stitchB || (!card.laid && (src.essPlays || {})[GearFx4.essOf(src, card.id)] ? s.stitch : 0); // 휜 바늘 (손패에서도 보인다)
    if (s.openWound && t && (Status.has(t, "weak") || Status.has(t, "rot"))) p += s.openWound;
    if (s.heavyHead && src.topHead) p += s.heavyHead;
    if (s.vacate) p += s.vacate.out; // 빈 관
    if (s.hotWax && mag && t && Status.has(t, "burn")) p += s.hotWax; // 사제의 촛대
    return p + GearFx4.hands(src, card);
  },
  // 손을 얹는 띠: 이 카드가 받은 보너스 (손패에서는 다음 카드에 붙을 값)
  hands: function (src, card) { return !card ? 0 : card.laid ? card.handsB || 0 : (src && src.handsOn) || 0; },
  // 방어막·회복 %: 손 얹기, 차례대로
  supportPct: function (src, t, card) {
    const n = GearFx4.get(src).inTurn;
    return GearFx4.hands(src, card) + (n && t && t !== src && t.side === src.side && !t.playedTurn ? n : 0);
  },
  // 비용 (GearFx.cost): 빌린 자리, 무거운 명령
  costCut: function (st, owner, d) {
    const b = GearFx4.get(owner).borrowedSeat;
    return d.cost > 0 ? (b && (owner.plays4 || 0) < b.cards ? b.n : 0) + (st.order4 && st.order4.by !== owner.uid ? st.order4.n : 0) : 0;
  },
  // 연타의 두 번째 타격부터 (Fx dmg): 겹친 소매
  layer: function (ctx, owner, t, n) {
    const k = GearFx4.get(t).sleeves;
    if (!k || owner.side === t.side) return n;
    ctx.hitN4 = ctx.hitN4 || {};
    ctx.hitN4[t.uid] = (ctx.hitN4[t.uid] || 0) + 1;
    return ctx.hitN4[t.uid] > 1 ? Math.floor(n * (1 - k)) : n;
  },
  // 피해 계산은 유닛만 본다: 살아 있는 아군 수, 체력 비율이 가장 높은·낮은 대원 (Combat.result, 피해 직전)
  recount: function (st) {
    const A = GearFx4.allies(st), r = function (u) { return u.hp / u.maxHp; }, hi = Math.max.apply(null, A.map(r)), lo = Math.min.apply(null, A.map(r));
    A.forEach(function (u) { u.mates = A.length; u.topHead = r(u) >= hi; u.lowHead = r(u) <= lo && lo < hi; });
  },

  // ---- 전투 흐름 ----
  // 전투 시작 (GearFx.begin): 놓지 않는 손, 자리 비우기
  begin: function (st) {
    GearFx4.allies(st).forEach(function (u) {
      const g = GearFx4.get(u), n = g.clasp ? g.clasp * (u.ess || []).length : 0;
      if (n) { u.atk += n; u.mag += n; }
      if (!g.vacate) return;
      const h = Math.min(u.hp - 1, Math.floor(u.maxHp * g.vacate.hurt));
      if (h <= 0) return;
      GearFx.fire(st, u, "vacate");
      u.hp -= h;
      Events.emit(st, "sacrifice", { unit: u.uid, amount: h, left: u.hp });
      Trait.afterSacrifice(st, u, h); GearFx.onSacrifice(st, u); Relic.onSacrifice(st, u, h);
    });
    GearFx4.recount(st);
  },
  turnStart: function (st) {
    GearFx4.allies(st).forEach(function (u) { u.edgeOn = !!u.edgeNext; u.edgeNext = false; u.eyeShut = false; u.atkPlayed = false; u.plays4 = 0; u.essPlays = {}; });
  },
  // 카드를 내는 순간 (Combat.lay). tl = 고른 대상
  lay: function (st, c, owner, d, tl) {
    const g = GearFx4.get(owner), o = tl.filter(function (t) { return t.side === "ally" && t !== owner; });
    c.laid = true;
    owner.plays4 = (owner.plays4 || 0) + 1;
    if (d.type === "attack") owner.atkPlayed = true;
    if (g.foreEdge && d.type === "defense") owner.edgeNext = true;
    if (g.foreEdge && owner.edgeOn && d.type === "attack" && !owner.atkUsed) GearFx.fire(st, owner, "foreEdge");
    if (g.heard && d.type === "attack" && Trait.isMag(d)) { c.heardB = owner.heardP || 0; owner.heardP = 0; if (c.heardB) GearFx.fire(st, owner, "heard"); }
    if (g.unburden) { const L = Status.debuffs(owner), k = L.find(function (x) { return GAME_STATUS[x].stack !== "amount"; }) || L[0]; if (k && GearFx3.use(st, owner, "unburden", g.unburden)) Status.reduce(st, owner, k, 1); }
    if (g.stitch) { const e = GearFx4.essOf(owner, c.id); if (e) { owner.essPlays = owner.essPlays || {}; if (owner.essPlays[e]) c.stitchB = g.stitch; owner.essPlays[e] = (owner.essPlays[e] || 0) + 1; } }
    if (owner.handsOn) { c.handsB = owner.handsOn; owner.handsOn = 0; }
    if (g.layHands && o.length === 1 && tl.length === 1 && GearFx3.use(st, owner, "layHands", 1)) o[0].handsOn = g.layHands;
    if (st.order4 && st.order4.by !== owner.uid && d.cost > 0) st.order4 = null;
    if (g.heavyOrder && d.cost >= g.heavyOrder.cost && GearFx3.use(st, owner, "heavyOrder", g.heavyOrder.perTurn)) st.order4 = { by: owner.uid, n: g.heavyOrder.n };
  },
  // 카드를 다 쓴 뒤 (Piles.finishPlay): 모두의 손
  afterPlay: function (st) {
    if (st.over) return;
    GearFx4.allies(st).forEach(function (u) {
      const e = GearFx4.get(u).everyHand;
      if (!e || st.turnPlays !== e.at || st.over || !GearFx3.use(st, u, "everyHand", 1)) return;
      for (let i = 0; i < e.hits; i++) {
        const L = BattleState.living(st, "enemy"), t = L.length ? Rng.pick(st.rng, L) : null;
        if (t) GearFx.hit(st, u, t, Fx.calc(u, t, { op: "dmg", kind: "phys", stat: "atk", k: e.k }));
      }
    });
  },
  afterCard: function (c) { if (c) { delete c.laid; delete c.heardB; delete c.stitchB; delete c.handsB; } },
  // 아군 턴 끝 (손패를 버리기 전)
  turnEnd: function (st) {
    GearFx4.allies(st).forEach(function (u) {
      const g = GearFx4.get(u);
      if (g.closedEye && !u.atkPlayed) { u.eyeShut = true; GearFx.fire(st, u, "closedEye"); }
      if (g.lookAway && st.hand.length >= g.lookAway.cards) { GearFx.fire(st, u, "lookAway"); GearFx4.shield(st, u, g.lookAway.k); }
      if (g.kneel && st.ap <= g.kneel.ap) { GearFx.fire(st, u, "kneel"); GearFx4.shield(st, u, g.kneel.k); }
    });
    st.order4 = null;
    st.allies.forEach(function (u) { u.handsOn = 0; });
    st.enemies.forEach(function (e) { delete e.beckon; });
  },

  // ---- 피해·상태 ----
  // 타격 하나 뒤 (GearFx.onHit): 손짓
  onHit: function (st, owner, t) { const n = GearFx4.get(owner).beckon; if (n && owner.side === "ally" && t.side === "enemy" && st.phase !== "enemy") t.beckon = { by: owner.uid, n: n }; },
  // 적을 쓰러뜨렸다 (GearFx.onKill): 뒷날
  onKill: function (st, u) { const b = GearFx4.get(u).backEdge; if (b && u.hp > 0 && GearFx3.use(st, u, "backEdge", b.perTurn)) GearFx4.shield(st, u, b.k); },
  // 적이 쓰러졌다 (GearFx.onDeath): 덧댄 자리
  onDeath: function (st, t) { if (t.side === "enemy") GearFx4.allies(st).forEach(function (u) { const k = GearFx4.get(u).patch; if (k) { GearFx.fire(st, u, "patch"); GearFx4.shield(st, u, k); } }); },
  // 피해를 받은 뒤 (Combat.damage): 채워진 자리, 놀란 어깨
  onDamage: function (st, src, t, lost) {
    const g = GearFx4.get(t);
    if (t.hp <= 0) return;
    if (g.filled && t.hp < t.maxHp * g.filled.below && GearFx3.once(st, t, "filled")) { Fx.heal(st, t, Math.floor(t.maxHp * g.filled.heal)); Status.apply(st, t, "rage", g.filled.rage, t); }
    if (g.startled && src && src.side !== t.side && lost >= t.maxHp * g.startled.share && GearFx3.use(st, t, "startled", 1)) GearFx4.shield(st, t, g.startled.k);
  },
  // 상태를 건 뒤 (Status.apply): 들은 말
  onApply: function (st, src, u, key) {
    if (!src || src.side !== "ally" || u.side !== "enemy" || GAME_STATUS[key].type !== "debuff") return;
    GearFx4.allies(st).forEach(function (a) { const h = GearFx4.get(a).heard; if (h) a.heardP = Math.min(h.max, (a.heardP || 0) + h.per); });
  },
};
