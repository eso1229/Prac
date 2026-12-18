// 1막 한 판 시뮬레이션. 사용: node tools/sim/run.js [판 수] [씨앗]
'use strict';
const { R, E, COMBOS, ESS, ESS_BY_MONSTER, COMMON_BY_GRADE } = require('./data');
const { fight } = require('./fight');

function rng32(seed) { let s = seed >>> 0; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function pickW(rng, list) { let s = 0; for (const [, w] of list) s += w; let r = rng() * s; for (const [x, w] of list) { r -= w; if (r < 0) return x; } return list[0][0]; }
const ri = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));

function member(name) {
  return { side: 'p', name, maxhp: R.hp, hp: R.hp, atk: R.atk, def: R.def, mag: R.mag, shield: 0, st: {}, fresh: new Set(),
    alive: true, ess: [], tr: {}, eq: 0, minion: 0 };
}
function retrait(m) { m.tr = {}; for (const e of m.ess) Object.assign(m.tr, ESS[e.key].trait); }
function gainEss(S, key) {
  const alive = S.party.filter(m => m.alive);
  for (const m of alive) { const e = m.ess.find(x => x.key === key); if (e) { if (e.lv < 3) e.lv++; S.log.merge++; return; } }
  const m = alive.filter(x => x.ess.length < 8).sort((a, b) => a.ess.length - b.ess.length)[0]; if (!m) return;
  m.ess.push({ key, lv: 0 });
  const t = ESS[key].trait; if (t.hp) { m.maxhp += t.hp; m.hp += t.hp; }
  retrait(m); S.log.ess++;
}
function gainEquip(S, g) {
  const m = S.party.filter(x => x.alive && x.eq < 4).sort((a, b) => a.eq - b.eq)[0]; if (!m) return;
  m.eq++; const v = R.equipStat[g]; const r = S.rng();
  const stat = r < 0.4 ? 'hp' : r < 0.65 ? 'atk' : r < 0.85 ? 'def' : 'mag';
  (m.eqs || (m.eqs = [])).push({ g, v, stat, lv: 0 });
  if (stat === 'hp') { m.maxhp += v * 10; m.hp += v * 10; } else m[stat] += v;
  // 부 스탯(절반)은 체력으로
  m.maxhp += v * 5; m.hp += v * 5; S.log.equip++;
}
function commonEss(S, grades) { const g = pickW(S.rng, grades.map((w, i) => [i, w])); const l = COMMON_BY_GRADE[g]; return [l[Math.floor(S.rng() * l.length)], g]; }

function pickCombo(S, pool) {
  const list = pool.filter(([c]) => c.join() !== S.lastCombo).map(([c, w]) => [c, S.seen.has(c.join()) ? w / 2 : w]);
  const c = pickW(S.rng, list); S.lastCombo = c.join(); S.seen.add(c.join()); return c;
}

function battle(S, kind) {
  let keys;
  const a2 = S.act === 2, sx = a2 ? '2' : '';
  if (kind === 'first') keys = pickCombo(S, COMBOS['first' + sx]);
  else if (kind === 'battle') keys = pickCombo(S, S.rng() < (S.explore >= 60 ? 0.4 : 0.6) ? COMBOS['two' + sx] : COMBOS['three' + sx]);
  else if (kind === 'elite') { const el = COMBOS['elite' + sx]; const ks = Object.keys(el); keys = el[ks[ri(S.rng, 0, ks.length - 1)]][S.explore >= 60 ? 1 : 0]; }
  else keys = COMBOS[a2 ? 'boss2' : 'boss'][S.boss];
  const hp0 = S.party.reduce((s, m) => s + (m.alive ? m.hp : 0), 0);
  const r = fight(S.party, keys, S.rng, S.opt);
  const hp1 = S.party.reduce((s, m) => s + (m.alive ? m.hp : 0), 0);
  const k = kind === 'first' ? 'battle' : kind;
  const L = S.log.fights[k] || (S.log.fights[k] = { n: 0, win: 0, turns: 0, lost: 0, deaths: 0, timeout: 0, dealt: 0, taken: 0, waste: 0, apLeft: 0, cards: 0 });
  L.waste += r.waste; L.apLeft += r.apLeft; L.cards += r.cards; L.dealt += r.dealt; L.taken += r.taken; L.n++; L.win += r.win ? 1 : 0; L.turns += r.turns; L.lost += hp0 - hp1; L.deaths += r.deaths; L.timeout += r.timeout ? 1 : 0;
  const ck = keys.join('+'); const C = S.log.combos[ck] || (S.log.combos[ck] = { n: 0, lost: 0, turns: 0, deaths: 0 });
  C.n++; C.lost += hp0 - hp1; C.turns += r.turns; C.deaths += r.deaths;
  if (!r.win) return false;
  if (kind === 'boss') { S.gold += R.goldBoss + (S.act - 1) * 50; if (S.rng() < R.equipBoss) gainEquip(S, 2 + (S.rng() < 0.3 ? 1 : 0)); return true; }
  S.gold += kind === 'elite' ? R.goldElite : R.goldBattle;
  const drop = kind === 'elite' ? R.dropElite : R.dropNormal;
  if (kind === 'first' && S.firstFight || S.rng() < drop) {
    const mons = keys.filter(x => ESS_BY_MONSTER[x]); const m = mons[Math.floor(S.rng() * mons.length)];
    if (m) gainEss(S, ESS_BY_MONSTER[m]);
    else if (a2) gainEss(S, commonEss(S, [30, 50, 18, 2])[0]); // 2막 고유 정수는 시뮬레이터에 없어 공용 희귀 위주로 대신
  }
  S.firstFight = false;
  if (kind === 'elite') { S.log.relic++; if (S.rng() < R.equipElite) gainEquip(S, 1 + (S.rng() < 0.4 ? 1 : 0)); }
  return true;
}

