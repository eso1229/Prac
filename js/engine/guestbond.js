// 선술집 인연. 수식어와 별개로 전용 정수의 주인이 살아 있어야 파티 효과가 이어진다.
// 전투 상태에만 기록한다. 미리보기에서는 복사본을 같은 순서로 처리한다.
const GuestBond = {
  holder(st, key) {
    return st.allies?.find(u => u.hp > 0 && Trait.get(u)[key]);
  },
  start(st) {
    for (const u of st.allies) {
      if (u.bondUses) u.bondUses = 0;
      if (u.relayOwner) delete u.relayOwner;
    }
  },
  gauges(u) {
    const traits = Trait.get(u);
    if (traits.whiteThread) return [{ key:"whiteThread", value:u.thread || 0, max:GuestBond.capacity(u) }];
    const key = ["relayStrike","moorLine","royalWrit"].find(k => traits[k]);
    return key ? [{ key, remaining:true, value:traits[key].limit - (u.bondUses || 0), max:traits[key].limit }] : [];
  },
  signal(st, u, key, value) {
    Events.emit(st, "guest_bond", { unit:u.uid, key, value });
  },
  use(st, u, key, outcome) {
    const limit = Trait.get(u)[key].limit;
    if ((u.bondUses || 0) >= limit) return false;
    u.bondUses = (u.bondUses || 0) + 1;
    GuestBond.signal(st, u, outcome || key, limit - u.bondUses);
    return true;
  },
  hit(st, u, t, kind, stat, k) {
    if (u.hp <= 0 || t.hp <= 0 || st.over) return;
    const n = Fx.calc(u, t, {op:"dmg", kind, stat, k});
    Combat.damage(st, u, t, n, kind);
    if (t.hp <= 0) Trait.onKill(st, u);
  },
  // 카드 효과가 끝난 시점에 한 번. 다단 공격과 선택 후 재개도 카드 한 장으로 센다.
  after(st, ctx) {
    const {owner, card, targets} = ctx;
    if (!card || owner.side !== "ally" || st.over || !st.allies?.some(u => u.traits?.relayStrike || u.traits?.royalWrit)) return;
    const enemies = BattleState.living(st, "enemy");
    if (!enemies.length) return;
    const liv = GuestBond.holder(st, "relayStrike");
    if (liv && Combat.data(card).type === "attack") {
      const last = liv.relayOwner;
      liv.relayOwner = owner.uid;
      if (last && last !== owner.uid && GuestBond.use(st, liv, "relayStrike")) {
        const rule = Trait.get(liv).relayStrike;
        Fx.addAp(st, rule.ap);
        Piles.draw(st, rule.draw);
      }
    }
    const cas = GuestBond.holder(st, "royalWrit");
    if (!cas) return;
    const rule = Trait.get(cas).royalWrit;
    if (!targets.some(t => t.side === "enemy" && t.hp > 0 && Status.debuffs(t).length >= rule.need)) return;
    if (!GuestBond.use(st, cas, "royalWrit")) return;
    const living = BattleState.living(st, "enemy"), k = living.length === 1 ? rule.single : rule.all;
    living.forEach(t => GuestBond.hit(st, cas, t, "mag", "mag", k));
  },
  // 카드별 첫 유효 대상. 방향 선택을 기다리는 동안에도 같은 사용에 속한다.
  move(st, ctx, t, moved) {
    if (!ctx.card || ctx.owner.side !== "ally" || t.side !== "enemy" || ctx.moored || st.over) return;
    const dog = GuestBond.holder(st, "moorLine");
    if (!dog || !GuestBond.use(st, dog, "moorLine", moved ? "moorLine" : "anchorHit")) return;
    ctx.moored = true;
    const rule = Trait.get(dog).moorLine;
    if (!moved) GuestBond.hit(st, dog, t, "phys", "def", rule.hit);
    else BattleState.living(st, "ally").forEach(u => {
      Combat.gainShield(st, u, Fx.calc(dog, u, { op:"shield", stat:"def", k:rule.shield }));
    });
  },
  capacity(eir) { return Math.floor(eir.mag * Trait.get(eir).whiteThread.cap); },
  // 실제 회복과 넘친 회복을 합해 보관한다. 사혈이 가져간 양은 제외한다.
  weave(st, target, n) {
    if (target.side !== "ally" || n <= 0 || st.over) return;
    const eir = GuestBond.holder(st, "whiteThread");
    if (!eir) return;
    const old = eir.thread || 0;
    eir.thread = Math.min(GuestBond.capacity(eir), old + Math.floor(n * Trait.get(eir).whiteThread.share));
    if (eir.thread > old) GuestBond.signal(st, eir, "whiteThread", eir.thread - old);
  },
  // 개인 방어막 다음에 파티 공용 실을 소모한다. 상태 피해, 관통, 희생에는 쓰지 않는다.
  absorb(st, src, t, n) {
    if (n <= 0 || src?.side !== "enemy" || t.side !== "ally") return 0;
    const eir = GuestBond.holder(st, "whiteThread");
    if (!eir?.thread) return 0;
    const used = Math.min(n, eir.thread);
    eir.thread -= used;
    GuestBond.signal(st, eir, "threadGuard", used);
    return used;
  },
};
