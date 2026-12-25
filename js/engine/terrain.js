// 지형 환경 효과 (구현 59번, content/terrain.md). 화면을 모른다. 데이터는 data/terrain.js
// 방에 붙는 효과 추첨(Terrain.roll), 전투 안 효과(st.terrain = 효과 키 목록). 방을 끝낼 때의 효과(식량·조각 방 순서·상자·추가 전투)는 js/run.js가 부른다
const Terrain = {
  data: function (k) { return GAME_TERRAIN[k]; },
  has: function (st, k) { return !!(st && st.terrain && st.terrain.indexOf(k) >= 0); },
  // 방 하나의 효과 추첨: 개수 → (테마 / 공용 → 그 안에서 균등). 같은 효과 두 번 없음, 함께 붙지 않는 짝은 피한다. rng = 방마다 따로 (런 난수를 바꾸지 않는다)
  roll: function (rng, act, type) {
    const C = TERRAIN_CONFIG;
    if (C.rooms.indexOf(type) < 0) return [];
    const theme = C.theme[act] || C.theme[Math.max.apply(null, Object.keys(C.theme).map(Number))];
    const n = Rng.weighted(rng, C.count.map(function (x) { return [x[0], x[1]]; })), out = [];
    for (let g = 0; out.length < n && g < 30; g++) {
      const grp = Rng.next(rng) * 100 < C.themePct ? theme : "common";
      const pool = Object.keys(GAME_TERRAIN).filter(function (k) {
        return GAME_TERRAIN[k].group === grp && out.indexOf(k) < 0 && !C.apart.some(function (p) { return p.indexOf(k) >= 0 && p.some(function (o) { return out.indexOf(o) >= 0; }); });
      });
      if (pool.length) out.push(Rng.pick(rng, pool));
    }
    return out;
  },
  // 전투 시작 (Combat.begin): 효과마다 글
  begin: function (st, list) {
    st.terrain = (list || []).filter(function (k) { return GAME_TERRAIN[k]; });
    st.terrain.forEach(function (k) { Events.emit(st, "terrain", { key: k }); });
    if (Terrain.has(st, "throneGaze")) {
      const d = GAME_TERRAIN.throneGaze;
      st.enemies.forEach(u => { if (u.authority) u.authority = Math.min(d.max, u.authority + d.n); });
    }
    if (Terrain.has(st, "stainedAltar")) st.enemies.forEach(function (u) { if (u.host > 1) u.host = Math.max(1, u.host - GAME_TERRAIN.stainedAltar.host); }); // 피 묻은 제단 (4막)
  },
  // 진흙: 자리를 옮기는 카드 비용 +n
  costPlus: function (st, d) {
    if (!Terrain.has(st, "mud")) return 0;
    return (d.fx || []).some(Pos.isMove) ? GAME_TERRAIN.mud.costPlus : 0;
  },
  // 귀곡성: 첫 턴 받는 행동력 ±n
  apGain: function (st) { return st.turn === 1 && Terrain.has(st, "wail") ? GAME_TERRAIN.wail.ap : 0; },
  // 시취: 아군 턴 시작 (지속 피해 뒤) 아군 전원 최대 체력 × pct 피해, 방어막 무시
  turnStart: function (st) {
    const ash = GAME_TERRAIN.fallingAsh;
    if (Terrain.has(st, "fallingAsh") && st.turn % ash.every === 0) Court.addSoot(st, ash.n);
    if (!Terrain.has(st, "stench")) return;
    BattleState.living(st, "ally").forEach(function (u) {
      const n = Math.floor(u.maxHp * GAME_TERRAIN.stench.pct);
      if (n > 0) Combat.damage(st, null, u, n, "stench", true);
    });
  },
  // 고드름 (3막): every턴마다 적의 차례까지 끝난 뒤 모두 피해, 방어막 무시. 끊이지 않는 기도 (4막): 대원 모두 속삭임
  turnEnd: function (st) {
    const d = GAME_TERRAIN.icicle, p = GAME_TERRAIN.prayer;
    if (Terrain.has(st, "prayer") && st.turn % p.every === 0) BattleState.living(st, "ally").forEach(function (u) { Status.apply(st, u, "whisper", p.n); });
    if (!Terrain.has(st, "icicle") || st.turn % d.every) return;
    BattleState.living(st, "ally").concat(BattleState.living(st, "enemy")).forEach(function (u) { if (u.hp > 0) Combat.damage(st, null, u, d.dmg, "icicle", true); });
  },
  still: function (st) { return Terrain.has(st, "iceRoad"); }, // 빙판길 (3막): 아무도 자리를 옮기지 못한다 (Pos, Mon.toBack)
  // 어두움: 적의 행동 표시를 가린다 (화면이 묻는다)
  dark: function (st) { return Terrain.has(st, "dark"); },
  // 돌연변이: 전투 재료의 적 스탯 × (1 + stat). e = Run.scaled의 결과
  mutate: function (e) {
    const d = GAME_ENEMIES[e.key], k = 1 + GAME_TERRAIN.mutation.stat;
    if (!d || d.summon) return e;
    return Object.assign({}, e, { hp: Math.floor((e.hp || d.hp) * k), atk: Math.round((e.atk !== undefined ? e.atk : d.atk || 0) * k), mag: Math.round((e.mag !== undefined ? e.mag : d.mag || 0) * k), def: Math.round((d.def || 0) * k) });
  },
};
