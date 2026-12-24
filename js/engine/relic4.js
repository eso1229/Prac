// 4막부터 나오는 유물의 규칙 (4막 구현 5번, content/relics.md). 화면을 모른다. 데이터는 data/relics.js, 공통 규칙은 js/engine/relic.js
const Relic4 = {
  // 전투에서 이긴 뒤 얻는 식량 (Run.finishBattle): 빵 배급표
  winFood: function (list, turn) { const q = Relic.fxOf(list).quickFood; return q && turn <= q.turn ? q.n : 0; },
  // 정수 칸 +1 (빈 왕좌): 얻을 때와 대원이 들어올 때. 대원에게 적어 두고 Level.slots가 읽는다
  seats: function (list, members) { const n = (Relic.fxOf(list).seat || {}).n || 0; if (n) members.forEach(function (m) { m.seat = n; }); },
  // 왕의 발자국: 이 턴이 그 턴인가
  march: function (st) { const m = Relic.fx(st).march; return m && m.turns.indexOf(st.turn) >= 0 ? m : null; },
  // 비용 -n (Relic.costCut): 벗어 둔 왕관
  costCut: function (st, d) { const b = Relic.fx(st).bigCut; return b && d.cost >= b.cost && !(st.rc || {}).bigCut ? b.n : 0; },
  // 카드를 쓸 때 (Relic.onPlay)
  onPlay: function (st) {
    const R = Relic.fx(st), d = st.playing && GAME_CARDS[st.playing.id];
    if (!d) return;
    if (R.bigCut && d.cost >= R.bigCut.cost && Relic.count(st, "bigCut", 1)) Relic.emit(st, "doffedCrown");
    if (R.allTypes) { // 거꾸로 단 문장
      const t = st.rc.types = st.rc.types || {};
      t[d.type] = true;
      if (t.attack && t.defense && t.skill && Relic.count(st, "allTypes", 1)) { Relic.emit(st, "upsideCrest"); Fx.addAp(st, R.allTypes); }
    }
  },
  // 아군 턴 끝: 맨발의 흙
  turnEnd: function (st) {
    const k = Relic.fx(st).restGuard, L = k ? BattleState.living(st, "ally").filter(function (u) { return u.playedOn !== st.turn; }) : [];
    if (L.length) Relic.emit(st, "barefootDirt");
    L.forEach(function (u) { Combat.gainShield(st, u, Math.floor(u.def * k)); });
  },
  // 대원이 체력을 잃은 뒤 (피해, 희생): 무릎 닳은 방석. 적 턴이면 다음 턴으로 미룬다
  onLoss: function (st, u) {
    const h = Relic.fx(st).halfDraw;
    if (!h || u.side !== "ally" || u.hp <= 0 || u.cushion || u.hp >= u.maxHp * h.below) return;
    u.cushion = true;
    Relic.emit(st, "wornCushion");
    if (st.phase === "enemy") { st.reserve = (st.reserve || 0) + h.ap; st.handBonus = (st.handBonus || 0) + h.draw; }
    else { Fx.addAp(st, h.ap); Piles.draw(st, h.draw); }
  },
  // 적의 디버프가 사라졌을 때 (Status): 귀가 달린 상자
  onFade: function (st, u, key) {
    const k = Relic.fx(st).fadeHit;
    if (!k || u.side !== "enemy" || u.hp <= 0 || st.over || GAME_STATUS[key].type !== "debuff") return;
    const m = Math.max.apply(null, BattleState.living(st, "ally").map(function (a) { return a.mag || 0; }).concat(0));
    Relic.emit(st, "earBox");
    Combat.damage(st, null, u, Math.floor(m * k), "mag");
  },
};
