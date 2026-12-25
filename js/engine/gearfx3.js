// 3막 고유 장비 특수효과 (3막 구현 5번, content/equipment-act3.md). 화면을 모른다. 데이터는 data/game_equipment3.js의 fx.
// 턴당 세는 값은 u.g3 = { 이름: 횟수 } (아군 턴이 끝날 때와 적 턴이 끝날 때 지운다), 전투당은 u.g3once
const GearFx3 = {
  get: function (u) { return (u && u.gfx) || {}; },
  allies: function (st) { return BattleState.living(st, "ally"); },
  // 이번 턴 남은 횟수가 있으면 하나 쓰고 이름을 띄운다
  use: function (st, u, key, max) {
    u.g3 = u.g3 || {};
    if ((u.g3[key] || 0) >= max) return false;
    u.g3[key] = (u.g3[key] || 0) + 1;
    GearFx.fire(st, u, key);
    return true;
  },
  onMove: function (st, u) {
    const n = GearFx3.get(u).snowStep;
    if (n && u.hp > 0 && GearFx3.once(st, u, "snowStep")) Combat.gainShield(st, u, n);
  },
  once: function (st, u, key) {
    u.g3once = u.g3once || {};
    if (u.g3once[key]) return false;
    u.g3once[key] = true;
    GearFx.fire(st, u, key);
    return true;
  },
  // 방어막이나 껍질이 있나 (거신의 부위는 고른 부위에 남은 겹)
  covered: function (t) { return t.shield > 0 || Status.has(t, "iceShell") || !!(t.parts && t.parts[t.aim] > 0); },

  // ---- 계산 ----
  // 피해 % (GearFx.dmgPct)
  dmgPct: function (src, t, f, card) {
    const s = GearFx3.get(src), g = GearFx3.get(t), d = card && GAME_CARDS[card.id], atk = d && d.type === "attack", foe = !t || (src && t.side !== src.side);
    let p = 0;
    if (t && src && src.side !== t.side) {
      if (g.calmBlood && t.hp / t.maxHp >= g.calmBlood.above) p += g.calmBlood.dmgIn; // 언 심장
      if (g.debtor && t.owing) p -= g.debtor; // 외상 장화
    }
    if (!src || !foe) return p;
    if (s.guardEdge && atk && (Status.has(src, "taunt") || Status.has(src, "counter"))) p += s.guardEdge; // 근위대장의 창
    if (s.whiteMark && t && Status.has(t, "freeze")) p += s.whiteMark; // 눈보라 활
    if (s.smash && atk && t && d.cost >= s.smash.cost && GearFx3.covered(t)) p += s.smash.pct; // 거신의 주먹
    return p + (card ? (card.thirdB || 0) + (card.inkB || 0) : 0) + (s.bloodInk && atk && src.inkOn && !card.inkB ? s.bloodInk.pct : 0); // 호수 조각, 계약자의 깃펜 (손패에서도 보인다)
  },
  // 방어막 % (Fx.pct): 잇는 손 (산파의 가위)
  shieldPct: function (src, t) { const n = GearFx3.get(src).tieHand; return n && t && t.side === src.side && Status.has(t, "regen") ? n : 0; },
  // 그대로 더하는 피해 (GearFx.flat): 흘림체 (계약자의 깃펜)
  flat: function (src, f, d) { const q = GearFx3.get(src).quickHand; return q && f.op === "dmg" && f.kind === "mag" && d && d.type === "attack" && d.cost <= q.cost ? q.n : 0; },
  // 비용 (GearFx.cost): 한 걸음 (근위대장의 창)
  costCut: function (owner, d) { return d.type === "attack" ? owner.stepCut || 0 : 0; },
  // 비친 얼굴로 돌아온 카드의 비용
  costPlus: function (st, c) { return c.back && c.back.turn === st.turn ? c.back.n : 0; },

  // ---- 전투 흐름 ----
  begin: function (st) { GearFx3.allies(st).forEach(function (u) { const n = GearFx3.get(u).frozenStance; if (n) { GearFx.fire(st, u, "frozenStance"); Status.apply(st, u, "iceShell", n, u); } }); }, // 얼어붙은 흉갑
  // 아군 턴 시작 (GearFx.turnStart): 선금 (이름 장부). 돌려주는 값: 더하고 뺄 행동력
  turnStart: function (st) {
    let ap = 0;
    GearFx3.allies(st).forEach(function (u) {
      const a = GearFx3.get(u).advance;
      if (a && st.turn === 1) { GearFx.fire(st, u, "advance"); ap += a.ap; }
      if (a && st.turn === a.turn) { ap -= a.pay; Events.emit(st, "debt_pay", { unit: u.uid, kind: "ap", n: a.pay }); GearFx3.paid(st, u); }
    });
    return ap;
  },
  // 카드를 내는 순간 (Combat.lay, 이번 턴 쓴 카드 수를 센 뒤)
  lay: function (st, c, owner, d) {
    const g = GearFx3.get(owner);
    if (d.type === "attack") owner.stepCut = 0;
    if (g.oneStep && d.type === "defense" && GearFx3.use(st, owner, "oneStep", g.oneStep.perTurn)) owner.stepCut = g.oneStep.n; // 한 걸음
    if (g.clearWater && st.turnPlays === 3 && d.type === "attack") { GearFx.fire(st, owner, "clearWater"); c.thirdB = g.clearWater; } // 맑은 수면
    if (g.bloodInk && owner.inkOn && d.type === "attack") { owner.inkOn = false; c.inkB = g.bloodInk.pct; } // 피로 쓴 글씨
    if (g.heavyStep && d.cost >= g.heavyStep.cost && GearFx3.use(st, owner, "heavyStep", g.heavyStep.perTurn)) Combat.gainShield(st, owner, Fx.calc(owner, owner, { op: "shield", stat: "def", k: g.heavyStep.k })); // 무거운 걸음
    GearFx3.allies(st).forEach(function (u) {
      const r = GearFx3.get(u).ripple;
      if (r && st.turnPlays === r.at) { GearFx.fire(st, u, "ripple"); Combat.gainShield(st, u, Fx.calc(u, u, { op: "shield", stat: "mag", k: r.k })); } // 잔물결
    });
  },
  // 다 쓴 카드가 갈 곳 (Piles.finishPlay): 두 번 비친 손 (비친 얼굴). 손패로 돌아오면 true
  AP_OPS: { ap: 1, apFill: 1, apTurns: 1, burnDebuffs: 1, reserve: 1, lastEmber: 1, starNow: 1 },
  givesAp: function (list) { return (list || []).some(function (f) { return GearFx3.AP_OPS[f.op] || f.apHalf || f.apPerSkill || (f.fx && GearFx3.givesAp(f.fx)); }); },
  takeBack: function (st, c) {
    const u = BattleState.unitById(st, c.owner), g = GearFx3.get(u).twiceHand, d = GAME_CARDS[c.id];
    if (!g || !u || u.hp <= 0 || d.type !== "skill") return false;
    const first = !((u.g3 || {}).twiceHand);
    u.g3 = Object.assign({}, u.g3, { twiceHand: 1 });
    if (!first || st.over || c.temp || d.once || GearFx3.givesAp(d.fx) || st.hand.length >= GAME_RULES.handMax) return false;
    GearFx.fire(st, u, "twiceHand");
    c.back = { turn: st.turn, n: g.plus };
    st.hand.push(c);
    Events.emit(st, "draw", { card: c.uid, start: false, search: true });
    return true;
  },
  afterCard: function (c) { if (c) { delete c.thirdB; delete c.inkB; } },
  // 아군 턴 끝: 녹는 물 (물결 옷자락), 이번 턴 표시 지우기
  turnEnd: function (st) {
    GearFx3.allies(st).forEach(function (u) { const n = GearFx3.get(u).meltWater; if (n && Status.has(u, "freeze")) { GearFx.fire(st, u, "meltWater"); Status.reduce(st, u, "freeze", n); } });
    GearFx3.clear(st);
  },
  clear: function (st) { st.allies.forEach(function (u) { u.g3 = {}; u.stepCut = 0; }); },

  // ---- 피해 ----
  // 연타 카드에 한 번 더 (눈보라 활): 더할 타격의 힘 (0 = 없음)
  extraHit: function (owner, f, card) { return card && !f.echo && ((f.hits || 1) > 1 || (f.randomHits || 0) > 1) ? GearFx3.get(owner).oneMore || 0 : 0; },
  // 타격 하나 뒤 (GearFx.onHit): 되비침 (맞은 쪽), 무너진 자리 (때린 쪽)
  onHit: function (st, owner, t, n, pre, f) {
    const s = GearFx3.get(owner), g = GearFx3.get(t);
    if (g.mirrorBack && f && f.kind === "mag" && n > 0 && t.hp > 0 && owner.hp > 0 && GearFx3.use(st, t, "mirrorBack", g.mirrorBack.perTurn)) {
      Combat.damage(st, t, owner, Fx.calc(t, owner, { op: "dmg", kind: "mag", stat: "mag", k: g.mirrorBack.k }), "mag");
      if (owner.hp <= 0) Trait.onKill(st, t);
    }
    if (s.ruin && ((pre.shield > 0 && t.shield === 0) || (pre.shell && !Status.has(t, "iceShell"))) && GearFx3.use(st, owner, "ruin", s.ruin.perTurn)) Fx.addAp(st, s.ruin.ap);
  },
  // 한 대상의 타격이 모두 끝난 뒤 (쓰러졌어도): 끊는 손 (산파의 가위)
  afterTarget: function (st, owner, t, card, pre) {
    const c = GearFx3.get(owner).cutHand;
    if (!c || !card || !pre.debuffs || owner.side === t.side || !GearFx3.use(st, owner, "cutHand", c.perTurn)) return;
    const o = Mon.lowest(GearFx3.allies(st));
    if (o) Fx.heal(st, o, Fx.healIn(o, Fx.calc(owner, o, { op: "heal", stat: "mag", k: c.k })));
  },
  // 피해를 받은 뒤 (Combat.damage): 첫 울음 (얼음 배내옷)
  onDamage: function (st, t) {
    const c = GearFx3.get(t).firstCry;
    if (c && t.hp > 0 && t.hp < t.maxHp * c.below && GearFx3.once(st, t, "firstCry")) Combat.gainShield(st, t, Fx.calc(t, t, { op: "shield", stat: "def", k: c.k }));
  },
  // ---- 상태 (Status.apply) ----
  // 걸리는 양 -n: 언 땅 (눈신발)
  lessen: function (st, u, key) { const n = key === "freeze" ? GearFx3.get(u).frozenGround : 0; return n && GearFx3.use(st, u, "frozenGround", 1) ? n : 0; },
  // 기절을 막는다: 거신의 발목 (전투당 1번)
  noStun: function (st, u) { return !!(GearFx3.get(u).noFall && GearFx3.once(st, u, "noFall")); },
  // 남의 얼굴 (비친 얼굴): 적이 건 디버프를 되돌린다. 되돌렸으면 true
  turnBack: function (st, u, key, n, src) {
    const d = GAME_STATUS[key];
    if (!GearFx3.get(u).otherFace || !src || src.side === u.side || src.hp <= 0 || d.type !== "debuff" || d.playerOnly || !GearFx3.once(st, u, "otherFace")) return false;
    Status.apply(st, src, key, n, u);
    return true;
  },

  // ---- 희생과 빚 ----
  // 희생했다 (Trait3.lose, Fx sacrifice): 피로 쓴 글씨, 적힌 이름
  onSacrifice: function (st, u) {
    const b = GearFx3.get(u).bloodInk;
    if (b && GearFx3.use(st, u, "bloodInk", b.perTurn)) u.inkOn = true;
    GearFx3.paid(st, u);
  },
  // 빌린 것을 갚았다: 적힌 이름 (이름 장부)
  paid: function (st, u) { const w = GearFx3.get(u).written; if (w && u.hp > 0 && GearFx3.use(st, u, "written", w.perTurn)) Combat.gainShield(st, u, Fx.calc(u, u, { op: "shield", stat: "def", k: w.k })); },
  // 외상 (외상 장화): 모자라도 되는 행동력. 이번 턴에 이미 썼으면 0
  credit: function (u) { const n = GearFx3.get(u).credit; return n && !((u.g3 || {}).credit) ? n : 0; },
  // 비용을 낸다 (Combat.play, 미리보기): 행동력과 시간 도둑의 빚으로 모자란 만큼 외상으로
  payCost: function (st, owner, cost) {
    const short = Math.min(GearFx3.credit(owner), Math.max(0, cost - st.ap - Trait.debt(st)));
    st.ap -= cost - short;
    if (short > 0) { GearFx3.use(st, owner, "credit", 1); Trait3.addDebt(st, owner, { kind: "ap", n: short, days: 1, credit: true }); }
  },
};
