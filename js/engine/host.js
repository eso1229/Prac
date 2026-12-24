// 4막의 규칙 (4막 구현 1번~, content/act4.md "새 장치"): 깃듦, 순교, 속삭임, 사혈과 그것을 쓰는 적. 화면을 모른다
// 깃듦이 있는 적(사람) = u.host 남은 수 (1이면 이번 적 턴이 끝날 때 변한다). 변한 적 = u.demon (행동표가 demonActs로 바뀐다)
// 몬스터 데이터 (data/game_enemies4.js): host n, demonActs [행동], passive의 dropGuard · haze · throne · hollow, 엘리트 face · secrets · sew
const Host = {
  CFG: { heal: 0.3, out: 30, in: 20, burstAt: 4, burst: 0.2 }, // 변할 때 회복, 변한 뒤 주는·받는 피해 %, 속삭임이 터지는 스택, 동료가 잃는 최대 체력 비율
  prepare: function (u) { const n = Mon.data(u).host, f = Mon.passive(u).face; if (n) u.host = n; if (f) u.face = f.turns; },
  // 아직 변하지 않은 사람들 (not 빼고)
  people: function (st, not) { return BattleState.living(st, "enemy").filter(function (x) { return x.host > 0 && x !== not; }); },
  // 깃듦이 가장 많이 남은 다른 사람 (같으면 앞 칸), 없으면 null
  farthest: function (st, not) { return Host.people(st, not).sort(function (a, b) { return b.host - a.host || a.pos - b.pos; })[0] || null; },
  hasten: function (st, u, n, why) {
    if (!u || !(u.host > 0)) return;
    u.host = Math.max(1, u.host - n);
    Events.emit(st, "host", { unit: u.uid, value: u.host, why: why });
  },
  // 주는·받는 피해 % (Mon.dmgPct)
  dmgPct: function (src, t) {
    const h = Mon.passive(t).hollow, sf = Mon.passive(src).face, tf = Mon.passive(t).face, sc = Mon.passive(src).secrets;
    return (src && src.demon ? (sf ? sf.out : Host.CFG.out) : 0) + (sc ? Math.min(sc.max, sc.per * (src.secrets || 0)) : 0) +
      (tf ? (t.demon ? tf.demonIn : tf.humanIn) : t && t.demon ? Host.CFG.in : 0) + (h ? h.dmgIn : 0);
  },
  // 악마로 변한다: 걸려 있던 상태는 그대로 남는다
  become: function (st, u) {
    delete u.host;
    u.demon = true;
    u.nextAct = null; u.nextTarget = null; u.hist = [];
    Events.emit(st, "possess", { unit: u.uid });
    if (Mon.passive(u).dropGuard) { // 벗어 던진 방패 (기사)
      if (u.shield > 0) { Events.emit(st, "shield", { unit: u.uid, amount: -u.shield, value: 0 }); u.shield = 0; }
      Status.remove(st, u, "taunt");
    }
    Fx.heal(st, u, Math.floor(u.maxHp * Host.CFG.heal), true);
    BattleState.living(st, "enemy").forEach(function (x) { const k = Mon.passive(x).throne; if (k && x !== u) Combat.gainShield(st, x, Math.floor(x.def * k)); }); // 무거운 왕좌 (가마꾼)
  },
  // ---- 두 얼굴 (엘리트): 적 턴 turns번마다 사람과 악마를 오간다 ----
  flip: function (st, u, demon, back) {
    u.demon = demon;
    u.face = Mon.passive(u).face.turns;
    u.hist = []; u.nextAct = null; u.nextTarget = null;
    Events.emit(st, demon ? "possess" : "unpossess", { unit: u.uid, back: !!back });
  },
  // 되돌리는 데 필요한 피해
  backNeed: function (u) { return Math.ceil(u.maxHp * Mon.passive(u).face.back); },
  // 피해를 받은 뒤 (Combat.damage): 아군 턴 한 번에 최대 체력의 back만큼 잃으면 곧바로 사람으로 돌아오고, 하려던 행동은 사라진다
  afterDamage: function (st, u, lost) {
    if (u.side !== "enemy" || !Mon.passive(u).face || st.phase === "enemy") return;
    u.faceLost = (u.faceLost || 0) + lost;
    if (u.hp > 0 && u.demon && u.faceLost >= Host.backNeed(u)) { Host.flip(st, u, false, true); u.intent = null; }
  },
  // ---- 모인 비밀 (엘리트): 속삭임의 합을 유닛에 적어 둔다 (피해 계산은 유닛만 본다) ----
  sum: function (st) { return BattleState.living(st, "ally").reduce(function (s, a) { return s + (a.status.whisper || 0); }, 0); },
  recount: function (st) { st.enemies.forEach(function (u) { if (Mon.passive(u).secrets) u.secrets = Host.sum(st); }); },
  // ---- 남는 조각 (엘리트 재봉사): 쓰러진 적의 기술(extraActs의 from)을 max개까지 꿰매고, 턴마다 하나를 더 쓴다 ----
  sew: function (st, dead) {
    BattleState.living(st, "enemy").forEach(function (u) {
      const p = Mon.passive(u).sew, a = p && u !== dead && Mon.data(u).extraActs.find(function (x) { return x.from === dead.key; });
      if (!a || (u.sewn || []).length >= p.max) return;
      u.sewn = (u.sewn || []).concat(a.id);
      Events.emit(st, "sewn", { unit: u.uid, name: a.name });
      if (u.intent && !u.intent2 && st.phase !== "enemy") u.intent2 = Host.sewnIntent(st, u);
    });
  },
  // 이번 턴에 쓸 꿰맨 기술 (Combat.chooseIntents). 예고형은 대상을 지금 정한다
  sewnIntent: function (st, u) {
    if (!u.sewn || !u.sewn.length) return null;
    const a = Combat.act(u, Rng.pick(st.rng, u.sewn)), t = a.telegraph ? Combat.aimAlly(st, u) : null;
    return { act: a.id, target: t ? t.uid : null };
  },
  // 적 턴 끝: 깃듦 -1, 0이면 변한다. 기절한 적은 줄지 않는다 (상태의 턴이 줄기 전에 부른다)
  enemyTurnEnd: function (st) {
    BattleState.living(st, "enemy").forEach(function (u) {
      if (!u.face) return;
      u.faceLost = 0;
      if (Status.canAct(u) && --u.face <= 0) Host.flip(st, u, !u.demon);
    });
    Host.people(st).forEach(function (u) {
      if (!Status.canAct(u)) return;
      u.host--;
      if (u.host <= 0) Host.become(st, u);
      else Events.emit(st, "host", { unit: u.uid, value: u.host });
    });
  },
  // 쓰러질 때: 순교(사람이면 남은 사람 모두 -1) → 빈집(가장 많이 남은 사람에게 옮아간다) → 사혈 표시가 사라진다
  onDeath: function (st, u) {
    if (u.side !== "enemy") return;
    const L = Host.people(st, u), h = Mon.passive(u).hollow;
    if (u.host > 0 && L.length) {
      Events.emit(st, "martyr", { unit: u.uid });
      L.forEach(function (x) { Host.hasten(st, x, 1, "martyr"); });
    }
    if (h) Host.hasten(st, Host.farthest(st, u), h.pass, "hollow");
    Host.sew(st, u);
    Crown.onDeath(st, u); // 왕관 (4막 보스)
    Crowd.onDeath(st, u); // 떨어져 나온 사람
    st.allies.forEach(function (a) { if (a.bledBy === u.uid) { delete a.bledBy; Status.remove(st, a, "bled"); } });
  },

  // ---- 속삭임 ----
  // 그 대원의 카드를 쓸 때마다 1 줄어든다 (Combat.lay)
  onPlay: function (st, owner) {
    owner.playedOn = st.turn;
    if (Status.has(owner, "whisper")) Status.reduce(st, owner, "whisper", 1);
  },
  // 아군 턴 끝: 향 연기(쉰 대원에게 1) → 4 이상이면 무작위 동료를 때리고 0이 된다. 혼자면 자신을 때린다
  allyTurnEnd: function (st) {
    const A = BattleState.living(st, "ally");
    if (BattleState.living(st, "enemy").some(function (e) { return Mon.passive(e).haze; })) A.forEach(function (a) { if (a.playedOn !== st.turn) Status.apply(st, a, "whisper", 1); });
    A.forEach(function (a) {
      if (a.hp <= 0 || (a.status.whisper || 0) < Host.CFG.burstAt) return;
      const o = BattleState.living(st, "ally").filter(function (x) { return x !== a; }), t = o.length ? Rng.pick(st.rng, o) : a;
      Status.remove(st, a, "whisper");
      Events.emit(st, "whisper_hit", { unit: a.uid, target: t.uid });
      Combat.damage(st, null, t, Math.floor(t.maxHp * Host.CFG.burst), "phys");
    });
  },
  // 속삭임이 가장 많은 아군 1명 (같으면 무작위)
  mostWhispered: function (st) {
    const A = BattleState.living(st, "ally"), m = Math.max.apply(null, A.map(function (a) { return a.status.whisper || 0; }));
    return Rng.pick(st.rng, A.filter(function (a) { return (a.status.whisper || 0) === m; }));
  },

  // ---- 사혈: 다음에 받는 회복의 절반을 건 적이 가로챈다 ----
  // Fx.heal이 부른다. 가로챈 양을 돌려준다
  siphon: function (st, u, n) {
    if (!Status.has(u, "bled")) return 0;
    const by = BattleState.unitById(st, u.bledBy), cut = by && by.hp > 0 ? Math.floor(n / 2) : 0;
    delete u.bledBy;
    Status.remove(st, u, "bled");
    if (cut > 0) { Events.emit(st, "siphon", { unit: u.uid, by: by.uid, amount: cut }); Fx.heal(st, by, cut, true); }
    return cut;
  },
  // 칸 위에 보여 줄 수치
  gauges: function (u) {
    const p = Mon.passive(u);
    if (p.face) return [{ key: u.demon ? "faceDemon" : "facePerson", value: u.face }].concat(u.demon ? [{ key: "faceBack", value: Math.min(Host.backNeed(u), u.faceLost || 0), max: Host.backNeed(u) }] : []);
    if (p.secrets) return [{ key: "secrets", value: u.secrets || 0 }];
    if (p.sew) return [{ key: "sewn", value: (u.sewn || []).length, max: p.sew.max }];
    return u.host > 0 ? [{ key: "host", value: u.host }] : u.demon ? [{ key: "demon", value: "" }] : [];
  },
};
