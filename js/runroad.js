// 길 위의 일 (2026-12-23, content/rooms.md): 방을 끝내고 다음 길을 고르기 전에 한마디 또는 작은 일. 화면을 모른다. 글과 확률은 data/road.js
// run.road = { at: 그때 끝낸 방 수, act, rng, seen: 이미 나온 글, line: 지금 보여 줄 것 { who: 말하는 대원 이름 또는 null, t: 글, fx: 실제로 바뀐 양 } 또는 null }
const ROAD_WHEN = {
  food: function () { return run.food < ROAD_CONFIG.lowFood; },
  stock: function () { return run.food >= ROAD_CONFIG.lowFood; },
  rich: function () { return run.gold >= ROAD_CONFIG.rich; },
  chase1: function () { return Run.chaseLevel() === 1; },
  chase2: function () { return Run.chaseLevel() >= 2; },
  beat: function () { return Run.lastRoom().chase === true; },
  piece: function () { return Run.lastRoom().got === true && !Run.mapDone(); },
  ready: function () { return Run.mapDone(); },
  lost: function () { return Run.log().lost.length > 0 && run.party.members.length < 4; },
  alone: function () { return run.party.members.length === 1; },
  full: function () { return run.party.members.length >= 4; },
  hurt: function (m) { return m.hp < m.maxHp * ROAD_CONFIG.hurt; },   // 말하는 대원을 따지는 것
  dying: function (m) { return m.hp < m.maxHp * ROAD_CONFIG.dying; },
};
Object.assign(Run, {
  // 재방문 전용 난수와 실제 변동량을 저장해 이어하기 때 다시 굴리지 않는다.
  returnEvent: function (c) {
    if (c.returnSeen) return;
    const M = run.map, rng = M.returnRng || (M.returnRng = Rng.make((run.seed + 1009 * run.act + 81031) >>> 0));
    const roll = Rng.next(rng), cfg = ROAD_CONFIG.remnant;
    if (roll >= ROAD_CONFIG.revisit) return;
    c.returnSeen = true;
    if (roll < ROAD_CONFIG.revisit * cfg.share) {
      // 일반 전투의 조합 기록이나 다음 방의 난수를 소비하지 않는다.
      const scene = Rng.pick(rng, ROAD_REMNANTS), tab = GAME_ENCOUNTERS[run.act];
      const pair = !Run.soloLeft() && Rng.next(rng) < cfg.pair;
      const group = Rng.pick(rng, pair ? tab.two : tab.solo || tab.first).enemies;
      const keys = pair ? group.slice(0, 2) : [Rng.pick(rng, group)];
      M.returnStory = { t: scene.t, evade: !!scene.evade, enemies: keys, seed: Rng.int(rng, 1, 999999999) };
      return;
    }
    const members = function (f) {
      return run.party.members.filter(function (m) { return (!f.heal || m.hp < m.maxHp) && (!f.hurt || m.hp > 1); });
    };
    const choices = ROAD_RETURN.filter(function (d) {
      const f = d.fx;
      if (f.chase) {
        const dist = Run.chaseDist();
        if (dist === null) return false;
        if (f.chase > 0) return dist > 1;
        const D = Run.mapDist(M.cells, M.at);
        return Run.node(Run.chaseAt()).to.some(id => D[id] > dist && Run.node(id).goal !== "boss");
      }
      if (f.gold < 0 && run.gold < -f.gold) return false;
      if (f.food && (run.food + f.food < 0 || run.food + f.food > ECONOMY.maxFood)) return false;
      return members(f).length;
    });
    const seen = M.returnLog || (M.returnLog = []), fresh = choices.filter(d => !seen.includes(d.t));
    if (!fresh.length) seen.length = 0;
    const d = Rng.pick(rng, fresh.length ? fresh : choices), m = Rng.pick(rng, members(d.fx));
    seen.push(d.t);
    M.returnStory = d.offer ? { t: d.t, offer: d.offer, cost: d.fx, member: m.key } : { t: d.t, fx: Run.roadFx(d.fx, m) };
  },

  remnantGold: function () { return Math.round(Run.battleGold("battle", run.act) * ROAD_CONFIG.remnant.gold); },
  // 이미 지불한 이동 비용과 방의 진행 상태는 그대로 둔다. 옛 저장의 단순 사건도 계속 읽는다.
  returnAction: function (action) {
    const r = run.map && run.map.returnStory;
    if (!r || run.over || run.inNode || run.pendingReward) return false;
    if (r.enemies) {
      if (action === "evade") {
        const cost = ROAD_CONFIG.remnant.evadeFood;
        if (!r.evade || run.food < cost) return false;
        run.food -= cost;
      } else if (action === "fight") {
        const id = "remnant-" + run.map.at;
        run.room = { id: id, type: "battle", act: run.act, remnant: r.enemies, seed: r.seed };
        run.inNode = id;
        Run.buildIndex();
      } else return false;
    } else if (action === "accept" && r.offer) {
      const m = Party.member(run.party, r.member), f = r.cost;
      if (!m || run.gold + (f.gold || 0) < 0 || run.food + (f.food || 0) < 0 || run.food + (f.food || 0) > ECONOMY.maxFood) return false;
      run.map.returnStory = { t: r.t, fx: Run.roadFx(f, m) };
      return true;
    } else if (action !== "leave") return false;
    run.map.returnStory = null;
    return true;
  },
  lastRoom: function () { return run.last || {}; },
  // 이 글을 할 수 있는 대원들
  roadWho: function (d) {
    if ((d.keep && !(run.keep || []).includes(d.keep)) || (d.act && d.act !== run.act) || (d.two && run.party.members.length < 2)) return [];
    return run.party.members.filter(function (m) {
      return (!d.ess || m.essences.some(function (e) { return EssUp.keyOf(e) === d.ess; })) && (!d.when || ROAD_WHEN[d.when](m));
    });
  },
  // 방을 끝낸 뒤 한 번 (Run.explore). 난수는 런의 난수와 따로 쓴다 (전투·방 뽑기가 바뀌지 않게)
  roadStep: function () {
    const C = ROAD_CONFIG, R = run.road || (run.road = { at: 0, act: 0, rng: Rng.make(run.seed + 7), seen: [], line: null });
    if (R.act === run.act && R.at === run.done) return R.line;
    R.at = run.done; R.act = run.act; R.line = null;
    const x = Rng.next(R.rng), find = x < C.find;
    if (!run.done || run.over || x >= C.find + C.talk) return null;
    const list = find ? ROAD_FIND : ROAD_TALK, fresh = function (d) { return R.seen.indexOf(d.t) < 0 && Run.roadWho(d).length > 0; };
    let can = list.filter(fresh);
    if (!can.length) { R.seen = R.seen.filter(function (t) { return !list.some(function (d) { return d.t === t; }); }); can = list.filter(fresh); } // 다 나왔으면 처음부터
    const fit = can.filter(function (d) { return d.when || d.ess; });
    if (!find && fit.length && Rng.next(R.rng) < C.fitting) can = fit;
    if (!can.length) return null;
    const d = Rng.pick(R.rng, can), m = Rng.pick(R.rng, Run.roadWho(d)), other = run.party.members.filter(function (o) { return o !== m; });
    const names = { 앞: run.party.members[0].name, a: m.name, b: d.two ? Rng.pick(R.rng, other).name : "" };
    R.seen.push(d.t);
    R.line = { who: find || d.keep ? null : m.name, t: d.t.replace(/\{([ab앞])(?::([^}]+))?\}/g, function (all, k, josa) { return josa ? Josa.add(names[k], josa) : names[k]; }), fx: find ? Run.roadFx(d.fx, m) : null };
    return R.line;
  },
  // 작은 일의 효과. 실제로 바뀐 양을 돌려준다
  roadFx: function (fx, m) {
    const out = {}, put = function (k, o, key, v) { const from = o[key]; o[key] = v; if (v !== from) out[k] = v - from; };
    if (fx.food) put("food", run, "food", Math.max(0, Math.min(ECONOMY.maxFood, run.food + fx.food)));
    if (fx.gold) put("gold", run, "gold", run.gold + fx.gold);
    if (fx.heal) put("hp", m, "hp", Math.min(m.maxHp, m.hp + Math.round(m.maxHp * fx.heal)));
    if (fx.hurt) put("hp", m, "hp", Math.max(1, m.hp - Math.round(m.maxHp * fx.hurt)));
    if (fx.chase) { const k = Run.chaseBy(fx.chase); if (k) out.chase = k; }
    if (out.hp) out.who = m.name;
    return out;
  },
});
