// 전투 시뮬레이터 (규칙: GAME_DESIGN.md 2장, status.md). 게임 코드가 아니다.
'use strict';
const { R, E, ESS } = require('./data');
const B2 = require('./boss2');
const X = require('./extra');

const DEBUFF = new Set(['duel', 'weak', 'burn', 'poison', 'stun', 'exh', 'frac', 'freeze', 'brand', 'decay', 'res', 'buried', 'shock']);
const PBUFF = ['enrage', 'regen', 'taunt', 'counter', 'ward'];
const LONGER = new Set(['taunt', 'stun', 'buried', 'oil', 'duel']);

function rnd(B) { return B.rng(); }
function pickW(B, list) { // [[x, w], ...]
  let s = 0; for (const [, w] of list) s += w;
  let r = rnd(B) * s;
  for (const [x, w] of list) { r -= w; if (r < 0) return x; }
  return list[list.length - 1][0];
}

// ───── 유닛 ─────
function makeEnemy(key, hpMul, atkMul) {
  const d = E[key]; const am = atkMul || 1;
  const hp = Math.floor(d.hp * (hpMul || 1));
  return { side: 'e', key, d, name: d.n, maxhp: hp, hp, atk: Math.round(d.atk * am), def: d.def, mag: Math.round(d.mag * am), shield: 0,
    st: {}, fresh: new Set(), size: d.size || 1, alive: true, intent: null, timer: d.coffin ? 3 : 0 };
}
const pl = B => B.p.filter(u => u.alive);
const en = B => B.e.filter(u => u.alive);

function addSt(B, u, name, val, src) {
  if (!u.alive || val <= 0) return;
  if (DEBUFF.has(name) && u.st.ward) return;
  val = X.stIn(B, u, name, val, src); if (val <= 0) return;
  if (name === 'stun' && u.stunImm) return; // 보스 기절 내성 (bosses.md)
  if (src && src.tr && src.tr.buffDur && u.side === 'p' && PBUFF.includes(name)) val += src.tr.buffDur;
  if (name === 'regen' && src && src.tr && src.tr.regenK) u.regenK = Math.max(u.regenK || 0.05, src.tr.regenK);
  if (name === 'freeze' && src && src.tr && src.tr.freezeHold) u.freezeHold = true;
  if (u.side === 'e' && ['exh', 'frac', 'buried'].includes(name)) return;
  if (src && src.tr && src.tr.curseTurns && (name === 'weak' || name === 'decay')) val += src.tr.curseTurns;
  if (src && src.tr && src.tr.poisonUp && name === 'poison') val += src.tr.poisonUp;
  const cur = u.st[name] || 0;
  if (name === 'freeze') {
    const v = Math.min(5, cur + val);
    if (v >= 5) { u.st.freeze = 0; addSt(B, u, 'stun', 1); lose(B, u, Math.floor(u.maxhp * 0.05), null); return; }
    u.st.freeze = v;
  } else if (name === 'shock') {
    const v = Math.min(5, cur + val);
    if (v >= 5) { u.st.shock = 0; delete u.st.shock; addSt(B, u, 'stun', 2); return; }
    u.st.shock = v;
  } else if (name === 'res') u.st.res = Math.min(5, cur + val);
  else if (name === 'veil') u.st.veil = Math.min(u.side === 'p' ? 3 : 6, cur + val);
  else if (LONGER.has(name)) u.st[name] = Math.max(cur, val);
  else u.st[name] = cur + val;
  if (name === 'burn' && src && src.tr && src.tr.burnBonus) u.st.burnB = Math.max(u.st.burnB || 0, src.tr.burnBonus);
  if (!B.phase || (B.phase === 'p') === (u.side === 'p')) u.fresh.add(name); // 자기 턴에 걸린 것만 그 턴 끝에 줄지 않는다
  X.stAfter(B, u, name);
}

function tick(u) {
  const hadStun = !!u.st.stun; if (u.stunImm) u.stunImm--;
  for (const k of Object.keys(u.st)) {
    if (['poison', 'veil', 'burnB'].includes(k)) continue;
    if (u.fresh.has(k)) continue;
    if (k === 'freeze' && u.freezeHold) { u.freezeHold = false; continue; }
    u.st[k] -= 1;
    if (u.st[k] <= 0) delete u.st[k];
  }
  if (!u.st.burn) delete u.st.burnB;
  if (hadStun && !u.st.stun && u.d && u.d.boss) u.stunImm = 2;
  u.fresh.clear();
}

