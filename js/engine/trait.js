// 정수 특성 규칙 (구현 20번~, content/essences.md, essences-list-*.md). 화면을 모른다. 데이터는 data/game_essences.js의 trait.
// 전투 유닛의 u.traits = 장착한 정수 특성을 합친 것 (state.js makeUnit). 최대 체력 특성은 장착할 때 대원에게 더한다 (party.js).
const Trait = {
  // 정수 목록 → 합친 특성 { 값 이름: 값 } (숫자는 더하고, 묶음은 키마다 더한다)
  // epi = 수식어 키 (epithet.js): 같은 이름의 특성이면 정수 특성에 더한다
  of: function (essences, epi) {
    const t = {};
    (essences || []).map(EssUp.trait).concat(epi ? [Epithet.trait(epi)] : []).forEach(function (tr) { // EssUp.trait = 강화 반영
      if (!tr) return;
      Object.keys(tr).forEach(function (k) {
        if (k === "name" || k === "desc" || k === "mods") return;
        const v = tr[k];
        if (typeof v === "number") t[k] = (t[k] || 0) + v;
        else if (k === "perEss") t[k] = Object.assign({}, t[k], v); // 마부(ap)와 이야기꾼(hand)을 함께 끼울 수 있다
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
  fire: function (st, u, key) { Events.emit(st, "trait_fx", { unit: u.uid, fx: key }); }, // 특성이 발동했다 (화면이 이름을 띄운다, 규칙은 바뀌지 않는다)

  // 녹슨 방패: 아군 턴 시작에 남는 방어막
  shieldLeft: function (u, extra) { const k = Math.min(1, (Trait.get(u).keepShield || 0) + (extra || 0)); return k ? Math.floor(u.shield * k) : 0; }, // extra = 빗장 걸린 문짝 (합연산, 최대 100%)
  // 피해 % (Fx.pct): 실체 없음(받는 물리 피해), 힘 모으기(비용 40 이상 공격 카드)
  dmgPct: function (src, t, f, card) {
    let p = 0;
    if (t && (!f || f.kind !== "mag")) p += Trait.get(t).physIn || 0;
    const big = Trait.get(src).bigHit, d = card && GAME_CARDS[card.id];
    if (big && d && d.type === "attack" && d.cost >= big.cost) p += big.dmgOut;
    const foe = t && src && t.side !== src.side;
    const br = t && Trait.get(t).bearer; // 짐 지기 (혼주의 정수): 내 디버프 1종당 받는 피해 -per% (최대 max)
    if (br) p -= Math.min(br.max, br.per * Status.debuffs(t).length);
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
    if (s.lowHp && (foe || !t) && src.hp / src.maxHp <= s.lowHp.below) p += s.lowHp.dmgOut; // 피의 갈망 (카드 글에도)
    if (s.perDebuff && foe) p += s.perDebuff * Status.debuffs(t).length; // 약점 추적
    if (s.duel && foe && src.duelT === t.uid) p += s.duel.per * Math.min(s.duel.max, src.duelN || 0); // 일대일
    if (foe && src.aura) p += src.aura; // 쇠약 (Trait.aura가 계산 직전에 적어 둔다)
    const sm = Trait.get(src).sunMoon; // 균형 (일월의 정수): 적 2명 이상에게 피해를 주는 카드
    if (sm && card && card.multi && foe) p += sm;
    const ve = Trait.get(src).verdictEss; // 판결 (판결의 정수)
    if (ve && foe) p += ve.per * (src.verdictN || 0);
    const pd = Trait.get(src).podium; // 지휘대 (지휘의 정수): 1열이면 공격 카드 피해
    if (pd && foe && src.pos === 1 && d && d.type === "attack") p += pd.front;
    const ba = t && Trait.get(t).bondAlly; // 결속 (결속의 정수): 다른 아군 1명당 받는 피해 감소
    if (ba) p -= ba.per * Math.min(ba.max, t.allyN || 0);
    if (s.gapHit && foe && !(t.shield > 0)) p += s.gapHit; // 빈틈 노리기 (석궁의 정수)
    p += Trait3.dmgPct(src, t, card); // 3막 정수
    p += Trait4.dmgPct(src, t); // 4막 정수
    if (s.vs && foe) Object.keys(s.vs).forEach(function (k) { if ((t.status[k] || 0) >= s.vs[k].at) p += s.vs[k].dmgOut; }); // 불의 수행·얼음 사냥·내려치기
    return p;
  },
  // 회복 % (약초 지식)
  healPct: function (src) { return Trait.get(src).healOut || 0; },
  // 받는 회복 % (피의 갈망: 체력 비율이 below 이하)
  healIn: function (u) { const l = Trait.get(u).lowHp; return l && u.maxHp && u.hp / u.maxHp <= l.below ? l.healIn : 0; },
  // ---- 쇠약 (저주 직조사): 직조사가 살아 있으면 디버프 2종 이상인 적이 주는 피해 -% (u.aura, 피해 계산 직전에 적는다) ----
  aura: function (st, u) {
    if (!u) return;
    u.aura = 0;
    if (u.side === "enemy") u.aura = Trait3.breath(st, u); // 얇은 숨 (마지막 숨의 정수). 쇠약과는 더해진다
    const base = u.aura;
    if (u.side !== "enemy" || Status.debuffs(u).length < 2) return;
    BattleState.living(st, "ally").forEach(function (a) { const w = Trait.get(a).weakAura; if (w && base + w < u.aura) u.aura = base + w; });
  },
  // ---- 일대일 (결투사): u.duelT = 상대 uid, u.duelN = 그 적을 연달아 공격한 횟수 (최대 max). 다음 공격은 +per × duelN% ----
  duelStep: function (owner, tl) {
    const d = Trait.get(owner).duel, foes = tl.filter(function (t) { return t.side !== owner.side; });
    if (!d || !foes.length) return;
    if (foes.some(function (t) { return t.uid === owner.duelT; })) owner.duelN = Math.min(d.max, (owner.duelN || 0) + 1);
    else { owner.duelT = foes[0].uid; owner.duelN = 1; }
  },
  duelMark: function (st, owner, t) {
    const d = Trait.get(owner).duel;
    if (!d || t.side === owner.side) return;
    if (owner.duelT === t.uid) owner.duelN = Math.min(d.max, (owner.duelN || 0) + 1);
    else { owner.duelT = t.uid; owner.duelN = 1; }
    Events.emit(st, "duel", { unit: owner.uid, target: t.uid, n: owner.duelN });
  },
  duelFull: function (owner, t) { const d = Trait.get(owner).duel; return !!(d && t && owner.duelT === t.uid && (owner.duelN || 0) >= d.max); },
  // ---- 다음 수 (전술가): 턴 끝 남은 행동력 per마다 다음 턴 손패 +1 (최대 max, 전술가 중 가장 큰 값) ----
  handPlus: function (st) {
    let n = 0;
    BattleState.living(st, "ally").forEach(function (u) { const h = Trait.get(u).handPlus; if (h) n = Math.max(n, Math.min(h.max, Math.floor(st.ap / h.per))); });
    st.handBonus = n;
    if (n) Events.emit(st, "hand_plus", { n: n });
  },
  // ---- 별의 주기 (점성술사): every번째 아군 턴마다 행동력 +ap. u.starBase = 세기 시작한 턴 ----
  starBonus: function (st) {
    let n = 0;
    BattleState.living(st, "ally").forEach(function (u) {
      const s = Trait.get(u).starCycle;
      if (s && st.turn > (u.starBase || 0) && (st.turn - (u.starBase || 0)) % s.every === 0) { n += s.ap; Events.emit(st, "star", { unit: u.uid, ap: s.ap }); }
    });
    return n;
  },
  starNow: function (st, u) {
    const s = Trait.get(u).starCycle;
    if (!s) return;
    u.starBase = st.turn;
    Events.emit(st, "star", { unit: u.uid, ap: s.ap });
    Fx.addAp(st, s.ap);
  },
  // ---- 레전더리 (구현 35번) ----
  sumLiving: function (st, key) { return BattleState.living(st, "ally").reduce(function (n, u) { return n + (Trait.get(u)[key] || 0); }, 0); },
  apPlus: function (st) { return Trait.sumLiving(st, "apPlus") + Trait.perEss(st, "ap"); }, // 지휘 (옛 기사단장), 가득 실은 마차 (마부)
  handSize: function (st) { return Trait.sumLiving(st, "handSize") + Trait.perEss(st, "hand"); }, // 예견 (재의 예언자), 긴 이야기 (이야기꾼)
  // 장착한 정수 per개마다 +n (key = ap / hand)
  perEss: function (st, key) {
    return BattleState.living(st, "ally").reduce(function (a, u) { const p = (Trait.get(u).perEss || {})[key]; return a + (p ? Math.floor((u.ess || []).length / p.per) * p.n : 0); }, 0);
  },
  // 빌린 시간 (시간 도둑): 행동력 빚 최대 (살아 있는 도둑 중 가장 큰 값)
  debt: function (st) { return BattleState.living(st, "ally").reduce(function (n, u) { return Math.max(n, Trait.get(u).debt || 0); }, 0); },
  debtCheck: function (st) {
    if (st.ap >= 0) return;
    const u = BattleState.living(st, "ally").find(function (a) { return Trait.get(a).debt; }) || BattleState.living(st, "ally")[0];
    Events.emit(st, "debt", { unit: u ? u.uid : null, n: -st.ap });
    if (u) { Status.apply(st, u, "exhaust", 1, u); GearFx3.paid(st, u); }
  },
  // 대속 (대속의 성인): 쓰러질 아군 t 대신 희생할 성인 (다른 아군, 전투당 max번, 체력이 희생량보다 많을 때)
  atoner: function (st, t) {
    if (t.side !== "ally") return null;
    return BattleState.living(st, "ally").find(function (u) {
      const a = Trait.get(u).atone;
      return a && u !== t && (u.atoneN || 0) < a.max && u.hp > Math.floor(u.maxHp * a.k);
    }) || null;
  },
  atone: function (st, u, t) {
    const n = Math.floor(u.maxHp * Trait.get(u).atone.k);
    u.atoneN = (u.atoneN || 0) + 1;
    u.hp -= n;
    Events.emit(st, "atone", { unit: u.uid, target: t.uid, n: u.atoneN });
    Events.emit(st, "sacrifice", { unit: u.uid, amount: n, left: u.hp });
    Trait.afterSacrifice(st, u, n); // 대가 (늦은 혼서)
  },
  // 눈금 (측량사의 정수): 아군 턴 시작에 덱 맨 위 카드를 보고, 원하면 버린다 (0~1장 고르기)
  peekAsk: function (st) {
    if (st.over || st.pending || !st.deck.length || !BattleState.living(st, "ally").some(function (u) { return Trait.get(u).peekTop; })) return false;
    st.pending = { kind: "peek", n: 1, upTo: true, options: [st.deck[st.deck.length - 1].uid] };
    st.phase = "choose";
    Events.emit(st, "choose", { kind: "peek", n: 1, options: st.pending.options });
    return true;
  },
  // 희생한 뒤 (카드 희생·대속): 이번 전투 희생한 양을 적어 두고(늦은 참회), 대가(늦은 혼서)면 체력 비율이 가장 낮은 다른 아군을 회복
  afterSacrifice: function (st, u, n) {
    if (!(n > 0)) return;
    u.lastSacrificeTurn = st.turn;
    Trait4.onSacrifice(st, u); // 바친 살 (맨발의 정수)
    if (Trait.get(u).lashRage) { Trait.fire(st, u, "lashRage"); Status.apply(st, u, "rage", Trait.get(u).lashRage, u); } // 채찍의 기도 (광신의 정수)
    u.sacTotal = (u.sacTotal || 0) + n;
    const k = Trait.get(u).sacShare, o = k ? Mon.lowest(BattleState.living(st, u.side).filter(function (x) { return x !== u; })) : null;
    if (o) { Trait.fire(st, u, "sacShare"); Fx.heal(st, o, Fx.healIn(o, Math.floor(n * k))); }
  },
  // 카드가 효과·특성으로 버려질 때 (턴 끝 버림 제외): 꺼진 등불이면 무작위 적에게 마법 피해
  onDiscard: function (st, c) {
    const o = BattleState.unitById(st, c.owner), k = o && o.hp > 0 && Trait.get(o).lantern;
    const foes = k ? BattleState.living(st, "enemy") : [];
    if (!foes.length || st.over) return;
    const t = Rng.pick(st.rng, foes), n = Fx.calc(o, t, { op: "dmg", kind: "mag", stat: "mag", k: k });
    Events.emit(st, "lantern", { unit: o.uid, target: t.uid });
    if (n > 0) Combat.damage(st, o, t, n, "mag");
    if (t.hp <= 0) Trait.onKill(st, o);
    Combat.result(st);
  },
  // 전투 시작 (첫 손패 뒤): 앞선 발 (훔친 지도의 정수) = 첫 턴 손패에 임시 카드 '앞선 발'
  battleStart: function (st) {
    Trait3.battleStart(st); // 서리 껍질
    Trait4.battleStart(st); // 대원의 깃듦 (4막 정수)
    BattleState.living(st, "ally").forEach(function (u) { if (Trait.get(u).freeStep) Piles.makeTemp(st, u, "freeStep", 1); });
  },
  // ---- 기록 (기록관): 아군 턴을 끝낼 때 손패 n장을 골라 보존 (턴마다 한 번 묻는다). 물을 게 있으면 true ----
  keepAsk: function (st) {
    if (st.keepAsked) return false;
    st.keepAsked = true;
    const n = BattleState.living(st, "ally").reduce(function (m, u) { return Math.max(m, Trait.get(u).keepOne || 0); }, 0);
    const opts = st.hand.filter(function (c) { return !(c.retain || GAME_CARDS[c.id].retain); });
    if (!n || !opts.length) return false;
    st.pending = { kind: "keep", n: n, options: opts.map(function (c) { return c.uid; }) };
    st.phase = "choose";
    Events.emit(st, "choose", { kind: "keep", n: n, options: st.pending.options });
    return true;
  },
  // 카드를 다 쓴 뒤 (Piles.finishPlay): 이번 턴 첫 공격·첫 마법 공격을 썼다고 적는다
  afterCard: function (owner, c, st) {
    const d = GAME_CARDS[c.id];
    if (!owner || d.type !== "attack") return;
    GearFx.afterCard(owner, d, c); // 고요 (정적의 홀), 타종 보너스
    owner.atkUsed = true;
    if (st) Trait3.afterAttack(st); // 눈발 (눈보라의 정수)
    if (Trait.isMag(d)) owner.magUsed = true;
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
  // 든든한 등: 짐꾼이 살아 있으면 탈진·좌절 지속 -n (강화 ②: 골절도)
  fatigueCut: function (st, key) {
    return BattleState.living(st, "ally").reduce(function (n, u) { const t = Trait.get(u); return key === "fracture" && !t.sturdyFracture ? n : Math.max(n, t.sturdyBack || 0); }, 0);
  },
  // 수문장의 의지: 방어막이 있는 동안 반격 배율
  counterMul: function (u) { const m = Trait.get(u).counterShield; return m && u.shield > 0 ? m : 1; },
  // 상태의 최대 스택 (강령: 뼈 하수인 4)
  statusMax: function (u, key) { const b = Trait.get(u).bone; return key === "boneMinion" && b ? b.max : 0; },

  // ---- 타종 (조종의 정수): 이 대원의 카드를 쓸 때마다 +1 (장송 제외), 최대 max. u.toll ----
  onPlay: function (st, c, owner) {
    const am = Trait.get(owner).aftermath, d = GAME_CARDS[c.id];
    if (d.type === "skill") owner.skillTurn = st.turn; // 지휘대: 이번 턴 스킬을 썼다 // 여파 (재의 마도사): 원래 비용 cost 이상 마법 공격 카드
    if (am && d.type === "attack" && d.cost >= am.cost && Trait.isMag(d)) {
      Trait.fire(st, owner, "aftermath");
      st.reserve = (st.reserve || 0) + am.reserve;
      Events.emit(st, "reserve", { gain: am.reserve, total: st.reserve, unit: owner.uid, why: "aftermath" });
    }
    const rq = Trait.get(owner).requiem; // 진혼곡: 적 전원 카드 → 뽑기 (턴당 max번)
    if (rq && d.target === "enemyAll" && (owner.requiemN || 0) < rq.max) { owner.requiemN = (owner.requiemN || 0) + 1; Trait.fire(st, owner, "requiem"); Piles.draw(st, 1); }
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
    BattleState.living(st, "ally").forEach(function (u) { // 짐 지기 (혼주의 정수): 체력 비율이 가장 낮은 다른 아군의 디버프 1종을 내게
      if (!Trait.get(u).bearer) return;
      const o = Mon.lowest(BattleState.living(st, "ally").filter(function (x) { return x !== u && Status.movable(x).length; }));
      if (o) { Trait.fire(st, u, "bearer"); Status.moveOne(st, o, u); }
    });
    Trait3.allyTurnStart(st); // 덧입히기 (세공의 정수)
    Trait4.allyTurnStart(st); // 얼굴, 왕관 (4막 정수)
    Trait.peekAsk(st); // 눈금 (측량사의 정수)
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
  gauges: function (u) {
    const t = Trait.get(u).toll, v = Trait.get(u).verdictEss, out = [];
    if (t) out.push({ key: "toll", value: u.toll || 0, max: t.max });
    if (v) out.push({ key: "verdict", value: u.verdictN || 0, max: v.max }); // 판결 (판결의 정수)
    return GuestBond.gauges(u).concat(out, Trait3.gauges(u), Trait4.gauges(u), Trait5.gauges(u));
  },
  // 방어막·회복 % (Fx.pct): 망자의 축복 (자신이 아닌 아군에게)
  supportPct: function (src, t) {
    const n = Trait.get(src).otherSupport;
    return n && t && t !== src && t.side === src.side ? n : 0;
  },
  // 지휘대 (지휘의 정수): 2열이면 다른 아군에게 주는 방어막 +%
  podiumShield: function (src, t) {
    const pd = src && Trait.get(src).podium;
    return pd && src.pos === 2 && t && t !== src && t.side === src.side ? pd.mid : 0;
  },
  // 지휘대: 3·4열이면 매 턴 처음 쓰는 스킬 비용 -n
  podiumCut: function (st, o, d) {
    const pd = o && Trait.get(o).podium;
    return pd && o.pos >= 3 && d.type === "skill" && o.skillTurn !== st.turn ? pd.backCut : 0;
  },
  // 판결 (판결의 정수): 아군 카드가 제외될 때마다 +1 (쓰러진 대원의 카드는 이 함수를 부르지 않는다)
  onExile: function (st, c) {
    GearFx5.exile(st, c);
    GearFx2.onExile(st, c); // 봉인된 제의
    BattleState.living(st, "ally").forEach(function (u) {
      const v = Trait.get(u).verdictEss;
      if (!v || (u.verdictN || 0) >= v.max) return;
      u.verdictN = (u.verdictN || 0) + 1;
      Events.emit(st, "verdict", { unit: u.uid, n: u.verdictN });
    });
  },
  // 판결: 아군 턴을 끝낼 때 손패 1장을 골라 제외할 수 있다 (전투당 cut번, 안 골라도 된다). 물을 게 있으면 true
  exileAsk: function (st) {
    if (st.exileAsked) return false;
    st.exileAsked = true;
    const v = BattleState.living(st, "ally").map(function (u) { return Trait.get(u).verdictEss; }).find(Boolean);
    if (!v || (st.verdictCut || 0) >= v.cut || !st.hand.length) return false;
    st.pending = { kind: "vexile", n: 1, upTo: true, left: v.cut - (st.verdictCut || 0), options: st.hand.map(function (c) { return c.uid; }) };
    st.phase = "choose";
    Events.emit(st, "choose", { kind: "vexile", n: 1, options: st.pending.options });
    return true;
  },
  // 저주 손길: 거는 상태의 지속 +n
  statusPlus: function (src, key) {
    const s = Trait.get(src).statusPlus, m = Trait.get(src).statusStat, x = m && m[key]; // 독샘: 스탯 × k
    const bp = Trait.get(src).buffPlus, d = GAME_STATUS[key]; // 북소리: 아군에게 거는 버프 지속 +n (스택형 제외)
    return GearFx.statusPlus(src, key) + ((s && s[key]) || 0) + (x ? Math.floor((src[x.stat] || 0) * x.k) : 0) + (bp && src.side === "ally" && d && d.type === "buff" && (d.stack === "turns" || d.stack === "longer") ? bp : 0);
  },
  // ---- 다음 카드 강화 (날 갈기·갑옷 손질): u.nextBuff = { attack | defense: % } 이번 턴 그 대원이 다음에 쓰는 그 종류 카드 ----
  nextBuff: function (st, owner, t, type, pct) {
    if (!t || t.hp <= 0) return;
    t.nextBuff = Object.assign({}, t.nextBuff);
    t.nextBuff[type] = (t.nextBuff[type] || 0) + pct;
    Events.emit(st, "next_buff", { unit: t.uid, kind: type, pct: t.nextBuff[type] });
    const n = Trait.get(owner).smithDraw; // 손질: 다른 아군을 강화하면 뽑기 (턴당 1번, 강화 ② 2번)
    if (n && t !== owner && (owner.smithUsed || 0) < (Trait.get(owner).smithMax || 1)) { owner.smithUsed = (owner.smithUsed || 0) + 1; Trait.fire(st, owner, "smithDraw"); Piles.draw(st, n); }
  },
  // 카드를 쓸 때: 그 종류의 강화가 있으면 카드가 받는다 (c.boost, 카드가 끝나면 지운다)
  // 응축: 'mag' = 다음 마법 공격 카드 (공격 카드 강화와 함께 받는다)
  takeBoost: function (owner, c) {
    const d = GAME_CARDS[c.id], nb = owner && owner.nextBuff;
    delete c.boost;
    if (!nb) return;
    const keys = [d.type].concat(d.type === "attack" && Trait.isMag(d) ? ["mag"] : []);
    let b = 0;
    keys.forEach(function (k) { if (nb[k]) { b += nb[k]; delete nb[k]; } });
    if (b) c.boost = b;
  },
  isMag: function (d) { return d.fx.some(function (f) { return f.op === "dmg" && f.kind === "mag"; }); },
  // 카드 강화 %: 공격 카드는 피해, 방어 카드는 방어막. 쓰는 중이면 카드가 받은 값, 손패에서는 주인의 강화 (카드 글·미리보기)
  cardBoost: function (src, card, kind) {
    const d = card && GAME_CARDS[card.id];
    if (!d || kind !== (d.type === "attack" ? "dmg" : d.type === "defense" ? "shield" : "")) return 0;
    if (card.boost !== undefined) return card.boost;
    const nb = src && src.nextBuff;
    return nb ? (nb[d.type] || 0) + (d.type === "attack" && Trait.isMag(d) ? nb.mag || 0 : 0) : 0;
  },
  // 묵언: 아군 턴 끝에 이번 턴 쓴 카드가 max장 이하면 비축 (묵언 수도자마다)
  quietCheck: function (st) {
    BattleState.living(st, "ally").forEach(function (u) {
      const q = Trait.get(u).quiet;
      if (!q || (st.turnPlays || 0) > q.max) return;
      Trait.fire(st, u, "quiet");
      st.reserve = (st.reserve || 0) + q.reserve;
      Events.emit(st, "reserve", { gain: q.reserve, total: st.reserve, unit: u.uid });
    });
  },
  // 이 유닛이 공격(카드 피해)을 한 뒤 대상마다: 대전(마법 공격 → 감전), 도체(감전 걸린 적 → 감전 +n, 턴당). had = 맞기 전에 감전이 있었나
  afterHit: function (st, owner, t, f, had) {
    const s = Trait.get(owner);
    if (!t || t.hp <= 0 || t.side === owner.side) return;
    if (s.magShock && f.kind === "mag") Status.apply(st, t, "shock", s.magShock, owner);
    if (s.conduct && had && (owner.conductN || 0) < s.conduct.perTurn) { owner.conductN = (owner.conductN || 0) + 1; Trait.fire(st, owner, "conduct"); Status.apply(st, t, "shock", s.conduct.n, owner); }
    if (s.seizeHit && (owner.seizeN || 0) < s.seizeHit.max) { // 몰수 (심문의 정수): 가장 오래 남은 버프 1종
      const b = Status.list(t).filter(function (x) { return x.data.type === "buff" && x.key !== "stunGuard"; }).sort(function (a, b2) { return b2.value - a.value; })[0];
      if (b) {
        owner.seizeN = (owner.seizeN || 0) + 1;
        Trait.fire(st, owner, "seizeHit");
        Status.remove(st, t, b.key);
        Events.emit(st, "seize", { unit: owner.uid, from: t.uid, key: b.key, value: b.value });
        Status.apply(st, owner, b.key, b.value);
      }
    }
  },
  // 봉인된 이름 (성물함의 정수): 일회용 카드가 쓰여 제외될 때마다
  onOnce: function (st) {
    BattleState.living(st, "ally").forEach(function (u) {
      const s = Trait.get(u).sealedName;
      if (!s) return;
      Events.emit(st, "sealed", { unit: u.uid });
      Piles.draw(st, 1);
      Fx.addAp(st, s.ap);
      Combat.gainShield(st, u, Fx.calc(u, u, { op: "shield", stat: "def", k: s.k }));
    });
  },
  // 흩어지는 뼈 (뼈 무더기의 정수): 한 번에 잃는 체력 상한
  boneCap: function (t, hpLoss) {
    const b = Trait.get(t).boneCap;
    return b ? Math.min(hpLoss, Math.floor(t.maxHp * (Status.has(t, "restacked") ? b.low : b.pct))) : hpLoss;
  },
  // 방부 (방부의 정수): 해제 전 디버프 합(before)보다 줄었으면 그 아군에게 수호
  debuffSum: function (t) { return Status.debuffs(t).reduce(function (s, k) { return s + (t.status[k] || 0); }, 0); },
  embalm: function (st, owner, t, before) {
    const n = Trait.get(owner).embalm;
    if (n && t.side === owner.side && t.hp > 0 && Trait.debuffSum(t) < before) { Trait.fire(st, owner, "embalm"); Status.apply(st, t, "ward", n, owner); }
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
    GearFx.onKill(st, owner); // 다음 목 (장비)
    Relic.onKill(st, owner); // 처형대의 밧줄 (유물)
    owner.killsTurn = (owner.killsTurn || 0) + 1;
    owner.killsBattle = (owner.killsBattle || 0) + 1; // 관중의 환호
    const ka = Trait.get(owner).killAp; // 함성 (투기장의 정수): 전투당 max번
    if (ka && (owner.killApN || 0) < ka.max) { owner.killApN = (owner.killApN || 0) + 1; Fx.addAp(st, ka.n); Events.emit(st, "kill_ap", { unit: owner.uid, ap: ka.n }); }
    const g = Trait.get(owner).killGold; // 도둑: 그 전투 골드
    if (g) { Trait.fire(st, owner, "killGold"); st.gold = (st.gold || 0) + g; Events.emit(st, "gold", { unit: owner.uid, gain: g, total: st.gold }); }
    const k = Trait.get(owner).killHeal;
    if (k) { Trait.fire(st, owner, "killHeal"); Fx.heal(st, owner, Math.floor(owner.maxHp * k)); }
    if (owner.killDraw) { const n = owner.killDraw; owner.killDraw = 0; Piles.draw(st, n); }
  },
  // 아군 턴 끝: 이번 턴에만 쓰는 표시를 지운다 (숨 고르기 잠금, 처치 수, 허기)
  turnEnd: function (st) {
    Trait3.turnEnd(st);
    Trait4.turnEnd(st); // 향 연기, 깃듦 (4막 정수)
    st.allies.forEach(function (u) { u.locked = false; u.killsTurn = 0; u.killDraw = 0; u.sealPlays = 0; u.stepPower = 0; u.atkUsed = false; u.magUsed = false; u.conductN = 0; u.seizeN = 0; u.requiemN = 0; u.costCut = null; u.nextBuff = null; u.smithUsed = 0; u.noDefense = false; u.finale = false; });
    st.nextCut = 0; // 기회 포착
    ["hand", "deck", "discard"].forEach(function (k) { st[k].forEach(function (c) { delete c.free; }); }); // 명령
  },
};
