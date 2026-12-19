// 플레이어 쪽: 덱, 카드 사용, 간단한 AI, 전투 진행. 게임 코드가 아니다.
'use strict';
const { R, ESS } = require('./data');
const S = require('./battle');
const B2 = require('./boss2');
const X = require('./extra');
const { pl, en, addSt, tick, inPos, calc, hit, lose, gainShield, heal, draw, shuffle, chooseIntent, estimate, act, bossPhase, openCoffin, makeEnemy, DEBUFF } = S;

let CB = null; // 지금 진행 중인 전투 (baseDmg 가 칸·아군 수를 볼 때 쓴다)
const BASE_A = ['기본 공격', 'A', 10, 0, 'e12', { d: ['phys', 1.0] }];
const BASE_D = ['기본 방어', 'D', 10, 0, 'ally', { sh: ['def', 1.0] }];

function buildDeck(party) {
  const deck = [];
  for (const m of party) {
    if (!m.alive) continue;
    const nb = Math.max(0, R.baseAtk - m.ess.length);
    for (let i = 0; i < nb; i++) { deck.push(card(BASE_A, m, 0)); deck.push(card(BASE_D, m, 0)); }
    for (const e of m.ess) for (const c of ESS[e.key].cards) for (let i = 0; i < c[3]; i++) { const k = card(c, m, e.lv); k.c = X.cardCost(m, c); deck.push(k); }
    for (const it of Object.values(m.gear || {})) if (it.card) for (let i = 0; i < it.card[3]; i++) deck.push(card(it.card, m, 0));
  }
  return deck;
}
function card(c, owner, lv) { return { n: c[0], t: c[1], c: c[2], tg: c[4], fx: c[5], owner, lv: lv || 0 }; }

function vowOk(B, c) {
  if (!B.vows || !B.vows.length) return true;
  for (const v of B.vows) {
    if (v === 'silence' && c.t === 'S') return false;
    if (v === 'peace' && c.t === 'A' && B.tAtk >= 1) return false;
    if (v === 'temper' && B.tCost + c.c > 40) return false;
  }
  return true;
}

// ───── 대상 후보 ─────
function tauntFilter(list) { const t = list.filter(u => u.st.taunt); return t.length ? t : list; }
function targets(B, c) {
  const o = c.owner;
  const duelF = l => { if (o.st.duel && o.duelWith && o.duelWith.alive && l.includes(o.duelWith)) return [o.duelWith]; return l; };
  switch (c.tg) {
    case 'e12': return duelF(tauntFilter(inPos(B, 'e', [1, 2])));
    case 'e1': return duelF(tauntFilter(inPos(B, 'e', [1])));
    case 'eany': return duelF(tauntFilter(en(B)));
    case 'grave': return B.grave && B.grave.alive ? [B.grave] : duelF(tauntFilter(en(B)));
    case 'baton': { const ps = pl(B).indexOf(o); if (ps === 0) return duelF(tauntFilter(inPos(B, 'e', [1, 2]))); if (ps === 1) return en(B).length ? ['ALL'] : []; return duelF(tauntFilter(en(B))); }
    case 'eall': return en(B).length ? ['ALL'] : [];
    case 'e12all': return inPos(B, 'e', [1, 2]).length ? ['ALL12'] : [];
    case 'self': return [o];
    case 'ally': return pl(B);
    case 'allies': return ['ALLP'];
    default: return ['NONE'];
  }
}
function tgtList(B, c, t) {
  if (t === 'ALL') return en(B); if (t === 'ALL12') return inPos(B, 'e', [1, 2]);
  if (t === 'ALLP') return pl(B); if (t === 'NONE') return []; return [t];
}

