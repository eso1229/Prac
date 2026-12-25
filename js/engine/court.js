// 해 뜨지 않는 궁정. 대원과 적은 uid로만 기억한다. 선택 대기 중에도 그대로 저장할 수 있다.
const Court = {
  prepare(u) {
    const n = Mon.data(u).authority;
    if (n) { u.authority = n; u.touchedBy = []; }
  },
  left(st, u) {
    if (!u.authority || u.kneelUntil) return 0;
    const need = Math.min(u.authority, BattleState.living(st, "ally").length);
    // 쓰러져 인원이 줄었더라도 다음 카드가 닿기 전에는 무너지지 않는다.
    return Math.max(1, need - u.touchedBy.length);
  },
  touch(st, targets) {
    for (const t of targets) {
      if (!t.authority || t.hp <= 0 || t.kneelUntil) continue;
      const ids = st.courtHits || (st.courtHits = []);
      if (!ids.includes(t.uid)) ids.push(t.uid);
    }
  },
  // 연타·무작위·전체 효과가 모두 끝난 뒤 적마다 한 번만 센다.
  finish(st, card) {
    if (!st.courtHits) return;
    const ids = st.courtHits;
    delete st.courtHits;
    const count = BattleState.living(st, "ally").length;
    for (const id of ids) {
      const u = BattleState.unitById(st, id);
      if (!u || !u.hp || u.kneelUntil) continue;
      if (!u.touchedBy.includes(card.owner)) u.touchedBy.push(card.owner);
      if (u.touchedBy.length >= Math.min(u.authority, count)) {
        u.kneelUntil = st.turn + 1;
        u.touchedBy = [];
        u.intent = u.intent2 = null;
        delete u.mask;
        Court.note(st, u, "kneel");
      } else if (u.mask && u.touchedBy.length >= COURT_RULES.reveal) {
        delete u.mask;
        Court.note(st, u, "reveal");
      }
    }
  },
  rise(st, u) {
    delete u.kneelUntil;
    u.touchedBy = [];
    Court.note(st, u, "rise");
  },
  note(st, u, what, n) {
    Events.emit(st, "court", { unit: u.uid, what: what, n: n || 0 });
  },

  // 손패에 붙인 표식은 이번 턴에만 유효하다. 보존 카드에는 불이 옮겨붙지 않는다.
  retained(c) { return c.retain || GAME_CARDS[c.id].retain; },
  mark(st) {
    if (!st.soot) return;
    const pool = st.hand.filter(c => c.owner && !Court.retained(c));
    const cards = Rng.shuffle(st.rng, pool).slice(0, st.soot);
    delete st.soot;
    for (const c of cards) {
      c.sootTurn = st.turn;
      Court.note(st, BattleState.unitById(st, c.owner), "soot");
    }
  },
  isMarked(st, c) { return c.sootTurn === st.turn && !Court.retained(c); },
  handEnd(st) {
    const R = COURT_RULES;
    if (!st.hand.some(c => c.sootTurn === st.turn)) return;
    for (const c of st.hand.slice()) {
      if (!Court.isMarked(st, c)) continue;
      const a = BattleState.unitById(st, c.owner);
      delete c.sootTurn;
      Piles.exileCard(st, c);
      const n = a.hp > 0 ? Math.min(a.hp - 1, Math.floor(a.maxHp * R.ashCost)) : 0;
      if (n) a.hp -= n;
      Court.note(st, a, "ash", n);
      for (const u of BattleState.living(st, "enemy")) {
        if (u.key !== "ashMaid") continue;
        u.ashPct = Math.min(R.ashMax, (u.ashPct || 0) + R.ashPct);
        Court.note(st, u, "gather", u.ashPct);
      }
    }
  },
  allyEnd(st) {
    const R = COURT_RULES;
    if (!st.enemies.some(u => u.authority)) return;
    for (const u of BattleState.living(st, "enemy")) {
      if (u.kneelUntil && u.kneelUntil <= st.turn) Court.rise(st, u);
      if (u.key !== "courtTreasurer") continue;
      const bonus = Math.floor(Math.max(0, st.ap) / R.apStep) * R.tallyPct;
      if (bonus) {
        u.tally = Math.min(R.tallyMax, (u.tally || 0) + bonus);
        Court.note(st, u, "count", u.tally);
      }
    }
  },
  damagePct(src, t) {
    return (t && t.kneelUntil ? COURT_RULES.kneelPct : 0) +
      (src ? (src.ashPct || 0) + (src.tally || 0) - (src.waxModel ? COURT_RULES.dollPenalty : 0) : 0);
  },
  guard(st, t) {
    if (t.side !== "enemy" || t.key === "redGuard" || (!t.authority && !t.waxModel)) return null;
    return BattleState.living(st, "enemy").find(g => g.key === "redGuard" && !g.kneelUntil);
  },
  share(st, t, n, f) {
    const guard = Court.guard(st, t);
    if (!guard) return n;
    const blocked = f.ignoreShield ? 0 : Math.ceil(t.shield / (f.shieldMul || 1));
    const part = Math.floor((n - blocked) * COURT_RULES.share);
    if (part <= 0) return n;
    Events.emit(st, "guard", { unit: guard.uid, target: t.uid, amount: part });
    Combat.damage(st, null, guard, part, f.kind);
    return n - part;
  },

  // 진짜 예고는 intent에만 둔다. 기록과 화면에는 순서를 섞은 둘만 전달한다.
  disguise(st, u, it) {
    if (u.key !== "laughingJester" || u.touchedBy.length >= COURT_RULES.reveal) return false;
    const fake = Rng.pick(st.rng, Combat.acts(u).filter(a => a.id !== it.act));
    const t = fake.telegraph ? Combat.aimAlly(st, u) : null;
    u.mask = Rng.shuffle(st.rng, [it, { act: fake.id, target: t ? t.uid : null, chain: false }]);
    Events.emit(st, "masked", { unit: u.uid, choices: u.mask.map(x => x.act) });
    return true;
  },
  // 전령은 도발과 현재 체력을 매번 다시 본다. 화면에서 호출해도 난수를 쓰지 않는다.
  herald(st, u, a) {
    if (!a || a.id !== "heraldDive") return a;
    const t = Combat.aimAlly(st, u);
    return t && t.hp / t.maxHp > COURT_RULES.diveBelow ? Combat.act(u, "feather") : a;
  },
  enemyStart(st) {
    if (!st.enemies.some(u => u.key === "fireCook")) return;
    const enemies = BattleState.living(st, "enemy");
    for (const cook of enemies) {
      if (cook.key !== "fireCook" || cook.kneelUntil) continue;
      let n = 0;
      for (const t of enemies) for (const k of ["burn", "poison"]) {
        if (Status.has(t, k)) { Status.remove(st, t, k); n++; }
      }
      if (!n) continue;
      Fx.heal(st, cook, Math.floor(cook.maxHp * COURT_RULES.taste * n));
      if (n >= COURT_RULES.full) cook.intent = null;
      Court.note(st, cook, cook.intent ? "taste" : "full", n);
    }
  },
  onDeath(st, u) {
    if (!u.authority || u.summon) return;
    for (const s of BattleState.living(st, "enemy")) {
      if (s.key === "waxSculptor" && !s.mold) s.mold = { uid: u.uid, pos: u.pos };
    }
  },
  beforeAct(st, u) {
    if (u.key === "hornedServant") {
      const down = BattleState.living(st, "enemy").filter(x => x !== u && x.kneelUntil);
      const t = down.sort((a, b) => b.hp - a.hp)[0];
      if (t) Court.rise(st, t);
    }
    if (u.key !== "waxSculptor" || !u.mold) return;
    const mold = u.mold;
    delete u.mold;
    if (BattleState.living(st, "enemy").some(x => x.waxModel)) return;
    const model = BattleState.unitById(st, mold.uid);
    const doll = Mon.insert(st, u, "waxDoll", Math.min(mold.pos, BattleState.slots(st, "enemy") + 1));
    if (!doll) return;
    doll.waxModel = model.key;
    doll.maxHp = doll.hp = Math.max(1, Math.floor(model.maxHp * COURT_RULES.dollHp));
    doll.atk = model.atk; doll.mag = model.mag; doll.def = model.def;
    u.intent = null;
    Court.note(st, u, "cast");
  },
  melt(st, u) {
    if (!u.waxModel || u.hp <= 0) return;
    Court.note(st, u, "melt");
    Combat.damage(st, null, u, u.hp, "burn", true);
    Combat.result(st);
  },
};
