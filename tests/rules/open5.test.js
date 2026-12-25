// 5막 개방. 전투를 끝낼 때만 승리를 앞당기고 방 입장·보상·저장은 실제 원정과 같다.
'use strict';
const {load, test, ok, eq} = require('../lib');
function expedition() {
  const ev = load();
  ev(`function fight() { return Combat.begin({seed:8, ...Run.battleSetup(run.inNode)}); }
    function win(s) { s.enemies.forEach(e => e.hp = 0); Combat.result(s); return Run.afterBattle(s); }
    function enterBoss() { Run.nearBoss(); Run.enter(Run.explore()[0]); }
    Run.create(7);`);
  return ev;
}

test('4막 저장을 이어서 돌파하고 마을에서 본 벌과 같은 조합의 왕을 만난다. 왕은 승리 기록만 남긴다', () => {
  const e = expedition();
  e(`run.act = 4; run.bosses.length = 4;
     var past = run.bosses.slice(); enterBoss();
     var old = Run.write(), state = JSON.stringify([run.rng, run.party, run.map, run.inNode]);`);
  ok(e('readSlot(old, true) && JSON.stringify([run.rng, run.party, run.map, run.inNode]) === state'));
  eq(e('run.bosses'), e('past.concat("lateKing")'));
  e(`run.relics = RELIC_GROUPS.all.filter(k => GAME_RELICS[k].from !== 5);
     var result = win(fight()), prize = run.pendingReward;`);
  eq(e('[result.actClear, run.town.act, run.act, prize.choices[0], prize.relic.gold, Run.board().key]'),
    [4, 4, 5, e('past[3]'), e('RELIC_CONFIG.allGold'), 'lateKing']);
  ok(e('Run.read(Run.write()) && run.pendingReward.choices[0] === past[3]'));
  e(`Run.takeReward(null); Run.leaveTown(); enterBoss();
     var s = fight(), before = [run.food, run.gold, run.party.soul, run.relics.length, run.wins + 1];`);
  eq(e('King.get(s).king.past'), e('past'));
  eq(e('[win(s).result, run.over, !!run.pendingReward, !!run.town]'), ['clear', 'clear', false, false]);
  eq(e('[run.food, run.gold, run.party.soul, run.relics.length, Run.record().wins]'), e('before'));
  ok(e('BOSS_POOL[4].every(k => !Codex.finalDrop(k) && Codex.dropEss(k) && Codex.dropGear(k).length)'));
  ok(e('Codex.finalDrop("lateKing") && !Codex.dropEss("lateKing") && !Codex.dropGear("lateKing").length'));
});

test('5막 일반 적 8종과 엘리트 3종의 정수, 고유 장비 6종, 유물 6종이 전투와 보물방에서 나온다', () => {
  const e = expedition();
  e(`var drops = new Set(), gear = new Set(), relics = new Set();
    for (let i=1; i<=180; i++) {
      Run.create(i * 7919); run.act=5; run.done=2;
      run.combos={act:5,n:1,last:null,seen:[]};
      const elite = i%2===0, r = Run.addRoom(elite ? "elite" : "battle", true);
      Run.enter(r.id); r.terrain=[];
      const s=fight();
      if (elite) run.relics=RELIC_GROUPS.all.filter(k => GAME_RELICS[k].from !== 5);
      win(s);
      const p=run.pendingReward, key=p.choices[0];
      if (!s.enemies.some(u => u.key===key && !!GAME_ENEMIES[key].elite===elite)) throw Error(key);
      drops.add(key);
      if (elite) {
        if (p.gear) {
          if (GAME_EQUIPMENT[p.gear.key].from!==key) throw Error(p.gear.key);
          gear.add(p.gear.key);
        }
        relics.add(p.relic.key);
      }
    }
    // 엘리트는 전설 등급 확률이 0이다. 다시 뛰는 심장은 궁정의 유물 상자에서 확인한다.
    for (let i=1; i<=500 && !relics.has("beatingHeart"); i++) {
      Run.create(i * 7919); run.act=5;
      run.relics=RELIC_GROUPS.all.filter(k => GAME_RELICS[k].from !== 5);
      Run.enter(Run.addRoom("treasure",true).id);
      const chest=Run.openChest();
      if (chest.relic) relics.add(chest.relic.key);
    }`);
  eq(e('[drops.size, gear.size, relics.size]'), [11, 6, 6]);
  ok(e('GEAR_GROUPS.act5.every(k => gear.has(k)) && [...relics].every(k => GAME_RELICS[k].from === 5)'));
});

test('5막 세 번째 방 뒤 지도에 어울리는 자리가 하나 생기고 이어하기에도 남는다', () => {
  const e = expedition();
  e(`run.act=5; Run.arriveTown(4); Run.leaveTown();
    function seats() { return run.map.cells.filter(c => c.series==="fittingSeat" && c.type==="event" && c.known); }
    function step() { const id=Run.explore()[0]; Run.enter(id); Run.resolve(); Run.explore(); return seats().length; }`);
  eq(e('[step(), step(), step(), run.done]'), [0, 0, 1, 3]);
  ok(e('var seat=seats()[0].id; readSlot(Run.write(),true) && seats()[0].id===seat'));
});

test('궁정 전투 지형은 위세를 4까지 높이고 3턴마다 적의 그을음과 합쳐 최대 두 장만 표시한다', () => {
  const e = expedition();
  e(`var s=Combat.begin({seed:4, allies:Party.battleAllies(run.party),
    enemies:[{key:"ashMaid"},{key:"redGuard"}],terrain:["fallingAsh","throneGaze"]});
    function marks(turn, n) {
      s.turn=turn; Court.addSoot(s,n); Terrain.turnStart(s); Court.mark(s);
      return s.hand.filter(c => Court.isMarked(s,c)).length;
    }`);
  eq(e('s.enemies.map(u=>u.authority)'), [3,4]);
  eq(e('[marks(2,0),marks(3,0),marks(4,0),marks(6,2)]'), [0,1,0,2]);
});

test('궁정 승리 지형은 식량 8·혼불 4를 실제 보상과 보상 창에 같은 양만큼 한 번 더한다', () => {
  const e = expedition();
  e(`run.act=5; run.food=10; var r=Run.addRoom("battle",true);
    r.terrain=["warmFeast","sealedVault"]; Run.enter(r.id);
    var food=run.food, soul=run.party.soul; win(fight());`);
  eq(e('[run.food-food,run.party.soul-soul,run.pendingReward.food,run.pendingReward.soul]'),
    e('[REWARD_CONFIG.food+8,Level.gain("battle",5)+4,REWARD_CONFIG.food+8,Level.gain("battle",5)+4]'));
});

test('5막 방과 상자, 뒤쫓는 것, 길 위의 한마디에 궁정 표를 쓴다', () => {
  const e = expedition();
  eq(e(`[BOSS_POOL[5], ENCOUNTER_RULES.act[5], REWARD_CONFIG.grades.battle[5], REWARD_CONFIG.grades.elite[5],
    GEAR_CONFIG.actMul[5], GEAR_CONFIG.drop.grades[5], TREASURE_CONFIG.actShift[5], CHASE_CONFIG.act[5],
    TERRAIN_CONFIG.theme[5], ROAD_TALK.filter(d=>d.act===5).length]`),
    [['lateKing'], {threeChance:0.6,threeChanceDeep:0.75}, [20,40,31,9], [0,36,47,17], 2, [10,38,39,13], [-40,6,21,13], 1.4, 'court', 3]);
});
