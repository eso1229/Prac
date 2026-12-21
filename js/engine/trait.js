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
        else if (k === "statusStat" || k === "vs") { // 상태마다 묶음: 같은 상태면 계수·%를 더한다
          t[k] = Object.assign({}, t[k]);
          Object.keys(v).forEach(function (s) {
            const o = t[k][s], add = k === "vs" ? "dmgOut" : "k";
            t[k][s] = o ? Object.assign({}, o, { [add]: o[add] + v[s][add] }) : v[s];
          });
        }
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
    const foe = t && src && t.side !== src.side;
    const ex = Trait.get(src).execute; // 처형자
    if (ex && foe && t.hp / t.maxHp <= ex.below) p += ex.dmgOut;
    const gm = Trait.get(src).graveMark; // 묘혈 파기: 묘혈 칸에 선 적
    if (gm && foe && src.graveMark && t.pos <= src.graveMark && src.graveMark < t.pos + (t.size || 1)) p += gm.dmgOut;
    const s = Trait.get(src), atkCard = d && d.type === "attack";
    if (s.firstAttack && atkCard && !src.atkUsed) p += s.firstAttack; // 선제공격: 이번 턴 첫 공격 카드
    if (s.firstMag && atkCard && f && f.kind === "mag" && !src.magUsed) p += s.firstMag; // 마력 집중: 이번 턴 첫 마법 공격
    if (s.backRow && foe && src.pos >= s.backRow.from) p += s.backRow.dmgOut; // 원거리
    if (s.fullHp && foe && t.hp >= t.maxHp) p += s.fullHp; // 도둑의 첫 일격
    if (t && Trait.get(t).tauntGuard && Status.has(t, "taunt")) p += Trait.get(t).tauntGuard; // 버팀목
    if (t && Trait.get(t).regenGuard && Status.has(t, "regen")) p += Trait.get(t).regenGuard; // 큰 몸집: 재생 중 받는 피해
    if (s.vs && foe) Object.keys(s.vs).forEach(function (k) { if ((t.status[k] || 0) >= s.vs[k].at) p += s.vs[k].dmgOut; }); // 불의 수행·얼음 사냥·내려치기
    return p;
  },
  // 회복 % (약초 지식)
  healPct: function (src) { return Trait.get(src).healOut || 0; },
  // 카드를 다 쓴 뒤 (Piles.finishPlay): 이번 턴 첫 공격·첫 마법 공격을 썼다고 적는다
  afterCard: function (owner, c) {
    const d = GAME_CARDS[c.id];
    if (!owner || d.type !== "attack") return;
    owner.atkUsed = true;
    if (d.fx.some(function (f) { return f.op === "dmg" && f.kind === "mag"; })) owner.magUsed = true;
  },
  // 파티 대원 목록에서 정수 특성 값 중 가장 높은 것 (전투 뒤 돌보기, 요리사 야영지). members = [{ hp, essences }]
  best: function (members, key) {
    let v = 0;
    members.forEach(function (m) {
      if (m.hp <= 0) return;
      (m.essences || []).forEach(function (e) { const d = GAME_ESSENCES[typeof e === "string" ? e : e.key]; if (d && d.trait && d.trait[key] > v) v = d.trait[key]; });
    });
    return v;
  },
  // 행동력이 0이 되면 (카드·끌어내기 비용을 낸 뒤): 마지막 불씨 (전투당 1번)
  checkEmber: function (st) {
    if (st.ap !== 0) return;
    const u = BattleState.living(st, "ally").find(function (a) { return Trait.get(a).lastEmber && !a.emberUsed; });
    if (!u) return;
    u.emberUsed = true;
    st.ap = Math.min(st.apMax, Trait.get(u).lastEmber);
    Events.emit(st, "ember", { unit: u.uid, ap: st.ap });
    Events.emit(st, "ap", { from: 0, to: st.ap, gain: st.ap, fx: true });
  },
  // 고행: 아군 턴 시작에 (받기 전) 행동력이 at 이하이면 +ap
  lowApBonus: function (st) {
    let n = 0;
    BattleState.living(st, "ally").forEach(function (u) { const l = Trait.get(u).lowAp; if (l && st.ap <= l.at) { n += l.ap; Events.emit(st, "low_ap", { unit: u.uid, ap: l.ap }); } });
    return n;
  },
  // 든든한 등: 짐꾼이 살아 있으면 탈진·좌절 지속 -n
  fatigueCut: function (st) {
    return BattleState.living(st, "ally").reduce(function (n, u) { return Math.max(n, Trait.get(u).sturdyBack || 0); }, 0);
  },
  // 수문장의 의지: 방어막이 있는 동안 반격 배율
  counterMul: function (u) { const m = Trait.get(u).counterShield; return m && u.shield > 0 ? m : 1; },
  // 상태의 최대 스택 (강령: 뼈 하수인 4)
  statusMax: function (u, key) { const b = Trait.get(u).bone; return key === "boneMinion" && b ? b.max : 0; },

  // ---- 타종 (조종의 정수): 이 대원의 카드를 쓸 때마다 +1 (장송 제외), 최대 max. u.toll ----
  onPlay: function (st, c, owner) {
    if (Trait.get(owner).toll && !GAME_CARDS[c.id].noToll) Trait.setToll(st, owner, (owner.toll || 0) + 1);
  },
  setToll: function (st, u, v) {
    const t = Trait.get(u).toll, max = t ? t.max : 7;
    v = Math.max(0, Math.min(max, v));
    if ((u.toll || 0) === v) return;
    u.toll = v;
    Events.emit(st, "gimmick", { unit: u.uid, key: "toll", value: v });
  },
  // ---- 묘혈 파기 (묘혈의 정수): 아군 턴 시작에 적이 있는 칸 하나(무작위). u.graveMark = 적 칸 번호 ----
  allyTurnStart: function (st) {
    BattleState.living(st, "ally").forEach(function (u) {
      if (!Trait.get(u).graveMark) return;
      const slots = [];
      BattleState.living(st, "enemy").forEach(function (e) { for (let i = 0; i < (e.size || 1); i++) slots.push(e.pos + i); });
      if (slots.length) Trait.markGrave(st, u, Rng.pick(st.rng, slots));
    });
  },
  markGrave: function (st, u, pos) {
    u.graveMark = pos;
    Events.emit(st, "ally_grave", { unit: u.uid, pos: pos });
  },
  // 칸 위에 보일 정수 수치 (타종)
  gauges: function (u) { const t = Trait.get(u).toll; return t ? [{ key: "toll", value: u.toll || 0, max: t.max }] : []; },
  // 방어막·회복 % (Fx.pct): 망자의 축복 (자신이 아닌 아군에게)
  supportPct: function (src, t) {
    const n = Trait.get(src).otherSupport;
    return n && t && t !== src && t.side === src.side ? n : 0;
  },
  // 저주 손길: 거는 상태의 지속 +n
  statusPlus: function (src, key) {
    const s = Trait.get(src).statusPlus, m = Trait.get(src).statusStat, x = m && m[key]; // 독샘: 스탯 × k
    const bp = Trait.get(src).buffPlus, d = GAME_STATUS[key]; // 북소리: 아군에게 거는 버프 지속 +n (스택형 제외)
    return ((s && s[key]) || 0) + (x ? Math.floor((src[x.stat] || 0) * x.k) : 0) + (bp && src.side === "ally" && d && d.type === "buff" && (d.stack === "turns" || d.stack === "longer") ? bp : 0);
  },
  // ---- 다음 카드 강화 (날 갈기·갑옷 손질): u.nextBuff = { attack | defense: % } 이번 턴 그 대원이 다음에 쓰는 그 종류 카드 ----
  nextBuff: function (st, owner, t, type, pct) {
    if (!t || t.hp <= 0) return;
    t.nextBuff = Object.assign({}, t.nextBuff);
    t.nextBuff[type] = (t.nextBuff[type] || 0) + pct;
    Events.emit(st, "next_buff", { unit: t.uid, kind: type, pct: t.nextBuff[type] });
    const n = Trait.get(owner).smithDraw; // 손질: 다른 아군을 강화하면 뽑기 (턴당 1번)
    if (n && t !== owner && !owner.smithUsed) { owner.smithUsed = true; Piles.draw(st, n); }
  },
  // 카드를 쓸 때: 그 종류의 강화가 있으면 카드가 받는다 (c.boost, 카드가 끝나면 지운다)
  takeBoost: function (owner, c) {
    const type = GAME_CARDS[c.id].type, b = owner && owner.nextBuff && owner.nextBuff[type];
    delete c.boost;
    if (b) { c.boost = b; delete owner.nextBuff[type]; }
  },
  // 카드 강화 %: 공격 카드는 피해, 방어 카드는 방어막. 쓰는 중이면 카드가 받은 값, 손패에서는 주인의 강화 (카드 글·미리보기)
  cardBoost: function (src, card, kind) {
    const d = card && GAME_CARDS[card.id];
    if (!d || kind !== (d.type === "attack" ? "dmg" : d.type === "defense" ? "shield" : "")) return 0;
    if (card.boost !== undefined) return card.boost;
    return (src && src.nextBuff && src.nextBuff[d.type]) || 0;
  },
  // 묵언: 아군 턴 끝에 이번 턴 쓴 카드가 max장 이하면 비축 (묵언 수도자마다)
  quietCheck: function (st) {
    BattleState.living(st, "ally").forEach(function (u) {
      const q = Trait.get(u).quiet;
      if (!q || (st.turnPlays || 0) > q.max) return;
      st.reserve = (st.reserve || 0) + q.reserve;
      Events.emit(st, "reserve", { gain: q.reserve, total: st.reserve, unit: u.uid });
    });
  },
  // 이 유닛이 공격(카드 피해)을 한 뒤 대상마다: 대전(마법 공격 → 감전), 도체(감전 걸린 적 → 감전 +n, 턴당). had = 맞기 전에 감전이 있었나
  afterHit: function (st, owner, t, f, had) {
    const s = Trait.get(owner);
    if (!t || t.hp <= 0 || t.side === owner.side) return;
    if (s.magShock && f.kind === "mag") Status.apply(st, t, "shock", s.magShock, owner);
    if (s.conduct && had && (owner.conductN || 0) < s.conduct.perTurn) { owner.conductN = (owner.conductN || 0) + 1; Status.apply(st, t, "shock", s.conduct.n, owner); }
  },
  // 상태를 건 뒤 (Status.apply): 불붙은 화살촉이면 대상의 화상에 추가 피해를 적어 둔다 (더 큰 값만)
  onApply: function (src, u, key) {
    const b = Trait.get(src).burnBonus;
    if (key === "burn" && b) u.burnExtra = Math.max(u.burnExtra || 0, Math.floor((src[b.stat] || 0) * b.k));
    if (key === "freeze" && Trait.get(src).freezeHold) u.freezeHold = true; // 혹한: 그 적의 다음 턴 끝에 빙결이 줄지 않는다
    const r = Trait.get(src).regenRate; // 깊은 재생: 더 큰 비율만
    if (key === "regen" && r) u.regenRate = Math.max(u.regenRate || 0, r);
  },
  // 이 유닛이 효과 피해로 상대를 쓰러뜨렸을 때: 포식(회복), 허기(이번 턴 처치하면 뽑기)
  onKill: function (st, owner) {
    owner.killsTurn = (owner.killsTurn || 0) + 1;
    const g = Trait.get(owner).killGold; // 도둑: 그 전투 골드
    if (g) { st.gold = (st.gold || 0) + g; Events.emit(st, "gold", { unit: owner.uid, gain: g, total: st.gold }); }
    const k = Trait.get(owner).killHeal;
    if (k) Fx.heal(st, owner, Math.floor(owner.maxHp * k));
    if (owner.killDraw) { const n = owner.killDraw; owner.killDraw = 0; Piles.draw(st, n); }
  },
  // 아군 턴 끝: 이번 턴에만 쓰는 표시를 지운다 (숨 고르기 잠금, 처치 수, 허기)
  turnEnd: function (st) {
    st.allies.forEach(function (u) { u.locked = false; u.killsTurn = 0; u.killDraw = 0; u.atkUsed = false; u.magUsed = false; u.conductN = 0; u.costCut = null; u.nextBuff = null; u.smithUsed = false; });
  },
};
