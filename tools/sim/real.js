// 진짜 게임 코드(js/, data/)를 신중한 사람처럼 자동으로 플레이해 난이도를 잰다 (구현 64번). 개발용, 게임에 들어가지 않는다.
// 사용: node tools/sim/real.js [판 수] [씨앗]      실험: REAL_SET='ENEMY_SCALE.act[1].atk = 1.3' node tools/sim/real.js 200 1
// 보스만: DOORS=파일 node tools/sim/real.js 300 1 (보스방 앞 파티를 파일에 저장) → node tools/sim/real.js boss 파일 '실험 1' '실험 2' … (같은 파티로 보스마다 승률)
// 3~5막부터: 위의 DOORS=파일이 3~5막을 시작하는 저장도 '파일.act3', '파일.act4', '파일.act5'에 남긴다 → node tools/sim/real.js act3 파일.act3 [한 저장을 몇 번] (같은 파티로 그 막부터 끝까지, 실험은 REAL_SET. DOORS=파일2를 함께 주면 다음 막의 시작 저장도 남는다)
// 정수만: node tools/sim/real.js ess 파일 키1,키2 (같은 파티에 정수 1개를 더 줬을 때 그 막 보스의 승률·남은 체력). 유물 키를 적으면 유물 1개를 더 준다
// 전투: 쓸 수 있는 카드·대상마다 상태를 복사해 "쓰고 턴을 끝내 본" 결과를 견줘 가장 좋은 것을 쓴다. 난수는 따로 뽑아 앞일을 훔쳐보지 않는다.
//   싼 스킬(뽑기·강화·행동력)은 이어 쓸 카드 1장까지 내다본다. 예전 방식은 REAL_SET='SETUP = false'
// 방·보상·이벤트·마을: 런 전체의 가치 점수(RV)가 가장 큰 쪽을 고른다.
'use strict';
const { load } = require('../../tests/lib');

