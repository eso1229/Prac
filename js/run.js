// 런(한 판)의 진행: 파티, 탐색(방), 이동, 전투 준비와 뒤처리, 보상, 저장. 화면(DOM)을 모른다. 화면은 mapview.js·result.js.
// 런 상태는 그대로 저장할 수 있다 (난수도 숫자 하나). 저장 형식은 js/engine/save.js (v3).
// run = { seed, rng, party, act, pieces·pieceLast·keys(지도 조각과 열쇠, js/runpiece.js), map(이번 막의 지도, js/runmap.js), chase(뒤쫓는 것, js/runchase.js), road(길 위의 일, js/runroad.js), rooms(지금 갈 수 있는 방), room(들어간 방), done(이번 막에 끝낸 방 수), roomNo, bosses(막마다 보스 키),
//         inNode, pendingReward, over, combos, pick, gearMiss(고유 장비 연속 미드랍 { elite, boss }), relics(유물 키), tongs(장의사의 집게: 제거 대기), ev(이벤트 기록, js/runevent.js), gold, food, wins, log(원정 기록) }
// 방 = { id, act, type, known(종류가 보이나) }
let run = null;
let runIndex = {}; // 방 id → 방 (저장하지 않고 다시 만든다)

const Run = {
  // 새 런: 무작위 이름 2명(정수 없음), 1막 지도 조각 0
  create: function (seed) {
    const s = (seed === undefined ? Date.now() : seed) >>> 0;
    run = { seed: s, rng: Rng.make(s), party: Party.create(s + 1), keep: [], act: 1, pieces: 0, pieceLast: null, keys: 0, map: null, chase: null, road: null, last: null, rooms: [], room: null, done: 0, roomNo: 1, bosses: [],
      inNode: null, pendingReward: null, over: null, combos: null, pick: null, gearMiss: { elite: 0, boss: 0 }, relics: [], tongs: false, ev: { seen: {}, last: null, town: {} }, gold: ECONOMY.startGold, food: ECONOMY.startFood, wins: 0, log: null };
    Run.log();
    // 막마다 보스 1종 (후보 중 같은 확률). 런을 시작할 때 정해 두고 함께 저장한다 (보스방이 나오면 이름을 공개)
    Run.pickBosses(run.rng);
    Run.buildIndex();
    return run;
  },
  // 아직 보스가 정해지지 않은 막마다 하나 (막이 늘어나기 전의 저장도 이어서 할 수 있다)
  pickBosses: function (rng) {
    run.bosses = run.bosses || [];
    for (let a = run.bosses.length + 1; a <= MAP_CONFIG.acts; a++) { const pool = BOSS_POOL[a] || BOSS_POOL[1]; run.bosses.push(pool.length > 1 ? Rng.pick(rng, pool) : pool[0]); }
  },
  r: function () { return Rng.next(run.rng); },
  // 원정 기록 (U66): 들어간 방 수, 쓰러뜨린 적, 카드별 쓴 횟수, 잃은 대원 이름, 실패 원인('hunger' 또는 방 종류). 옛 저장에 없으면 만든다
  log: function () { return run.log || (run.log = { rooms: 0, kills: 0, cards: {}, lost: [], cause: null }); },
  // 결과 화면에 쓸 기록: { act, rooms, kills, wins, top: [카드 id, 횟수] 또는 null, lost, cause }
  record: function () {
    const L = Run.log(), top = Object.keys(L.cards).sort(function (a, b) { return L.cards[b] - L.cards[a]; })[0];
    return { act: run.act, rooms: L.rooms, kills: L.kills, wins: run.wins || 0, top: top ? [top, L.cards[top]] : null, lost: L.lost.slice(), cause: L.cause };
  },
  // 이번 막의 기록 (U65): { rooms, kills, lost }. 막을 시작할 때(마을을 나설 때) actMark가 적어 둔 값과의 차이
  actMark: function () { const L = Run.log(); L.from = { rooms: L.rooms, kills: L.kills, lost: L.lost.length }; },
  actRecord: function () {
    const L = Run.log(), f = L.from || { rooms: 0, kills: 0, lost: 0 };
    return { rooms: L.rooms - f.rooms, kills: L.kills - f.kills, lost: L.lost.slice(f.lost) };
  },
  int: function (a, b) { return Rng.int(run.rng, a, b); },

  // ---- 탐색 (content/rooms.md, 수치는 data/map.js) ----
  // 지금 갈 수 있는 방 id 목록. 막에 처음 들어왔으면 지도를 만든다 (js/runmap.js). 보스방이 열렸고 이어져 있으면 맨 앞
  explore: function () {
    if (run.over || run.inNode || run.pendingReward) return [];
    if (!run.rooms.length) {
      if (!run.map || run.map.act !== run.act) Run.makeMap(Math.max(0, Run.need() - run.pieces));
      if (Run.caught()) Run.chaseRoom(); // 뒤쫓는 것과 마주쳤다: 이 싸움을 끝내야 갈 수 있다
      else { Run.roadStep(); Run.mapLook(); } // 길 위의 일 (js/runroad.js)
    }
    return Run.reachable();
  },
  // 방 종류 뽑기 (막의 첫 방 뒤). 만든 방(ready)만, 마지막 조각만 남으면 야영지 2배
  rollType: function () {
    const solo = Run.soloLeft();
    const C = MAP_CONFIG, near = run.pieces >= Run.need() - 1;
    return Rng.weighted(run.rng, C.ready.filter(function (k) { return !(solo && k === "elite"); }).map(function (k) { return [k, C.typeWeights[k] * (near ? { rest: C.restNearBoss, shop: C.shopNearBoss }[k] || 1 : 1)]; }));
  },
  addRoom: function (type, known) {
    const room = { id: "a" + run.act + "r" + run.roomNo++, act: run.act, type: type, known: !!known };
    room.terrain = Terrain.roll(Rng.make((run.seed + run.roomNo * 7919) >>> 0), run.act, type); // 지형 (방마다 따로 뽑아 런 난수는 그대로)
    run.rooms.push(room);
    runIndex[room.id] = room;
    return room;
  },
  // 저장에서 읽은 뒤: 지도의 방과 rooms·room이 같은 방을 가리키게 다시 잇는다. 지도가 없던 저장(2026-12-23 전)은 다음 탐색에서 만든다
  mapLink: function () {
    if (!run.map && !run.inNode) run.rooms = [];
    const by = {};
    if (run.map) run.map.cells.forEach(function (c) { by[c.id] = c; });
    run.rooms = run.rooms.map(function (r) { return by[r.id] || r; });
    if (run.room) run.room = by[run.room.id] || run.room;
    Run.buildIndex();
  },
  buildIndex: function () {
    runIndex = {};
    run.rooms.concat(run.room ? [run.room] : [], run.map ? run.map.cells : []).forEach(function (r) { runIndex[r.id] = r; });
  },
  node: function (id) { return runIndex[id]; },
  viewAct: function () { return run.act; },
  // 지금 고를 수 있는 방
  reachable: function () { return run.inNode ? [] : run.rooms.map(function (r) { return r.id; }); },
  // 들어가면 종류가 드러난다 (갈 수 있는 방은 방을 끝낸 뒤 다시 정한다)
  pickRoom: function (id) {
    const room = runIndex[id];
    if (!room || run.rooms.indexOf(room) < 0) return null;
    room.known = true;
    run.room = room;
    run.rooms = [];
    return room;
  },
  // 지도와 자동 플레이는 목적지를 골라도 한 번에 한 칸씩만 이동한다.
  walk: function (id) {
    const n = Run.node(id);
    if (!n || run.inNode || run.over || run.pendingReward || run.town || (run.map && run.map.returnStory)) return null;
    if (!run.rooms.includes(n) && !Run.canRevisit(n)) return null;
    if (Run.inMap(n)) {
      const next = Run.walkPath(n)[0];
      if (!next || Run.caught()) return null;
      if (next !== n || (n.done && !n.keepLeft)) {
        // 지나가는 방에서는 방 완료, 보상, 추적자 턴을 다시 처리하지 않는다.
        run.map.at = next.id;
        if (run.road) run.road.line = null;
        const step = Run.eat(MAP_GRID.backFood);
        step.revisit = true;
        if (Run.caught()) run.rooms = [];
        else if (!run.over) Run.returnEvent(next);
        return step;
      }
    }
    return Run.enter(id);
  },
  // 방 입장 처리. 개발자 메뉴와 테스트는 이동을 생략하고 방을 바로 열기도 한다.
  enter: function (id) {
    if (run.inNode === id) return null;
    const n = Run.node(id), meets = Run.chaseMeets(n);
    if (!Run.pickRoom(id)) return null;
    if (meets) Run.chase().met = true; // 뒤쫓는 것이 있는 방이다: 방을 끝내면 싸운다
    run.inNode = id;
    if (run.room.chase) return null;
    Run.log().rooms++;
    return Run.eat(Run.walkFood(n));
  },
  // 방 하나에 들어갈 때 먹을 식량 (굶주림의 저주·잿길 +, 여행자의 지팡이 -1, 최소 1)
  eatNeed: function () {
    const n = run.party.members.length + Mark.partySum(run.party, "hunger") + Epithet.partySum(run.party, "hunger") + (RunEvent.flag("ash") ? EVENT_CONFIG.ashFood : 0); // 허기 (각인): +1
    return Math.max(1, n - (Relic.fxOf(run.relics).walker || 0));
  },
  // 한 칸 이동할 때 (economy.md): 기본은 살아 있는 대원 수만큼 식량. 식량이 0이면 굶주림 (전원 체력 피해, 쓰러지면 영구 사망, 모두 쓰러지면 원정 실패)
  // { ate, food, hunger, dead: [대원] }
  eat: function (need = Run.eatNeed()) {
    const out = { ate: 0, food: run.food, hunger: 0, dead: [] };
    if (run.food > 0) {
      out.ate = Math.min(need, run.food);
      run.food -= out.ate;
    } else {
      out.hunger = ECONOMY.hunger;
      run.party.members.slice().forEach(function (m) {
        m.hp = Math.max(0, m.hp - ECONOMY.hunger);
        if (m.hp <= 0) out.dead.push(Party.kill(run.party, m.key));
      });
      out.dead.forEach(function (m) { Run.log().lost.push(Party.fullName(m)); });
      if (!run.party.members.length) { run.over = "lose"; Run.log().cause = "hunger"; }
    }
    out.food = run.food;
    return out;
  },
  // 방에 붙은 지형 (옛 저장에는 없다)
  terrainOf: function (n) { return (n && n.terrain) || []; },
  hasTerrain: function (n, k) { return Run.terrainOf(n).indexOf(k) >= 0; },
  // 방을 끝냈다: 지도 조각을 얻었으면 센다. 보스방이면 마을을 거쳐 다음 막(조각 0), 마지막 막이면 원정 완료. 얻은 조각 수
  resolve: function () {
    const n = runIndex[run.inNode];
    run.inNode = null;
    run.room = null;
    if (!n) return 0;
    if (n.type === "boss") {
      if (n.act >= MAP_CONFIG.acts) run.over = "clear";
      else { run.act = n.act + 1; Run.pieceReset(); run.done = 0; run.combos = null; Mark.actEnd(run.party); Run.arriveTown(n.act); } // '막 끝까지' 각인이 사라지고 마을로 (js/runtown.js)
      return 0;
    }
    if (n.type === "keepsake") { // 지나온 방으로 남겨 길을 열고, 유품을 두고 오면 다시 갈 수 있다
      n.keepLeft = !run.keep.includes(n.act);
      Run.mapStep(n);
      Run.chaseStep(n);
      return 0;
    }
    if (n.got) run.pieces++;
    run.last = { chase: !!n.chase, got: !!n.got }; // 방금 끝낸 방 (길 위의 한마디)
    run.done++;
    RunEvent.dueStep(); // 이벤트의 뒷일 (js/runmemory.js)
    Run.mapStep(n);
    Run.chaseStep(n);
    Run.terrainOf(n).forEach(function (k) { // 지형: 채집 장소·미로 (식량), 지름길 (샛길)
      const d = GAME_TERRAIN[k];
      if (d && d.food) run.food = Math.max(0, Math.min(ECONOMY.maxFood, run.food + d.food));
      if (d && d.gold) run.gold += d.gold; // 버려진 장터 (4막)
      if (d && d.path && Run.inMap(n)) Run.openPath(n);
    });
    return n.got ? 1 : 0;
  },
  // 깊은 곳 (지도 조각 2개부터): 일반 전투 3마리 확률이 오르고 엘리트는 강화 조합
  deep: function () { return run.pieces >= PIECE_CONFIG.deep; },

  // ---- 전투 ----
  // 칸의 전투 구성 → BattleView.open 재료. kind를 주면 그 종류로 (개발자 메뉴)
  // 일반 전투는 조합표에서 뽑고(한 번 뽑은 칸은 이어하기에도 같은 조합), 적 스탯에 막 보정 × 종류 보정을 곱한다
  battleSetup: function (id, kind) {
    if (runIndex[id].wearer) return RunWearer.setup();
    const n = runIndex[id], type = kind || (n.grave === 1 ? "battle" : n.type); // 공동묘지의 두 번째 전투는 일반 전투
    let keys;
    if (n.remnant) keys = n.remnant;
    else if (type === "battle") keys = Run.pickCombo(n).enemies;
    else if (n.chase) keys = [CHASE_CONFIG.enemy];
    else if (type === "elite") keys = Run.pickElite(n);
    else keys = Run.bossLineup(n.act);
    if (type === "boss" && Run.bossKey(n.act) === "graveDigger" && RunEvent.flag("coffinCut")) keys.splice(keys.indexOf("coffin"), 1); // 파다 만 무덤: 빈 관 1개 적게
    const drop = function (flag, boss, key) { if (type === "boss" && Run.bossKey(n.act) === boss && RunEvent.flag(flag)) keys.splice(keys.indexOf(key), 1); }; // 2막 이벤트의 표시: 함께 서는 적 하나가 없다
    drop("knightGone", "heresyJudge", "cryptKnight"); drop("choirHush", "choirMaster", "choirWraith");
    const bell = type === "boss" && RunEvent.flag("bellCut") ? EVENT_CONFIG.bellToll : 0; // 끊어지지 않는 종줄: 타종이 낮게 시작
    const veil = type === "boss" ? RunEvent.flagVal("brideVeil") : undefined, penance = type === "boss" && RunEvent.flag("penance"); // 혼주의 행렬: 재의 신부 시작 면사포, 참회한 아버지 (처음 2턴 서약 없음)
    const bride = function (e) { if (veil !== undefined) e.gimmick = Object.assign(e.gimmick || {}, { veilStart: veil }); if (penance) e.gimmick = Object.assign(e.gimmick || {}, { vowDelay: EVENT_CONFIG.penanceTurns }); return e; };
    const byFlag = function (e) { // 2막(해의 문, 달의 문)·3막(거인의 손가락, 소리 없는 호수) 이벤트의 표시
      if ((e.key === "sunStatue" || e.key === "moonStatue") && RunEvent.flag("statueCrack")) { e.maxHp = e.hp; e.hp = Math.floor(e.hp * (1 - EVENT_CONFIG.act2.statue)); }
      if (e.key === "frozenColossus" && RunEvent.flag("giantArm")) e.gimmick = { arm: EVENT_CONFIG.act3.arm };
      if (e.key === "mirrorLady" && RunEvent.flag("lakeStill")) e.gimmick = { still: EVENT_CONFIG.act3.still };
      const X = EVENT_CONFIG.act4; // 4막 (다음 대역들의 방, 머리를 재는 방, 놓지 못하는 손)
      if (e.key === "standIn" && RunEvent.flag("crownStay")) e.gimmick = { crownStay: X.crownStay };
      if (e.key === "crownPriest" && RunEvent.flag("riteLate")) e.gimmick = { riteLate: X.riteLate };
      if (e.key === "mergedCrowd" && RunEvent.flag("crowdCut")) { e.maxHp = e.hp; e.hp = Math.floor(e.hp * (1 - X.crowdCut)); }
      return e;
    };
    return {
      ...(n.remnant ? { seed: n.seed } : {}),
      eventNotes: type === "boss" ? RunEvent.bossNotes(Run.bossKey(n.act)) : [],
      owed: type === "boss" ? Run.owed(n.act) : null,
      title: TEXT.run.battleTitle(n.act, n.remnant ? "remnant" : n.chase ? "chase" : type) + (type === "boss" ? " · " + Run.bossName(n.act) : ""),
      ...(keys.includes("lateKing") ? Run.kingSetup() : {}),
      scale: Run.scale(n.act, type, n.chase),
      allies: Party.battleAllies(run.party), grow: Level.party(run.party), relics: (run.relics || []).slice(),
      food: run.food || 0, gold: run.gold || 0,
      enemies: keys.map(function (k) {
        let e = Run.chaseScale(Run.scaled(k, n.act, type, n.chase), n);
        if (n.remnant) e.hp = Math.max(1, Math.floor(e.hp * ROAD_CONFIG.remnant.hp));
        if (Run.hasTerrain(n, "mutation")) e = Terrain.mutate(e);
        if (bell && k === "funeralBell") e.gimmick = { toll: bell };
        return k === "ashBride" ? bride(e) : type === "boss" ? byFlag(e) : e;
      }),
      graveRound: Run.hasTerrain(n, "graveyard") ? (n.grave === 1 ? 2 : 1) : 0,
      combined: !!n.graveReward,
      terrain: Run.terrainOf(n).slice(), // 지형 (돌연변이는 위에서 적 스탯에 넣었다)
    };
  },
  // 이름을 맡기는 책상의 빚: 보스 전투에서 갚는다 { k: 전원이 잃는 최대 체력 비율, turn: 갚는 아군 턴 } 또는 null
  owed: function (act) { const n = RunEvent.num("debt3"), C = EVENT_CONFIG.act3; return n ? { k: C.debt[n - 1], turn: Run.bossKey(act) === "frostBroker" ? C.debtLate : 1 } : null; },
  // 그 막의 보스 키 (옛 저장에 없으면 후보의 첫 보스)
  bossName: function (act) { const d = GAME_ENEMIES[Run.bossKey(act)]; return d.title || d.name; }, // 해와 달의 성상처럼 둘이 한 보스면 title
  kingSetup: function () {
    return { bosses: run.bosses.slice(0, 4), kingDoor: EVENT_CONFIG.act5.doors.find(RunEvent.flag), keepsakeCount: (run.keep || []).length };
  },
  bossKey: function (act) { return (run.bosses && run.bosses[act - 1]) || (BOSS_POOL[act] || BOSS_POOL[1])[0]; },
  // 보스 전투의 적: 보스 + 함께 나오는 적 (조합표를 쓰지 않는다)
  bossLineup: function (act) {
    const k = Run.bossKey(act), d = GAME_ENEMIES[k];
    return d.lineup ? d.lineup.slice() : [k].concat(d.companions || []); // lineup = 보스 자리를 포함한 시작 배치
  },
  // 막 보정 × 종류 보정 (data/encounters.js). 체력 버림, 공격·마법 반올림. 소환체는 그대로
  scaled: function (key, act, type, chase) {
    const d = GAME_ENEMIES[key], m = Run.scale(act, type, chase);
    if (d.summon) return { key: key };
    return { key: key, hp: Math.floor(d.hp * m.hp), atk: Math.round((d.atk || 0) * m.atk), mag: Math.round((d.mag || 0) * m.atk) };
  },
  // 막 보정 × 종류 보정 배율 { hp, atk } (전투 중에 바뀌어 나오는 적도 이 배율을 쓴다: Combat.begin의 scale)
  scale: function (act, type, chase) {
    const S = ENEMY_SCALE, a = S.act[act] || S.act[Math.max.apply(null, Object.keys(S.act).map(Number))], k = (!chase && a.kind && a.kind[type]) || S.kind[type] || S.kind.battle; // 추격자는 막별 엘리트 추가 보정에서 제외한다
    return { hp: a.hp * k.hp, atk: a.atk * k.atk };
  },
  // 엘리트 조합: 3종 중 하나(같은 확률), 지도 조각 2개부터 강화 조합. 같은 칸은 이어하기에도 같은 조합
  pickElite: function (n) {
    const tabs = GAME_ENCOUNTERS, tab = tabs[n.act] || tabs[Math.max.apply(null, Object.keys(tabs).map(Number))];
    let e = run.pick && run.pick.node === n.id ? tab.elite.find(function (x) { return x.id === run.pick.combo; }) : null;
    if (!e) { e = Rng.pick(run.rng, tab.elite); run.pick = { node: n.id, combo: e.id }; }
    return Run.deep() ? e.strong : e.base;
  },
  // 이번 막에 치른 일반 전투 수 (옛 저장에는 n이 없어 나온 조합 수로 센다)
  fights: function () { const c = run.combos; return c && c.act === run.act ? (c.n === undefined ? c.seen.length : c.n) : 0; },
  // 원정 처음의 1마리 전투가 아직 남았나 (그동안 엘리트 방은 나오지 않는다)
  soloLeft: function () { const t = GAME_ENCOUNTERS[run.act]; return !!(t && t.solo) && Run.fights() < ENCOUNTER_RULES.soloFights; },
  // 일반 전투 조합 뽑기 (content/enemies-act1-combos.md "뽑는 규칙"): 1막 처음 3번은 1마리(solo), 그다음(다른 막은 첫 전투)은 첫 방 풀, 그 뒤 2마리·3마리 풀.
  // 바로 앞 조합은 안 나오고, 이번 막에 나온 조합은 가중치 절반. run.combos = { act, last, seen }, run.pick = 이 칸의 조합
  pickCombo: function (n) {
    const tabs = GAME_ENCOUNTERS, tab = tabs[n.act] || tabs[Math.max.apply(null, Object.keys(tabs).map(Number))], R = Object.assign({}, ENCOUNTER_RULES, (ENCOUNTER_RULES.act || {})[n.act]);
    const all = (tab.solo || []).concat(tab.first, tab.two, tab.three);
    if (run.pick && run.pick.node === n.id) return all.find(function (c) { return c.id === run.pick.combo; });
    if (!run.combos || run.combos.act !== n.act) run.combos = { act: n.act, last: null, seen: [] };
    const rec = run.combos;
    const nth = Run.fights(), solo = tab.solo ? R.soloFights : 0; // 이번 막의 몇 번째 일반 전투인가 (0부터)
    const pool = RunEvent.flag("three") ? tab.three : nth < solo ? tab.solo.filter(function (c) { return rec.seen.indexOf(c.id) < 0; }) : nth === solo ? tab.first : Run.r() < (Run.deep() ? R.threeChanceDeep : R.threeChance) ? tab.three : tab.two; // 종줄을 당겼다: 모두 3마리
    let cand = pool.filter(function (c) { return c.id !== rec.last; });
    if (!cand.length) cand = pool;
    const c = Rng.weighted(run.rng, cand.map(function (x) { return [x, x.w * (rec.seen.indexOf(x.id) >= 0 ? R.seenWeight : 1)]; }));
    rec.last = c.id;
    rec.n = nth + 1;
    if (rec.seen.indexOf(c.id) < 0) rec.seen.push(c.id);
    run.pick = { node: n.id, combo: c.id };
    return c;
  },
  battleSeed: function () { return Run.int(1, 999999999); },
  // 전투 뒤: 체력·사망을 파티에 반영. 'win' | 'lose' | 'clear'와 쓰러진 대원 목록
  afterBattle: function (st) {
    const dead = Party.afterBattle(run.party, st), L = Run.log(), n = runIndex[run.inNode] || {}, act = n.act || 1;
    const extra = n.grave === 1; // 공동묘지의 두 번째 전투: 보상은 일반 전투
    const type = n.keepFight ? "elite" : n.type === "event" || extra ? "battle" : n.type || "battle"; // 이벤트 전투: 보상은 일반 전투와 같다
    const penance = n.type === "boss" && RunEvent.flag("penance") && Run.bossKey(act) === "ashBride"; // 참회한 아버지: 재의 신부를 이기면 늦은 혼서의 정수 (막이 바뀌기 전에 본다)
    const hot = type === "boss" || n.chase ? { gold: 0, gear: 0 } : Run.chaseFx(); // 뒤쫓는 것이 가까울수록 보상도 크다 (방이 끝나기 전에 본다)
    Mark.afterBattle(run.party); // 전투 수 각인 -1
    L.kills += st.enemies.filter(function (e) { return e.hp <= 0 && !e.vanished; }).length;
    Object.keys(st.played || {}).forEach(function (k) { L.cards[k] = (L.cards[k] || 0) + st.played[k]; });
    dead.forEach(function (m) { L.lost.push(Party.fullName(m)); });
    if (n.wearer) return RunWearer.finish(st, dead);
    if (st.over !== "win" || !run.party.members.length) { run.over = "lose"; L.cause = n.type || type; return { result: "lose", dead: dead }; }
    if (st.food !== undefined) run.food = Math.min(ECONOMY.maxFood, st.food); // 전투 중 바뀐 식량(요리사)·얻은 골드(도둑)를 런으로
    run.gold = (run.gold || 0) + (st.gold || 0);
    if (n.remnant) {
      // 전투 중 카드로 쓴 자원은 반영한다. 원래 방의 완료·전리품·추적자 턴은 반복하지 않는다.
      const gold = Run.remnantGold();
      run.gold += gold;
      run.wins = (run.wins || 0) + 1;
      run.pendingReward = { src: "remnant", gold: gold, loot: st.gold || 0, choices: [] };
      run.room = run.inNode = null;
      Run.buildIndex();
      return { result: "win", dead: dead };
    }
    if (RunWearer.eligible(n)) return RunWearer.begin(n, dead);
    const care = Run.care();
    if (type === "boss" && act >= MAP_CONFIG.acts) {
      run.wins = (run.wins || 0) + 1;
      Run.resolve();
      return { result: "clear", dead: dead, care: care };
    }
    const bonus = key => Run.terrainOf(n).reduce((sum, k) => sum + (GAME_TERRAIN[k]?.[key] || 0), 0);
    const gold = Math.round(Run.battleGold(type, act) * (1 + hot.gold)) + run.party.members.reduce(function (n, m) { return n + (Epithet.traits(m).winGold || 0); }, 0); // 넉넉한 지갑 (살아 있는 환전상)
    const soul = Level.gain(n.chase ? "chase" : type, act) + (Relic.fxOf(run.relics || []).winSoul || 0) + bonus("winSoul");
    const provisions = REWARD_CONFIG.food + Relic4.winFood(run.relics, st.turn) + bonus("winFood");
    // 공동묘지 첫 승리에는 대원 상태와 전투 중 쓴 자원만 반영한다. 전리품은 두 번째 승리까지 방에 보관한다.
    if (!n.grave && Run.hasTerrain(n, "graveyard")) {
      n.grave = 1;
      run.pick = null;
      n.graveReward = { gold, soul, provisions, loot: st.gold || 0, type, gearBonus: hot.gear,
        choices: Run.rewardChoices(st, type, act), enemies: st.enemies.map(e => ({ key: e.key })) };
      run.wins = (run.wins || 0) + 1;
      return { result: "win", nextBattle: true, dead, care };
    }
    // 옛 저장에서 이미 첫 보상을 받았다면 이번 전투만 정산한다.
    const first = extra && n.graveReward;
    if (extra) { n.grave = 2; delete n.graveReward; }
    const total = { gold: gold + (first?.gold || 0), soul: soul + (first?.soul || 0), loot: (st.gold || 0) + (first?.loot || 0) };
    run.gold += total.gold;
    run.party.soul = (run.party.soul || 0) + total.soul;
    const food0 = run.food;
    run.food = Math.min(ECONOMY.maxFood, food0 + provisions + (first?.provisions || 0));
    total.food = run.food - food0;
    const evWin = n.type === "event" && n.event && n.event.battle ? RunEvent.battleWon(n, st) : null; // 이벤트 전투: 더하는 결과, 다음 장면이 있으면 방이 이어진다
    const chest = Run.hasTerrain(n, "graverob") && !n.chestDone; // 도굴 가능: 마지막 전투 뒤 보물상자 (상자를 열거나 지나가면 방이 끝난다)
    if (chest) n.chest = true;
    const found = [first ? Run.rollKey(first.type) : null, n.piece === "guard" ? Run.gainPiece(n) : null, type === "boss" ? null : Run.rollKey(type)].filter(Boolean); // 파수꾼의 지도 조각, 열쇠
    const keepLine = n.keepFight ? RunKeep.gain(n) : null;
    if ((!evWin || !evWin.keep) && !chest) Run.resolve();
    const choices = Run.rewardChoices(st, type, act, first?.choices);
    run.pendingReward = { ...total, choices, remove: !!REWARD_CONFIG.removeAt[type] };
    if (first) {
      const r = run.pendingReward;
      r.choices = first.choices.concat(choices);
      r.picks = 2;
      r.remove = !!REWARD_CONFIG.removeAt[first.type];
      r.firstGear = first.type === "battle" ? Run.gearDrop(act, first.gearBonus) : Run.uniqueDrop(first, first.type);
      if (RELIC_CONFIG.grades[first.type]) r.relic = Run.relicDrop(RELIC_CONFIG.grades[first.type], act);
    }
    // 공동묘지는 한 번 정산한다. 첫 전투가 엘리트라면 둘째 전투의 일반 후보만 기억한다.
    if (type === "battle" && REWARD_CONFIG.recentPasses[act]) {
      const normal = first?.type === "battle" ? run.pendingReward.choices : choices;
      run.pendingReward.trackCommon = normal.filter(k => ESSENCE_GROUPS.common.includes(k));
    }
    if (keepLine) { found.push(keepLine); run.pendingReward.keepAct = act; }
    if (found.length || (evWin && evWin.lines.length)) run.pendingReward.ev = found.concat(evWin ? evWin.lines : []);
    if (penance) { const o = { lines: [TEXT.event.penanceWin] }; RunEvent.apply({ op: "essGain", key: "lateLetter" }, { out: o, picks: [], lost: [] }); run.pendingReward.ev = o.lines; }
    run.pendingReward.gear = type === "battle" ? Run.gearDrop(act, hot.gear) : Run.uniqueDrop(st, type); // 일반 전투: 공용 장비, 엘리트·보스: 고유 장비
    if (RELIC_CONFIG.grades[type] && !(n.keepFight && act === 1)) run.pendingReward.relic = Run.relicDrop(RELIC_CONFIG.grades[type], act); // 엘리트·보스: 유물 확정
    run.wins = (run.wins || 0) + 1; // 첫 전투의 정수를 뽑은 뒤 센다
    return { result: "win", dead: dead, care: care, actClear: type === "boss" ? act : 0 }; // actClear = 돌파한 막 (보스를 이겼고 다음 막이 있다)
  },
  // 돌봄 (약초꾼·떠돌이 사제의 정수): 이긴 전투 뒤 살아 있는 대원이 최대 체력의 care% 회복. 여럿이면 가장 큰 값 하나. { pct, total } 또는 null
  care: function () {
    const k = Trait.best(run.party.members, "care");
    if (!k) return null;
    let total = 0;
    run.party.members.forEach(function (m) {
      const h = Math.min(m.maxHp - m.hp, Math.floor(m.maxHp * k));
      m.hp += h;
      total += h;
    });
    return { pct: Math.round(k * 100), total: total };
  },
  // ---- 전투 보상 (essences.md "전투 정수 보상", 수치는 data/rewards.js) ----
  battleGold: function (type, act) {
    const g = REWARD_CONFIG.gold;
    return type === "boss" ? g.boss + g.bossPerAct * (act - 1) : g[type] || g.battle;
  },
  // 몬스터 정수가 후보에 나올 수 있나: 살아 있는 대원이 모두 이미 가졌으면 빠진다
  monsterOk: function (key) {
    return !!GAME_ESSENCES[key] && !run.party.members.every(function (m) { return Party.has(m, key); });
  },
  // 정수 후보 3개 (서로 다르다). type = battle | elite | boss
  //   일반: 1번 자리 70%(런의 첫 전투는 반드시) 이 전투의 몬스터 정수, 2번 자리 30% 다른 몬스터 정수, 나머지는 공용
  //   엘리트: 1번 자리 그 엘리트 정수, 나머지 공용 / 보스: 1번 그 보스 정수, 2번 이번 막 엘리트 정수 중 1개, 3번 공용
  rewardChoices: function (st, type, act, excluded = []) {
    const C = REWARD_CONFIG, out = [], mons = [], big = [];
    type = type || "battle"; act = act || 1;
    ((st && st.enemies) || []).forEach(function (u) {
      if (u.summon || mons.indexOf(u.key) >= 0 || big.indexOf(u.key) >= 0 || !Run.monsterOk(u.key)) return;
      const d = GAME_ENEMIES[u.key] || {};
      ((type === "elite" && d.elite) || (type === "boss" && d.boss) ? big : mons).push(u.key);
    });
    const add = function (k) { if (k && !excluded.includes(k) && out.indexOf(k) < 0 && out.length < C.choices) out.push(k); };
    if (type === "battle") {
      const m = Rng.shuffle(run.rng, mons);
      if (m.length && (!run.wins || Rng.next(run.rng) < C.monsterFirst)) add(m.shift());
      if (m.length && Rng.next(run.rng) < C.monsterSecond) add(m.shift());
    } else {
      add(big[0]);
      if (type === "boss") {
        const el = (ESSENCE_GROUPS["act" + act + "Elite"] || []).filter(function (k) { return Run.monsterOk(k) && out.indexOf(k) < 0; });
        if (el.length) add(Rng.pick(run.rng, el));
      }
    }
    const tab = C.grades[type] || C.grades.battle, w = tab[act] || tab[Math.max.apply(null, Object.keys(tab).map(Number))];
    // 보유 칸이나 대원에게 있는 정수는 합치기에 쓸 수 있다.
    const avoid = type === "battle" && C.recentPasses[act] && run.recentPasses
      ? run.recentPasses.flat().filter(k => !run.party.inv.some(e => e.key === k) && !run.party.members.some(m => Party.has(m, k)))
      : [];
    for (let guard = 0; out.length < C.choices && guard < 50; guard++) add(Run.commonPick(w, excluded.concat(out), avoid));
    return out;
  },
  // 넘친 장비는 추첨 결과 그대로 저장한다. 여러 개면 먼저 나온 것부터 고른다.
  offerGear: function (key, act, unique) {
    const got = Gear.gain(run.party, key, 0, act);
    if (!got) (run.gearOffers || (run.gearOffers = [])).push({ key: key, act: act, unique: unique });
    if (got && unique) run.gearMiss[unique] = 0;
    return { key: key, got: got };
  },
  decideGear: function (index) { // null = 포기
    const o = run.gearOffers && run.gearOffers[0];
    if (!o || index === undefined) return false;
    if (index !== null) {
      if (!Gear.gain(run.party, o.key, 0, o.act, index)) return false;
      if (o.unique) run.gearMiss[o.unique] = 0;
    }
    const drops = [run.pendingReward?.firstGear, run.pendingReward?.gear].filter(g => g && !g.got);
    const gear = drops[drops.length - run.gearOffers.length];
    if (gear && gear.key === o.key) gear.got = index !== null;
    run.gearOffers.shift();
    return true;
  },
  // 일반 전투 장비 드랍 (equipment-common.md): 막별 확률로 공용 장비 1개를 보유 칸에. { key, got: 보유 칸에 들어갔나 } 또는 null
  gearDrop: function (act, more) {
    const D = GEAR_CONFIG.drop, a = D.grades[act] ? act : Math.max(...Object.keys(D.grades));
    if (Rng.next(run.rng) >= D.battle[a] + (more || 0)) return null;
    const key = Gear.rollCommon(run.rng, D.grades[a]);
    return key ? Run.offerGear(key, act) : null;
  },
  // 엘리트·보스 고유 장비 드랍 (equipment.md "드랍 설계"): 엘리트 50%·보스 80%, 같은 종류로 연속 미드랍하면 +10%p씩 (받으면 0으로)
  // 드랍되면 그 몬스터의 고유 장비 중 등급 가중치로 1개. { key, got } 또는 null
  uniqueDrop: function (st, type) {
    const U = GEAR_CONFIG.unique, cfg = U[type], miss = run.gearMiss = run.gearMiss || { elite: 0, boss: 0 };
    const own = function (key) { return Object.keys(GAME_EQUIPMENT).filter(function (k) { return GAME_EQUIPMENT[k].from === key; }); };
    const mon = cfg && ((st && st.enemies) || []).find(function (e) { return own(e.key).length; });
    if (!mon) return null;
    if (Rng.next(run.rng) >= cfg.chance + U.miss * miss[type]) { miss[type]++; return null; }
    const key = Rng.weighted(run.rng, own(mon.key).map(function (k) { return [k, cfg.w[GAME_EQUIPMENT[k].grade] || 1]; }));
    return Run.offerGear(key, undefined, type);
  },
  // ---- 유물 (relics.md): 엘리트·보스 확정, 유물 상자 ----
  // 등급 확률표 w로 유물 1개를 얻는다. { key } 또는 모두 가졌으면 { gold }. 장의사의 집게면 제거 대기
  relicDrop: function (w, act = run.act) { // 보스 보상은 마을에 도착해도 방금 끝낸 막 기준
    run.relics = run.relics || [];
    const key = Relic.roll(run.rng, w, run.relics, act);
    if (!key) { run.gold += RELIC_CONFIG.allGold; return { gold: RELIC_CONFIG.allGold }; }
    Run.gainRelic(key);
    return { key: key };
  },
  gainRelic: function (key) {
    run.relics = (run.relics || []).concat(key);
    Relic.partyHp(run.relics, run.party.members); // 거신의 손톱
    Relic4.seats(run.relics, run.party.members); // 빈 왕좌
    if (GAME_RELICS[key].fx.tongs) run.tongs = true;
  },
  // 장의사의 집게: 얻을 때 장착 정수 1개 제거 (무료, 넘길 수 있다). memberKey가 없으면 넘기기. 제거한 정수 또는 null(넘김)
  tongsRemove: function (memberKey, idx) {
    if (!run.tongs) return null;
    run.tongs = false;
    return memberKey ? Party.removeEssence(run.party, memberKey, idx) : null;
  },
  // 등급 확률표 w(일반/희귀/에픽/레전더리 %)로 등급 번호 하나
  rollGrade: function (w) {
    let r = Rng.next(run.rng) * w.reduce(function (a, b) { return a + b; }, 0), gi = 0;
    while (gi < w.length - 1 && r >= w[gi]) { r -= w[gi]; gi++; }
    return gi;
  },
  // 공용 정수 1개: 등급을 확률표 w로 고르고, 그 등급에 남은 것이 없으면 가까운 등급(아래 먼저)에서
  commonPick: function (w, taken, avoid = []) {
    const C = REWARD_CONFIG, gi = Run.rollGrade(w);
    const left = function (g) { return ESSENCE_GROUPS.common.filter(function (k) { return GAME_ESSENCES[k].grade === g && taken.indexOf(k) < 0; }); };
    for (let d = 0; d < C.gradeOrder.length; d++) {
      for (const g of [gi - d, gi + d]) {
        const l = g >= 0 && g < C.gradeOrder.length ? left(C.gradeOrder[g]) : [];
        if (l.length) {
          // 같은 등급에서만 대체한다. 전부 지나친 후보라면 등급과 중복 금지 규칙을 우선한다.
          const fresh = avoid.length ? l.filter(k => !avoid.includes(k)) : l;
          return Rng.pick(run.rng, fresh.length ? fresh : l);
        }
      }
    }
    return null;
  },
  // 보상 고르기: memberKey가 있으면 그 대원에게 바로 장착, "inv"면 보유 칸으로, key가 없으면 넘기기. 안 되면 false
  takeReward: function (key, memberKey) {
    const r = run.pendingReward;
    if (key) {
      if (!r || r.choices.indexOf(key) < 0) return false;
      if (memberKey && memberKey !== "inv" ? !Party.equipNew(run.party, memberKey, key) : !Party.gain(run.party, key)) return false;
      Run.spendPick(key);
    } else Run.finishReward();
    return true;
  },
  // 마지막 선택이나 넘기기가 확정될 때만 기록한다. 앞서 고른 정수는 이미 choices에서 빠졌다.
  finishReward: function (key) {
    const r = run.pendingReward, limit = REWARD_CONFIG.recentPasses[run.act];
    if (limit && r?.trackCommon) {
      const passed = r.trackCommon.filter(k => k !== key && r.choices.includes(k));
      run.recentPasses = (run.recentPasses || []).concat([passed]).slice(-limit);
    }
    run.pendingReward = null;
  },
  // 공동묘지는 한 번 고른 정수를 빼고 남은 후보에서 다시 고른다. 무료 제거는 한 번만 가능하다.
  spendPick: function (key) {
    const r = run.pendingReward;
    if (!(r.picks > 1)) { Run.finishReward(key); return; }
    r.picks--;
    if (key) r.choices.splice(r.choices.indexOf(key), 1);
    else r.remove = false;
  },
  // 엘리트·보스 보상: 후보를 받지 않고 장착 정수 1개 제거 (무료). 제거한 정수 또는 null
  removeReward: function (memberKey, idx) {
    if (!run.pendingReward || !run.pendingReward.remove) return null;
    const e = Party.removeEssence(run.party, memberKey, idx);
    if (e) Run.spendPick();
    return e;
  },

  // 방(야영지·보물방·방랑 상인·빈 이벤트방)은 js/runrooms.js가 Run에 더한다

  // ---- 저장 (글자로 바꾸기만, 기기에 쓰는 일은 화면 쪽 saveRun) ----
  write: function () { return SaveData.write(run); },
  read: function (text) {
    const r = SaveData.read(text);
    if (!r || !r.party || !r.rooms) return false;
    run = r;
    if (Array.isArray(run.pendingReward)) run.pendingReward = { gold: 0, loot: 0, choices: run.pendingReward, remove: false }; // 26번 전 저장
    run.gold = run.gold || 0; run.wins = run.wins || 0;
    if (run.food === undefined) run.food = ECONOMY.startFood; // 25번 전 저장
    if (run.bosses && run.bosses.length) Run.pickBosses(Rng.make((run.seed + 7331) >>> 0)); // 옛 저장은 이미 정한 보스를 그대로 두고 빠진 막만 채운다
    Level.fix(run.party, run.act); // 레벨이 없던 저장 (2026-12-23)
    Gear.fix(run.party); // 36번 전 저장: 장비 칸이 없다
    run.relics = run.relics || []; // 39번 전 저장
    RunEvent.ev(); // 42번 전 저장
    run.party.members.forEach(function (m) { for (let i = Mark.list(m).length - 1; i >= 0; i--) if (!Mark.data(m.marks[i].key)) Mark.remove(m, i); }); // 지워진 각인 (피의 가호, 2026-12-22)
    run.keys = run.keys || 0;
    if (run.town && !run.tavern) Run.tavernOpen(); // 48번 전 저장: 마을에 선술집 매물이 없다
    Run.mapLink();
    return true;
  },
};

