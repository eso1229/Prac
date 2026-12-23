// 수식어 규칙 (2026-12-23, content/epithets.md). 화면을 모른다. 데이터는 data/epithets.js
// 대원의 m.title이 수식어다 (글자 그대로 저장한다. 목록에 없는 말이면 특성이 없다). 전투 유닛은 u.epi = 수식어 키, 특성은 u.traits와 u.mods에 더해진다 (state.js)
const Epithet = {
  keyOf: function (title) { return Object.keys(EPITHETS).find(function (k) { return EPITHETS[k].name === title; }) || null; },
  data: function (key) { return EPITHETS[key] || null; },
  of: function (m) { return Epithet.data(Epithet.keyOf(m.title)); },
  trait: function (key) { return (EPITHETS[key] || {}).trait || null; },
  // 대원의 특성 = 장착한 정수 + 수식어 (전투 밖: 시야·골드·식량)
  traits: function (m) { return Trait.of(m.essences, Epithet.keyOf(m.title)); },
  partySum: function (p, k) { return p.members.reduce(function (n, m) { return n + (Epithet.traits(m)[k] || 0); }, 0); },
  // 각인의 % 증감에 수식어의 mods를 더한다
  mods: function (base, key) {
    const t = Epithet.trait(key), out = Object.assign({}, base);
    if (t && t.mods) Object.keys(t.mods).forEach(function (k) { out[k] = (out[k] || 0) + t.mods[k]; });
    return out;
  },
  // ---- 바꾸기 (이벤트에서만, js/runevent.js) ----
  // 뽑을 수 있는 수식어: 그 종류(없으면 전부)에서 지금 파티가 쓰지 않는 것
  pool: function (p, type) {
    const now = p.members.map(function (m) { return m.title; });
    return Object.keys(EPITHETS).filter(function (k) { const d = EPITHETS[k]; return !d.only && (!type || d.type === type) && now.indexOf(d.name) < 0; });
  },
  roll: function (rng, p, type, n) {
    const l = Epithet.pool(p, type), out = [];
    while (l.length && out.length < n) out.push(l.splice(Math.floor(Rng.next(rng) * l.length), 1)[0]);
    return out;
  },
  set: function (m, key) { m.title = EPITHETS[key].name; },
  // ---- 전투 ----
  // 피해 % (Fx.pct). src = 때리는 쪽, t = 맞는 쪽 (없을 수 있다: 카드 글)
  dmgPct: function (src, t, f, card) {
    let p = 0;
    const s = src && src.epi ? Trait.get(src) : null, foe = src && t && t.side !== src.side, d = card && GAME_CARDS[card.id], atk = d && d.type === "attack";
    if (s) {
      p += f && f.kind === "mag" ? s.magOut || 0 : s.physOut || 0;
      if (atk && s.restAttack && src.atkUsed) p += s.restAttack;
      if (atk && s.bigOut && d.cost >= 40) p += s.bigOut;
      if (atk && s.cheapOut && d.cost <= 10) p += s.cheapOut;
      if (atk && s.singleOut && foe && !card.multi) p += s.singleOut;
      if (s.frontOut && src.pos === 1) p += s.frontOut;
      if (s.backOut && src.pos >= 3) p += s.backOut;
      if (s.hale && src.hp >= src.maxHp) p += s.hale;
      if (s.lastStand && src.hp / src.maxHp <= 0.5) p += s.lastStand;
      if (s.shieldedOut && src.shield > 0) p += s.shieldedOut;
      if (s.bareOut && !(src.shield > 0)) p += s.bareOut;
      if (s.selfDebuffOut) p += s.selfDebuffOut * Math.min(4, Status.debuffs(src).length);
      if (s.curseOut) p += s.curseOut * Math.min(3, (src.marks || []).filter(function (it) { return Mark.data(it.key).type === "curse"; }).length);
      if (s.lonely && src.allyN !== undefined) p += s.lonely * (2 - src.allyN);
      if (s.emptyOut) p += s.emptyOut * Epithet.empty(src);
      if (s.shieldFoe && foe && t.shield > 0) p += s.shieldFoe;
    }
    const g = foe && t.epi ? Trait.get(t) : null;
    if (g) {
      if (g.magIn && f && f.kind === "mag") p += g.magIn;
      if (g.frontIn && t.pos === 1) p += g.frontIn;
      if (g.lowGuard && t.hp / t.maxHp <= 0.5) p += g.lowGuard;
      if (g.allyIn) p += g.allyIn * (t.allyN || 0);
      if (g.emptyIn) p += g.emptyIn * Epithet.empty(t);
    }
    return p;
  },
  empty: function (u) { return Math.max(0, GAME_RULES.slots - (u.ess || []).length); },
  // 방어막 % (말없는: 자신에게 줄 때)
  shieldPct: function (src, t) { return src && src.epi && t === src ? Trait.get(src).selfShield || 0 : 0; },
  // 전투 시작 (첫 턴이 열린 뒤): 걸리는 상태, 중독, 체력 잃기(1은 남는다)
  begin: function (st) {
    BattleState.living(st, "ally").forEach(function (u) {
      const t = u.epi ? Trait.get(u) : {};
      if (t.startStatus) Object.keys(t.startStatus).forEach(function (k) { Status.apply(st, u, k, t.startStatus[k]); });
      if (t.startPoison) Status.apply(st, u, "poison", Math.max(1, Math.floor(u.maxHp * t.startPoison)));
      if (t.startLoss) { const n = Math.min(u.hp - 1, Math.floor(u.maxHp * t.startLoss)); if (n > 0) { u.hp -= n; Events.emit(st, "sacrifice", { unit: u.uid, amount: n, left: u.hp }); } }
    });
  },
};
