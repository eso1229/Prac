// 4막 정수의 특성과 카드 효과 (4막 구현 4번, content/essences-list-11.md). 화면을 모른다. 데이터와 수치는 data/game_essences4.js
// 대원의 깃듦 = u.poss 남은 아군 턴 (0이 되면 변한다), 악마의 모습 = u.fiend. 적의 깃듦(host.js의 u.host·u.demon)과는 다른 규칙이다
const Trait4 = {
  living: function (st, key) { return BattleState.living(st, "ally").filter(function (u) { return Trait.get(u)[key]; }); },
  essN: function (u) { return (u.ess || []).length; },

  // ---- 대원의 깃듦 ----
  battleStart: function (st) {
    const r = Trait4.living(st, "ritual").reduce(function (m, u) { return Math.min(m, Trait.get(u).ritual); }, 99);
    BattleState.living(st, "ally").forEach(function (u) {
      const s = Trait.get(u), n = Math.min(r, s.possess || 99); // 여러 정수가 주면 가장 작은 수 하나만
      if (s.hollow) Trait4.become(st, u, true);
      else if (n < 99) u.poss = n;
    });
  },
  become: function (st, u, noHeal) {
    u.poss = 0;
    u.fiend = true;
    Events.emit(st, "possess", { unit: u.uid });
    if (!noHeal) Fx.heal(st, u, Math.floor(u.maxHp * HOST_ALLY.heal));
    Trait4.recount(st);
  },
  // 깃듦을 앞당긴다. rage = 이미 변한 대원이면 대신 격앙
  hurry: function (st, u, n, rage) {
    if (u.hp <= 0) return;
    if (u.fiend) { if (rage) Status.apply(st, u, "rage", HOST_ALLY.rage); return; }
    if (!(u.poss > 0)) return;
    u.poss = Math.max(0, u.poss - n);
    if (u.poss) Events.emit(st, "host", { unit: u.uid, value: u.poss, why: "offer" });
    else Trait4.become(st, u);
  },

  // ---- 적에게 거는 속삭임 (Status.afterStack): 가득 차면 홀린다 ----
  onWhisper: function (st, u) {
    const C = HOST_ALLY;
    if ((u.status.whisper || 0) < C.spellAt) return;
    const o = BattleState.living(st, "enemy").filter(function (x) { return x !== u; }), t = o.length ? Rng.pick(st.rng, o) : u;
    Status.remove(st, u, "whisper");
    Events.emit(st, "whisper_hit", { unit: u.uid, target: t.uid });
    if (Boss.is(u)) Status.apply(st, u, "weak", C.weak); else Status.apply(st, u, "stun", C.stun);
    Combat.damage(st, null, t, Math.floor(t.maxHp * (Boss.is(t) ? C.spellBoss : C.spellHit)), "whisper", true);
  },

  // ---- 피해·방어막 % ----
  dmgPct: function (src, t) {
    let p = 0;
    if (src && src.side === "ally" && (!t || t.side === "enemy")) {
      const s = Trait.get(src), h = s.hearsay;
      p += (src.fiend ? HOST_ALLY.out : 0) + (s.manyHands || 0) * Trait4.essN(src) + (s.mask && src.wild ? s.mask.out : 0) + (src.regal ? src.regal.out : 0) + (h ? Math.min(h.max, h.per * (src.secretN || 0)) : 0);
    }
    if (t && t.side === "ally" && src && src.side === "enemy") {
      const m = Trait.get(t).mask;
      p += (t.fiend ? t.fiendIn || 0 : 0) + (m && !t.wild ? m.in : 0) + (t.regal ? t.regal.in : 0);
    }
    return p;
  },
  // 많은 손: 얻는 방어막 (t가 없으면 자신에게 쓰는 카드일 때만 미리 보여 준다)
  shieldPct: function (src, t, card) {
    const u = t || (card && GAME_CARDS[card.id].target === "self" ? src : null);
    return u && u.side === "ally" ? (Trait.get(u).manyHands || 0) * Trait4.essN(u) : 0;
  },
  // 피해 계산은 유닛만 본다: 모인 비밀의 수, 악마의 모습이 더 받는 피해를 적어 둔다
  recount: function (st) {
    const A = BattleState.living(st, "ally"), calm = A.some(function (u) { return Trait.get(u).ritual; });
    A.forEach(function (u) {
      u.fiendIn = calm ? 0 : HOST_ALLY.in;
      if (Trait.get(u).hearsay) u.secretN = BattleState.living(st, "enemy").reduce(function (n, e) { return n + Status.debuffs(e).length + Math.max(0, (e.status.whisper || 0) - 1); }, 0);
    });
  },
  // 쏟아지는 손: 장착한 정수의 수만큼 때린다
  fx: function (u, f) { return f.essHits && Trait4.essN(u) ? Object.assign({}, f, { essHits: false, randomHits: Trait4.essN(u) }) : f; },
  // 벗어 던진 방패: 이번 턴 첫 공격 카드에 대상마다 한 번 더하는 피해
  shedHit: function (ctx, u, t, f) {
    if (!u.shed || u.atkUsed || f.echo || !ctx.card || GAME_CARDS[ctx.card.id].type !== "attack" || t.side === u.side) return 0;
    ctx.shedOn = ctx.shedOn || [];
    if (ctx.shedOn.indexOf(t.uid) >= 0) return 0;
    ctx.shedOn.push(t.uid);
    return u.shed;
  },

  // ---- 턴 ----
  // 아군 방어막이 사라지기 전 (Combat.startTurn)
  noteShield: function (st) { Trait4.living(st, "shed").forEach(function (u) { u.shed = Math.min(Math.floor(u.atk * Trait.get(u).shed), u.shield); }); },
  allyTurnStart: function (st) {
    Trait4.living(st, "mask").forEach(function (u) { u.wild = u.wild === undefined ? false : !u.wild; });
    const o = Trait4.living(st, "regal")[0], A = BattleState.living(st, "ally").sort(function (a, b) { return a.pos - b.pos; });
    if (o) Trait4.crown(st, A.find(function (u) { return u.pos > (st.crownPos || 0); }) || A[0], o);
    else st.allies.forEach(function (u) { u.regal = null; u.regalNext = false; });
    Trait4.recount(st);
  },
  // 왕관을 u에게 (o = 정수를 낀 대원). 다음 차례도 적어 둔다
  crown: function (st, u, o) {
    if (!u || u.hp <= 0) return;
    const A = BattleState.living(st, "ally").sort(function (a, b) { return a.pos - b.pos; });
    st.allies.forEach(function (x) { x.regal = null; x.regalNext = false; });
    u.regal = Trait.get(o).regal || Trait.get(Trait4.living(st, "regal")[0]).regal || null;
    if (!u.regal) return;
    st.crownPos = u.pos;
    const nx = A.find(function (x) { return x.pos > u.pos; }) || A[0];
    if (nx !== u) nx.regalNext = true;
    Events.emit(st, "ally_crown", { unit: u.uid });
  },
  // 아군 턴 끝: 향 연기, 깃듦 -1, 이번 턴에만 쓰는 것
  turnEnd: function (st) {
    Trait4.living(st, "smoke").forEach(function (u) {
      const L = BattleState.living(st, "enemy").filter(function (e) { return e.struck !== st.turn; });
      if (L.length) Trait.fire(st, u, "smoke");
      L.forEach(function (e) { if (e.hp > 0) Status.apply(st, e, "whisper", Trait.get(u).smoke, u); });
    });
    BattleState.living(st, "ally").forEach(function (u) { if (u.poss > 0 && --u.poss === 0) Trait4.become(st, u); });
    st.offer = null;
    st.allies.forEach(function (u) { u.shed = 0; u.throneN = 0; u.offered = false; u.sacTurn = false; u.muted = false; u.threaded = false; });
  },

  // ---- 카드 ----
  // 비용이 줄어드는 양 (Combat.cost): 왕관을 쓴 대원의 첫 카드, 바친 살
  cut: function (st, o, base) {
    if (!o || !(base > 0)) return 0;
    return (o.regal && o.playedOn !== st.turn ? o.regal.cut : 0) + (st.offer && st.offer.by !== o.uid ? st.offer.n : 0);
  },
  // 카드를 내는 순간 (Combat.lay). cost = 실제로 낸 비용
  lay: function (st, owner, d, cost) {
    if (st.offer && st.offer.by !== owner.uid && d.cost > 0) st.offer = null;
    st.scent = 0; st.firstHit = null;
    Trait4.living(st, "throne").forEach(function (u) {
      const t = Trait.get(u).throne;
      if (cost < t.cost || (u.throneN || 0) >= t.max) return;
      u.throneN = (u.throneN || 0) + 1;
      Trait.fire(st, u, "throne");
      Combat.gainShield(st, u, Math.floor(u.def * t.k));
    });
  },
  // 희생한 뒤 (Trait.afterSacrifice): 바친 살
  onSacrifice: function (st, u) {
    const n = Trait.get(u).offerCut;
    u.sacTurn = true;
    if (!n || u.offered || st.phase === "enemy") return;
    u.offered = true;
    st.offer = { by: u.uid, n: n };
    Trait.fire(st, u, "offerCut");
  },
  // 피해를 준 뒤 (Combat.damage): 이번 턴에 맞은 적, 이 카드에 처음 맞은 적
  onDamage: function (st, src, t) {
    if (!src || src.side !== "ally" || t.side !== "enemy") return;
    t.struck = st.turn;
    if (st.playing && st.playing.owner === src.uid && !st.firstHit) st.firstHit = t.uid;
  },
  // 카드로 때린 뒤 (Fx dmg): 피 냄새. low = 맞기 전에 체력이 절반 이하였다
  scent: function (st, ctx, lost, low) { if (low && lost > 0 && ctx.card && GAME_CARDS[ctx.card.id].type === "attack") st.scent = (st.scent || 0) + lost; },
  settle: function (st, owner) {
    const u = st.scent > 0 && owner && owner.hp > 0 && Trait4.living(st, "scent")[0], n = u ? Math.floor(st.scent * Trait.get(u).scent / 100) : 0;
    st.scent = 0;
    if (n > 0) { Trait.fire(st, u, "scent"); Fx.heal(st, owner, n); }
  },
  // 카드를 다 쓴 뒤 (Piles.finishPlay): 피 냄새, 소리 없는 말, 이어 꿰매기
  afterPlay: function (st, c, owner) {
    if (!owner || st.over) return;
    Trait4.settle(st, owner);
    if (owner.hp <= 0) return;
    const s = Trait.get(owner), t = st.firstHit && BattleState.unitById(st, st.firstHit);
    if (s.mute && !owner.muted && GAME_CARDS[c.id].type === "attack") {
      owner.muted = true;
      if (t && t.hp > 0) { Trait.fire(st, owner, "mute"); Status.apply(st, t, "whisper", s.mute, owner); }
    }
    if (s.thread && !owner.threaded) Trait4.thread(st, c, owner, s.thread);
  },
  thread: function (st, c, owner, n) {
    const id = EssUp.baseId(c.id), e = (owner.ess || []).find(function (k) { return GAME_ESSENCES[k].cards.some(function (x) { return x.id === id; }); });
    if (!e) return; // 정수 카드가 아니다 (기본 카드, 임시 카드)
    owner.threaded = true;
    const ids = GAME_ESSENCES[e].cards.map(function (x) { return x.id; });
    const L = st.deck.filter(function (x) { return x.owner === owner.uid && ids.indexOf(EssUp.baseId(x.id)) >= 0; }), got = L[L.length - 1];
    if (!got || st.hand.length >= GAME_RULES.handMax) return;
    got.cut = { turn: st.turn, n: n };
    Trait.fire(st, owner, "thread");
    Piles.toHand(st, st.deck, got.uid);
  },
  // 비밀 낭독: 적의 속삭임을 모두 지우고 지운 1마다 행동력
  hushAp: function (st, f) {
    const n = BattleState.living(st, "enemy").reduce(function (s, e) { const v = e.status.whisper || 0; if (v) Status.remove(st, e, "whisper"); return s + v; }, 0);
    if (n) Fx.addAp(st, Math.min(f.max, n * f.per));
  },

  // 칸 위에 보일 수치
  gauges: function (u) {
    const s = Trait.get(u), out = [];
    if (u.poss > 0) out.push({ key: "poss", value: u.poss });
    if (u.fiend) out.push({ key: "fiend", value: "" });
    if (s.mask && u.wild !== undefined) out.push({ key: u.wild ? "maskDemon" : "maskPerson", value: "" });
    if (u.regal) out.push({ key: "regal", value: "" });
    if (u.regalNext) out.push({ key: "regalNext", value: "" });
    if (u.shed && !u.atkUsed) out.push({ key: "shed", value: "+" + u.shed });
    if (s.hearsay && u.secretN) out.push({ key: "hearsay", value: "+" + Math.min(s.hearsay.max, s.hearsay.per * u.secretN) + "%" });
    return out;
  },
};
