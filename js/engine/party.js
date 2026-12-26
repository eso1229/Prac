// 파티 (content/party.md): 시작 2명, 최대 4명, 앞칸부터, 영구 사망. 런 상태의 일부이며 화면을 모른다.
// 파티: { rng, members: [대원], inv: [보유 정수], gear: [보유 장비], used: { names, titles }, nextId }
// 대원: { key, name(이름), title(별칭 = 수식어, epithet.js), hp, maxHp, atk, def, mag, essences: [{ key, lv }], gear: { 칸: { key, lv } } }  (장비 규칙은 gear.js. maxHp에는 장비 체력이 들어 있다)  (members 순서 = 칸 순서, 1번이 맨 앞)
const Party = {
  // 새 파티: 무작위 이름 2명, 정수 없음
  create: function (seed) {
    const p = { rng: Rng.make(seed), members: [], inv: [], gear: [], used: { names: [], titles: [] }, nextId: 1, soul: 0, ups: 0 }; // soul·ups = 혼불과 레벨을 올린 횟수 (level.js)
    for (let i = 0; i < 2; i++) Party.recruit(p, i && Epithet.of(p.members[0]).type === "bad" ? { noBad: true } : null); // 처음 둘이 모두 부정적 수식어이지는 않다
    return p;
  },
  // 한 런 안에서 겹치지 않는 별칭 + 이름 (목록이 바닥나면 겹쳐도 쓴다)
  makeName: function (p, noBad) {
    const pick = function (list, used) {
      const left = list.filter(function (x) { return used.indexOf(x) < 0; });
      const x = Rng.pick(p.rng, left.length ? left : list);
      used.push(x);
      return x;
    };
    return { name: pick(NAMES.first, p.used.names), title: pick(noBad ? NAMES.title.filter(function (t) { return Epithet.of({ title: t }).type !== "bad"; }) : NAMES.title, p.used.titles) };
  },
  fullName: function (m) { return m.title + " " + m.name; },
  // 대원 추가 (최대 partyMax명, 맨 뒤 칸). opt = { essences, hp ... } 영입 대원용. 가득 차면 null
  recruit: function (p, opt) {
    const R = GAME_RULES;
    if (p.members.length >= R.partyMax) return null;
    const o = opt || {}, n = o.name ? { name: o.name, title: o.title } : Party.makeName(p, o.noBad); // 선술집 매물은 이름이 정해져 있다
    const m = { key: "m" + p.nextId++, name: n.name, title: n.title,
      hp: o.hp || R.baseHp, maxHp: o.maxHp || R.baseHp, atk: o.atk || R.baseAtk, def: o.def || R.baseDef, mag: o.mag || R.baseMag,
      essences: [], gear: {}, lv: o.lv || 1 };
    (o.essences || []).forEach(function (k) { const e = { key: k, lv: 0 }; m.essences.push(e); Party.addTrait(m, e); });
    p.members.push(m);
    return m;
  },
  member: function (p, key) { return p.members.find(function (m) { return m.key === key; }) || null; },
  // 영구 사망: 파티에서 빠지고 장착한 정수도 함께 사라진다. 장비는 보유 칸으로 돌아온다. 뒤 대원이 앞칸으로
  kill: function (p, key) {
    const m = Party.member(p, key);
    if (!m) return null;
    Gear.dropAll(p, m);
    p.members.splice(p.members.indexOf(m), 1);
    return m;
  },
  // ---- 정수 (content/essences.md): 파티가 보유(최대 20칸, 같은 종류도 1개당 1칸), 대원에게 장착(슬롯 4), 해제 없음 ----
  // 보유 칸에 넣기. 가득 차면 false
  gain: function (p, key) {
    if (p.inv.length >= GAME_RULES.essInvMax) return false;
    p.inv.push({ key: key, lv: 0 });
    return true;
  },
  // 장착할 수 없는 이유 (되면 null)
  equipBlock: function (p, memberKey, invIdx) {
    const e = p.inv[invIdx];
    return e ? Party.blockFor(Party.member(p, memberKey), e.key) : TEXT.party.noTarget;
  },
  // 이 대원에게 이 정수를 새로 장착할 수 없는 이유 (되면 null): 레벨에 따른 정수 칸, 같은 정수 1개
  blockFor: function (m, key) {
    if (!m) return TEXT.party.noTarget;
    if (m.essences.length >= Level.slots(m)) return TEXT.party.slotsFull;
    if (Party.has(m, key)) return TEXT.party.sameEssence;
    return null;
  },
  has: function (m, key) { return m.essences.some(function (x) { return x.key === key; }); },
  // 보상에서 바로 장착 (보유 칸을 거치지 않는다). 성공하면 true
  equipNew: function (p, memberKey, key) {
    const m = Party.member(p, memberKey);
    if (Party.blockFor(m, key)) return false;
    const e = { key: key, lv: 0 };
    m.essences.push(e);
    Party.addTrait(m, e);
    return true;
  },
  // 정비에서 확정한 편성만 적용한다. 기본·장비 카드는 선택 대상이 아니다.
  setBench: function (p, memberKey, e, bench) {
    const m = Party.member(p,memberKey);
    if (!m || !m.essences.includes(e) || !Array.isArray(bench)) return false;
    const plan = EssUp.plan(e,p.members.length,bench);
    if (plan.out.length !== bench.length) return false;
    if (bench.length) e.bench = plan.out;
    else delete e.bench;
    return true;
  },
  // 장착 정수 제거 (엘리트·보스 보상, 뒤에 신전·상인): 카드도 함께 사라지고 기본 카드가 돌아온다. 제거한 정수 또는 null
  removeEssence: function (p, memberKey, idx) {
    const m = Party.member(p, memberKey);
    if (!m || !m.essences[idx]) return null;
    const e = m.essences.splice(idx, 1)[0];
    Party.dropTrait(m, e);
    return e;
  },
  // addTrait를 되돌린다 (부푼 몸·큰 몸집을 빼면 늘었던 최대 체력도 빠진다). 정수 제거·강화(다시 계산)에서 쓴다
  dropTrait: function (m, e) {
    const t = EssUp.trait(e), lose = (t && t.maxHp ? t.maxHp : 0) + (e.hpAdd || 0);
    e.hpAdd = 0;
    if (lose) { m.maxHp -= lose; m.hp = Math.max(1, Math.min(m.hp, m.maxHp)); }
  },
  // 장착: 보유 칸에서 대원에게로 (되돌릴 수 없다). 성공하면 true
  equip: function (p, memberKey, invIdx) {
    if (Party.equipBlock(p, memberKey, invIdx)) return false;
    const m = Party.member(p, memberKey), e = p.inv.splice(invIdx, 1)[0];
    m.essences.push(e);
    Party.addTrait(m, e);
    return true;
  },
  // 장착할 때 대원에게 바로 더하는 특성 (부푼 몸: 최대 체력 +N, 큰 몸집: 최대 체력 +% — 늘어난 양은 e.hpAdd에 적어 두고 뺄 때 쓴다). 체력도 같이 는다
  addTrait: function (m, e) {
    const t = EssUp.trait(e);
    if (t && t.maxHp) { m.maxHp += t.maxHp; m.hp += t.maxHp; }
    if (t && t.maxHpPct) { e.hpAdd = Math.floor(m.maxHp * t.maxHpPct); m.maxHp += e.hpAdd; m.hp += e.hpAdd; }
  },
  // 장착하면 그 대원의 덱이 어떻게 바뀌나 (U62 미리보기): { attack: 빠지는 기본 공격, defense: 빠지는 기본 방어, cards: 들어오는 카드 수 }
  equipPreview: function (p, memberKey, key) {
    const m = Party.member(p, memberKey), d = GAME_ESSENCES[key];
    const a = Combat.basicCount(m.essences.length), b = Combat.basicCount(m.essences.length + 1);
    return { attack: a.attack - b.attack, defense: a.defense - b.defense, cards: d ? d.cards.reduce(function (s, c) { return s + c.n; }, 0) : 0 };
  },
  // 장비 카드와 강화 단계를 포함한 실제 시작 덱. 일시적인 전투 할인은 제외한다.
  deckChange: function (p, memberKey, e) {
    const allies = Party.battleAllies(p);
    function summary() {
      const cards = Combat.buildDeck(allies), counts = { total: cards.length, attack: 0, defense: 0, skill: 0, cost: 0 };
      cards.forEach(function (c) { const d = GAME_CARDS[c.id]; counts[d.type]++; counts.cost += d.cost; });
      counts.cost = (counts.cost / (counts.total || 1)).toFixed(1);
      counts.redraw = Combat.redrawLimit(allies);
      return counts;
    }
    const before = summary(), m = allies.find(function (a) { return a.key === memberKey; });
    m.essences = m.essences.concat(e);
    return { before: before, after: summary(), cards: EssUp.cards(e) };
  },
  // ---- 합치기 (구현 51번, essences.md "합쳐서 강화"): 보유 칸의 정수를 같은 정수에 합치면 그쪽이 +1, 합친 정수는 사라진다 ----
  // 몬스터 정수·최대 단계는 안 된다. 대상 = [{ m: 대원(장착) 또는 null(보유 칸), e: 정수, i: 보유 칸 번호 }] (장착 중인 쪽이 먼저)
  mergeTargets: function (p, invIdx) {
    const src = p.inv[invIdx], out = [];
    if (!src || !EssUp.can(src.key)) return out;
    p.members.forEach(function (m) { m.essences.forEach(function (e) { if (e.key === src.key && EssUp.room(e)) out.push({ m: m, e: e }); }); });
    p.inv.forEach(function (e, i) { if (i !== invIdx && e.key === src.key && EssUp.room(e)) out.push({ m: null, e: e, i: i }); });
    return out;
  },
  // invIdx 정수를 j번 대상에 합친다. 강화된 정수 또는 null
  merge: function (p, invIdx, j) {
    const t = Party.mergeTargets(p, invIdx)[j], src = p.inv[invIdx];
    if (!t) return null;
    EssUp.upgrade(t.e, t.m);
    p.inv.splice(p.inv.indexOf(src), 1);
    return t.e;
  },
  // ---- 방출 (구현 51번, town.md "대원 방출"): 무료. 장착한 정수는 함께 사라지고 장비는 보유 칸으로. 마지막 1명은 안 된다 ----
  release: function (p, key) {
    if (p.members.length <= 1) return null;
    return Party.kill(p, key);
  },
  // 보유 정수 버리기 (장착한 정수는 버릴 수 없다)
  discard: function (p, invIdx) {
    if (!p.inv[invIdx]) return false;
    p.inv.splice(invIdx, 1);
    return true;
  },

  // 전투에 넘길 아군 재료 (칸 = members 순서). 장비의 ATK·DEF·MAG를 더하고(체력은 이미 maxHp에), 장비 카드용 키 목록
  battleAllies: function (p) {
    return p.members.map(function (m) {
      const g = Gear.total(m);
      return { key: m.key, name: m.name, hp: m.hp, maxHp: m.maxHp, atk: m.atk + g.atk, def: m.def + g.def, mag: m.mag + g.mag, essences: m.essences, gear: Gear.worn(m), marks: m.marks || [], epi: Epithet.keyOf(m.title), lv: Level.of(m), seat: m.seat || 0 };
    });
  },
  // 전투가 끝나면 체력을 그대로 가져온다 (자동 회복 없음). 쓰러진 대원은 사망. 돌려주는 값: 죽은 대원 목록
  afterBattle: function (p, st) {
    const dead = [];
    st.allies.forEach(function (u) {
      const m = Party.member(p, u.key);
      if (!m) return;
      m.hp = Math.max(0, u.hp);
      if (m.hp <= 0) dead.push(Party.kill(p, m.key));
    });
    return dead;
  },
};
