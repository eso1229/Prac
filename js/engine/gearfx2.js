// 2막 고유 장비 특수효과 (구현 57번, content/equipment-act2.md). 화면을 모른다. 데이터는 data/game_equipment.js의 fx.
// gearfx.js가 너무 커지지 않게 2막 효과는 여기 모은다. 전투 규칙과 GearFx가 정해진 때에 이 함수들을 부른다.
// "이동" = 카드로 자리를 옮기는 것과 앞 대원이 쓰러져 앞으로 당겨지는 것 모두 (u.movedAll)
const GearFx2 = {
  get: function (u) { return (u && u.gfx) || {}; },
  // ---- 계산 ----
  // 피해 % (GearFx.dmgPct): 결투의 예법(받는 쪽), 돌격(주는 쪽)
  dmgPct: function (src, t, f, card) {
    const g = GearFx2.get(t);
    let p = 0;
    if (t && src && g.duelGuard && src.side !== t.side && ((src.status.challenge && src.challengeBy === t.uid) || Status.has(t, "taunt"))) p -= g.duelGuard; // 기사단장의 투구
    if (card && card.chargeB) p += card.chargeB; // 기병의 창: 이동한 턴의 다음 공격 카드
    if (card && card.faceA) p += card.faceA; // 일식의 흉갑: 방어 카드 뒤의 공격 카드
    if (t && g.backstage && t.pos >= 3) p -= g.backstage; // 성가대의 장화: 무대 뒤
    if (t && t.harmonyIn && f && f.kind === "mag" && src && src.side !== t.side) p -= t.harmonyIn; // 성가대의 제의: 화음 (바로 앞뒤 칸 아군)
    const s = GearFx2.get(src);
    if (src && t && src.side !== t.side) {
      if (s.heretic && Mon.hasBuff(t)) p += s.heretic; // 심문관의 법의: 버프를 가진 적
      if (s.sentence && f && f.kind === "mag") p += Math.min(s.sentence.max, s.sentence.per * (src.exN || 0)); // 재판장의 장부: 이번 전투 제외된 아군 카드 1장당
    }
    return p;
  },
  // 방어막 % (GearFx.shieldPct): 결속 (아군 전원 방어 카드)
  shieldPct: function (src, card) {
    const g = GearFx2.get(src), d = card && GAME_CARDS[card.id];
    return (g.allShield && d && d.type === "defense" && d.target === "allyAll" ? g.allShield : 0) + (card && card.faceS ? card.faceS : 0); // 결속, 일식의 흉갑
  },
  // 비용 깎기 (GearFx.cost): 봉헌 (일회용 카드)
  costCut: function (st, owner, d) {
    const g = GearFx2.get(owner);
    return (g.onceCut && d.once ? g.onceCut : 0) + (g.silence && owner.silenceCut ? g.silence : 0) + (owner.tempoCut || 0); // 봉헌, 묵비권, 템포
  },
  // 관통 % 더하기: 꿰뚫기 (단일 대상 공격)
  pierce: function (owner) { return GearFx2.get(owner).pierce || 0; },

  // ---- 전투 흐름 ----
  // 아군 턴 시작 (GearFx.turnStart, 방어막이 사라진 뒤): 턴당 표시 지우기, 함께 선다
  turnStart: function (st) {
    const A = BattleState.living(st, "ally");
    A.forEach(function (u) {
      const g = GearFx2.get(u);
      u.chargeUsed = false; u.hoofN = 0; u.anointN = 0; u.sealN = 0; u.faceDef = 0; u.faceAtk = 0; u.sinN = 0; u.playedTurn = false; u.tempoN = 0; u.tempoCut = 0; u.chorusN = 0;
      if (g.standTogether && A.length >= g.standTogether.min) { // 결속의 방패
        Events.emit(st, "gear_fx", { unit: u.uid, fx: "standTogether" });
        Combat.gainShield(st, u, Fx.calc(u, u, { op: "shield", stat: "def", k: g.standTogether.k }));
      }
    });
    st.turnOwners = []; st.movementDone = false; // 지휘봉: 악장
  },
  // 아군 턴 시작 뽑기 뒤 (GearFx.afterDraw): 판결문 (재판장의 장부)
  afterDraw: function (st) {
    BattleState.living(st, "ally").forEach(function (u) {
      const w = GearFx2.get(u).writ;
      if (w) Piles.makeTemp(st, u, w, 1);
    });
  },
  // 아군 턴 끝 (GearFx.turnEnd, 손패를 버리기 전): 차오름 (달의 파편), 묵비권 (판관의 두건)
  turnEnd: function (st) {
    const A = BattleState.living(st, "ally");
    A.forEach(function (u) {
      const g = GearFx2.get(u);
      if (g.silence) u.silenceCut = !u.playedTurn;
      if (g.waxing && A.length > 1) {
        const r = function (x) { return x.hp / x.maxHp; }, hi = A.reduce(function (a, b) { return r(b) > r(a) ? b : a; }), lo = Mon.lowest(A);
        if (r(hi) - r(lo) >= g.waxing.gap - 1e-9) { Events.emit(st, "gear_fx", { unit: u.uid, fx: "waxing", target: lo.uid }); Fx.heal(st, lo, Fx.calc(u, lo, { op: "heal", stat: "mag", k: g.waxing.k })); }
      }
    });
  },
  // 카드를 쓸 때 (GearFx.onPlay): 돌격 (이번 턴 이동했으면 다음 공격 카드, 턴당 1번)
  // 두 얼굴 (일식의 흉갑): 받은 보너스를 이 카드가 쓰고, 다음 반대 종류 카드에 보너스. 묵비권·템포는 이 카드로 끝. 악장 (지휘봉), 합창 (성가대의 장화)
  onPlay: function (st, owner, d, c) {
    const g = GearFx2.get(owner);
    if (g.charge && owner.movedAll && !owner.chargeUsed && d.type === "attack") { owner.chargeUsed = true; c.chargeB = g.charge; Events.emit(st, "gear_fx", { unit: owner.uid, fx: "charge" }); }
    if (g.twoFace) {
      if ((d.type === "defense" && owner.faceDef) || (d.type === "attack" && owner.faceAtk)) GearFx.fire(st, owner, "twoFace");
      if (d.type === "defense" && owner.faceDef) { c.faceS = owner.faceDef; owner.faceDef = 0; }
      if (d.type === "attack" && owner.faceAtk) { c.faceA = owner.faceAtk; owner.faceAtk = 0; }
      if (d.type === "attack") owner.faceDef = g.twoFace.def;
      if (d.type === "defense") owner.faceAtk = g.twoFace.atk;
    }
    owner.playedTurn = true; owner.silenceCut = false; owner.tempoCut = 0;
    st.turnOwners = st.turnOwners || [];
    if (st.turnOwners.indexOf(owner.uid) < 0) st.turnOwners.push(owner.uid);
    const mvU = BattleState.living(st, "ally").find(function (u) { return GearFx2.get(u).movement; }), mv = mvU && GearFx2.get(mvU).movement; // mvU = 지휘봉을 든 대원
    if (mv && !st.movementDone && st.turnOwners.length >= mv.need) { st.movementDone = true; Events.emit(st, "gear_fx", { unit: mvU.uid, fx: "movement" }); Fx.addAp(st, mv.ap); }
    if (g.chorusDraw && d.target === "allyAll" && (owner.chorusN || 0) < g.chorusDraw.perTurn) { owner.chorusN = (owner.chorusN || 0) + 1; GearFx.fire(st, owner, "chorusDraw"); Piles.draw(st, g.chorusDraw.n); }
  },
  afterCard: function (c) { if (c) { delete c.chargeB; delete c.faceA; delete c.faceS; } },
  // 한 대상의 타격이 모두 끝난 뒤 (GearFx.afterTarget, 대상이 살아 있을 때): 정오 (해의 파편), 죄의 무게 (심문관의 법의), 고발 (판관의 두건)
  afterTarget: function (st, owner, t, card) {
    const s = GearFx2.get(owner), d = card && GAME_CARDS[card.id];
    if (s.noonBurn && card && card.multi) { GearFx.fire(st, owner, "noonBurn"); Status.apply(st, t, "burn", s.noonBurn, owner); }
    if (s.sinWeight && Status.has(t, "brand") && (owner.sinN || 0) < s.sinWeight.perTurn) { owner.sinN = (owner.sinN || 0) + 1; GearFx.fire(st, owner, "sinWeight"); Status.apply(st, t, "weak", s.sinWeight.n, owner); }
    if (s.accuse && d && d.type === "attack" && !owner.atkUsed) { GearFx.fire(st, owner, "accuse"); Status.apply(st, t, "brand", s.accuse, owner); }
  },
  // 다른 아군이 쓰러졌을 때 (GearFx.onDeath): 남은 하나 (일식의 흉갑)
  onAllyDeath: function (st, t) {
    BattleState.living(st, "ally").forEach(function (u) {
      const l = GearFx2.get(u).lastOne;
      if (!l || u === t) return;
      Events.emit(st, "gear_fx", { unit: u.uid, fx: "lastOne" });
      Status.apply(st, u, "rage", l.rage, u);
      Fx.heal(st, u, Math.floor(u.maxHp * l.heal));
    });
  },
  // 파티가 받는 망각 -n (성가대의 제의: 끝난 노래, 착용한 대원이 살아 있으면)
  endSong: function (st, u, key) {
    if (key !== "oblivion" || u.side !== "ally") return 0;
    return BattleState.living(st, "ally").reduce(function (m, x) { return Math.max(m, GearFx2.get(x).endSong || 0); }, 0);
  },
  // 화음 (성가대의 제의): 바로 앞뒤 칸 아군 표시. 자리가 바뀌거나 쓰러질 때 다시 센다
  refresh: function (st) {
    st.allies.forEach(function (u) { u.harmonyIn = 0; });
    BattleState.living(st, "ally").forEach(function (h) {
      const n = GearFx2.get(h).harmony;
      if (!n) return;
      [BattleState.unitAt(st, "ally", h.pos - 1), BattleState.unitAt(st, "ally", h.pos + (h.size || 1))].forEach(function (x) { if (x && x !== h && x.hp > 0) x.harmonyIn = Math.max(x.harmonyIn || 0, n); });
    });
  },
  // 자리를 옮겼을 때 (Pos.setPos): 발굽 소리 (방어막, 턴당 n번)
  onMove: function (st, u) {
    GearFx2.refresh(st);
    const tp = GearFx2.get(u).tempo; // 지휘봉: 템포 (아군 턴에 이동하면 다음 카드 비용 -n, 턴당 n번)
    if (tp && st.phase === "player" && u.hp > 0 && (u.tempoN || 0) < tp.perTurn) { u.tempoN = (u.tempoN || 0) + 1; u.tempoCut = tp.n; Events.emit(st, "gear_fx", { unit: u.uid, fx: "tempo" }); }
    const h = GearFx2.get(u).hoof;
    if (!h || u.hp <= 0 || (u.hoofN || 0) >= h.perTurn) return;
    u.hoofN = (u.hoofN || 0) + 1;
    Events.emit(st, "gear_fx", { unit: u.uid, fx: "hoof" });
    Combat.gainShield(st, u, Fx.calc(u, u, { op: "shield", stat: "def", k: h.k }));
  },
  // 이 대원이 아군을 회복했을 때 (Fx heal): 축성 (성유, 턴당 n번)
  onHeal: function (st, owner, t) {
    const a = GearFx2.get(owner).anointHeal;
    if (!a || !owner || t.side !== owner.side || t.hp <= 0 || (owner.anointN || 0) >= a.perTurn) return;
    owner.anointN = (owner.anointN || 0) + 1;
    GearFx.fire(st, owner, "anointHeal");
    Status.apply(st, t, "anoint", a.n, owner);
  },
  // 아군 카드가 제외될 때 (Trait.onExile): 봉인 (그 카드 주인에게 방어막, 턴당 n번)
  onExile: function (st, c) {
    st.allies.forEach(function (x) { x.exN = (x.exN || 0) + 1; }); // 형량 (재판장의 장부): 이번 전투 제외된 아군 카드 수
    const u = c && BattleState.unitById(st, c.owner), s = u && GearFx2.get(u).sealShield;
    if (!s || u.hp <= 0 || (u.sealN || 0) >= s.perTurn) return;
    u.sealN = (u.sealN || 0) + 1;
    Events.emit(st, "gear_fx", { unit: u.uid, fx: "sealShield" });
    Combat.gainShield(st, u, Fx.calc(u, u, { op: "shield", stat: "def", k: s.k }));
  },
};
