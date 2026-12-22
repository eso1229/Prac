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
    return p;
  },
  // 방어막 % (GearFx.shieldPct): 결속 (아군 전원 방어 카드)
  shieldPct: function (src, card) {
    const g = GearFx2.get(src), d = card && GAME_CARDS[card.id];
    return g.allShield && d && d.type === "defense" && d.target === "allyAll" ? g.allShield : 0;
  },
  // 비용 깎기 (GearFx.cost): 봉헌 (일회용 카드)
  costCut: function (st, owner, d) {
    const g = GearFx2.get(owner);
    return g.onceCut && d.once ? g.onceCut : 0;
  },
  // 관통 % 더하기: 꿰뚫기 (단일 대상 공격)
  pierce: function (owner) { return GearFx2.get(owner).pierce || 0; },

  // ---- 전투 흐름 ----
  // 아군 턴 시작 (GearFx.turnStart, 방어막이 사라진 뒤): 턴당 표시 지우기, 함께 선다
  turnStart: function (st) {
    const A = BattleState.living(st, "ally");
    A.forEach(function (u) {
      const g = GearFx2.get(u);
      u.chargeUsed = false; u.hoofN = 0; u.anointN = 0; u.sealN = 0;
      if (g.standTogether && A.length >= g.standTogether.min) { // 결속의 방패
        Events.emit(st, "gear_fx", { unit: u.uid, fx: "standTogether" });
        Combat.gainShield(st, u, Fx.calc(u, u, { op: "shield", stat: "def", k: g.standTogether.k }));
      }
    });
  },
  // 카드를 쓸 때 (GearFx.onPlay): 돌격 (이번 턴 이동했으면 다음 공격 카드, 턴당 1번)
  onPlay: function (st, owner, d, c) {
    const g = GearFx2.get(owner);
    if (g.charge && owner.movedAll && !owner.chargeUsed && d.type === "attack") { owner.chargeUsed = true; c.chargeB = g.charge; Events.emit(st, "gear_fx", { unit: owner.uid, fx: "charge" }); }
  },
  afterCard: function (c) { if (c) delete c.chargeB; },
  // 자리를 옮겼을 때 (Pos.setPos): 발굽 소리 (방어막, 턴당 n번)
  onMove: function (st, u) {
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
    Status.apply(st, t, "anoint", a.n, owner);
  },
  // 아군 카드가 제외될 때 (Trait.onExile): 봉인 (그 카드 주인에게 방어막, 턴당 n번)
  onExile: function (st, c) {
    const u = c && BattleState.unitById(st, c.owner), s = u && GearFx2.get(u).sealShield;
    if (!s || u.hp <= 0 || (u.sealN || 0) >= s.perTurn) return;
    u.sealN = (u.sealN || 0) + 1;
    Events.emit(st, "gear_fx", { unit: u.uid, fx: "seal" });
    Combat.gainShield(st, u, Fx.calc(u, u, { op: "shield", stat: "def", k: s.k }));
  },
};
