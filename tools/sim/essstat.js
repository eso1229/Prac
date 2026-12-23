// 정수 통계와 좋은 조합 찾기 (2026-12-23). 개발용, 게임에 들어가지 않는다. 전투 판단은 real.js와 같다.
// 보스방 앞 파티(DOORS=파일 node tools/sim/real.js …로 저장)의 대원·장비·유물·체력은 그대로 두고 정수만 무작위로 다시 채워 그 막 보스와 싸운다.
// 정수가 무작위라서 "살아남은 판이라 이긴 것"과 "정수가 좋아서 이긴 것"이 섞이지 않는다. 정수는 그 정수 카드가 쓰는 스탯이 가장 높은 대원에게 준다.
// 사용: node tools/sim/essstat.js run 파일 결과파일 싸움수 [씨앗]        무작위 파티 (결과파일에 이어 붙인다, 한 줄 = 한 싸움)
//       node tools/sim/essstat.js sets 파일 결과파일 횟수 '키1+키2' …   정한 정수 묶음을 넣고 나머지는 무작위. 묶음끼리 같은 파티·같은 나머지로 견준다
//       node tools/sim/essstat.js early 횟수 '키1+키2' …               원정 시작 때 묶음을 첫 대원들에게 주고 끝까지 플레이 (전체 클리어율). 'random+4' = 무작위 4개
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
function earlyRun(seed, set) { if (set[0] === 'random') set = shuffled(Rng.make(seed + 3), KEYS).slice(0, +set[1]); var c0 = Run.create; Run.create = function (s) { var r = c0(s); set.forEach(giveTo); return r; }; try { return realRun(seed); } finally { Run.create = c0; } }
`;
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
        const row = ev(a[0] === 'run' ? `randomRow(${d}, ${s})` : `setRow(${d}, ${s}, ${JSON.stringify(a.slice(4).map(x => x === '-' ? [] : x.split('+')))})`);
        fs.appendFileSync(a[2], row + '\n'); if (a[0] === 'sets') process.stdout.write(row + '\n');
      }
    }
  }
}
