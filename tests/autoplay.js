// 자동 플레이 (완주 점검용, 구현 31번·58번): 테스트가 load()한 게임 안에서 돌릴 코드 글.
// autoBattle(전투) · takeFirst(보상 첫 번째) · autoEvent(이벤트) · playAct1(1막 한 판) · autoTown(마을) · playRun(원정 끝까지)
'use strict';
const AUTO = `
function autoBattle(id, setup) {
  var s = setup || Run.battleSetup(id);
  var st = Combat.begin({ seed: Run.battleSeed(), allies: s.allies, enemies: s.enemies, scale: s.scale, grow: s.grow, food: s.food, owed: s.owed });
  for (var turn = 0; turn < 80 && !st.over; turn++) {
    for (var guard = 0; guard < 40 && !st.over; guard++) {
      var ok = st.hand.filter(function (x) { return !Combat.cannotPlay(st, x); });
      var c = ok.find(function (x) { return Combat.data(x).type === 'attack'; }) || ok[0]; // 공격 카드 먼저
      if (!c) break;
      var picks, t = Combat.spec(st, c).type;
      if (t === 'allyThenEnemy') { var a = Combat.targets(st, c, [])[0]; picks = [a, Combat.targets(st, c, [a])[0]]; }
      else if (Combat.needsTarget(st, c)) { var L = Combat.targets(st, c), k = Combat.pickCount(st, c), o = L.length > k ? turn % (L.length - k + 1) : 0; picks = L.slice(o, o + k); } // 턴마다 대상을 돌아가며 (성물함 같은 적도 노린다)
      if (!Combat.play(st, c.uid, picks)) { st.hand.splice(st.hand.indexOf(c), 1); st.discard.push(c); continue; }
      while (st.pending) Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st)));
      Combat.result(st);
      Events.take(st);
    }
    if (!st.over) { Combat.endTurn(st); while (st.pending) Piles.choose(st, st.pending.options.slice(0, Piles.chooseCount(st))); Combat.result(st); } // 기록(기록관): 턴 끝에 보존할 카드를 고른다
    Events.take(st);
  }
  if (!st.over) throw new Error('전투가 80턴 안에 끝나지 않음: ' + id);
  return Run.afterBattle(st);
}
// 갈 방 고르기: 남은 조각을 모두 모으고 보스방까지 가는 길이 가장 짧은 방. 세 번에 한 번은 돌아가며 아무 방
function pickRoom(ids, step) {
  ids = ids.filter(id => !Run.node(id).keepLeft);
  if (step % 3 === 2) return ids[step % ids.length];
  return ids.slice().sort(function (a, b) { return Run.tourFrom(a) + Run.backSteps(Run.node(a)) - Run.tourFrom(b) - Run.backSteps(Run.node(b)); })[0];
}
// 레벨: 낮은 대원부터 올리고(공격력·마력·방어력을 돌아가며), 보유 정수를 끼우고, 끼울 곳이 없는 정수는 태운다 (data/level.js)
function autoLevel() {
  var P = run.party; if (run.over) return;
  for (var g = 0; g < 40; g++) {
    var i = P.inv.findIndex(function (e) { return P.members.some(function (m) { return !Party.blockFor(m, e.key); }); });
    if (i >= 0) { Party.equip(P, P.members.find(function (m) { return !Party.blockFor(m, P.inv[i].key); }).key, i); continue; }
    var m = P.members.slice().sort(function (a, b) { return Level.of(a) - Level.of(b); })[0];
    if (m && Level.up(P, m.key, Level.STATS[Level.of(m) % 3])) continue;
    if (P.inv.length > 3) { Level.burn(P, 0); continue; }
    break;
  }
}
function takeFirst() {
  var R = run.pendingReward; if (!R) { autoLevel(); return; }
  while ((R = run.pendingReward)) {
    var k = R.choices[0], m = k && run.party.members.find(function (x) { return !Party.blockFor(x, k); });
    if (!Run.takeReward(k, k ? (m ? m.key : 'inv') : undefined)) Run.takeReward();
  }
  autoLevel();
}
// 이벤트 자동 진행: 고를 수 있는 선택지 중 (step 번째로) 하나, 대원·정수·장비는 앞에서부터. 이벤트 전투는 autoBattle
function autoEvent(step, events) {
  if (!RunEvent.start().key) { Run.passEvent(); return null; }
  events[RunEvent.node().event.key] = (events[RunEvent.node().event.key] || 0) + 1;
  for (var g = 0; g < 10 && run.inNode && !run.over; g++) {
    var sc = RunEvent.scene(), ok = sc.choices.map(function (c, i) { return i; }).filter(function (i) { return !RunEvent.why(sc.choices[i]); });
    var i = Run.node(run.inNode).piece ? ok[0] : ok[(step + g) % ok.length], c = sc.choices[i], sel;
    if (c.pick === 'member') sel = run.party.members.find(function (m) { return RunEvent.memberOk(c, m); }).key;
    else if (c.pick) sel = RunEvent.targets(c.pick).slice(0, c.pick.n || 1).map(function (x) { return x.ref; });
    var out = RunEvent.choose(i, sel);
    if (!out) throw new Error('이벤트 선택 실패 ' + RunEvent.node().event.key + ' ' + i);
    if (out.battle) { var r = autoBattle(null, RunEvent.battleSetup()); if (r.result === 'lose') return 'lose'; }
    takeFirst();
  }
  return null;
}
// 1막 한 판: { end: 'act2' | 'lose', rooms, types, boss, actClear, saved }
function playAct1(seed, events) {
  Run.create(seed); events = events || {};
  var types = {}, boss = false, actClear = 0, saved = true;
  for (var step = 0; step < 60 && !run.over && run.act === 1; step++) {
    var ids = Run.explore(); if (!ids.length) throw new Error('후보 방이 없음');
    var id = pickRoom(ids, step), n = Run.node(id);
    Run.enter(id);
    // 방마다 저장 → 다시 읽기 (이어하기)가 깨지지 않는지
    var txt = Run.write(); if (!Run.read(txt)) saved = false;
    if (run.over) break;
    n = Run.node(id); types[n.type] = (types[n.type] || 0) + 1;
    if (n.type === 'battle' || n.type === 'elite' || n.type === 'boss') {
      if (n.type === 'boss') boss = true;
      var r = autoBattle(id);
      if (r.result === 'lose') break;
      if (r.actClear) actClear = r.actClear;
      takeFirst();
      if (autoRest(id) === 'lose') break;
    } else if (n.type === 'rest') Run.camp(run.food >= MAP_CONFIG.campFood);
    else if (n.type === 'treasure') { Run.openChest(); takeFirst(); }
    else if (n.type === 'shop') { Run.buyFood(3); Run.leaveShop(); }
    else if (n.type === 'keepsake') RunKeep.leave();
    else if (n.type === 'event') { if (autoEvent(step, events) === 'lose') break; }
    if (run.inNode) throw new Error(n.type + ' 방이 끝나지 않음');
  }
  return { end: run.over || (run.act === 2 ? 'act2' : 'stuck'), rooms: Run.log().rooms, types: types, boss: boss, actClear: actClear, saved: saved };
}
// 지형이 남긴 방의 나머지: 공동묘지의 두 번째 전투, 도굴 가능의 상자 (구현 59번)
function autoRest(id) {
  for (var g = 0; g < 4 && run.inNode === id && !run.over; g++) {
    var n = Run.node(id);
    if (n.chest) { Run.openChest(); takeFirst(); }
    else if (n.grave === 1) { var r = autoBattle(id); if (r.result === 'lose') return 'lose'; takeFirst(); }
  }
  return null;
}
// 보유 칸의 장비를 빈 칸에 입힌다 (앞 대원부터)
function autoWear() {
  for (var g = 0; g < 40; g++) {
    var done = false;
    for (var i = 0; i < run.party.gear.length && !done; i++) {
      var slot = Gear.data(run.party.gear[i].key).slot, m = run.party.members.find(function (x) { return !Gear.slotOf(x, slot); });
      if (m && Gear.equip(run.party, m.key, i)) done = true;
    }
    if (!done) return;
  }
}
// 마을 자동 진행: 선술집 영입(살 수 있으면 1명), 상점 정수 1개, 대장간 강화, 신전 저주 치료, 게시판 보기, 떠나기. 쓴 시설 목록
function autoTown() {
  var used = [];
  if (Run.board().name) used.push('board');
  if (run.tavern && run.tavern.offers.some(function (o, i) { return !Run.hireWhy(i) && Run.hire(i); })) used.push('tavern');
  var sh = Run.townShop();
  if (sh && sh.stock.some(function (x, i) { var m = run.party.members.find(function (mm) { return !Party.blockFor(mm, x.key); }); return Run.buyEssence(i, m ? m.key : 'inv'); })) used.push('shop');
  if (sh && sh.gear.some(function (x, i) { return Run.buyGear(i); })) used.push('shopGear');
  autoWear();
  var t = Run.smithTargets()[0];
  if (t && !Run.smithWhy(t.ref) && Run.smithUp(t.ref)) used.push('smith');
  run.party.members.forEach(function (m) { (m.curses || []).forEach(function (c, i) { if (Run.cureCurse(m.key, i)) used.push('temple'); }); });
  if (!Run.leaveTown()) throw new Error('마을을 떠나지 못함');
  return used;
}
// 원정 끝까지 한 판 (strong = 세게): { end: 'clear' | 'lose' | 'stuck', act, town: [쓴 시설], bosses, rooms, saved }
// strong = 대원을 세게 (5막까지 지나가 보려고)
function playRun(seed, events, strong) {
  Run.create(seed); events = events || {};
  if (strong) run.party.members.forEach(function (m) { m.maxHp *= 20; m.hp = m.maxHp; m.atk *= 16; m.def *= 12; m.mag *= 16; });
  var town = null, bosses = [], saved = true, types = {};
  for (var step = 0; step < 160 && !run.over; step++) {
    if (Run.inTown()) { town = (town || []).concat(autoTown()); continue; }
    var ids = Run.explore(); if (!ids.length) throw new Error('후보 방이 없음');
    var id = pickRoom(ids, step);
    Run.enter(id);
    var txt = Run.write(); if (!Run.read(txt)) saved = false;
    if (run.over) break;
    var n = Run.node(id); types[run.act + n.type] = (types[run.act + n.type] || 0) + 1;
    if (n.type === 'battle' || n.type === 'elite' || n.type === 'boss') {
      if (n.type === 'boss') bosses.push(Run.bossKey(n.act));
      var r = autoBattle(id);
      if (r.result === 'lose') break;
      takeFirst(); autoWear();
      if (autoRest(id) === 'lose') break;
    } else if (n.type === 'rest') Run.camp(run.food >= MAP_CONFIG.campFood);
    else if (n.type === 'treasure') { Run.openChest(); takeFirst(); autoWear(); }
    else if (n.type === 'shop') { Run.buyFood(3); Run.leaveShop(); }
    else if (n.type === 'keepsake') RunKeep.leave();
    else if (n.type === 'event') { if (autoEvent(step, events) === 'lose') break; }
    if (run.inNode && !run.over) throw new Error(n.type + ' 방이 끝나지 않음');
  }
  return { end: run.over || 'stuck', act: run.act, town: town, bosses: bosses, saved: saved, types: types, record: Run.record() };
}`;
module.exports = { AUTO };