// 위치: 적은 크기(칸 수)를 센다
function positions(B, side) {
  const out = []; let p = 1;
  for (const u of (side === 'e' ? en(B) : pl(B))) { const s = u.size || 1; out.push([u, p, p + s - 1]); p += s; }
  return out;
}
function inPos(B, side, set) { return positions(B, side).filter(([, a, b]) => set.some(x => x >= a && x <= b)).map(x => x[0]); }
function swapNeighbor(B, u, dir) { // dir +1 뒤로, -1 앞으로
  const arr = u.side === 'e' ? B.e : B.p;
  const alive = arr.filter(x => x.alive);
  const i = alive.indexOf(u), j = i + dir;
  if (i < 0 || j < 0 || j >= alive.length) return;
  if (u.d && u.d.noMove) return; if (alive[j].d && alive[j].d.noMove) return;
  const ai = arr.indexOf(u), aj = arr.indexOf(alive[j]);
  [arr[ai], arr[aj]] = [arr[aj], arr[ai]];
}

// ───── 피해 ─────
function dmgMod(B, src, tgt, type, extra) {
  let m = extra || 0;
  if (src) {
    if (src.st.weak) m -= 25; if (src.st.enrage) m += 25; if ((src.st.freeze || 0) >= 4) m -= 25;
    const lowT = tgt.hp <= tgt.maxhp * (src.tr && src.tr.execute ? 0.4 : 0.3); // 처형인의 정수: 40%
    if (src.d && src.d.execute && lowT) m += 50;
    if (src.d && src.d.zeal) m += 15 * Math.min(3, Math.floor((1 - src.hp / src.maxhp) / 0.25));
    if (src.d && src.d.bond && tgt.st.duel) m += 25;
    if (src.tr) {
      if (src.tr.execute && lowT) m += 50;
      if (src.tr.lowHp && src.hp <= src.maxhp * 0.5) m += 30;
      if (src.tr.vsBurn && tgt.st.burn) m += 20;
    }
  }
  m += B2.mod(B, src, tgt);
  m += X.mod(B, src, tgt, type);
  if (tgt.st.brand) m += 25;
  if ((tgt.st.shock || 0) >= 4) m += 25;
  if (type === 'mag' && tgt.st.res) m += 6 * tgt.st.res;
  if (tgt.st.veil) m -= 10 * tgt.st.veil;
  if (tgt.st.oil) m -= 20;
  if (tgt.d && tgt.d.bond && en(B).some(x => x !== tgt && x.alive)) m -= 30;
  if (type === 'phys' && tgt.d && tgt.d.physRes) m -= 50;
  if (type === 'phys' && tgt.tr && tgt.tr.physTaken) m += tgt.tr.physTaken * 100;
  if (tgt.d && tgt.d.necro && en(B).some(x => x.d.summon && x.alive)) m -= 20;
  return Math.max(0, 1 + m / 100);
}
function calc(B, src, tgt, base, type, extra) { return Math.floor(base * dmgMod(B, src, tgt, type, extra)); }

// 체력 손실 (방어막 무시)
function lose(B, u, n, src) {
  if (!u.alive || n <= 0) return 0;
  u.hp -= n; const lost = n + Math.min(0, u.hp);
  if (u.side === 'e') B.stat.dealt += lost; else B.stat.taken += lost;
  if (u.hp <= 0) die(B, u, src);
  return lost;
}

// 공격 한 번: 반환 = 깎인 체력
function hit(B, src, tgt, base, type, o) {
  o = o || {};
  if (!tgt.alive) return 0;
  B.curAll = !o.single;
  let n = o.raw ? base : calc(B, src, tgt, base, type, o.extra);
  if (tgt.side === 'e') {
    if (o.single && tgt.d.dodge && !tgt.dodged) { tgt.dodged = true; n = Math.floor(n / 2); }
    if (o.single && !o.guarded) {
      const al = en(B); const i = al.indexOf(tgt);
      const g = i > 0 ? al[i - 1] : null;
      if (g && g.d.guard && g.alive) { const half = Math.floor(n / 2); n -= half; hit(B, src, g, half, type, { raw: true, guarded: true, noCounter: true }); }
    }
    const cap = tgt.d.cap ? (tgt.capLow ? 8 : tgt.d.cap) : 0; if (cap) n = Math.min(n, cap);
  }
  if (tgt.side === 'p' && o.single && !o.guarded && !o.raw) {
    const ps = pl(B), fr = ps[ps.indexOf(tgt) - 1];
    if (fr && fr.tr.guardBack) { const part = Math.floor(n * fr.tr.guardBack); n -= part; hit(B, src, fr, part, type, { raw: true, guarded: true, noCounter: true }); }
    if (tgt.tr.firstHalf && !tgt.halfUsed) { tgt.halfUsed = true; n = Math.floor(n * 0.3); } // 질풍: -70%
  }
  if (o.single && tgt.side === 'p' && tgt.minion > 0 && !o.trueDmg) {
    const block = Math.min(n, Math.floor(tgt.mag * 1.5)); n -= block; tgt.minion--; if (tgt.tr.minionDraw) draw(B, 1);
  }
  const hadShield = tgt.shield > 0;
  if (!o.trueDmg) { const pc = X.beforeShield(B, src, tgt, n, o); const s = Math.min(tgt.shield, n - pc); tgt.shield -= s; n -= s; }
  if (tgt.side === 'e' && tgt.d.lich && en(B).some(x => x.key === 'reliq')) n = Math.min(n, tgt.hp - 1);
  if (tgt.side === 'p' && tgt.tr.hitCap && src) n = Math.min(n, Math.floor(tgt.maxhp * tgt.tr.hitCap));
  const idx = tgt.side === 'e' ? en(B).indexOf(tgt) : -1;
  const lost = lose(B, tgt, n, src);
  if (!o.noOver && idx >= 0) X.overkill(B, src, tgt, idx, n - lost, type);
  if (tgt.side === 'e' && tgt.d.boss === 'bell' && B.phase === 'p') B.bell.dealt += lost;
  if (o.single && !o.noCounter && tgt.st.counter && src && src.alive) {
    const x2 = tgt.tr && tgt.tr.counterX2 && tgt.shield > 0 ? 2 : 1;
    hit(B, tgt, src, tgt.atk * 0.5 * x2 * X.counterMul(tgt), 'phys', { noCounter: true });
  }
  if (!o.noCounter) X.afterHit(B, src, tgt, o, hadShield);
  return lost;
}

