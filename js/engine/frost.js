// 3막의 얼음 규칙 (3막 구현 1번~, content/act3.md "새 장치"): 얼음 껍질, 서리(언 카드), 벼린 얼음, 아군 빙결을 쓰는 적. 화면을 모른다. 수치는 data/game_status.js
// 언 카드 = 카드의 ice가 지금 아군 턴 번호와 같은 카드 (턴이 바뀌면 저절로 녹는다)
const Frost = {
  // ---- 공격 한 번 (Combat.damage가 부른다): 한기 가죽 → 얼음 껍질(피해가 줄고 1겹 깨진다). 줄어든 피해를 돌려준다 ----
  // 상대편의 공격만. 상태 이상 피해(src 없음)와 자기편이 준 피해는 그대로다
  hit: function (st, src, t, n) {
    if (!src || src.side === t.side || n <= 0) return n;
    if (Status.has(src, "honed") && src.hitList && src.hitList.indexOf(t.uid) < 0) src.hitList.push(t.uid);
    if (t.parts) n = Colossus.hit(st, t, n); // 거신의 부위 (boss3.js)
    if (t.snow > 0) t.snow--; // 눈발이 흩어진다
    const h = Mon.passive(t).coldHide;
    const hc = Trait3.hideCut(st, t); // 삼킨 얼음의 정수
    if (hc) n = Math.floor(n * (1 - hc / 100));
    if (h) n = Math.floor(n * (1 - Math.min(h.max, h.per * Frost.total(st)) / 100));
    if (Status.has(t, "iceShell")) {
      const d = GAME_STATUS.iceShell;
      n = Math.floor(n * (1 + (t.side === "ally" ? d.allyAttackIn : d.attackIn) / 100));
      Frost.peel(st, t, 1);
      Trait3.onPeel(st, src, t); // 서리 껍질의 정수
    }
    return n;
  },
  // 껍질 n겹이 깨진다
  peel: function (st, t, n) {
    const v = t.status.iceShell || 0;
    if (v <= 0) return;
    if (v - n <= 0) Status.remove(st, t, "iceShell");
    else { t.status.iceShell = v - n; Events.emit(st, "status", { unit: t.uid, key: "iceShell", from: v, value: v - n }); }
  },
  // 아군에게 걸린 빙결 합계
  total: function (st) { return BattleState.living(st, "ally").reduce(function (n, u) { return n + (u.status.freeze || 0); }, 0); },
  // 빙결이 가장 많은 아군들 (아무도 없으면 빈 목록)
  mostFrozen: function (list) {
    const m = Math.max.apply(null, list.map(function (u) { return u.status.freeze || 0; }));
    return m > 0 ? list.filter(function (u) { return u.status.freeze === m; }) : [];
  },

  // ---- 벼린 얼음: 공격한 상대마다 빙결 +1 (행동 하나에 한 번씩) ----
  actStart: function (u) { u.hitList = []; },
  actEnd: function (st, u) {
    const l = u.hitList || [];
    delete u.hitList;
    l.forEach(function (id) { const t = BattleState.unitById(st, id); if (t && t.hp > 0) Status.apply(st, t, "freeze", 1, u); });
  },

  // ---- 서리: 카드를 뽑은 뒤 손패의 무작위 N장이 언다 (N = 대원 중 가장 큰 스택) ----
  freezeHand: function (st) {
    const A = BattleState.living(st, "ally"), n = A.reduce(function (m, u) { return Math.max(m, u.status.frost || 0); }, 0);
    if (!n) return;
    A.forEach(function (u) { if (u.status.frost) Status.remove(st, u, "frost"); });
    const pool = st.hand.slice(), out = [];
    for (let i = 0; i < n && pool.length; i++) { const c = Rng.pick(st.rng, pool); pool.splice(pool.indexOf(c), 1); c.ice = st.turn; out.push(c.uid); }
    if (out.length) Events.emit(st, "freeze_hand", { cards: out });
  },
  iced: function (st, c) { return c.ice === st.turn; },
  cost: function (st, c) { return Frost.iced(st, c) ? GAME_STATUS.frost.costPlus : 0; },
  // 화상을 거는 카드를 쓰면 손패가 모두 녹는다
  onPlay: function (st, d, c) {
    if (c && Frost.iced(st, c)) Trait3.onIced(st); // 언 카드를 썼다 (훔친 온기의 정수)
    if (!st.hand.some(function (c) { return Frost.iced(st, c); }) || !Frost.burns(d.fx)) return;
    st.hand.forEach(function (c) { delete c.ice; });
    Events.emit(st, "thaw_hand", {});
  },
  burns: function (list) { return (list || []).some(function (f) { return (f.op === "status" && f.key === "burn") || Frost.burns(f.fx); }); },
  // 아군 턴 끝: 남은 언 카드 수를 적어 둔다 / 적 턴 시작: 온기 도둑이 그만큼 방어막을 얻는다
  countLeft: function (st) { st.iceLeft = st.hand.filter(function (c) { return Frost.iced(st, c); }).length; },
  enemyTurnStart: function (st) {
    const n = st.iceLeft || 0;
    st.iceLeft = 0;
    Lake.strike(st); // 비친 카드가 되돌아온다 (boss3.js)
    Frost.wakeCheck(st); // 근위대장이 스스로 깨어난다
    if (n) BattleState.living(st, "enemy").forEach(function (u) { const w = Mon.passive(u).warmth; if (w) Combat.gainShield(st, u, w * n); });
  },
  // 들이마시기: 상대 전원의 상태를 n씩 없애고, 없앤 스택마다 최대 체력의 heal만큼 회복
  inhale: function (st, owner, tl, f) {
    const got = tl.reduce(function (s, t) { const n = Math.min(f.n, t.status[f.key] || 0); if (n) Status.reduce(st, t, f.key, n); return s + n; }, 0);
    if (got) Fx.heal(st, owner, Math.floor(owner.maxHp * f.heal * got));
  },

  // ---- 3막 엘리트 (content/enemies-act3-elite.md) ----
  // 나올 때: 얼어 있는 턴 수, 처음 눈발
  prepare: function (u) {
    Colossus.prepare(u); // 거신의 부위
    const p = Mon.passive(u);
    if (p.sleep) u.sleep = p.sleep.turns;
    if (p.snow) u.snow = p.snow.start;
  },
  // 껍질이 모두 사라지면 얼어 있던 유닛이 깨어난다. 그 턴의 행동은 쉰다
  shellGone: function (st, u) {
    if (!u.sleep) return;
    u.sleep = 0;
    u.intent = { act: "iceStance", target: null, chain: true };
    Events.emit(st, "wake", { unit: u.uid });
  },
  // 얼어 있는 동안의 행동 (마지막 턴에는 깨어나서 할 행동을 미리 보여 준다). 없으면 null
  sleepAct: function (u) { return u.sleep > 1 ? Combat.act(u, "iceStance") : null; },
  // 적 턴 시작: 얼어 있는 턴 -1, 0이면 스스로 깨어난다 (격앙은 이번 턴부터 센다)
  wakeCheck: function (st) {
    BattleState.living(st, "enemy").forEach(function (u) {
      if (!u.sleep || --u.sleep > 0) return;
      Events.emit(st, "wake", { unit: u.uid, self: true });
      Status.apply(st, u, "rage", Mon.passive(u).sleep.rage, u);
      if (u.fresh) delete u.fresh.rage;
    });
  },
  // 주는 피해 %: 흐트러짐 없이(이번 아군 턴에 체력을 잃지 않았다), 눈발
  dmgPct: function (src) {
    const p = Mon.passive(src);
    return (p.poise && !src.sleep && !src.scratched ? p.poise : 0) + (p.snow ? (src.snow || 0) * p.snow.pct : 0);
  },
  // 피해를 받은 뒤 (Combat.damage): 체력을 잃었나, 산파가 받아 낸다, 아이가 쓰러졌다
  afterDamage: function (st, src, t, lost) {
    if (t.side !== "enemy") return;
    if (lost > 0) t.scratched = true;
    if (t.hp > 0 && !t.caught) {
      const m = BattleState.living(st, "enemy").find(function (x) { return x !== t && Mon.passive(x).catcher; }), c = m && Mon.passive(m).catcher;
      if (c && t.hp < t.maxHp * c.below) { t.caught = true; Status.apply(st, t, "iceShell", c.shell, m); }
    }
    if (t.hp <= 0 && t.summon && src && src.side === "ally") {
      const m = BattleState.unitById(st, t.summoner), n = m && m.hp > 0 ? Mon.passive(m).kidRage : 0;
      if (n) Status.apply(st, m, "rage", n, m);
    }
  },
  enemyTurnEnd: function (st) {
    st.enemies.forEach(function (u) {
      u.scratched = false;
      const s = Mon.passive(u).snow;
      if (s && u.hp > 0) u.snow = Math.min(s.max, (u.snow || 0) + s.gain);
    });
  },
  // 칸 위에 보여 줄 수치
  gauges: function (u) {
    const p = Mon.passive(u);
    if (u.sleep) return [{ key: "wake", value: u.sleep }];
    if (p.poise && !u.scratched) return [{ key: "poise", value: "+" + p.poise + "%" }];
    return p.snow ? [{ key: "snow", value: u.snow || 0, max: p.snow.max }] : [];
  },
};