function avgHp(S) { const a = S.party.filter(m => m.alive); return a.reduce((s, m) => s + m.hp / m.maxhp, 0) / a.length; }
function score(S, type) {
  const h = avgHp(S); const alive = S.party.filter(m => m.alive).length;
  switch (type) {
    case 'camp': return S.food >= R.campFood + alive ? (1 - h) * 120 - 15 : -50;
    case 'elite': return h > 0.75 ? 45 : h > 0.6 ? 5 : -40;
    case 'battle': return 30 - (1 - h) * 40;
    case 'chest': return 40;
    case 'shop': return S.gold >= 50 ? 38 : 8;
    case 'event': return 32;
    default: return 26;
  }
}

function enter(S) {
  const alive = S.party.filter(m => m.alive);
  if (S.food >= alive.length) S.food -= alive.length;
  else { S.food = 0; S.log.starve++; for (const m of alive) { m.hp -= R.starve; if (m.hp <= 0) { m.alive = false; S.log.deathsOut++; } } }
  S.rooms++;
}

function room(S, type) {
  enter(S); if (!S.party.some(m => m.alive)) return false;
  S.log.types[type] = (S.log.types[type] || 0) + 1;
  switch (type) {
    case 'battle': case 'elite': return battle(S, type);
    case 'camp': if (S.food >= R.campFood) { S.food -= R.campFood; for (const m of S.party) if (m.alive) m.hp = Math.min(m.maxhp, m.hp + Math.floor(m.maxhp * R.campHeal)); } return true;
    case 'chest': {
      const c = pickW(S.rng, R.chest);
      if (c === 'essence') gainEss(S, commonEss(S, R.essGrade.chest)[0]);
      else if (c === 'equip') gainEquip(S, pickW(S.rng, [[0, 50], [1, 32], [2, 14], [3, 4]]));
      else if (c === 'relic') S.log.relic++;
      else for (const m of S.party) if (m.alive) { m.hp -= R.trapDmg; if (m.hp <= 0) { m.alive = false; S.log.deathsOut++; } }
      return S.party.some(m => m.alive);
    }
    case 'shop': {
      const offers = [0, 1, 2].map(() => commonEss(S, R.essGrade.shop)).sort((a, b) => b[1] - a[1]);
      for (const [k, g] of offers) if (S.gold >= R.essPrice[g] + 20) { S.gold -= R.essPrice[g]; gainEss(S, k); S.log.bought++; break; }
      const want = Math.max(0, 14 - S.food); const can = Math.min(want, Math.floor(S.gold / R.foodPrice)); S.food += can; S.gold -= can * R.foodPrice;
      return true;
    }
    case 'event': {
      const r = S.rng();
      if (r < 0.4) S.gold += 40;
      else if (r < 0.7) { gainEss(S, commonEss(S, R.essGrade.chest)[0]); for (const m of S.party) if (m.alive) m.hp = Math.max(1, m.hp - 10); }
      else S.food += 2;
      return true;
    }
  }
  return true;
}

function act1(seed, opt) {
  const rng = rng32(seed);
  const S = { rng, opt: opt || {}, act: 1, party: [member('A'), member('B')], food: R.foodStart, gold: 0, explore: 0, rooms: 0, firstFight: true,
    seen: new Set(), lastCombo: '', boss: ['bell', 'digger', 'bride'][Math.floor(rng() * 3)],
    log: { fights: {}, combos: {}, types: {}, ess: 0, merge: 0, equip: 0, relic: 0, bought: 0, starve: 0, deathsOut: 0 } };
  if (S.opt.startEss) for (const k of S.opt.startEss) gainEss(S, k);
  return playAct(S);
}
// 한 막 진행 (S.act 로 1막·2막 구분). town.js 가 2막에서 다시 부른다.
function playAct(S) {
  const rng = S.rng;
  // 첫 방
  if (!(enter(S), battle(S, 'first'))) return end(S, false, 'first');
  S.explore += ri(rng, R.gainMin, R.gainMax);
  while (S.explore < R.need) {
    const n = pickW(rng, R.candN);
    const w = R.rooms.map(([t, x]) => [t, t === 'camp' && S.explore >= R.need * 0.85 ? x * 2 : x]);
    const cands = []; for (let i = 0; i < n; i++) { const t = pickW(rng, w); cands.push([t, rng() < R.revealP]); }
    const sc = cands.map(([t, rev]) => [t, rev ? score(S, t) : score(S, '?')]);
    sc.sort((a, b) => b[1] - a[1]);
    if (!room(S, sc[0][0])) return end(S, false, sc[0][0]);
    S.explore += ri(rng, R.gainMin, R.gainMax);
  }
  // 보스 전 상점이 없으므로 그대로 보스
  enter(S); if (!S.party.some(m => m.alive)) return end(S, false, 'starve');
  const ok = battle(S, 'boss');
  return end(S, ok, ok ? null : 'boss');
}
function end(S, win, where) {
  return { win, where, boss: S.boss, rooms: S.rooms, gold: S.gold, food: S.food, alive: S.party.filter(m => m.alive).length,
    hp: S.party.filter(m => m.alive).map(m => m.hp / m.maxhp), ess: S.party.reduce((s, m) => s + m.ess.length, 0), log: S.log, party: S.party };
}

