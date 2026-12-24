// 4막 보스 규칙 (4막 구현 3번, content/bosses-act4.md). 화면을 모른다. 데이터는 data/game_bosses4.js, 부르는 곳은 js/engine/boss.js의 gimmicks
// Crown = 왕의 대역의 왕관, Rite = 대관식의 사제의 의식과 그릇, Crowd = 한 몸이 된 군중

// 왕관: 보스 유닛의 u.crown = { on: 쓴 적 uid, left: 옮겨 갈 때까지 적 턴, prev: 마지막으로 쓴 동반 적 uid }
// 적마다 x.crowned = 1(썼다) | -1(안 썼다), x.crownLeft, x.crownNext를 적어 둔다 (피해 계산과 화면은 유닛만 본다)
const Crown = {
  of: function (st) { return BattleState.living(st, "enemy").find(function (u) { return Mon.data(u).gimmick === "crown"; }) || null; },
  turns: function (u) { return Boss.phaseData(u).crownTurns; },
  others: function (st, b) { return BattleState.living(st, "enemy").filter(function (x) { return x !== b; }).sort(function (x, y) { return x.uid - y.uid; }); },
  // 다음에 쓸 적: 대역 → 동반 적 → 대역 → 다른 동반 적 (혼자면 null)
  next: function (st, b) {
    const L = Crown.others(st, b), c = b.crown;
    if (!L.length) return null;
    if (c.on !== b.uid) return b;
    return L.find(function (x) { return x.uid > (c.prev || 0); }) || L[0];
  },
  sync: function (st, b) {
    const n = Crown.next(st, b), alone = !n;
    BattleState.living(st, "enemy").forEach(function (x) {
      x.crowned = x.uid === b.crown.on ? 1 : -1;
      x.crownLeft = x.crowned > 0 && !alone ? b.crown.left : 0;
      x.crownNext = x === n;
    });
    if (alone && !Boss.get(b, "alone")) { Boss.set(st, b, "alone", 1); Events.emit(st, "alone", { unit: b.uid }); }
    else if (!alone && Boss.get(b, "alone")) Boss.set(st, b, "alone", 0);
  },
  start: function (st, b) { // 첫 아군 턴 시작 (stay: 이벤트로 왕관이 늦게 옮겨 간다)
    if (!b.crown) b.crown = { on: b.uid, left: Boss.get(b, "crownStay") || Crown.turns(b), prev: 0 };
    Crown.sync(st, b);
  },
  give: function (st, b, t) {
    b.crown.on = t.uid;
    b.crown.left = Crown.turns(b);
    if (t !== b) b.crown.prev = t.uid;
    Events.emit(st, "crown", { unit: t.uid });
    Crown.sync(st, b);
  },
  enemyTurnEnd: function (st, b) {
    const n = Crown.next(st, b);
    if (n && --b.crown.left <= 0) Crown.give(st, b, n);
    else Crown.sync(st, b);
  },
  // 쓰러질 때 (Host.onDeath): 왕관을 쓴 적이면 바로 대역에게 돌아간다
  onDeath: function (st, u) {
    const b = Crown.of(st);
    if (!b || !b.crown || b === u) return;
    if (b.crown.on === u.uid) Crown.give(st, b, b); else Crown.sync(st, b);
  },
  dmgPct: function (src, t) {
    const C = GAME_BOSSES4.standIn.crown;
    return (src && src.crowned === 1 ? C.out : 0) + (t && t.crowned === -1 ? C.guard : 0) + Rite.dmgPct(src);
  },
  wearer: function (st) { return BattleState.living(st, "enemy").find(function (x) { return x.crowned === 1; }) || null; },
  // 2페이즈: 빈 칸마다 사람을 부른다 (최대 max명, 막 보정이 걸린다)
  callIn: function (st, b, key, max) {
    for (let i = 0; i < max; i++) {
      const x = Mon.summon(st, b, key), sc = st.scale || { hp: 1, atk: 1 };
      if (!x) break;
      x.maxHp = x.hp = Math.floor(x.maxHp * sc.hp);
      x.atk = Math.round(x.atk * sc.atk);
    }
    if (b.crown) { b.crown.left = Math.min(b.crown.left, Crown.turns(b)); Crown.sync(st, b); }
  },
  gauges: function (u) {
    if (Boss.get(u, "alone") && u.crowned) return [{ key: "alone", value: "" }];
    return u.crownLeft ? [{ key: "crown", value: u.crownLeft }] : u.crownNext ? [{ key: "crownNext", value: "" }] : [];
  },
};

