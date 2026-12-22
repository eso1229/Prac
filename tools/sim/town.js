// 1막 → 마을 → 2막 시뮬레이션. 사용: node tools/sim/town.js [판 수] [씨앗] [noTown]
// 마을 금액 실험용. 게임 코드가 아니다. 금액은 아래 T 에서 고친다.
'use strict';
const { R, COMMON_BY_GRADE } = require('./data');
const { act1, playAct, end, member, gainEss, rng32, pickW, equipItem, upgradeItem, ival, tryRemove, fillInv } = require('./run');
const X = require('./extra');

const T = {
  hireBase: 40, hireEss: 0.5, hireStat: 5,          // 영입: 기본 + 정수 가격 합 × 50% + 능력 점수 × 5
  essCount: [[1, 35], [2, 35], [3, 20], [4, 10]],
  temple: [25, 45, 70, 110], // 신전 정수 제거 (귀환마다 3번, 장의사의 집게면 반값)
  grade1: [70, 25, 5, 0], grade2: [50, 35, 13, 2],
  hp: [85, 115], st: [8, 12],                        // 매물 능력치 범위
  special: 0,                                        // 특별 매물(이벤트) 확률은 실험 옵션
  food: 5, foodTarget: 10,                           // 대원 1명당 식량 목표
  upgBase: [15, 25, 40, 65],                        // 장비 강화: 기본가 × 목표 단계
  refresh: [15, 15],                                 // 새로고침 첫 비용, 오를 때마다 +
  discount: 0,                                       // 상점 할인 이벤트 (0.2 = 20%)
};
if (process.env.SIM_T) Object.assign(T, JSON.parse(process.env.SIM_T));

const ri = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
function recruit(S, special, brother) {
  const m = member('R'); const rng = S.rng;
  const lo = special ? [100, 10] : [T.hp[0], T.st[0]];
  m.maxhp = m.hp = ri(rng, lo[0], T.hp[1]); m.atk = ri(rng, lo[1], T.st[1]); m.def = ri(rng, lo[1], T.st[1]); m.mag = ri(rng, lo[1], T.st[1]);
  const score = (m.maxhp - 100) / 10 + m.atk + m.def + m.mag - 30;
  let n = pickW(rng, T.essCount); if (special) n = Math.min(4, n + 1);
  const gt = special ? T.grade2 : T.grade1; let essCost = 0; const keys = [];
  if (brother) n = 2;
  for (let i = 0; i < n; i++) { const g = brother && i === 0 ? 2 : pickW(rng, gt.map((w, j) => [j, w])); const l = COMMON_BY_GRADE[g]; keys.push(l[Math.floor(rng() * l.length)]); essCost += R.essPrice[g]; }
  const price = Math.round((T.hireBase + essCost * T.hireEss + score * T.hireStat) * (1 - T.discount) * (brother ? 0.5 : 1));
  return { m, keys, price, value: n * 1.2 + score * 0.35 + 3 };
}

function town(S, L) {
  const alive = () => S.party.filter(m => m.alive);
  for (const m of alive()) m.hp = m.maxhp;            // 귀환하면 자동 풀 회복
  for (const m of S.party.filter(x => !x.alive)) { S.inv = (S.inv || []).concat(Object.values(m.gear)); m.gear = {}; } // 죽은 대원의 장비는 인벤토리로
  S.party = alive();
  L.goldIn += S.gold;
  const tw = S.town || {}; S.town = null;
  const cost = x => Math.round(x * (1 - T.discount));
  // 선술집: 3명이 될 때까지 영입, 여유 있으면 4명
  let offers = [0, 1, 2, 3].map(() => recruit(S, S.rng() < T.special));
  if (tw.brother) offers[0] = recruit(S, false, true);
  if (tw.hireDisc) offers[1].price = Math.round(offers[1].price * (1 - tw.hireDisc));
  let rc = T.refresh[0];
  for (let tries = 0; tries < 3 && S.party.length < 4; tries++) {
    const want = S.party.length < 3 ? 1 : (S.gold > 330 ? 1 : 0); if (!want) break;
    const afford = offers.filter(o => o.price <= S.gold - (S.party.length < 3 ? 30 : 150)).sort((a, b) => b.value / b.price - a.value / a.price);
    if (afford.length) { const o = afford[0]; S.gold -= o.price; L.hire++; L.hireGold += o.price;
      S.party.push(o.m); for (const k of o.keys) gainEssTo(S, o.m, k); offers.splice(offers.indexOf(o), 1); continue; }
    if (S.party.length < 3 && S.gold >= cost(rc) + 90) { S.gold -= cost(rc); L.refresh++; rc += T.refresh[1]; offers = [0, 1, 2, 3].map(() => recruit(S, false)); continue; }
    break;
  }
  // 신전: 보유 칸에 더 좋은 정수가 있으면 약한 정수를 빼고 바꿔 끼운다 (3번까지)
  fillInv(S); const half = S.relics && S.relics.has('tongs') ? 0.5 : 1;
  for (let i = 0; i < 3; i++) if (!tryRemove(S, g => cost(T.temple[g] * half))) break;
  // 정비 화면: 인벤토리 장비를 다시 입힌다
  const inv = S.inv || []; S.inv = []; for (const it of inv.sort((a, b) => ival(b) - ival(a))) equipItem(S, it);
  // 식량
  const need = Math.max(0, S.party.length * T.foodTarget - S.food); const buy = Math.min(need, Math.floor(S.gold / cost(T.food)));
  S.food += buy; S.gold -= buy * cost(T.food); L.food += buy;
  // 대장간: 장비 1번 (가장 좋은 장비)
  const eqs = S.party.flatMap(m => Object.values(m.gear).map(e => [m, e])).filter(([, e]) => e.lv < 3).sort((a, b) => ival(b[1]) - ival(a[1]));
  if (eqs.length) { const [m, e] = eqs[0]; const c = cost(T.upgBase[e.g] * (e.lv + 1)); if (S.gold >= c) { S.gold -= c; upgradeItem(m, e); L.upg++; L.upgGold += c; } }
  L.hasEq += eqs.length ? 1 : 0; L.goldLeft += S.gold;
}
function gainEssTo(S, m, k) { // 영입 대원이 들고 오는 정수: 그 대원에게 장착
  const saved = S.party; S.party = [m]; gainEss(S, k); S.party = saved;
}

