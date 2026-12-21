// 런(한 판)의 진행: 파티, 지도, 이동, 전투 준비와 뒤처리, 보상, 저장. 화면(DOM)을 모른다. 화면은 mapview.js·result.js.
// 런 상태는 그대로 저장할 수 있다 (난수도 숫자 하나). 저장 형식은 js/engine/save.js (v2).
// run = { seed, rng, party, map, current, visited, inNode, pendingReward, over }
let run = null;
let runIndex = {}; // 칸 id → 칸 (저장하지 않고 지도에서 다시 만든다)

const Run = {
  // 새 런: 무작위 이름 2명(정수 없음), 새 지도
  create: function (seed) {
    const s = (seed === undefined ? Date.now() : seed) >>> 0;
    run = { seed: s, rng: Rng.make(s), party: Party.create(s + 1), map: null, current: null, visited: [], inNode: null, pendingReward: null, over: null, combos: null, pick: null, gold: ECONOMY.startGold, food: ECONOMY.startFood, wins: 0 };
    run.map = Run.generateMap();
    Run.buildIndex();
    return run;
  },
  r: function () { return Rng.next(run.rng); },
  int: function (a, b) { return Rng.int(run.rng, a, b); },

  // ---- 지도 (1차 프로토타입의 갈래 지도, 28번에서 탐색으로 바뀐다) ----
  // 한 층의 칸들을 다음 층 칸들과 선으로 잇는다 (모든 칸이 이어지도록 보장)
  linkRows: function (from, to) {
    from.forEach(function (a, i) {
      const j = from.length === 1 ? Math.round((to.length - 1) / 2) : Math.round(i * (to.length - 1) / (from.length - 1));
      const targets = [j];
      if (Run.r() < 0.5) {
        const k = Run.r() < 0.5 ? j - 1 : j + 1;
        if (k >= 0 && k < to.length) targets.push(k);
      }
      targets.forEach(function (k) { if (a.next.indexOf(to[k].id) < 0) a.next.push(to[k].id); });
    });
    to.forEach(function (b) {
      if (from.some(function (a) { return a.next.indexOf(b.id) >= 0; })) return;
      let best = from[0], bestD = 1e9;
      from.forEach(function (a) {
        const d = Math.abs(a.idx / Math.max(a.count - 1, 1) - b.idx / Math.max(b.count - 1, 1));
        if (d < bestD) { bestD = d; best = a; }
      });
      best.next.push(b.id);
    });
  },
  generateMap: function () {
    const cfg = MAP_CONFIG, acts = [];
    const weights = Object.keys(cfg.typeWeights).map(function (k) { return [k, cfg.typeWeights[k]]; });
    for (let act = 1; act <= cfg.acts; act++) {
      const floors = [];
      for (let f = 1; f <= cfg.floorsPerAct; f++) {
        const n = Run.int(cfg.nodesPerFloor[0], cfg.nodesPerFloor[1]), row = [];
        for (let i = 0; i < n; i++) {
          row.push({ id: "a" + act + "f" + f + "n" + i, act: act, floor: f, idx: i, count: n,
            type: f === 1 ? "battle" : Rng.weighted(run.rng, weights), next: [], enc: 0 });
        }
        floors.push(row);
      }
      const last = floors[floors.length - 1]; // 보스 전 마지막 층에는 휴식이 반드시 있다
      if (!last.some(function (n) { return n.type === "rest"; })) last[Run.int(0, last.length - 1)].type = "rest";
      floors.forEach(function (row) {
        row.forEach(function (n) { if (ENCOUNTERS[n.type]) n.enc = Run.int(0, ENCOUNTERS[n.type].length - 1); });
      });
      const boss = { id: "a" + act + "boss", act: act, floor: cfg.floorsPerAct + 1, idx: 0, count: 1, type: "boss", next: [], enc: act - 1 };
      for (let f = 0; f < floors.length - 1; f++) Run.linkRows(floors[f], floors[f + 1]);
      floors[floors.length - 1].forEach(function (n) { n.next.push(boss.id); });
      acts.push({ floors: floors, boss: boss });
    }
    for (let a = 0; a < acts.length - 1; a++) acts[a].boss.next = acts[a + 1].floors[0].map(function (n) { return n.id; }); // 보스 뒤 다음 막 1층
    // 막마다 보스 1종 (후보 중 같은 확률). 막이 시작될 때 정해 둔 것으로 치고 지도와 함께 저장한다
    acts.forEach(function (a, i) { const pool = BOSS_POOL[i + 1] || BOSS_POOL[1]; a.boss.key = pool.length > 1 ? Rng.pick(run.rng, pool) : pool[0]; });
    return { acts: acts };
  },
  buildIndex: function () {
    runIndex = {};
    run.map.acts.forEach(function (a) {
      a.floors.forEach(function (row) { row.forEach(function (n) { runIndex[n.id] = n; }); });
      runIndex[a.boss.id] = a.boss;
    });
  },
  node: function (id) { return runIndex[id]; },
  // 지금 보여 줄 막 (보스를 쓰러뜨렸으면 다음 막)
  viewAct: function () {
    if (!run.current) return 1;
    const n = runIndex[run.current];
    return n.type === "boss" ? Math.min(n.act + 1, MAP_CONFIG.acts) : n.act;
  },
  // 지금 고를 수 있는 칸
  reachable: function () {
    if (!run.current) return run.map.acts[0].floors[0].map(function (n) { return n.id; });
    return runIndex[run.current].next.slice();
  },
  // 칸에 들어간다: 식량을 먹는다 (이어하기로 같은 칸에 다시 들어갈 때는 먹지 않는다). Run.eat의 결과 또는 null
  enter: function (id) {
    if (run.inNode === id) return null;
    run.inNode = id;
    return Run.eat();
  },
  // 새 방에 들어갈 때 (economy.md): 살아 있는 대원 수만큼 식량. 식량이 0이면 굶주림 (전원 체력 피해, 쓰러지면 영구 사망, 모두 쓰러지면 원정 실패)
  // { ate, food, hunger, dead: [대원] }
  eat: function () {
    const n = run.party.members.length, out = { ate: 0, food: run.food, hunger: 0, dead: [] };
    if (run.food > 0) {
      out.ate = Math.min(n, run.food);
      run.food -= out.ate;
    } else {
      out.hunger = ECONOMY.hunger;
      run.party.members.slice().forEach(function (m) {
        m.hp = Math.max(0, m.hp - ECONOMY.hunger);
        if (m.hp <= 0) out.dead.push(Party.kill(run.party, m.key));
      });
      if (!run.party.members.length) run.over = "lose";
    }
    out.food = run.food;
    return out;
  },
  // 칸을 끝냈다: 지나온 칸으로 기록한다. 마지막 막 보스면 클리어
  resolve: function () {
    const n = runIndex[run.inNode];
    run.visited.push(n.id);
    run.current = n.id;
    run.inNode = null;
    if (n.type === "boss" && n.act === MAP_CONFIG.acts) run.over = "clear";
  },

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
      allies: Party.battleAllies(run.party),
      food: run.food || 0,
      enemies: keys.map(function (k) { return Run.scaled(k, n.act, type); }),
    };
  },
  // 그 막의 보스 키 (옛 저장에 없으면 후보의 첫 보스)
  bossKey: function (act) {
    const b = run.map.acts[act - 1] && run.map.acts[act - 1].boss;
    return (b && b.key) || (BOSS_POOL[act] || BOSS_POOL[1])[0];
  },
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
  // 엘리트 조합: 3종 중 하나(같은 확률), 탐색도 60 이상(28번 전까지는 3층 이상)이면 강화 조합. 같은 칸은 이어하기에도 같은 조합
  pickElite: function (n) {
    const tabs = GAME_ENCOUNTERS, tab = tabs[n.act] || tabs[Math.max.apply(null, Object.keys(tabs).map(Number))];
    let e = run.pick && run.pick.node === n.id ? tab.elite.find(function (x) { return x.id === run.pick.combo; }) : null;
    if (!e) { e = Rng.pick(run.rng, tab.elite); run.pick = { node: n.id, combo: e.id }; }
    return n.floor >= ENCOUNTER_RULES.deepFloor ? e.strong : e.base;
  },
  // 일반 전투 조합 뽑기 (content/enemies-act1-combos.md "뽑는 규칙"): 막의 첫 전투는 첫 방 풀, 그 뒤 2마리·3마리 풀.
  // 바로 앞 조합은 안 나오고, 이번 막에 나온 조합은 가중치 절반. run.combos = { act, last, seen }, run.pick = 이 칸의 조합
  pickCombo: function (n) {
    const tabs = GAME_ENCOUNTERS, tab = tabs[n.act] || tabs[Math.max.apply(null, Object.keys(tabs).map(Number))], R = ENCOUNTER_RULES;
    const all = tab.first.concat(tab.two, tab.three);
    if (run.pick && run.pick.node === n.id) return all.find(function (c) { return c.id === run.pick.combo; });
    if (!run.combos || run.combos.act !== n.act) run.combos = { act: n.act, last: null, seen: [] };
    const rec = run.combos;
    const pool = !rec.seen.length ? tab.first : Run.r() < (n.floor >= R.deepFloor ? R.threeChanceDeep : R.threeChance) ? tab.three : tab.two;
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
    const dead = Party.afterBattle(run.party, st);
    if (st.over !== "win" || !run.party.members.length) { run.over = "lose"; return { result: "lose", dead: dead }; }
    if (st.food !== undefined) run.food = Math.min(ECONOMY.maxFood, st.food); // 전투 중 바뀐 식량(요리사)·얻은 골드(도둑)를 런으로
    run.gold = (run.gold || 0) + (st.gold || 0);
    const care = Run.care(), n = runIndex[run.inNode] || {}, type = n.type || "battle", act = n.act || 1;
    const gold = Run.battleGold(type, act);
    run.gold += gold;
    Run.resolve();
    if (run.over === "clear") return { result: "clear", dead: dead, care: care };
    run.pendingReward = { gold: gold, loot: st.gold || 0, choices: Run.rewardChoices(st, type, act), remove: !!REWARD_CONFIG.removeAt[type] };
    run.wins = (run.wins || 0) + 1;
    return { result: "win", dead: dead, care: care };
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
    for (let guard = 0; out.length < C.choices && guard < 50; guard++) add(Run.commonPick(type, act, out));
    return out;
  },
  // 공용 정수 1개: 등급을 확률로 고르고, 그 등급에 남은 것이 없으면 가까운 등급(아래 먼저)에서
  commonPick: function (type, act, taken) {
    const C = REWARD_CONFIG, tab = C.grades[type] || C.grades.battle;
    const w = tab[act] || tab[Math.max.apply(null, Object.keys(tab).map(Number))];
    let r = Rng.next(run.rng) * w.reduce(function (a, b) { return a + b; }, 0), gi = 0;
    while (gi < w.length - 1 && r >= w[gi]) { r -= w[gi]; gi++; }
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
  // 살아 있는 대원 체력 회복. 회복한 합계
  rest: function (id) {
    Run.enter(id);
    Run.resolve();
    let total = 0;
    run.party.members.forEach(function (m) {
      const h = Math.min(m.maxHp - m.hp, Math.ceil(m.maxHp * Run.restRate()));
      m.hp += h;
      total += h;
    });
    return total;
  },

  // ---- 저장 (글자로 바꾸기만, 기기에 쓰는 일은 화면 쪽 saveRun) ----
  write: function () { return SaveData.write(run); },
  read: function (text) {
    const r = SaveData.read(text);
    if (!r || !r.map || !r.party) return false;
    run = r;
    if (Array.isArray(run.pendingReward)) run.pendingReward = { gold: 0, loot: 0, choices: run.pendingReward, remove: false }; // 26번 전 저장
    run.gold = run.gold || 0; run.wins = run.wins || 0;
    if (run.food === undefined) run.food = ECONOMY.startFood; // 25번 전 저장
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
