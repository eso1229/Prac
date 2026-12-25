// 해 뜨지 않는 궁정. 대원과 적은 uid로만 기억한다. 선택 대기 중에도 그대로 저장할 수 있다.
const Court = {
  prepare(u) {
    CourtElite.prepare(u);
    const n = Mon.data(u).authority;
    if (n) { u.authority = n; u.touchedBy = []; }
  },
  count(u) { return u.touchedBy.length + (u.extraTouch || 0); },
  left(st, u) {
    if (!u.authority || u.kneelUntil) return 0;
    const need = Math.min(u.authority, BattleState.living(st, "ally").length);
    // 쓰러져 인원이 줄었더라도 다음 카드가 닿기 전에는 무너지지 않는다.
    return Math.max(1, need - Court.count(u));
  },
  reduce(st, owner, t, n) {
    if (!t.hp || t.kneelUntil) return;
    if (!t.authority) Status.apply(st, t, "weak", n, owner);
    else t.extraTouch = (t.extraTouch || 0) + n;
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
      if (Court.count(u) >= Math.min(u.authority, count)) {
        u.kneelUntil = st.turn + 1;
        delete u.extraTouch;
        u.touchedBy = [];
        u.intent = u.intent2 = null;
        delete u.mask;
        Court.note(st, u, "kneel");
        CourtElite.drop(st, u);
      } else if (u.mask && Court.count(u) >= COURT_RULES.reveal) {
        delete u.mask;
        Court.note(st, u, "reveal");
      }
    }
  },
  rise(st, u) {
    delete u.kneelUntil;
    delete u.extraTouch;
    u.touchedBy = [];
    Court.note(st, u, "rise");
  },
  note(st, u, what, n) {
    Events.emit(st, "court", { unit: u.uid, what: what, n: n || 0 });
  },

  // 손패에 붙인 표식은 이번 턴에만 유효하다. 보존 카드에는 불이 옮겨붙지 않는다.
  retained(c) { return c.retain || GAME_CARDS[c.id].retain; },
  addSoot(st, n) { st.soot = Math.min(COURT_RULES.sootMax, (st.soot || 0) + n); },
  mark(st) {
    if (!st.soot) return;
    const pool = st.hand.filter(c => c.owner && c.owner !== st.wearer?.host && !c.sin && !Court.retained(c));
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
      CourtElite.collect(st, c);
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
    if (u.key !== "laughingJester" || Court.count(u) >= COURT_RULES.reveal) return false;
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

// 궁정 엘리트. 예고를 만들 때는 고른 행동이나 주운 카드를 소모하지 않는다.
const CourtElite = {
  prepare(u) {
    if (u.key === "burningScribe") u.ashCards = [Object.assign({}, COURT_ASH.first)];
    if (u.key === "throneSword") u.swordStep = 1;
  },
  acts(u, d) {
    if (d.soloActs && u.allyN === 0) return d.soloActs;
    if (u.ashCards && !u.ashCards.length) return d.acts.filter(a => a.id !== "reread");
    return d.acts;
  },
  step(u) {
    return u.swordStep ? Mon.data(u).acts[u.swordStep - 1] : null;
  },
  drop(st, u) {
    if (!u.swordStep) return;
    u.swordStep = 1;
    Court.note(st, u, "dropSword");
  },
  // 그을음으로 재가 되는 경로에서만 부른다. 손패 비용에 붙는 일시적인 할인은 무시한다.
  collect(st, c) {
    const d = GAME_CARDS[c.id];
    for (const s of BattleState.living(st, "enemy")) {
      if (!s.ashCards) continue;
      s.ashCards.push({ id: c.id, type: d.type, cost: d.cost });
      if (s.ashCards.length > COURT_ASH.limit) s.ashCards.shift();
      Court.note(st, s, "collect", c.id);
    }
  },
  read(u, a) {
    if (!a || a.id !== "reread") return a;
    const c = u.ashCards && u.ashCards[0];
    if (!c) return null;
    const R = COURT_ASH;
    if (c.type === "defense") return Object.assign({}, a, { kind: "defense", target: "self", fx: [R.defense] });
    if (c.type === "skill") return Object.assign({}, a, { target: "allyAll", fx: R.skill });
    const k = Math.min(R.attack.max, R.attack.base + c.cost * R.attack.perCost);
    return Object.assign({}, a, { target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: k }] });
  },

  // 예고는 이번 적 턴에 행동할 수 있는 악마, 실제 명은 이미 행동을 마친 악마만 본다.
  receiver(st, chancellor, forecast) {
    return BattleState.living(st, "enemy").find(t => {
      if (t === chancellor || !Status.canAct(t) || (!t.authority && !t.waxModel)) return false;
      if (forecast) return t.intent && !(t.kneelUntil > st.turn) && !t.mold;
      return !t.kneelUntil && t.courtMove && t.courtMove.turn === st.turn;
    });
  },
  order(st, u) {
    // 강화 조합의 전령은 재상 뒤에 선다. 앞에 받을 이가 없으면 실제 행동이 나올 때까지 기다린다.
    st.pendingOrder = u.uid;
    CourtElite.fulfil(st);
  },
  fulfil(st) {
    const master = BattleState.unitById(st, st.pendingOrder);
    const t = CourtElite.receiver(st, master, false);
    if (!t) return;
    delete st.pendingOrder;
    Court.note(st, t, "repeat");
    // 행동표를 다시 뽑지 않는다. 시종의 일으키기 등 차례 시작 패시브도 두 번 쓰지 않는다.
    Combat.enemyActOne(st, t, t.courtMove.act);
  },
  end(st) {
    if (!st.pendingOrder) return;
    Court.note(st, BattleState.unitById(st, st.pendingOrder), "wasted");
    delete st.pendingOrder;
  },
  acted(st, u, a) {
    if (u.swordStep) u.swordStep = a.step % Mon.data(u).acts.length + 1;
    if (u.ashCards && a.id === "reread") {
      const c = u.ashCards.shift();
      Court.note(st, u, "read", c.id);
    }
    if (u.key === "redChancellor" || st.over) return;
    u.courtMove = { turn: st.turn, act: a.id };
    if (st.pendingOrder) CourtElite.fulfil(st);
  },
};