// ───── AI 평가 ─────
function incoming(B) {
  const need = new Map(pl(B).map(p => [p, 0]));
  const alive = pl(B); const w = R.bias[alive.length] || [100];
  for (const u of en(B)) for (const x of estimate(B, u)) {
    if (x.t === 'all') for (const p of alive) need.set(p, need.get(p) + x.n);
    else if (x.t === 'rand') alive.forEach((p, i) => need.set(p, need.get(p) + Math.min(x.n, x.n * (w[i] / 100) * 1.4)));
    else if (x.t && need.has(x.t)) need.set(x.t, need.get(x.t) + x.n);
  }
  return need;
}
function threat(B, u) {
  if (u.d.coffin) return u.timer <= 1 ? 18 : 8;
  if (u.key === 'reliq') { const l = en(B).find(x => x.d.lich); return l ? 25 + l.hp * 0.3 : 0; }
  let s = 0; for (const x of estimate(B, u)) s += x.n * (x.t === 'all' ? pl(B).length : 1);
  const bonus = { priest: 10, witch: 7, necro: 12, wraith: 5 }[u.key] || 0;
  return s + bonus + (u.d.boss ? 0 : 4);
}
function coef(c, k) { return 1 + 0.12 * c.lv; }

function extraMod(B, c) {
  let m = 0; const o = c.owner;
  if (c.t === 'A' && o.tr.firstAtk && !B.attacked.has(o)) m += o.tr.firstAtk * 100;
  if (c.t === 'A' && o.tr.bigHit && c.c >= 40) m += o.tr.bigHit * 100;
  if (c.t === 'A' && o.tr.podium && pl(B)[0] === o) m += o.tr.podium;
  m += X.cardMod(B, c);
  return m;
}
function baseDmg(c, t) {
  const o = c.owner, f = c.fx; if (!f.d) return 0;
  const st = f.d[0] === 'phys' ? o.atk : o.mag; let k = f.d[1];
  if (f.byPos && t && t.side === 'e' && CB) k = f.byPos[Math.min(3, en(CB).indexOf(t))] || k;
  if (f.baton && CB) { const ps = pl(CB).indexOf(o); k = f.baton[ps >= 2 ? 2 : Math.max(0, ps)]; }
  let b = st * k * coef(c) + X.baseAdd(c);
  if (f.martyr) b += o.atk * Math.min(1.0, f.martyr * Math.floor((1 - o.hp / o.maxhp) * 10));
  if (f.perAlly && CB) b += o.atk * f.perAlly * (pl(CB).length - 1);
  if (f.perDebuff && t && t.st) b += o.mag * f.perDebuff * Object.keys(t.st).filter(x => DEBUFF.has(x)).length;
  if (f.perVerdict && CB) b += o.mag * f.perVerdict * (CB.verdict || 0);
  if (f.perToll) b += o.mag * f.perToll * (o.tollE || 0);
  if (f.perRes && t && t.st) b += o.mag * f.perRes * (t.st.res || 0);
  if (f.veilBonus && o.st.veil) b *= 1 + f.veilBonus;
  if (f.shieldBash) b += o.shield * f.shieldBash;
  if (f.detonate && t && t.st) b += t.st.poison || 0;
  return b;
}