// 의식: 사제의 u.rite = { on: 그릇이 될 대원 uid(0이면 쉬는 중), left, lost: 의식 동안 잃은 체력, wait: 다음 의식까지 적 턴, last }
// 의식이 끝나면 대원에게 상태 vessel(그릇) 2턴
const Rite = {
  data: function (u) { return Mon.data(u).rite; },
  need: function (u) { return Math.ceil(u.maxHp * Boss.phaseData(u).riteBreak); },
  mark: function (st, u) { st.allies.forEach(function (a) { a.riteLeft = u.rite && u.rite.on === a.uid ? u.rite.left : 0; }); },
  pick: function (st, u) {
    const A = BattleState.living(st, "ally").filter(function (a) { return !Status.has(a, "vessel"); }), l = A.filter(function (a) { return a.uid !== u.rite.last; });
    return Rng.pick(st.rng, l.length ? l : A);
  },
  start: function (st, u) {
    if (BattleState.living(st, "ally").length < 2) return;
    const t = Rite.pick(st, u);
    if (!t) return;
    u.rite.on = t.uid; u.rite.last = t.uid; u.rite.lost = 0;
    u.rite.left = Boss.phaseData(u).riteTurns + (u.rite.n ? 0 : Boss.get(u, "riteLate")); // 이벤트: 첫 의식이 늦다
    u.rite.n = (u.rite.n || 0) + 1;
    Rite.mark(st, u);
    Events.emit(st, "rite", { unit: t.uid, left: u.rite.left });
  },
  end: function (st, u) { u.rite.on = 0; u.rite.lost = 0; u.rite.wait = Rite.data(u).wait; Rite.mark(st, u); },
  // 끊긴다: 사제는 이번 턴에 움직이지 못한다
  stop: function (st, u) {
    if (!u.rite || !u.rite.on) return;
    Rite.end(st, u);
    if (u.intent) u.intent = { act: "riteStagger", target: null };
    Events.emit(st, "rite_stop", { unit: u.uid });
  },
  onDamage: function (st, u, lost) {
    if (!u.rite || !u.rite.on) return;
    u.rite.lost += lost;
    if (u.rite.lost >= Rite.need(u)) Rite.stop(st, u);
  },
  allyTurnStart: function (st, u) {
    u.rite = u.rite || { on: 0, left: 0, lost: 0, wait: 1, last: 0, n: 0 }; // 첫 적 턴이 끝나면 시작된다
    Rite.refresh(st, u);
  },
  // 그릇이 될 대원이 쓰러지면 다른 대원으로, 한 명만 남으면 의식을 하지 않고 사제가 세진다
  refresh: function (st, u) {
    const A = BattleState.living(st, "ally");
    u.riteSolo = A.length < 2;
    if (A.length && A.every(function (a) { return Status.has(a, "vessel"); })) A.forEach(function (a) { Status.remove(st, a, "vessel"); });
    if (!u.rite.on) return;
    if (u.riteSolo) { Rite.end(st, u); return; }
    if (!A.some(function (a) { return a.uid === u.rite.on; })) { const t = Rite.pick(st, u); if (t) { u.rite.on = u.rite.last = t.uid; Events.emit(st, "rite", { unit: t.uid, left: u.rite.left }); } else Rite.end(st, u); }
    Rite.mark(st, u);
  },
  // 아군 턴 끝: 그릇이 된 대원이 무작위 동료를 때린다
  allyTurnEnd: function (st, u) {
    BattleState.living(st, "ally").forEach(function (a) {
      if (a.hp <= 0 || !Status.has(a, "vessel")) return;
      const o = BattleState.living(st, "ally").filter(function (x) { return x !== a; }), t = o.length ? Rng.pick(st.rng, o) : null;
      if (t) {
        Events.emit(st, "vessel_hit", { unit: a.uid, target: t.uid });
        Combat.damage(st, null, t, Math.floor(t.maxHp * Rite.data(u).hit), "phys");
      }
      Status.reduce(st, a, "vessel", 1);
    });
    Rite.refresh(st, u);
  },
  enemyTurnEnd: function (st, u) {
    if (!u.rite) return;
    Rite.refresh(st, u);
    if (!u.rite.on) { if (--u.rite.wait <= 0) Rite.start(st, u); return; }
    if (--u.rite.left > 0) { Rite.mark(st, u); return; }
    const t = BattleState.unitById(st, u.rite.on);
    Rite.end(st, u);
    if (t && t.hp > 0) { Events.emit(st, "rite_done", { unit: t.uid }); Status.apply(st, t, "vessel", Rite.data(u).turns); }
  },
  vessel: function (st, u) { const t = u.rite && u.rite.on ? BattleState.unitById(st, u.rite.on) : null; return t && t.hp > 0 ? t : null; },
  dmgPct: function (src) { return src && src.riteSolo ? Rite.data(src).soloOut : 0; },
  gauges: function (u) { return u.rite && u.rite.on ? [{ key: "rite", value: u.rite.left }, { key: "riteStop", value: Math.min(u.rite.lost, Rite.need(u)), max: Rite.need(u) }] : []; },
};

