// 1막 한 판 시뮬레이션. 사용: node tools/sim/run.js [판 수] [씨앗]
'use strict';
const { R, E, COMBOS, ESS, ESS_BY_MONSTER, ESS_BY_BOSS, COMMON_BY_GRADE } = require('./data');
const { fight } = require('./fight');
const X = require('./extra');
let EV = null; // events.js (순환 require 를 피해 나중에 읽는다)

function rng32(seed) { let s = seed >>> 0; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function pickW(rng, list) { let s = 0; for (const [, w] of list) s += w; let r = rng() * s; for (const [x, w] of list) { r -= w; if (r < 0) return x; } return list[0][0]; }
const ri = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));

function member(name) {
  return { side: 'p', name, maxhp: R.hp, hp: R.hp, atk: R.atk, def: R.def, mag: R.mag, shield: 0, st: {}, fresh: new Set(),
    alive: true, ess: [], tr: {}, eq: 0, minion: 0, gear: {}, fx: new Set(), gearLv: {}, marks: [] };
}
function retrait(m) { m.tr = {}; for (const e of m.ess) Object.assign(m.tr, ESS[e.key].trait); }
// ───── 정수 (슬롯 4, 보유 칸 20, 몬스터 정수는 합치지 않고 다른 대원에게) ─────
const MON_ESS = new Set([...Object.values(ESS_BY_MONSTER), ...Object.values(ESS_BY_BOSS)]);
const GV = [1.0, 1.5, 2.1, 2.8]; // AI가 보는 등급별 가치
const eVal = e => GV[ESS[e.key].g] * (1 + 0.15 * (e.lv || 0));
function weakest(S) { let w = null; for (const m of S.party) if (m.alive) for (const e of m.ess) { const v = eVal(e); if (!w || v < w.v) w = { m, e, v }; } return w; }
function canGet(S, key) { return !MON_ESS.has(key) || S.party.some(m => m.alive && !m.ess.some(e => e.key === key)); } // 살아 있는 대원이 모두 가지면 후보에서 빠진다
function equipTo(S, m, key) {
  m.ess.push({ key, lv: MON_ESS.has(key) ? R.monLv : 0, mon: MON_ESS.has(key) }); // 몬스터·보스 정수: 강화 불가, 수치 고정
  const t = ESS[key].trait; if (t.hp) { m.maxhp += t.hp; m.hp += t.hp; } if (t.hpPct) { const v = Math.floor(m.maxhp * t.hpPct); m.maxhp += v; m.hp += v; m.hpPctV = v; }
  retrait(m); S.log.ess++;
}
function gainEss(S, key) {
  const alive = S.party.filter(m => m.alive);
  if (!MON_ESS.has(key)) { const e = alive.flatMap(m => m.ess).find(x => x.key === key && x.lv < 3); if (e) { e.lv++; S.log.merge++; return; } } // 공용: 합쳐서 강화
  const m = alive.filter(x => x.ess.length < R.slots && !x.ess.some(e => e.key === key)).sort((a, b) => a.ess.length - b.ess.length)[0];
  if (!m) { S.essInv = S.essInv || []; if (S.essInv.length < R.essInvMax) S.essInv.push(key); S.log.full = (S.log.full || 0) + 1; return; } // 슬롯이 가득: 보유 칸으로
  equipTo(S, m, key);
}
function removeEss(S, m, e) { // 정수 제거 (신전·방랑 상인·이벤트·유물): 카드도 사라지고 기본 카드가 되살아난다
  m.ess.splice(m.ess.indexOf(e), 1); const t = ESS[e.key].trait; if (t.hp || t.hpPct) { m.maxhp -= t.hp || m.hpPctV || 0; m.hp = Math.max(1, Math.min(m.hp, m.maxhp)); }
  retrait(m); S.log.removed = (S.log.removed || 0) + 1;
}
function pickEss(S, cands, canRemove) { // 후보 중 1개 고르기 또는 넘기기 (AI). canRemove = 엘리트·보스: 대신 정수 1개 제거를 고를 수 있다
  let best = null, bv = 0; const w = weakest(S);
  for (const k of cands) {
    const g = ESS[k].g, mon = MON_ESS.has(k); let v;
    if (!mon && S.party.some(m => m.alive && m.ess.some(e => e.key === k && e.lv < 3))) v = GV[g] * 0.45; // 합쳐서 강화 (슬롯을 쓰지 않는다)
    else if (S.party.some(m => m.alive && m.ess.length < R.slots && !m.ess.some(e => e.key === k))) v = GV[g] * (mon ? R.essReward.monVal : 1);
    else v = (S.essInv || []).length < R.essInvMax && w ? Math.max(0, GV[g] - w.v - 0.3) * 0.5 : 0; // 보유 칸으로 (나중에 제거하고 바꿔 끼울 후보)
    if (v > bv) { bv = v; best = k; }
  }
  if (canRemove && w) { // 제거를 고르면 보유 칸의 더 좋은 정수로 바꿔 끼운다
    const inv = S.essInv || []; const ok = inv.filter(k => !w.m.ess.some(e => e.key === k && e !== w.e)).sort((a, b) => ESS[b].g - ESS[a].g)[0];
    if (ok && GV[ESS[ok].g] - w.v - 0.3 > bv && tryRemove(S, 0)) { S.log.rwRemove = (S.log.rwRemove || 0) + 1; return null; }
  }
  if (best) gainEss(S, best); else S.log.skip = (S.log.skip || 0) + 1;
  return best;
}
function tryRemove(S, price) { // 보유 칸에 더 좋은 정수가 있으면 가장 약한 장착 정수를 빼고 바꿔 끼운다. price(등급) 또는 0
  const inv = S.essInv || []; const w = weakest(S); if (!inv.length || !w) return null;
  const ok = inv.filter(k => !w.m.ess.some(e => e.key === k && e !== w.e)).sort((a, b) => ESS[b].g - ESS[a].g)[0];
  if (!ok || GV[ESS[ok].g] < w.v + 0.4) return null;
  const p = price ? price(ESS[w.e.key].g) : 0; if (S.gold < p + 20 && p > 0) return null; S.gold -= p;
  removeEss(S, w.m, w.e); inv.splice(inv.indexOf(ok), 1); equipTo(S, w.m, ok); return w.m;
}
function fillInv(S) { // 빈 슬롯이 생기면 보유 정수를 장착한다
  const inv = S.essInv || [];
  for (const k of [...inv].sort((a, b) => ESS[b].g - ESS[a].g)) { const m = S.party.filter(x => x.alive && x.ess.length < R.slots && !x.ess.some(e => e.key === k))[0]; if (m) { inv.splice(inv.indexOf(k), 1); equipTo(S, m, k); } }
}
function commonCands(S, table, c, n) { for (let i = 0; c.length < n && i < 30; i++) { const [k] = commonEss(S, table); if (!c.includes(k)) c.push(k); } return c; }
function essReward(S, kind, keys, eliteKey) { // 전투 정수 보상: 후보 3개 (essences.md "전투 정수 보상")
  const RW = R.essReward, c = []; const add = k => { if (k && !c.includes(k) && canGet(S, k)) c.push(k); };
  const mons = [...new Set(keys.filter(x => ESS_BY_MONSTER[x] && !E[x].elite).map(x => ESS_BY_MONSTER[x]))].filter(k => canGet(S, k));
  for (let i = mons.length - 1; i > 0; i--) { const j = Math.floor(S.rng() * (i + 1)); [mons[i], mons[j]] = [mons[j], mons[i]]; }
  const gk = kind === 'boss' ? 'boss' : kind === 'elite' ? 'elite' : 'battle';
  if (kind === 'boss') { add(ESS_BY_BOSS[S.boss]); const el = Object.keys(COMBOS[S.act === 2 ? 'elite2' : 'elite']).map(k => ESS_BY_MONSTER[k]).filter(k => k && canGet(S, k)); add(el[Math.floor(S.rng() * el.length)]); }
  else if (kind === 'elite') add(ESS_BY_MONSTER[eliteKey]);
  else { if (kind === 'first' && S.firstFight || S.rng() < RW.mon1) add(mons[0]); if (S.rng() < RW.mon2) add(mons[1]); }
  commonCands(S, RW.grade[gk][Math.min(2, S.act)], c, 3);
  return pickEss(S, c, kind === 'elite' || kind === 'boss');
}
// ───── 장비 (파티 보유, 대원당 4칸) ─────
const SLOTS = ['wpn', 'head', 'body', 'legs'];
function genItem(S, g) { // 공용 장비 (equipment-common.md): 그 등급 중 무작위, 2막 이후 스탯 ×1.25
  const l = Object.keys(X.COMMON_GEAR).filter(k => X.COMMON_GEAR[k].g === g); const key = l[Math.floor(S.rng() * l.length)]; const d = X.COMMON_GEAR[key];
  const s = {}; for (const [k, v] of Object.entries(d.s)) s[k] = S.act >= 2 ? Math.round(v * 1.25) : v;
  S.log.common = S.log.common || {}; S.log.common[key] = (S.log.common[key] || 0) + 1;
  return { key, g, slot: d.slot, s, fx: d.fx, card: d.card, lv: 0, n: d.n };
}
function uniqItem(key) { const d = X.GEAR[key]; return { key, g: d.g, slot: d.slot, s: { ...d.s }, fx: d.fx, lv: 0, n: d.n }; }
const ival = it => (it.s.hp || 0) / 10 + (it.s.atk || 0) + (it.s.def || 0) + (it.s.mag || 0) + 2.5 * it.fx.length;
function applyItem(m, it, sign) {
  const k = sign * (1 + 0.15 * it.lv);
  for (const [st, v] of Object.entries(it.s)) { if (st === 'hp') { m.maxhp += v * k; m.hp = Math.max(1, m.hp + v * k); } else m[st] += v * k; }
}
function refx(m) { m.fx = new Set(); m.gearLv = {}; for (const it of Object.values(m.gear)) { for (const f of it.fx) m.fx.add(f); m.gearLv[it.key] = it.lv; } m.eq = Object.keys(m.gear).length; }
function equipItem(S, it) { // 가장 이득이 큰 대원에게 입힌다. 밀려난 장비는 인벤토리로
  let best = null, bv = 0;
  for (const m of S.party.filter(x => x.alive)) { const cur = m.gear[it.slot]; const v = ival(it) - (cur ? ival(cur) : 0) + (cur ? 0 : 0.5); if (v > bv) { bv = v; best = m; } }
  if (!best) { (S.inv || (S.inv = [])).push(it); return false; }
  const cur = best.gear[it.slot]; if (cur) { applyItem(best, cur, -1); (S.inv || (S.inv = [])).push(cur); }
  best.gear[it.slot] = it; applyItem(best, it, 1); refx(best); return true;
}
function upgradeItem(m, it) { applyItem(m, it, -1); it.lv++; applyItem(m, it, 1); refx(m); }
function gainEquip(S, g) { S.log.equip++; return equipItem(S, genItem(S, g)); }
function gainGear(S, mon) { const l = X.GEAR_BY_MONSTER[mon]; if (!l) return; S.log.equip++; S.log.uniq = (S.log.uniq || 0) + 1; equipItem(S, uniqItem(l[Math.floor(S.rng() * l.length)])); }
// ───── 유물 ─────
function gainRelic(S, table) {
  S.relics = S.relics || new Set(); S.log.relic++;
  let g = pickW(S.rng, table.map((w, i) => [i, w]));
  for (; g >= 0; g--) { const l = Object.keys(X.RELICS).filter(k => X.RELICS[k].g === g && !S.relics.has(k)); if (l.length) { const k = l[Math.floor(S.rng() * l.length)]; S.relics.add(k); if (k === 'tongs') tryRemove(S, 0); return; } } // 장의사의 집게: 얻을 때 정수 1개 제거
  S.gold += 100;
}
// ───── 각인 ─────
function addMark(m, k, d) { // d: 전투 수 / 'act' / 'perm'
  if (!m || !m.alive) return; const cur = m.marks.find(x => x.k === k);
  const len = x => x === 'perm' ? 1e9 : x === 'act' ? 1e6 : x;
  if (cur) { if (len(d) > len(cur.d)) cur.d = d; return; }
  if (m.marks.length >= 4) return;
  m.marks.push({ k, d });
  if (k === 'bloodGuard') { m.maxhp += 15; m.hp += 15; } if (k === 'frail') { m.maxhp -= 15; m.hp = Math.max(1, m.hp - 15); }
}
function dropMark(m, x) { m.marks.splice(m.marks.indexOf(x), 1); if (x.k === 'bloodGuard') { m.maxhp -= 15; m.hp = Math.min(m.hp, m.maxhp); } if (x.k === 'frail') m.maxhp += 15; }
function tickMarks(S, kind) { for (const m of S.party) for (const x of m.marks.slice()) { if (kind === 'battle' && typeof x.d === 'number') { x.d--; if (x.d <= 0) dropMark(m, x); } if (kind === 'act' && x.d === 'act') dropMark(m, x); } }
const CURSES = new Set(['grudge', 'frail', 'plague', 'blur', 'hunger', 'dryWound']);
function commonEss(S, grades) { const g = pickW(S.rng, grades.map((w, i) => [i, w])); const l = COMMON_BY_GRADE[g]; return [l[Math.floor(S.rng() * l.length)], g]; }

