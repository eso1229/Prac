'use strict';
const { load, test, eq, ok } = require('../lib');

function setup() {
  const ev = load();
  ev(`var st = Combat.begin({seed:7, allies:['a','b','c','d'].map(key=>({key,name:key})),
        enemies:[{key:'graveKeeper'}], deck:[]});
      var [A,B,C,D] = st.allies;
      st.ap = 100;
      function give(id) {
        var c = {uid:st.nextUid++, id, owner:A.uid};
        st.hand.push(c);
        return c.uid;
      }`);
  return ev;
}

test('정수 방어막은 강화 후에도 본인 전용이 없다. 뼈 갑옷의 대상과 선택 규칙은 기본 방어와 같다', () => {
  const ev = setup();
  eq(ev(`Array.from(new Set(Object.values(ESSENCE_GROUPS).flat())).flatMap(key=>{
    const ids=[];
    for(let lv=0;lv<=EssUp.max(key);lv++) for(const {id} of EssUp.cards({key,lv})){
      const d=GAME_CARDS[id];
      if(d.target==='self' && d.fx.some(f=>f.op==='shield')) ids.push(id);
    }
    return ids;
  })`), []);
  ev("var uid=give('bpArmor'); D.hp=0; A.def=15; B.def=30");
  eq(ev('Combat.targets(st,st.hand[0])'),ev('[A.uid,B.uid,C.uid]'));
  ok(ev('!Combat.play(st,uid) && !Combat.play(st,uid,D.uid) && !Combat.play(st,uid,st.enemies[0].uid)'));
  ok(ev('!Combat.play(st,uid,[B.uid,C.uid]) && st.ap===100 && Combat.play(st,uid,B.uid)'));
  eq(ev('[A.shield,B.shield,C.shield,st.ap]'),[0,36,0,85]);
});

test('성벽 세우기와 떠받치기는 선택한 대원 바로 뒤도 보호한다. 끝 칸은 한 명만 보호한다', () => {
  for(const [id,amount,behind] of [['kgRampart',19,15],['coHold',12,20]]) {
    for(const pos of [1,2,3,4]) {
      const ev=setup();
      ev(`var uid=give('${id}'), target=st.allies[${pos-1}], preview=Combat.preview(st,uid,[target.uid])`);
      const expected=[0,0,0,0];
      expected[pos-1]=amount;
      if(pos<4) expected[pos]=behind;
      eq(ev('st.allies.map(u=>preview[u.uid]?.shield||0)'),expected);
      ok(ev('Combat.play(st,uid,target.uid)'));
      eq(ev('st.allies.map(u=>u.shield)'),expected);
    }
  }
});

test('도발과 반격 태세의 반격은 카드 주인, 방어막은 선택한 대원에게 준다. 후퇴의 이동과 면사포는 쓴 대원에게 남는다', () => {
  const ev=setup();
  ok(ev("Combat.play(st,give('counterStance'),C.uid)"));
  eq(ev('[A.shield,C.shield,A.status.taunt,A.status.counter,C.status.taunt||0,C.status.counter||0]'),[0,11,2,2,0,0]);
  ev("var uid=give('fallBack'), p=Combat.preview(st,uid,[D.uid])");
  eq(ev('[p[A.uid].move.to,!!p[D.uid].move,p[D.uid].shield]'),[2,false,5]);
  ok(ev('Combat.play(st,uid,D.uid)'));
  eq(ev('[A.pos,D.pos,D.shield]'),[2,4,5]);
  ok(ev("Combat.play(st,give('veilMend'),B.uid)"));
  eq(ev('[A.status.veil,B.status.veil||0,A.shield,B.shield]'),[1,0,0,9]);
});

test('모든 도발 방어막 카드와 강화본은 주인이 도발한다. 전원·추가 칸에는 나눠 막기를 중첩하지 않는다',()=>{
  const ev=setup();
  const keys=ev(`ESSENCE_GROUPS.common.forEach(k=>{for(let lv=1;lv<=EssUp.max(k);lv++)EssUp.cards({key:k,lv})});
    Object.keys(GAME_CARDS).filter(id=>{
      const d=GAME_CARDS[id];
      return d.target==='ally' && d.fx.some(f=>f.key==='taunt') && d.fx.some(f=>f.op==='shield');
    })`);
  eq([...new Set(keys.map(id=>id.split('~')[0]))].sort(),['counterStance','crFront','dogKnot','fcGate','fwStand','keeperCry','sentinelShout']);
  for(const id of keys){
    ev('A.status={}; B.status={}; B.shield=0; st.ap=100');
    ok(ev("Combat.play(st,give('"+id+"'),B.uid)"));
    ok(ev('A.status.taunt>0 && !B.status.taunt && B.shield>0'));
  }
  const share=load();
  share(`var st=Combat.begin({seed:7,allies:['a','b','c','d'].map(key=>({key,name:key,essences:['shieldKnight']})),enemies:[{key:'graveKeeper'}],deck:[]});
    st.ap=100;
    function cast(id,target){const c={uid:st.nextUid++,id,owner:st.allies[0].uid};st.hand.push(c);return Combat.play(st,c.uid,target)}`);
  ok(share('cast("shieldWall")'));
  eq(share('st.allies.map(u=>u.shield)'),[16,16,16,16]);
  ok(share('cast("kgRampart",st.allies[1].uid)'));
  eq(share('st.allies.map(u=>u.shield)'),[25,35,31,16]);
});
