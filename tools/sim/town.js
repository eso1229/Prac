// 1막 → 마을 → 2막 시뮬레이션. 사용: node tools/sim/town.js [판 수] [씨앗] [noTown]
// 마을 금액 실험용. 게임 코드가 아니다. 금액은 아래 T 에서 고친다.
'use strict';
const { R, COMMON_BY_GRADE } = require('./data');
const { act1, playAct, end, member, gainEss, rng32, pickW } = require('./run');

const T = {
  hireBase: 40, hireEss: 0.5, hireStat: 5,          // 영입: 기본 + 정수 가격 합 × 50% + 능력 점수 × 5
  essCount: [[1, 30], [2, 30], [3, 20], [4, 12], [5, 8]],
  grade1: [70, 25, 5, 0], grade2: [50, 35, 13, 2],
  hp: [85, 115], st: [8, 12],                        // 매물 능력치 범위
  special: 0,                                        // 특별 매물(이벤트) 확률은 실험 옵션
  food: 4, foodTarget: 10,                           // 대원 1명당 식량 목표
  upgBase: [15, 25, 40, 65],                        // 장비 강화: 기본가 × 목표 단계
  refresh: [15, 15],                                 // 새로고침 첫 비용, 오를 때마다 +
  discount: 0,                                       // 상점 할인 이벤트 (0.2 = 20%)
};
if (process.env.SIM_T) Object.assign(T, JSON.parse(process.env.SIM_T));

const ri = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
function recruit(S, special) {
  const m = member('R'); const rng = S.rng;
  const lo = special ? [100, 10] : [T.hp[0], T.st[0]];
  m.maxhp = m.hp = ri(rng, lo[0], T.hp[1]); m.atk = ri(rng, lo[1], T.st[1]); m.def = ri(rng, lo[1], T.st[1]); m.mag = ri(rng, lo[1], T.st[1]);
  const score = (m.maxhp - 100) / 10 + m.atk + m.def + m.mag - 30;
  let n = pickW(rng, T.essCount); if (special) n = Math.min(5, n + 1);
  const gt = special ? T.grade2 : T.grade1; let essCost = 0; const keys = [];
  for (let i = 0; i < n; i++) { const g = pickW(rng, gt.map((w, j) => [j, w])); const l = COMMON_BY_GRADE[g]; keys.push(l[Math.floor(rng() * l.length)]); essCost += R.essPrice[g]; }
  const price = Math.round((T.hireBase + essCost * T.hireEss + score * T.hireStat) * (1 - T.discount));
  return { m, keys, price, value: n * 1.2 + score * 0.35 + 3 };
}

function town(S, L) {
  const alive = () => S.party.filter(m => m.alive);
  for (const m of alive()) m.hp = m.maxhp;            // 귀환하면 자동 풀 회복
  const pool = S.party.filter(m => !m.alive).flatMap(m => m.eqs || []); // 죽은 대원의 장비는 파티 인벤토리로
  S.party = alive();
  L.goldIn += S.gold;
  const cost = x => Math.round(x * (1 - T.discount));
  // 선술집: 3명이 될 때까지 영입, 여유 있으면 4명
  let offers = [0, 1, 2, 3].map(() => recruit(S, S.rng() < T.special)); let rc = T.refresh[0];
  for (let tries = 0; tries < 3 && S.party.length < 4; tries++) {
    const want = S.party.length < 3 ? 1 : (S.gold > 330 ? 1 : 0); if (!want) break;
    const afford = offers.filter(o => o.price <= S.gold - (S.party.length < 3 ? 30 : 150)).sort((a, b) => b.value / b.price - a.value / a.price);
    if (afford.length) { const o = afford[0]; S.gold -= o.price; L.hire++; L.hireGold += o.price; const tmp = { ...S, party: [o.m] };
      S.party.push(o.m); for (const k of o.keys) { const before = S.party.length; gainEssTo(S, o.m, k); } offers.splice(offers.indexOf(o), 1); continue; }
    if (S.party.length < 3 && S.gold >= cost(rc) + 90) { S.gold -= cost(rc); L.refresh++; rc += T.refresh[1]; offers = [0, 1, 2, 3].map(() => recruit(S, false)); continue; }
    break;
  }
  // 인벤토리 장비를 빈 칸이 있는 대원에게
  for (const e of pool) { const m = S.party.filter(x => x.eq < 4).sort((a, b) => a.eq - b.eq)[0]; if (!m) break; m.eq++; (m.eqs || (m.eqs = [])).push(e);
    const v = e.v * (1 + 0.15 * e.lv); if (e.stat === 'hp') { m.maxhp += v * 10; m.hp += v * 10; } else m[e.stat] += v; m.maxhp += v * 5; m.hp += v * 5; }
  // 식량
  const need = Math.max(0, S.party.length * T.foodTarget - S.food); const buy = Math.min(need, Math.floor(S.gold / cost(T.food)));
  S.food += buy; S.gold -= buy * cost(T.food); L.food += buy;
  // 대장간: 장비 1번 (가장 좋은 장비)
  const eqs = S.party.flatMap(m => (m.eqs || []).map(e => [m, e])).filter(([, e]) => e.lv < 3).sort((a, b) => b[1].v - a[1].v);
  if (eqs.length) { const [m, e] = eqs[0]; const c = cost(T.upgBase[e.g] * (e.lv + 1)); if (S.gold >= c) { S.gold -= c; e.lv++; L.upg++; L.upgGold += c;
    const d = e.v * 0.15; if (e.stat === 'hp') { m.maxhp += d * 10; m.hp += d * 10; } else m[e.stat] += d; m.maxhp += d * 5; m.hp += d * 5; } }
  L.hasEq += eqs.length ? 1 : 0; L.goldLeft += S.gold;
}
function gainEssTo(S, m, k) { // 영입 대원이 들고 오는 정수: 그 대원에게 장착
  const saved = S.party; S.party = [m]; gainEss(S, k); S.party = saved;
}