function evalCard(B, c, t, need) {
  const o = c.owner, f = c.fx; let v = 0;
  const tl = tgtList(B, c, t);
  const em = extraMod(B, c) + (o.tr.multi && tl.length >= 2 ? o.tr.multi : 0);
  if (f.boneBlast && !(o.minion > 0)) return -999;
  if (f.d || f.shieldDmg) {
    for (const x of tl) {
      let one, hits = (f.d && f.d[2]) || 1;
      if (f.shieldDmg) one = calc(B, o, x, Math.min(o.shield, o.def * f.shieldDmg), 'phys', em);
      else one = calc(B, o, x, baseDmg(c, x), f.d[0], em);
      if (x.d.cap) one = Math.min(one, x.capLow ? 8 : x.d.cap);
      let tot = one * hits;
      if (x.d.dodge && !x.dodged && tl.length === 1) tot = one * (hits - 0.5);
      if (x.d.lich && en(B).some(y => y.key === 'reliq')) tot = Math.min(tot, x.hp - 1 + x.shield); const sh = f.breakShield ? 0 : x.shield;
      const hpD = B2.evalAdj(B, x, Math.max(0, Math.min(x.hp, tot - sh)));
      const pot = B.hand.filter(h => h !== c && h.t === 'A' && h.c <= B.ap - c.c).reduce((a, h) => a + baseDmg(h, x), 0);
      v += hpD + (pot >= sh - tot ? 0.8 : 0.2) * Math.min(sh, tot);
      if (tot >= sh + x.hp && !(x.d.undying && !x.usedUndying)) v += threat(B, x) + 10 + (f.killAp ? 20 : 0);
      if (x.d.boss === 'bell' && (x.intent && x.intent.a === 'funeral' || B.bell.count >= B.bell.thr - 1) && B.bell.dealt < B.bell.stop) {
        v += hpD * 0.6; if (B.bell.dealt + hpD >= B.bell.stop) v += 25;
      }
      if (f.ls) v += Math.min(hpD * f.ls, o.maxhp - o.hp) * 0.6;
    }
  }
  if (f.sh) for (const x of tl) {
    let amt = (f.sh[0] === 'def' ? o.def : o.mag) * f.sh[1] * coef(c);
    if (x !== o && o.tr.supportOther) amt *= 1 + o.tr.supportOther;
    amt *= X.shMod(B, c, x);
    if (x.st.decay) amt *= 0.7;
    const unc = Math.max(0, need.get(x) - x.shield);
    const cov = Math.min(amt, unc);
    v += cov * (unc >= x.hp ? 1.6 : 1.0) + (amt - cov) * (x.tr.keepShield ? 0.4 : 0.1);
    if (x !== o && o.tr.shareShield) v += Math.min(amt * 0.5, Math.max(0, need.get(o) - o.shield));
  }
  if (f.lostShield) { const amt = (o.maxhp - o.hp) * f.lostShield; const unc = Math.max(0, need.get(o) - o.shield); v += Math.min(amt, unc) + 0.1 * amt; }
  if (f.selfSh) { const amt = (f.selfSh[0] === 'def' ? o.def : o.mag) * f.selfSh[1]; const unc = Math.max(0, need.get(o) - o.shield); v += Math.min(amt, unc) + 0.1 * amt; }
  if (f.shPerToll) v += Math.min(o.def * f.shPerToll * (o.tollE || 0), Math.max(0, need.get(o) - o.shield));
  if (f.backSh) { const bk = pl(B)[pl(B).indexOf(o) + 1]; if (bk) { const amt = o.def * f.backSh; v += Math.min(amt, Math.max(0, need.get(bk) - bk.shield)) + 0.1 * amt; } }
  if (f.exileDraw) v += B.hand.length > 1 ? 7 * f.exileDraw - 4 + (o.tr.verdictE ? 4 : 0) + (B.hand.some(h => h.fx.sin) ? 12 : 0) : -1;
  if (f.selfUndying) v += o.essUndying ? -5 : 4 + (o.hp < o.maxhp * 0.5 ? 10 : 0);
  if (f.tollAdd) v += 4 * f.tollAdd;
  if (f.moveGrave) v += 3;
  if (f.heal) for (const x of tl) {
    let amt = (f.heal[0] === 'def' ? o.def : o.mag) * f.heal[1] * coef(c) * (1 + (o.tr.healUp || 0)) * (x !== o ? 1 + (o.tr.supportOther || 0) : 1);
    v += Math.min(amt, x.maxhp - x.hp) * 0.9;
  }
  const stv = (x, k, n, ally) => {
    if (ally) return { oil: 4 * n, veil: 4 * n, enrage: 5 * n, regen: Math.min(n * x.maxhp * 0.05, x.maxhp - x.hp) * 0.8, taunt: 0, counter: 3 * n, ward: 2 * n, burn: -3 * n }[k] || 0;
    const atkN = estimate(B, x).reduce((s, e) => s + e.n, 0);
    return { weak: Math.min(n, 2) * atkN * 0.25 + 2, poison: n * 2.5, burn: n * (x.maxhp * 0.01 + (o.tr.burnBonus || 0)),
      decay: 3, brand: 5 * n, freeze: 4 * n, res: 2 * n }[k] || 0;
  };
  if (f.st) for (const x of tl) v += stv(x, f.st[0], f.st[1], x.side === 'p');
  if (f.sst) v += stv(o, f.sst[0], f.sst[1], true) + (f.sst[0] === 'taunt' ? (o.shield + o.hp > 50 ? 6 : -4) : 0);
  if (f.sst2) v += stv(o, f.sst2[0], f.sst2[1], true);
  if (f.sin) v += B2.sinValue(B, c);
  if (f.draw) v += 7 * f.draw;
  if (f.ap) v += Math.min(f.ap, B.apMax - B.ap) * 0.7;
  if (f.reserve) v += Math.min(f.reserve, B.apMax - B.ap) * 0.6;
  if (f.lockOwner) v -= 8 * B.hand.filter(h => h !== c && h.owner === o && h.c <= B.ap).length;
  if (f.apFill) v += B.hand.some(h => h.c >= 40) ? (B.apMax - B.ap) * 0.7 : -1;
  if (f.minion) v += o.minion < 3 ? 10 : -1;
  if (f.sac) { const s = o.maxhp * f.sac; v -= s * (o.hp - s < 30 ? 3 : 0.9); if (o.hp <= s) return -999; }
  if (f.cleanse1) for (const x of tl.length ? tl : [o]) v += Object.keys(x.st).filter(k => DEBUFF.has(k)).length ? 6 + (x.st.poison || 0) * 2 : 0;
  if (f.cleanseTransfer) { const m = pl(B).map(p => Object.keys(p.st).filter(k => DEBUFF.has(k)).length).reduce((a, b) => Math.max(a, b), 0); v += m ? 6 * m : -1; }
  if (f.doublePoison) v += (t && t.st && t.st.poison) ? t.st.poison * 2.5 : -1;
  return v;
}

