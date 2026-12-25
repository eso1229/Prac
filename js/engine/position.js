// 위치 규칙 (구현 15번, GAME_DESIGN.md 3-4, content/cards.md "위치")
// 밀기·당기기는 1칸씩, 매번 바로 옆 유닛과 자리를 바꾼다. 옆이 비었으면(맨 끝) 움직이지 않는다.
// 쓰러지면 뒤 칸 유닛이 앞으로 당겨진다. 그래서 유닛은 늘 1번 칸부터 빈틈없이 선다.
// 자리가 바뀌면 "move" 이벤트 { unit, from, to, why: 'push'|'pull'|'swap'|'fill' }
const Pos = {
  // 진흙·서약·이동 예고가 함께 쓰는 카드 효과 분류. 이동이 막혀도 카드 분류는 같다.
  moveOps: { push: "target", pull: "target", pushPull: "target", swap: "target",
    swapOwner: "owner", stepBack: "owner", toFront: "owner", toBack: "owner", wheel: "owner" },
  isMove: function (f) { return !!Pos.moveOps[f.op]; },
  // 방향 선택 직전 상태의 사본에서 실제 선택을 실행한다. 추가 당기기·빙판길도 반영한다.
  direction: function (st, dir) {
    const before = BattleState.unitById(st, st.pending.to);
    const copy = JSON.parse(JSON.stringify(st));
    Piles.choose(copy, [dir]);
    return Pos.forecast(st, copy, before, BattleState.unitById(copy, before.uid));
  },
  setPos: function (st, u, to, why) {
    if (u.pos === to) return;
    Events.emit(st, "move", { unit: u.uid, from: u.pos, to: to, why: why });
    u.pos = to;
    if (why !== "fill") u.moved = true; // 창 돌격 (질풍의 정수): 이번 턴 자리를 옮겼나 (앞칸 채우기는 빼고)
    u.movedAll = true; // 기병의 창: 앞칸 채우기도 이동
    GearFx2.onMove(st, u); // 말발굽 장화
    GearFx3.onMove(st, u); // 눈신발
  },
  // 당기기 비용과 실제 이동이 같은 이웃 칸을 검사한다.
  neighbor: function (st, u, dir) {
    if (!u || u.hp <= 0 || !Pos.movable(u) || Terrain.still(st)) return null;
    const other = BattleState.unitAt(st, u.side, u.pos + dir);
    return other && Pos.movable(other) ? other : null;
  },
  // dir: +1 = 뒤로(밀기), -1 = 앞으로(당기기). 움직인 칸 수를 돌려준다
  shift: function (st, u, dir, n) {
    let moved = 0;
    for (let i = 0; i < n && u.hp > 0; i++) {
      const o = Pos.neighbor(st, u, dir);
      if (!o) break; // 그런 유닛과는 자리를 바꾸지 않는다
      const why = dir > 0 ? "push" : "pull", p = u.pos;
      Pos.setPos(st, u, o.pos, why);
      Pos.setPos(st, o, p, why);
      moved++;
    }
    return moved;
  },
  // 같은 편 두 유닛의 자리를 바꾼다
  swap: function (st, a, b) {
    if (Terrain.still(st) || !a || !b || a === b || a.side !== b.side || a.hp <= 0 || b.hp <= 0 || !Pos.movable(a) || !Pos.movable(b)) return false;
    const p = a.pos;
    Pos.setPos(st, a, b.pos, "swap");
    Pos.setPos(st, b, p, "swap");
    return true;
  },
  // 밀기·당기기·자리 교환으로 움직일 수 있는가 (큰 보스, 묻힘은 안 된다)
  movable: function (u) { return (u.size || 1) === 1 && !Status.has(u, "buried"); },
  // 맨 앞(1번 칸)으로 끼어든다: 앞에 있던 유닛은 1칸씩 뒤로 (묘혈꾼 2페이즈)
  toFront: function (st, u) {
    if (u.hp <= 0 || u.pos === 1 || Terrain.still(st)) return;
    const from = u.pos;
    BattleState.living(st, u.side).filter(function (x) { return x !== u && x.pos < from; }).reverse()
      .forEach(function (x) { Pos.setPos(st, x, x.pos + (u.size || 1), "insert"); });
    Pos.setPos(st, u, 1, "insert");
  },
  // 쓰러진 뒤: 살아 있는 유닛을 1번 칸부터 다시 세운다 (뒤 칸이 앞으로)
  fill: function (st, side) {
    let p = 1; // 큰 보스는 통째로 당겨진다
    BattleState.living(st, side).forEach(function (u) { Pos.setPos(st, u, p, "fill"); p += u.size || 1; });
  },
  // 카드 실행 사본에서 위치와 함께 바뀐 효과를 찾는다. 동반 이동은 원래 칸으로 구분한다.
  forecast: function (st, copy, before, after) {
    const result = { from: before.pos, to: after.pos, changes: [] };
    if (before.pos === after.pos) return result;
    const areas = before.side === "ally" ? [Combat.zones(st), Combat.zones(copy)] : null;
    function effects(s, u) {
      const tr = Trait.get(u), passive = Mon.passive(u), guard = Mon.guardOf(s, u);
      return {
        zone: areas && areas[s === st ? 0 : 1].has(u.uid),
        guard: guard ? guard.uid : null,
        hide: Mon.willHide(s, u),
        weak: Mon.displaced(u) > 0,
        exposed: !!passive.stageFront && u.pos === 1,
        ranged: !!tr.backRow && u.pos >= tr.backRow.from,
        lead: !!tr.podium && u.pos === 1
      };
    }
    BattleState.living(st, before.side).forEach(function (a) {
      const b = BattleState.unitById(copy, a.uid);
      if (!b || b.hp <= 0) return;
      const old = effects(st, a), now = effects(copy, b);
      Object.keys(old).forEach(function (k) {
        if (old[k] !== now[k]) result.changes.push({ pos: a.pos, key: k, on: !!now[k] });
      });
    });
    return result;
  },
  // 칸 조건: 효과의 ownerPos [칸...]가 있으면 쓰는 유닛이 그 칸에 있을 때만 들어간다
  ok: function (u, f) { return !f.ownerPos || !!u.finaleOn || f.ownerPos.indexOf(u.pos) >= 0; }, // finaleOn: 마지막 악장 (모든 칸 효과)
};