const AI = `
var W = { enemy: 0.8, kill: 14, dead: 70, ap: 0.12, buff: 3, debuff: 2.5, minion: 5, veil: 1.8, part: 4, opp: 0.3, owe: 0.5, awe: 25 }; // 전투 판단의 무게
var SETUP = true, aiRng = Rng.make(1), realStop = false, doors = null, gates = []; // realStop: 1막까지만 (REAL_SET='realStop = true')
function copyOf(st) { st.events = []; var c = JSON.parse(JSON.stringify(st)); c.rng = Rng.make(Math.floor(Rng.next(aiSeed) * 1e9)); return c; }
var aiSeed = Rng.make(1);
function autoPending(st) { for (var g = 0; g < 20 && st.pending; g++) if (!Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st)))) throw new Error('고르기 실패 ' + st.pending.kind); }
function statusValue(u) {
  var s = 0; Object.keys(u.status).forEach(function (k) { var v = u.status[k], d = GAME_STATUS[k]; if (!(v > 0) || !d) return; var n = Math.min(3, v);
    if (k === 'poison') s -= v * 1.8; else if (k === 'boneMinion') s += W.minion * v; else if (k === 'stun') s -= 12; else if (k === 'veil') s += W.veil * v; else s += d.type === 'buff' ? W.buff * n * 0.6 : -W.debuff * n * 0.6; });
  return s;
}
// 이 상태에서 턴을 끝내면 얼마나 좋은가 (seed: 견주는 후보끼리 같은 난수)
function lookEnd(c, seed) {
  autoPending(c); Combat.result(c); var w0 = c.wearer, prog = w0 && w0.aim ? Math.min(WEARER.resist, w0.plays[w0.aim] || 0) / WEARER.resist * 20 : 0; // 버티기: 3장 가운데 몇 장
  var owe = !c.over && c.ap < 0 ? -c.ap + GAME_RULES.apGain / 2 : 0; // 빚(시간 도둑): 다음 턴에 빚만큼 빠지고 받는 행동력도 절반이다
  if (!c.over) { c.rng = Rng.make(seed); Combat.endTurn(c); for (var g = 0; g < 5 && c.pending; g++) autoPending(c); Combat.result(c); }
  var ally = 0; c.allies.forEach(function (u) { ally += u.hp > 0 ? u.hp + W.dead * Math.min(1, 0.4 + u.hp / u.maxHp) + u.shield * 0.15 + statusValue(u) : 0; });
  if (c.over === 'win') return 1000 + ally;
  if (c.over) return -1000;
  var en = 0; BattleState.living(c, 'enemy').forEach(function (u) { en += u.hp * W.enemy + W.kill + u.shield * 0.3 + statusValue(u) * 0.8; if (u.parts) Colossus.KEYS.forEach(function (k) { en += u.parts[k] * W.part; });  if (u.authority && !u.kneelUntil && u.touchedBy.length) en -= W.awe * u.touchedBy.length / Math.min(u.authority, BattleState.living(c, 'ally').length || 1); }); // 위세 (5막): 다음 턴까지 이어지는 만큼
  if (c.wearer) ally += prog - (c.wearer.host ? 60 * c.wearer.turns : 0) + (Wearer.boss(c).hungry ? 40 : 0);
  return ally - en - debtLoad(c) + c.ap * W.ap - owe * W.owe + (c.gold || 0) * 0.1;
}
function pickSets(st, c) { // 이 카드로 고를 수 있는 대상 조합
  if (!Combat.needsTarget(st, c)) return [undefined];
  if (Combat.spec(st, c).type === 'allyThenEnemy') { var o = []; Combat.targets(st, c, []).forEach(function (a) { Combat.targets(st, c, [a]).forEach(function (b) { o.push([a, b]); }); }); return o; }
  var L = Combat.targets(st, c), k = Combat.pickCount(st, c); if (k <= 1) return L.map(function (x) { return [x]; });
  var out = []; (function go(i, cur) { if (cur.length === k) { out.push(cur); return; } for (var j = i; j < L.length; j++) go(j + 1, cur.concat(L[j])); })(0, []); return out;
}
// 거신(3막): 부위도 대상 조합에 넣는다 (p.part)
function withParts(st, sets) { var b = Colossus.of(st); if (!b) return sets; var o = []; sets.forEach(function (p) { if (!p || p.indexOf(b.uid) < 0) { o.push(p); return; } Colossus.KEYS.forEach(function (k) { var q = p.slice(); q.part = k; o.push(q); }); }); return o; }
function playP(st, uid, p) { if (p && p.part) Colossus.aim(Colossus.of(st), p.part); return Combat.play(st, uid, p); }
// 서리 계약자(3막): 거래를 받을까. 받은 뒤와 받지 않은 때를 각각 카드 1장까지 내다보고 견준다. 갚지 않은 계약은 lookEnd에서 짐으로 센다
function tryDeal(st) { if (st.wearer) { tryKeep(st); return; } if (King.get(st)) { tryKingDeal(st); return; } if (!Pact.canTake(st)) return; var sd = Math.floor(Rng.next(aiSeed) * 1e9), x = copyOf(st); Pact.take(x); if (nextBest(x, sd) > nextBest(copyOf(st), sd)) { Pact.take(st); dealN++; } }
// 전대 왕(5막)의 거래: 같은 방식으로 견준다
function tryKingDeal(st) { if (!KingSide.offer(st)) return; var sd = Math.floor(Rng.next(aiSeed) * 1e9), x = copyOf(st); KingSide.take(x); if (nextBest(x, sd) > nextBest(copyOf(st), sd)) { KingSide.take(st); dealN++; } }
var dealN = 0;
// 왕을 입은 것(5막)의 유품: 빼앗기면 부고, 많이 다치면 편지. 턴을 끝낼 때 버티지 못했으면 신발, 위태로우면 눈물 (흉내 tools/sim/act5/hidden.js와 같은 방식)
function low(st) { return Math.min.apply(null, Wearer.living(st).map(function (a) { return a.hp / a.maxHp; })); }
function tryKeep(st) { if (!KEEPUSE) return; var w = st.wearer, L = Wearer.living(st), mx = 0, ef = 0; L.forEach(function (a) { var h = a.maxHp * WEARER.letter; mx += h; ef += Math.min(h, a.maxHp - a.hp); });
  if (Wearer.can(st, 4) && (ef >= mx * 0.85 && low(st) < 0.5 || low(st) < 0.22)) { Wearer.use(st, 4); return; }
  if (Wearer.can(st, 1) && (w.host || L.length < 2)) Wearer.use(st, 1); }
function endKeep(st) { if (!st.wearer || !KEEPUSE) return; if (Wearer.can(st, 2)) Wearer.use(st, 2); else if (Wearer.can(st, 3) && (low(st) < 0.35 || Wearer.boss(st).phase && st.wearer.rounds >= 3)) Wearer.use(st, 3); }
var KEEPUSE = true, KEEPGO = true; // 실험: 유품을 쓰지 않기 / 유품 방을 지나치기 (REAL_SET='KEEPGO = false')
function debtLoad(st) { var u = Pact.of(st); if (!u || !u.pact) return 0; var hp = 0; BattleState.living(st, 'ally').forEach(function (a) { hp += a.maxHp; });
  return u.pact.debts.reduce(function (s, d) { var c = Pact.amount(Pact.deal(u, d.key).pay, d.mul); return s + (c.hurt ? hp * c.hurt * 0.7 : 12 * d.mul) * (u.hp / 70 < d.left ? 0.3 : 1); }, 0); }
function bestPlay(st) {
  var seeds = [1, 2].map(function () { return Math.floor(Rng.next(aiSeed) * 1e9); });
  var val = function (f) { var s = 0; seeds.forEach(function (sd) { var c = copyOf(st); s += f(c) === false ? -5000 : lookEnd(c, sd); }); return s / seeds.length; };
  var best = { v: val(function () {}) + 0.5, c: null }, seen = {};
  st.hand.forEach(function (c) {
    var key = c.id + '|' + c.owner + '|' + Combat.cost(st, c); if (seen[key] || Combat.cannotPlay(st, c)) return; seen[key] = 1;
    withParts(st, pickSets(st, c)).forEach(function (p) { var v = val(function (x) { return playP(x, c.uid, p); }); if (v > best.v) best = { v: v, c: c, p: p }; });
  });
  if (SETUP) { // 준비 카드(싼 스킬: 뽑기·강화·행동력): 쓴 다음에 이어 쓸 카드 1장까지 내다본다. 비용만큼은 다른 카드를 못 쓰므로 뺀다
    var done = {}, sd = seeds[0], base = null;
    st.hand.forEach(function (c) {
      var cost = Combat.cost(st, c), key = c.id + '|' + c.owner + '|' + cost; if (done[key] || GAME_CARDS[c.id].type !== 'skill' || cost > 20 || Combat.cannotPlay(st, c)) return; done[key] = 1;
      if (base === null) { base = nextBest(copyOf(st), sd); }
      withParts(st, pickSets(st, c)).slice(0, 3).forEach(function (p) {
        var x = copyOf(st); if (!playP(x, c.uid, p)) return; autoPending(x); Combat.result(x); if (x.over) return;
        var gain = nextBest(x, sd) - base - cost * W.opp; if (gain > 0.5 && best.v < 900 && gain > (best.setup || 0)) best = { v: best.v, c: c, p: p, setup: gain };
      });
    });
  }
  return best;
}
// 이 상태에서 카드 1장을 더 쓰고(또는 안 쓰고) 턴을 끝냈을 때 가장 좋은 값
function nextBest(x, sd) {
  var v = lookEnd(copyOf(x), sd), seen = {};
  x.hand.forEach(function (c) {
    var key = c.id + '|' + c.owner; if (seen[key] || Combat.cannotPlay(x, c)) return; seen[key] = 1;
    withParts(x, pickSets(x, c)).forEach(function (p) { var y = copyOf(x); if (playP(y, c.uid, p)) v = Math.max(v, lookEnd(y, sd)); });
  });
  return v;
}
function choosePending(st) {
  for (var g = 0; g < 20 && st.pending; g++) {
    var n = Piles.chooseCount(st), opts = st.pending.options, sets = n === 1 ? opts.map(function (o) { return [o]; }) : [opts.slice(0, n)], best = null, sd = Math.floor(Rng.next(aiSeed) * 1e9);
    if (st.pending.upTo) sets.push([]);
    if (sets.length === 1) best = { s: sets[0] };
    else sets.forEach(function (s) { var c = copyOf(st), v = Piles.choose(c, s) ? lookEnd(c, sd) : -9999; if (!best || v > best.v) best = { v: v, s: s }; });
    if (!Piles.choose(st, best.s)) throw new Error('고르기 실패 ' + st.pending.kind);
  }
}
function fight(setup) {
  aiSeed = Rng.make(run.seed + run.roomNo * 31 + 7);
  var st = Combat.begin(Object.assign({ seed: setup.seed || Run.battleSeed() }, setup)), plays = 0;
  for (var t = 0; t < 80 && !st.over; t++) {
    for (var g = 0; g < 40 && !st.over; g++) {
      choosePending(st); if (st.over) break;
      tryDeal(st); var b = bestPlay(st); if (!b.c) break;
      if (!playP(st, b.c.uid, b.p)) break;
      plays++; choosePending(st); Combat.result(st);
    }
    if (!st.over) { endKeep(st); Combat.endTurn(st); choosePending(st); Combat.result(st); }
    st.events = [];
  }
  st.plays = plays;
  return st;
}

// ───── 전투 밖: 런의 가치 ─────
var GVAL = { common: 9, rare: 14, epic: 20, legend: 27 };
function essVal(e) { return GVAL[GAME_ESSENCES[e.key].grade] * (1 + 0.15 * (e.lv || 0)); }
function gearVal(it) { var s = Gear.stats(it); return (s.hp || 0) / 10 + (s.atk || 0) + (s.def || 0) + (s.mag || 0) + 2.5 * Object.keys(Gear.data(it.key).fx || {}).length; }
function runVal() {
  var p = run.party, v = 0, n = p.members.length;
  if (run.over) return -1000;
  p.members.forEach(function (m) {
    var h = m.hp / m.maxHp; v += 60 + 45 * h + (h < 0.4 ? -(0.4 - h) * 60 : 0) + m.maxHp * 0.12 + (m.atk + m.def + m.mag) * 1.2;
    m.essences.forEach(function (e, i) { v += essVal(e) * (i ? 1 : 1.2); }); Gear.worn(m).forEach(function (g) { v += gearVal(g); });
    (m.marks || []).forEach(function (k) { v += (MARK_DATA[k.key].type === 'curse' ? -1 : 1) * Math.min(14, 2 + 1.5 * Mark.rank(k.left)); });
  });
  p.inv.forEach(function (e) { v += essVal(e) * 0.25; }); v += (p.soul || 0) * 1.2 + (p.ups || 0) * 3; // 혼불·레벨
  (p.gear || []).forEach(function (g) { v += gearVal(g) * 0.2; });
  v -= n * ([0, 8, 22, 50][RunEvent.num("debt3")] || 0); // 책상의 빚 (3막 이벤트)
  var need = n * 5; v += Math.min(run.food, need) * 2.2 + Math.max(0, run.food - need) * 0.7;
  return v + run.gold * (run.act >= MAP_CONFIG.acts ? 0.06 : 0.11) + (run.relics || []).length * 13 + (run.keys || 0) * 7 + run.pieces * 18 + (run.inNode && Run.node(run.inNode).got ? 18 : 0);
}
function tidy() { // 정비: 장비 갈아입기, 보유 정수 장착, 합치기
  var p = run.party;
  for (var g = 0; g < 40; g++) {
    var best = null; p.gear.forEach(function (it, i) { p.members.forEach(function (m) { var cur = Gear.slotOf(m, Gear.data(it.key).slot), d = gearVal(it) - (cur ? gearVal(cur) : 0); if (d > 0.01 && (!best || d > best.d)) best = { d: d, i: i, m: m }; }); });
    if (!best || !Gear.equip(p, best.m.key, best.i)) break;
  }
  for (g = 0; g < 30; g++) {
    var b = null; p.inv.forEach(function (e, i) {
      p.members.forEach(function (m) { if (!Party.blockFor(m, e.key)) { var v = essVal(e) - m.essences.length * 0.5; if (!b || v > b.v) b = { v: v, i: i, m: m }; } });
      if (Party.mergeTargets(p, i).some(function (t) { return t.m; }) && (!b || 5 > b.v)) b = { v: 5, i: i, merge: true };
    });
    if (!b) break;
    if (b.merge ? !Party.merge(p, b.i, 0) : !Party.equip(p, b.m.key, b.i)) break;
  }
  levelUp();
}
function levelUp() { // 레벨: 끼울 곳이 없을 정수를 태우고, 레벨이 낮은 대원부터 올린다 (주력 능력치, 3레벨마다 방어력)
  var P = run.party;
  for (var i = P.inv.length - 1; i >= 0; i--) {
    var k = P.inv[i].key, fits = P.members.some(function (m) { return !Party.has(m, k) && Level.cost(m) !== null && m.essences.length <= Level.slots(m); });
    if (!fits || P.inv.length > 6) Level.burn(P, i);
  }
  for (var g = 0; g < 30; g++) {
    var m = P.members.slice().sort(function (a, b) { return Level.of(a) - Level.of(b); })[0];
    if (!m || !Level.up(P, m.key, Level.of(m) % 3 === 2 ? 'def' : m.mag > m.atk ? 'mag' : 'atk')) return;
    tidy(); return;
  }
}
function trial(f) { // 런을 복사해 해 보고 가치를 잰 뒤 되돌린다 (난수도 따로)
  var txt = Run.write(), s = 0, N = 3;
  for (var i = 0; i < N; i++) { run.rng = Rng.make(Math.floor(Rng.next(aiRng) * 1e9)); var x = f(); if (x === null) s = -1e9; else { s += (x || 0); tidy(); s += runVal(); } Run.read(txt); }
  return s / N;
}
function takeReward() {
  var R = run.pendingReward; if (!R) return;
  if (run.tongs) Run.tongsRemove();
  var opts = [[null]]; R.choices.forEach(function (k) { run.party.members.forEach(function (m) { if (!Party.blockFor(m, k)) opts.push([k, m.key]); }); opts.push([k, 'inv']); });
  var best = null; opts.forEach(function (o) { var v = trial(function () { return Run.takeReward(o[0], o[1]) ? 0 : null; }); if (o[1] && o[1] !== 'inv') v -= Party.member(run.party, o[1]).essences.length * 0.5; if (!best || v > best.v) best = { v: v, o: o }; });
  // 슬롯이 가득하면 후보 대신 약한 정수 제거 (보유 칸에 훨씬 좋은 정수가 있을 때)
  if (R.remove) run.party.members.forEach(function (m) { m.essences.forEach(function (e, i) { var v = trial(function () { return Run.removeReward(m.key, i) ? 0 : null; }); if (v > best.v + 2) best = { v: v, rm: [m.key, i] }; }); });
  if (best.rm) Run.removeReward(best.rm[0], best.rm[1]); else if (!Run.takeReward(best.o[0], best.o[1])) Run.takeReward();
  if (run.pendingReward && run.pendingReward.picks === 1) takeReward();
  tidy();
}
function avgHp() { var M = run.party.members; return M.reduce(function (s, m) { return s + m.hp / m.maxHp; }, 0) / M.length; }
function doBattle(setup, kind, L) {
  var hp0 = run.party.members.reduce(function (s, m) { return s + m.hp; }, 0), max0 = run.party.members.reduce(function (s, m) { return s + m.maxHp; }, 0), a = run.act, st = fight(setup);
  if (!st.over) throw new Error('전투가 끝나지 않음');
  var hp1 = st.allies.reduce(function (s, u) { return s + Math.max(0, u.hp); }, 0), dead = st.allies.filter(function (u) { return u.hp <= 0; }).length, k = a + kind, F = L.f[k] = L.f[k] || { n: 0, win: 0, t: 0, lost: 0, dead: 0, plays: 0 };
  F.n++; F.win += st.over === 'win' ? 1 : 0; F.t += st.turn; F.lost += (hp0 - hp1) / max0; F.dead += dead; F.plays += st.plays;
  var ck = a + ':' + setup.enemies.map(function (e) { return e.key; }).join('+'), C = L.c[ck] = L.c[ck] || { n: 0, win: 0, t: 0, lost: 0, dead: 0 };
  C.n++; C.win += st.over === 'win' ? 1 : 0; C.t += st.turn; C.lost += (hp0 - hp1) / max0; C.dead += dead;
  return Run.afterBattle(st);
}
function doEvent(L) {
  if (!RunEvent.start().key) { Run.passEvent(); return; }
  for (var g = 0; g < 12 && run.inNode && !run.over; g++) {
    var sc = RunEvent.scene(), best = null;
    sc.choices.forEach(function (c, i) {
      if (RunEvent.why(c)) return;
      var sels = [undefined];
      if (c.pick === 'member') sels = run.party.members.filter(function (m) { return RunEvent.memberOk(c, m); }).map(function (m) { return m.key; });
      else if (c.pick) { var T = RunEvent.targets(c.pick).map(function (x) { return x.ref; }), n = c.pick.n || 1; sels = n === 1 ? T : T.slice(0, 6).map(function (r, j) { return T.slice(j, j + n); }).filter(function (x) { return x.length === n; }); if (n === 1) sels = sels.map(function (r) { return [r]; }); }
      sels.forEach(function (s) { var v = trial(function () { var o = RunEvent.choose(i, s); if (!o) return null; return o.battle ? (avgHp() > 0.65 ? 14 : -25) : o.reward ? 12 : o.next ? 4 : 0; }); if (!best || v > best.v) best = { v: v, i: i, s: s }; });
    });
    var out = RunEvent.choose(best.i, best.s); if (!out) throw new Error('이벤트 선택 실패');
    if (out.battle && doBattle(RunEvent.battleSetup(), 'battle', L).result === 'lose') return;
    takeReward();
  }
}
function buyStuff(foodTo) {
  var sh = Run.shop(), n = run.party.members.length, keep = Math.max(0, foodTo - run.food) * Run.foodPrice() * 0.7;
  for (var g = 0; g < 10; g++) {
    sh = Run.shop(); var v, best = null, now = trial(function () { return 0; });
    sh.stock.forEach(function (x, i) { if (x.sold || run.gold - x.price < keep) return; run.party.members.map(function (m) { return m.key; }).concat('inv').forEach(function (mk) { var v = trial(function () { return Run.buyEssence(i, mk) ? 0 : null; }); if (v > now + 1 && (!best || v > best.v)) best = { v: v, f: function () { Run.buyEssence(i, mk); } }; }); });
    sh.gear.forEach(function (x, i) { if (x.sold || run.gold - x.price < keep) return; var v = trial(function () { return Run.buyGear(i) ? 0 : null; }); if (v > now + 1 && (!best || v > best.v)) best = { v: v, f: function () { Run.buyGear(i); } }; });
    if (sh.relic && !sh.relic.sold && run.gold - sh.relic.price >= keep) { v = trial(function () { return Run.buyRelic() ? 0 : null; }); if (v > now + 1 && (!best || v > best.v)) best = { v: v, f: function () { Run.buyRelic(); if (run.tongs) Run.tongsRemove(); } }; }
    if (!run.town && !sh.key && run.gold - SHOP_CONFIG.keyPrice >= keep) { v = trial(function () { return Run.buyKey() ? 0 : null; }); if (v > now + 1 && (!best || v > best.v)) best = { v: v, f: function () { Run.buyKey(); } }; }
    if (!best) { if (!run.town && run.act >= MAP_CONFIG.acts && run.gold - Run.shopRefreshPrice() >= keep + 120 && Run.refreshShop()) continue; break; }
    best.f(); tidy();
  }
  if (run.food < foodTo) Run.buyFood(foodTo - run.food);
}
function doTown(L) {
  L.goldIn = run.gold; L.sizeIn = run.party.members.length;
  for (var g = 0; g < 8 && run.party.members.length < 4; g++) {
    var n = run.party.members.length, spare = n < 3 ? 30 : 110, o = run.tavern.offers.map(function (x, i) { return { i: i, x: x, v: (x.essences.reduce(function (s, k) { return s + GVAL[GAME_ESSENCES[k].grade]; }, 30) + Run.offerScore(x)) / x.price }; }).filter(function (a) { return !Run.hireWhy(a.i) && run.gold - a.x.price >= spare; }).sort(function (a, b) { return b.v - a.v; })[0];
    if (o) { Run.hire(o.i); continue; }
    if (n < 3 && run.gold >= Run.refreshPrice() + 90) { Run.refreshTavern(); continue; }
    break;
  }
  tidy(); L.sizeOut = run.party.members.length;
  buyStuff(run.party.members.length * 6 + 4);
  for (g = 0; g < 3; g++) { var b = null, now = trial(function () { return 0; }); run.party.members.forEach(function (m) { m.essences.forEach(function (e, i) { var v = trial(function () { return Run.templeRemove(m.key, i) ? 0 : null; }); if (v > now + 2 && (!b || v > b.v)) b = { v: v, a: [m.key, i] }; }); }); if (!b) break; Run.templeRemove(b.a[0], b.a[1]); tidy(); }
  var t = Run.smithTargets().filter(function (x) { return x.m && !Run.smithWhy(x.ref); }).sort(function (a, b) { return gearVal(b.it) - gearVal(a.it); })[0]; if (t) Run.smithUp(t.ref);
  L.goldOut = run.gold; L.town[run.act] = [L.sizeIn, L.sizeOut, L.goldIn, L.goldOut, L.ess1, L.food1, L.sizeOut ? run.party.members.reduce(function (s, m) { return s + Level.of(m); }, 0) / L.sizeOut : 0]; Run.leaveTown();
}
// 갈 방의 점수: 방 자체의 값 - 조각을 모두 모아 보스방까지 가는 길이 길어지는 만큼 (STEP = 한 걸음의 값) - 되돌아가는 식량
var STEP = 6;
function roomScore(n) {
  var h = avgHp(), al = run.party.members.length, len = Run.inMap(n) ? Run.tourFrom(n.id) + 1 + Run.backSteps(n) : 0;
  var meet = Run.chaseMeets(n) ? (h > 0.8 ? 5 : -60) : 0; // 뒤쫓는 것이 있는 방은 튼튼할 때만
  return baseScore(n, h, al) - len * STEP + meet;
}
// 유품 방(1~4막): 대가를 치를 수 있을 때만 간다. 1막의 싸움은 조각을 셋 모아 원정대가 자란 뒤에 한다. 대가가 가장 작은 선택을 고른다
function keepAble(a, h) { if (!KEEPGO) return false; var P = run.party;
  if (a === 1) return h > 0.85 && run.pieces >= 3 || run.relics.some(function (k) { return !GAME_RELICS[k].fx.tongs; });
  if (a === 3) return h > 0.8; if (a === 2) return h > 0.4;
  return P.inv.concat.apply(P.inv, P.members.map(function (m) { return m.essences; })).some(function (e) { return EVENT_CONFIG.keep.grades.indexOf(GAME_ESSENCES[e.key].grade) >= 0; }); }
function doKeep(L, id) {
  var a = run.act, best = null, now = trial(function () { return 0; });
  if (keepAble(a, avgHp())) [0, 1].forEach(function (i) { for (var j = 0; j < RunKeep.options(i).length; j++) { var v = a === 3 ? (i ? (run.food >= run.party.members.length * 5 + 8 ? 1 : -1) : 0) : a === 1 && i === 1 ? now + (avgHp() > 0.85 && run.pieces >= 3 ? 4 : -40) : trial(function () { return RunKeep.choose(i, j) ? 0 : null; }); if (!best || v > best.v) best = { v: v, i: i, j: j }; } });
  var out = best && RunKeep.choose(best.i, best.j); if (!out) { RunKeep.leave(); return; }
  if (out.battle) { doBattle(RunKeep.setup(), 'keep', L); if (!run.over) takeReward(); }
}
function baseScore(n, h, al) {
  if (n.type === 'keepsake') return keepAble(n.act, h) ? 85 : -200;
  if (n.type === 'boss') return h > 0.7 ? 60 : 20;
  var weak = run.act === 1 ? Math.max(0, 7 - run.done) * 8 : Math.max(0, 3 - run.done) * 8; // 막의 앞쪽에서는 강한 적을 미룬다
  if (n.piece) return n.piece === 'guard' ? (h > 0.85 ? 45 : h > 0.7 ? 10 : -60) - weak : h > 0.55 || (n.piece === 'lock' && run.keys) || run.gold >= 90 ? 45 : -10;
  if (!n.known) return 26;
  switch (n.type) {
    case 'rest': return run.food >= MAP_CONFIG.campFood + al ? (1 - h) * 120 - 15 : -50;
    case 'elite': return (h > 0.85 ? 45 : h > 0.7 ? 5 : -70) - weak;
    case 'battle': return 30 - (1 - h) * 40 - (h < 0.5 ? (0.5 - h) * 200 : 0);
    case 'treasure': return 40;
    case 'shop': return run.gold >= 250 ? 55 : run.gold >= 50 ? 38 : 8;
    default: return 32;
  }
}
function realRun(seed, saved) { // saved = 이 저장에서 이어서 (3~5막)
  if (saved) Run.read(saved); else Run.create(seed); aiRng = Rng.make(seed + 99);
  var L = { f: {}, c: {}, rooms: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, starve: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, town: {}, boss: {} }, where = null;
  for (var step = 0; step < 200 && !run.over; step++) {
    if (Run.inTown() && realStop) { run.over = 'stop'; break; }
    if (Run.inTown()) { L.ess1 = run.party.members.reduce(function (s, m) { return s + m.essences.length; }, 0); L.food1 = run.food; doTown(L); if (doors && run.act >= 3) gates.push([run.act, Run.write()]); continue; }
    if (run.pendingReward) { takeReward(); continue; }
    var ids = Run.explore(), a = run.act, id = ids.slice().sort(function (x, y) { return roomScore(Run.node(y)) - roomScore(Run.node(x)); })[0], n = Run.node(id);
    var hung = Run.walk(id);
    while (hung && hung.revisit && !run.over && !Run.caught()) {
      if (hung.hunger) L.starve[a]++;
      var story = run.map.returnStory;
      if (story && story.enemies) {
        if (story.evade && run.food >= ROAD_CONFIG.remnant.evadeFood && (avgHp() < 0.6 || run.food > 10)) Run.returnAction('evade');
        else {
          Run.returnAction('fight');
          doBattle(Run.battleSetup(run.inNode), 'remnant', L);
          if (run.over) { where = a + 'remnant'; break; }
          Run.takeReward();
        }
      } else if (story) {
        if (story.offer && (story.cost.food > 0 || story.cost.heal || run.food > 10)) Run.returnAction('accept');
        Run.returnAction('leave');
      }
      hung = Run.walk(id);
    }
    if (run.over && where === a + 'remnant') break;
    if (hung && hung.revisit) {
      if (hung.hunger) L.starve[a]++;
      if (run.over) { where = a + 'starve'; break; }
      continue;
    }
    if (n.chase) L.f[a + 'chase'] = L.f[a + 'chase'] || { n: 0, win: 0, t: 0, lost: 0, dead: 0, plays: 0 }; else L.rooms[a]++; if (hung && hung.hunger) L.starve[a]++;
    where = a + (n.chase ? 'chase' : n.type); if (run.over) { where = a + 'starve'; break; }
    if (n.type === 'boss') { L.boss[a] = Run.bossKey(a); L.bossHp = avgHp(); L.bossSize = run.party.members.length; if (doors) doors.push([a, Run.write()]); }
    if (n.type === 'battle' || n.type === 'elite' || n.type === 'boss') {
      for (var g = 0; g < 3 && !run.over && (g === 0 || (run.inNode === id && Run.node(id).grave === 1)); g++) { doBattle(Run.battleSetup(id), g ? 'battle' : n.chase ? 'chase' : n.type, L); if (!run.over) takeReward(); }
      if (!run.over && run.inNode === id && n.wearer) { L.hid = run.party.members.length; doBattle(Run.battleSetup(id), 'hidden', L); }
      if (!run.over && run.inNode === id && Run.node(id).chest) { Run.openChest(); takeReward(); }
    } else if (n.type === 'rest') Run.camp(run.food >= MAP_CONFIG.campFood && avgHp() < 0.95);
    else if (n.type === 'treasure') { Run.openChest(); if (run.tongs) Run.tongsRemove(); takeReward(); }
    else if (n.type === 'shop') { buyStuff(14); Run.leaveShop(); }
    else if (n.type === 'keepsake') doKeep(L, id);
    else if (n.type === 'event') doEvent(L);
    tidy();
    if (run.inNode && !run.over) throw new Error(n.type + ' 방이 끝나지 않음');
  }
  L.keep = (run.keep || []).slice(); L.ending = run.ending || null;
  L.end = run.over || 'stuck'; L.act = run.act; L.where = L.end === 'clear' || L.end === 'stop' ? null : where; L.size = run.party.members.length;
  return JSON.stringify(L);
}
// 정수의 세기: 보스방 앞 파티에 정수 1개를 더 주고 그 막 보스와 싸운다. { 키: [싸움, 승리, 턴, 0, 남은 체력 비율] } ("-" = 안 줌)
function essTest(list, keys) {
  var o = {};
  list.forEach(function (d) { keys.forEach(function (k) {
    Run.read(d[1]);
    if (GAME_RELICS[k]) { if (run.relics.indexOf(k) >= 0) return; run.relics.push(k); }
    var m = run.party.members.slice().sort(function (a, b) { return a.essences.length - b.essences.length; }).find(function (x) { return k === '-' || GAME_RELICS[k] || !Party.blockFor(x, k); }); if (!m) return;
    if (k !== '-' && !GAME_RELICS[k]) Party.equipNew(run.party, m.key, k);
    var max = run.party.members.reduce(function (s, x) { return s + x.maxHp; }, 0), st = fight(Run.battleSetup(run.inNode)), r = o[k] = o[k] || [0, 0, 0, 0, 0];
    r[0]++; r[1] += st.over === 'win' ? 1 : 0; r[2] += st.turn; r[4] += st.allies.reduce(function (s, u) { return s + Math.max(0, u.hp); }, 0) / max;
  }); });
  return JSON.stringify(o);
}
// 저장해 둔 보스방 앞 파티로 그 막의 보스마다 싸워 본다. { 보스: [싸움, 승리, 턴, 사망, 남은 체력 비율] }
function bossTest(list) {
  var o = {};
  list.forEach(function (d) { BOSS_POOL[d[0]].forEach(function (k) {
    Run.read(d[1]); run.bosses[d[0] - 1] = k;
    var max = run.party.members.reduce(function (s, m) { return s + m.maxHp; }, 0), st = fight(Run.battleSetup(run.inNode)), r = o[k] = o[k] || [0, 0, 0, 0, 0];
    r[0]++; r[1] += st.over === 'win' ? 1 : 0; r[2] += st.turn; r[3] += st.allies.filter(function (u) { return u.hp <= 0; }).length; r[4] += st.allies.reduce(function (s, u) { return s + Math.max(0, u.hp); }, 0) / max;
  }); });
  return JSON.stringify(o);
}`;