function lambda(B) { return 0.6 * Math.max(0.1, 1 - Math.max(0, B.ap - 30) / 60); }

// ───── 카드 사용 ─────
function play(B, c, t) {
  const o = c.owner, f = c.fx;
  B.ap -= c.c; B.tCost += c.c; if (c.t === 'A') B.tAtk++;
  B.hand.splice(B.hand.indexOf(c), 1);
  if (o.st.frac) lose(B, o, Math.floor(o.maxhp * 0.01), null);
  if (!o.alive) return;
  if (f.sac) lose(B, o, Math.floor(o.maxhp * f.sac), null);
  const tl = tgtList(B, c, t); const em = extraMod(B, c) + (o.tr.multi && tl.length >= 2 ? o.tr.multi : 0); const cost = c.c;
  const info = { tl, dmg: new Map(), healed: [], cost };
  B.curKillAp = f.killAp || 0;
  if (f.boneBlast) o.minion--;
  if (f.d || f.shieldDmg) {
    for (const x of tl) {
      if (!x.alive) continue;
      if (f.breakShield) x.shield = 0;
      const hits = (f.d && f.d[2]) || 1;
      for (let i = 0; i < hits; i++) {
        const base = f.shieldDmg ? Math.min(o.shield, o.def * f.shieldDmg) : baseDmg(c, x);
        const l = hit(B, o, x, base, f.shieldDmg ? 'phys' : f.d[0], { single: tl.length === 1, extra: em }); if (l > 0) info.dmg.set(x, (info.dmg.get(x) || 0) + l);
        if (o.tr.pierceBack && tl.length === 1) { const al = en(B); const nx = al[al.indexOf(x) + 1]; if (nx) hit(B, o, nx, base * o.tr.pierceBack, f.shieldDmg ? 'phys' : f.d[0], { extra: em, noCounter: true }); }
        if (f.ls) { if (c.n === '생명 흡수') { const lo = pl(B).sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0]; heal(B, lo, l * f.ls); } else heal(B, o, l * f.ls); }
      }
    }
    B.attacked.add(o);
  }
  B.curKillAp = 0;
  if (f.st) for (const x of tl) if (x.alive) addSt(B, x, f.st[0], f.st[1], o);
  if (f.sh) for (const x of tl) {
    let amt = (f.sh[0] === 'def' ? o.def : o.mag) * f.sh[1] * coef(c);
    if (x !== o && o.tr.supportOther) amt *= 1 + o.tr.supportOther;
    amt *= X.shMod(B, c, x);
    gainShield(B, x, amt);
    if (x !== o && o.tr.shareShield) gainShield(B, o, amt * 0.5);
  }
  if (f.lostShield) gainShield(B, o, (o.maxhp - o.hp) * f.lostShield);
  if (f.selfSh) gainShield(B, o, (f.selfSh[0] === 'def' ? o.def : o.mag) * f.selfSh[1]);
  if (f.shPerToll) gainShield(B, o, o.def * f.shPerToll * (o.tollE || 0));
  if (f.backSh) { const bk = pl(B)[pl(B).indexOf(o) + 1]; if (bk) gainShield(B, bk, o.def * f.backSh); }
  if (f.sac && o.tr.sacEnrage) addSt(B, o, 'enrage', o.tr.sacEnrage, o);
  if (f.cleanse1 && o.tr.cleanseWard) for (const x of tl) if (x.side === 'p') addSt(B, x, 'ward', 1, o);
  if (f.selfUndying) o.essUndying = true;
  if (f.tollReset) { o.tollE = 0; for (const x of tl) if (x.st) delete x.st.res; }
  else if (o.tr.tollE) o.tollE = Math.min(5, (o.tollE || 0) + 1 + (f.tollAdd || 0));
  if (f.moveGrave) B.grave = en(B).slice().sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0] || B.grave;
  if (c.tg === 'eall' && o.tr.allDraw && !(B.cnt && B.cnt.allDraw)) { B.cnt = B.cnt || {}; B.cnt.allDraw = 1; draw(B, 1); }
  if (f.exileDraw) { const h = B.hand.filter(x => x !== c).sort((a, b) => (b.fx.sin ? 1 : 0) - (a.fx.sin ? 1 : 0) || a.c - b.c)[0]; if (h) { B.hand.splice(B.hand.indexOf(h), 1); B.exile.push(h); X.exiled(B); } draw(B, f.exileDraw); }
  if (f.heal) for (const x of tl) info.healed.push([x, heal(B, x, (f.heal[0] === 'def' ? o.def : o.mag) * f.heal[1] * coef(c) * (1 + (o.tr.healUp || 0)) * (x !== o ? 1 + (o.tr.supportOther || 0) : 1))]);
  if (f.sst) addSt(B, o, f.sst[0], f.sst[1], o);
  if (f.sst2) addSt(B, o, f.sst2[0], f.sst2[1], o);
  if (f.cleanse1) for (const x of (tl.length ? tl : [o])) { const ks = Object.keys(x.st).filter(k => DEBUFF.has(k)); if (ks.length) delete x.st[ks.sort((a, b) => x.st[b] - x.st[a])[0]]; }
  if (f.cleanseTransfer) {
    const src = pl(B).sort((a, b) => Object.keys(b.st).filter(k => DEBUFF.has(k)).length - Object.keys(a.st).filter(k => DEBUFF.has(k)).length)[0];
    const ks = Object.keys(src.st).filter(k => DEBUFF.has(k)); const tr = ks.filter(k => !['exh', 'frac', 'buried'].includes(k));
    const keep = tr.length ? [tr[0], src.st[tr[0]]] : null; for (const k of ks) delete src.st[k];
    const tg = en(B).sort((a, b) => threat(B, b) - threat(B, a))[0]; if (keep && tg) addSt(B, tg, keep[0], keep[1]);
  }
  if (f.doublePoison && t && t.alive && t.st.poison) t.st.poison *= 2;
  if (f.minion) o.minion = Math.min(3, (o.minion || 0) + 1);
  if (f.draw) draw(B, f.draw);
  if (f.discard && B.hand.length) { const w = B.hand.sort((a, b) => a.c - b.c)[0]; B.hand.splice(B.hand.indexOf(w), 1); B.disc.push(w); }
  if (f.ap) B.ap = Math.min(B.apMax, B.ap + f.ap);
  if (f.reserve) B.reserve = (B.reserve || 0) + f.reserve;
  if (f.apFill) B.ap = B.apMax;
  if (f.lockOwner) B.locked.add(o);
  if (f.once) { B.exile.push(c); X.exiled(B); } else B.disc.push(c);
  X.afterPlay(B, c, info);
  B.stat.cards++;
}

