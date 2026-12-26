// 4단계. 일반 사건 선택에서 다음 귀환과 출발까지.
'use strict';
const { load, test, eq, ok } = require('../lib');
const keys = ['brokenIron', 'lastFerry', 'snowThread', 'falseFace'];
function visit(act) {
  const ev = load();
  ev(`Run.create(74); run.act=${act}; run.gold=3000; run.keys=0;
    function choose(k,i) {
      run.rooms=[]; var n=Run.addRoom("event",true); Run.enter(n.id);
      RunEvent.start(k); return RunEvent.choose(i);
    }
    function arrive() { const a=run.act++; Run.arriveTown(a); }
  `);
  return ev;
}
test('마을 인연은 해당 막에서만 한 번 등장한다. 5막과 일반 정수·수식어 후보에서는 제외한다', () => {
  const ev = visit(1);
  eq(ev('ESSENCE_GROUPS.guests'), keys);
  eq(ev('[1,2,3,4,5].map(a => ESSENCE_GROUPS.guests.filter(k => RunEvent.can(k,a)))'), keys.map(k=>[k]).concat([[]]));
  eq(ev('[1,2,3,4,5].map(a => RunEvent.can("guildSeal",a))'), [true,true,true,true,false]);
  ok(ev('ESSENCE_GROUPS.guests.every(k=>!NAMES.first.includes(TOWN_GUESTS[k].name) && !NAMES.title.includes(EPITHETS[k].name) && !Epithet.pool(run.party).includes(k) && !ESSENCE_GROUPS.common.includes(k) && !EssUp.can(k) && Codex.essKeys().includes(k))'));
  eq(ev('choose("brokenIron",1); choose("guildSeal",1); [RunEvent.can("brokenIron",1),RunEvent.can("guildSeal",2),run.gold]'), [false,false,3100]);
  eq(ev('arrive(); [!!run.town.guild,run.tavern.offers.some(o=>o.guest)]'),[false,false]);
});
test('약속한 네 대원은 새로고침과 저장을 거쳐도 동일하고 실제 전투 덱에 전용 카드가 들어간다', () => {
  keys.forEach((key,i)=>{
    const ev=visit(i+1);
    ev(`var k="${key}", data=TOWN_GUESTS[k], before=run.party.members.map(m=>m.hp); choose(k,0)`);
    if (!i) eq(ev('run.party.members.map((m,j)=>before[j]-m.hp)'),[8,0]);
    eq(ev('run.ev.town.guest'),key);
    ev('Run.read(Run.write()); arrive(); var held=JSON.stringify(run.tavern.offers[0]); Run.refreshTavern(); Run.read(Run.write()); var o=run.tavern.offers[0]');
    eq(ev('[run.tavern.offers.length,JSON.stringify(o)===held,o.guest,o.name===data.name,o.title===EPITHETS[k].name,o.essences[0],o.lv]'),[4,true,key,true,true,key,[2,3,4,4][i]]);
    eq(ev('run.gold=o.price-1; [Run.hire(0),o.hired||false,run.gold===o.price-1]'),[null,false,true]);
    eq(ev('run.gold++;var m=Run.hire(0); [m.name,run.gold,Run.hire(0)]'),[ev('data.name'),0,null]);
    ev('Run.read(Run.write());var party=Party.battleAllies(run.party), z=party[2], deck=Combat.buildDeck(party).filter(c=>c.owner===z.key), st=Combat.begin({allies:party,enemies:["archer"],seed:1})');
    eq(ev('[z.epi,z.essences[0].key,st.allies[2].epi]'),[key,key,key]);
    ok(ev('GAME_ESSENCES[k].cards.every(c=>GAME_CARDS[c.id] && deck.filter(x=>x.id===c.id).length===c.n)'));
    ok(ev('Object.keys(GAME_ESSENCES[k].trait).filter(f=>f!=="name" && f!=="desc").every(f=>Trait.get(st.allies[2])[f])'));
  });
});
test('고유 대원과 용병의 동생·순례자 할인 동시 등장, 정원 초과 방지, 출발 뒤 만료', () => {
  const ev=visit(2);
  ev('choose("lastFerry",0);choose("guildSeal",0);Object.assign(run.ev.town,{brother:true,tavernCut:30});arrive();var p=run.party; Party.recruit(p);Party.recruit(p);var old=run.gold;');
  eq(ev('[run.tavern.offers.map(o=>o.guest||o.cut||0),Run.hire(0),run.gold===old]'),[['lastFerry',50,30,0],null,true]);
  ok(ev('run.tavern.offers.every(o=>{const b=Run.offerScore(o)*TAVERN_CONFIG.price.perScore+40+o.essences.reduce((n,k)=>n+SHOP_CONFIG.essPrice[GAME_ESSENCES[k].grade]/2,0);return o.price===Math.round((Math.round(b)+EPITHET_CONFIG.price[Epithet.of(o).type])*(100-(o.cut||0))/100*0.8)})'));
  eq(ev('Run.leaveTown(); Run.read(Run.write()); arrive(); [!!run.town.guild, run.tavern.offers.some(o=>o.guest||o.cut),Run.foodPrice()]'), [false,false,5]);
});
test('인장 할인은 모든 마을 골드 비용에 한 번만 적용하고 판매가와 열쇠 비용은 그대로 둔다', () => {
  const ev=visit(2);
  ev('choose("guildSeal",0); Run.read(Run.write()); arrive(); var a = JSON.stringify(Run.shop());Run.read(Run.write());var sh=Run.shop(), p=run.party, m=p.members[0]');
  eq(ev('[JSON.stringify(sh)===a,Run.foodPrice(),Run.refreshPrice(),Run.shopRefreshPrice(),Run.templePrice("porter"),Run.cursePrice()]'),[true,4,12,12,20,32]);
  ok(ev('sh.stock.every(x=>x.price===Math.round(SHOP_CONFIG.essPrice[GAME_ESSENCES[x.key].grade]*0.8)) && sh.gear.every(x=>x.price===Math.round(Gear.price(x.key)*0.8))'));
  eq(ev('var old=run.gold;Run.buyFood(2); Run.buyEssence(0,"inv");Run.buyGear(0);[old-run.gold-sh.stock[0].price-sh.gear[0].price,sh.stock[0].sold,sh.gear[0].sold]'),[8,true,true]);
  eq(ev('old=run.gold; Run.refreshShop(); Run.refreshTavern(); [old-run.gold,Run.refreshPrice(),Run.shopRefreshPrice()]'),[24,24,24]);
  ev('Party.equipNew(p,m.key,"porter"); Mark.add(m,"dimEyes",2);run.relics.push("undertakerTongs"); old=run.gold;Run.templeRemove(m.key,0);Run.cureCurse(m.key,0)');
  eq(ev('old-run.gold'),42);
  ev('Gear.gain(p,"devSword",0,2);var ref=Run.smithTargets().find(x=>x.it.key==="devSword").ref;old=run.gold;Run.smithUp(ref);Run.smithUp(ref)');
  eq(ev('old-run.gold'),60);
  eq(ev('run.keys=3;old=run.gold;Run.openSmithChest();var sell=Gear.sellPrice(p.gear[0]);Run.leaveTown();[run.keys,run.gold-old,Run.foodPrice(),Gear.sellPrice(p.gear[0])===sell]'),[0,0,7,true]);
});