function play(N, seed) {
  const ev = load(); ev(AI); if (process.env.REAL_SET) ev(process.env.REAL_SET);
  if (process.env.DOORS) ev('doors = []');
  const out = [], errs = [];
  for (let i = 0; i < N; i++) { const s = seed + i * 7919; try { out.push(JSON.parse(ev(`realRun(${s})`))); } catch (e) { errs.push(s + ': ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 4).join(' | ')); } }
  return { out, errs, doors: process.env.DOORS ? JSON.parse(ev('JSON.stringify(doors)')) : [], gates: JSON.parse(ev('JSON.stringify(gates)')) };
}
function report(res, errs) {
  const N = res.length, pct = x => (100 * x).toFixed(1) + '%', avg = (l, f) => l.length ? l.reduce((s, r) => s + f(r), 0) / l.length : 0, o = [];
  const M = load()("MAP_CONFIG.acts"), A = Array.from({ length: M }, (_, i) => i + 1), at = a => res.filter(r => r.act >= a), past = a => a < M ? at(a + 1) : res.filter(r => r.end === 'clear');
  o.push(`판 ${N} · ` + A.map(a => `${a}막 돌파 ${pct(past(a).length / (at(a).length || 1))} (${past(a).length}/${at(a).length})`).join(' · ') + ` · 2막까지 ${pct(past(2).length / N)} · 3막까지 ${pct(past(3).length / N)} · 전체 ${pct(past(M).length / N)} · 오류 ${errs.length}`);
  o.push('방 수: ' + A.map(a => `${a}막 ${avg(past(a), r => r.rooms[a]).toFixed(1)}`).join(' · ') + ' · 굶주림: ' + A.map(a => `${a}막 ${pct(avg(at(a), r => r.starve[a] ? 1 : 0))}`).join(' · '));
  for (const a of A.slice(1)) { const T = res.filter(r => r.town && r.town[a]).map(r => r.town[a]), v = (i, d) => avg(T, t => t[i]).toFixed(d); o.push(`${a - 1}막 뒤 마을: ${v(0, 2)}명 → ${v(1, 2)}명 · 골드 ${v(2, 0)} → ${v(3, 0)} · 정수 ${v(4, 1)} · 식량 ${v(5, 1)} · 레벨 ${v(6, 1)}`); }
  for (const a of A) { const F = {}; for (const r of res) for (const [k, v] of Object.entries(r.f)) if (k[0] == a) { const f = F[k] || (F[k] = { n: 0, win: 0, t: 0, lost: 0, dead: 0, plays: 0 }); for (const x in v) f[x] += v[x]; }
    o.push(`${a}막 전투: ` + Object.entries(F).map(([k, f]) => `${k.slice(1)} ${f.n}회 승률 ${pct(f.win / f.n)}·${(f.t / f.n).toFixed(1)}턴·체력 -${pct(f.lost / f.n)}·사망 ${(f.dead / f.n).toFixed(2)}`).join(' / ')); }
  for (const a of A) { const B = {}; for (const r of res) if (r.boss[a]) { const b = B[r.boss[a]] || (B[r.boss[a]] = [0, 0]); b[0]++; if (a < M ? r.act > a : r.end === 'clear') b[1]++; } o.push(`${a}막 보스: ` + Object.entries(B).map(([k, b]) => `${k} ${b[1]}/${b[0]} ${pct(b[1] / b[0])}`).join(', ')); }
  if (res.some(r => r.keep && r.keep.length)) { const H = res.filter(r => r.hid); o.push('유품: ' + [1, 2, 3, 4].map(a => `${a}막 ${pct(past(a).filter(r => r.keep.includes(a)).length / (past(a).length || 1))}`).join(' · ') + ` · 숨은 보스 ${H.filter(r => r.ending === 'true').length}/${H.length} (` + [4, 3, 2, 1].map(k => { const x = H.filter(r => r.hid === k); return `${k}명 ${x.filter(r => r.ending === 'true').length}/${x.length}`; }).join(', ') + ')'); }
  const w = {}; for (const r of res) if (r.where) w[r.where] = (w[r.where] || 0) + 1; o.push('패배 위치: ' + Object.entries(w).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${pct(v / N)}`).join(', '));
  const K = {}; for (const r of res) for (const [k, v] of Object.entries(r.c)) { const c = K[k] || (K[k] = { n: 0, win: 0, t: 0, lost: 0, dead: 0 }); for (const x in v) c[x] += v[x]; }
  if (process.env.COMBO) for (const [k, c] of Object.entries(K).filter(x => x[1].n >= 5).sort((a, b) => b[1].lost / b[1].n - a[1].lost / a[1].n)) o.push(`  ${k.padEnd(40)} ${c.n}회 승률 ${pct(c.win / c.n)} ${(c.t / c.n).toFixed(1)}턴 체력 -${pct(c.lost / c.n)} 사망 ${(c.dead / c.n).toFixed(2)}`);
  return o.concat(errs.slice(0, 5)).join('\n');
}
// 여러 개로 동시에: 이 파일을 다시 부른다 (기기의 코어 수만큼, 최대 4)
const CPU = Math.max(1, Math.min(4, require('os').cpus().length));
function child(args, env) {
  return new Promise((ok, no) => {
    const p = require('child_process').spawn(process.execPath, [__filename, ...args.map(String)], { stdio: ['ignore', 'pipe', 'inherit'], env: Object.assign({}, process.env, env) }); let s = '';
    p.stdout.on('data', d => { s += d; }); p.on('close', () => { try { ok(JSON.parse(s)); } catch (e) { no(e); } });
  });
}
async function essMode(file, keys) {
  const L = await Promise.all(Array.from({ length: CPU }, (_, i) => child(['esspart', file, i, keys]))), sum = {};
  L.forEach(o => Object.entries(o).forEach(([k, v]) => { sum[k] = (sum[k] || [0, 0, 0, 0, 0]).map((x, i) => x + v[i]); }));
  Object.entries(sum).sort((a, b) => b[1][4] / b[1][0] - a[1][4] / a[1][0]).forEach(([k, v]) => console.log(`${k.padEnd(16)} ${v[0]}회 승률 ${(100 * v[1] / v[0]).toFixed(1)}% · ${(v[2] / v[0]).toFixed(1)}턴 · 남은 체력 ${(100 * v[4] / v[0]).toFixed(1)}%`));
}
async function bossMode(file, sets) {
  for (const set of sets.length ? sets : ['']) {
    const L = await Promise.all(Array.from({ length: CPU }, (_, i) => child(['bosspart', file, i], { REAL_SET: set }))), sum = {};
    L.forEach(o => Object.entries(o).forEach(([k, v]) => { sum[k] = (sum[k] || [0, 0, 0, 0, 0]).map((x, i) => x + v[i]); }));
    console.log('== ' + set + '\n' + Object.entries(sum).map(([k, v]) => `  ${k.padEnd(12)} ${v[0]}회 승률 ${(100 * v[1] / v[0]).toFixed(1)}% · ${(v[2] / v[0]).toFixed(1)}턴 · 사망 ${(v[3] / v[0]).toFixed(2)} · 남은 체력 ${(100 * v[4] / v[0]).toFixed(0)}%`).join('\n'));
  }
}
if (require.main === module) {
  const a = process.argv.slice(2);
  if (a[0] === 'act3part') { // 저장마다 3막을 이어서 한다. 되풀이마다 전투의 난수가 달라지게 run.seed를 바꾼다 (지도는 3막 첫 방에서 만들어진다)
    const ev = load(); ev(AI); if (process.env.REAL_SET) ev(process.env.REAL_SET); if (process.env.DOORS) ev('doors = []');
    const L = JSON.parse(require('fs').readFileSync(a[1], 'utf8')), out = [], errs = [];
    for (let k = 0; k < +a[3]; k++) L.forEach((t, i) => { if (i % CPU !== +a[2]) return; try { out.push(JSON.parse(ev(`realRun(${i * 97 + k * 13 + 5}, ${JSON.stringify(k ? t.replace(/"seed":(\d+)/, (m, n) => `"seed":${(+n + k * 7919) >>> 0}`) : t)})`))); } catch (e) { errs.push(i + ': ' + e.message); } });
    process.stdout.write(JSON.stringify({ out, errs, gates: JSON.parse(ev('JSON.stringify(gates)')), doors: JSON.parse(ev('JSON.stringify(doors || [])')) }));
  } else if (a[0] === 'act3') Promise.all(Array.from({ length: CPU }, (_, i) => child(['act3part', a[1], i, a[2] || 1]))).then(L => { if (process.env.DOORS) require('fs').writeFileSync(process.env.DOORS, JSON.stringify(L.flatMap(x => x.doors))); if (process.env.DOORS) [4, 5].forEach(k => { const g = L.flatMap(x => x.gates).filter(x => x[0] === k).map(x => x[1]); if (g.length) require('fs').writeFileSync(process.env.DOORS + '.act' + k, JSON.stringify(g)); }); console.log(report(L.flatMap(x => x.out), L.flatMap(x => x.errs)).split('\n').filter(l => !/^[12]막|마을/.test(l)).join('\n')); });
  else if (a[0] === 'boss') bossMode(a[1], a.slice(2));
  else if (a[0] === 'ess') essMode(a[1], a[2]);
  else if (a[0] === 'bosspart' || a[0] === 'esspart') {
    const ev = load(); ev(AI); if (process.env.REAL_SET) ev(process.env.REAL_SET);
    const doors = JSON.stringify(JSON.parse(require('fs').readFileSync(a[1], 'utf8')).filter((_, i) => i % CPU === +a[2]));
    process.stdout.write(ev(a[0] === 'bosspart' ? `bossTest(${doors})` : `essTest(${doors}, ['-'].concat(${JSON.stringify(a[3].split(','))}))`));
  } else if (a[2] === 'part') process.stdout.write(JSON.stringify(play(+a[0], +a[1])));
  else {
    const N = +a[0] || 100, seed = +a[1] || 1;
    Promise.all(Array.from({ length: CPU }, (_, i) => child([Math.floor(N / CPU) + (i < N % CPU ? 1 : 0), seed + i * 1000003, 'part']))).then(L => {
      if (process.env.DOORS) require('fs').writeFileSync(process.env.DOORS, JSON.stringify(L.flatMap(x => x.doors)));
      if (process.env.DOORS) [3, 4, 5].forEach(a => require('fs').writeFileSync(process.env.DOORS + '.act' + a, JSON.stringify(L.flatMap(x => x.gates).filter(g => g[0] === a).map(g => g[1]))));
      console.log(report(L.flatMap(x => x.out), L.flatMap(x => x.errs)));
    });
  }
}
module.exports = { play, report, AI };
