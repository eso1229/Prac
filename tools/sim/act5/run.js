// 5막 흉내 전투 (설계할 때 난이도를 잰 도구. 게임에 들어가지 않는다). 설명은 README.md
// node tools/sim/act5/run.js king 160 | hidden 120 | battle 84     (판 수, 네 갈래로 나눠 동시에 돌린다)
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { spawn } = require('child_process');
const [mode, count, part] = [process.argv[2] || 'king', +process.argv[3] || 80, process.argv[4]];
const PRE = { king: 'king.js', hidden: 'hidden.js', battle: 'enemies.js' };
if (!PRE[mode]) { console.log('king, hidden, battle 가운데 하나를 고른다'); process.exit(1); }

if (part === undefined) {
  const outs = [0, 1, 2, 3].map(p => new Promise(done => { let s = ''; const c = spawn(process.execPath, [__filename, mode, count, p], { stdio: ['ignore', 'pipe', 'inherit'] }); c.stdout.on('data', d => { s += d; }); c.on('close', () => done(JSON.parse(s || '[]'))); }));
  Promise.all(outs).then(L => { const all = L.flat(), ok = all.filter(x => !x.err), by = {};
    ok.forEach(x => { (by['전체'] = by['전체'] || []).push(x); (by[x.id] = by[x.id] || []).push(x); });
    const avg = (A, f) => A.reduce((s, x) => s + f(x), 0) / A.length;
    Object.keys(by).forEach(k => console.log(k.padEnd(18), (by[k].length + '판').padStart(5), '승률', Math.round(avg(by[k], x => x.win) * 100) + '%', '턴', avg(by[k], x => x.t).toFixed(1), '잃은 체력', Math.round(avg(by[k], x => x.lost) * 100) + '%'));
    const bad = all.filter(x => x.err); console.log('오류', bad.length, bad[0] ? bad[0].err : ''); });
} else {
  const { load } = require('../../../tests/lib'), real = require('../real.js'), ev = load(), J = JSON.stringify;
  const data = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'parties.json.gz')))), combos = JSON.parse(fs.readFileSync(path.join(__dirname, 'combos.json'))).filter(c => !process.env.ONLY || c.id.includes(process.env.ONLY)), out = [];
  ev(real.AI); ev('var TUNE = ' + (process.env.TUNE || '{}') + ', OVR = {}, KNEXT = null; ENEMY_SCALE.act[5] = { hp: ENEMY_SCALE.act[5].hp, atk: ENEMY_SCALE.act[5].atk };'); ev(require('./' + PRE[mode]));
  const A = ['bell', 'bury', 'bride'], B = ['statue', 'judge', 'choir'], C = ['colossus', 'lady', 'broker'], D = ['standin', 'priest', 'crowd'];
  for (let q = +part; q < count; q += 4) {
    let K = null, id, party, foes, prep;
    if (mode === 'king') { const x = Math.floor(q % 81 / 9), y = q % 9; K = { a: A[Math.floor(x / 3)], b: B[x % 3], c: C[Math.floor(y / 3)], d: D[y % 3], ph: 1, s: 0, sun: 1, sins: 0, left: 0, used: {} };
      id = '1페이즈 ' + K.a + '×' + K.b; party = data.parties[(q * 37) % data.parties.length]; foes = `[{ key: 'm5king', hp: 4500, atk: 270, mag: 270 }]`; prep = 'm.hp = m.maxHp;'; }
    if (mode === 'hidden') { const d = data.afterKing[q % data.afterKing.length], H = Object.fromEntries(d.H); K = { ph: 1, s: 0, mark: null, in: null, left: 0, last: null, used: {}, gone: {}, soot: 0 };
      id = d.H.filter(h => h[1] > 0).length + '명'; party = data.parties[d.F]; foes = `[{ key: 'm5h', hp: 5950, atk: 562, mag: 562 }]`; prep = `var h = (${J(H)})[m.key]; m.hp = Math.min(m.maxHp, Math.ceil(m.maxHp * Math.max(.5, h + .3)));`; ev(`var GONE = ${J(d.H.filter(h => !(h[1] > 0)).map(h => h[0]))};`); }
    if (mode === 'battle') { const c = combos[q % combos.length]; id = c.id; party = data.parties[(Math.floor(q / combos.length) * 37) % data.parties.length]; foes = `${J(c.k)}.map(function (k) { return Run.scaled(k, 5, '${c.e ? 'elite' : 'battle'}'); })`; prep = 'm.hp = Math.round(m.maxHp * .9);'; }
    try {
      out.push(JSON.parse(ev(`(function () { KNEXT = ${J(K)}; Run.read(${J(party)}); if (Run.inTown()) Run.leaveTown(); run.act = 4; run.roomNo = ${q};
        ${mode === 'hidden' ? 'run.party.members = run.party.members.filter(function (m) { return GONE.indexOf(m.key) < 0; });' : ''} run.party.members.forEach(function (m) { ${prep} });
        var s = Run.battleSetup(Run.addRoom('battle', true).id); s.enemies = ${foes}; s.terrain = []; var h0 = s.allies.reduce(function (a, u) { return a + u.hp; }, 0), st = fight(s);
        return JSON.stringify({ id: ${J(id)}, win: st.over === 'win' ? 1 : 0, t: st.turn, lost: 1 - st.allies.reduce(function (a, u) { return a + Math.max(0, u.hp); }, 0) / h0 }); })()`)));
    } catch (e) { out.push({ id, err: (e.stack || e.message).slice(0, 400) }); }
  }
  process.stdout.write(J(out));
}
