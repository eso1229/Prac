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

test('직전 정상 저장을 보관하고 읽기 실패 때 원본과 진행 상태를 지킨다', () => {
  const ev = load();
  ev('Run.create(17); Run.explore(); run.gold = 42; saveRun(); run.gold = 90; saveRun()');
  ok(ev('hasBackup()'));
  for (const raw of ['invalid', '', '{"v":5,"run":{}}', '{"v":4,"run":{"party":{},"rooms":[]}}']) {
    ev('localStorage.setItem(SaveData.KEY,' + JSON.stringify(raw) + ')');
    eq(ev('[loadRun(), run.gold, localStorage.getItem(SaveData.KEY)]'), [false, 90, raw]);
  }
  eq(ev('[loadRun(true), run.gold, loadRun()]'), [true, 42, true]);
  eq(ev('Run.create(18); saveRun(true); hasBackup()'), false);
  eq(ev('run.gold++; saveRun(); clearSave(); hasSave()'), false);
});

test('저장 공간 부족일 때 성공 표시를 보내지 않고 재시도할 수 있다', () => {
  const ev = load();
  ev('Run.create(5); saveRun(); var set = localStorage.setItem, good=0,bad=0; onRunSaved=()=>good++;onRunSaveError=()=>bad++');
  eq(ev('run.gold=51;localStorage.setItem=()=>{throw Error()}; [saveRun(),good,bad]'), [false,0,1]);
  eq(ev('localStorage.setItem=set;[saveRun(),good,bad,loadRun(),run.gold]'), [true,1,1,true,51]);
});
