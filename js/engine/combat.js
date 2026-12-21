// 전투 진행 규칙: 턴 시작·끝, 카드 쓰기, 대상, 승패. 화면을 모르고, 일어난 일은 Events로 남긴다.
// 수치는 data/game_rules.js, 카드는 data/game_cards.js. (GAME_DESIGN.md 2-5 처리 순서)
const Combat = {
  // ---- 덱 ----
  // 대원 목록 → 카드 재료 목록. 대원: { key, essences: [] } (정수 카드는 10번에서)
  buildDeck: function (party) {
    const R = GAME_RULES, deck = [];
    party.forEach(function (a) {
      const n = Math.max(0, R.baseAttack - R.basePerEssence * (a.essences ? a.essences.length : 0));
      const m = Math.max(0, R.baseDefense - R.basePerEssence * (a.essences ? a.essences.length : 0));
      for (let i = 0; i < n; i++) deck.push({ id: "basicAttack", owner: a.key });
      for (let i = 0; i < m; i++) deck.push({ id: "basicDefense", owner: a.key });
    });
    return deck;
  },
  // 대원 목록과 적 목록으로 전투를 만들고 첫 턴을 시작한다
  begin: function (opt) {
    const st = BattleState.create({ seed: opt.seed, allies: opt.allies, enemies: opt.enemies, deck: Combat.buildDeck(opt.allies) });
    BattleState.start(st);
    Combat.startTurn(st);
    return st;
  },

  // ---- 턴 ----
  // 아군 턴 시작: ① 아군 방어막 사라짐 → ③ 행동력 +40(최대 100) → ⑤ 손패 5장 (②④⑥은 상태 이상·적 단계에서)
  startTurn: function (st) {
    st.turn++;
    st.phase = "player";
    Events.emit(st, "turn", { turn: st.turn, side: "ally" });
    BattleState.living(st, "ally").forEach(function (u) {
      if (u.shield) { Events.emit(st, "shield", { unit: u.uid, amount: -u.shield, value: 0 }); u.shield = 0; }
    });
    const before = st.ap;
    st.ap = Math.min(st.apMax, st.ap + GAME_RULES.apGain);
    Events.emit(st, "ap", { from: before, to: st.ap, gain: GAME_RULES.apGain });
    BattleState.draw(st, Math.max(0, GAME_RULES.handSize - st.hand.length), true);
  },
  // 아군 턴 끝: 손패를 모두 버림 더미로. 적 차례(7번 전까지는 바로 다음 턴)
  endTurn: function (st) {
    if (st.phase !== "player") return;
    const n = st.hand.length;
    st.discard = st.discard.concat(st.hand);
    st.hand = [];
    Events.emit(st, "discard_hand", { count: n });
    st.phase = "enemy";
    Combat.enemyTurn(st);
    if (Combat.result(st)) return;
    Combat.startTurn(st);
  },
  // 적 턴: 7번(적 행동)에서 채운다
  enemyTurn: function (st) {
    Events.emit(st, "turn", { turn: st.turn, side: "enemy" });
  },

  // ---- 카드 ----
  card: function (st, cardUid) { return st.hand.find(function (c) { return c.uid === cardUid; }) || null; },
  data: function (c) { return GAME_CARDS[c.id]; },
  // 카드의 실제 비용 (나중에 비용 변화가 여기 붙는다)
  cost: function (st, c) { return Combat.data(c).cost; },
  // 고를 수 있는 대상 (유닛 uid 목록). 대상을 고르지 않는 카드는 빈 목록
  targets: function (st, c) {
    const d = Combat.data(c), owner = BattleState.unitById(st, c.owner);
    const E = BattleState.living(st, "enemy"), A = BattleState.living(st, "ally");
    const ids = function (l) { return l.map(function (u) { return u.uid; }); };
    switch (d.target) {
      case "enemy12": return ids(E.filter(function (u) { return u.pos <= 2; }));
      case "enemyAny": return ids(E);
      case "ally": return ids(A);
      default: return [];
    }
  },
  // 대상을 직접 고르는 카드인가
  needsTarget: function (c) { return ["enemy12", "enemyAny", "ally"].indexOf(Combat.data(c).target) >= 0; },
  // 못 쓰는 이유 (쓸 수 있으면 null)
  cannotPlay: function (st, c) {
    if (st.phase !== "player") return "아군 차례가 아니다";
    const owner = BattleState.unitById(st, c.owner);
    if (!owner || owner.hp <= 0) return "쓰러진 대원의 카드";
    const cost = Combat.cost(st, c);
    if (cost > st.ap) return "행동력 " + (cost - st.ap) + " 부족";
    if (Combat.needsTarget(c) && !Combat.targets(st, c).length) return "대상이 없다";
    return null;
  },
  // 카드 쓰기. 성공하면 true
  play: function (st, cardUid, targetUid) {
    const c = Combat.card(st, cardUid);
    if (!c || Combat.cannotPlay(st, c)) return false;
    const d = Combat.data(c), owner = BattleState.unitById(st, c.owner);
    let tl;
    if (Combat.needsTarget(c)) {
      if (Combat.targets(st, c).indexOf(targetUid) < 0) return false;
      tl = [BattleState.unitById(st, targetUid)];
    } else if (d.target === "self") tl = [owner];
    else if (d.target === "enemyAll") tl = BattleState.living(st, "enemy");
    else if (d.target === "allyAll") tl = BattleState.living(st, "ally");
    else tl = [];
    const cost = Combat.cost(st, c);
    st.ap -= cost;
    st.hand.splice(st.hand.indexOf(c), 1);
    Events.emit(st, "play", { card: c.uid, id: c.id, owner: owner.uid, targets: tl.map(function (u) { return u.uid; }), cost: cost, ap: st.ap });
    d.fx.forEach(function (f) { tl.forEach(function (t) { if (t.hp > 0) Combat.applyFx(st, owner, t, f); }); });
    st.discard.push(c);
    Events.emit(st, "to_discard", { card: c.uid });
    Combat.result(st);
    return true;
  },

  // ---- 효과 (11번에서 계산 규칙과 함께 늘어난다) ----
  // 카드에 보여 줄 수치 (스탯 반영)
  amount: function (owner, f) { return Math.floor(owner[f.stat] * f.k); },
  applyFx: function (st, src, t, f) {
    if (f.op === "dmg") Combat.damage(st, src, t, Combat.amount(src, f), f.kind);
    else if (f.op === "shield") Combat.gainShield(st, t, Combat.amount(src, f));
  },
  // 피해: 방어막이 먼저 막고 남은 만큼 체력
  damage: function (st, src, t, n, kind) {
    const blocked = Math.min(t.shield, n);
    t.shield -= blocked;
    const hpLoss = Math.min(t.hp, n - blocked);
    t.hp -= hpLoss;
    Events.emit(st, "damage", { src: src ? src.uid : null, unit: t.uid, amount: n, blocked: blocked, hp: hpLoss, kind: kind, left: t.hp });
    if (t.hp <= 0) Events.emit(st, "death", { unit: t.uid });
  },
  gainShield: function (st, t, n) {
    t.shield += n;
    Events.emit(st, "shield", { unit: t.uid, amount: n, value: t.shield });
  },

  // ---- 승패 ----
  // 'win' / 'lose' / null. 처음 정해질 때 이벤트를 남긴다
  result: function (st) {
    if (st.over) return st.over;
    if (!BattleState.living(st, "enemy").length) st.over = "win";
    else if (!BattleState.living(st, "ally").length) st.over = "lose";
    if (st.over) { st.phase = "over"; Events.emit(st, "battle_end", { result: st.over }); }
    return st.over || null;
  },
};
