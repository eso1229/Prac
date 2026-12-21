// 몬스터 규칙 (구현 18번~, content/enemies.md "적 공통 규칙"): 패시브, 조건 행동, 되살리기, 저주 옮기기. 화면을 모른다.
// 몬스터 데이터의 passive (data/game_enemies.js):
//   keepShield 0.5   적 턴 시작에 방어막이 사라지지 않고 이 비율만큼 남는다 (녹슨 방패)
//   noShield         방어막을 얻지 않는다 (터지는 배)
//   onDeath [fx]     쓰러질 때 효과 (뒤 칸이 당겨지기 전에). 쓰는 유닛 = 쓰러진 몬스터
//   aim 'lowHp'      아군 1명을 노릴 때 피격 편향 대신 체력 비율이 가장 낮은 아군 (피 냄새)
//   avoidFront       1열이면 그 턴 행동 대신 뒤 칸 적과 자리를 바꾼다 (앞열 기피)
//   physIn -50       받는 물리 피해 % (비물질)
// 행동의 조건: need { notSelf: 상태 키 | dead | debuffs }, 맞지 않으면 alt(다른 행동 id). once = 전투당 1번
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
    const n = a.need;
    if (!n) return true;
    if (n.notSelf && Status.has(u, n.notSelf)) return false;
    if (n.dead && !Mon.deadOf(st, u.side).length) return false;
    if (n.dead && BattleState.living(st, u.side).length >= 4) return false;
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
  },
  // 되살리기: 가장 최근에 쓰러진 적을 최대 체력 k로 맨 뒤 빈 칸에 (상태·방어막은 없이)
  revive: function (st, owner, k) {
    const dead = Mon.deadOf(st, owner.side).sort(function (a, b) { return (b.diedAt || 0) - (a.diedAt || 0); })[0];
    if (!dead || BattleState.living(st, owner.side).length >= 4) return null;
    dead.hp = Math.max(1, Math.floor(dead.maxHp * k));
    dead.shield = 0; dead.status = {}; dead.fresh = {}; dead.intent = null; dead.nextAct = null; dead.revived = true;
    dead.pos = BattleState.living(st, owner.side).length; // 살아난 자신을 포함한 수 = 맨 뒤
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
  // 앞열 기피: 1열이면 뒤 칸과 자리를 바꾸고 true (행동을 건너뛴다)
  avoidFront: function (st, u) {
    if (!Mon.passive(u).avoidFront || u.pos !== 1 || !BattleState.unitAt(st, u.side, 2)) return false;
    Events.emit(st, "enemy_act", { unit: u.uid, act: "avoid", name: TEXT.battle.avoidFront, kind: "buff", targets: [] });
    Pos.shift(st, u, 1, 1);
    u.intent = null;
    return true;
  },
};
