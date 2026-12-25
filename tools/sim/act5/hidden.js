// 숨은 보스 "왕을 입은 것" 흉내 (게임에 들어가지 않는다)
module.exports = String.raw`
function lg(st, k, n) { st.LOG = st.LOG || {}; st.LOG[k] = (st.LOG[k] || 0) + (n === undefined ? 1 : n); }
var H5 = Object.assign({ ash: .4, claw: .5, solo: .5, soloHung: .04, need: 3, hpn: [.42, .58, .75, 1], atn: [.42, .66, .82, 1], stay: 2, hung: .05, open: 30, share: .3, cap: .3, b0: .9, b1: .3, bmax: 1.8, aoe: .5, sh0: .03, sh1: .03, shmax: .12, shhit: .5, sk: .45, max: .75, claws: 2, nhung: 1, grow: .06, half: .6, shoeK: 2, pol: 'smart', letter: .2, rel: 'nstl', one: 1, aiIn: 60, aiOpen: 40, aiProg: 20 }, TUNE);
GAME_ENEMIES.m5h = { name: '왕을 입은 것', boss: true, hp: 100, atk: 10, def: 10, mag: 10, phases: [{ acts: [{ id: 'hact', name: '그것', w: 100, target: 'self', kind: 'attack', fx: [{ op: 'hid' }] }] }] };
function B(st) { return st.enemies.find(function (u) { return u.key === 'm5h' && u.hp > 0; }); }
function A(st) { return BattleState.living(st, 'ally'); }
function hp(st) { return A(st).reduce(function (s, u) { return s + u.hp; }, 0); }
var o8 = Fx.one;
function hit(st, u, t, k, mag) { if (t && t.hp > 0) { var hp0 = t.hp, sh0 = t.shield, ev = st.events.length; o8.call(Fx, st, { owner: u, targets: [t], kills: 0 }, mag ? { op: 'dmg', kind: 'mag', stat: 'mag', k: k } : { op: 'dmg', stat: 'atk', k: k }); var d = st.events.slice(ev).filter(function (e) { return e.type === 'damage' && e.unit === t.uid; }).reduce(function (s, e) { return s + e.amount; }, 0); (st.HITS = st.HITS || []).push([Math.round(k * 100) / 100, Math.round(d / t.maxHp * 100), hp0 / t.maxHp > .5 && t.hp <= 0 ? 1 : 0, mag ? 1 : 0, A(st).length]); } }
function all(st, u, k, mag) { A(st).forEach(function (t) { if (t.uid !== st.K.in) hit(st, u, t, k, mag); }); }
Fx.one = function (st, ctx, f) { if (f.op === 'hid') { act(st, ctx.owner); return; } return o8.call(Fx, st, ctx, f); };
function pick(st) { var K = st.K, L = A(st).filter(function (a) { return a.uid !== K.in; }), M = L.filter(function (a) { return a.uid !== K.last; }); if (M.length) L = M; L = L.slice().sort(function (p, q) { return (K.used[p.uid] || 0) - (K.used[q.uid] || 0) || p.pos - q.pos; }); return L.length ? L[0].uid : null; }
function draw(st, id) { var K = st.K, L = st.hand.concat(st.deck, st.discard).filter(function (c) { return c.owner === id && !c.temp && ['attack', 'defense', 'skill'].indexOf(Combat.data(c).type) >= 0; }); var c = L.length ? Rng.pick(st.rng, L) : null; if (!c) { return { t: 'attack', c: 0 }; } var d = Combat.data(c), dm = (d.fx || []).filter(function (f) { return f.op === 'dmg'; }), tg = d.target && d.target.type || d.target || ''; return { t: d.type, c: d.cost, m: dm.some(function (f) { return f.kind === 'mag'; }), a: /All/.test(String(tg)) }; }
function leave(st) { var K = st.K; if (K.in !== null) K.last = K.in; K.in = null; K.left = 0; K.card = null; }
function go(st, id) { var K = st.K; K.in = id; K.left = K.ph === 1 ? H5.stay : 1; K.mark = null; K.card = K.want; lg(st, '들어감' + K.ph); }
function resisted(st) { var K = st.K; return (K.used[K.mark] || 0) >= H5.need; }
function hungry(st, u, k) { u.hp = Math.max(1, u.hp - Math.floor(u.maxHp * k)); u.open = 1; lg(st, '굶주림'); }
function tryIn(st, u) { var K = st.K, a = BattleState.unitById(st, K.mark); if (K.mark === null) return false; if (!a || a.hp <= 0) { K.mark = null; return false; } if (K.shoe || resisted(st)) { lg(st, K.shoe ? '신발막음' : '버팀' + K.ph); K.last = K.mark; K.mark = null; hungry(st, u, H5.hung * (K.shoe ? H5.shoeK : 1)); return false; } go(st, K.mark); return true; }
function borrow(st, u, g) { var K = st.K, c = K.card || { t: 'attack', c: 0 }; lg(st, '빌림_' + c.t);
  if (c.t === 'attack') { var k = Math.min(H5.bmax, H5.b0 + H5.b1 * c.c / 10) * g; if (c.a) all(st, u, k * H5.aoe, c.m); else hit(st, u, Combat.aimAlly(st, u), k, c.m); }
  else if (c.t === 'defense') Combat.gainShield(st, u, Math.floor(u.maxHp * Math.min(H5.shmax, H5.sh0 + H5.sh1 * c.c / 10))), hit(st, u, Combat.aimAlly(st, u), H5.shhit * g);
  else { K.soot = 2; all(st, u, H5.sk * g, true); } }
function claw(st, u, g) { for (var i = 0; i < H5.claws; i++) hit(st, u, Combat.aimAlly(st, u), H5.claw * g); }
function act(st, u) { st.K.did = st.turn; var K = st.K, L = A(st), g = 1; if (!K.a0) K.a0 = u.atk; u.atk = u.mag = Math.round(K.a0 * H5.atn[L.length - 1]);
  if (K.ph === 2) { K.n = (K.n || 0) + 1; g = 1 + H5.grow * (K.n - 1); }
  if (K.tear) { K.tear = 0; if (K.in !== null && --K.left <= 0) leave(st); return; }
  if (L.length < 2) { K.mark = null; leave(st); if (st.turn === 1) hit(st, u, L[0], H5.ash, true); else claw(st, u, g); u.hp = Math.max(1, u.hp - Math.floor(u.maxHp * H5.soloHung)); if (K.shoe) hungry(st, u, H5.hung * H5.shoeK); lg(st, '혼자'); return; }
  if (K.ph === 1) {
    if (K.in !== null) { borrow(st, u, 1); if (--K.left <= 0) leave(st); else K.card = draw(st, K.in); }
    else if (K.mark === null) { all(st, u, H5.ash, true); K.soot = 1; mark(st); }
    else if (tryIn(st, u)) { borrow(st, u, 1); K.card = draw(st, K.in); } else claw(st, u, 1);
  } else { var did = 0; if (K.in !== null) { borrow(st, u, g); leave(st); did = 1; } var ok = tryIn(st, u); if (!did) { if (ok) { borrow(st, u, g); K.card = draw(st, K.in); } else claw(st, u, g); } mark(st); } }
function mark(st) { var K = st.K; K.mark = pick(st); K.want = K.mark === null ? null : draw(st, K.mark); }
function sane(st) { var K = st.K, u = B(st); if (!u) return; var v = K.in === null ? null : BattleState.unitById(st, K.in); if (K.in !== null && (!v || v.hp <= 0)) { leave(st); lg(st, '그릇죽음'); } if (K.in !== null && A(st).length < 2) { leave(st); } if (K.ph === 1 && u.hp <= u.maxHp * H5.half) { K.ph = 2; K.t1 = st.turn; K.h1 = hp(st); leave(st); K.mark = null; K.last = null; } }
var b0 = Combat.begin; Combat.begin = function (o) { ALLK = KNEXT; var st = b0.call(Combat, o); st.K = JSON.parse(JSON.stringify(KNEXT)); var u = B(st); u.maxHp = Math.round(u.maxHp * H5.hpn[A(st).length - 1]); u.hp = u.maxHp; return st; }; var ALLK = null;
var l0 = Combat.lay; Combat.lay = function (st, c, owner, tl, cost) { l0.call(Combat, st, c, owner, tl, cost); if (st.K) st.K.used[owner.uid] = (st.K.used[owner.uid] || 0) + 1; };
var cp = Combat.cannotPlay; Combat.cannotPlay = function (st, c) { if (st.K && st.K.in !== null && c.owner === st.K.in) return '빼앗긴 몸'; return cp.call(Combat, st, c); };
var am = Combat.aimable; Combat.aimable = function (st) { var L = am.call(Combat, st), F = st.K && st.K.in !== null ? L.filter(function (a) { return a.uid !== st.K.in; }) : L; return F.length ? F : L; };
var dm0 = Combat.damage; Combat.damage = function (st, src, t, n, kind, pierce, sm) { var K = st.K; if (!K || !t) return dm0.call(Combat, st, src, t, n, kind, pierce, sm);
  if (src && src.key === 'm5h' && t.side === 'ally' && H5.max) n = Math.min(n, Math.floor(t.maxHp * H5.max));
  if (t.key === 'm5h' && src && src.side === 'ally' && K.in !== null && t.hp > 0) { var v = BattleState.unitById(st, K.in), s = Math.min(Math.floor(n * H5.share), Math.floor(v.maxHp * H5.cap) - (K.sh || 0)); if (v.hp > 0 && s > 0) { n -= s; K.sh = (K.sh || 0) + s; lg(st, '나눔', s / v.maxHp); dm0.call(Combat, st, null, v, s, 'mag'); } }
  var r = dm0.call(Combat, st, src, t, n, kind, pierce, sm); sane(st); return r; };
var d0 = Mon.dmgPct; Mon.dmgPct = function (s, t) { var p = d0.apply(Mon, arguments); return p + (t && t.open ? H5.open : 0); };
var r0 = Combat.result; Combat.result = function (st) { if (st.K && !st.over) sane(st); return r0.call(Combat, st); };
var z0 = Frost.freezeHand; Frost.freezeHand = function (st) { z0.call(Frost, st); var K = st.K || ALLK; K.used = {}; K.sh = 0; K.shoe = 0; for (var i = 0, p = st.hand.filter(function (c) { return c.owner !== K.in; }); i < (K.soot || 0) && p.length; i++) { var c = Rng.pick(st.rng, p); p.splice(p.indexOf(c), 1); c.soot = st.turn; } K.soot = 0; if (st.K) { lg(st, '잠김', K.in !== null ? 1 : 0); if (K.mark !== null) lg(st, '표시손패', st.hand.filter(function (c) { return c.owner === K.mark; }).length), lg(st, '표시턴'); } };
var k0 = Frost.countLeft; Frost.countLeft = function (st) { k0.call(Frost, st); st.hand.slice().forEach(function (c) { if (c.soot === st.turn && !c.retain && !Combat.data(c).retain) { st.hand.splice(st.hand.indexOf(c), 1); st.exile.push(c); var o = BattleState.unitById(st, c.owner); if (o && o.hp > 1) o.hp = Math.max(1, o.hp - Math.floor(o.maxHp * .05)); lg(st, '재'); } }); };
var h1 = Host.allyTurnEnd; Host.allyTurnEnd = function (st) { h1.call(Host, st); st.enemies.forEach(function (u) { delete u.open; }); if (st.K) sane(st); };
// 유품: 부고 n, 신발 s, 눈물 t, 편지 l
function can(st, k) { var K = st.K; return H5.rel.indexOf(k) >= 0 && !K.gone[k] && !(H5.one && K.rT === st.turn); }
function use(st, k) { var K = st.K; K.gone[k] = st.turn; K.rT = st.turn; lg(st, '유품_' + k); }
function lowest(st) { return Math.min.apply(null, A(st).map(function (a) { return a.hp / a.maxHp; })); }
tryDeal = function (st) { var K = st.K, u = B(st), L = A(st); if (!u) return; var mx = 0, ef = 0; L.forEach(function (a) { mx += a.maxHp * H5.letter; ef += Math.min(a.maxHp * H5.letter, a.maxHp - a.hp); });
  if (H5.pol === 'dump') { if (can(st, 'n')) { use(st, 'n'); if (K.in !== null) { leave(st); hungry(st, u, H5.hung); } else u.open = 1; } else if (!can(st, 's') && !can(st, 't') && can(st, 'l')) { use(st, 'l'); L.forEach(function (a) { a.hp = Math.min(a.maxHp, a.hp + Math.floor(a.maxHp * H5.letter)); }); } return; }
  if (can(st, 'l') && (ef >= mx * .85 && lowest(st) < .5 || lowest(st) < .22)) { use(st, 'l'); L.forEach(function (a) { a.hp = Math.min(a.maxHp, a.hp + Math.floor(a.maxHp * H5.letter)); }); }
  if (can(st, 'n') && (K.in !== null && (K.ph === 2 || K.left === H5.stay) || L.length < 2)) { use(st, 'n'); if (K.in !== null) leave(st); hungry(st, u, H5.hung); } };
var e0 = Combat.endTurn; Combat.endTurn = function (st) { var K = st.K; if (K && st.phase === 'player' && !st.over && B(st)) { if (H5.pol === 'dump') { if (can(st, 's')) { use(st, 's'); K.shoe = 1; } else if (can(st, 't')) { use(st, 't'); K.tear = 1; } } else if (can(st, 's') && (K.mark !== null && !resisted(st) || A(st).length < 2)) { use(st, 's'); K.shoe = 1; } else if (can(st, 't') && (lowest(st) < .35 || K.ph === 2 && K.n >= 3)) { use(st, 't'); K.tear = 1; } } return e0.call(Combat, st); };
var le0 = lookEnd; lookEnd = function (c, seed) { autoPending(c); var K = c.K, pr = K && K.mark !== null ? Math.min(H5.need, K.used[K.mark] || 0) / H5.need * H5.aiProg : 0, v = le0(c, seed); if (!K || c.over) return v; return v + pr - (c.K.in !== null ? H5.aiIn * c.K.left : 0) + (B(c) && B(c).open ? H5.aiOpen : 0); };
var h2 = Host.enemyTurnEnd; Host.enemyTurnEnd = function (st) { h2.call(Host, st); var K = st.K; if (!K || !B(st)) return; if (K.did !== st.turn) { lg(st, '기절'); if (K.in !== null && --K.left <= 0) leave(st); } };
`;
