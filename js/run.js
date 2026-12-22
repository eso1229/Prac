// 런(한 판)의 진행: 파티, 탐색(방), 이동, 전투 준비와 뒤처리, 보상, 저장. 화면(DOM)을 모른다. 화면은 mapview.js·result.js.
// 런 상태는 그대로 저장할 수 있다 (난수도 숫자 하나). 저장 형식은 js/engine/save.js (v3).
// run = { seed, rng, party, act, progress(탐색도), rooms(지금 후보 방), room(들어간 방), done(이번 막에 끝낸 방 수), roomNo, bosses(막마다 보스 키),
//         inNode, pendingReward, over, combos, pick, gearMiss(고유 장비 연속 미드랍 { elite, boss }), relics(유물 키), tongs(장의사의 집게: 제거 대기), ev(이벤트 기록, js/runevent.js), gold, food, wins, log(원정 기록) }
// 방 = { id, act, type, known(종류가 보이나) }
let run = null;
let runIndex = {}; // 방 id → 방 (저장하지 않고 다시 만든다)

const Run = {
  // 새 런: 무작위 이름 2명(정수 없음), 1막 탐색도 0
  create: function (seed) {
    const s = (seed === undefined ? Date.now() : seed) >>> 0;
    run = { seed: s, rng: Rng.make(s), party: Party.create(s + 1), act: 1, progress: 0, rooms: [], room: null, done: 0, roomNo: 1, bosses: [],
      inNode: null, pendingReward: null, over: null, combos: null, pick: null, gearMiss: { elite: 0, boss: 0 }, relics: [], tongs: false, ev: { seen: {}, last: null, town: {} }, gold: ECONOMY.startGold, food: ECONOMY.startFood, wins: 0, log: null };
    Run.log();
    // 막마다 보스 1종 (후보 중 같은 확률). 런을 시작할 때 정해 두고 함께 저장한다 (보스방이 나오면 이름을 공개)
    for (let a = 1; a <= MAP_CONFIG.acts; a++) { const pool = BOSS_POOL[a] || BOSS_POOL[1]; run.bosses.push(pool.length > 1 ? Rng.pick(run.rng, pool) : pool[0]); }
    Run.buildIndex();
    return run;
  },
  r: function () { return Rng.next(run.rng); },
  // 원정 기록 (U66): 들어간 방 수, 쓰러뜨린 적, 카드별 쓴 횟수, 잃은 대원 이름, 실패 원인('hunger' 또는 방 종류). 옛 저장에 없으면 만든다
  log: function () { return run.log || (run.log = { rooms: 0, kills: 0, cards: {}, lost: [], cause: null }); },
  // 결과 화면에 쓸 기록: { act, rooms, kills, wins, top: [카드 id, 횟수] 또는 null, lost, cause }
  record: function () {
    const L = Run.log(), top = Object.keys(L.cards).sort(function (a, b) { return L.cards[b] - L.cards[a]; })[0];
    return { act: run.act, rooms: L.rooms, kills: L.kills, wins: run.wins || 0, top: top ? [top, L.cards[top]] : null, lost: L.lost.slice(), cause: L.cause };
  },
  int: function (a, b) { return Rng.int(run.rng, a, b); },

  // ---- 탐색 (content/rooms.md, 수치는 data/map.js) ----
  // 그 막의 필요 탐색도: 1막 120 / 2막 130 / 3막 140, 그 뒤 막마다 +10
  need: function (act) {
    const C = MAP_CONFIG, top = Math.max.apply(null, Object.keys(C.need).map(Number));
    return C.need[act] || C.need[top] + C.needPerAct * (act - top);
  },
  // [탐색]: 후보 방을 만든다 (이미 있으면 그대로). 탐색도가 필요치에 닿았으면 보스방 1개. 후보 방 id 목록
  explore: function () {
    if (run.over || run.inNode || run.pendingReward) return [];
    if (!run.rooms.length) {
      if (run.progress >= Run.need(run.act)) Run.addRoom("boss", true);
      else {
        const n = Rng.weighted(run.rng, MAP_CONFIG.roomCount.map(function (x) { return [x[0], x[1]]; }));
        const scout = Mark.partySum(run.party, "scout") / 100; // 길잡이 (각인)
        for (let i = 0; i < n; i++) Run.addRoom(run.done ? Run.rollType() : "battle", Run.r() < MAP_CONFIG.reveal + scout);
      }
    }
    return Run.reachable();
  },
  // 방 종류 뽑기 (막의 첫 방 뒤). 만든 방(ready)만, 보스 앞(필요치의 85%)에서는 야영지 2배
  rollType: function () {
    const C = MAP_CONFIG, near = run.progress >= Run.need(run.act) * C.restNearBoss.at;
    return Rng.weighted(run.rng, C.ready.map(function (k) { return [k, C.typeWeights[k] * (k === "rest" && near ? C.restNearBoss.mul : 1)]; }));
  },
  addRoom: function (type, known) {
    const room = { id: "a" + run.act + "r" + run.roomNo++, act: run.act, type: type, known: !!known };
    run.rooms.push(room);
    runIndex[room.id] = room;
    return room;
  },
  buildIndex: function () {
    runIndex = {};
    run.rooms.concat(run.room ? [run.room] : []).forEach(function (r) { runIndex[r.id] = r; });
  },
  node: function (id) { return runIndex[id]; },
  viewAct: function () { return run.act; },
  // 지금 고를 수 있는 방
  reachable: function () { return run.inNode ? [] : run.rooms.map(function (r) { return r.id; }); },
  // 들어가면 다른 후보는 사라지고, 종류가 드러난다
  pickRoom: function (id) {
    const room = runIndex[id];
    if (!room || run.rooms.indexOf(room) < 0) return null;
    room.known = true;
    run.room = room;
    run.rooms = [];
    return room;
  },
  // 칸에 들어간다: 식량을 먹는다 (이어하기로 같은 칸에 다시 들어갈 때는 먹지 않는다). Run.eat의 결과 또는 null
  enter: function (id) {
    if (run.inNode === id) return null;
    if (!Run.pickRoom(id)) return null;
    run.inNode = id;
    Run.log().rooms++;
    return Run.eat();
  },
  // 새 방에 들어갈 때 (economy.md): 살아 있는 대원 수만큼 식량. 식량이 0이면 굶주림 (전원 체력 피해, 쓰러지면 영구 사망, 모두 쓰러지면 원정 실패)
  // { ate, food, hunger, dead: [대원] }
  eat: function () {
    const n = run.party.members.length + Mark.partySum(run.party, "hunger"), out = { ate: 0, food: run.food, hunger: 0, dead: [] }; // 허기 (각인): +1
    if (run.food > 0) {
      const walk = Relic.fxOf(run.relics).walker || 0; // 여행자의 지팡이: -1 (최소 1)
      out.ate = Math.min(Math.max(1, n - walk), run.food);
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
  // 방을 끝냈다: 탐색도가 오른다 (12~22). 보스방이면 다음 막(탐색도 0, 마을은 47번), 마지막 막이면 원정 완료. 오른 탐색도
  resolve: function () {
    const n = runIndex[run.inNode];
    run.inNode = null;
    run.room = null;
    if (!n) return 0;
    if (n.type === "boss") {
      if (n.act >= MAP_CONFIG.acts) run.over = "clear";
      else { run.act = n.act + 1; run.progress = 0; run.done = 0; run.combos = null; Mark.actEnd(run.party); } // 마을은 47번, '막 끝까지' 각인이 사라진다
      return 0;
    }
    const g = Run.int(MAP_CONFIG.gain[0], MAP_CONFIG.gain[1]);
    run.progress += g;
    run.done++;
    return g;
  },
  // 깊은 곳 (탐색도 60 이상): 일반 전투 3마리 확률이 오르고 엘리트는 강화 조합
  deep: function () { return run.progress >= ENCOUNTER_RULES.deepProgress; },

  // ---- 전투 ----
  // 칸의 전투 구성 → BattleView.open 재료. kind를 주면 그 종류로 (개발자 메뉴)
  // 일반 전투는 조합표에서 뽑고(한 번 뽑은 칸은 이어하기에도 같은 조합), 적 스탯에 막 보정 × 종류 보정을 곱한다
  battleSetup: function (id, kind) {
    const n = runIndex[id], type = kind || n.type;
    let keys;
    if (type === "battle") keys = Run.pickCombo(n).enemies;
    else if (type === "elite") keys = Run.pickElite(n);
    else keys = Run.bossLineup(n.act);
    return {
      title: TEXT.run.battleTitle(n.act, type) + (type === "boss" ? " · " + GAME_ENEMIES[Run.bossKey(n.act)].name : ""),
      scale: Run.scale(n.act, type),
      allies: Party.battleAllies(run.party), relics: (run.relics || []).slice(),
      food: run.food || 0, gold: run.gold || 0,
      enemies: keys.map(function (k) { return Run.scaled(k, n.act, type); }),
    };
  },
  // 그 막의 보스 키 (옛 저장에 없으면 후보의 첫 보스)
  bossKey: function (act) { return (run.bosses && run.bosses[act - 1]) || (BOSS_POOL[act] || BOSS_POOL[1])[0]; },
  // 보스 전투의 적: 보스 + 함께 나오는 적 (조합표를 쓰지 않는다)
  bossLineup: function (act) {
    const k = Run.bossKey(act), d = GAME_ENEMIES[k];
    return d.lineup ? d.lineup.slice() : [k].concat(d.companions || []); // lineup = 보스 자리를 포함한 시작 배치
  },
  // 막 보정 × 종류 보정 (data/encounters.js). 체력 버림, 공격·마법 반올림. 소환체는 그대로
  scaled: function (key, act, type) {
    const d = GAME_ENEMIES[key], m = Run.scale(act, type);
    if (d.summon) return { key: key };
    return { key: key, hp: Math.floor(d.hp * m.hp), atk: Math.round((d.atk || 0) * m.atk), mag: Math.round((d.mag || 0) * m.atk) };
  },
  // 막 보정 × 종류 보정 배율 { hp, atk } (전투 중에 바뀌어 나오는 적도 이 배율을 쓴다: Combat.begin의 scale)
  scale: function (act, type) {
    const S = ENEMY_SCALE, a = S.act[act] || S.act[Math.max.apply(null, Object.keys(S.act).map(Number))], k = S.kind[type] || S.kind.battle;
    return { hp: a.hp * k.hp, atk: a.atk * k.atk };
  },
  // 엘리트 조합: 3종 중 하나(같은 확률), 탐색도 60 이상이면 강화 조합. 같은 칸은 이어하기에도 같은 조합
  pickElite: function (n) {
    const tabs = GAME_ENCOUNTERS, tab = tabs[n.act] || tabs[Math.max.apply(null, Object.keys(tabs).map(Number))];
    let e = run.pick && run.pick.node === n.id ? tab.elite.find(function (x) { return x.id === run.pick.combo; }) : null;
    if (!e) { e = Rng.pick(run.rng, tab.elite); run.pick = { node: n.id, combo: e.id }; }
    return Run.deep() ? e.strong : e.base;
  },
  // 일반 전투 조합 뽑기 (content/enemies-act1-combos.md "뽑는 규칙"): 막의 첫 전투는 첫 방 풀, 그 뒤 2마리·3마리 풀.
  // 바로 앞 조합은 안 나오고, 이번 막에 나온 조합은 가중치 절반. run.combos = { act, last, seen }, run.pick = 이 칸의 조합
  pickCombo: function (n) {
    const tabs = GAME_ENCOUNTERS, tab = tabs[n.act] || tabs[Math.max.apply(null, Object.keys(tabs).map(Number))], R = ENCOUNTER_RULES;
    const all = tab.first.concat(tab.two, tab.three);
    if (run.pick && run.pick.node === n.id) return all.find(function (c) { return c.id === run.pick.combo; });
    if (!run.combos || run.combos.act !== n.act) run.combos = { act: n.act, last: null, seen: [] };
    const rec = run.combos;
    const pool = !rec.seen.length ? tab.first : Run.r() < (Run.deep() ? R.threeChanceDeep : R.threeChance) ? tab.three : tab.two;
    let cand = pool.filter(function (c) { return c.id !== rec.last; });
    if (!cand.length) cand = pool;
    const c = Rng.weighted(run.rng, cand.map(function (x) { return [x, x.w * (rec.seen.indexOf(x.id) >= 0 ? R.seenWeight : 1)]; }));
    rec.last = c.id;
    if (rec.seen.indexOf(c.id) < 0) rec.seen.push(c.id);
    run.pick = { node: n.id, combo: c.id };
    return c;
  },
  battleSeed: function () { return Run.int(1, 999999999); },
  // 전투 뒤: 체력·사망을 파티에 반영. 'win' | 'lose' | 'clear'와 쓰러진 대원 목록
  afterBattle: function (st) {
    const dead = Party.afterBattle(run.party, st), L = Run.log(), n = runIndex[run.inNode] || {}, act = n.act || 1;
    const type = n.type === "event" ? "battle" : n.type || "battle"; // 이벤트 전투: 보상은 일반 전투와 같다
    Mark.afterBattle(run.party); // 전투 수 각인 -1
    L.kills += st.enemies.filter(function (e) { return e.hp <= 0 && !e.vanished; }).length;
    Object.keys(st.played || {}).forEach(function (k) { L.cards[k] = (L.cards[k] || 0) + st.played[k]; });
    dead.forEach(function (m) { L.lost.push(Party.fullName(m)); });
    if (st.over !== "win" || !run.party.members.length) { run.over = "lose"; L.cause = n.type || type; return { result: "lose", dead: dead }; }
    if (st.food !== undefined) run.food = Math.min(ECONOMY.maxFood, st.food); // 전투 중 바뀐 식량(요리사)·얻은 골드(도둑)를 런으로
    run.gold = (run.gold || 0) + (st.gold || 0);
    const care = Run.care();
    const gold = Run.battleGold(type, act) + run.party.members.reduce(function (n, m) { return n + (Trait.of(m.essences).winGold || 0); }, 0); // 넉넉한 지갑 (살아 있는 환전상)
    run.gold += gold;
    const evWin = n.type === "event" && n.event && n.event.battle ? RunEvent.battleWon(n) : null; // 이벤트 전투: 더하는 결과, 다음 장면이 있으면 방이 이어진다
    if (!evWin || !evWin.keep) Run.resolve();
    if (run.over === "clear") return { result: "clear", dead: dead, care: care };
    run.pendingReward = { gold: gold, loot: st.gold || 0, choices: Run.rewardChoices(st, type, act), remove: !!REWARD_CONFIG.removeAt[type] };
    if (evWin && evWin.lines.length) run.pendingReward.ev = evWin.lines;
    run.pendingReward.gear = type === "battle" ? Run.gearDrop(act) : Run.uniqueDrop(st, type); // 일반 전투: 35%로 공용 장비, 엘리트·보스: 고유 장비
    if (RELIC_CONFIG.grades[type]) run.pendingReward.relic = Run.relicDrop(RELIC_CONFIG.grades[type]); // 엘리트·보스: 유물 확정
    run.wins = (run.wins || 0) + 1;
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
  rewardChoices: function (st, type, act) {
    const C = REWARD_CONFIG, out = [], mons = [], big = [];
    type = type || "battle"; act = act || 1;
    ((st && st.enemies) || []).forEach(function (u) {
      if (u.summon || mons.indexOf(u.key) >= 0 || big.indexOf(u.key) >= 0 || !Run.monsterOk(u.key)) return;
      const d = GAME_ENEMIES[u.key] || {};
      ((type === "elite" && d.elite) || (type === "boss" && d.boss) ? big : mons).push(u.key);
    });
    const add = function (k) { if (k && out.indexOf(k) < 0 && out.length < C.choices) out.push(k); };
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
    for (let guard = 0; out.length < C.choices && guard < 50; guard++) add(Run.commonPick(w, out));
    return out;
  },
  // 일반 전투 장비 드랍 (equipment-common.md): 35%로 공용 장비 1개를 보유 칸에. { key, got: 보유 칸에 들어갔나 } 또는 null
  gearDrop: function (act) {
    const D = GEAR_CONFIG.drop, w = D.grades[act] || D.grades[Math.max.apply(null, Object.keys(D.grades).map(Number))];
    if (Rng.next(run.rng) >= D.battle) return null;
    const key = Gear.rollCommon(run.rng, w);
    return key ? { key: key, got: Gear.gain(run.party, key, 0, act) } : null;
  },
  // 엘리트·보스 고유 장비 드랍 (equipment.md "드랍 설계"): 엘리트 50%·보스 80%, 같은 종류로 연속 미드랍하면 +10%p씩 (드랍되면 0으로)
  // 드랍되면 그 몬스터의 고유 장비 중 등급 가중치로 1개. { key, got } 또는 null
  uniqueDrop: function (st, type) {
    const U = GEAR_CONFIG.unique, cfg = U[type], miss = run.gearMiss = run.gearMiss || { elite: 0, boss: 0 };
    const own = function (key) { return Object.keys(GAME_EQUIPMENT).filter(function (k) { return GAME_EQUIPMENT[k].from === key; }); };
    const mon = cfg && ((st && st.enemies) || []).find(function (e) { return own(e.key).length; });
    if (!mon) return null;
    if (Rng.next(run.rng) >= cfg.chance + U.miss * miss[type]) { miss[type]++; return null; }
    miss[type] = 0;
    const key = Rng.weighted(run.rng, own(mon.key).map(function (k) { return [k, cfg.w[GAME_EQUIPMENT[k].grade] || 1]; }));
    return { key: key, got: Gear.gain(run.party, key) };
  },
  // ---- 유물 (relics.md): 엘리트·보스 확정, 유물 상자 ----
  // 등급 확률표 w로 유물 1개를 얻는다. { key } 또는 모두 가졌으면 { gold }. 장의사의 집게면 제거 대기
  relicDrop: function (w) {
    run.relics = run.relics || [];
    const key = Relic.roll(run.rng, w, run.relics);
    if (!key) { run.gold += RELIC_CONFIG.allGold; return { gold: RELIC_CONFIG.allGold }; }
    run.relics.push(key);
    if (GAME_RELICS[key].fx.tongs) run.tongs = true;
    return { key: key };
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
  commonPick: function (w, taken) {
    const C = REWARD_CONFIG, gi = Run.rollGrade(w);
    const left = function (g) { return ESSENCE_GROUPS.common.filter(function (k) { return GAME_ESSENCES[k].grade === g && taken.indexOf(k) < 0; }); };
    for (let d = 0; d < C.gradeOrder.length; d++) {
      for (const g of [gi - d, gi + d]) {
        const l = g >= 0 && g < C.gradeOrder.length ? left(C.gradeOrder[g]) : [];
        if (l.length) return Rng.pick(run.rng, l);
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
    }
    run.pendingReward = null;
    return true;
  },
  // 엘리트·보스 보상: 후보를 받지 않고 장착 정수 1개 제거 (무료). 제거한 정수 또는 null
  removeReward: function (memberKey, idx) {
    if (!run.pendingReward || !run.pendingReward.remove) return null;
    const e = Party.removeEssence(run.party, memberKey, idx);
    if (e) run.pendingReward = null;
    return e;
  },

  // ---- 휴식 ----
  // 휴식 회복 비율: 기본 restHeal, 요리사의 정수(camp)가 있으면 그 값 (가장 큰 값 하나)
  restRate: function () { return Math.max(MAP_CONFIG.restHeal, Trait.best(run.party.members, "camp")); },
  // 야영지 (rooms.md): rest = true면 식량 3을 써서 살아 있는 대원 회복, false면 그냥 지나간다. 방을 끝낸다
  // { healed, used } 또는 null (야영지 안이 아니거나 식량이 모자람)
  camp: function (rest) {
    const n = runIndex[run.inNode];
    if (!n || n.type !== "rest" || (rest && run.food < MAP_CONFIG.campFood)) return null;
    let total = 0;
    if (rest) {
      run.food -= MAP_CONFIG.campFood;
      run.party.members.forEach(function (m) {
        const h = Math.min(m.maxHp - m.hp, Math.ceil(m.maxHp * Run.restRate()));
        m.hp += h;
        total += h;
      });
    }
    Run.resolve();
    return { healed: total, used: rest ? MAP_CONFIG.campFood : 0 };
  },
  // 재 묻은 향로: 야영지에서 회복 대신 장착 정수 1개 제거 (식량을 쓰지 않는다). 방을 끝낸다. 제거한 정수 또는 null
  campRemove: function (memberKey, idx) {
    const n = runIndex[run.inNode];
    if (!n || n.type !== "rest" || !Relic.has(run.relics, "censer")) return null;
    const e = Party.removeEssence(run.party, memberKey, idx);
    if (e) Run.resolve();
    return e;
  },

  // ---- 보물방 (rooms.md "보물방과 상자", 수치는 data/map.js TREASURE_CONFIG) ----
  // 막 보정을 더한 등급 확률표 (kind = 상자 종류, 또는 등급표 배열)
  chestGrades: function (kind, act) {
    const T = TREASURE_CONFIG, base = Array.isArray(kind) ? kind : T.grades[kind], top = Math.max.apply(null, Object.keys(T.actShift).map(Number));
    const sh = act > 1 ? T.actShift[Math.min(act, top)] : [0, 0, 0, 0];
    return base.map(function (v, i) { return Math.max(0, v + sh[i]); });
  },
  // 상자를 연다 (방을 끝낸다). { kind: 'equip', grade, gear: { key, got } } / { kind: 'relic', grade, relic: { key } 또는 { gold } } / { kind: 'essence', choices } (보상 창) / { kind: 'trap', dmg }
  openChest: function () {
    const n = runIndex[run.inNode], T = TREASURE_CONFIG;
    if (!n || n.type !== "treasure") return null;
    const kind = Rng.weighted(run.rng, Object.keys(T.chests).map(function (k) { return [k, T.chests[k]]; })), out = { kind: kind };
    if (kind === "trap") {
      out.dmg = T.trapDmg;
      run.party.members.forEach(function (m) { m.hp = Math.max(1, m.hp - T.trapDmg); });
    } else if (kind === "essence") {
      const w = Run.chestGrades("essence", n.act), ch = [];
      for (let g = 0; ch.length < T.essenceChoices && g < 50; g++) { const k = Run.commonPick(w, ch); if (k) ch.push(k); }
      out.choices = ch;
    } else if (kind === "relic") { // 유물 상자 (39번)
      out.relic = Run.relicDrop(Run.chestGrades("relic", n.act));
      if (out.relic.key) out.grade = GAME_RELICS[out.relic.key].grade;
    } else { // 장비 상자 (41번): 공용 장비 1개, 보유 칸이 가득 차면 두고 온다
      const key = Gear.rollCommon(run.rng, Run.chestGrades("equip", n.act));
      out.gear = { key: key, got: Gear.gain(run.party, key, 0, n.act) };
      out.grade = GAME_EQUIPMENT[key].grade;
    }
    Run.resolve();
    if (out.choices) run.pendingReward = { gold: 0, loot: 0, choices: out.choices, remove: false, src: "chest" };
    return out;
  },
  // ---- 방랑 상인 (수치는 data/economy.js SHOP_CONFIG). 진열은 방에 저장해 이어하기에도 같다 ----
  // { stock: [{ key, price, sold }](정수), gear: [{ key, price, sold }](장비), removed } 또는 null (상인 방 밖)
  shop: function () {
    const n = runIndex[run.inNode], C = SHOP_CONFIG;
    if (!n || n.type !== "shop") return null;
    if (!n.shop) {
      const w = Run.chestGrades(C.grades, n.act), keys = [];
      for (let g = 0; keys.length < C.essences && g < 50; g++) { const k = Run.commonPick(w, keys); if (k) keys.push(k); }
      n.shop = { stock: keys.map(function (k) { return { key: k, price: C.essPrice[GAME_ESSENCES[k].grade], sold: false }; }), removed: false };
    }
    if (!n.shop.gear) { // 장비 진열 (41번, 그 전 저장에는 없다): 공용 장비, 서로 다르다
      const w = Run.chestGrades(C.grades, n.act), keys = [];
      for (let g = 0; keys.length < C.gear && g < 50; g++) { const k = Gear.rollCommon(run.rng, w); if (k && keys.indexOf(k) < 0) keys.push(k); }
      n.shop.gear = keys.map(function (k) { return { key: k, price: Gear.price(k), sold: false }; });
    }
    return n.shop;
  },
  // 정수 사기: i번 진열품을 memberKey 대원에게 바로 장착("inv"면 보유 칸). 성공하면 true
  buyEssence: function (i, memberKey) {
    const sh = Run.shop(), it = sh && sh.stock[i];
    if (!it || it.sold || run.gold < it.price) return false;
    if (memberKey && memberKey !== "inv" ? !Party.equipNew(run.party, memberKey, it.key) : !Party.gain(run.party, it.key)) return false;
    run.gold -= it.price;
    it.sold = true;
    return true;
  },
  // 장비 사기: i번 진열 장비를 보유 칸으로 (그 막의 장비). 성공하면 true (골드가 모자라거나 보유 칸이 가득 차면 false)
  buyGear: function (i) {
    const sh = Run.shop(), it = sh && sh.gear[i], n = runIndex[run.inNode];
    if (!it || it.sold || run.gold < it.price || Gear.invFull(run.party)) return false;
    Gear.gain(run.party, it.key, 0, n.act);
    run.gold -= it.price;
    it.sold = true;
    return true;
  },
  // 식량 n개 사기 (최대 60까지). 산 개수
  buyFood: function (n) {
    if (!Run.shop()) return 0;
    const k = Math.max(0, Math.min(n, ECONOMY.maxFood - run.food, Math.floor(run.gold / SHOP_CONFIG.foodPrice)));
    run.food += k;
    run.gold -= k * SHOP_CONFIG.foodPrice;
    return k;
  },
  shopRemovePrice: function (key) { return SHOP_CONFIG.removePrice[GAME_ESSENCES[key].grade]; },
  // 정수 제거 (들를 때마다 1번): 장착한 정수 1개, 등급에 따른 골드. 제거한 정수 또는 null
  shopRemove: function (memberKey, idx) {
    const sh = Run.shop(), m = Party.member(run.party, memberKey), e = m && m.essences[idx];
    if (!sh || sh.removed || !e || run.gold < Run.shopRemovePrice(e.key)) return null;
    run.gold -= Run.shopRemovePrice(e.key);
    sh.removed = true;
    return Party.removeEssence(run.party, memberKey, idx);
  },
  // 상인을 떠난다 (방을 끝낸다)
  // 장비 팔기 (구현 36번): 보유 칸의 장비를 기준 가격의 20%에. 받은 골드 (없으면 0)
  sellGear: function (invIdx) {
    const g = Gear.sell(run.party, invIdx);
    run.gold += g;
    return g;
  },
  leaveShop: function () {
    if (!Run.shop()) return false;
    Run.resolve();
    return true;
  },
  // 이벤트방의 빈 방(나올 이벤트가 없을 때)을 지나간다: 식량 +1, 방이 끝난다. 이벤트가 있으면 false (js/runevent.js)
  passEvent: function () {
    const n = runIndex[run.inNode];
    if (!n || n.type !== "event") return false;
    const e = RunEvent.start();
    if (e.key) return false;
    RunEvent.passEmpty();
    return true;
  },
  // 상자를 열지 않고 지나간다
  passChest: function () {
    const n = runIndex[run.inNode];
    if (!n || n.type !== "treasure") return false;
    Run.resolve();
    return true;
  },

  // ---- 저장 (글자로 바꾸기만, 기기에 쓰는 일은 화면 쪽 saveRun) ----
  write: function () { return SaveData.write(run); },
  read: function (text) {
    const r = SaveData.read(text);
    if (!r || !r.party || !r.rooms) return false;
    run = r;
    if (Array.isArray(run.pendingReward)) run.pendingReward = { gold: 0, loot: 0, choices: run.pendingReward, remove: false }; // 26번 전 저장
    run.gold = run.gold || 0; run.wins = run.wins || 0;
    if (run.food === undefined) run.food = ECONOMY.startFood; // 25번 전 저장
    Gear.fix(run.party); // 36번 전 저장: 장비 칸이 없다
    run.relics = run.relics || []; // 39번 전 저장
    RunEvent.ev(); // 42번 전 저장
    Run.buildIndex();
    return true;
  },
};

// ---- 기기 저장 (브라우저 저장소). 방 사이에서만 저장한다 ----
function saveRun() {
  try { if (run && !run.over) localStorage.setItem(SaveData.KEY, Run.write()); else clearSave(); } catch (e) { /* 저장소를 못 쓰면 저장 없이 */ }
}
function clearSave() {
  try { localStorage.removeItem(SaveData.KEY); localStorage.removeItem("darkdeck_run_v1"); } catch (e) { /* 무시 */ }
}
function hasSave() {
  try { return !!localStorage.getItem(SaveData.KEY); } catch (e) { return false; }
}
function loadRun() {
  try { return Run.read(localStorage.getItem(SaveData.KEY)); } catch (e) { return false; }
}
