// 3막 보스 규칙 (3막 구현 3번~, content/bosses-act3.md). 화면을 모른다. 데이터는 data/game_bosses3.js, 보스 공통 규칙은 js/engine/boss.js

// ---- 얼어붙은 거신: 세 부위의 얼음 껍질 ----
// 유닛: u.parts { left, right, heart } = 남은 겹 (0 = 깨짐), u.aim = 플레이어가 고른 부위, u.lastPart = 방금 맞은 부위
const Colossus = {
  KEYS: ["left", "right", "heart"],
  of: function (st) { return BattleState.living(st, "enemy").find(function (u) { return u.parts; }) || null; },
  prepare: function (u) {
    const p = Mon.data(u).parts;
    if (p) { u.parts = { left: Boss.get(u, "arm") || p.max, right: p.max, heart: p.max }; /* arm = 거인의 손가락 (3막 이벤트) */ u.aim = "left"; }
  },
  // 때릴 부위 고르기 (화면·자동 플레이). 다시 고를 때까지 그대로다
  aim: function (u, part) { if (!u || !u.parts || Colossus.KEYS.indexOf(part) < 0) return false; u.aim = part; return true; },
  whole: function (u, part) { return u.parts[part] > 0; },
  broken: function (u) { return u.parts ? Colossus.KEYS.filter(function (k) { return !Colossus.whole(u, k); }).length : 0; },
  // 두 팔이 모두 성하면 한 턴에 두 번 움직인다 (심장은 상관없다). 천장 무너뜨리기를 하는 턴에는 그것 하나만
  actions: function (u) { return !(u.intent && u.intent.chain) && Colossus.whole(u, "left") && Colossus.whole(u, "right") ? 2 : 1; },
  // 공격 한 번이 맞는 부위: 대상을 고른 카드면 고른 부위, 아니면 성한 부위 가운데 가장 얇은 곳 (모두 깨졌으면 고른 부위)
  partFor: function (st, u) {
    if (st.byAim) return u.aim;
    const l = Colossus.KEYS.filter(function (k) { return Colossus.whole(u, k); });
    return l.length ? l.reduce(function (m, k) { return u.parts[k] < u.parts[m] ? k : m; }) : u.aim;
  },
  // 공격 한 번 (Frost.hit이 부른다): 줄거나 늘어난 피해
  hit: function (st, u, n) {
    const k = u.lastPart = Colossus.partFor(st, u), open = !Colossus.whole(u, "heart");
    if (Colossus.whole(u, k)) { n = Math.floor(n / 2); Colossus.peel(st, u, k, 1); }
    return open ? Math.floor(n * (1 + Mon.data(u).parts.open / 100)) : n;
  },
  // 화상을 걸면 방금 때린 부위(때리지 않는 카드면 고른 부위)가 1겹 더 깨진다
  burn: function (st, u) { Colossus.peel(st, u, u.lastPart || u.aim, 1); },
  peel: function (st, u, k, n) {
    if (!Colossus.whole(u, k)) return;
    u.parts[k] = Math.max(0, u.parts[k] - n);
    Events.emit(st, "part", { unit: u.uid, part: k, value: u.parts[k] });
    if (!u.parts[k]) Colossus.onBreak(st, u, k);
  },
  // 깨진 부위의 예고한 행동은 사라진다 (하나뿐이면 몸부림). 팔이 깨졌는데 행동이 둘 남았으면 뒤의 것이 사라진다
  onBreak: function (st, u, k) {
    const partOf = function (it) { const a = it && Combat.act(u, it.act); return a ? a.part : null; };
    if (!u.intent) return;
    if (u.intent2) {
      if (partOf(u.intent) === k) { u.intent = u.intent2; u.intent2 = null; }
      else if (partOf(u.intent2) === k || k !== "heart") u.intent2 = null;
    } else if (partOf(u.intent) === k) u.intent = { act: "flail", target: null };
  },
  // 언 맥박: 성한 부위 +n
  heal: function (st, u, n) { const m = Mon.data(u).parts.max; Colossus.KEYS.forEach(function (k) { if (Colossus.whole(u, k)) Colossus.set(st, u, k, Math.min(m, u.parts[k] + n)); }); },
  // 2페이즈: 모든 부위가 n겹까지 다시 언다. 하려던 행동 대신 천장을 짚고, 그다음 턴에 무너뜨린다
  refreeze: function (st, u, n) {
    Colossus.KEYS.forEach(function (k) { Colossus.set(st, u, k, Math.max(n, u.parts[k])); });
    if (u.intent) { u.intent = { act: "brace", target: null, chain: true }; u.intent2 = null; } else u.nextAct = "ceiling";
  },
  set: function (st, u, k, v) { if (u.parts[k] === v) return; u.parts[k] = v; Events.emit(st, "part", { unit: u.uid, part: k, value: v }); },
  // 천장 무너뜨리기: 깨진 부위 하나마다 피해가 줄어든다
  dmgPct: function (src, f) { return f && f.brokenCut ? -f.brokenCut * Colossus.broken(src) : 0; },
};

