// 카드·적 행동의 효과 실행과 계산 규칙 (구현 11번~, content/cards.md "키워드", GAME_DESIGN.md 2-5). 화면을 모른다.
// 효과(fx) 하나: { op, ... }. 한 카드의 효과는 적힌 순서대로, 대상마다 실행한다.
//   dmg        { kind: 'phys'|'mag', stat, k, hits: 연타 N, drain: 흡수 비율(0.5 = 50%) }
//   breakShield 방어막 파괴: 대상의 방어막을 모두 없앤다 (피해보다 앞에 적는다)
//   shield     { stat, k }          방어막
//   heal       { stat, k }          회복 (최대 체력을 넘지 않는다, 쓰러진 유닛은 안 된다)
//   sacrifice  { k }                희생: 쓰는 사람이 최대 체력 × k를 잃는다 (피해가 아니다)
//   ap         { n }                행동력 +n (최대 100)
//   onKill     { fx: [...] }        처치: 이 카드(행동)로 상대를 쓰러뜨렸으면 안의 효과를 실행
//   to: 'self'(쓰는 사람) | 'allies'(쓰는 쪽 전원) | 'foes'(상대 전원). 없으면 카드의 대상
//   stat에는 atk·def·mag·maxHp를 쓸 수 있다
const Fx = {
  // ---- 계산 (2-5): 스탯 × 계수 → % 증감을 모두 더해 곱한다(합계가 -100% 아래면 0) → 소수점 버림 ----
  // % 증감 합계. 상태 이상(13번)·정수 특성·장비가 여기에 더한다. u.mods = { dmgOut, dmgIn, shield, heal } (%)
  pct: function (src, t, kind) {
    let p = 0;
    if (kind === "dmg") { if (src && src.mods) p += src.mods.dmgOut || 0; if (t && t.mods) p += t.mods.dmgIn || 0; }
    else if (src && src.mods) p += src.mods[kind] || 0;
    return p;
  },
  base: function (u, f) { return (u[f.stat] || 0) * f.k; },
  // 최종 수치. t가 없으면 받는 쪽 증감은 빼고 계산한다 (카드에 보여 줄 값)
  calc: function (src, t, f) {
    const kind = f.op === "dmg" ? "dmg" : f.op;
    return Math.floor(Fx.base(src, f) * Math.max(0, 1 + Fx.pct(src, t, kind) / 100));
  },
  sacrificeAmount: function (u, f) { return Math.floor(u.maxHp * f.k); },

  // 효과가 맞힐 유닛
  targetsOf: function (st, ctx, f) {
    const side = ctx.owner.side, other = side === "ally" ? "enemy" : "ally";
    if (f.to === "self") return [ctx.owner];
    if (f.to === "allies") return BattleState.living(st, side);
    if (f.to === "foes") return BattleState.living(st, other);
    return ctx.targets;
  },

  // 효과 목록 실행. ctx = { owner: 쓰는 유닛, targets: [유닛], kills: 쓰러뜨린 수 }
  run: function (st, ctx, list) {
    list.forEach(function (f) {
      if (st.over && f.op !== "ap") return;
      Fx.one(st, ctx, f);
    });
  },
  one: function (st, ctx, f) {
    const owner = ctx.owner, tl = Fx.targetsOf(st, ctx, f);
    switch (f.op) {
      case "dmg":
        tl.forEach(function (t) {
          for (let h = 0; h < (f.hits || 1); h++) { // 연타: 타격마다 따로 계산
            if (t.hp <= 0) break;
            const lost = Combat.damage(st, owner, t, Fx.calc(owner, t, f), f.kind);
            if (t.hp <= 0 && t.side !== owner.side) ctx.kills++;
            if (f.drain && lost > 0) Fx.heal(st, owner, Math.floor(lost * f.drain));
          }
        });
        break;
      case "breakShield":
        tl.forEach(function (t) {
          if (t.hp > 0 && t.shield > 0) { Events.emit(st, "shield", { unit: t.uid, amount: -t.shield, value: 0, broken: true }); t.shield = 0; }
        });
        break;
      case "shield": tl.forEach(function (t) { if (t.hp > 0) Combat.gainShield(st, t, Fx.calc(owner, t, f)); }); break;
      case "heal": tl.forEach(function (t) { Fx.heal(st, t, Fx.calc(owner, t, f)); }); break;
      case "sacrifice": {
        const n = Math.min(owner.hp, Fx.sacrificeAmount(owner, f));
        owner.hp -= n;
        Events.emit(st, "sacrifice", { unit: owner.uid, amount: n, left: owner.hp });
        break;
      }
      case "ap": {
        const before = st.ap;
        st.ap = Math.min(st.apMax, st.ap + f.n);
        Events.emit(st, "ap", { from: before, to: st.ap, gain: f.n, fx: true });
        break;
      }
      case "onKill": if (ctx.kills > 0) Fx.run(st, ctx, f.fx); break;
    }
  },
  // 회복: 최대 체력까지. 쓰러진 유닛은 회복하지 않는다
  heal: function (st, u, n) {
    if (u.hp <= 0 || n <= 0) return 0;
    const got = Math.min(n, u.maxHp - u.hp);
    u.hp += got;
    Events.emit(st, "heal", { unit: u.uid, amount: got, left: u.hp });
    return got;
  },
  // 카드를 쓸 수 없게 하는 효과 (희생: 남은 체력이 희생량 이하)
  blocker: function (owner, list) {
    for (let i = 0; i < list.length; i++) {
      if (list[i].op === "sacrifice" && owner.hp <= Fx.sacrificeAmount(owner, list[i])) return TEXT.battle.noHp;
    }
    return null;
  },
};