function gainShield(B, u, n) { if (!u.alive || (u.d && u.d.noShield)) return; if (u.st.decay) n = Math.floor(n * 0.7); u.shield += Math.floor(n); }
function heal(B, u, n) { if (!u.alive) return 0; if (u.side === 'p') n = X.healIn(B, u, n); const h = Math.min(Math.floor(n), u.maxhp - u.hp); u.hp += h; if (u.side === 'p') { B.stat.healed += h; X.healAfter(B, u, Math.floor(n), h); } return h; }

function die(B, u, src) {
  if (u.d && u.d.undying && !u.usedUndying) { u.usedUndying = true; u.hp = 1; u.shield += u.def * 2; return; }
  if (u.side === 'p' && X.playerSave(B, u)) return;
  u.alive = false; u.hp = 0; u.shield = 0;
  if (u.side === 'e') {
    B.fallen.push(u);
    if (u.d.deathPoison) for (const p of pl(B)) addSt(B, p, 'poison', u.d.deathPoison);
    if (u.d.necro) for (const x of en(B)) if (x.d.summon && !x.d.coffin) { x.alive = false; x.hp = 0; }
    if (u.d.lich) for (const x of en(B)) if (x.key === 'reliq') { x.alive = false; x.hp = 0; }
    if (src && src.side === 'p') {
      B.killsThisTurn++;
      if (src.tr.killHeal) heal(B, src, src.tr.killHeal);
      if (src.tr.killGold) B.stat.gold = (B.stat.gold || 0) + src.tr.killGold;
      if (B.curKillAp) B.ap = Math.min(B.apMax, B.ap + B.curKillAp);
    }
  } else {
    B.stat.deaths++;
    const gone = c => c.owner === u;
    B.hand = B.hand.filter(c => !gone(c)); B.deck = B.deck.filter(c => !gone(c)); B.disc = B.disc.filter(c => !gone(c));
  }
  X.onDeath(B, u, src);
}

function draw(B, n, start) { // start = 턴 시작 뽑기 (뽑힘 효과가 발동하지 않는다)
  for (let i = 0; i < n; i++) {
    if (B.hand.length >= R.handMax) return;
    if (!B.deck.length) { B.deck = shuffle(B, B.disc); B.disc = []; if (!B.deck.length) return; X.onReshuffle(B); }
    const c = B.deck.pop(); B.hand.push(c);
    if (!start && c.fx.drawnAp) { B.ap = Math.min(B.apMax, B.ap + c.fx.drawnAp); B.stat.drawnAp = (B.stat.drawnAp || 0) + c.fx.drawnAp; } // 뽑힘: 카드 효과로 뽑히면 행동력
  }
}
function shuffle(B, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(B) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ───── 적의 대상 고르기 ─────
function biasPick(B, cands) {
  const alive = pl(B); const w = R.bias[alive.length] || [100];
  const list = cands.map(u => [u, w[alive.indexOf(u)] || 1]);
  return pickW(B, list);
}
function singleTarget(B, u, mode) {
  let c = pl(B).filter(p => !p.st.buried); if (!c.length) c = pl(B);
  if (!c.length) return null;
  const t = c.filter(p => p.st.taunt); if (t.length) return t[0];
  if (u.d && u.d.gap && !mode) { const m = Math.min(...c.map(p => p.shield)); const lc = c.filter(p => p.shield === m); return lc.length === 1 ? lc[0] : biasPick(B, lc); }
  if (u.d && u.d.buffSeek && !mode) { const bf = c.filter(p => ['enrage', 'regen', 'taunt', 'counter', 'ward'].some(k => p.st[k])); if (bf.length) return biasPick(B, bf); }
  if (mode === 'highest') return c.slice().sort((a, b) => b.hp - a.hp)[0];
  if (mode === 'lowest' || (u.d && u.d.lowest)) return c.slice().sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0];
  if (mode === 'front') return c[0];
  if (mode === 'last') return c[c.length - 1];
  return biasPick(B, c);
}
function lowestEnemy(B) { return en(B).filter(x => !x.d.coffin).sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0]; }
function enemySpace(B) { return 4 - en(B).reduce((s, x) => s + x.size, 0); }