// ---- 거울 호수의 여인: 비치는 카드 ----
// 유닛: u.lake { nums: [이번 턴에 비칠 순서], played: 이번 턴에 쓴 장수, got: [비친 카드 { n, id, by, kind, value }], hist: [지난 턴 숫자들], twice: 다음 턴에 두 개 }
// 비치는 카드를 쓰는 동안 st.lakeCard에 그 카드가 준 피해·방어막·회복을 모은다
const Lake = {
  of: function (st) { return BattleState.living(st, "enemy").find(function (u) { return Mon.data(u).lake; }) || null; },
  // 아군 턴 시작: 숫자를 띄운다. 같은 숫자는 세 번 이어지지 않는다. 2페이즈와 깊은 비침 다음 턴에는 두 개 (서로 다르다)
  reveal: function (st, u) {
    const d = Mon.data(u).lake, old = u.lake || { hist: [] }, nums = [], still = st.turn <= Boss.get(u, "still"); // still = 소리 없는 호수 (3막 이벤트): 처음 몇 턴은 숫자가 없다
    for (let i = 0; !still && i < (old.twice || Boss.phaseData(u).twoNums ? 2 : 1); i++) {
      const pool = d.nums.filter(function (x) { return nums.indexOf(x[0]) < 0 && !(old.hist.length >= 2 && old.hist.slice(-2).every(function (l) { return l.indexOf(x[0]) >= 0; })); });
      nums.push(Rng.weighted(st.rng, pool));
    }
    nums.sort();
    u.lake = { nums: nums, played: 0, got: [], hist: old.hist.concat([nums]).slice(-2), twice: false };
    if (nums.length) Events.emit(st, "lake", { unit: u.uid, nums: nums });
  },
  // 다음에 쓸 카드가 비치는가 (화면)
  next: function (u) { return u.lake.nums.indexOf(u.lake.played + 1) >= 0; },
  // 카드를 쓰기 시작할 때 (Combat.play) / 카드가 준 것 모으기 (피해·방어막·회복) / 카드가 끝났을 때 (Piles.finishPlay)
  begin: function (st, c) {
    const u = Lake.of(st);
    if (!u || !u.lake) return;
    u.lake.played++;
    st.lakeCard = u.lake.nums.indexOf(u.lake.played) >= 0 ? { n: u.lake.played, id: c.id, by: c.owner, dmg: {}, guard: 0 } : null;
  },
  note: function (st, t, kind, n) {
    const k = st.lakeCard;
    if (!k || n <= 0) return;
    if (kind === "dmg" && t.side === "enemy") k.dmg[t.uid] = (k.dmg[t.uid] || 0) + n;
    if (kind === "guard" && t.side === "ally") k.guard += n;
  },
  end: function (st) {
    const k = st.lakeCard, u = Lake.of(st);
    st.lakeCard = null;
    if (!k || !u) return;
    const d = Mon.data(u).lake, hits = Object.keys(k.dmg).map(function (id) { return k.dmg[id]; }), type = GAME_CARDS[k.id].type;
    const o = { n: k.n, id: k.id, by: k.by, kind: hits.length || type === "attack" ? "attack" : type === "defense" ? "defense" : "skill" }, by = BattleState.unitById(st, k.by);
    o.value = o.kind === "attack" ? Math.min(Math.max.apply(null, hits.concat(0)), Lake.cap(u, by)) : o.kind === "defense" ? Math.min(k.guard, d.shieldMax) : d.frost;
    u.lake.got.push(o);
    Events.emit(st, "reflect", { unit: u.uid, id: o.id, kind: o.kind, value: o.value });
  },
  // 한 대원이 한 턴에 되돌려 받는 피해의 한도
  cap: function (u, by) { return Math.floor(by.maxHp * Mon.data(u).lake.cap); },
  // 적 턴 시작: 비친 카드를 되돌려 준다
  strike: function (st) {
    const u = Lake.of(st), took = {};
    if (!u || !u.lake) return;
    u.lake.got.forEach(function (o) {
      const by = BattleState.unitById(st, o.by);
      if (o.value <= 0 || (o.kind === "attack" && (!by || by.hp <= 0))) return;
      Events.emit(st, "reflect_back", { unit: u.uid, target: o.kind === "attack" ? by.uid : null, kind: o.kind, value: o.value });
      if (o.kind === "attack") {
        const n = Math.min(o.value, Lake.cap(u, by) - (took[by.uid] || 0));
        took[by.uid] = (took[by.uid] || 0) + n;
        if (n > 0) Combat.damage(st, null, by, n, "mag");
      } else if (o.kind === "defense") Combat.gainShield(st, u, o.value);
      else BattleState.living(st, "ally").forEach(function (a) { Status.apply(st, a, "frost", o.value, u); });
    });
    u.lake = Object.assign({}, u.lake, { nums: [], got: [] });
  },
};