function pickCombo(S, pool) {
  const list = pool.filter(([c]) => c.join() !== S.lastCombo).map(([c, w]) => [c, S.seen.has(c.join()) ? w / 2 : w]);
  const c = pickW(S.rng, list); S.lastCombo = c.join(); S.seen.add(c.join()); return c;
}

function battle(S, kind, forced) {
  let keys; let eliteKey = null;
  const a2 = S.act === 2, sx = a2 ? '2' : '';
  if (forced) keys = forced;
  else if (S.act === 1 && kind !== 'elite' && kind !== 'boss' && (S.solo || 0) < R.soloFights) { S.solo = (S.solo || 0) + 1; keys = pickCombo(S, COMBOS.solo); if (S.solo === R.soloFights) S.needFirst = true; }
  else if (kind === 'battle' && S.needFirst) { S.needFirst = false; keys = pickCombo(S, COMBOS.first); } // 1마리 전투 다음은 쉬운 2마리
  else if (kind === 'first') keys = pickCombo(S, COMBOS['first' + sx]);
  else if (kind === 'battle') keys = pickCombo(S, !S.allThree && S.rng() < (S.pieces >= R.piece.deep ? 0.4 : 0.6) ? COMBOS['two' + sx] : COMBOS['three' + sx]);
  else if (kind === 'elite') { const el = COMBOS['elite' + sx]; const ks = Object.keys(el); eliteKey = ks[ri(S.rng, 0, ks.length - 1)]; keys = el[eliteKey][S.pieces >= R.piece.deep ? 1 : 0]; }
  else { keys = COMBOS[a2 ? 'boss2' : 'boss'][S.boss]; if (S.bossOpt && S.bossOpt.coffin && S.boss === 'digger') keys = ['coffin', 'digger']; }
  const hp0 = S.party.reduce((s, m) => s + (m.alive ? m.hp : 0), 0);
  S.log.trig = S.log.trig || {};
  if (S.opt.noExtra) { for (const m of S.party) m.fx = new Set(); }
  const r = fight(S.party, keys, S.rng, { gold: S.gold, foodSpare: S.food - S.party.filter(m => m.alive).length * 4, hpMul: (R.eHp[S.act] || 1) * (R.kindMul[kind === 'elite' ? 'elite' : 'battle'] && kind !== 'boss' ? R.kindMul[kind === 'elite' ? 'elite' : 'battle'].hp : 1), atkMul: (R.eAtk[S.act] || 1) * (kind !== 'boss' ? R.kindMul[kind === 'elite' ? 'elite' : 'battle'].atk : 1), ...S.opt, relics: S.opt.noExtra ? new Set() : S.relics, trig: S.log.trig, bossOpt: S.bossOpt });
  tickMarks(S, 'battle');
  const hp1 = S.party.reduce((s, m) => s + (m.alive ? m.hp : 0), 0);
  const k = kind === 'first' ? 'battle' : kind;
  const L = S.log.fights[k] || (S.log.fights[k] = { n: 0, win: 0, turns: 0, lost: 0, deaths: 0, timeout: 0, dealt: 0, taken: 0, waste: 0, apLeft: 0, cards: 0 });
  L.waste += r.waste; L.apLeft += r.apLeft; L.cards += r.cards; L.dealt += r.dealt; L.taken += r.taken; L.n++; L.win += r.win ? 1 : 0; L.turns += r.turns; L.lost += hp0 - hp1; L.deaths += r.deaths; L.timeout += r.timeout ? 1 : 0;
  const ck = keys.join('+'); const C = S.log.combos[ck] || (S.log.combos[ck] = { n: 0, lost: 0, turns: 0, deaths: 0 });
  C.n++; C.lost += hp0 - hp1; C.turns += r.turns; C.deaths += r.deaths;
  S.gold += r.gold || 0; S.food = Math.max(0, S.food + (r.food || 0));
  if (!r.win) return false;
  S.food += R.foodWin;
  if (S.party.some(m => m.alive && m.tr.winGold)) S.gold += 8; // 환전상
  { const k = Math.max(0, ...S.party.filter(m => m.alive).map(m => m.tr.postHeal || 0)); if (k) for (const m of S.party) if (m.alive) m.hp = Math.min(m.maxhp, m.hp + Math.floor(m.maxhp * k)); } // 힐러: 전투 뒤 돌보기 (가장 높은 1개)
  if (kind === 'boss') { S.gold += R.goldBoss + (S.act - 1) * 50; gainRelic(S, X.RELIC_GRADE.boss); if (S.rng() < R.equipBoss) gainGear(S, S.boss); essReward(S, kind, keys); return true; }
  S.gold += kind === 'elite' ? R.goldElite : R.goldBattle;
  essReward(S, kind, keys, eliteKey);
  S.firstFight = false;
  if (kind !== 'elite' && R.equipBattle && S.rng() < R.equipBattle[Math.min(2, S.act)]) gainEquip(S, pickW(S.rng, R.equipBattleG[Math.min(2, S.act)].map((w, i) => [i, w])));
  if (kind === 'elite') { gainRelic(S, X.RELIC_GRADE.elite); if (S.rng() < R.equipElite) gainGear(S, eliteKey); }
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
    case 'series': return 42;
    default: return 26;
  }
}