// ───── 적 행동 정하기 ─────
function chooseIntent(B, u) {
  const d = u.d;
  if (u.forced) { u.intent = u.forced; u.forced = null; return; }
  if (B2.intent(B, u)) return;
  if (d.boss === 'bell') {
    const b = B.bell;
    if (b.count >= b.thr) { u.intent = { a: 'funeral' }; return; }
    u.intent = { a: pickW(B, b.phase === 1 ? [['strike', 35], ['ring', 30], ['echo', 20], ['pull', 15]] : [['strike2', 30], ['ring2', 35], ['pull2', 15], ['callbone', 20]]) };
    if (u.intent.a === 'echo') u.intent.t = singleTarget(B, u);
    return;
  }
  if (d.boss === 'digger') {
    const g = B.dig;
    if (g.grave !== null) { u.intent = { a: 'burial' }; return; }
    let a = pickW(B, g.phase === 1 ? [['grave', 30], ['shovel', 35], ['coffin', 20], ['dirt', 15]] : [['grave', 25], ['slam', 35], ['cover', 20], ['coffin2', 20]]);
    if (a === 'grave') { const t = singleTarget(B, u); g.grave = t ? pl(B).indexOf(t) : 0; }
    u.intent = { a }; return;
  }
  if (d.boss === 'bride') {
    const br = B.bride;
    const list = br.phase === 1 ? [['kiss', 35], ['bouquet', 25], ['veilup', 20], ['guests', 20]]
      : br.phase === 2 ? [['kiss', 30], ['betray', 25], ['bouquet', 20], ['veilup', 25]] : [['kiss', 40], ['bouquet', 30], ['betray', 30]];
    u.intent = { a: pickW(B, list) };
    if (br.phase === 3) u.intent.a2 = pickW(B, list.filter(x => x[0] !== u.intent.a));
    return;
  }
  u.intent = { a: pickW(B, d.acts) };
  if (u.intent.a === 'charge') { u.intent.t = singleTarget(B, u); }
  if (u.intent.a === 'sentence') { u.intent.t = singleTarget(B, u, 'lowest'); }
}

