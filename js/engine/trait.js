// 정수 특성 규칙 (구현 20번~, content/essences.md, essences-list-*.md). 화면을 모른다. 데이터는 data/game_essences.js의 trait.
// 전투 유닛의 u.traits = 장착한 정수 특성을 합친 것 (state.js makeUnit). 최대 체력 특성은 장착할 때 대원에게 더한다 (party.js).
const Trait = {
  // 정수 목록 → 합친 특성 { 값 이름: 값 } (숫자는 더하고, 묶음은 키마다 더한다)
  of: function (essences) {
    const t = {};
    (essences || []).forEach(function (e) {
      const d = GAME_ESSENCES[typeof e === "string" ? e : e.key];
      if (!d || !d.trait) return;
      Object.keys(d.trait).forEach(function (k) {
        if (k === "name" || k === "desc") return;
        const v = d.trait[k];
        if (typeof v === "number") t[k] = (t[k] || 0) + v;
        else if (k === "statusPlus") { t[k] = Object.assign({}, t[k]); Object.keys(v).forEach(function (s) { t[k][s] = (t[k][s] || 0) + v[s]; }); }
        else t[k] = v;
      });
    });
    return t;
  },
  get: function (u) { return (u && u.traits) || {}; },

  // 녹슨 방패: 아군 턴 시작에 남는 방어막
  shieldLeft: function (u) { const k = Trait.get(u).keepShield; return k ? Math.floor(u.shield * k) : 0; },
  // 피해 % (Fx.pct): 실체 없음(받는 물리 피해), 힘 모으기(비용 40 이상 공격 카드)
  dmgPct: function (src, t, f, card) {
    let p = 0;
    if (t && (!f || f.kind !== "mag")) p += Trait.get(t).physIn || 0;
    const big = Trait.get(src).bigHit, d = card && GAME_CARDS[card.id];
    if (big && d && d.type === "attack" && d.cost >= big.cost) p += big.dmgOut;
    return p;
  },
  // 방어막·회복 % (Fx.pct): 망자의 축복 (자신이 아닌 아군에게)
  supportPct: function (src, t) {
    const n = Trait.get(src).otherSupport;
    return n && t && t !== src && t.side === src.side ? n : 0;
  },
  // 저주 손길: 거는 상태의 지속 +n
  statusPlus: function (src, key) { const s = Trait.get(src).statusPlus; return (s && s[key]) || 0; },
  // 상태를 건 뒤 (Status.apply): 불붙은 화살촉이면 대상의 화상에 추가 피해를 적어 둔다 (더 큰 값만)
  onApply: function (src, u, key) {
    const b = Trait.get(src).burnBonus;
    if (key === "burn" && b) u.burnExtra = Math.max(u.burnExtra || 0, Math.floor((src[b.stat] || 0) * b.k));
  },
  // 이 유닛이 효과 피해로 상대를 쓰러뜨렸을 때: 포식(회복), 허기(이번 턴 처치하면 뽑기)
  onKill: function (st, owner) {
    owner.killsTurn = (owner.killsTurn || 0) + 1;
    const k = Trait.get(owner).killHeal;
    if (k) Fx.heal(st, owner, Math.floor(owner.maxHp * k));
    if (owner.killDraw) { const n = owner.killDraw; owner.killDraw = 0; Piles.draw(st, n); }
  },
  // 아군 턴 끝: 이번 턴에만 쓰는 표시를 지운다 (숨 고르기 잠금, 처치 수, 허기)
  turnEnd: function (st) {
    st.allies.forEach(function (u) { u.locked = false; u.killsTurn = 0; u.killDraw = 0; });
  },
};
