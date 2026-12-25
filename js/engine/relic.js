// 유물 규칙 (구현 39번~, content/relics.md). 화면을 모른다. 데이터는 data/relics.js.
// 런: run.relics = [유물 키] (파티의 것, 대원이 죽어도 남는다). 전투: st.relics = 같은 목록, st.rfx = 합친 효과, st.rc = 이번 아군 턴 횟수 세기
// 전투 규칙(combat.js·effects.js·status.js·piles.js)과 런 진행(run.js)이 정해진 때에 여기 함수를 부른다.
const Relic = {
  data: function (key) { return GAME_RELICS[key] || null; },
  fxOf: function (keys) {
    const t = {};
    (keys || []).forEach(function (k) { const d = GAME_RELICS[k]; if (d) Object.assign(t, d.fx); });
    return t;
  },
  fx: function (st) { return (st && st.rfx) || {}; },
  has: function (list, fxKey) { return Relic.fxOf(list)[fxKey] !== undefined; },

  // ---- 얻기 ----
  // 등급 확률표 w로 등급을 정하고, 가지지 않은 유물 중 무작위. 그 등급이 다 떨어지면 아래 등급부터, 그래도 없으면 위 등급. 모두 가졌으면 null
  // act = 지금 막: from이 더 뒤인 유물은 나오지 않고, from이 바로 이 막인 유물은 newMul배로 넣는다
  roll: function (rng, w, owned, act) {
    const order = ["common", "rare", "epic", "legend"];
    let r = Rng.next(rng) * w.reduce(function (a, b) { return a + b; }, 0), gi = 0;
    while (gi < w.length - 1 && r >= w[gi]) { r -= w[gi]; gi++; }
    const left = function (g) { 
      const l = RELIC_GROUPS.all.filter(function (k) { const d = GAME_RELICS[k]; return d.grade === order[g] && owned.indexOf(k) < 0 && (d.from || 1) <= (act || 1); });
      const fresh = l.filter(function (k) { return GAME_RELICS[k].from && GAME_RELICS[k].from === act; });
      return Array(RELIC_CONFIG.newMul - 1).fill(fresh).reduce(function (a, b) { return a.concat(b); }, l);
    };
    const tries = [];
    for (let g = gi; g >= 0; g--) tries.push(g);
    for (let g = gi + 1; g < order.length; g++) tries.push(g);
    for (let i = 0; i < tries.length; i++) { const l = left(tries[i]); if (l.length) return Rng.pick(rng, l); }
    return null;
  },

  // ---- 전투 ----
  emit: function (st, key) { Events.emit(st, "relic", { key: key }); },
  count: function (st, name, max) { // 이번 아군 턴 횟수 세기: 남았으면 하나 쓰고 true
    st.rc = st.rc || {};
    if ((st.rc[name] || 0) >= max) return false;
    st.rc[name] = (st.rc[name] || 0) + 1;
    return true;
  },
  // 전투 시작 (Combat.begin): 낡은 성의 (아군 전원 수호, 첫 적 턴까지 간다)
  begin: function (st, keys) {
    st.relics = (keys || []).slice();
    st.rfx = Relic.fxOf(st.relics);
    st.rc = {};
    const R = st.rfx;
    if (R.gloves || R.wallShard || R.burnFreeze) st.allies.forEach(function (u) { u.rout = { gloves: R.gloves, wall: R.wallShard, both: R.burnFreeze }; }); // 피해 %는 유닛만 보고 계산한다 (Relic.outPct)
    if (R.apMax) st.apMax += R.apMax; // 종지기의 모래시계
    if (R.deed) { // 이름 없는 계약서
      Relic.emit(st, "namelessDeed");
      BattleState.living(st, "ally").forEach(function (u) { const n = Math.min(u.hp - 1, Math.floor(u.maxHp * R.deed.hurt)); if (n > 0) { u.hp -= n; Events.emit(st, "sacrifice", { unit: u.uid, amount: n, left: u.hp }); } });
    }
    if (R.startWard) { Relic.emit(st, "oldVestment"); BattleState.living(st, "ally").forEach(function (u) { Status.apply(st, u, "ward", R.startWard); }); }
  },
  // 아군 턴 시작 (행동력 받기 전): 횟수 세기를 지우고, 약초 주머니 (아군 전용 디버프 1종)
  turnStart: function (st) {
    st.rc = {};
    st.sealAsked = false;
    st.enemies.forEach(function (e) { delete e.ring; }); // 맞물린 반지: 이번 턴 공격한 대원
    const hp = Relic.fx(st).herbPouch;
    if (!hp) return;
    const A = BattleState.living(st, "ally"), k = hp.find(function (key) { return A.some(function (u) { return Status.has(u, key); }); });
    if (!k) return;
    Relic.emit(st, "herbPouch");
    A.forEach(function (u) { Status.remove(st, u, k); });
  },
  // 턴 행동력 +n: 이름 없는 계약서, 뼈를 꿴 목걸이 (살아 있는 대원이 장착한 정수 수)
  apTurn: function (st) {
    const R = Relic.fx(st), e = R.essAp, n = e ? Math.floor(BattleState.living(st, "ally").reduce(function (a, u) { return a + (u.ess || []).length; }, 0) / e.per) * e.ap : 0;
    if (n) Relic.emit(st, "boneNecklace");
    const m = Relic4.march(st); // 왕의 발자국
    if (m) Relic.emit(st, "kingsFootprint");
    return ((R.deed || {}).ap || 0) + n + (m ? m.ap : 0);
  },
  // 턴 시작 뽑기 +n: 실밥 터진 장부 (뽑을 더미가 두꺼우면)
  handTurn: function (st) {
    const t = Relic.fx(st).thickDraw, n = t ? Math.min(t.max, Math.floor(st.deck.length / t.per)) : 0;
    if (n) Relic.emit(st, "looseLedger");
    return n + ((Relic.fx(st).seat || {}).draw || 0) + (Relic4.march(st) || { draw: 0 }).draw; // 빈 왕좌, 왕의 발자국
  },
  // 비용 -n: 금 간 손거울 (이 턴의 세 번째 카드)
  costCut: function (st) { return st.turnPlays === 2 ? Relic.fx(st).thirdCut || 0 : 0; },
  // 대원의 빙결이 0이 되었을 때 (Status): 녹지 않는 열쇠
  onThaw: function (st, u) {
    const k = Relic.fx(st).thawShield;
    if (k && u.side === "ally" && u.hp > 0 && Relic.count(st, "thaw", k.perTurn)) { Relic.emit(st, "meltlessKey"); Combat.gainShield(st, u, k.n); }
  },
  // 같은 대원의 빙결까지 함께 해제했다면 기존 해빙 보상만 적용한다.
  onCure: function (st, u, before, frozen) {
    const k = Relic.fx(st).thawShield;
    if (!k || u.side !== "ally" || u.hp <= 0 || (frozen && !Status.has(u, "freeze"))) return;
    if (Trait.debuffSum(u) < before && Relic.count(st, "keyCure", k.cureLimit)) {
      Relic.emit(st, "meltlessKey");
      Combat.gainShield(st, u, k.cure);
    }
  },
  // 카드의 타격 하나 뒤 (Fx dmg): 사냥개의 목줄. ctx.hitN = 이 카드가 대상마다 때린 횟수
  onCardHit: function (st, ctx, owner, t) {
    const l = Relic.fx(st).leash;
    if (!l || !ctx.card || owner.side !== "ally" || t.side !== "enemy") return;
    ctx.hitN = ctx.hitN || {};
    ctx.hitN[t.uid] = (ctx.hitN[t.uid] || 0) + 1;
    if (ctx.hitN[t.uid] === l.hits && t.hp > 0 && Relic.count(st, "leash", l.perTurn)) { Relic.emit(st, "houndLeash"); Status.apply(st, t, "weak", l.n, owner); }
  },
  // 깨진 호수: 이 턴의 첫 공격 카드가 한 번 더 나갈 힘 (Trait3.echo)
  firstEcho: function (st, d) {
    if (d.type !== "attack" || st.atkTurn === st.turn) return 0;
    st.atkTurn = st.turn;
    return Relic.fx(st).firstEcho || 0;
  },
  // 최대 체력 +15% (거신의 손톱): 얻을 때와 대원이 들어올 때, 대원마다 한 번 (run.js·runtown.js)
  partyHp: function (list, members) {
    const k = Relic.fxOf(list).partyHp;
    if (k) members.forEach(function (m) { if (m.nail) return; m.nail = Math.floor(m.maxHp * k); m.maxHp += m.nail; m.hp += m.nail; });
  },
  keepShield: function (st) { return Relic.fx(st).keepShield || 0; }, // 빗장 걸린 문짝
  // 카드가 효과·특성으로 버려질 때 (Piles.discardCard): 장례 종의 추
  onDiscard: function (st) {
    const d = Relic.fx(st).discardAp;
    if (d && Relic.count(st, "discardAp", d.max / d.n)) { Relic.emit(st, "funeralWeight"); Fx.addAp(st, d.n); }
  },
  // 아군이 적을 밀거나 당겼을 때: 녹슨 족쇄
  onMove: function (st, owner, t) {
    const s = Relic.fx(st).shackle;
    if (s && owner.side === "ally" && t.side === "enemy" && t.hp > 0 && Relic.count(st, "shackle", s.perTurn)) { Relic.emit(st, "rustyShackle"); Status.apply(st, t, "weak", s.n, owner); }
  },
  // 아군 회복이 넘쳤을 때 (Fx.heal): 묘지기의 등잔
  onOverheal: function (st, u, over) {
    const k = Relic.fx(st).lamp, n = k ? Math.min(over, Math.floor(u.maxHp * k)) : 0;
    if (n > 0 && u.side === "ally") { Relic.emit(st, "keeperLamp"); Combat.gainShield(st, u, n); }
  },
  // 상태를 걸 때 (Status.apply): 받는 양 더하기 (약사의 붕대: 아군 재생 +1턴)
  // 검은 성배: 아군이 적에게 거는 디버프 +1 (중독은 피해 +MAG×0.1)
  statusPlus: function (st, u, key, src) {
    const R = Relic.fx(st), d = GAME_STATUS[key];
    if (key === "regen" && u.side === "ally") return R.bandage || 0;
    if (!R.chalice || !src || src.side !== "ally" || u.side !== "enemy" || d.type !== "debuff") return 0;
    return d.stack === "amount" ? Math.floor((src.mag || 0) * R.chalice.poisonK) : R.chalice.n;
  },
  // 상태가 걸린 뒤: 녹슨 북 (다른 아군에게 버프), 서리 낀 방울 (적 빙결·감전이 4스택 이상이 됨)
  onApply: function (st, src, u, key, cur, next) {
    const R = Relic.fx(st), d = GAME_STATUS[key];
    if (R.drum && src && src.side === "ally" && u.side === "ally" && u !== src && d.type === "buff" && Relic.count(st, "drum", R.drum.perTurn)) {
      Relic.emit(st, "rustyDrum");
      Combat.gainShield(st, u, R.drum.n);
    }
    if (R.frostBell && u.side === "enemy" && (key === "freeze" || key === "shock") && cur < d.at.stacks && next >= d.at.stacks && Relic.count(st, "frostBell", R.frostBell.perTurn)) {
      Relic.emit(st, "frostBell");
      Piles.draw(st, R.frostBell.n);
    }
    if (R.banner && u.side === "ally" && key === "rage" && next > cur && Relic.count(st, "banner", R.banner.perTurn)) { Relic.emit(st, "tornBanner"); Fx.addAp(st, R.banner.n); } // 찢긴 군기
    if (next > cur) Relic.spread(st, src, u, key, next - cur); // 마르지 않는 우물
    if (key === "stun" && next > cur) Relic.onStun(st, u);
  },
  // 마르지 않는 우물: 아군이 적에게 건 공용 디버프가 다른 적 1명에게도 (퍼진 것은 다시 퍼지지 않는다)
  spread: function (st, src, u, key, n) {
    const w = Relic.fx(st).well;
    if (!w || st.wellOn || !src || src.side !== "ally" || u.side !== "enemy" || w.keys.indexOf(key) < 0) return;
    const L = BattleState.living(st, "enemy").filter(function (e) { return e.uid !== u.uid; });
    if (!L.length || !Relic.count(st, "well", w.perTurn)) return;
    Relic.emit(st, "plagueWell");
    st.wellOn = true;
    Status.apply(st, Rng.pick(st.rng, L), key, key === "poison" ? Math.max(1, Math.floor(n * w.poisonK)) : w.n, src);
    delete st.wellOn;
  },
  // 화상·중독 피해 (Status.tick): 눌어붙은 촛대 (적이 받는 것만)
  dot: function (st, u, n) { return u.side === "enemy" && n > 0 ? n + (Relic.fx(st).dotPlus || 0) : n; },
  // 피해 % (Fx.pct): 부검의의 장갑 (디버프 2종 이상), 성벽의 파편 (방어막이 있는 대원)
  outPct: function (src, t) {
    const r = src && src.rout;
    if (!r) return 0;
    return (r.gloves && t && t.side === "enemy" && Status.debuffs(t).length >= r.gloves.min ? r.gloves.pct : 0) + (r.wall && src.shield > 0 ? r.wall : 0) +
      (r.both && t && t.side === "enemy" && Status.has(t, "burn") && Status.has(t, "freeze") ? r.both : 0); // 얼음 속의 불씨
  },
  // 반격했을 때 (Status.counter): 가시 돋친 문고리
  onCounter: function (st, u) {
    const c = Relic.fx(st).thorn;
    if (c && u.side === "ally" && Relic.count(st, "thorn", c.perTurn)) { Relic.emit(st, "thornKnocker"); Combat.gainShield(st, u, c.n); }
  },
  // 카드로 다른 아군을 회복시켰을 때 (Fx heal): 수혈 바늘
  onHealCard: function (st, owner, t, got) {
    const h = Relic.fx(st).needle;
    if (h && got > 0 && owner.side === "ally" && t.side === "ally" && t !== owner && Relic.count(st, "needle", h.perTurn)) { Relic.emit(st, "bloodNeedle"); Status.apply(st, t, "rage", h.n, owner); }
  },
  // 쓴 카드가 제자리로 갈 때 (Piles.finishPlay): 타다 남은 편지 (제외), 못이 든 주머니 (공격 카드로 적 2명 이상)
  afterPlay: function (st, c, multi, exiled) {
    const R = Relic.fx(st);
    if (st.over) return;
    if (R.letters && exiled && Relic.count(st, "letters", R.letters.perTurn)) {
      const t = Mon.lowest(BattleState.living(st, "ally"));
      if (t) { Relic.emit(st, "burntLetters"); Combat.gainShield(st, t, R.letters.n); }
    }
    if (R.nails && multi && GAME_CARDS[c.id].type === "attack" && Relic.count(st, "nails", R.nails.perTurn)) { Relic.emit(st, "nailPouch"); Fx.addAp(st, R.nails.ap); }
  },
  // 행동력 +ap·뽑기 (밧줄·시계)
  apDraw: function (st, name, key) {
    const v = Relic.fx(st)[name];
    if (!v || !Relic.count(st, name, v.perTurn)) return;
    Relic.emit(st, key);
    Fx.addAp(st, v.ap);
    Piles.draw(st, v.draw);
  },
  // 아군이 적을 처치했을 때 (Trait.onKill): 처형대의 밧줄
  onKill: function (st, owner) { if (owner && owner.side === "ally") Relic.apDraw(st, "rope", "gallowsRope"); },
  // 적이 기절했을 때 (상태 걸기·빙결/감전 가득): 멈춘 시계
  onStun: function (st, u) { if (u.side === "enemy" && u.hp > 0) Relic.apDraw(st, "clock", "stoppedClock"); },
  // 적이 아군을 공격했을 때 (Combat.damage): 방패꾼의 맹세 (도발 중이거나 대속)
  onGuard: function (st, src, t, saint) {
    const s = Relic.fx(st).shieldOath;
    if (!s || !src || src.side !== "enemy" || t.side !== "ally" || src.hp <= 0) return;
    if (!saint && !Status.has(t, "taunt")) return;
    if (!Relic.count(st, "shieldOath", s.perTurn)) return;
    Relic.emit(st, "shieldOath");
    Status.apply(st, src, "weak", s.n);
  },
  // 맞물린 반지: 아군 카드의 피해가 적을 맞히기 전에 공격한 대원을 적는다
  ringNote: function (st, owner, t) {
    if (!Relic.fx(st).rings || owner.side !== "ally" || t.side !== "enemy") return;
    t.ring = t.ring || { k: Relic.fx(st).rings, by: [] };
    if (t.ring.by.indexOf(owner.uid) < 0) t.ring.by.push(owner.uid);
  },
  // 피해 % (Fx.pct): 이번 턴 그 적을 먼저 공격한 다른 대원이 있으면 +15
  ringPct: function (src, t) {
    const r = t && t.ring;
    return r && src && r.by.length && r.by[0] !== src.uid ? r.k : 0;
  },
  // 봉인된 기록함: 아군 턴을 끝낼 때 손패를 n장까지 골라 남긴다 (턴마다 한 번 묻는다). 물을 게 있으면 true
  sealAsk: function (st) {
    const n = Relic.fx(st).seal;
    if (!n || st.sealAsked) return false;
    st.sealAsked = true;
    const opts = st.hand.filter(function (c) { return !c.temp && !(c.retain || GAME_CARDS[c.id].retain); });
    if (!opts.length) return false;
    st.pending = { kind: "seal", n: n, upTo: true, options: opts.map(function (c) { return c.uid; }) };
    st.phase = "choose";
    Events.emit(st, "choose", { kind: "seal", n: n, options: st.pending.options });
    return true;
  },
  fullDraw: function (st) { return !!Relic.fx(st).seal; }, // 다음 턴 손패와 상관없이 5장
  // 버림 더미를 섞어 덱으로 만들 때: 닳은 기도서
  onShuffle: function (st) {
    const p = Relic.fx(st).prayer;
    if (!p) return;
    Relic.emit(st, "wornPrayer");
    Fx.addAp(st, p.ap);
    BattleState.living(st, "ally").forEach(function (u) { Fx.heal(st, u, Math.floor(u.maxHp * p.heal), true); });
  },
  // 아군이 희생했을 때: 피 묻은 그릇 (희생한 양의 50% 방어막)
  onSacrifice: function (st, owner, n) {
    const k = Relic.fx(st).bloodBowl, s = k ? Math.floor(n * k) : 0;
    if (s > 0 && owner.side === "ally" && owner.hp > 0) { Relic.emit(st, "bloodBowl"); Combat.gainShield(st, owner, s); }
    Relic4.onLoss(st, owner); // 무릎 닳은 방석
  },
  // 카드를 쓸 때 (비용을 낸 뒤): 비뚤어진 저울 (이번 턴 처음 쓰는 비용 0 카드), 공성추의 쇠머리 (행동력 40 이상)
  onPlay: function (st, cost) {
    const R = Relic.fx(st);
    Relic4.onPlay(st); // 벗어 둔 왕관, 거꾸로 단 문장
    if (R.cup && st.playing) { // 돌려 마신 잔: 이 턴에 카드를 쓴 대원
      st.rc.cupBy = st.rc.cupBy || [];
      if (st.rc.cupBy.indexOf(st.playing.owner) < 0) { st.rc.cupBy.push(st.playing.owner); if (st.rc.cupBy.length === R.cup.who) { Relic.emit(st, "sharedCup"); Fx.addAp(st, R.cup.ap); } }
    }
    if (R.scroll && st.turnPlays === R.scroll.at) { Relic.emit(st, "endlessScroll"); Piles.draw(st, R.scroll.n); }
    if (Relic.fx(st).thirdCut && st.turnPlays === 3 && st.playing && GAME_CARDS[st.playing.id].cost > 0) Relic.emit(st, "crackedMirror");
    const z = Relic.fx(st).zeroDraw, b = Relic.fx(st).bigDraw;
    if (b && cost >= b.cost && Relic.count(st, "bigDraw", b.perTurn)) { Relic.emit(st, "ramHead"); Piles.draw(st, b.n); }
    if (z && cost === 0 && Relic.count(st, "zeroDraw", 1)) { Relic.emit(st, "crookedScale"); Piles.draw(st, z); }
  },
};
