'use strict';
const { load, test, eq, ok } = require('../lib');

function setup() {
  const ev = load();
  ev(`GAME_ENEMIES.bag = { name:'자루', hp:500, acts:[{id:'idle', name:'쉼', w:1, target:'self', fx:[]}] };
    function begin(n, relics) {
      const allies = Array.from({length:4}, (_,i) => ({
        key:'a'+i, name:'대원'+i,
        essences:Array.from({length:Math.floor((n+3-i)/4)}, () => ({key:'shieldKnight'}))
      }));
      return Combat.begin({seed:7, allies, enemies:[{key:'bag'}], relics});
    }
    var s = begin(0,['funeralWeight']);
    function swap(i=0) {return Piles.redraw(s,s.hand[i].uid)}
    function fail() {
      const before = JSON.stringify(s);
      return !swap() && JSON.stringify(s)===before;
    }`);
  return ev;
}

test('교체 횟수는 출전 정수 10개, 20개에서 늘고 새 턴에 한도만큼 돌아온다', () => {
  const ev = setup();
  eq(ev('[0,9,10,19,20,28].map(n=>begin(n).redrawLeft)'), [1,1,2,2,3,3]);
  eq(ev('s=begin(20);swap();swap();s.redrawLeft'),1);
  eq(ev('Combat.damage(s,null,s.allies[0],999,"phys");Combat.endTurn(s);[s.turn,s.redrawLeft]'),[2,3]);
  ok(ev('swap() && swap() && swap() && fail()'));
});

test('교체는 10장 손패와 행동력 0에서도 제자리에서 한 장만 바꾼다', () => {
  const ev = setup();
  ev(`BattleState.draw(s,5); s.ap=0;
    var old=s.hand[3], next=s.deck.at(-1), expected=s.hand.slice();expected[3]=next;`);
  ok(ev('!!Combat.cannotPlay(s,old) && swap(3)'));
  ok(ev('s.hand.length===10 && s.hand.every((c,i)=>expected[i]===c) && s.discard.at(-1)===old'));
  eq(ev('[s.ap,s.turnPlays,s.turnUids,s.redrawLeft,s.deck.length]'), [0,0,[],0,21]);
  ok(ev('fail()'));
});

test('교체는 버림·뽑힘·장례 종의 추·일회용 제외를 발동하지 않는다', () => {
  const ev = setup();
  ev(`s=begin(10,['funeralWeight']);s.ap=10;s.hand[0].id='emptyPalanquin';s.deck.at(-1).id='pourOil';
    Events.take(s);`);
  ok(ev("swap() && s.hand[0].id==='pourOil' && swap()"));
  eq(ev('[s.ap,s.hand.length,s.discard.length,s.exile.length,s.allies.reduce((n,u)=>n+u.shield,0)]'),[10,5,2,0,0]);
  eq(ev("s.events.map(x=>x.type)"),['draw','redraw','draw','redraw']);
});

test('빈 덱은 교체 직전의 버림 더미만 섞고 닳은 기도서는 한 번 발동한다', () => {
  const ev = setup();
  ev(`s=begin(0,['wornPrayer']);s.ap=0;s.allies[0].hp=60;
    var only=s.deck.pop(), old=s.hand[0];s.discard=[only];s.deck=[];Events.take(s)`);
  ok(ev('swap() && s.hand[0]===only && s.discard.length===1 && s.discard[0]===old'));
  eq(ev("[s.ap,s.allies[0].hp,s.events.filter(x=>x.type==='shuffle').length]"),[20,65,1]);
});

test('임시 카드, 죄목, 선택 대기, 적 차례, 전투 종료, 빈 더미는 상태와 난수를 보존한다', () => {
  const ev = setup();
  for (const arg of ["s.hand[0].temp=true","s.hand[0].sin=5","s.hand[0].id='sinCharge'",
    "s.pending={kind:'discard'}","s.phase='enemy'","s.over='win'","s.deck=[]"]) {
    ok(ev('s=begin(0);'+arg+';fail()'),arg);
  }
  ok(ev('s=begin(10);var stale=s.hand[0].uid;swap() && !Piles.redraw(s,stale) && s.redrawLeft===1'));
});

test('장착 미리보기의 턴당 교체 횟수와 전투 한도가 일치한다', () => {
  const ev=load();
  ev(`var p=Party.create(7),m=p.members[1],e={key:"bloodKnight",lv:0};
    p.members.forEach((a,i)=>a.essences=Object.keys(GAME_ESSENCES).slice(0,5-i).map(key=>({key,lv:0})));
    var before=JSON.stringify(p),d=Party.deckChange(p,m.key,e);`);
  ok(ev('before===JSON.stringify(p)'));
  eq(ev('[d.before.redraw,d.after.redraw]'),[1,2]);
  eq(ev('m.essences.push(e); Combat.begin({seed:4, allies:Party.battleAllies(p), enemies:[{key:"archer"}]}).redrawLeft'),2);
});
