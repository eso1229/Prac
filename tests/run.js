// 규칙 테스트 실행: node tests/run.js  (tests/rules/*.test.js 를 모두 돌린다)
'use strict';
const fs = require('fs');
const path = require('path');
const T = require('./lib');
const dir = path.join(__dirname, 'rules');
const only = process.argv[2]; // 파일 이름 일부를 주면 그 파일만
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.test.js') && (!only || f.includes(only))).sort()) require(path.join(dir, f));
let pass = 0, fail = 0;
for (const t of T.tests) {
  try { t.fn(); pass++; console.log('  통과  ' + t.name); }
  catch (e) { fail++; console.log('  실패  ' + t.name + '\n        ' + e.message); }
}
console.log(`\n규칙 테스트 ${pass + fail}개 중 통과 ${pass}, 실패 ${fail}`);
process.exit(fail ? 1 : 0);
