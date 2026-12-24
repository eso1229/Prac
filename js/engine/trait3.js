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
  // 흐트러짐 없이 (이번 턴 첫 공격 카드), 눈발, 이자
  dmgPct: function (src, t, card) {
    const s = Trait.get(src), h = s.farHit, d = card && GAME_CARDS[card.id];
    if (t && t.side === src.side) return 0;
    return (h && t && t.pos + (t.size || 1) - 1 >= h.from ? h.dmgOut : 0) + (s.intact && src.intact && d && d.type === "attack" && !src.atkUsed ? s.intact : 0) +
      (s.flurry ? Math.min(s.flurry.max, s.flurry.per * (src.flurryN || 0)) : 0) + (s.interest ? Math.min(s.interest.max, s.interest.per * (src.paidN || 0)) : 0);
  },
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
    st.nextAtkCut = 0;
    st.allies.forEach(function (u) { u.burstN = 0; u.flurryN = 0; u.intact = false; u.echoNext = false; if (u.hp > 0 && Status.has(u, "honed")) Status.remove(st, u, "honed"); });
  },
  // ---- 엘리트 정수 ----
  // 피해를 받은 뒤 (Combat.damage): 적 턴에 공격을 받았나·체력을 잃었나 (흐트러짐 없이), 받아 내는 손
  onDamage: function (st, src, t, lost) {
    if (t.side !== "ally") return;
    if (src && src.side === "enemy" && st.phase === "enemy") { t.wasHit = true; if (lost > 0) t.wasHurt = true; }
    if (t.hp <= 0 || t.caught) return;
    const m = Trait3.living(st, "catcher").find(function (x) { return x !== t && t.hp < t.maxHp * Trait.get(x).catcher.below; }), c = m && Trait.get(m).catcher;
    if (!c) return;
    t.caught = true;
    Trait.fire(st, m, "catcher");
    Status.apply(st, t, "iceShell", c.shell, m);
    Status.apply(st, t, "regen", c.regen, m);
  },
  // 아군 턴이 시작될 때 (행동력을 받기 전): 갚을 날, 흐트러짐 없이
  turnStart: function (st) {
    st.allies.forEach(function (u) {
      u.intact = !!(u.hp > 0 && Trait.get(u).intact && u.wasHit && !u.wasHurt);
      u.wasHit = u.wasHurt = false;
      if (u.intact) Trait.fire(st, u, "intact");
    });
    const l = st.debts || [];
    l.forEach(function (x) { x.left--; });
    st.debts = l.filter(function (x) { return x.left > 0; });
    l.filter(function (x) { return x.left <= 0; }).forEach(function (x) { Trait3.pay(st, x); });
    Trait3.owing(st);
  },
  // 공격 카드를 다 쓴 뒤 (Trait.afterCard): 눈발
  afterAttack: function (st) { Trait3.living(st, "flurry").forEach(function (u) { u.flurryN = (u.flurryN || 0) + 1; }); },
  // 거신의 몸: 카드 한 장에 대상마다 한 번 더하는 피해
  body: function (ctx, u, t, f) {
    const k = Trait.get(u).bodyHit;
    if (!k || f.echo || !ctx.card || GAME_CARDS[ctx.card.id].type !== "attack" || t.side === u.side) return 0;
    ctx.bodied = ctx.bodied || [];
    if (ctx.bodied.indexOf(t.uid) >= 0) return 0;
    ctx.bodied.push(t.uid);
    return Math.floor(u.maxHp * k);
  },

  // ---- 비침 (거울의 정수): 이번 카드가 비치나 (이 턴의 세 번째 카드 또는 깊은 비침 뒤) ----
  echoes: function (st, c, u, n) { // n = 이 카드가 이 턴의 몇 번째 카드인가
    return GAME_CARDS[c.id].fx.some(Trait3.canEcho) && (!!u.echoNext || (!!Trait.get(u).thirdEcho && n === 3));
  },
  canEcho: function (f) { return f.op === "dmg" || f.op === "shield" || f.op === "heal"; },
  // 카드 효과 목록 뒤에 절반짜리 피해·방어막·회복을 붙인다 (Combat.play, 미리보기)
  echo: function (st, c, u) {
    const list = GAME_CARDS[c.id].fx, on = Trait3.echoes(st, c, u, st.turnPlays);
    const lake = Relic.firstEcho(st, GAME_CARDS[c.id]); // 깨진 호수 (유물): 이 턴의 첫 공격 카드, 피해만. 비침과는 따로 한 번씩
    const again = function (mark, ok, k) { return [mark].concat(list.filter(ok).map(function (f) { return Object.assign({}, f, { echo: k }); })); };
    u.echoNext = false;
    return list.concat(on ? again({ op: "echoMark" }, Trait3.canEcho, 0.5) : [], lake ? again({ op: "echoMark", relic: "brokenLake" }, function (f) { return f.op === "dmg"; }, lake) : []);
  },

  // ---- 대가 (계약의 정수): st.debts = [{ id, kind, n, left: 남은 턴, owner }] ----
  addDebt: function (st, u, f) {
    st.debtSeq = (st.debtSeq || 0) + 1;
    st.debts = (st.debts || []).concat({ id: "debt" + st.debtSeq, kind: f.kind, n: f.kind === "hp" ? Math.floor(u.maxHp * f.n) : f.n, left: f.days, owner: u.uid, credit: !!f.credit });
    Trait3.owing(st);
  },
  owing: function (st) { const o = !!(st.debts || []).length; st.allies.forEach(function (u) { u.owing = o; }); }, // 갚을 것이 남았나 (외상 장화)
  // 치른다. 외상(credit)은 이자가 붙지 않는다. 체력은 희생으로 치르고 1은 남는다. 쓰러진 대원의 체력 대가는 사라진다
  pay: function (st, x) {
    const u = BattleState.unitById(st, x.owner), up = u && u.hp > 0;
    if (x.kind === "hp" && !up) return;
    Events.emit(st, "debt_pay", { unit: x.owner, kind: x.kind, n: x.n });
    if (x.kind === "ap") st.pactAp = (st.pactAp || 0) - x.n;
    if (x.kind === "hp") {
      const n = Math.min(x.n, u.hp - 1);
      if (n > 0) { u.hp -= n; Events.emit(st, "sacrifice", { unit: u.uid, amount: n, left: u.hp }); Trait.afterSacrifice(st, u, n); GearFx.onSacrifice(st, u); Relic.onSacrifice(st, u, n); }
    }
    if (x.kind === "frost") { const t = up ? u : BattleState.living(st, "ally")[0]; if (t) Status.apply(st, t, "frost", x.n, u); }
    if (up && x.kind !== "hp") GearFx3.paid(st, u); // 적힌 이름 (이름 장부). 체력은 희생으로 센다
    if (up && !x.credit) u.paidN = (u.paidN || 0) + 1;
  },
  // 이름 지우기: 고른 대가를 치른 것으로 센다
  settle: function (st, id) {
    const x = (st.debts || []).find(function (d) { return d.id === id; });
    if (!x) return;
    st.debts = st.debts.filter(function (d) { return d !== x; });
    const u = BattleState.unitById(st, x.owner);
    if (u && u.hp > 0 && !x.credit) u.paidN = (u.paidN || 0) + 1;
    if (u) GearFx3.paid(st, u);
    Trait3.owing(st);
    Events.emit(st, "debt_clear", { unit: x.owner, kind: x.kind, n: x.n });
  },
  // 칸 위에 보일 수치
  gauges: function (u) {
    const s = Trait.get(u), out = [];
    if (u.intact && !u.atkUsed) out.push({ key: "intact", value: "+" + s.intact + "%" });
    if (s.flurry && u.flurryN) out.push({ key: "flurry", value: "+" + Math.min(s.flurry.max, s.flurry.per * u.flurryN) + "%" });
    if (s.interest) out.push({ key: "interest", value: "+" + Math.min(s.interest.max, s.interest.per * (u.paidN || 0)) + "%" });
    return out;
  },
  // 얼음 삼키기: 적 전원의 빙결을 없애고 회복
  drainFreeze: function (st, owner, tl, f) {
    const n = tl.reduce(function (s, t) { const v = t.status.freeze || 0; if (v) Status.remove(st, t, "freeze"); return s + v; }, 0);
    Fx.heal(st, owner, Math.floor(owner.maxHp * (f.k + f.per * Math.min(f.max, n)) * (1 + Trait.healPct(owner) / 100)));
  },
};