// AI가 보는 예상 피해: [{t: 유닛|'rand'|'all', n}]
function estimate(B, u) {
  const I = u.intent; if (!I || u.st.stun) return [];
  const A = u.atk, M = u.mag, out = [];
  const P = (k, n) => out.push({ t: k, n: n });
  const sm = (base, type) => { const t = pl(B)[0]; return t ? calc(B, u, t, base, type) : 0; };
  const acts = [I.a]; if (I.a2) acts.push(I.a2);
  for (const a of acts) switch (a) {
    case 'bash': case 'spear': P(pl(B)[0], sm(A * (a === 'spear' ? 1.3 : 1.0), 'phys')); break;
    case 'crush': P('rand', sm(A * 1.2, 'phys')); break;
    case 'claw': P(singleTarget(B, u, 'lowest'), sm(A * 0.6, 'phys') * 2); break;
    case 'bite': P(singleTarget(B, u, 'lowest'), sm(A, 'phys')); break;
    case 'pound': case 'shoot': case 'axe': case 'scratch': P(u.d.lowest ? singleTarget(B, u, 'lowest') : 'rand', sm(A, 'phys')); break;
    case 'smash': P(I.t, sm(A * 2, 'phys')); break;
    case 'behead': P(I.t, calc(B, u, I.t, A * 2, 'phys')); break;
    case 'firearrow': P('rand', sm(A * 0.5, 'phys') + 3); break;
    case 'volley': P('all', sm(A * 0.5, 'phys')); break;
    case 'chill': P('rand', sm(M * 0.8, 'mag')); break;
    case 'scream': P('all', sm(M * 0.4, 'mag')); break;
    case 'wither': case 'transfer': P('rand', sm(M * 0.5, 'mag')); break;
    case 'chain': P(pl(B)[pl(B).length - 1], sm(A * 0.6, 'phys')); break;
    case 'drain': P('rand', sm(M, 'mag')); break;
    case 'blast': P('all', sm(M * 0.8, 'mag')); break;
    case 'strike': P('rand', sm(A * 1.2, 'phys')); break;
    case 'strike2': P('rand', sm(A * 1.5, 'phys')); break;
    case 'ring': P('all', sm(M * 0.5, 'mag')); break;
    case 'ring2': P('all', sm(M * 0.7, 'mag')); break;
    case 'echo': P(I.t, sm(M * 0.5, 'mag')); break;
    case 'funeral': for (const p of pl(B)) P(p, calc(B, u, p, M * 1.3 + (p.st.res || 0) * 3, 'mag')); break;
    case 'burial': { const t = pl(B)[B.dig.grave]; if (t) P(t, calc(B, u, t, A * 1.8, 'phys')); break; }
    case 'shovel': P('rand', sm(A * 1.2, 'phys')); break;
    case 'slam': P(pl(B)[0], sm(A * 1.6, 'phys')); break;
    case 'kiss': P('rand', sm(M * 1.2, 'mag') + 3); break;
    case 'bouquet': P('all', sm(M * 0.6, 'mag')); break;
    case 'betray': P('rand', sm(M * 1.8, 'mag')); break;
    case 'cleave': P('rand', sm(A * 1.2, 'phys')); break;
    case 'march': P(pl(B)[0], sm(A * 0.8, 'phys')); break;
    case 'press': P(pl(B)[0], sm(A * 1.3, 'phys')); break;
    case 'shards': P('all', sm(A * 0.5, 'phys')); break;
    case 'thrust': P('rand', sm(A * 1.1, 'phys') * 1.4); break;
    case 'javelin': P(pl(B)[pl(B).length - 1], sm(A * 0.9, 'phys')); break;
    case 'trip': P(pl(B)[0], sm(A * 0.6, 'phys')); break;
    case 'frenzy3': P('all', sm(A * 0.5, 'phys') * 3 / Math.max(1, pl(B).length)); break;
    case 'bloodstrike': P('rand', sm(A * 1.4, 'phys')); break;
    case 'requiem': P('all', sm(M * 0.5, 'mag')); break;
    case 'highnote': P(pl(B)[pl(B).length - 1], sm(M, 'mag')); break;
    case 'bolt': P(singleTarget(B, u), sm(A * 1.1, 'phys')); break;
    case 'apbolt': P(singleTarget(B, u), sm(A * 0.9, 'phys')); break;
    case 'accuse': P('rand', sm(M * 0.4, 'mag')); break;
    case 'confess': P('rand', sm(M * 0.6, 'mag')); break;
    case 'charge2': { const ps = pl(B); for (const p of ps.slice(0, 2)) P(p, calc(B, u, p, A, 'phys')); break; }
    case 'lance': P('rand', sm(A, 'phys')); break;
    case 'trample': pl(B).forEach((p, i) => P(p, calc(B, u, p, A * [1, 0.8, 0.6, 0.4][i], 'phys'))); break;
    case 'excomm': P('rand', sm(M * 0.8, 'mag')); break;
    default: B2.est(B, u, a, P, sm);
  }
  return out;
}

