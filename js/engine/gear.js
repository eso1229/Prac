// 장비 규칙 (구현 36번, content/equipment.md). 화면을 모른다. 데이터는 data/game_equipment.js
// 파티: p.gear = [보유 장비 { key, lv }] (최대 30). 대원: m.gear = { weapon, head, body, legs: { key, lv } | 없음 }
// 장비는 귀속이 아니다: 비전투 중 언제든 착용·벗기·다른 대원에게 옮기기. 최대 체력 변경 시 남은 체력 비율을 유지한다
const Gear = {
  data: function (key) { return GAME_EQUIPMENT[key] || null; },
  // 옛 저장(장비 없음)도 쓸 수 있게 빈 칸을 만든다
  fix: function (p) {
    if (!p.gear) p.gear = [];
    p.members.forEach(function (m) { if (!m.gear) m.gear = {}; });
    return p;
  },
  slotOf: function (m, slot) { return (m.gear && m.gear[slot]) || null; },
  // 장비 하나가 주는 스탯 (강화 1번마다 +15%, 2막부터 얻은 장비 ×1.25, 반올림).
  // 강화했는데 반올림 때문에 그대로면, 다음 값에 가장 가까운 스탯을 1 올린다 (낮은 스탯 장비도 강화할 때마다 좋아지게)
  stats: function (item) {
    const d = Gear.data(item.key), out = {}, am = (item.act && GEAR_CONFIG.actMul[item.act]) || 1;
    if (!d) return out;
    const ks = Object.keys(d.stats || {}), raw = function (s, lv) { return d.stats[s] * (100 + GEAR_CONFIG.upPct * lv) * am / 100; };
    ks.forEach(function (s) { out[s] = Math.round(raw(s, 0)); });
    for (let lv = 1; lv <= (item.lv || 0) && ks.length; lv++) {
      let up = false;
      ks.forEach(function (s) { const v = Math.round(raw(s, lv)); if (v > out[s]) { out[s] = v; up = true; } });
      if (!up) out[ks.reduce(function (a, b) { return raw(b, lv) - out[b] > raw(a, lv) - out[a] ? b : a; })]++;
    }
    return out;
  },
  // 장비 목록 → 합친 특수효과 { 효과 이름: 값 } (3강이면 up3를 덮어쓴다). 전투 유닛의 u.gfx (js/engine/gearfx.js)
  fxOf: function (items) {
    const t = {};
    (items || []).forEach(function (it) {
      const d = Gear.data(typeof it === "string" ? it : it.key);
      if (!d) return;
      Object.assign(t, d.fx || {}, (it.lv || 0) >= GEAR_CONFIG.upMax ? d.up3 || {} : {});
    });
    return t;
  },
  // 대원이 착용한 장비 스탯 합 { hp, atk, def, mag }
  total: function (m) {
    const t = { hp: 0, atk: 0, def: 0, mag: 0 };
    GEAR_CONFIG.slots.forEach(function (s) {
      const it = Gear.slotOf(m, s);
      if (!it) return;
      const st = Gear.stats(it);
      Object.keys(st).forEach(function (k) { t[k] = (t[k] || 0) + st[k]; });
    });
    return t;
  },
  // 착용한 장비 목록 [{ key, lv }] (전투로 넘긴다: 카드·특수효과)
  worn: function (m) { return GEAR_CONFIG.slots.map(function (s) { return Gear.slotOf(m, s); }).filter(Boolean).map(function (it) { return { key: it.key, lv: it.lv || 0 }; }); },
  price: function (key) { const d = Gear.data(key); return d ? (d.price || GEAR_CONFIG.price[d.grade]) : 0; },
  sellPrice: function (item) { return Math.floor(Gear.price(item.key) * GEAR_CONFIG.sellPct / 100); },
  invFull: function (p) { return Gear.fix(p).gear.length >= GEAR_CONFIG.invMax; },

  // 보유 칸에 넣기. 가득 차면 false (팔거나 버려서 비운다)
  gain: function (p, key, lv, act, replace) {
    if (!Gear.data(key)) return false;
    if (replace === undefined ? Gear.invFull(p) : !Number.isInteger(replace) || !p.gear[replace]) return false;
    const it = { key: key, lv: lv || 0 };
    if (act && GEAR_CONFIG.actMul[act]) it.act = act;
    if (replace === undefined) p.gear.push(it); else p.gear[replace] = it;
    return true;
  },
  // 공용 장비 1개 고르기: 등급 확률표 w로 등급을 정하고 그 등급에서 무작위. rng = Rng 상태
  rollCommon: function (rng, w) {
    let r = Rng.next(rng) * w.reduce(function (a, b) { return a + b; }, 0), gi = 0;
    while (gi < w.length - 1 && r >= w[gi]) { r -= w[gi]; gi++; }
    const order = ["common", "rare", "epic", "legend"];
    const l = GEAR_GROUPS.common.filter(function (k) { return GAME_EQUIPMENT[k].grade === order[gi]; });
    return l.length ? Rng.pick(rng, l) : null;
  },
  // 체력 스탯 반영: sign +1 착용, -1 해제
  hpChange: function (m, item, sign) {
    let n = Gear.stats(item).hp || 0;
    const fx = (Gear.data(item.key) || {}).fx || {}, k = (fx.hpPct || 0) + (fx.hpEss || 0) * (m.essences || []).length; // 느린 박동 (언 심장): 낄 때의 최대 체력에 비례. 늘린 만큼을 적어 두었다가 벗을 때 뺀다
    if (k && sign > 0) { item.hpAdd = Math.floor((m.maxHp + n) * k + 1e-9); n += item.hpAdd; }
    if (sign < 0) { n += item.hpAdd || 0; delete item.hpAdd; }
    if (!n) return;
    // 정수 반올림 오차를 다음 교체에 누적하지 않는다. 전투·치료·성장으로 값이 달라지면
    // 그때의 체력이 새 기준이다. 장비를 옮겨도 비율은 각 대원에게 남는다.
    const prior = m.gearHp;
    const base = prior && prior.shown === m.hp && prior.limit === m.maxHp
      ? prior : { hp: m.hp, max: m.maxHp };
    m.maxHp += sign * n;
    const scaled = base.hp * m.maxHp;
    m.hp = base.hp > 0 ? Math.max(1, Math.round(scaled / base.max)) : 0;
    if (scaled === m.hp * base.max) delete m.gearHp;
    else m.gearHp = { hp: base.hp, max: base.max, shown: m.hp, limit: m.maxHp };
  },
  // 보유 장비를 대원에게 착용. 그 칸에 끼던 장비는 보유 칸의 같은 자리로 (맞바꾸기). 성공하면 true
  equip: function (p, memberKey, invIdx) {
    const m = Party.member(Gear.fix(p), memberKey), it = p.gear[invIdx];
    if (!m || !it || !Gear.data(it.key)) return false;
    const slot = Gear.data(it.key).slot, old = Gear.slotOf(m, slot);
    p.gear.splice(invIdx, 1);
    if (old) { Gear.hpChange(m, old, -1); p.gear.splice(invIdx, 0, old); }
    m.gear[slot] = it;
    Gear.hpChange(m, it, 1);
    return true;
  },
  // 벗기: 보유 칸으로. 보유 칸이 가득 차면 false
  unequip: function (p, memberKey, slot) {
    const m = Party.member(Gear.fix(p), memberKey), it = m && Gear.slotOf(m, slot);
    if (!it || Gear.invFull(p)) return false;
    Gear.hpChange(m, it, -1);
    delete m.gear[slot];
    p.gear.push(it);
    return true;
  },
  // 다른 대원에게 옮기기: 받는 대원이 그 칸에 끼던 장비와 맞바꾼다
  move: function (p, fromKey, slot, toKey) {
    const a = Party.member(Gear.fix(p), fromKey), b = Party.member(p, toKey), it = a && Gear.slotOf(a, slot);
    if (!it || !b || a === b) return false;
    const other = Gear.slotOf(b, slot);
    Gear.hpChange(a, it, -1);
    if (other) Gear.hpChange(b, other, -1);
    delete a.gear[slot];
    if (other) { a.gear[slot] = other; Gear.hpChange(a, other, 1); }
    b.gear[slot] = it;
    Gear.hpChange(b, it, 1);
    return true;
  },
  // 보유 장비 팔기: 판매가를 돌려준다 (골드는 부르는 쪽이 더한다). 없으면 0
  sell: function (p, invIdx) {
    const it = Gear.fix(p).gear[invIdx];
    if (!it) return 0;
    p.gear.splice(invIdx, 1);
    return Gear.sellPrice(it);
  },
  discard: function (p, invIdx) { if (!Gear.fix(p).gear[invIdx]) return false; p.gear.splice(invIdx, 1); return true; },
  // 강화 +1 (최대 3). m = 착용한 대원(체력 스탯 차이를 반영), 보유 칸이면 없음. 성공하면 true
  upgrade: function (item, m) {
    if (!item || (item.lv || 0) >= GEAR_CONFIG.upMax) return false;
    if (m) Gear.hpChange(m, item, -1);
    item.lv = (item.lv || 0) + 1;
    if (m) Gear.hpChange(m, item, 1);
    return true;
  },
  // 사망: 그 대원의 장비는 보유 칸으로 (한도를 넘어도 들어온다. 그동안 새 장비를 얻을 수 없다)
  dropAll: function (p, m) {
    Gear.fix(p);
    GEAR_CONFIG.slots.forEach(function (s) { const it = Gear.slotOf(m, s); if (it) { delete it.hpAdd; p.gear.push(it); } });
    m.gear = {};
  },
};
