// 3막 보스 규칙 (3막 구현 3번~, content/bosses-act3.md). 화면을 모른다. 데이터는 data/game_bosses3.js, 보스 공통 규칙은 js/engine/boss.js

// ---- 얼어붙은 거신: 세 부위의 얼음 껍질 ----
// 유닛: u.parts { left, right, heart } = 남은 겹 (0 = 깨짐), u.aim = 플레이어가 고른 부위, u.lastPart = 방금 맞은 부위
const Colossus = {
  KEYS: ["left", "right", "heart"],
  of: function (st) { return BattleState.living(st, "enemy").find(function (u) { return u.parts; }) || null; },
  prepare: function (u) {
    const p = Mon.data(u).parts;
    if (p) { u.parts = { left: p.max, right: p.max, heart: p.max }; u.aim = "left"; }
  },
  // 때릴 부위 고르기 (화면·자동 플레이). 다시 고를 때까지 그대로다
  aim: function (u, part) { if (!u || !u.parts || Colossus.KEYS.indexOf(part) < 0) return false; u.aim = part; return true; },
  whole: function (u, part) { return u.parts[part] > 0; },
  broken: function (u) { return u.parts ? Colossus.KEYS.filter(function (k) { return !Colossus.whole(u, k); }).length : 0; },
  // 두 팔이 모두 성하면 한 턴에 두 번 움직인다 (심장은 상관없다). 천장 무너뜨리기를 하는 턴에는 그것 하나만
  actions: function (u) { return !(u.intent && u.intent.chain) && Colossus.whole(u, "left") && Colossus.whole(u, "right") ? 2 : 1; },
  // 공격 한 번이 맞는 부위: 대상을 고른 카드면 고른 부위, 아니면 성한 부위 가운데 가장 얇은 곳 (모두 깨졌으면 고른 부위)
  partFor: function (st, u) {
    if (st.byAim) return u.aim;
    const l = Colossus.KEYS.filter(function (k) { return Colossus.whole(u, k); });
    return l.length ? l.reduce(function (m, k) { return u.parts[k] < u.parts[m] ? k : m; }) : u.aim;
  },
  // 공격 한 번 (Frost.hit이 부른다): 줄거나 늘어난 피해
  hit: function (st, u, n) {
    const k = u.lastPart = Colossus.partFor(st, u), open = !Colossus.whole(u, "heart");
    if (Colossus.whole(u, k)) { n = Math.floor(n / 2); Colossus.peel(st, u, k, 1); }
    return open ? Math.floor(n * (1 + Mon.data(u).parts.open / 100)) : n;
  },
  // 화상을 걸면 방금 때린 부위(때리지 않는 카드면 고른 부위)가 1겹 더 깨진다
  burn: function (st, u) { Colossus.peel(st, u, u.lastPart || u.aim, 1); },
  peel: function (st, u, k, n) {
    if (!Colossus.whole(u, k)) return;
    u.parts[k] = Math.max(0, u.parts[k] - n);
    Events.emit(st, "part", { unit: u.uid, part: k, value: u.parts[k] });
    if (!u.parts[k]) Colossus.onBreak(st, u, k);
  },
  // 깨진 부위의 예고한 행동은 사라진다 (하나뿐이면 몸부림). 팔이 깨졌는데 행동이 둘 남았으면 뒤의 것이 사라진다
  onBreak: function (st, u, k) {
    const partOf = function (it) { const a = it && Combat.act(u, it.act); return a ? a.part : null; };
    if (!u.intent) return;
    if (u.intent2) {
      if (partOf(u.intent) === k) { u.intent = u.intent2; u.intent2 = null; }
      else if (partOf(u.intent2) === k || k !== "heart") u.intent2 = null;
    } else if (partOf(u.intent) === k) u.intent = { act: "flail", target: null };
  },
  // 언 맥박: 성한 부위 +n
  heal: function (st, u, n) { const m = Mon.data(u).parts.max; Colossus.KEYS.forEach(function (k) { if (Colossus.whole(u, k)) Colossus.set(st, u, k, Math.min(m, u.parts[k] + n)); }); },
  // 2페이즈: 모든 부위가 n겹까지 다시 언다. 하려던 행동 대신 천장을 짚고, 그다음 턴에 무너뜨린다
  refreeze: function (st, u, n) {
    Colossus.KEYS.forEach(function (k) { Colossus.set(st, u, k, Math.max(n, u.parts[k])); });
    if (u.intent) { u.intent = { act: "brace", target: null, chain: true }; u.intent2 = null; } else u.nextAct = "ceiling";
  },
  set: function (st, u, k, v) { if (u.parts[k] === v) return; u.parts[k] = v; Events.emit(st, "part", { unit: u.uid, part: k, value: v }); },
  // 천장 무너뜨리기: 깨진 부위 하나마다 피해가 줄어든다
  dmgPct: function (src, f) { return f && f.brokenCut ? -f.brokenCut * Colossus.broken(src) : 0; },
};