// ───── 적 행동 실행 ─────
function act(B, u, a) {
  const I = u.intent, A = u.atk, M = u.mag;
  const one = mode => singleTarget(B, u, mode);
  const atk1 = (t, base, type) => t && hit(B, u, t, base, type, { single: true });
  const all = (base, type) => { for (const p of pl(B)) hit(B, u, p, base, type); };
  switch (a) {
    case 'shield': gainShield(B, u, u.def * 1.5); break;
    case 'bash': { const t = pl(B)[0]; atk1(t, A, 'phys'); if (t && t.alive && !t.st.buried) swapNeighbor(B, t, 1); break; }
    case 'shout': if (u.st.taunt) gainShield(B, u, u.def * 1.5); else addSt(B, u, 'taunt', 2); break;
    case 'crush': atk1(one(), A * 1.2, 'phys'); break;
    case 'breath': for (const p of pl(B)) addSt(B, p, 'poison', Math.floor(M * 0.1)); break;
    case 'swell': addSt(B, u, 'regen', 2); break;
    case 'claw': { const t = one('lowest'); atk1(t, A * 0.6, 'phys'); if (t) atk1(t, A * 0.6, 'phys'); break; }
    case 'bite': { const t = one('lowest'); const l = atk1(t, A, 'phys'); heal(B, u, l * 0.5); break; }
    case 'frenzy': addSt(B, u, 'enrage', 2); break;
    case 'pound': { const t = one(); atk1(t, A, 'phys'); if (t) addSt(B, t, 'frac', 1); break; }
    case 'charge': gainShield(B, u, u.def); u.forced = { a: 'smash', t: I.t }; break;
    case 'smash': { let t = I.t; if (!t || !t.alive || t.st.buried) t = one(); atk1(t, A * 2, 'phys'); break; }
    case 'shoot': atk1(one(), A, 'phys'); break;
    case 'firearrow': { const t = one(); atk1(t, A * 0.5, 'phys'); if (t) addSt(B, t, 'burn', 3); break; }
    case 'volley': all(A * 0.5, 'phys'); break;
    case 'chill': atk1(one(), M * 0.8, 'mag'); break;
    case 'sob': { const t = one(); if (t) addSt(B, t, 'exh', 1); break; }
    case 'scream': all(M * 0.4, 'mag'); break;
    case 'bless': { const t = lowestEnemy(B); if (t) { gainShield(B, t, M * 1.2); addSt(B, t, 'regen', 2); } break; }
    case 'prayer': for (const x of en(B)) addSt(B, x, 'enrage', 2); break;
    case 'revive': {
      const f = B.fallen.filter(x => !x.d.summon && !x.d.boss);
      if (!u.revived && f.length && enemySpace(B) >= 1) { u.revived = true; revive(B, f[f.length - 1], 0.4); }
      else atk1(one(), A, 'phys');
      break;
    }
    case 'wither': { const t = one(); atk1(t, M * 0.5, 'mag'); if (t) addSt(B, t, 'weak', 1); break; }
    case 'decay': for (const p of pl(B)) addSt(B, p, 'decay', 1); break;
    case 'transfer': {
      const pool = [];
      for (const x of en(B)) for (const k of Object.keys(x.st)) if (DEBUFF.has(k)) { pool.push([k, x.st[k]]); delete x.st[k]; }
      if (!pool.length) { act(B, u, 'wither'); break; }
      const [k, v] = pool[Math.floor(rnd(B) * pool.length)]; const t = one(); if (t) addSt(B, t, k, v);
      break;
    }
    case 'wall': for (const x of en(B)) gainShield(B, x, u.def * 0.8); break;
    case 'spear': { const t = pl(B)[0]; atk1(t, A * 1.3, 'phys'); if (t && t.alive) swapNeighbor(B, t, 1); break; }
    case 'stance': addSt(B, u, 'taunt', 2); addSt(B, u, 'counter', 2); break;
    case 'axe': { const t = one(); atk1(t, A, 'phys'); if (t) addSt(B, t, 'frac', 1); break; }
    case 'chain': { const ps = pl(B); const t = ps[ps.length - 1]; atk1(t, A * 0.6, 'phys'); if (t && t.alive) { swapNeighbor(B, t, -1); swapNeighbor(B, t, -1); } break; }
    case 'sentence': u.forced = { a: 'behead', t: I.t }; break;
    case 'behead': { let t = I.t; if (!t || !t.alive) t = one('lowest'); atk1(t, A * 2, 'phys'); break; }
    case 'raise': if (en(B).filter(x => x.d.summon).length < 2 && enemySpace(B) >= 1) B.e.push(makeEnemy('bone')); else act(B, u, 'drain'); break;
    case 'drain': { const t = one(); const l = atk1(t, M, 'mag'); const h = lowestEnemy(B); if (h) heal(B, h, l); break; }
    case 'blast': {
      const s = en(B).find(x => x.d.summon && !x.d.coffin);
      if (!s) { act(B, u, 'drain'); break; }
      s.alive = false; s.hp = 0; all(M * 0.8, 'mag'); for (const p of pl(B)) addSt(B, p, 'decay', 1); break;
    }
    case 'scratch': atk1(one(), A, 'phys'); break;
    case 'wait': break;
    case 'rampart': { gainShield(B, u, u.def * 1.2); const al = en(B); const b = al[al.indexOf(u) + 1]; if (b) gainShield(B, b, u.def * 0.8); break; }
    case 'cleave': atk1(one(), A * 1.2, 'phys'); break;
    case 'march': atk1(pl(B)[0], A * 0.8, 'phys'); addSt(B, u, 'enrage', 1); break;
    case 'press': atk1(pl(B)[0], A * 1.3, 'phys'); break;
    case 'shards': all(A * 0.5, 'phys'); break;
    case 'restack': heal(B, u, u.maxhp * 0.1); u.capLow = true; break;
    case 'thrust': { const t = one(); if (!t) break; const ps = pl(B); const b = ps[ps.indexOf(t) + 1]; atk1(t, A * 1.1, 'phys'); if (b) hit(B, u, b, A * 1.1 * 0.5, 'phys'); break; }
    case 'javelin': { const ps = pl(B); atk1(ps[ps.length - 1], A * 0.9, 'phys'); break; }
    case 'trip': { const t = pl(B)[0]; atk1(t, A * 0.6, 'phys'); if (t && t.alive) { swapNeighbor(B, t, 1); swapNeighbor(B, t, 1); } break; }
    case 'frenzy3': for (let i = 0; i < 3; i++) { const ps = pl(B); if (!ps.length) break; atk1(ps[Math.floor(rnd(B) * ps.length)], A * 0.5, 'phys'); } break;
    case 'selfwhip': lose(B, u, Math.floor(u.maxhp * 0.1), null); if (u.alive) addSt(B, u, 'enrage', 2); break;
    case 'bloodstrike': atk1(one(), A * 1.4, 'phys'); break;
    case 'requiem': all(M * 0.5, 'mag'); break;
    case 'oblivion': B.forget = Math.min(2, (B.forget || 0) + 1); break;
    case 'highnote': { const ps = pl(B); atk1(ps[ps.length - 1], M, 'mag'); break; }
    case 'bolt': atk1(one(), A * 1.1, 'phys'); break;
    case 'apbolt': { const t = one(); if (t) hit(B, u, t, A * 0.9, 'phys', { single: true, trueDmg: true }); break; }
    case 'mark': { const t = one(); if (t) addSt(B, t, 'brand', 1); break; }
    case 'embalm': { const c = en(B).map(x => [x, Object.keys(x.st).filter(k => DEBUFF.has(k)).length]).sort((a, b) => b[1] - a[1])[0];
      if (!c || !c[1]) { act(B, u, 'shroud'); break; } for (const k of Object.keys(c[0].st)) if (DEBUFF.has(k)) delete c[0].st[k]; addSt(B, c[0], 'ward', 2); break; }
    case 'shroud': { const t = lowestEnemy(B); if (t) { t.maxhp += 5; heal(B, t, M * 1.5); } break; }
    case 'oil': for (const x of en(B)) addSt(B, x, 'oil', 2); break;
    case 'seize': { const t = one(); const ks = t ? ['enrage', 'regen', 'taunt', 'counter', 'ward'].filter(k => t.st[k]) : [];
      if (!ks.length) { act(B, u, 'accuse'); break; } for (const k of ks) { addSt(B, u, k, t.st[k]); delete t.st[k]; } break; }
    case 'accuse': { const t = one(); atk1(t, M * 0.4, 'mag'); if (t) addSt(B, t, 'brand', 2); break; }
    case 'confess': { const t = one(); atk1(t, M * 0.6, 'mag'); B.frustrate = true; break; }
    case 'charge2': { const ps = pl(B).slice(0, 2); for (const p of ps) atk1(p, A, 'phys'); if (ps[0] && ps[0].alive) swapNeighbor(B, ps[0], 1); break; }
    case 'oath': for (const x of en(B)) { gainShield(B, x, u.def * 0.8); addSt(B, x, 'enrage', 1); } break;
    case 'duel': { const t = singleTarget(B, u, 'highest'); if (t) { t.st.duel = 2; t.fresh.add('duel'); t.duelWith = u; } break; }
    case 'lance': atk1(one(), A, 'phys'); break;
    case 'trample': pl(B).forEach((p, i) => hit(B, u, p, A * [1, 0.8, 0.6, 0.4][i], 'phys')); break;
    case 'wheel': { const i = B.e.indexOf(u); const al = en(B);
      if (al[al.length - 1] === u) { B.e.splice(i, 1); B.e.unshift(u); act(B, u, 'lance'); } else { B.e.splice(i, 1); B.e.push(u); addSt(B, u, 'enrage', 2); } break; }
    case 'reliq': if ((u.reliqN || 0) < 2 && !en(B).some(x => x.key === 'reliq') && enemySpace(B) >= 1) { u.reliqN = (u.reliqN || 0) + 1; B.e.push(makeEnemy('reliq')); } else act(B, u, 'excomm'); break;
    case 'excomm': atk1(one(), M * 0.8, 'mag'); B.forget = Math.min(2, (B.forget || 0) + 1); break;
    case 'offer': for (const x of en(B)) { heal(B, x, x.maxhp * 0.1); addSt(B, x, 'oil', 1); } break;
    // 장송의 종
    case 'strike': atk1(one(), A * 1.2, 'phys'); break;
    case 'strike2': atk1(one(), A * 1.5, 'phys'); break;
    case 'ring': all(M * 0.5, 'mag'); for (const p of pl(B)) addSt(B, p, 'res', 1); break;
    case 'ring2': all(M * 0.7, 'mag'); for (const p of pl(B)) addSt(B, p, 'res', 1); break;
    case 'echo': { let t = I.t; if (!t || !t.alive) t = one(); atk1(t, M * 0.5, 'mag'); if (t) { addSt(B, t, 'res', 2); addSt(B, t, 'weak', 1); } break; }
    case 'pull': B.bell.count++; gainShield(B, u, u.def); break;
    case 'pull2': B.bell.count++; gainShield(B, u, u.def * 1.5); break;
    case 'callbone': if (enemySpace(B) >= 1) B.e.push(makeEnemy('bone')); else act(B, u, 'ring2'); break;
    case 'funeral': for (const p of pl(B)) { hit(B, u, p, M * 1.3 + (p.st.res || 0) * 3, 'mag'); delete p.st.res; } B.bell.count = 0; break;
    case 'stagger': break;
    // 왕의 묘혈꾼
    case 'grave': break;
    case 'burial': {
      const g = B.dig; const ps = pl(B); const t = ps[g.grave];
      if (t) { hit(B, u, t, A * 1.8, 'phys', { single: true }); addSt(B, t, 'buried', 1);
        if (g.phase === 2) for (const n of [ps[g.grave - 1], ps[g.grave + 1]]) if (n) hit(B, u, n, A * 0.8, 'phys'); }
      g.grave = null; break;
    }
    case 'shovel': { const t = one(); atk1(t, A * 1.2, 'phys'); if (t) addSt(B, t, 'frac', 1); break; }
    case 'coffin': if (enemySpace(B) >= 1) B.e.unshift(makeEnemy('coffin')); else act(B, u, 'dirt'); break;
    case 'dirt': for (const p of pl(B)) addSt(B, p, 'weak', 1); gainShield(B, u, u.def * 1.5); break;
    case 'slam': { const t = pl(B)[0]; atk1(t, A * 1.6, 'phys'); if (t && t.alive) swapNeighbor(B, t, 1); break; }
    case 'cover': gainShield(B, u, u.def * 2); addSt(B, u, 'regen', 2); break;
    case 'coffin2': if (enemySpace(B) >= 1) { const i = B.e.indexOf(u); B.e.splice(i + 1, 0, makeEnemy('coffin')); } else act(B, u, 'slam'); break;
    // 재의 신부
    case 'kiss': { const t = one(); atk1(t, M * 1.2, 'mag'); if (t) addSt(B, t, 'burn', 3); break; }
    case 'bouquet': all(M * 0.6, 'mag'); break;
    case 'veilup': if (B.bride.phase < 3) addSt(B, u, 'veil', 1); gainShield(B, u, M); break;
    case 'guests': {
      const f = B.fallen.filter(x => x.key === 'skel' || x.key === 'priest');
      if (B.bride.calls > 0 && f.length && enemySpace(B) >= 1) { B.bride.calls--; revive(B, f[0], 0.3); } else act(B, u, 'kiss');
      break;
    }
    case 'betray': {
      const ps = pl(B); let t = null, best = 0;
      for (const p of ps) if ((p.viol || 0) > best) { best = p.viol; t = p; }
      if (!t) { act(B, u, 'bouquet'); break; }
      atk1(t, M * 1.8, 'mag'); break;
    }
    default: B2.act(B, u, a);
  }
}
function revive(B, f, pct) {
  B.fallen.splice(B.fallen.indexOf(f), 1);
  f.alive = true; f.hp = Math.max(1, Math.floor(f.maxhp * pct)); f.st = {}; f.fresh = new Set(); f.shield = 0; f.intent = null;
  B.e.splice(B.e.indexOf(f), 1); B.e.push(f);
}

