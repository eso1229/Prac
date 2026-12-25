// 게임에 들어간 진짜 5막 전투를 자동 플레이로 잰다 (흉내 코드를 쓰지 않는다)
// node tools/sim/act5/game.js 84 [조합 이름 일부]     (판 수, 네 갈래로 동시에. 조합 21개를 돌아가며 같은 원정대로)
// node tools/sim/act5/game.js 162 왕                  (전대 왕 81가지를 돌아가며. 흉내의 run.js king과 같은 원정대와 순서)
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { spawn } = require('child_process');
const count = +process.argv[2] || 84, only = process.argv[3] || '', part = process.argv[4];
if (part === undefined) {
  Promise.all([0, 1, 2, 3].map(p => new Promise(done => { let s = ''; const c = spawn(process.execPath, [__filename, count, only, p], { stdio: ['ignore', 'pipe', 'inherit'] }); c.stdout.on('data', d => { s += d; }); c.on('close', () => done(JSON.parse(s || '[]'))); }))).then(L => {
    const all = L.flat(), ok = all.filter(x => !x.err), by = {}, avg = (A, f) => A.reduce((s, x) => s + f(x), 0) / A.length;
    ok.forEach(x => [x.pool, x.id, x.id2].filter(Boolean).forEach(k => (by[k] = by[k] || []).push(x)));
    Object.keys(by).sort().forEach(k => console.log(k.padEnd(16), (by[k].length + '판').padStart(5), '승률', Math.round(avg(by[k], x => x.win) * 100) + '%', '턴', avg(by[k], x => x.t).toFixed(1), '잃은 체력', Math.round(avg(by[k], x => x.lost) * 100) + '%', '무릎', avg(by[k], x => x.kneel).toFixed(1), '재', avg(by[k], x => x.ash).toFixed(1)));
    if (only === '어려운') console.log('어려운 전체', process.env.ADD || '없음', '승률', Math.round(avg(ok, x => x.win) * 100) + '%', '턴', avg(ok, x => x.t).toFixed(1), '잃은 체력', (avg(ok, x => x.lost) * 100).toFixed(1) + '%');
    if (only === '왕') { const lose = ok.filter(x => !x.win), four = ok.filter(x => x.n === 4), sum = {}; ok.forEach(x => Object.keys(x.L).forEach(k => { sum[k] = (sum[k] || 0) + x.L[k] / ok.length; }));
      console.log('4명 승률', Math.round(avg(four, x => x.win) * 100) + '%', '진 페이즈', [1, 2, 3].map(p => lose.filter(x => x.ph === p).length).join('/'), '페이즈마다 잃은 체력', [0, 1, 2].map(i => { const A = ok.filter(x => x.seg[i] !== undefined); return Math.round(avg(A, x => x.seg[i]) * 100) + '%'; }).join(' '), '페이즈마다 턴', [0, 1, 2].map(i => { const A = ok.filter(x => x.turns[i] !== undefined); return avg(A, x => x.turns[i] - (i ? x.turns[i - 1] : 0)).toFixed(1); }).join(' '), '끝나지 않음', ok.filter(x => !x.over).length); console.log('판마다', Object.keys(sum).map(k => k + ' ' + sum[k].toFixed(1)).join(', ')); }
    const bad = all.filter(x => x.err); console.log('오류', bad.length, bad[0] ? bad[0].id + ' ' + bad[0].err : ''); });
} else {
  const { load } = require('../../../tests/lib'), real = require('../real.js'), ev = load(), J = JSON.stringify, out = [];
  const { parties } = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'parties.json.gz'))));
  ev(real.AI); ev(`var CN = {}, n0 = Court.note; Court.note = function (st, u, what, n) { st.LOG5 = st.LOG5 || {}; st.LOG5[what] = (st.LOG5[what] || 0) + 1; return n0.call(Court, st, u, what, n); };`);
  const P = JSON.parse(ev('JSON.stringify(GAME_ENCOUNTERS[5])')), C = [];
  P.first.forEach(c => C.push({ pool: '1 첫 방', id: c.name, k: c.enemies })); P.two.forEach(c => C.push({ pool: '2 두 마리', id: c.name, k: c.enemies })); P.three.forEach(c => C.push({ pool: '3 세 마리', id: c.name, k: c.enemies }));
  P.elite.forEach(c => { C.push({ pool: '4 엘리트 기본', id: c.name + ' 기본', k: c.base, e: 1 }); C.push({ pool: '5 엘리트 강화', id: c.name + ' 강화', k: c.strong, e: 1 }); });
  const L = C.filter(c => only === '어려운' ? c.k.length > 2 : c.id.includes(only)); // 어려운 = 세 마리 조합과 강화 엘리트 10개
  // ADD=키: 정수면 정수가 가장 많은 대원의 가장 약한 정수와 바꾸고, 장비면 스탯이 맞는 대원에게 끼우고, 유물이면 하나 더 준다
  ev(`var ADD = ${J(process.env.ADD || '')}; function addOne() { if (!ADD) return; var M = run.party.members;
    if (GAME_RELICS[ADD]) { run.relics = (run.relics || []).concat(ADD); return; }
    if (GAME_ESSENCES[ADD]) { var m = M.slice().sort(function (a, b) { return b.essences.length - a.essences.length; })[0], w = m.essences.slice().sort(function (a, b) { return essVal(a) - essVal(b); })[0]; m.essences[m.essences.indexOf(w)] = { key: ADD, lv: 0 }; return; }
    var d = GAME_EQUIPMENT[ADD], g = d.stats, t = M.slice().sort(function (a, b) { var f = function (x) { return x.atk * (g.atk || 0) + x.mag * (g.mag || 0) + x.def * (g.def || 0); }; return f(b) - f(a); })[0]; t.gear[d.slot] = { key: ADD, lv: 0, act: 5 }; }`);
  const king = only === '왕', T1 = ['funeralBell', 'graveDigger', 'ashBride'], T2 = ['sunStatue', 'heresyJudge', 'choirMaster'], T3 = ['frozenColossus', 'mirrorLady', 'frostBroker'], T4 = ['standIn', 'crownPriest', 'mergedCrowd'];
  if (king) ev(`var kn0 = King.note; King.note = function (st, u, what, n) { st.LOG5 = st.LOG5 || {}; st.LOG5[what] = (st.LOG5[what] || 0) + (what === 'returnHit' ? n : 1); return kn0.call(King, st, u, what, n); };
    var ke0 = King.enter; King.enter = function (st, u) { (st.HP5 = st.HP5 || []).push([st.turn, st.allies.reduce(function (a, x) { return a + Math.max(0, x.hp); }, 0)]); return ke0.call(King, st, u); };
    var kc0 = KingSide.call; KingSide.call = function (st, u) { st.LOG5 = st.LOG5 || {}; st.LOG5['곁'] = (st.LOG5['곁'] || 0) + 1; return kc0.call(KingSide, st, u); };`);
  if (king) for (let q = +part + (+process.env.FROM || 0); q < count; q += 4) { const x = Math.floor(q % 81 / 9), y = q % 9, past = [T1[Math.floor(x / 3)], T2[x % 3], T3[Math.floor(y / 3)], T4[y % 3]];
    try { out.push(JSON.parse(ev(`(function () { Run.read(${J(parties[(q * 37) % parties.length])}); if (Run.inTown()) Run.leaveTown(); run.act = 4; run.roomNo = ${q};
      addOne(); run.party.members.forEach(function (m) { m.hp = m.maxHp; });
      var s = Run.battleSetup(Run.addRoom('battle', true).id); s.enemies = [Run.scaled('lateKing', 5, 'boss')]; s.scale = Run.scale(5, 'boss'); s.bosses = ${J(past)}; s.terrain = [];
      var h0 = s.allies.reduce(function (a, u) { return a + u.hp; }, 0), st = fight(s), G = st.LOG5 || {}, u = st.enemies.find(function (e) { return e.key === 'lateKing'; }), P = KING.first[${J(past[0])}][${J(past[1])}][0], Q = KING.second[${J(past[2])}][${J(past[3])}][0], hp = st.allies.reduce(function (a, x) { return a + Math.max(0, x.hp); }, 0);
      var pts = [h0].concat((st.HP5 || []).map(function (x) { return x[1]; }), st.over ? [hp] : []);
      return JSON.stringify({ pool: '전체', id: '1 ' + P, id2: '2 ' + Q, n: s.allies.length, over: st.over, win: st.over === 'win' ? 1 : 0, t: st.turn, ph: u.phase + 1, kneel: G.kneel || 0, ash: G.ash || 0, L: G, turns: (st.HP5 || []).map(function (x) { return x[0]; }).concat(st.turn), seg: pts.slice(1).map(function (v, i) { return (pts[i] - v) / h0; }), lost: 1 - hp / h0 }); })()`)));
    } catch (e) { out.push({ id: past.join(), err: (e.stack || e.message).slice(0, 500) }); } }
  else for (let q = +part; q < count; q += 4) { const c = L[q % L.length], kind = c.e ? 'elite' : 'battle';
    try { out.push(JSON.parse(ev(`(function () { Run.read(${J(parties[(Math.floor(q / L.length) * 37) % parties.length])}); if (Run.inTown()) Run.leaveTown(); run.act = 4; run.roomNo = ${Math.floor(q / L.length)};
      addOne(); run.party.members.forEach(function (m) { m.hp = Math.round(m.maxHp * .9); });
      var s = Run.battleSetup(Run.addRoom('battle', true).id); s.enemies = ${J(c.k)}.map(function (k) { return Run.scaled(k, 5, '${kind}'); }); s.scale = Run.scale(5, '${kind}'); s.terrain = [];
      var h0 = s.allies.reduce(function (a, u) { return a + u.hp; }, 0), st = fight(s), G = st.LOG5 || {};
      return JSON.stringify({ pool: ${J(c.pool)}, id: ${J(c.id)}, win: st.over === 'win' ? 1 : 0, t: st.turn, kneel: G.kneel || 0, ash: G.ash || 0, L: G, lost: 1 - st.allies.reduce(function (a, u) { return a + Math.max(0, u.hp); }, 0) / h0 }); })()`)));
    } catch (e) { out.push({ id: c.id, err: (e.stack || e.message).slice(0, 500) }); } }
  process.stdout.write(J(out));
}
