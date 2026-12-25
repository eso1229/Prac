// 서약 판정 (구현 23·24번, content/bosses-act1.md 재의 신부, essences-list-2.md 서약의 정수). 화면을 모른다. 서약 종류는 data/game_bosses.js GAME_VOWS.
// 서약을 거는 유닛(holder): 재의 신부(보스, 기믹 'vow') 또는 서약의 정수(특성 vow)·재의 면사포(장비 gearVow)를 가진 대원. 둘 다 가지면 서약 하나로 둘 다 판정한다.
//   u.vows = 이번 아군 턴 서약 키 목록, u.vowTurn = { attack: 쓴 공격 카드 수, cost: 쓴 비용 합, broke: 위반 수, brokeKeys: { 어긴 서약: true } }
// 서약은 파티 전체가 쓰는 카드에 걸린다. 보스의 서약은 한 카드가 둘을 어겨도 위반 1번, 정수의 서약은 서약마다 따로 센다.
const Vow = {
  kinds: function (u) { return (u && u.side === "enemy" && Mon.data(u).vows) || GAME_VOWS; },
  // 지금 서약이 걸린 유닛들 (살아 있고 서약이 있는)
  holders: function (st) {
    return st.enemies.concat(st.allies).filter(function (u) { return u.hp > 0 && (u.vows || []).length; });
  },
  // 서약 n개 공개 (바로 앞 서약은 빼고, 모자라면 전부에서). 데이터 순서로 담는다
  reveal: function (st, u, n) {
    const all = Object.keys(Vow.kinds(u)), prev = u.vows || [];
    let pool = all.filter(function (k) { return prev.indexOf(k) < 0; });
    if (pool.length < n) pool = all.slice();
    const pick = [];
    while (pick.length < n && pool.length) { const k = Rng.pick(st.rng, pool); pick.push(k); pool = pool.filter(function (x) { return x !== k; }); }
    u.vows = all.filter(function (k) { return pick.indexOf(k) >= 0; });
    u.vowTurn = { attack: 0, cost: 0, broke: 0, brokeKeys: {} };
    if (n) Events.emit(st, "vow", { unit: u.uid, vows: u.vows.slice() });
  },
  // 혼례: 이번 턴 서약을 1개 더 (지금 걸리지 않은 것 중 무작위)
  extra: function (st, u) {
    if (!(u.vows || []).length) return;
    const left = Object.keys(Vow.kinds(u)).filter(function (k) { return u.vows.indexOf(k) < 0; });
    if (!left.length) return;
    const k = Rng.pick(st.rng, left), all = Object.keys(Vow.kinds(u));
    u.vows = all.filter(function (x) { return x === k || u.vows.indexOf(x) >= 0; });
    Events.emit(st, "vow", { unit: u.uid, vows: u.vows.slice(), added: k });
  },
  // 이 카드가 아군의 자리를 바꾸는가 (밀기·당기기·자리 교환이 아군에게 들어간다)
  movesAllies: function (st, c) {
    const d = Combat.data(c), t = Combat.spec(st, c).type;
    const allyCard = t === "self" || t.indexOf("ally") === 0;
    return d.fx.some(function (f) {
      if (!Pos.isMove(f)) return false;
      if (Pos.moveOps[f.op] === "owner") return true;
      return f.to ? (f.to === "self" || f.to === "allies") : allyCard;
    });
  },
  // holder의 서약 중 이 카드를 지금 쓰면 어기는 것
  breaksOf: function (st, h, c, paid) {
    // 사용 시점에는 일회성 할인이 사라졌으므로, 예고할 때만 비용을 계산한다.
    const cost = paid === undefined ? Combat.cost(st, c) : paid;
    const d = Combat.data(c), V = Vow.kinds(h), t = h.vowTurn || {};
    return (h.vows || []).filter(function (k) {
      if (k === "silence") return d.type === "skill";
      if (k === "peace") return d.type === "attack" && (t.attack || 0) >= 1;
      if (k === "obey") return Vow.movesAllies(st, c);
      if (k === "temper") return cost > 0 && (t.cost || 0) + cost > V.temper.costMax;
      return false;
    });
  },
  // 이 카드를 쓰면 어기는 서약이 있는가 (카드의 "위반" 표시)
  breaks: function (st, c) { return Vow.holders(st).some(function (h) { return Vow.breaksOf(st, h, c).length > 0; }); },
  // 카드를 쓸 때 (Combat.play, 비용을 낸 뒤): 어겼는지 보고 이번 턴 기록을 더한다. 벌은 카드 효과가 끝난 뒤 (afterPlay)
  onPlay: function (st, c, owner, cost) {
    Vow.holders(st).forEach(function (h) {
      const broke = Vow.breaksOf(st, h, c, cost), t = h.vowTurn = h.vowTurn || { attack: 0, cost: 0, broke: 0, brokeKeys: {} };
      t.brokeKeys = t.brokeKeys || {};
      if (Combat.data(c).type === "attack") t.attack++;
      t.cost += cost;
      if (!broke.length) return;
      t.broke += h.side === "enemy" ? 1 : broke.length;
      broke.forEach(function (k) { t.brokeKeys[k] = true; });
      (st.vowDue = st.vowDue || []).push({ holder: h.uid, owner: owner.uid, keys: broke });
    });
  },
  // 카드 효과가 끝난 뒤 (Piles.finishPlay): 위반의 벌. 그 사이 서약이 끝났으면 없던 일로
  afterPlay: function (st) {
    const due = st.vowDue || [];
    st.vowDue = null;
    due.forEach(function (d) {
      const h = BattleState.unitById(st, d.holder), a = BattleState.unitById(st, d.owner);
      if (!h || h.hp <= 0 || !(h.vows || []).length || !a) return;
      if (h.side === "enemy") { // 재의 신부: 카드 주인이 마법 피해(방어막 무시), 신부 면사포 +1
        const V = Mon.data(h).vow;
        a.vowBreaks = (a.vowBreaks || 0) + 1;
        Events.emit(st, "vow_break", { unit: a.uid, boss: h.uid, keys: d.keys });
        if (a.hp > 0) Combat.damage(st, h, a, Fx.calc(h, a, V.dmg), "mag", true);
        Boss.addVeil(st, h, V.breakVeil);
      } else { // 서약의 정수: 서약마다 정수를 가진 대원이 체력을 잃는다 (재의 면사포만이면 벌은 턴 끝에 면사포 -1)
        const v = Trait.get(h).vow;
        Events.emit(st, "vow_break", { unit: h.uid, holder: h.uid, keys: d.keys });
        if (v) d.keys.forEach(function () { if (h.hp > 0) Combat.damage(st, null, h, Math.floor(h.maxHp * v.hpLoss), "vow", true); });
      }
    });
  },
  // ---- 서약의 정수 (아군) ----
  allyTurnStart: function (st) {
    BattleState.living(st, "ally").forEach(function (u) { if (Trait.get(u).vow || GearFx.get(u).gearVow) Vow.reveal(st, u, 1); });
  },
  // 아군 턴 끝: 지킨 서약마다 비축 20, 이 대원 면사포 +1 (최대 3). 재의 면사포: 지킨 서약마다 +1, 어긴 서약마다 -1 (최대 3, 3강 4)
  allyTurnEnd: function (st) {
    BattleState.living(st, "ally").forEach(function (u) {
      const v = Trait.get(u).vow, gv = GearFx.get(u).gearVow && GearFx.get(u).veilStart;
      if ((!v && !gv) || !(u.vows || []).length) return;
      const bk = (u.vowTurn && u.vowTurn.brokeKeys) || {}, kept = u.vows.filter(function (k) { return !bk[k]; }).length;
      if (gv && kept && !v) Events.emit(st, "vow_kept", { unit: u.uid, n: kept });
      if (gv) Boss.addVeil(st, u, kept - (u.vows.length - kept), kept ? gv.max : 0);
      if (!v || !kept) return;
      Events.emit(st, "vow_kept", { unit: u.uid, n: kept });
      st.reserve = (st.reserve || 0) + v.reserve * kept;
      Events.emit(st, "reserve", { gain: v.reserve * kept, total: st.reserve });
      Boss.addVeil(st, u, v.veil * kept, v.veilMax);
    });
  },
};