function summary(N, seed0, opt) {
  const res = []; for (let i = 0; i < N; i++) res.push(act1(seed0 + i * 7919, opt));
  const pct = x => (100 * x).toFixed(1) + '%';
  const avg = (f, l) => { l = l || res; return l.length ? l.reduce((s, r) => s + f(r), 0) / l.length : 0; };
  const out = [];
  out.push(`판 수 ${N} · 1막 클리어 ${pct(avg(r => r.win ? 1 : 0))}`);
  const where = {}; for (const r of res) if (!r.win) where[r.where] = (where[r.where] || 0) + 1;
  out.push('패배 위치: ' + Object.entries(where).map(([k, v]) => `${k} ${pct(v / N)}`).join(', '));
  for (const b of ['bell', 'digger', 'bride']) {
    const l = res.filter(r => r.boss === b && (r.win || r.where === 'boss'));
    out.push(`보스 ${b}: 도달 ${l.length}, 승리 ${pct(avg(r => r.win ? 1 : 0, l))}`);
  }
  const W = res.filter(r => r.win);
  out.push(`클리어한 판: 방 ${avg(r => r.rooms, W).toFixed(1)} · 생존 ${avg(r => r.alive, W).toFixed(2)}명 · 남은 체력 ${pct(avg(r => r.hp.reduce((a, b) => a + b, 0) / r.hp.length, W))} · 골드 ${avg(r => r.gold, W).toFixed(0)} · 식량 ${avg(r => r.food, W).toFixed(1)} · 정수 ${avg(r => r.ess, W).toFixed(1)}개(합침 ${avg(r => r.log.merge, W).toFixed(1)}) · 장비 ${avg(r => r.log.equip, W).toFixed(1)} · 유물 ${avg(r => r.log.relic, W).toFixed(1)}`);
  out.push(`1명 이상 사망한 판(클리어 중): ${pct(avg(r => r.alive < 2 ? 1 : 0, W))} · 굶주림 겪은 판: ${pct(avg(r => r.log.starve > 0 ? 1 : 0))}`);
  const F = {}; for (const r of res) for (const [k, v] of Object.entries(r.log.fights)) { const f = F[k] || (F[k] = { n: 0, win: 0, turns: 0, lost: 0, deaths: 0, timeout: 0, dealt: 0, taken: 0, waste: 0, apLeft: 0, cards: 0 }); for (const x in v) f[x] += v[x]; }
  for (const [k, f] of Object.entries(F)) out.push(`전투 ${k}: ${f.n}회 · 승률 ${pct(f.win / f.n)} · 평균 ${(f.turns / f.n).toFixed(1)}턴 · 잃은 체력 ${(f.lost / f.n).toFixed(1)} · 사망 ${(f.deaths / f.n).toFixed(3)} · 시간초과 ${f.timeout} · 턴당 준 피해 ${(f.dealt / f.turns).toFixed(1)} · 턴당 받은 피해 ${(f.taken / f.turns).toFixed(1)} · 턴당 카드 ${(f.cards / f.turns).toFixed(2)} · 턴 시작 남은 행동력 ${(f.apLeft / f.turns).toFixed(1)} · 넘쳐 버린 행동력 ${(f.waste / f.turns).toFixed(1)}`);
  const C = {}; for (const r of res) for (const [k, v] of Object.entries(r.log.combos)) { const c = C[k] || (C[k] = { n: 0, lost: 0, turns: 0, deaths: 0 }); for (const x in v) c[x] += v[x]; }
  out.push('조합별 (잃은 체력 / 턴 / 사망):');
  for (const [k, c] of Object.entries(C).sort((a, b) => b[1].lost / b[1].n - a[1].lost / a[1].n)) out.push(`  ${k.padEnd(28)} ${String(c.n).padStart(5)}회  ${(c.lost / c.n).toFixed(1).padStart(5)} / ${(c.turns / c.n).toFixed(1)} / ${(c.deaths / c.n).toFixed(3)}`);
  return out.join('\n');
}

module.exports = { act1, playAct, end, summary, member, gainEss, gainEquip, commonEss, retrait, rng32, pickW };
if (require.main === module) {
  const N = +process.argv[2] || 1000, seed = +process.argv[3] || 1;
  console.log(summary(N, seed));
}