// ───── 보스 페이즈 ─────
function bossPhase(B) {
  B2.phase(B);
  for (const u of en(B)) {
    if (u.d.boss === 'bell' && B.bell.phase === 1 && u.hp <= u.maxhp * 0.5) {
      B.bell.phase = 2; B.bell.thr = 3; B.bell.stop = 25; B.bell.count++;
      for (let i = 0; i < 2; i++) if (enemySpace(B) >= 1) B.e.push(makeEnemy('bone'));
    }
    if (u.d.boss === 'digger' && B.dig.phase === 1 && u.hp <= u.maxhp * 0.5) {
      B.dig.phase = 2;
      for (const c of en(B)) if (c.d.coffin) openCoffin(B, c);
      const i = B.e.indexOf(u); B.e.splice(i, 1); B.e.unshift(u); addSt(B, u, 'enrage', 3);
    }
    if (u.d.boss === 'bride') {
      if (B.bride.phase === 1 && u.hp <= u.maxhp * 0.5) {
        B.bride.phase = 2; addSt(B, u, 'veil', 1);
        for (const f of B.fallen.filter(x => x.key === 'skel' || x.key === 'priest')) if (enemySpace(B) >= 1) revive(B, f, 0.3);
      }
      if (B.bride.phase === 2 && u.hp <= u.maxhp * 0.2) { B.bride.phase = 3; delete u.st.veil; }
    }
  }
}
function openCoffin(B, c) {
  const g = makeEnemy('ghoul'); const i = B.e.indexOf(c); B.e[i] = g;
}

module.exports = { pl, en, addSt, tick, positions, inPos, swapNeighbor, calc, hit, lose, gainShield, heal, die, draw, shuffle,
  singleTarget, chooseIntent, estimate, act, bossPhase, openCoffin, makeEnemy, pickW, DEBUFF, enemySpace };
X.init(module.exports);
