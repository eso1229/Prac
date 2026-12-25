// 상태 이상·버프 규칙 (구현 13번~, content/status.md). 화면을 모른다. 데이터는 data/game_status.js.
// 유닛의 u.status = { 키: 남은 턴 (중독은 X, 스택형은 스택) }, u.fresh = { 키: true } 이번 자기 턴에 새로 걸리거나 늘어난 것 (그 턴 끝에는 줄지 않는다)
const Status = {
  data: function (key) { return GAME_STATUS[key]; },
  has: function (u, key) { return !!(u && u.status && u.status[key] > 0); },
  // 지금이 그 유닛 편의 턴인가 (아군 턴 = player·choose, 적 턴 = enemy)
  ownTurn: function (st, u) { return u.side === "ally" ? (st.phase === "player" || st.phase === "choose" || st.phase === "start") : st.phase === "enemy"; },

  // 걸기. n = 턴 수(중독은 X, 스택형은 스택). src = 건 유닛(없어도 된다, 정수 특성용). 걸리면 true
  apply: function (st, u, key, n, src) {
    const d = Status.data(key);
    if (!d || !u || u.hp <= 0 || n <= 0) return false;
    if (d.playerOnly && u.side !== "ally") return false;
    if ((key === "exhaust" || key === "despair" || key === "fracture") && u.side === "ally") n -= Trait.fatigueCut(st, key); // 든든한 등
    n -= GearFx.shakeOff(u, key) + GearFx2.endSong(st, u, key); // 흙을 털고, 끝난 노래 (장비)
    n += Relic.statusPlus(st, u, key, src); // 약사의 붕대·검은 성배 (유물)
    if (n <= 0) { Events.emit(st, "status_resist", { unit: u.uid, key: key }); return false; }
    if ((d.type === "debuff" && Status.has(u, "ward")) || GearFx.immune(u, key) || (key === "stun" && Status.has(u, "stunGuard"))) { Events.emit(st, "status_resist", { unit: u.uid, key: key }); return false; } // 수호, 보스 기절 내성
    if (key === "stun" && GearFx3.noStun(st, u)) { Events.emit(st, "status_resist", { unit: u.uid, key: key }); return false; } // 넘어지지 않는다 (거신의 발목)
    if (GearFx3.turnBack(st, u, key, n, src)) return false; // 남의 얼굴 (비친 얼굴)
    n -= GearFx3.lessen(st, u, key); // 언 땅 (눈신발)
    if (n <= 0) { Events.emit(st, "status_resist", { unit: u.uid, key: key }); return false; }
    const cur = u.status[key] || 0;
    let next;
    if (d.stack === "longer") next = Math.max(cur, n);
    else if (d.stack === "stacks") next = Math.min(Trait.statusMax(u, key) || (u.side === "ally" && d.allyMax) || d.max || 99, cur + n);
    else next = cur + n; // turns, amount
    u.status[key] = next;
    if (key === "challenge" && src && (next > cur || !u.challengeBy)) u.challengeBy = src.uid; // 결투: 더 긴 쪽을 건 유닛
    if (next > cur && Status.ownTurn(st, u)) { u.fresh = u.fresh || {}; u.fresh[key] = true; }
    Events.emit(st, "status", { unit: u.uid, key: key, from: cur, value: next });
    if (key === "burn") Status.burnSet(u, src ? Math.floor((src.mag || 0) * d.magK) : 0); // 화상 피해 = 건 쪽 MAG × k (더 큰 값)
    if (key === "burn") { Frost.peel(st, u, 1); if (u.parts) Colossus.burn(st, u); } // 얼음 껍질: 화상에 걸리면 1겹 더 깨진다
    if (src) Trait.onApply(src, u, key); // 불붙은 화살촉
    if (src) GearFx.onApply(st, src, key); // 성벽
    GearFx4.onApply(st, src, u, key); // 들은 말
    Relic.onApply(st, src, u, key, cur, next); // 녹슨 북·서리 낀 방울 (유물)
    if (key === "burn" && u.waxModel) Court.melt(st, u);
    Status.afterStack(st, u, key);
    return true;
  },
  // 스택이 가득 차면 (빙결·감전): 효과를 주고 0스택으로
  afterStack: function (st, u, key) {
    const d = GAME_STATUS[key];
    if (key === "whisper" && u.side === "enemy") return Trait4.onWhisper(st, u); // 적에게 건 속삭임 (4막 정수): 홀린다
    if (d.stack !== "stacks" || !d.full || u.status[key] < d.max) return;
    Events.emit(st, "status_full", { unit: u.uid, key: key });
    Status.remove(st, u, key);
    if (d.full.dmg) Combat.damage(st, null, u, Math.floor(u.maxHp * d.full.dmg), key, true);
    if (d.full.stun && u.hp > 0 && !Status.has(u, "stunGuard") && !GearFx3.noStun(st, u)) {
      const cur = u.status.stun || 0;
      u.status.stun = Math.max(cur, d.full.stun); // 넘친 스택이 거는 기절 (수호와 무관하게 이미 걸린 빙결·감전의 결과)
      if (Status.ownTurn(st, u)) { u.fresh = u.fresh || {}; u.fresh.stun = true; }
      Events.emit(st, "status", { unit: u.uid, key: "stun", from: cur, value: u.status.stun });
      if (u.status.stun > cur) Relic.onStun(st, u); // 멈춘 시계 (유물)
    }
    Trait3.onFull(st, u, key); // 결대로 쪼개기 (빙하의 정수)
  },
  // 파티 공용 효과 (탈진·좌절): 살아 있는 대원 중 한 명이라도 걸려 있으면
  partyHas: function (st, key) { return BattleState.living(st, "ally").some(function (u) { return Status.has(u, key); }); },
  // 턴 시작 ③ 받는 행동력 (탈진이면 절반)
  apGain: function (st) { return Math.floor((GAME_RULES.apGain + (st.grow ? st.grow.ap : 0)) * (Status.partyHas(st, "exhaust") ? GAME_STATUS.exhaust.apMul : 1)); },
  // 망각 (2막): 이번 아군 턴에 덜 뽑는 손패 = 대원 중 가장 큰 스택. 뽑은 뒤 clearOblivion으로 모두 사라진다
  handCut: function (st) { return BattleState.living(st, "ally").reduce(function (m, u) { return Math.max(m, (u.status.oblivion || 0) * GAME_STATUS.oblivion.handCut); }, 0); },
  clearOblivion: function (st) { BattleState.living(st, "ally").forEach(function (u) { if (u.status.oblivion) Status.remove(st, u, "oblivion"); }); },
  // 결투 (2막): t가 결투에 걸려 있고 그 결투를 건 유닛이 src면 받는 피해 +%
  duelPct: function (src, t) { return src && t && t.status && t.status.challenge > 0 && t.challengeBy === src.uid ? GAME_STATUS.challenge.duelOut : 0; },
  // 결투: u가 결투에 걸려 있으면 고를 수 있는 목록 list에서 건 유닛만 (없으면 그대로)
  duelFilter: function (u, list) {
    if (!u || !(u.status.challenge > 0)) return list;
    const c = list.filter(function (x) { return x.uid === u.challengeBy; });
    return c.length ? c : list;
  },
  // 골절: 카드를 쓰면 그 대원이 피해
  onCardPlayed: function (st, owner) {
    if (Status.has(owner, "fracture")) Combat.damage(st, null, owner, Math.floor(owner.maxHp * GAME_STATUS.fracture.cardDmg), "fracture", true);
  },

  // ---- 해제 (status.md "해제 효과"): 버프는 지우지 않는다 ----
  cleanse: function (st, u) {
    Object.keys(u.status).forEach(function (k) { if (GAME_STATUS[k] && GAME_STATUS[k].type === "debuff") Status.remove(st, u, k); });
  },
  cure: function (st, u, key) { if (GAME_STATUS[key] && GAME_STATUS[key].type === "debuff") Status.remove(st, u, key); },
  // 디버프를 오래 남는 순서로: 중독(줄지 않는다)이 먼저, 그다음 남은 값이 큰 순, 같으면 data/game_status.js 순서
  debuffs: function (u) {
    const order = Object.keys(GAME_STATUS);
    return Object.keys(u.status).filter(function (k) { return u.status[k] > 0 && GAME_STATUS[k] && GAME_STATUS[k].type === "debuff"; })
      .sort(function (a, b) {
        const va = GAME_STATUS[a].stack === "amount" ? Infinity : u.status[a], vb = GAME_STATUS[b].stack === "amount" ? Infinity : u.status[b];
        return vb - va || order.indexOf(a) - order.indexOf(b);
      });
  },
  longest: function (u) { return Status.debuffs(u)[0] || null; },
  // 저주 옮기기: 적에게 옮길 수 있는 디버프 (플레이어 전용은 빼고, 오래 남는 순)
  movable: function (u) { return Status.debuffs(u).filter(function (k) { return !GAME_STATUS[k].playerOnly; }); },
  // from의 디버프를 모두 지우고, key를 지우기 전 값 그대로 to에게 건다 (key가 없으면 지우기만)
  transfer: function (st, from, to, key) {
    const v = key ? from.status[key] : 0, bd = from.burnDmg; // 옮긴 화상은 피해도 그대로
    Status.cleanse(st, from);
    if (!key || !(v > 0) || !to || to.hp <= 0) return;
    Events.emit(st, "transfer", { from: from.uid, unit: to.uid, key: key, value: v });
    Status.apply(st, to, key, v);
    if (key === "burn" && bd) Status.burnSet(to, bd);
  },
  // 짐을 지다: from의 디버프를 모두 지우고 같은 값으로 to에게 (화상 피해도 그대로)
  // 디버프 1종(가장 오래 남은 것)을 같은 값으로 옮긴다 (가마 메기·짐 지기). 옮겼으면 그 키
  moveOne: function (st, from, to) {
    const list = Status.movable(from).sort(function (a, b) { return (from.status[b] || 0) - (from.status[a] || 0); }), k = list[0];
    if (!k || to.hp <= 0) return null;
    const v = from.status[k], bd = from.burnDmg;
    Status.remove(st, from, k);
    if (Status.apply(st, to, k, v) && k === "burn" && bd) Status.burnSet(to, bd);
    Events.emit(st, "take_debuffs", { unit: to.uid, from: from.uid, key: k });
    return k;
  },
  moveAll: function (st, from, to) {
    Status.debuffs(from).forEach(function (k) {
      const v = from.status[k], bd = from.burnDmg;
      Status.remove(st, from, k);
      if (to.hp > 0 && Status.apply(st, to, k, v) && k === "burn" && bd) Status.burnSet(to, bd);
    });
    Events.emit(st, "take_debuffs", { unit: to.uid, from: from.uid });
  },
  burnSet: function (u, n) { if (n > (u.burnDmg || 0)) u.burnDmg = n; },
  // 화상 한 번의 피해: 건 쪽 MAG로 정한 값 (최소 min) + 불붙은 화살촉
  burnDamage: function (u) { return Math.max(GAME_STATUS.burn.min, u.burnDmg || 0) + (u.burnExtra || 0); },
  // 감소: 지속형은 n턴, 중독은 X를 n, 스택형은 n스택
  reduce: function (st, u, key, n) {
    if (!(u.status[key] > 0) || GAME_STATUS[key].type !== "debuff") return;
    const v = u.status[key] - n;
    if (v <= 0) Status.remove(st, u, key);
    else { Events.emit(st, "status", { unit: u.uid, key: key, from: u.status[key], value: v }); u.status[key] = v; }
  },
  remove: function (st, u, key) {
    if (!u.status[key]) return;
    delete u.status[key];
    if (key === "burn") { delete u.burnExtra; delete u.burnDmg; }
    if (u.fresh) delete u.fresh[key];
    if (key === "regen") delete u.regenRate;
    if (key === "freeze") delete u.freezeHold;
    Events.emit(st, "status", { unit: u.uid, key: key, value: 0 });
    if (key === "freeze") Relic.onThaw(st, u); // 녹지 않는 열쇠 (유물)
    Relic4.onFade(st, u, key); // 귀가 달린 상자
    if (key === "iceShell") Frost.shellGone(st, u); // 얼어 있던 적이 깨어난다 (3막)
  },

  // 피해·방어막 계산에 더할 % (효과의 pct에서 부른다). field = dmgOut | dmgIn | magIn(받는 마법 피해) | shield
  mod: function (u, field) {
    if (!u || !u.status) return 0;
    let p = 0;
    Object.keys(u.status).forEach(function (k) {
      const d = GAME_STATUS[k], v = u.status[k];
      if (!d || !(v > 0)) return;
      if (d[field]) p += d[field];
      if (field === "dmgIn" && d.allyDmgIn && u.side === "ally") p += d.allyDmgIn;
      if (d.at && v >= d.at.stacks && d.at[field]) p += d.at[field]; // 스택형: 일정 스택 이상일 때
      if (d.perStack && d.perStack[field]) p += d.perStack[field] * v; // 공명: 스택마다
    });
    return p;
  },

  // 턴 시작 ②: 그 편 유닛의 지속 피해·회복 (화상 → 중독 → 재생)
  tick: function (st, side) {
    BattleState.living(st, side).forEach(function (u) {
      STATUS_TICK_ORDER.forEach(function (k) {
        if (u.hp <= 0 || !Status.has(u, k)) return;
        const d = GAME_STATUS[k];
        if (k === "burn") Combat.damage(st, null, u, GearFx.dotIn(u, Relic.dot(st, u, Status.burnDamage(u))), k, true); // 화상: 건 쪽 MAG 기반 + 불붙은 화살촉 (불길 막이면 절반)
        else if (d.dot) Combat.damage(st, null, u, Math.floor(u.maxHp * d.dot), k, true);
        else if (k === "poison") Combat.damage(st, null, u, GearFx.dotIn(u, Relic.dot(st, u, u.status.poison)), k, true);
        else if (d.regen) Fx.heal(st, u, Math.floor(u.maxHp * (u.regenRate || d.regen))); // 깊은 재생 7%
      });
    });
  },
  // 턴 끝: 그 편 유닛의 지속 턴·스택 1 감소 (이번 턴에 새로 걸린 것은 빼고). 중독(X)은 줄지 않는다
  turnEnd: function (st, side) {
    st[side === "ally" ? "allies" : "enemies"].forEach(function (u) {
      Object.keys(u.status).forEach(function (k) {
        const d = GAME_STATUS[k];
        if (!d || d.stack === "amount" || d.noDecay || (u.fresh && u.fresh[k]) || !(u.status[k] > 0)) return;
        if (k === "freeze" && Terrain.has(st, "blizzard")) return; // 눈보라 (지형)
        if (k === "freeze" && u.freezeHold) { delete u.freezeHold; return; } // 혹한 (서리 술사): 이번 한 번 줄지 않는다
        u.status[k]--;
        Events.emit(st, "status", { unit: u.uid, key: k, from: u.status[k] + 1, value: u.status[k], tick: true });
        if (u.status[k] <= 0) { delete u.status[k]; if (k === "burn") { delete u.burnExtra; delete u.burnDmg; } if (k === "regen") delete u.regenRate; Relic4.onFade(st, u, k); if (k === "freeze") Relic.onThaw(st, u); if (k === "stun") Boss.onStunEnd(st, u); }
      });
      u.fresh = {};
    });
  },
  // 반격: 상대 유닛에게 공격받으면 공격자에게 물리 피해 (반격으로는 반격하지 않는다)
  counter: function (st, src, t) {
    if (!src || src.side === t.side || t.hp <= 0 || src.hp <= 0 || !Status.has(t, "counter")) return;
    Trait.aura(st, t); // 쇠약: 반격하는 적
    const n = Fx.calc(t, src, { op: "dmg", stat: "atk", k: GAME_STATUS.counter.counterK * Trait.counterMul(t), counter: true }); // 응수 (장비) // 수문장의 의지: 방어막이 있으면 2배
    Events.emit(st, "counter", { unit: t.uid, target: src.uid });
    Combat.damage(st, t, src, n, "phys");
    Relic.onCounter(st, t); // 가시 돋친 문고리 (유물)
  },
  canAct: function (u) { return !Status.has(u, "stun"); },
  // 아군 턴 시작: 그 턴까지만 가는 상태(연막)를 지운다
  clearTurnStart: function (st) {
    BattleState.living(st, "ally").forEach(function (u) {
      Object.keys(u.status).forEach(function (k) { if (GAME_STATUS[k] && GAME_STATUS[k].clearAtTurn) Status.remove(st, u, k); });
    });
  },

  // ---- 뼈 하수인 (강령의 정수, status.md) ----
  // 단일 대상 공격을 받을 때: 하수인 1개가 MAG×1.5까지 막고 부서진다. 남은 피해를 돌려준다
  boneGuard: function (st, u, n) {
    if (!Status.has(u, "boneMinion") || n <= 0) return n;
    const blocked = Math.min(n, Math.floor((u.mag || 0) * GAME_STATUS.boneMinion.minion.guard));
    Status.breakBone(st, u, blocked);
    return n - blocked;
  },
  // 하수인 1개가 부서진다 (막은 양 blocked). 강령이면 카드 뽑기
  breakBone: function (st, u, blocked) {
    if (!Status.has(u, "boneMinion")) return;
    const cur = u.status.boneMinion;
    if (cur > 1) u.status.boneMinion = cur - 1; else delete u.status.boneMinion;
    Events.emit(st, "bone_break", { unit: u.uid, blocked: blocked, left: cur - 1 });
    const b = Trait.get(u).bone;
    if (b && b.breakDraw && u.side === "ally") Piles.draw(st, b.breakDraw);
  },
  // 턴 끝: 하수인 1개당 상대 무작위 1명에게 물리 피해 MAG×0.4 (강령 ×0.6)
  minionTurn: function (st, side) {
    BattleState.living(st, side).forEach(function (u) {
      const n = u.status.boneMinion || 0, b = Trait.get(u).bone, k = b ? b.k : GAME_STATUS.boneMinion.minion.k;
      for (let i = 0; i < n && u.hp > 0 && !st.over; i++) {
        const foes = side === "ally" ? BattleState.living(st, "enemy") : Combat.aimable(st), t = foes.length ? Rng.pick(st.rng, foes) : null;
        if (!t) break;
        Events.emit(st, "bone_attack", { unit: u.uid, target: t.uid });
        Combat.damage(st, u, t, Fx.calc(u, t, { op: "dmg", kind: "phys", stat: "mag", k: k }), "phys");
        if (t.hp <= 0) Trait.onKill(st, u);
        Combat.result(st);
      }
    });
  },
  // 칸에 보여 줄 목록: [{ key, value, data }] 버프 먼저
  list: function (u) {
    return Object.keys(u.status || {}).filter(function (k) { return u.status[k] > 0 && GAME_STATUS[k]; })
      .map(function (k) { return { key: k, value: u.status[k], data: GAME_STATUS[k] }; })
      .sort(function (a, b) { return (a.data.type === "buff" ? 0 : 1) - (b.data.type === "buff" ? 0 : 1); });
  },
};