function run(seed, noTown) {
  const L0 = { goldIn: 0, hire: 0, hireGold: 0, refresh: 0, food: 0, upg: 0, upgGold: 0, goldLeft: 0, hasEq: 0 };
  if (T.gold) Object.assign(R, T.gold);
  const r1 = act1(seed);
  if (!r1.win) return { a1: false };
  const S = { rng: rng32(seed * 31 + 7), opt: {}, act: 2, party: r1.party, food: r1.food, gold: r1.gold, explore: 0, rooms: 0, firstFight: true,
    seen: new Set(), lastCombo: '', boss: ['twin', 'judge', 'cond'][Math.floor(Math.random() * 0) + (seed % 3)], log: r1.log };
  S.log.fights = {}; S.log.combos = {};
  const size1 = S.party.filter(m => m.alive).length;
  if (!noTown) town(S, L0); else { for (const m of S.party) if (m.alive) m.hp = m.maxhp; S.party = S.party.filter(m => m.alive); }
  const size2 = S.party.length;
  const r2 = playAct(S);
  return { a1: true, a2: r2.win, where: r2.where, L: L0, size1, size2, gold2: r2.gold, alive2: r2.alive, boss: S.boss };
}

if (require.main === module) {
  const N = +process.argv[2] || 1000, seed = +process.argv[3] || 1, noTown = process.argv[4] === 'noTown';
  const res = []; for (let i = 0; i < N; i++) res.push(run(seed + i * 7919, noTown));
  const A = res.filter(r => r.a1); const avg = (f, l = A) => l.reduce((s, r) => s + f(r), 0) / l.length; const pct = x => (100 * x).toFixed(1) + '%';
  console.log(`판 ${N} · 1막 클리어 ${pct(A.length / N)} · 2막 클리어(1막 클리어 중) ${pct(avg(r => r.a2 ? 1 : 0))} · 전체 ${pct(A.filter(r => r.a2).length / N)}`);
  console.log(`마을 도착 인원 ${avg(r => r.size1).toFixed(2)} → 출발 ${avg(r => r.size2).toFixed(2)} · 도착 골드 ${avg(r => r.L.goldIn).toFixed(0)} · 남은 골드 ${avg(r => r.L.goldLeft).toFixed(0)}`);
  console.log(`영입 ${avg(r => r.L.hire).toFixed(2)}명(평균 ${(avg(r => r.L.hireGold) / Math.max(0.01, avg(r => r.L.hire))).toFixed(0)}골드) · 새로고침 ${avg(r => r.L.refresh).toFixed(2)} · 식량 ${avg(r => r.L.food).toFixed(1)} · 강화 ${avg(r => r.L.upg).toFixed(2)}회(장비 있는 판 중 ${pct(avg(r => r.L.upg) / avg(r => r.L.hasEq))})(${(avg(r => r.L.upgGold) / Math.max(0.01, avg(r => r.L.upg))).toFixed(0)}골드)`);
  for (const b of ['twin', 'judge', 'cond']) { const l = A.filter(r => r.boss === b); console.log(`  2막 보스 ${b}: ${pct(avg(r => r.a2 ? 1 : 0, l))}`); }
  const W = A.filter(r => r.a2); console.log(`2막 클리어 판: 생존 ${avg(r => r.alive2, W).toFixed(2)} · 2막 끝 골드 ${avg(r => r.gold2, W).toFixed(0)}`);
  const wh = {}; for (const r of A) if (!r.a2) wh[r.where] = (wh[r.where] || 0) + 1; console.log('2막 패배 위치: ' + Object.entries(wh).map(([k, v]) => `${k} ${pct(v / A.length)}`).join(', '));
  for (const k of [1, 2, 3, 4]) { const l = A.filter(r => r.size2 === k); if (l.length) console.log(`  출발 ${k}명: ${l.length}판, 2막 클리어 ${pct(avg(r => r.a2 ? 1 : 0, l))}`); }
}
module.exports = { T, run };