function aiTurn(B) {
  // 묘혈꾼: 매장 칸에 체력이 많은 대원을 둔다
  const dg = en(B).find(u => u.d.boss === 'digger');
  if (dg && B.dig.grave !== null && B.ap >= R.moveCost) {
    const ps = pl(B), s = B.dig.grave, t = ps[s];
    const nb = [ps[s - 1], ps[s + 1]].filter(Boolean).sort((a, b) => b.hp - a.hp)[0];
    if (t && nb && nb.hp > t.hp + 15 && !nb.st.buried && !t.st.buried) { S.swapNeighbor(B, t, ps.indexOf(nb) - s); B.ap -= R.moveCost; }
  }
  for (let guard = 0; guard < 30; guard++) {
    if (!en(B).length || !pl(B).length) return;
    const need = incoming(B); const lam = lambda(B);
    let best = null, bv = 0.5;
    for (const c of B.hand) {
      if (c.c > B.ap || !c.owner.alive || c.owner.st.buried || B.locked.has(c.owner) || !vowOk(B, c)) continue;
      for (const t of targets(B, c)) {
        const v = evalCard(B, c, t, need) - c.c * lam;
        if (v > bv) { bv = v; best = [c, t]; }
      }
    }
    if (!best) return;
    if (B.trace) console.log(`   ▶ ${best[0].owner.name}:${best[0].n}(${best[0].c}) → ${best[1].name || best[1]} 가치 ${bv.toFixed(1)}`);
    play(B, best[0], best[1]);
    bossPhase(B);
  }
}

