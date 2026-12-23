// 정수 통계와 좋은 조합 찾기 (2026-12-23). 개발용, 게임에 들어가지 않는다. 전투 판단은 real.js와 같다.
// 보스방 앞 파티(DOORS=파일 node tools/sim/real.js …로 저장)의 대원·장비·유물·체력은 그대로 두고 정수만 무작위로 다시 채워 그 막 보스와 싸운다.
// 정수가 무작위라서 "살아남은 판이라 이긴 것"과 "정수가 좋아서 이긴 것"이 섞이지 않는다. 정수는 그 정수 카드가 쓰는 스탯이 가장 높은 대원에게 준다.
// 사용: node tools/sim/essstat.js run 파일 결과파일 싸움수 [씨앗]        무작위 파티 (결과파일에 이어 붙인다, 한 줄 = 한 싸움)
//       node tools/sim/essstat.js sets 파일 결과파일 횟수 '키1+키2' …   정한 정수 묶음을 넣고 나머지는 무작위. 묶음끼리 같은 파티·같은 나머지로 견준다
//       node tools/sim/essstat.js early 횟수 '키1+키2' …               원정 시작 때 묶음을 첫 대원들에게 주고 끝까지 플레이 (전체 클리어율). 'random+4' = 무작위 4개
//       node tools/sim/essstat.js combo 파일 결과파일 횟수 [키,키…]     combos.js의 묶음마다 2막 보스방 앞 파티로: 혼자 / 짝 정수 / 짝 + 장비·유물에서 그 정수가 있을 때와 없을 때를 견준다
'use strict';
const fs = require('fs'), { load } = require('../../tests/lib'), { AI } = require('./real');
const CODE = `
var KEYS = [].concat.apply([], ['act1','act1Elite','act1Boss','act2','act2Elite','act2Boss','common','event'].map(function (g) { return ESSENCE_GROUPS[g]; }));
var MAIN = {}; KEYS.forEach(function (k) { // 카드가 가장 많이 쓰는 스탯
  var s = { atk: 0, def: 0, mag: 0 }; GAME_ESSENCES[k].cards.forEach(function (c) { JSON.stringify(GAME_CARDS[c.id], function (n, v) { if (n === 'stat' && s[v] !== undefined) s[v] += c.n; return v; }); });
  MAIN[k] = Object.keys(s).sort(function (a, b) { return s[b] - s[a]; })[0];
});
function shuffled(rng, l) { l = l.slice(); for (var i = l.length - 1; i > 0; i--) { var j = Math.floor(Rng.next(rng) * (i + 1)), t = l[i]; l[i] = l[j]; l[j] = t; } return l; }
function giveTo(k) { var st = MAIN[k], c = run.party.members.filter(function (m) { return !Party.blockFor(m, k); }); if (!c.length) return false;
  var val = function (m) { return m[st] + Gear.worn(m).reduce(function (s, g) { return s + (Gear.stats(g)[st] || 0); }, 0); };
  c.sort(function (a, b) { return (val(b) - val(a)) || (a.essences.length - b.essences.length); }); return Party.equipNew(run.party, c[0].key, k); }
// 저장된 파티의 정수를 모두 빼고 keys로 채운다. n = 원래 개수
function refill(txt, keys) {
  Run.read(txt); var n = 0; run.party.inv = [];
  run.party.members.forEach(function (m) { while (m.essences.length) { Party.removeEssence(run.party, m.key, 0); n++; } });
  var got = []; keys.forEach(function (k) { if (got.length < n && giveTo(k)) got.push(k); }); return got;
}
function oneFight(act, boss, seed) {
  run.bosses[act - 1] = boss; run.seed = seed; run.rng = Rng.make(seed + 5); var max = run.party.members.reduce(function (s, m) { return s + m.maxHp; }, 0), st = fight(Run.battleSetup(run.inNode));
  return [st.over === 'win' ? 1 : 0, Math.round(100 * st.allies.reduce(function (s, u) { return s + Math.max(0, u.hp); }, 0) / max), st.turn];
}
// 한 줄 = [막, 보스, 대원 수, [정수…], 승, 남은 체력%, 턴]
function randomRow(door, seed) {
  var rng = Rng.make(seed), boss = Rng.pick(rng, BOSS_POOL[door[0]]), got = refill(door[1], shuffled(rng, KEYS)), r = oneFight(door[0], boss, seed);
  return JSON.stringify([door[0], boss, run.party.members.length, got].concat(r));
}
// 묶음마다 같은 파티, 같은 나머지 정수. 한 줄 = [막, 보스, [[승, 체력, 턴] …묶음 순서]]
function setRow(door, seed, sets) {
  var rng = Rng.make(seed), boss = Rng.pick(rng, BOSS_POOL[door[0]]), rest = shuffled(rng, KEYS); // 나머지는 묶음에 없는 정수를 같은 순서로
  return JSON.stringify([door[0], boss, sets.map(function (s) { refill(door[1], s.concat(rest.filter(function (k) { return s.indexOf(k) < 0; }))); return oneFight(door[0], boss, seed); })]);
}
// 정수 k를 단 대원. 없으면 k를 받았을 대원 (k의 스탯이 가장 높은 대원)
function holder(k) { var L = run.party.members, h = L.find(function (m) { return Party.has(m, k); }); if (h) return h;
  var v = function (m) { return m[MAIN[k]] + (Gear.total(m)[MAIN[k]] || 0); }; return L.slice().sort(function (a, b) { return v(b) - v(a); })[0]; }
function wear(entry, x) { var e = entry.split('@'), m = holder(e[1] || x); if (Gear.invFull(run.party)) run.party.gear.pop(); Gear.gain(run.party, e[0], 0, 2); Gear.equip(run.party, m.key, run.party.gear.length - 1); }
// 한 줄 = [정수, 보스, [[승, 체력, 턴] × 7: 아무것도 / 정수만 / 짝만 / 정수+짝 / 짝+장비·유물 / 정수+짝+장비·유물 / 장비·유물만]]
function comboRow(door, seed, x, c) {
  var rng = Rng.make(seed), boss = Rng.pick(rng, BOSS_POOL[door[0]]), rest = shuffled(rng, KEYS).filter(function (k) { return k !== x && c.p.indexOf(k) < 0; });
  return JSON.stringify([x, boss, [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 1, 1], [1, 1, 1], [0, 0, 1]].map(function (a) {
    refill(door[1], (a[0] ? [x] : []).concat(a[1] ? c.p : [], rest));
    if (a[2]) { c.g.forEach(function (g) { wear(g, x); }); run.relics = run.relics.concat(c.r.filter(function (r) { return run.relics.indexOf(r) < 0; })); }
    return oneFight(door[0], boss, seed); })]);
}
function earlyRun(seed, set) { if (set[0] === 'random') set = shuffled(Rng.make(seed + 3), KEYS).slice(0, +set[1]); var c0 = Run.create; Run.create = function (s) { var r = c0(s); set.forEach(giveTo); return r; }; try { return realRun(seed); } finally { Run.create = c0; } }
`;
// 차이의 평균과 오차 (같은 싸움끼리 뺀다). 승률 %p와 남은 체력 %p
function comboReport(rows) {
  const by = {}; rows.forEach(r => (by[r[0]] = by[r[0]] || []).push(r[2]));
  const diff = (L, f) => { const v = L.map(f), m = v.reduce((s, x) => s + x, 0) / v.length; return [m, Math.sqrt(v.reduce((s, x) => s + (x - m) * (x - m), 0) / v.length / v.length)]; };
  const show = (L, f) => { const w = diff(L, r => 100 * f(r, 0)), h = diff(L, r => f(r, 1)); return `${w[0].toFixed(1).padStart(6)}±${w[1].toFixed(1)} (${h[0].toFixed(1).padStart(5)}±${h[1].toFixed(1)})`; };
  console.log('정수            횟수  기준승률 다갖춤 | 혼자             | 짝 정수와        | 짝+장비·유물과    | 장비·유물: 아무 파티 | 장비·유물: 이 조합');
  Object.keys(by).forEach(k => { const L = by[k], w = i => (100 * L.reduce((s, r) => s + r[i][0], 0) / L.length).toFixed(0);
    console.log(k.padEnd(15), String(L.length).padStart(4), w(0).padStart(6), w(5).padStart(6), ' |', show(L, (r, q) => r[1][q] - r[0][q]), '|', show(L, (r, q) => r[3][q] - r[2][q]), '|', show(L, (r, q) => r[5][q] - r[4][q]), '|', show(L, (r, q) => r[6][q] - r[0][q]), '|', show(L, (r, q) => r[5][q] - r[3][q])); });
}
const CPU = Math.max(1, Math.min(4, require('os').cpus().length));
function boot() { const ev = load(); ev(AI); ev(CODE); if (process.env.REAL_SET) ev(process.env.REAL_SET); return ev; }
if (require.main === module) {
  const a = process.argv.slice(2), part = process.env.PART;
  if (part === undefined) { // 코어 수만큼 나눠서
    let left = CPU; const outs = [];
    for (let i = 0; i < CPU; i++) {
      const p = require('child_process').spawn(process.execPath, [__filename, ...a], { stdio: ['ignore', 'pipe', 'inherit'], env: Object.assign({}, process.env, { PART: i }) });
      outs[i] = ''; p.stdout.on('data', d => { outs[i] += d; }); p.on('close', () => { if (--left === 0) finish(outs.join('').split('\n').filter(Boolean).map(JSON.parse)); });
    }
    const finish = rows => {
      if (a[0] === 'early') return a.slice(2).forEach((s, i) => { const L = rows.filter(r => r[0] === i); console.log(`${s.padEnd(40)} ${L.length}판 1막 ${(100 * L.filter(r => r[1] >= 2).length / L.length).toFixed(1)}% · 전체 ${(100 * L.filter(r => r[2]).length / L.length).toFixed(1)}%`); });
      if (a[0] === 'combo') return comboReport(fs.readFileSync(a[2], 'utf8').trim().split('\n').map(JSON.parse));
      if (a[0] !== 'sets') return;
      a.slice(4).forEach((s, i) => { const m = k => rows.reduce((t, r) => t + r[2][i][k], 0) / rows.length; console.log(`${s.padEnd(48)} ${rows.length}회 승률 ${(100 * m(0)).toFixed(1)}% · 남은 체력 ${m(1).toFixed(1)}% · ${m(2).toFixed(1)}턴`); });
    };
  } else {
    const ev = boot(), me = +part;
    if (a[0] === 'early') {
      const sets = a.slice(2).map(s => s === '-' ? [] : s.split('+'));
      for (let n = me; n < +a[1]; n += CPU) sets.forEach((s, i) => { const r = JSON.parse(ev(`earlyRun(${500009 + n * 7919}, ${JSON.stringify(s)})`)); process.stdout.write(JSON.stringify([i, r.act, r.end === 'clear' ? 1 : 0]) + '\n'); });
    } else {
      const doors = JSON.parse(fs.readFileSync(a[1], 'utf8')), seed0 = +(a[0] === 'run' ? a[4] : process.env.SEED) || 1;
      for (let n = me; n < +a[3]; n += CPU) {
        const s = (seed0 * 1000003 + n * 7919) >>> 0, d = JSON.stringify(doors[(n * 31 + seed0 * 7) % doors.length]);
        if (a[0] === 'combo') { // 2막 파티(정수 8개 이상)만
          const D = doors.filter(x => x[0] === 2 && JSON.parse(x[1]).run.party.members.reduce((t, m) => t + m.essences.length, 0) >= 8), C = require('./combos.js');
          (a[4] ? a[4].split(',') : Object.keys(C)).forEach(k => fs.appendFileSync(a[2], ev(`comboRow(${JSON.stringify(D[(n * 31 + seed0 * 7) % D.length])}, ${s}, ${JSON.stringify(k)}, ${JSON.stringify(C[k])})`) + '\n'));
          continue;
        }
        const row = ev(a[0] === 'run' ? `randomRow(${d}, ${s})` : `setRow(${d}, ${s}, ${JSON.stringify(a.slice(4).map(x => x === '-' ? [] : x.split('+')))})`);
        fs.appendFileSync(a[2], row + '\n'); if (a[0] === 'sets') process.stdout.write(row + '\n');
      }
    }
  }
}