// 기기 저장. 시험 읽기나 읽기 실패가 현재 원정과 방 목록에 영향을 주지 않는다.
let onRunSaved = null, onRunSaveError = null, newSavePending = null;
function readSlot(text, apply) {
  const previous = run, index = runIndex;
  let keep = false;
  try {
    if (!Run.read(text) || run.over || !run.rng || !Number.isInteger(run.act) || run.act < 1 || run.act > MAP_CONFIG.acts) return false;
    if (!run.party.members.length || !run.party.members.every(function (m) {
      return m && m.key && Number.isFinite(m.hp) && Number.isFinite(m.maxHp) && Array.isArray(m.essences);
    })) return false;
    if (run.inNode && !Run.node(run.inNode)) return false;
    if (run.map && (!Run.node(run.map.at) || !run.map.cells.some(function (c) { return c.goal === "boss"; }))) return false;
    if (run.pendingReward && !Array.isArray(run.pendingReward.choices)) return false;
    keep = apply;
    return true;
  } catch (e) { return false; }
  finally { if (!keep) { run = previous; runIndex = index; } }
}
function saveRun(replace) {
  if (!run || run.over) return clearSave();
  if (replace === true) newSavePending = run;
  replace = newSavePending === run;
  try {
    const text = Run.write(), old = localStorage.getItem(SaveData.KEY);
    if (replace !== true && old !== null && old !== text) {
      if (!readSlot(old, false)) throw new Error("unreadable save");
      localStorage.setItem(SaveData.BACKUP, old);
    }
    localStorage.setItem(SaveData.KEY, text);
    if (replace) localStorage.removeItem(SaveData.BACKUP);
    newSavePending = null;
  } catch (e) {
    if (onRunSaveError) onRunSaveError();
    return false;
  }
  if (onRunSaved) onRunSaved();
  return true;
}
function clearSave() {
  try {
    localStorage.removeItem(SaveData.BACKUP);
    localStorage.removeItem(SaveData.KEY);
    localStorage.removeItem("darkdeck_run_v1");
    if (onRunSaved) onRunSaved(true);
    return true;
  } catch (e) { if (onRunSaveError) onRunSaveError(); return false; }
}
function hasSave() {
  try { return localStorage.getItem(SaveData.KEY) !== null || localStorage.getItem(SaveData.BACKUP) !== null; }
  catch (e) { return true; } // 접근이 막혔다면 기존 저장이 없다고 단정하지 않는다.
}
function hasBackup() {
  try { return readSlot(localStorage.getItem(SaveData.BACKUP), false); } catch (e) { return false; }
}
function loadRun(backup) {
  try {
    const text = localStorage.getItem(backup ? SaveData.BACKUP : SaveData.KEY);
    if (!readSlot(text, true)) return false;
    if (backup) localStorage.setItem(SaveData.KEY, text); // 복구 버튼으로 선택한 경우만
    return true;
  } catch (e) { return false; }
}