function run(seed, noTown, opt) {
  const L0 = { goldIn: 0, hire: 0, hireGold: 0, refresh: 0, food: 0, upg: 0, upgGold: 0, goldLeft: 0, hasEq: 0 };
  if (T.gold) Object.assign(R, T.gold);
  const r1 = act1(seed, opt);
  const base = { relics: r1.S.relics ? r1.S.relics.size : 0, log: r1.log };
  if (!r1.win) return { a1: false, where1: r1.where, ...base };
  const S = r1.S;
  Object.assign(S, { act: 2, explore: 0, rooms: 0, firstFight: true, seen: new Set(), lastCombo: '', boss: ['twin', 'judge', 'cond'][seed % 3] });
  S.log.fights1 = S.log.fights; S.log.fights = {}; S.log.combos = {};
  const rooms1 = r1.rooms, food1 = S.food, starve1 = S.log.starve;
  const size1 = S.party.filter(m => m.alive).length; const gear1 = S.party.filter(m => m.alive).reduce((n, m) => n + Object.keys(m.gear).length, 0); const relicAtTown = [...(S.relics || [])];
  if (!noTown) town(S, L0); else { for (const m of S.party) if (m.alive) m.hp = m.maxhp; S.party = S.party.filter(m => m.alive); }
  require('./events').newAct(S);
  const size2 = S.party.length;
  const r2 = playAct(S);
  const gear = S.party.flatMap(m => Object.values(m.gear));
  return { a1: true, rooms1, rooms2: r2.rooms, food1, starve1, food2: S.food, starve2: S.log.starve - starve1, a2: r2.win, where: r2.where, L: L0, size1, size2, gold2: r2.gold, alive2: r2.alive, boss: S.boss, ...base, relics: S.relics ? S.relics.size : 0,
    uniq: gear.filter(g => X.GEAR[g.key]).length, gearN: gear.length, gear1, relicList: relicAtTown, gearList: gear.map(g => g.key), essList: S.party.flatMap(m => m.ess.map(e => e.key)) };
}