// ---- 서리 계약자: 거래와 갚을 날 ----
// 유닛: u.pact { offer: { key, mul } | null, taken: 이번 턴에 받았나, debts: [{ key, mul, left }] }. left = 남은 아군 턴 시작 수
// 대원: a.pactDmg 이번 턴 주는 피해 +%, 계약자: u.pactOpen 이번 턴 받는 피해 +%, st.pactAp 이번 턴에 얻는 행동력에서 뺄 값
const Pact = {
  FIXED: { draw: 1, frost: 1, shell: 1, cleanse: 1 }, // 2페이즈에도 커지지 않는 것
  of: function (st) { return BattleState.living(st, "enemy").find(function (u) { return Mon.data(u).pact; }) || null; },
  deal: function (u, key) { return Mon.data(u).pact.deals.find(function (d) { return d.key === key; }); },
  count: function (u) { return u.pact ? u.pact.debts.length : 0; },
  // 얻는 것·대가의 실제 값 (비율이 아닌 값은 소수점을 버린다)
  amount: function (o, mul) {
    const r = {};
    Object.keys(o).forEach(function (k) { const v = o[k] * (Pact.FIXED[k] ? 1 : mul); r[k] = v < 1 && v > 0 ? Math.round(v * 1000) / 1000 : Math.trunc(v); });
    return r;
  },
  // 아군 턴 시작 (행동 공개 뒤): 새 거래. 갚지 않은 거래와 같은 것은 나오지 않는다
  offer: function (st, u) {
    const p = u.pact = u.pact || { debts: [] }, d = Mon.data(u).pact;
    const pool = d.deals.filter(function (x) { return !p.debts.some(function (y) { return y.key === x.key; }); });
    p.taken = false;
    p.offer = p.debts.length < d.max && pool.length ? { key: Rng.pick(st.rng, pool).key, mul: Boss.phaseData(u).dealMul || 1 } : null;
    if (p.offer) Events.emit(st, "pact_offer", { unit: u.uid, key: p.offer.key });
  },
  canTake: function (st) { const u = Pact.of(st); return !!(u && u.pact && u.pact.offer && !u.pact.taken && st.phase === "player" && !st.pending && !st.over); },
  // 거래를 받는다: 바로 얻고, 갚을 날을 적는다
  take: function (st) {
    if (!Pact.canTake(st)) return false;
    const u = Pact.of(st), o = u.pact.offer, d = Pact.deal(u, o.key), g = Pact.amount(d.gain, o.mul), A = BattleState.living(st, "ally");
    u.pact.taken = true;
    u.pact.debts.push({ key: o.key, mul: o.mul, left: d.days });
    Events.emit(st, "pact_take", { unit: u.uid, key: o.key });
    if (g.ap) { const from = st.ap; st.ap = Math.min(st.apMax, st.ap + g.ap); Events.emit(st, "ap", { from: from, to: st.ap, gain: g.ap, reserve: 0 }); }
    if (g.draw) BattleState.draw(st, g.draw);
    if (g.dmg) A.forEach(function (a) { a.pactDmg = g.dmg; });
    if (g.heal) A.forEach(function (a) { Fx.heal(st, a, Math.floor(a.maxHp * g.heal)); });
    if (g.cleanse) A.forEach(function (a) { Status.debuffs(a).forEach(function (k) { Status.remove(st, a, k); }); });
    if (g.open) u.pactOpen = g.open;
    return true;
  },
  // 아군 턴 시작 (방어막이 사라지기 전): 갚을 날이 하루 다가오고, 된 것은 대가를 치른다
  due: function (st) {
    const u = Pact.of(st);
    st.pactAp = 0;
    if (!u || !u.pact) return;
    u.pact.debts.forEach(function (x) { x.left--; });
    const now = u.pact.debts.filter(function (x) { return x.left <= 0; });
    u.pact.debts = u.pact.debts.filter(function (x) { return x.left > 0; });
    now.forEach(function (x) {
      const c = Pact.amount(Pact.deal(u, x.key).pay, x.mul);
      Events.emit(st, "pact_pay", { unit: u.uid, key: x.key });
      if (c.ap) st.pactAp += c.ap;
      BattleState.living(st, "ally").forEach(function (a) {
        if (c.hurt) Combat.damage(st, null, a, Math.min(Math.floor(a.maxHp * c.hurt), a.shield + a.hp - 1), "mag"); // 1은 남는다
        ["frost", "weak", "freeze"].forEach(function (k) { if (c[k] && a.hp > 0) Status.apply(st, a, k, c[k], u); });
      });
      if (c.shell > (u.status.iceShell || 0)) Status.apply(st, u, "iceShell", c.shell - (u.status.iceShell || 0), u); // 모두 합쳐 3겹까지
      if (c.rage) Status.apply(st, u, "rage", c.rage, u);
    });
  },
  // 작은 글씨: 갚을 날이 모두 1턴 당겨진다 (다음 아군 턴보다 빨라지지는 않는다)
  hurry: function (st, u) { if (u.pact) u.pact.debts.forEach(function (x) { x.left = Math.max(1, x.left - 1); }); },
  // 아군 턴 끝: 받지 않은 거래와 이번 턴 효과가 사라진다
  close: function (st, u) {
    if (u.pact) u.pact.offer = null;
    delete u.pactOpen;
    st.allies.forEach(function (a) { delete a.pactDmg; });
  },
  dmgPct: function (src, t) { return ((src && src.pactDmg) || 0) + ((t && t.pactOpen) || 0); },
};
