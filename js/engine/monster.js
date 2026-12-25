// 몬스터 규칙 (구현 18번~, content/enemies.md "적 공통 규칙"): 패시브, 조건 행동, 되살리기, 저주 옮기기. 화면을 모른다.
// 몬스터 데이터의 passive (data/game_enemies.js):
//   keepShield 0.5   적 턴 시작에 방어막이 사라지지 않고 이 비율만큼 남는다 (녹슨 방패)
//   noShield         방어막을 얻지 않는다 (터지는 배)
//   onDeath [fx]     쓰러질 때 효과 (뒤 칸이 당겨지기 전에). 쓰는 유닛 = 쓰러진 몬스터
//   aim 'lowHp'      아군 1명을 노릴 때 무작위 대신 체력 비율이 가장 낮은 아군 (피 냄새)
//   avoidFront       1열이면 그 턴 행동 대신 뒤 칸 적과 자리를 바꾼다 (앞열 기피)
//   physIn -50       받는 물리 피해 % (비물질)
//   undying { k }    처음으로 체력이 0이 되면 체력 1로 버티고 방어막 DEF×k (전투당 1번, 불굴)
//   executioner { below, dmgOut }  체력 비율이 below 이하인 상대에게 주는 피해 +dmgOut% (처형자)
//   opensInto { key, turns }  놓인 뒤 turns번째 적 턴 시작에 key 몬스터(최대 체력, 막 보정)로 바뀐다 (빈 관)
//   guard 0.5        호위: 바로 뒤 칸 자기편이 받는 단일 대상 피해의 이 비율을 대신 받는다 (납골당 기사, 2막)
//   hitCap 12        한 번의 타격으로 받는 피해 상한 (뼈 무더기). 상태 restacked가 있으면 더 낮은 쪽
//   zeal { per, pct, max }  잃은 체력 per마다 가하는 피해 +pct% (최대 max, 피 굳은 광신도)
//   aim 'lowShield' 방어막이 가장 적은 아군 (빈틈 노리기) / 'buffed' 버프를 가진 아군 먼저 (몰수). 같으면 무작위
//   bond { dmgIn }   결속: 다른 자기편이 하나라도 살아 있으면 받는 피해 dmgIn% (망자 기사단장, 2막 엘리트)
//   gale 0.5         질풍: 아군 턴마다 처음 받는 단일 대상 공격 1번(연타는 첫 타격)의 피해 × 0.5 (망령 기병)
//   stageFront 20    무대 앞: 1열에 있으면 받는 피해 +% (성가대장). 데이터의 posActs { 칸: [행동] } = 서 있는 칸마다 다른 행동표 (지휘대)
//   reliquary 'key'  성물함: 자기 소환체 key가 있으면 체력이 1 아래로 내려가지 않는다 (납골당 대주교)
//   necro { dmgIn }  자기 소환체가 하나라도 있으면 받는 피해 dmgIn% (강령). 쓰러지면 소환체도 모두 쓰러진다(onDeath killSummons)
//   3막 패시브(coldHide·aim 'frozen'·ignoreTaunt·warmth)는 data/game_enemies3.js와 js/engine/frost.js
//   4막(host·demonActs, passive의 dropGuard·haze·throne·hollow)은 data/game_enemies4.js와 js/engine/host.js
// 몬스터 데이터의 elite: true = 엘리트(칸에 표시), summon: true = 소환체(막 보정 없음, 되살리지 않음, 드랍 없음)
// 행동의 limit n = 전투당 n번 (once는 1번). need의 notBack = 자기편 맨 뒤가 아닐 때, 2막 (구현 53번)
// 행동의 조건: need { noGimmick: 보스 기믹 값이 0일 때만 | vowBreaks: 서약을 어긴 대원이 있을 때 | notSelf: 상태 키 | dead | debuffs | slot(빈 칸) + maxSummons | summon(소환체 있음) }, 맞지 않으면 alt(다른 행동 id). once = 전투당 1번
const Mon = {
  data: function (u) { return (u && u.side === "enemy" && GAME_ENEMIES[u.key]) || {}; },
  passive: function (u) { return Mon.data(u).passive || {}; },
  // 되살릴 수 있는 쓰러진 적 (소환체 제외, 이미 되살아난 적도 다시 된다)
  deadOf: function (st, side) {
    return st[side === "ally" ? "allies" : "enemies"].filter(function (x) { return x.hp <= 0 && !x.summon; });
  },
  // 조건이 맞는가
  ok: function (st, u, a) {
    if (a.once && u.used && u.used[a.id]) return false;
    if (a.limit && u.used && (u.used[a.id] || 0) >= a.limit) return false; // 성물함 세우기: 전투당 2번
    if (a.need && a.need.notBack && !BattleState.living(st, u.side).some(function (x) { return x.pos > u.pos; })) return false; // 선회: 이미 맨 뒤면 돌진
    const n = a.need;
    if (!n) return true;
    if (n.notSelf && Status.has(u, n.notSelf)) return false;
    if (n.noGimmick && Boss.get(u, n.noGimmick)) return false;
    if (n.dead && !Mon.deadOf(st, u.side).length) return false;
    if (n.dead && BattleState.slots(st, u.side) >= 4) return false;
    if (n.slot && (BattleState.slots(st, u.side) >= 4 || Mon.summonsOf(st, u).length >= (n.maxSummons || 4))) return false;
    if (n.summon && !Mon.summonsOf(st, u).length) return false;
    if (n.vowBreaks && !Boss.mostBroken(st)) return false; // 배신자의 벌: 서약을 어긴 대원이 있어야
    if (n.foeBuff && !Combat.aimable(st).some(Mon.hasBuff)) return false; // 몰수: 버프를 가진 아군이 있어야
    if (n.foeStatus && !Combat.aimable(st).some(function (x) { return (x.status[n.foeStatus.key] || 0) >= n.foeStatus.n; })) return false; // 깨뜨리기·들이마시기 (3막): 그 상태가 n 이상인 아군이 있어야
    if (n.debts && !Pact.count(u)) return false; // 작은 글씨 (서리 계약자): 갚지 않은 계약이 있어야
    if (n.whisperSum && Host.sum(st) < n.whisperSum) return false; // 비밀 낭독 (4막): 속삭임의 합
    if (n.person && !Host.farthest(st, u)) return false; // 살 베어 바치기 (4막): 아직 변하지 않은 다른 사람이 있어야
    if (n.part && !Colossus.whole(u, n.part)) return false; // 거신 (3막): 그 부위가 성해야
    if (n.debuffs && !BattleState.living(st, u.side).some(function (x) { return Status.list(x).some(function (s) { return s.data.type === "debuff"; }); })) return false;
    return true;
  },
  // 조건이 맞지 않으면 대체 행동으로 (몇 번 이어질 수 있다)
  resolve: function (st, u, a) {
    for (let i = 0; a && i < 4 && !Mon.ok(st, u, a); i++) a = a.alt ? Combat.act(u, a.alt) : null;
    return a;
  },
  // 적 턴 시작 방어막: 보통은 모두 사라지고, 녹슨 방패는 절반이 남는다
  shieldLeft: function (u) { const k = Mon.passive(u).keepShield; return k ? Math.floor(u.shield * k) : 0; },
  // 쓰러질 때 효과
  onDeath: function (st, u) {
    const p = Mon.passive(u);
    if (p.onDeath) Fx.run(st, { owner: u, targets: [], kills: 0, noWait: true }, p.onDeath);
    Court.onDeath(st, u);
    if (st.kingId) KingSide.onDeath(st,u);
    Host.onDeath(st, u); // 순교·빈집 (4막)
  },
  // 되살리기: 가장 최근에 쓰러진 적을 최대 체력 k로 맨 뒤 빈 칸에 (상태·방어막은 없이)
  revive: function (st, owner, k) {
    const dead = Mon.deadOf(st, owner.side).sort(function (a, b) { return (b.diedAt || 0) - (a.diedAt || 0); })[0];
    if (!dead || BattleState.slots(st, owner.side) + (dead.size || 1) > 4) return null;
    const pos = BattleState.slots(st, owner.side) + 1;
    dead.hp = Math.max(1, Math.floor(dead.maxHp * k));
    dead.shield = 0; dead.status = {}; dead.fresh = {}; dead.intent = null; dead.nextAct = null; dead.revived = true;
    dead.pos = pos; // 맨 뒤 빈 칸
    Mon.refresh(st);
    Events.emit(st, "revive", { unit: dead.uid, by: owner.uid, hp: dead.hp, pos: dead.pos });
    return dead;
  },
  // 저주 옮기기: 자기편 디버프를 모두 지우고, 지운 것 중 하나(무작위)를 같은 값으로 대상에게 (수호면 막힌다)
  transferCurse: function (st, owner, t) {
    const got = [];
    BattleState.living(st, owner.side).forEach(function (x) {
      Status.list(x).forEach(function (s) { if (s.data.type === "debuff") got.push({ key: s.key, value: s.value }); });
      Status.cleanse(st, x);
    });
    if (!got.length || !t) return;
    const one = Rng.pick(st.rng, got);
    Events.emit(st, "transfer", { from: owner.uid, unit: t.uid, key: one.key, value: one.value });
    Status.apply(st, t, one.key, one.value);
  },
  // 자기편에서 체력 비율이 가장 낮은 유닛 (동점이면 앞 칸)
  lowest: function (list) {
    return list.slice().sort(function (a, b) { return a.hp / a.maxHp - b.hp / b.maxHp || a.pos - b.pos; })[0] || null;
  },
  // ---- 소환 (19번) ----
  // owner가 부른 살아 있는 소환체
  summonsOf: function (st, owner) {
    return BattleState.living(st, owner.side).filter(function (x) { return x.summon && x.summoner === owner.uid; });
  },
  // 소환: 맨 뒤 빈 칸에 (칸이 없으면 안 된다)
  summon: function (st, owner, key) {
    if (BattleState.slots(st, owner.side) >= 4) return null;
    const d = GAME_ENEMIES[key];
    const u = BattleState.makeUnit(st, owner.side, Object.assign({ atk: 0, def: 0, mag: 0 }, d, { key: key }), BattleState.slots(st, owner.side) + 1);
    u.summon = true;
    u.summoner = owner.uid;
    st[owner.side === "ally" ? "allies" : "enemies"].push(u);
    Mon.prepare(u);
    Events.emit(st, "summon", { unit: u.uid, by: owner.uid, key: key, pos: u.pos });
    Mon.refresh(st);
    return u;
  },
  // 끼워 넣기 소환: at 칸(숫자, 'behind' = 부른 유닛 바로 뒤)에 넣고 그 칸부터 뒤 유닛은 1칸씩 뒤로 (관 놓기). 칸이 가득 차면 안 된다
  insert: function (st, owner, key, at) {
    if (BattleState.slots(st, owner.side) >= 4) return null;
    const pos = at === "behind" ? owner.pos + (owner.size || 1) : at;
    BattleState.living(st, owner.side).filter(function (x) { return x.pos >= pos; }).reverse()
      .forEach(function (x) { Pos.setPos(st, x, x.pos + 1, "insert"); });
    const d = GAME_ENEMIES[key];
    const u = BattleState.makeUnit(st, owner.side, Object.assign({ atk: 0, def: 0, mag: 0 }, d, { key: key }), pos);
    u.summon = true;
    u.summoner = owner.uid;
    st[owner.side === "ally" ? "allies" : "enemies"].push(u);
    Mon.prepare(u);
    Events.emit(st, "summon", { unit: u.uid, by: owner.uid, key: key, pos: pos });
    Mon.refresh(st);
    return u;
  },
  // 새 유닛 준비: 소환체 표시, 열리는 관이면 남은 턴을 적는다
  prepare: function (u) {
    if (Mon.data(u).summon) u.summon = true; // 처음부터 놓인 소환체 (빈 관)
    const o = Mon.passive(u).opensInto;
    if (o) u.openIn = o.turns;
    Frost.prepare(u); // 언 자세·눈발 (3막 엘리트)
    Court.prepare(u);
    Host.prepare(u); // 깃듦 (4막)
    if (Mon.data(u).crowd) Crowd.prepare(u); // 군중 (4막 보스)
    const ss = Mon.data(u).startStatus; // 처음부터 걸린 상태 (재의 신부의 면사포 3)
    if (ss) Object.keys(ss).forEach(function (k) { u.status[k] = ss[k]; });
    const vs = u.gimmick && u.gimmick.veilStart; // 혼주의 행렬: 재의 신부 시작 면사포를 바꾼다 (0이면 없음)
    if (vs !== undefined) { if (vs > 0) u.status.veil = vs; else delete u.status.veil; }
  },
  hasBuff: function (u) { return Status.list(u).some(function (s) { return s.data.type === "buff"; }); },
  // 호위하는 유닛: t 바로 앞 칸에 선 같은 편 유닛 중 호위 패시브가 있는 유닛
  guardOf: function (st, t) {
    return BattleState.living(st, t.side).find(function (g) { return g !== t && Mon.guardRate(g) && g.pos + (g.size || 1) === t.pos; }) || null;
  },
  guardRate: function (g) { return Mon.passive(g).guard || Trait.get(g).guardBehind || 0; }, // 몬스터 패시브 또는 호위 기사의 정수
  // 한 번에 받는 피해 상한 (흩어지는 뼈, 다시 쌓은 뼈)
  capHit: function (t, n) {
    if (t.side !== "enemy") return n; // 대원은 정수 특성 (Trait.boneCap, 잃는 체력 기준)
    const caps = [Mon.passive(t).hitCap, Status.has(t, "restacked") ? GAME_STATUS.restacked.hitCap : 0].filter(Boolean);
    return caps.length ? Math.min(n, Math.min.apply(null, caps)) : n;
  },
  // 적 턴 시작: 다음 적 턴까지만 가는 상태(다시 쌓은 뼈)가 사라지고, 관의 남은 턴 -1, 0이면 열린다
  enemyTurnStart: function (st) {
    BattleState.living(st, "enemy").forEach(function (u) {
      Object.keys(u.status).forEach(function (k) { if (GAME_STATUS[k] && GAME_STATUS[k].clearAtEnemyTurn) Status.remove(st, u, k); });
    });
    st.allies.forEach(function (u) { u.galeUsed = false; }); // 질풍의 정수: 적 턴마다
    BattleState.living(st, "enemy").forEach(function (u) {
      if (!u.openIn) return;
      u.openIn--;
      if (u.openIn <= 0) Mon.open(st, u);
    });
  },
  // 관이 열린다: 그 자리에서 다른 몬스터로 바뀐다 (최대 체력, 전투의 막 보정 st.scale). 상태·방어막은 없이
  open: function (st, u) {
    const o = Mon.passive(u).opensInto;
    if (!o || u.hp <= 0) return;
    const d = GAME_ENEMIES[o.key], sc = st.scale || { hp: 1, atk: 1 };
    u.key = o.key; u.name = d.name; u.summon = false; u.openIn = 0;
    u.maxHp = u.hp = Math.floor(d.hp * sc.hp);
    u.atk = Math.round((d.atk || 0) * sc.atk); u.mag = Math.round((d.mag || 0) * sc.atk); u.def = d.def || 0;
    u.shield = 0; u.status = {}; u.fresh = {}; u.intent = null; u.nextAct = null; u.hist = [];
    Events.emit(st, "transform", { unit: u.uid, key: o.key });
  },
  // 관이 모두 즉시 열린다 (묘혈꾼 2페이즈)
  openAll: function (st, owner) {
    BattleState.living(st, owner.side).forEach(function (u) { if (u.openIn) Mon.open(st, u); });
  },
  // 소환체 1마리를 터뜨린다 (가장 나중에 부른 것). 쓰러질 때 효과는 없다
  explode: function (st, owner) {
    const s = Mon.summonsOf(st, owner).pop();
    if (s) Combat.damage(st, owner, s, s.hp, "phys", true);
    return s;
  },
  // 강령술사가 쓰러지면 그 소환체도 모두 쓰러진다
  killSummons: function (st, owner) {
    Mon.summonsOf(st, owner).forEach(function (s) { Combat.damage(st, null, s, s.hp, "phys", true); });
  },
  // 강령: 소환체가 있는지 유닛에 적어 둔다 (피해 계산은 전투 상태 없이 유닛만 본다)
  // 결속: 다른 자기편이 살아 있는지도 적어 둔다
  refresh: function (st) {
    st.enemies.concat(st.allies).forEach(function (u) {
      if (Mon.passive(u).necro) u.guarded = u.hp > 0 && Mon.summonsOf(st, u).length > 0;
      u.allyN = u.hp > 0 ? BattleState.living(st, u.side).filter(function (x) { return x !== u; }).length : 0; // 다른 자기편 수 (결속의 정수·지휘 검)
      if (Mon.passive(u).bond) u.bonded = u.hp > 0 && BattleState.living(st, u.side).some(function (x) { return x !== u; });
    });
    GearFx2.refresh(st); // 화음 (성가대의 제의)
  },
  // 성물함: 이번 피해로 쓰러질 때 자기 성물함이 있으면 체력 1로 버틴다
  reliquaryHold: function (st, t) {
    if (t.relicHold) { t.relicHold = false; Events.emit(st, "undying", { unit: t.uid }); return true; } // 성물함 세우기 (성물함의 정수): 1번
    const k = Mon.passive(t).reliquary;
    return !!k && Mon.summonsOf(st, t).some(function (s) { return s.key === k; });
  },
  // 질풍: 이번 아군 턴에 처음 받는 단일 대상 공격이면 피해를 줄인다
  gale: function (st, t, n) {
    const g = Mon.passive(t).gale || Trait.get(t).galeMul; // 질풍 (망령 기병·질풍의 정수)
    if (!g || t.galeUsed) return n;
    t.galeUsed = true;
    Events.emit(st, "gale", { unit: t.uid });
    return Math.floor(n * g);
  },
  // 아군 턴 시작: 질풍이 다시 준비된다
  allyTurnStart: function (st) {
    st.enemies.forEach(function (u) { u.galeUsed = false; u.moved = false; });
    st.allies.forEach(function (u) { u.moved = false; }); // 창 돌격: 이번 턴 자리를 옮겼나
  },
  // 맨 뒤 칸으로 물러난다 (뒤에 있던 유닛은 1칸씩 앞으로, 선회)
  toBack: function (st, u) {
    const L = BattleState.living(st, u.side), last = L[L.length - 1];
    if (u.hp <= 0 || u === last || (u.size || 1) > 1 || Terrain.still(st)) return;
    const from = u.pos, end = last.pos + (last.size || 1) - 1;
    L.filter(function (x) { return x.pos > from; }).forEach(function (x) { Pos.setPos(st, x, x.pos - 1, "insert"); });
    Pos.setPos(st, u, end, "insert");
  },
  // 불굴: 이번 피해로 쓰러질 때 체력 1로 버틴다. 버텼으면 true (방어막은 Combat.damage가 준다)
  undying: function (t) {
    const p = Mon.passive(t).undying;
    if (!p || t.undyingUsed) return false;
    t.undyingUsed = true;
    return true;
  },
  // 앞칸 채우기는 제외. 밀린 적과 그 자리를 대신한 적 모두 실제 칸을 본다.
  displaced: function (u) {
    const d = Mon.passive(u).displaced;
    return d && u.moved && (u.pos === 1) === d.front ? d.pct : 0;
  },
  // 패시브 피해 증감 (Fx.pct): 비물질·처형자·강령
  dmgPct: function (src, t, f) {
    let p = 0;
    const sp = Mon.passive(src), tp = Mon.passive(t);
    p -= Mon.displaced(src);
    if (t && (!f || f.kind !== "mag")) p += tp.physIn || 0;
    if (t && sp.executioner && t.hp > 0 && t.hp / t.maxHp <= sp.executioner.below) p += sp.executioner.dmgOut;
    if (t && tp.necro && t.guarded) p += tp.necro.dmgIn;
    if (t && tp.bond && t.bonded) p += tp.bond.dmgIn; // 결속
    if (t && tp.stageFront && t.pos === 1) p += tp.stageFront; // 무대 앞 (성가대장): 1열이면 받는 피해 +%
    const vd = Mon.data(src).verdict; // 판결 (이단 재판장): 스택마다 주는 피해 +per%
    if (vd) p += vd.per * Math.min(vd.max, Boss.get(src, "verdict"));
    if (src) p += Frost.dmgPct(src) + Colossus.dmgPct(src, f);
    p += Crown.dmgPct(src, t); // 왕관·혼자 남은 대원 (4막 보스)
    p += Court.damagePct(src, t) + King.damagePct(t, f);
    p += Host.dmgPct(src, t); // 악마가 된 적·빈 몸 (4막)
    p += Pact.dmgPct(src, t); // 칼을 빌린다·빗장을 푼다 (서리 계약자) // 흐트러짐 없이·눈발 (3막 엘리트)
    if (sp.zeal && src.hp > 0) p += Math.min(sp.zeal.max, Math.floor((1 - src.hp / src.maxHp) / sp.zeal.per + 1e-9) * sp.zeal.pct); // 광신
    return p;
  },

  // 앞열 기피: 1열이면 뒤 칸과 자리를 바꾸고 true (행동을 건너뛴다)
  willHide: function (st, u) {
    return !!(Mon.passive(u).avoidFront && u.pos === 1 && BattleState.unitAt(st, u.side, 2) && Status.canAct(u));
  },
  avoidFront: function (st, u) {
    if (!Mon.willHide(st, u)) return false;
    Events.emit(st, "enemy_act", { unit: u.uid, act: "avoid", name: TEXT.battle.avoidFront, kind: "buff", targets: [] });
    Pos.shift(st, u, 1, 1);
    u.intent = null;
    return true;
  },
};
