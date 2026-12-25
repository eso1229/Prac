// 게임에 들어간 진짜 5막 전투를 자동 플레이로 잰다 (흉내 코드를 쓰지 않는다)
// node tools/sim/act5/game.js 84 [조합 이름 일부]     (판 수, 네 갈래로 동시에. 조합 21개를 돌아가며 같은 원정대로)
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { spawn } = require('child_process');
const count = +process.argv[2] || 84, only = process.argv[3] || '', part = process.argv[4];
if (part === undefined) {
  Promise.all([0, 1, 2, 3].map(p => new Promise(done => { let s = ''; const c = spawn(process.execPath, [__filename, count, only, p], { stdio: ['ignore', 'pipe', 'inherit'] }); c.stdout.on('data', d => { s += d; }); c.on('close', () => done(JSON.parse(s || '[]'))); }))).then(L => {
    const all = L.flat(), ok = all.filter(x => !x.err), by = {}, avg = (A, f) => A.reduce((s, x) => s + f(x), 0) / A.length;
    ok.forEach(x => [x.pool, x.id].forEach(k => (by[k] = by[k] || []).push(x)));
    Object.keys(by).sort().forEach(k => console.log(k.padEnd(16), (by[k].length + '판').padStart(5), '승률', Math.round(avg(by[k], x => x.win) * 100) + '%', '턴', avg(by[k], x => x.t).toFixed(1), '잃은 체력', Math.round(avg(by[k], x => x.lost) * 100) + '%', '무릎', avg(by[k], x => x.kneel).toFixed(1), '재', avg(by[k], x => x.ash).toFixed(1)));
    const bad = all.filter(x => x.err); console.log('오류', bad.length, bad[0] ? bad[0].id + ' ' + bad[0].err : ''); });
} else {
  const { load } = require('../../../tests/lib'), real = require('../real.js'), ev = load(), J = JSON.stringify, out = [];
  const { parties } = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'parties.json.gz'))));
  ev(real.AI); ev(`var CN = {}, n0 = Court.note; Court.note = function (st, u, what, n) { st.LOG5 = st.LOG5 || {}; st.LOG5[what] = (st.LOG5[what] || 0) + 1; return n0.call(Court, st, u, what, n); };`);
  const P = JSON.parse(ev('JSON.stringify(GAME_ENCOUNTERS[5])')), C = [];
  P.first.forEach(c => C.push({ pool: '1 첫 방', id: c.name, k: c.enemies })); P.two.forEach(c => C.push({ pool: '2 두 마리', id: c.name, k: c.enemies })); P.three.forEach(c => C.push({ pool: '3 세 마리', id: c.name, k: c.enemies }));
  P.elite.forEach(c => { C.push({ pool: '4 엘리트 기본', id: c.name + ' 기본', k: c.base, e: 1 }); C.push({ pool: '5 엘리트 강화', id: c.name + ' 강화', k: c.strong, e: 1 }); });
  const L = C.filter(c => c.id.includes(only));
  for (let q = +part; q < count; q += 4) { const c = L[q % L.length], kind = c.e ? 'elite' : 'battle';
    try { out.push(JSON.parse(ev(`(function () { Run.read(${J(parties[(Math.floor(q / L.length) * 37) % parties.length])}); if (Run.inTown()) Run.leaveTown(); run.act = 4; run.roomNo = ${Math.floor(q / L.length)};
      run.party.members.forEach(function (m) { m.hp = Math.round(m.maxHp * .9); });
      var s = Run.battleSetup(Run.addRoom('battle', true).id); s.enemies = ${J(c.k)}.map(function (k) { return Run.scaled(k, 5, '${kind}'); }); s.scale = Run.scale(5, '${kind}'); s.terrain = [];
      var h0 = s.allies.reduce(function (a, u) { return a + u.hp; }, 0), st = fight(s), G = st.LOG5 || {};
      return JSON.stringify({ pool: ${J(c.pool)}, id: ${J(c.id)}, win: st.over === 'win' ? 1 : 0, t: st.turn, kneel: G.kneel || 0, ash: G.ash || 0, L: G, lost: 1 - st.allies.reduce(function (a, u) { return a + Math.max(0, u.hp); }, 0) / h0 }); })()`)));
    } catch (e) { out.push({ id: c.id, err: (e.stack || e.message).slice(0, 500) }); } }
  process.stdout.write(J(out));
}
