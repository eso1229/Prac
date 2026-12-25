// 전대 왕 흉내 (게임에 들어가지 않는다)
module.exports = String.raw`
function lg(st, k, n) { st.LOG = st.LOG || {}; st.LOG[k] = (st.LOG[k] || 0) + (n === undefined ? 1 : n); }
var T5 = Object.assign({ bell: .62, bury: 2.2, kept: .5, broke: 1.0, sin: .1, spare: .6, bind: .3, strike: 1.1, slash: .95, sweep: .35, stab: .6, crownCut: 50, crownHp: .11, back: .1, rit: .08, vess: .4, servHp: .06, serv: .09, p3a: .4, p3s: .8, grow: .12, broker: 1.15 }, TUNE);
var KACT = [{ id: 'kact', name: '왕', w: 100, target: 'self', kind: 'attack', fx: [{ op: 'king' }] }];
GAME_ENEMIES.m5king = { name: '왕', boss: true, hp: 100, atk: 10, def: 10, mag: 10, sinCard: 'sinCharge', phases: [{ acts: KACT }] };
GAME_ENEMIES.m5crown = { name: '왕관', summon: true, hp: 10, atk: 0, def: 0, mag: 0, acts: [] };
GAME_ENEMIES.m5serv = { name: '신하', summon: true, hp: 10, atk: 10, def: 0, mag: 0, acts: [{ id: 'bite', name: '물기', w: 100, target: 'ally', fx: [{ op: 'dmg', stat: 'atk', k: 1 }] }] };
function king(st) { return st.enemies.find(function (u) { return u.key === 'm5king' && u.hp > 0; }); }
function side(st, key) { return BattleState.living(st, 'enemy').filter(function (u) { return u.key === key; }); }
function A(st) { return BattleState.living(st, 'ally'); }
function hp(st) { return A(st).reduce(function (s, u) { return s + u.hp; }, 0); }
function hit(st, u, t, k, mag) { if (t && t.hp > 0) o8.call(Fx, st, { owner: u, targets: [t], kills: 0 }, mag ? { op: 'dmg', kind: 'mag', stat: 'mag', k: k } : { op: 'dmg', stat: 'atk', k: k }); }
function all(st, u, k, mag) { A(st).forEach(function (t) { hit(st, u, t, k, mag); }); }
var o8 = Fx.one;
Fx.one = function (st, ctx, f) { if (f.op === 'king') { kingAct(st, ctx.owner); return; } return o8.call(Fx, st, ctx, f); };
function drop(st, key) { side(st, key).forEach(function (x) { x.hp = 0; x.diedAt = st.eventSeq; }); Pos.fill(st, 'enemy'); }
function phase(st) { var u = king(st), K = st.K; if (!u) return; var r = u.hp / u.maxHp;
  if (K.ph === 1 && r <= .65) { K.ph = 2; K.t1 = st.turn; K.h1 = hp(st); K.s = 0; K.vow = null; K.aim = null; ['hand', 'deck', 'discard'].forEach(function (z) { st[z] = st[z].filter(function (c) { return c.id !== 'sinCharge'; }); }); A(st).forEach(function (a) { delete a.status.buried; delete a.status.oblivion; }); }
  if (K.ph === 2 && r <= .30) { K.ph = 3; K.t2 = st.turn; K.h2 = hp(st); K.s = 0; K.rit = null; K.mir = null; K.num = 0; K.owe = null; delete u.status.iceShell; drop(st, 'm5crown'); drop(st, 'm5serv'); A(st).forEach(function (a) { delete a.status.buried; }); } }
function add(st, u, key, h, atk) { var x = Mon.summon(st, u, key); if (!x) return null; x.hp = x.maxHp = Math.max(1, Math.floor(h)); x.atk = Math.round(atk || 0); return x; }
function kingAct(st, u) { var K = st.K, k, x;
  if (K.ph === 1) {
    if (K.s === 0) { all(st, u, T5.bind, true); if (K.b === 'choir' && K.a !== 'bell') A(st).slice(0, 1).forEach(function (t) { Status.apply(st, t, 'oblivion', K.a === 'bury' ? 1 : 2, u); }); }
    else if (K.s === 1) { hit(st, u, Combat.aimAlly(st, u), T5.strike); K.soot = 1;
      if (K.a === 'bury' && A(st).length) { var L = A(st); if (K.b === 'statue') K.aim = L.slice().sort(function (p, q) { return K.sun ? p.atk - q.atk > 0 ? -1 : 1 : q.mag - p.mag; })[0].uid; else if (K.b === 'choir') K.aim = L.slice().sort(function (p, q) { return (K.used[q.uid] || 0) - (K.used[p.uid] || 0); })[0].uid; else K.aim = Rng.pick(st.rng, L).uid; } }
    else if (K.a === 'bell') { all(st, u, T5.bell * (K.b === 'judge' ? 1 + T5.sin * Math.min(3, K.sins) : 1), K.b === 'statue' ? !K.sun : true); K.sins = 0; if (K.b === 'choir') A(st).slice(0, 1).forEach(function (t) { Status.apply(st, t, 'oblivion', 2, u); }); }
    else if (K.a === 'bury') { x = BattleState.unitById(st, K.aim); if (!x || x.hp <= 0) x = Combat.aimAlly(st, u); if (x) { hit(st, u, x, T5.bury * (K.b === 'judge' && !K.left ? T5.spare : 1)); if (x.hp > 0 && A(st).length > 1) Status.apply(st, x, 'buried', 1, u); } }
    else { lg(st, K.broke ? '서약깸' : '서약지킴'); all(st, u, K.broke ? T5.broke : T5.kept, true); }
  } else if (K.ph === 2) { var m = K.c === 'broker' ? T5.broker : 1;
    if (st.turn % 2) hit(st, u, Combat.aimAlly(st, u), T5.slash * m); else all(st, u, T5.sweep * m);
    if (K.s === 0) {
      if (K.d === 'standin' && !side(st, 'm5crown').length) { x = add(st, u, 'm5crown', u.maxHp * T5.crownHp); K.crownT = 2; if (x && K.c === 'colossus') x.status.iceShell = 3; }
      if (K.d === 'priest' && A(st).length > 1) { K.rit = { t: 2, v: Rng.pick(st.rng, A(st)).uid, sum: 0 }; }
      if (K.d === 'crowd') { for (k = side(st, 'm5serv').length; k < 2; k++) { x = add(st, u, 'm5serv', u.maxHp * T5.servHp, u.atk * T5.serv); if (x && K.c === 'colossus') x.status.iceShell = 1; } }
      if (K.c === 'colossus' && K.d !== 'standin') u.status.iceShell = K.d === 'crowd' ? 1 : 3;
    } else if (K.s === 1) K.soot = 1; else hit(st, u, Combat.aimAlly(st, u), T5.stab * m);
  } else { var g = 1 + T5.grow * (K.n3 = (K.n3 || 0) + 1); all(st, u, T5.p3a * g, true); hit(st, u, Combat.aimAlly(st, u), T5.p3s * g); }
}
var b0 = Combat.begin; Combat.begin = function (o) { KNEXT.used = {}; ALLK = KNEXT; var st = b0.call(Combat, o); st.K = JSON.parse(JSON.stringify(KNEXT)); st.enemies.forEach(function (u) { if (u.key === 'm5king') { u.pr = 4; u.seen = []; } }); st.K.h0 = hp(st); if (st.K.ph === 2) { var w = king(st); w.hp = Math.floor(w.maxHp * .65); st.K.t1 = 1; st.K.h1 = st.K.h0; } return st; };
var ALLK = null;
function kinds(d) { var p = 0, m = 0; (d.fx || []).forEach(function (f) { if (f.op === 'dmg') { if (f.kind === 'mag') m++; else p++; } }); return { p: p, m: m }; }
var l0 = Combat.lay; Combat.lay = function (st, c, owner, tl, cost) { l0.call(Combat, st, c, owner, tl, cost); var K = st.K; if (!K) return; K.used[owner.uid] = (K.used[owner.uid] || 0) + 1; K.mirOn = 0;
  if (K.vow) { var q = kinds(Combat.data(c)); if (K.vow === 'p' && q.p || K.vow === 'm' && q.m) K.vowN = (K.vowN || 0) + 1; if (K.vowN > 1) K.broke = 1; if (K.vow === 'five' && st.turnPlays > 5) K.broke = 1; }
  if (K.num && st.turnPlays === K.num) { K.mirOn = 1; K.mir = { o: owner.uid, n: 0, by: {} }; }
  tl.forEach(function (u) { if (u.side !== 'enemy' || u.hp <= 0 || u.knel || !u.pr) return; if (u.seen.indexOf(owner.uid) < 0) u.seen.push(owner.uid); if (u.seen.length >= Math.min(u.pr, A(st).length)) { u.knel = 2; u.seen = []; lg(st, '무릎' + K.ph); } }); };
var dm0 = Combat.damage; Combat.damage = function (st, src, t, n, kind, pierce, sm) { var r = dm0.call(Combat, st, src, t, n, kind, pierce, sm), K = st.K; if (!K || !t || t.side !== 'enemy') return r;
  if (t.key === 'm5king' && K.rit) { K.rit.sum += r * (K.c === 'lady' && K.mirOn ? 2 : 1); }
  if (K.mirOn && K.mir && src && src.side === 'ally' && !(K.d === 'standin' && t.key !== 'm5king')) { K.mir.by[t.uid] = (K.mir.by[t.uid] || 0) + r; K.mir.n = Math.max(K.mir.n, K.mir.by[t.uid]); }
  if (t.hp <= 0 && t.key === 'm5serv' && K.c === 'colossus' && king(st)) delete king(st).status.iceShell;
  return r; };
var d0 = Mon.dmgPct; Mon.dmgPct = function (s, t, f) { var p = d0.apply(Mon, arguments); if (!t) return p; if (t.knel) p += 40; if (t.key === 'm5king' && t.res) p -= (t.res === 'p') === !(f && f.kind === 'mag') ? 40 : 0; if (t.key === 'm5king' && t.crowned) p -= T5.crownCut; return p; };
function marks(st) { var u = king(st), K = st.K; if (!u) return; u.res = K.ph === 1 && K.b === 'statue' && !(K.a === 'bell' && K.s === 2) ? (K.sun ? 'p' : 'm') : null; u.crowned = side(st, 'm5crown').length ? 1 : 0; }
var r0 = Combat.result; Combat.result = function (st) { if (st.K && !st.over) { phase(st); marks(st); if (st.K.stop && st.K.ph > st.K.stop) { st.over = 'win'; st.phase = 'over'; return 'win'; } } return r0.call(Combat, st); };
var c0 = Status.canAct; Status.canAct = function (u) { return u.knel !== 2 && c0.call(Status, u); };
function deal(st) { var K = st.K; if (!K || K.ph !== 2 || K.c !== 'broker' || K.owe || K.took === st.turn) return null; if (K.d === 'standin') return side(st, 'm5crown').length ? 'c' : null; if (K.d === 'priest') return K.rit ? 'p' : null; return side(st, 'm5serv').length ? 's' : null; }
function take(st, k) { var K = st.K; K.took = st.turn; K.owe = { k: k, t: st.turn + (k === 'p' ? 3 : 2) }; if (k === 'c') drop(st, 'm5crown'); if (k === 'p') K.rit = null; if (k === 's') { var x = side(st, 'm5serv')[0]; x.hp = 0; Pos.fill(st, 'enemy'); } marks(st); }
tryDeal = function (st) { var k = deal(st); if (!k) return; var sd = Math.floor(Rng.next(aiSeed) * 1e9), x = copyOf(st); take(x, k); if (nextBest(x, sd) > nextBest(copyOf(st), sd)) { take(st, k); lg(st, '거래'); } };
var z0 = Frost.freezeHand; Frost.freezeHand = function (st) { z0.call(Frost, st); var K = st.K || ALLK, u = king(st); if (!K || !u) return; K.used = K.used || {}; K.used = {}; K.mir = null; K.mirOn = 0; K.vow = null; K.broke = 0; K.vowN = 0;
  if (K.owe && K.owe.t <= st.turn) { if (K.owe.k === 'c') Combat.gainShield(st, u, Math.floor(u.maxHp * T5.back)); if (K.owe.k === 'p') st.ap = Math.max(0, st.ap - 20); if (K.owe.k === 's') for (var i = 0; i < 1; i++) add(st, u, 'm5serv', u.maxHp * T5.servHp, u.atk * T5.serv); K.owe = null; }
  if (K.ph === 1) { if (K.b === 'judge' && (K.s === 1 || K.s === 2 && K.a !== 'bell')) for (var j = 0; j < 1; j++) st.hand.push({ uid: st.nextUid++, id: 'sinCharge', owner: Rng.pick(st.rng, A(st)).uid, sin: u.uid }); if (K.b === 'judge' && K.a === 'bell' && K.s === 2) st.hand.push({ uid: st.nextUid++, id: 'sinCharge', owner: Rng.pick(st.rng, A(st)).uid, sin: u.uid });
    if (K.a === 'bride' && K.s === 2) K.vow = K.b === 'statue' ? (K.sun ? 'p' : 'm') : K.b === 'judge' ? 'sin' : 'five'; }
  K.num = K.ph === 2 && K.c === 'lady' && (K.d !== 'crowd' || side(st, 'm5serv').length) ? Rng.pick(st.rng, [2, 3, 3, 4]) : 0;
  if (K.soot) { K.soot = 0; var c = Rng.pick(st.rng, st.hand); if (c) c.soot = st.turn; } };
var k0 = Frost.countLeft; Frost.countLeft = function (st) { k0.call(Frost, st); var K = st.K; if (!K) return; var n = st.hand.filter(function (c) { return c.id === 'sinCharge'; }).length; K.left = n; K.sins += n; if (K.vow === 'sin' && n) K.broke = 1; st.hand = st.hand.filter(function (c) { return c.id !== 'sinCharge'; });
  st.hand.slice().forEach(function (c) { if (c.soot === st.turn && !c.retain && !Combat.data(c).retain) { st.hand.splice(st.hand.indexOf(c), 1); st.exile.push(c); var o = BattleState.unitById(st, c.owner); if (o && o.hp > 1) o.hp = Math.max(1, o.hp - Math.floor(o.maxHp * .05)); lg(st, '재'); } }); };
var h1 = Host.allyTurnEnd; Host.allyTurnEnd = function (st) { h1.call(Host, st); var K = st.K; if (!K) return; st.enemies.forEach(function (u) { if (u.knel === 1) delete u.knel; });
  var u = king(st); if (!u) return; phase(st); marks(st); if (K.ph !== 2) return;
  if (K.mir && K.mir.n > 0) { var o = BattleState.unitById(st, K.mir.o); if (o && o.hp > 0) { var v = Math.min(K.mir.n, Math.floor(o.maxHp * .4)); lg(st, '비침', v); dm0.call(Combat, st, u, o, v, 'mag'); } } K.mir = null; K.mirOn = 0;
  if (K.rit) { var br = K.c === 'colossus' ? !(u.status.iceShell > 0) : K.rit.sum >= u.maxHp * T5.rit; if (br) { K.rit = null; lg(st, '의식끊음'); } } };
var h2 = Host.enemyTurnEnd; Host.enemyTurnEnd = function (st) { h2.call(Host, st); var K = st.K; if (!K) return; st.enemies.forEach(function (u) { if (u.knel === 2) u.knel = 1; }); K.sun = K.sun ? 0 : 1; 
  if (K.ph === 2) { if (K.crownT && side(st, 'm5crown').length && --K.crownT <= 0) drop(st, 'm5crown');
    if (K.rit && --K.rit.t <= 0) { var v = BattleState.unitById(st, K.rit.v), L = A(st).filter(function (a) { return a !== v; }); lg(st, '의식끝'); if (v && v.hp > 0 && L.length) { var t = Rng.pick(st.rng, L); dm0.call(Combat, st, king(st), t, Math.floor(t.maxHp * T5.vess), 'phys'); Status.apply(st, v, 'buried', 1, king(st)); } K.rit = null; } }
  K.s = (K.s + 1) % 3; marks(st); };
`;
