// 정수 강화 (content/essences.md "강화", 데이터는 data/essence_up.js). 화면을 모른다
// 정수 e = { key, lv }. 강화 lv단계 = ESSENCE_UP[key]의 앞 lv개. 바뀐 카드는 "id~lv" 이름의 새 카드로 GAME_CARDS에 만들어 둔다 (base = 원래 id)
const EssUp = {
  // 강화할 수 있는 정수인가 (몬스터·보스 정수는 안 된다)
  can: function (key) { return !!ESSENCE_UP[key]; },
  max: function (key) { return EssUp.can(key) ? Math.min(ESSENCE_UP_MAX, ESSENCE_UP[key].length) : 0; },
  lv: function (e) { return (e && typeof e === "object" && e.lv) || 0; },
  keyOf: function (e) { return typeof e === "string" ? e : e.key; },
  // 더 강화할 수 있나 (최대 단계 아래)
  room: function (e) { return EssUp.can(EssUp.keyOf(e)) && EssUp.lv(e) < EssUp.max(EssUp.keyOf(e)); },
  steps: function (key, lv) { return (ESSENCE_UP[key] || LEGACY_EVENT_UP[key] || []).slice(0, lv || 0); },
  // 다음 단계의 설명 (없으면 "")
  next: function (e) { const s = ESSENCE_UP[EssUp.keyOf(e)]; return EssUp.room(e) ? s[EssUp.lv(e)].d : ""; },
  // 강화가 반영된 특성
  trait: function (e) {
    const d = GAME_ESSENCES[EssUp.keyOf(e)];
    if (!d || !d.trait) return null;
    const t = Object.assign({}, d.trait);
    EssUp.steps(d.key || EssUp.keyOf(e), EssUp.lv(e)).forEach(function (s) { if (s.t) Object.assign(t, s.t); });
    return t;
  },
  // 강화가 반영된 카드 목록 [{ id, n }]. 바뀐 카드는 새 id
  cards: function (e) {
    const key = EssUp.keyOf(e), d = GAME_ESSENCES[key], lv = EssUp.lv(e);
    if (!d) return [];
    const steps = EssUp.steps(key, lv);
    return d.cards.map(function (c) {
      const mine = steps.filter(function (s) { return s.c === c.id; });
      if (!mine.length) return c;
      return { id: EssUp.makeCard(c.id, lv, mine), n: c.n + mine.reduce(function (s, x) { return s + (x.n || 0); }, 0) };
    });
  },
  // 대기 목록은 강화 전 카드 ID를 한 장당 하나씩 저장한다.
  // 동료를 잃으면 한도를 넘긴 카드가 복귀하고, 충원하면 기존 선택이 다시 적용된다.
  plan: function (e, size, bench = e?.bench) {
    const rows = EssUp.cards(e).map(c => ({ id:c.id, base:EssUp.baseId(c.id), n:c.n, total:c.n }));
    const total = rows.reduce((n,c) => n+c.n, 0), rule = GAME_RULES.deckChoice;
    const limit = Math.max(0, Math.min(size-1, rule.maxOut, total-rule.minCards));
    const out = [];
    let repeat = rows.reduce((n,c) => n + (GAME_CARDS[c.id].once ? 0 : c.n), 0);
    if (Array.isArray(bench)) for (const id of bench) {
      if (out.length >= limit) break;
      const c = rows.find(x => x.base === id && x.n);
      if (!c) continue;
      if (!GAME_CARDS[c.id].once) {
        if (repeat <= 1) continue;
        repeat--;
      }
      c.n--;
      out.push(id);
    }
    return {rows, total, limit, out, count:total-out.length};
  },
  inDeck: function (e, size) {
    if (!e?.bench?.length) return EssUp.cards(e);
    return EssUp.plan(e,size).rows.filter(c => c.n).map(c => ({id:c.id,n:c.n}));
  },
  // 바뀐 카드를 만든다 (이미 있으면 그대로)
  makeCard: function (id, lv, steps) {
    const nid = id + "~" + lv;
    if (GAME_CARDS[nid]) return nid;
    const b = GAME_CARDS[id], c = Object.assign({}, b, { name: b.name + "+", base: id, up: true, fx: b.fx.map(function (f) { return Object.assign({}, f); }) });
    steps.forEach(function (s) {
      if (s.cost !== undefined) c.cost = s.cost;
      if (s.fx) c.fx = s.fx.map(function (f) { return Object.assign({}, f); });
      if (s.add) c.fx = c.fx.concat(s.add.map(function (f) { return Object.assign({}, f); }));
      if (s.set) Object.assign(c.fx[s.i], s.set);
    });
    if (!steps.some(function (s) { return s.cost !== undefined || s.fx || s.add || s.set; })) return id; // 장수만 늘면 같은 카드
    GAME_CARDS[nid] = c;
    return nid;
  },
  // 원래 카드 id (강화 카드면 base)
  baseId: function (id) { const d = GAME_CARDS[id]; return (d && d.base) || id; },
  // 강화 +1. m을 주면 장착 중인 정수라서 최대 체력 특성(큰 몸집)도 다시 계산한다. 되면 true
  upgrade: function (e, m) {
    if (!EssUp.room(e)) return false;
    if (m) Party.dropTrait(m, e);
    e.lv = EssUp.lv(e) + 1;
    if (m) Party.addTrait(m, e);
    return true;
  },
  // 이 파티에서 강화할 수 있는 정수 목록 [{ e, m(장착한 대원, 보유면 null), memberKey }]
  list: function (p) {
    const out = [];
    p.members.forEach(function (m) { m.essences.forEach(function (e) { if (EssUp.room(e)) out.push({ e: e, m: m }); }); });
    p.inv.forEach(function (e) { if (EssUp.room(e)) out.push({ e: e, m: null }); });
    return out;
  },
};
