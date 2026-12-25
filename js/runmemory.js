// 이벤트의 기억과 뒷일 (2026-12-23, content/events-memory.md). 화면을 모른다. js/runevent.js에 더한다
// run.ev.mem  = { 이름: 값 } 앞에서 한 선택 (원정 내내). 뒤의 이벤트가 when·starts로 본다
// run.ev.deeds = [{ n, t }] 좋은 일(+)과 나쁜 일(-). 합이 업(karma)이고, 2막의 "발자국의 재판"이 본다
// run.ev.due  = [{ key, left }] 몇 방 뒤에 돌아올 이벤트. left가 0이 되면 가까운 방 하나가 그 이벤트의 방이 된다 (들를 때까지 남는다)
Object.assign(RunEvent, {
  // 실제로 고른 문구만 회상한다. 기록이 없는 옛 저장에서는 문구를 만들지 않는다.
  recall: function (key, start) {
    const notes = RunEvent.ev().choices || {}, d = GAME_EVENTS[key];
    const s = d.series, m = start && start.when && start.when.mem;
    const note = (s && s.part > 1 && notes["series:" + s.key]) || notes["later:" + key] ||
      (m && notes["mem:" + m]) || (key === "pieceDebt" && notes["mem:debt"]);
    return note && note.from !== key ? note : null;
  },
  bossNotes: function (boss) {
    const flags = { funeralBell: ["bellCut"], graveDigger: ["coffinCut"], ashBride: ["brideVeil","penance"],
      sunStatue: ["statueCrack"], heresyJudge: ["knightGone"], choirMaster: ["choirHush"],
      frozenColossus: ["giantArm"], mirrorLady: ["lakeStill"], standIn: ["crownStay"],
      crownPriest: ["riteLate"], mergedCrowd: ["crowdCut"], lateKing: EVENT_CONFIG.act5.doors };
    const choices = RunEvent.ev().choices || {};
    return (flags[boss] || []).concat(["debt3"]).filter(RunEvent.flag).map(function (key) {
      const note = choices["flag:" + key], text = TEXT.event.flag[key];
      return (note ? GAME_EVENTS[note.from].name + " · " : "") + (typeof text === "function" ? text(RunEvent.flagVal(key)) : text);
    });
  },
  mem: function (key) { const M = run.ev && run.ev.mem; return M ? M[key] : undefined; },
  remember: function (key, v) { const E = RunEvent.ev(), M = E.mem || (E.mem = {}); if (v === null) delete M[key]; else M[key] = v === undefined ? true : v; },
  karma: function () { return ((run.ev && run.ev.deeds) || []).reduce(function (s, d) { return s + d.n; }, 0); },
  deed: function (n, t) { const E = RunEvent.ev(); (E.deeds = E.deeds || []).push({ n: n, t: t }); },
  // 재판 글의 {한일}: 업의 방향과 같은 일 가운데 가장 큰 것 (같으면 나중 것). 없으면 마지막 일, 그것도 없으면 ""
  topDeed: function () {
    const L = (run.ev && run.ev.deeds) || [], s = RunEvent.karma() < 0 ? -1 : 1, same = L.filter(function (d) { return d.n * s > 0; });
    const best = same.reduce(function (a, d) { return !a || d.n * s >= a.n * s ? d : a; }, null) || L[L.length - 1];
    return best ? best.t : "";
  },
  // 선택지·시작 장면이 보이는 조건 { mem: 이름, v?: 그 값(목록이면 그 가운데 하나)일 때만, act: 그 막, more: 이 조각 뒤에도 모을 조각이 남았나 (true|false), ess: 이 정수를 장착한 대원이 있다,
  //   karma: [최소, 최대] (null이면 끝이 없다), foe: 뒤쫓는 것이 지도에 있다, piece: 지도에 아직 얻지 않은 조각 방이 있다 }
  whenOk: function (w) {
    if (!w) return true;
    if (w.keep && !(run.keep || []).includes(w.keep)) return false;
    if (w.members && run.party.members.length < w.members) return false;
    if (w.mem && (w.v === undefined ? !RunEvent.mem(w.mem) : [].concat(w.v).indexOf(RunEvent.mem(w.mem)) < 0)) return false;
    if (w.act && run.act !== w.act) return false;
    if (w.more !== undefined && (Run.need() - run.pieces > 1) !== w.more) return false;
    if (w.ess && !run.party.members.some(function (m) { return Party.has(m, w.ess); })) return false;
    if (w.karma && ((w.karma[0] !== null && RunEvent.karma() < w.karma[0]) || (w.karma[1] !== null && RunEvent.karma() > w.karma[1]))) return false;
    if (w.boss && Run.bossKey(w.boss[0]) !== w.boss[1]) return false; // [막, 보스 키] 그 막의 보스
    if (w.foe && !Run.chaseAt()) return false;
    if (w.piece && !Run.warpTo("piece")) return false;
    return true;
  },
  // 뒷일 예약: 방 n개를 끝낸 뒤부터 나온다 (예약한 방도 하나로 센다)
  later: function (key, n) { const E = RunEvent.ev(); (E.due = E.due || []).push({ key: key, left: n }); },
  // 방을 하나 끝냈다 (Run.resolve). 정해진 막·방 수가 되면 이어지는 이벤트의 첫 편과 재판도 예약한다
  dueStep: function () {
    const E = RunEvent.ev(), T = EVENT_CONFIG.trial, N = EVENT_CONFIG.linked;
    (E.due = E.due || []).forEach(function (d) { d.left = Math.max(0, d.left - 1); });
    if (run.done === N.after) {
      const L = N.keys.filter(function (k) { return RunEvent.can(k, run.act) && !E.due.some(function (d) { return d.key === k; }); });
      if (L.length) E.due.push({ key: Rng.pick(Rng.make((run.seed * 7 + run.act * 101) >>> 0), L), left: 0 }); // 런 난수는 그대로 둔다
    }
    const R = EVENT_CONFIG.act3.recall; // 3막: 앞 막의 거울·순례자를 기억하는 이벤트 가운데 하나 (이미 하나를 봤으면 없다)
    if (run.act === R.act && run.done === R.after) {
      const L = Object.keys(R.keys).filter(function (m) { return RunEvent.mem(m); }).map(function (m) { return R.keys[m]; });
      if (L.length && !L.some(function (k) { return E.seen[k]; })) E.due.push({ key: Rng.pick(Rng.make((run.seed * 7 + run.act * 103) >>> 0), L), left: 0 });
    }
    [T, EVENT_CONFIG.act4.recall, EVENT_CONFIG.act5.recall].forEach(function (x) { // 업을 보는 이벤트: 2막의 재판, 4막의 무릎 꿇지 않은 집, 5막의 어울리는 자리
      if (run.act === x.act && run.done >= x.after && !E.seen[x.key] && !E.due.some(function (d) { return d.key === x.key; })) E.due.push({ key: x.key, left: 0 });
    });
  },
  // 지금 방이 있어야 하는 뒷일들 (아직 겪지 않은 것)
  dueKeys: function () { const E = RunEvent.ev(); return (E.due || []).filter(function (d) { const p = GAME_EVENTS[d.key].pool; return d.left <= 0 && !E.seen[d.key] && (typeof p !== "number" || p === run.act); }).map(function (d) { return d.key; }); },
});
