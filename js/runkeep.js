// 유품 방은 새 원정(run.keep 배열이 있음)에만 놓는다. 지나친 방은 길로도 쓰고 다시 들어갈 수도 있다.
const RunKeep = {
  missing(a) { return !!(run.keep && EVENT_CONFIG.keep.rooms[a] && !run.keep.includes(a)); },
  place(map) {
    if (!RunKeep.missing(map.act)) return;
    const far = Run.mapDist(map.cells, map.at);
    const pool = map.cells.filter(c => !c.goal && far[c.id] >= EVENT_CONFIG.keep.distance);
    const room = Rng.pick(Rng.make(run.seed + map.act * 2311), pool);
    Object.assign(room, { type: "keepsake", goal: "keepsake", terrain: [] });
  },
  visible(c) { return RunEvent.flag("revealAct") || run.pieces >= EVENT_CONFIG.keep.reveal || c.to.some(id => Run.node(id).done); },
  room() {
    const n = Run.node(run.inNode);
    return n && n.type === "keepsake" && n.act === run.act && RunKeep.missing(n.act) ? n : null;
  },
  // 각 선택에 낼 수 있는 물건이나 대원. 선택 직전에 다시 검사한다.
  options(i) {
    const n = RunKeep.room(), k = EVENT_CONFIG.keep, p = run.party;
    if (!n || n.keepFight || !k.rooms[n.act].choices[i]) return [];
    if (n.act === 1 && i === 0) return run.relics.filter(key => !GAME_RELICS[key].fx.tongs).map(key => ({key}));
    if (n.act === 2 && i === 1) return p.members.length >= k.minParty ? p.members.map(m => ({m})) : [];
    if (n.act === 3 && i === 1 && run.food < k.fire) return [];
    if (n.act === 4) {
      const list = [];
      function add(items, m) {
        items.forEach((e, idx) => {
          if (k.grades.includes(GAME_ESSENCES[e.key].grade)) list.push({e, idx, m});
        });
      }
      add(p.inv);
      p.members.forEach(m => add(m.essences, m));
      return list;
    }
    return [{}];
  },
  loseRelic(key) {
    run.relics.splice(run.relics.indexOf(key), 1);
    const fx = GAME_RELICS[key].fx;
    for (const m of run.party.members) {
      if (fx.partyHp && m.nail) {
        m.maxHp = Math.max(1, m.maxHp - m.nail);
        m.hp = Math.min(m.hp, m.maxHp);
        delete m.nail;
      }
      if (fx.seat) {
        delete m.seat;
        while (m.essences.length > Level.slots(m)) {
          const e = Party.removeEssence(run.party, m.key, m.essences.length - 1);
          run.party.inv.push(e);
        }
      }
    }
  },
  leave() {
    const n = RunKeep.room();
    if (!n || n.keepFight) return false;
    Run.resolve();
    return true;
  },
  choose(i, index) {
    const n = RunKeep.room(), pick = RunKeep.options(i)[index], k = EVENT_CONFIG.keep;
    if (!pick) return null;
    const text = RunEvent.fill(k.rooms[n.act].results[i], {front:RunEvent.front(), pick:pick.m});
    if (n.act === 3 || (n.act === 1 && i === 1)) {
      n.keepFight = { fire: n.act === 3 && i === 1 };
      if (n.keepFight.fire) run.food -= k.fire;
      Run.pickElite(n);
      return { text, battle: true };
    }
    if (n.act === 1) RunKeep.loseRelic(pick.key);
    if (n.act === 2) {
      for (const m of pick.m ? [pick.m] : run.party.members) {
        m.maxHp = Math.max(1, m.maxHp - Math.floor(m.maxHp * (pick.m ? k.one : k.all)));
        m.hp = Math.min(m.hp, m.maxHp);
      }
    }
    if (n.act === 4) {
      if (pick.m) Party.removeEssence(run.party, pick.m.key, pick.idx);
      else run.party.inv.splice(pick.idx, 1);
    }
    const line = RunKeep.gain(n);
    Run.resolve();
    return { text, line };
  },
  gain(n) {
    if (!RunKeep.missing(n.act)) return null;
    run.keep.push(n.act);
    return TEXT.keep.found(run.keep.length);
  },
  setup() {
    const n = RunKeep.room();
    if (!n || !n.keepFight) return null;
    const opt = Run.battleSetup(n.id, "elite"), k = EVENT_CONFIG.keep;
    const bonus = n.act === 3 && run.party.members.length > 1 ? k.elite : 1;
    for (const e of opt.enemies) {
      if (!GAME_ENEMIES[e.key].elite) continue;
      e.hp = Math.floor(e.hp * bonus);
      e.atk = Math.round(e.atk * bonus);
      e.mag = Math.round(e.mag * bonus);
      if (n.keepFight.fire) { e.maxHp = e.hp; e.hp = Math.floor(e.hp * k.startHp); }
    }
    return opt;
  },
};
