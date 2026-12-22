// 난이도 재는 도구(tools/sim/real.js)가 지금 게임 코드로 끝까지 도는지 (구현 64번). 난이도 숫자 자체는 재지 않는다
'use strict';
const { test, eq, ok } = require('../lib');
const { play } = require('../../tools/sim/real');

test('자동 플레이(real.js)가 진짜 게임 코드로 원정을 오류 없이 끝낸다', () => {
  const r = play(3, 11);
  eq(r.errs, []);
  ok(r.out.length === 3 && r.out.every(x => x.end === 'clear' || x.end === 'lose'), '끝난 결과');
});