function report(N, seed, noTown, opt) {
  const res = []; for (let i = 0; i < N; i++) res.push(run(seed + i * 7919, noTown, opt));
  const A = res.filter(r => r.a1); const avg = (f, l = A) => l.length ? l.reduce((s, r) => s + f(r), 0) / l.length : 0; const pct = x => (100 * x).toFixed(1) + '%';
  const out = [];
  out.push(`판 ${N} · 1막 클리어 ${pct(A.length / N)} · 2막 클리어(1막 클리어 중) ${pct(avg(r => r.a2 ? 1 : 0))} · 전체 ${pct(A.filter(r => r.a2).length / N)}`);
  out.push(`방 수(보스 포함): 1막 ${avg(r => r.rooms1).toFixed(1)} · 2막 ${avg(r => r.rooms2, A.filter(r => r.a2)).toFixed(1)}`);
  out.push(`마을 도착 인원 ${avg(r => r.size1).toFixed(2)} → 출발 ${avg(r => r.size2).toFixed(2)} · 도착 골드 ${avg(r => r.L.goldIn).toFixed(0)} · 남은 골드 ${avg(r => r.L.goldLeft).toFixed(0)}`);
  out.push(`영입 ${avg(r => r.L.hire).toFixed(2)}명(평균 ${(avg(r => r.L.hireGold) / Math.max(0.01, avg(r => r.L.hire))).toFixed(0)}골드) · 식량 ${avg(r => r.L.food).toFixed(1)} · 강화 ${avg(r => r.L.upg).toFixed(2)}회(장비 있는 판 중 ${pct(avg(r => r.L.upg) / Math.max(0.01, avg(r => r.L.hasEq)))})`);
  out.push(`정수(1막 클리어 판): 얻음 ${avg(r => r.log.ess || 0).toFixed(1)} · 합침 ${avg(r => r.log.merge || 0).toFixed(2)} · 넘김 ${avg(r => r.log.skip || 0).toFixed(2)} · 보유 칸으로 ${avg(r => r.log.full || 0).toFixed(2)} · 제거 ${avg(r => r.log.removed || 0).toFixed(2)}(보상에서 ${avg(r => r.log.rwRemove || 0).toFixed(2)}) · 이벤트 강화 ${avg(r => r.log.evUp || 0).toFixed(2)} · 2막 끝 장착 ${avg(r => r.essList ? r.essList.length : 0, A.filter(r => r.a2)).toFixed(1)}`);
  out.push(`식량: 1막 끝 ${avg(r => r.food1).toFixed(1)} · 2막 끝(클리어) ${avg(r => r.food2, A.filter(r => r.a2)).toFixed(1)} · 굶주림 겪은 판 1막 ${pct(res.filter(r => r.log.starve > 0 && (!r.a1 || r.starve1 > 0)).length / N)} · 2막(1막 클리어 중) ${pct(avg(r => r.starve2 > 0 ? 1 : 0))}`);
  for (const b of ['twin', 'judge', 'cond']) { const l = A.filter(r => r.boss === b); out.push(`  2막 보스 ${b}: ${pct(avg(r => r.a2 ? 1 : 0, l))}`); }
  const W = A.filter(r => r.a2); out.push(`2막 클리어 판: 생존 ${avg(r => r.alive2, W).toFixed(2)} · 유물 ${avg(r => r.relics, W).toFixed(1)} · 장비 1막 끝 ${avg(r => r.gear1).toFixed(1)} → ${avg(r => r.gearN, W).toFixed(1)}(고유 ${avg(r => r.uniq, W).toFixed(1)})`);
  const wh = {}; for (const r of A) if (!r.a2) wh[r.where] = (wh[r.where] || 0) + 1; out.push('2막 패배 위치: ' + Object.entries(wh).map(([k, v]) => `${k} ${pct(v / A.length)}`).join(', '));
  const w1 = {}; for (const r of res) if (!r.a1) w1[r.where1] = (w1[r.where1] || 0) + 1; out.push('1막 패배 위치: ' + Object.entries(w1).map(([k, v]) => `${k} ${pct(v / N)}`).join(', '));
  for (const [lab, key] of [['1막', 'fights1'], ['2막', 'fights']]) { const F = {}; for (const r of A) for (const [k, v] of Object.entries(r.log[key] || {})) { const f = F[k] || (F[k] = { n: 0, win: 0, turns: 0, lost: 0, deaths: 0 }); for (const x in f) f[x] += v[x] || 0; }
    out.push(`${lab} 전투: ` + ['battle', 'elite', 'boss'].filter(k => F[k]).map(k => `${k} ${(F[k].turns / F[k].n).toFixed(1)}턴·잃은 체력 ${(F[k].lost / F[k].n).toFixed(0)}·사망 ${(F[k].deaths / F[k].n).toFixed(2)}`).join(' / ')); }
  const tr = {}; for (const r of res) for (const [k, v] of Object.entries(r.log.trig || {})) tr[k] = (tr[k] || 0) + v;
  out.push('효과 발동(판당): ' + Object.entries(tr).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / N).toFixed(2)}`).join(', '));
  const ev = {}; for (const r of res) for (const [k, v] of Object.entries(r.log.ev || {})) ev[k] = (ev[k] || 0) + v;
  out.push('이벤트(판당): ' + Object.entries(ev).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / N).toFixed(2)}`).join(', '));
  return out.join('\n');
}

if (require.main === module) {
  const N = +process.argv[2] || 1000, seed = +process.argv[3] || 1, mode = process.argv[4] || '';
  const opt = { noExtra: mode.includes('noExtra'), noEvents: mode.includes('noEvents') };
  console.log(report(N, seed, mode.includes('noTown'), opt));
}
module.exports = { T, run, report };
