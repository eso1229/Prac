// 저장·이어하기 테스트 (기기 저장, 저장 형식 v2)
'use strict';
const { load, test, eq, ok } = require('../lib');

test('새 런을 저장하면 이어하기가 가능하다', () => {
  const ev = load();
  ev('Run.create(3); saveRun()');
  ok(ev('hasSave()'), '저장이 있어야 한다');
  ok(ev('loadRun()'), '불러오기가 성공해야 한다');
});

test('저장을 지우면 이어하기가 없다', () => {
  const ev = load();
  ev('Run.create(3); saveRun(); clearSave()');
  eq(ev('hasSave()'), false);
});

test('옛 1차 프로토타입 저장(v1)은 읽지 않는다', () => {
  const ev = load();
  ev(`localStorage.setItem(SaveData.KEY, JSON.stringify({ v: 1, run: { map: {} } }))`);
  eq(ev('loadRun()'), false);
});