// ───── 전투 ─────
function fight(party, enemyKeys, rng, opt) {
  opt = opt || {};
  const B = CB = { rng, p: party, e: enemyKeys.map(k => makeEnemy(k, (opt.hpMap && opt.hpMap[k]) || opt.hpMul, opt.atkMul)), ap: R.apStart, apMax: opt.apMax || R.apMax,
    hand: [], disc: [], exile: [], deck: [], fallen: [], stat: { dealt: 0, taken: 0, healed: 0, deaths: 0, cards: 0, turns: 0, waste: 0, apLeft: 0, shieldGot: 0 },
    bell: { count: 0, thr: 4, stop: 30, phase: 1, dealt: 0 }, dig: { phase: 1, grave: null }, bride: { phase: 1, calls: 1, last: null },
    attacked: new Set(), locked: new Set(), killsThisTurn: 0, curKillAp: 0, tAtk: 0, tCost: 0, rel: opt.relics || new Set(), trig: opt.trig };
  if (opt.bridePrep) {}
  for (const p of pl(B)) { p.shield = 0; p.st = {}; p.fresh = new Set(); p.minion = 0; p.viol = 0; }
  const bo = opt.bossOpt || {};
  const bride = B.e.find(u => u.d.boss === 'bride'); if (bride) { bride.st.veil = bo.veil !== undefined ? bo.veil : 3; if (bo.noVow) B.bride.noVow = bo.noVow; }
  if (bo.bell) B.bell.count = bo.bell;
  B.deck = shuffle(B, buildDeck(pl(B)));
  let extraDraw = (pl(B).some(p => p.tr.startDraw) ? 1 : 0) + X.start(B);
  for (let turn = 1; turn <= 40; turn++) {
    B.stat.turns = turn; B.turn = turn;
    // 아군 턴 시작
    B.phase = 'p'; B.bell.dealt = 0; B.attacked.clear(); B.locked.clear(); B.tAtk = 0; B.tCost = 0; B.killsThisTurn = 0;
    for (const p of pl(B)) p.shield = X.keepShield(B, p);
    for (const p of pl(B)) dots(B, p);
    if (!pl(B).length) break;
    const exh = pl(B).some(p => p.st.exh);
    const gain = R.apGain + (pl(B).some(p => p.tr.apTurn) ? 10 : 0);
    { const raw = B.ap + (exh ? Math.floor(gain / 2) : gain) + (B.reserve || 0); B.stat.waste += Math.max(0, raw - B.apMax); B.stat.apLeft += B.ap; B.ap = Math.min(B.apMax, raw); } B.reserve = 0;
    if (B.frustrate) { B.ap = Math.floor(B.ap / 2); B.frustrate = false; }
    for (const u of en(B)) u.dodged = false;
    B2.pStart(B);
    extraDraw += X.turnStart(B);
    draw(B, Math.max(0, R.hand + extraDraw - (B.forget || 0) - B.hand.length)); extraDraw = 0; B.forget = 0; X.afterDraw(B);
    for (const u of en(B)) chooseIntent(B, u);
    B.vows = [];
    if (B.bride.noVow > 0) B.bride.noVow--;
    else if (bride && bride.alive && B.bride.phase < 3) {
      const all = ['silence', 'peace', 'temper'].filter(v => v !== B.bride.last);
      const n = B.bride.phase === 2 ? 2 : 1;
      for (let i = 0; i < n; i++) { const v = all.splice(Math.floor(rng() * all.length), 1)[0]; B.vows.push(v); }
      B.bride.last = B.vows[0];
    }
    if (opt.trace) { B.trace = true; console.log(`턴 ${turn} AP ${B.ap} 손패 [${B.hand.map(c => c.owner.name + ':' + c.n).join(', ')}]`); console.log('  아군 ' + pl(B).map(p => `${p.name} ${p.hp}/${p.maxhp} 막${p.shield} ${JSON.stringify(p.st)}`).join(' | ')); console.log('  적 ' + en(B).map(u => `${u.name} ${u.hp}/${u.maxhp} 막${u.shield} ${JSON.stringify(u.st)} →${u.intent && u.intent.a}`).join(' | ') + (B.vows.length ? ' 서약 ' + B.vows : '') + (B.e.some(u=>u.d.boss==='bell') ? ' 타종 ' + B.bell.count : '')); }
    aiTurn(B);
    if (!en(B).length) return done(B, true);
    // 아군 턴 끝
    X.preEnd(B);
    B2.pEnd(B); if (!pl(B).length) return done(B, false);
    { const keep = X.pEnd(B) || []; B.disc.push(...B.hand.filter(c => !keep.includes(c))); B.hand = keep; }
    for (const p of pl(B)) if (p.minion > 0) { const t = en(B)[0]; if (t) for (let i = 0; i < p.minion; i++) hit(B, p, t, p.mag * 0.4, 'phys'); }
    for (const p of pl(B)) tick(p);
    if (B.e.some(u => u.alive && u.d.boss === 'bell') && B.bell.dealt >= B.bell.stop) {
      const bell = en(B).find(u => u.d.boss === 'bell');
      if (bell.intent && bell.intent.a === 'funeral') { bell.intent = { a: 'stagger' }; B.bell.count = B.bell.thr - 2; }
      else B.bell.count = Math.max(0, B.bell.count - 1);
    }
    if (bride && bride.alive && B.vows.length) { bride.st.veil = Math.max(0, (bride.st.veil || 0) - 2); bride.shield = 0; }
    bossPhase(B);
    if (!en(B).length) return done(B, true);
    // 적 턴
    B.phase = 'e';
    for (const u of en(B)) u.shield = u.d.keepShield ? Math.floor(u.shield * u.d.keepShield) : 0;
    for (const u of en(B)) dots(B, u);
    for (const c of en(B).filter(u => u.d.coffin)) { c.timer--; if (c.timer <= 0) openCoffin(B, c); }
    for (const u of en(B).slice()) {
      if (!u.alive || !pl(B).length) continue;
      if (u.st.stun) continue;
      if (!u.intent) continue;
      if (u.d.shy && S.positions(B, 'e')[0][0] === u && en(B).length > 1) { S.swapNeighbor(B, u, 1); continue; }
      act(B, u, u.intent.a); if (u.intent && u.intent.a2 && u.alive) act(B, u, u.intent.a2);
      bossPhase(B);
    }
    for (const u of en(B)) tick(u);
    X.eEnd(B);
    if (B.e.some(u => u.alive && u.d.boss === 'bell')) B.bell.count++;
    if (!pl(B).length) return done(B, false);
    if (!en(B).length) return done(B, true);
  }
  return done(B, false, true);
}
function dots(B, u) {
  const k = u.side === 'p' ? X.dotMul(u) : 1;
  if (u.st.burn) lose(B, u, Math.floor((Math.floor(u.maxhp * 0.01) + (u.st.burnB || 0)) * k), null);
  if (u.st.poison) lose(B, u, Math.floor(u.st.poison * k), null);
  if (u.st.regen && u.alive) heal(B, u, Math.floor(u.maxhp * 0.05));
}
function done(B, win, timeout) {
  for (const p of B.p) { p.shield = 0; p.st = {}; p.minion = 0; }
  return { win, timeout: !!timeout, ...B.stat };
}

module.exports = { fight, buildDeck };
