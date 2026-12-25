'use strict';
const { load, test, eq } = require('../lib');
function battle(gear = [], hand = 0) {
  const ev = load();
  ev(`var st = Combat.begin({ seed: 2, relics: ['meltlessKey'], grow:{hand:${hand},ap:0},
    allies: [{key:'a',gear:${JSON.stringify(gear)}},{key:'b'}],
    enemies:[{key:'cursedXbow',hp:500}], deck:[] });
    var a=st.allies[0], b=st.allies[1], uid=900;
    function play(id) {
      st.ap=100; st.hand.push({id, uid: ++uid, owner:a.uid});
      Combat.play(st,uid);
    }`);
  return ev;
}
test('열쇠는 아군 카드로 해제할 때만 추가 방어막을 주고 동시 해빙과 겹치지 않는다', () => {
  const ev=battle();
  ev('a.status.weak=1; Status.remove(st,a,"weak"); play("purifyingLight")');
  eq(ev('a.shield'),0);
  ev('a.status.freeze=1; a.status.weak=2; b.status.rot=2; play("purifyingLight")');
  eq(ev('[a.shield,b.shield]'),[8,4]);
  ev('a.status.weak=1; play("purifyingLight")');
  eq(ev('a.shield'),8);
  ev('Combat.endTurn(st); a.status.weak=1; play("purifyingLight")');
  eq(ev('a.shield'),4);
});
test('눈신발은 자리 이동이 실제로 일어난 첫 한 번만 방어막을 준다', () => {
  const ev=battle(['snowShoes']);
  ev('Pos.shift(st,a,-1,1)'); eq(ev('a.shield'),0);
  ev('Pos.swap(st,a,b); Pos.swap(st,a,b)'); eq(ev('[a.shield,b.shield]'),[8,0]);
  ev('Combat.endTurn(st); Pos.swap(st,a,b)'); eq(ev('a.shield'),0);
});
test('도박꾼의 바지는 기본 손패 5~7장에 맞춰 부족한 한 장만 보충한다', () => {
  for (const extra of [0,1,2]) {
    const ev=battle(['gamblerPants'],extra);
    ev('st.deck=Array.from({length:30},(_,i)=>({id:"basicAttack",uid:100+i,owner:a.uid})); st.handDebt=1; Combat.endTurn(st)');
    eq(ev('st.hand.length'),5+extra);
    ev('Combat.endTurn(st)'); eq(ev('st.hand.length'),5+extra);
  }
});
test('1막 전용 여섯 사건은 모두 가중치 2', () => {
  eq(load()('Object.values(GAME_EVENTS).filter(e=>e.pool===1).map(RunEvent.weight)'),[2,2,2,2,2,2]);
});