function enter(S) {
  const alive = S.party.filter(m => m.alive);
  const need = alive.length + alive.filter(m => m.marks.some(x => x.k === 'hunger')).length + (S.ashRain ? 1 : 0)
    - (S.relics && S.relics.has('staff') && alive.length >= 2 ? 1 : 0); // 여행자의 지팡이: 식량 소모 -1 (최소 1)
  if (S.food >= need) S.food -= need;
  else { S.food = 0; S.log.starve++; for (const m of alive) { m.hp -= R.starve; if (m.hp <= 0) { m.alive = false; S.log.deathsOut++; } } }
  S.rooms++;
}

function room(S, type) {
  enter(S); if (!S.party.some(m => m.alive)) return false;
  S.log.types[type] = (S.log.types[type] || 0) + 1;
  switch (type) {
    case 'battle': case 'elite': return battle(S, type);
    case 'camp': if (S.relics && S.relics.has('censer') && avgHp(S) > 0.75 && tryRemove(S, 0)) return true; // 재 묻은 향로: 회복 대신 정수 1개 제거
      if (S.food >= R.campFood) { S.food -= R.campFood; { const k = R.campHeal + (S.party.some(m => m.alive && m.tr.cook) ? 0.15 : 0); for (const m of S.party) if (m.alive) m.hp = Math.min(m.maxhp, m.hp + Math.floor(m.maxhp * k)); } } return true; // 요리사: 야영지 회복 +15%p
    case 'chest': {
      const c = pickW(S.rng, R.chest);
      if (c === 'essence') pickEss(S, commonCands(S, R.essGrade.chest, [], 3)); // 정수 상자: 3개 중 1개
      else if (c === 'equip') gainEquip(S, pickW(S.rng, [[0, 50], [1, 32], [2, 14], [3, 4]]));
      else if (c === 'relic') gainRelic(S, X.RELIC_GRADE.chest);
      else for (const m of S.party) if (m.alive) { m.hp -= R.trapDmg; if (m.hp <= 0) { m.alive = false; S.log.deathsOut++; } }
      return S.party.some(m => m.alive);
    }
    case 'shop': {
      const offers = [0, 1, 2].map(() => commonEss(S, R.essGrade.shop)).sort((a, b) => b[1] - a[1]);
      for (const [k, g] of offers) if (S.gold >= R.essPrice[g] + 20) { S.gold -= R.essPrice[g]; gainEss(S, k); S.log.bought++; break; }
      tryRemove(S, g => R.removeMerchant[g]); // 방랑 상인 정수 제거 (1번)
      const want = Math.max(0, 14 - S.food); const can = Math.min(want, Math.floor(S.gold / R.foodPrice)); S.food += can; S.gold -= can * R.foodPrice;
      return true;
    }
    case 'event': case 'series':
      if (S.opt.noEvents) { const r = S.rng(); if (r < 0.4) S.gold += 40; else if (r < 0.7) { pickEss(S, commonCands(S, R.essGrade.chest, [], 3)); for (const m of S.party) if (m.alive) m.hp = Math.max(1, m.hp - 10); } else S.food += 2; return true; }
      EV = EV || require('./events'); return EV.event(S, type === 'series');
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
  const P = R.piece, C = R.pieceCost; Object.assign(S, { pieces: 0, since: 1, pieceOpen: false, pieceLast: null, skipped: 0 });
  while (S.pieces < P.need) {
    const n = Math.min(4, pickW(rng, R.candN) + (S.mapPlus ? 1 : 0));
    const w = R.rooms.filter(([t]) => !(t === 'elite' && S.act === 1 && (S.solo || 0) < R.soloFights)).map(([t, x]) => [t, t === 'camp' && S.pieces >= P.need - 1 ? x * 2 : x]);
    const guide = S.party.some(m => m.alive && m.marks.some(x => x.k === 'guide')) ? 0.1 : 0;
    const gear = S.party.some(m => m.alive && m.fx.has('tape')) ? 0.15 : 0;
    const cands = []; for (let i = 0; i < n; i++) { const t = pickW(rng, w); cands.push([t, S.revealAll || S.revealNext || rng() < R.revealP + guide + gear + (S.revealBonus ? 0.2 : 0)]); }
    S.revealNext = false;
    if (S.series && S.series.wait <= 0) cands[cands.length - 1] = ['series', true];
    const sc = cands.map(([t, rev]) => [t, rev ? score(S, t) : score(S, '?')]);
    let pk = null; // 조각 방: 첫 후보를 바꾼다
    if (S.pieceOpen || rng() < P.chance[Math.min(S.since, P.chance.length - 1)]) {
      pk = pickW(rng, P.kinds.filter(([k]) => k !== S.pieceLast && !(k === 'guard' && S.act === 1 && (S.solo || 0) < R.soloFights))); S.pieceOpen = true; S.pieceLast = pk;
      const h = avgHp(S); sc[0] = ['piece', S.skipped >= 4 ? 999 : pk === 'guard' ? (h > 0.75 ? 60 : h > 0.6 ? 20 : -20) : (h > 0.55 || (pk === 'lock' && S.keys) || S.gold >= 90 ? 60 : -10)];
    }
    sc.sort((a, b) => b[1] - a[1]);
    if (S.series) S.series.wait--;
    const go = sc[0][0];
    if (go === 'piece') {
      S.log.types['piece_' + pk] = (S.log.types['piece_' + pk] || 0) + 1; S.skipped = 0;
      if (pk === 'guard') { if (!room(S, 'elite')) return end(S, false, 'guard'); if (rng() < P.key.elite) S.keys = (S.keys || 0) + 1; }
      else { enter(S); if (!S.party.some(m => m.alive)) return end(S, false, 'starve');
        const hurt = k => { for (const m of S.party) if (m.alive) m.hp = Math.max(1, m.hp - Math.floor(m.maxhp * k)); };
        if (pk === 'lock') { if (S.keys) S.keys--; else if (S.gold >= C.door + 40) S.gold -= C.door; else hurt(C.lock); }
        else { const e = Math.floor(rng() * 3); if (e === 1 && S.gold >= C.gold + 20) S.gold -= C.gold; else if (e === 1 && S.food >= C.food + 10) S.food -= C.food; else if (e === 2) { const m = S.party.filter(x => x.alive).sort((a, b) => b.hp - a.hp)[0]; m.hp = Math.max(1, m.hp - Math.floor(m.maxhp * C.one)); } else hurt(e === 1 ? C.gate : C.all); } }
      S.pieces++; S.since = 0; S.pieceOpen = false; S.food += R.pieceFood;
    } else { if (S.pieceOpen) S.skipped++; if (!room(S, go)) return end(S, false, go); S.since++; if (rng() < (P.key[go] || 0)) S.keys = (S.keys || 0) + 1; }
  }
  if (S.series && S.series.actOnly) S.series = null; // 막 고유 시리즈는 보스를 잡으면 끊긴다
  // 보스 전 상점이 없으므로 그대로 보스
  enter(S); if (!S.party.some(m => m.alive)) return end(S, false, 'starve');
  const ok = battle(S, 'boss');
  tickMarks(S, 'act'); S.ashRain = false; S.allThree = false; S.revealAll = false; S.mapPlus = false; S.bossOpt = null;
  return end(S, ok, ok ? null : 'boss');
}
function end(S, win, where) {
  return { win, where, boss: S.boss, rooms: S.rooms, gold: S.gold, food: S.food, alive: S.party.filter(m => m.alive).length,
    hp: S.party.filter(m => m.alive).map(m => m.hp / m.maxhp), ess: S.party.reduce((s, m) => s + m.ess.length, 0), log: S.log, party: S.party, S };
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

module.exports = { MON_ESS, pickEss, tryRemove, fillInv, removeEss, commonCands, canGet, act1, playAct, end, summary, member, gainEss, gainEquip, gainGear, gainRelic, equipItem, upgradeItem, uniqItem, applyItem, refx, ival, addMark, dropMark, CURSES, battle, commonEss, retrait, rng32, pickW, enter };
if (require.main === module) {
  const N = +process.argv[2] || 1000, seed = +process.argv[3] || 1;
  console.log(summary(N, seed));
}
