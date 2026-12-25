'use strict';
const {load,test,eq,ok}=require('../lib');
function full() {
  const ev=load();
  ev('Run.create(8);while(!Gear.invFull(run.party))Gear.gain(run.party,"rustySword");run.gearMiss.boss=2;');
  return ev;
}
test('고유 장비를 포기하면 누적 보존. 교체 후에만 초기화하고 중복 수령 차단',()=>{
  const ev=full();
  ev('function boss(){return Run.uniqueDrop({enemies:[{key:"ashBride"}]},"boss")} boss(); saveRun(); loadRun()');
  eq(ev('[Run.decideGear(-1),Run.decideGear(null),run.gearMiss.boss]'),[false,true,2]);
  ok(ev('var d=boss();Run.decideGear(4)'));
  eq(ev('[run.party.gear[4].key===d.key,run.gearMiss.boss,Run.decideGear(3),run.party.gear.length]'),[true,0,false,30]);
});
test('장비 두 개를 순서대로 비교하고 막 보정을 보존한다',()=>{
  const ev=full();
  ev('Run.offerGear("oakStaff",2);Run.offerGear("quiltedArmor",3);Run.decideGear(null);saveRun();loadRun()');
  eq(ev('[Run.decideGear(0),run.party.gear[0].act,run.party.gear[0].key]'),[true,3,'quiltedArmor']);
});
test('상점은 빈 칸이나 명시적으로 고른 교체 칸이 있어야 결제한다',()=>{
  const ev=full();
  ev('Run.arriveTown(1);run.gold=1000;var it=Run.shop().gear[0]');
  eq(ev('[Run.buyGear(0),Run.buyGear(0,999),run.gold]'),[false,false,1000]);
  eq(ev('[Run.buyGear(0,1),Run.buyGear(0,2),run.gold+it.price,run.party.gear[1].key===it.key]'),[true,false,1000,true]);
});
