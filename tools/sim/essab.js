// 사용법: node tools/sim/essab.js [판 수] [정수 키,키...]  (개발용)
// 시작할 때 정수 1개를 쥐여 주고 (같은 시드) 1막·2막 클리어를 비교
const T = require('./town'); const { ESS, COMMON_BY_GRADE } = require('./data');
const N = +process.argv[2] || 1000; const keys = process.argv[3] ? process.argv[3].split(',') : COMMON_BY_GRADE.flat();
function go(k) { let a1 = 0, a2 = 0; for (let i = 0; i < N; i++) { const r = T.run(3 + i * 7919, false, k ? { startEss: [k] } : {}); if (r.a1) { a1++; if (r.a2) a2++; } } return [a1 / N, a2 / N]; }
const b = go(null); console.log('기준', (100 * b[0]).toFixed(1), (100 * b[1]).toFixed(1));
for (const k of keys) { const r = go(k); console.log(`${ESS[k].n}(${ESS[k].g}) 1막 ${(100 * (r[0] - b[0])).toFixed(1)} 전체 ${(100 * (r[1] - b[1])).toFixed(1)}`); }
