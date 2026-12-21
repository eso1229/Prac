// 저장·이어하기 테스트
'use strict';
const { load, test, eq, ok } = require('../lib');

test('새 런을 저장하면 이어하기가 가능하다', () => {
  const ev = load();
  ev('newRun(); saveRun()');
  ok(ev('hasSave()'), '저장이 있어야 한다');
  ok(ev('loadRun()'), '불러오기가 성공해야 한다');
});

test('저장을 지우면 이어하기가 없다', () => {
  const ev = load();
  ev('newRun(); saveRun(); clearSave()');
  eq(ev('hasSave()'), false);
});