// 군중: 남은 체력만큼 때리고, 세게 맞으면 사람이 떨어져 나온다. 떨어진 사람 = 소환체 (x.joinIn = 다시 붙을 때까지 적 턴)
const Crowd = {
  prepare: function (u) { const c = Boss.get(u, "crowdCut"); if (c) u.hp = Math.floor(u.hp * (1 - c)); }, // 이벤트: 이미 줄어든 군중
  hands: function (u) { return Math.max(1, Math.ceil(u.hp / u.maxHp / Mon.data(u).crowd.per - 1e-9)); },
  // 때리는 횟수가 정해지지 않은 효과(perHand)를 지금 횟수로
  fx: function (u, f) { return f.perHand ? Object.assign({}, f, { randomHits: Crowd.hands(u), perHand: false, byHands: true }) : f; },
  need: function (u) { return Math.ceil(u.maxHp * Mon.data(u).crowd.split); },
  onDamage: function (st, u) {
    const c = Mon.data(u).crowd;
    if (u.hp <= 0 || u.phase || u.splitOn === st.turn || st.phase === "enemy" || (u.turnDmg || 0) < Crowd.need(u) || Mon.summonsOf(st, u).length >= c.max) return;
    const x = Mon.summon(st, u, c.key);
    if (!x) return;
    u.splitOn = st.turn;
    x.joinIn = c.join;
  },
  // 떨어져 나온 사람이 쓰러지면 군중도 함께 깎인다 (Host.onDeath)
  onDeath: function (st, dead) {
    const b = dead.summoner && BattleState.unitById(st, dead.summoner), c = b && Mon.data(b).crowd;
    if (c && b.hp > 0) Combat.damage(st, null, b, Math.floor(b.maxHp * c.lose), "phys", true);
  },
  enemyTurnEnd: function (st, u) {
    if (u.phase) return;
    Mon.summonsOf(st, u).forEach(function (x) {
      if (!x.joinIn || --x.joinIn > 0) return;
      x.hp = 0; x.vanished = true;
      Events.emit(st, "death", { unit: x.uid, vanish: true });
      Events.emit(st, "rejoin", { unit: u.uid });
      Pos.fill(st, "enemy"); Mon.refresh(st);
      Fx.heal(st, u, Math.floor(u.maxHp * Mon.data(u).crowd.heal), true);
    });
  },
  // 2페이즈: 서로 꽉 붙든다. 떨어져 있던 사람은 남는다
  clench: function (st, u, k) { u.atk = Math.floor(u.atk * (1 + k)); Mon.summonsOf(st, u).forEach(function (x) { x.joinIn = 0; }); },
  gauges: function (u) { return [{ key: "hands", value: Crowd.hands(u) }].concat(u.phase ? [] : [{ key: "split", value: Math.min(u.turnDmg || 0, Crowd.need(u)), max: Crowd.need(u) }]); },
};
Boss.gimmicks.crown = { allyTurnStart: Crown.start, enemyTurnEnd: Crown.enemyTurnEnd };
Boss.gimmicks.rite = { allyTurnStart: Rite.allyTurnStart, allyTurnEnd: Rite.allyTurnEnd, enemyTurnEnd: Rite.enemyTurnEnd, onDamage: Rite.onDamage, gauges: Rite.gauges };
Boss.gimmicks.crowd = { onDamage: Crowd.onDamage, enemyTurnEnd: Crowd.enemyTurnEnd, gauges: Crowd.gauges };
