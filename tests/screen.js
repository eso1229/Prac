// 폰 크기 화면 점검: node tests/screen.js [사진 폴더]
// 화면마다 ① 스크롤 없이 한 화면에 들어가는지 ② 오류(pageerror)가 없는지 확인하고 사진을 찍는다.
// 미리 설치된 Playwright·Chromium을 쓴다 (개발용, 게임에 포함되지 않는다).
'use strict';
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const OUT = process.argv[2] || path.join(__dirname, 'out');
const SIZES = [[360, 640], [360, 600]];

// 점검할 화면: 이름과 그 화면을 여는 코드 (페이지 안에서 실행)
const SCREENS = [
  ['title', 'clearSave(); showTitle()'],
  ['map', 'startNewRun(5)'],
  ['run-battle', 'startNewRun(5); startNode(Run.explore()[0])'],
  ['run-reward', 'startNewRun(5); Run.enter(Run.explore()[0]); Run.resolve(); run.pendingReward = { gold: 45, loot: 5, choices: Run.rewardChoices({ enemies: [{ key: "ghoul" }] }, "battle", 1), remove: false }; showMap(); showReward(); document.querySelectorAll(".rflip").forEach(function (e) { e.style.animation = "none"; })'],
  ['run-rest', 'startNewRun(5); showMap(); showRest(42)'],
  ['run-party', 'startNewRun(5); Party.gain(run.party, "tempSteel"); Party.gain(run.party, "tempEmber"); Party.recruit(run.party); openParty()'],
  ['run-over', 'startNewRun(5); showRunOver("lose", "")'],
  ['battle2-small', 'BattleView.open(DEV_SETUPS.small, 3)'],
  ['battle2-full', 'BattleView.open(DEV_SETUPS.full, 3)'],
  ['battle2-pile', 'BattleView.open(DEV_SETUPS.full, 3); BattleView.showPile("deck")'],
  ['battle2-targets', 'BattleView.open(DEV_SETUPS.targets, 3); BattleView.st.ap = 100; var c = { uid: 900, id: "devFan", owner: BattleView.st.allies[1].uid };' +
    ' BattleView.st.hand.push(c); BattleView.tapCard(900); BattleView.tapUnit(BattleView.st.enemies[0].uid)'],
  ['party-4', 'var pp = Party.create(5); Party.recruit(pp); Party.recruit(pp); pp.members[1].hp = 40; PartyView.open(pp, "테스트 메시지")'],
  ['party-equip', 'var pq = Party.create(6); Party.recruit(pq); Party.recruit(pq); ["devBlade", "devWall", "devStar", "devCrown"].forEach(function (k) { Party.gain(pq, k); Party.equip(pq, pq.members[0].key, 0); });' +
    ' for (var i = 0; i < 20; i++) Party.gain(pq, Object.keys(DEV_ESSENCES)[i % 4]); PartyView.open(pq); PartyView.sel = 1; PartyView.render()'],
  ['party-confirm', 'var pc = Party.create(7); Party.gain(pc, "devStar"); PartyView.open(pc); PartyView.sel = 0; PartyView.render(); PartyView.askEquip(pc.members[0].key, 0)'],
  ['battle2-fx', 'BattleView.open(DEV_SETUPS.fx, 3)'],
  ['battle2-piles', 'BattleView.open(DEV_SETUPS.piles, 3); var s = BattleView.st; s.ap = 100; s.reserve = 20; s.hand = s.hand.slice(0, 3);' +
    ' s.hand.push({ uid: 950, id: "devHold", owner: s.allies[0].uid }, { uid: 951, id: "devEmber", owner: s.allies[1].uid, temp: true }, { uid: 952, id: "devOnce", owner: s.allies[2].uid }); BattleView.render()'],
  ['battle2-choose', 'BattleView.open(DEV_SETUPS.piles, 3); var s = BattleView.st; s.ap = 100; s.hand.push({ uid: 960, id: "devSift", owner: s.allies[0].uid }); Combat.play(s, 960); BattleView.chosen = [s.hand[0].uid]; BattleView.refresh()'],
  ['battle2-status', 'BattleView.open(DEV_SETUPS.status, 3); var s = BattleView.st; Status.apply(s, s.enemies[0], "stun", 1); Status.apply(s, s.enemies[0], "poison", 5);' +
    ' Status.apply(s, s.enemies[1], "weak", 2); Status.apply(s, s.enemies[1], "burn", 3); Status.apply(s, s.enemies[1], "regen", 2); Status.apply(s, s.enemies[1], "counter", 1); Status.apply(s, s.enemies[1], "ward", 1);' +
    ' Status.apply(s, s.allies[0], "taunt", 2); Status.apply(s, s.allies[0], "rage", 1); BattleView.render()'],
  ['battle2-unit', 'BattleView.open(DEV_SETUPS.status, 3); var s = BattleView.st; Status.apply(s, s.enemies[1], "weak", 2); Status.apply(s, s.enemies[1], "poison", 4); BattleView.render(); BattleView.tapUnit(s.enemies[1].uid)'],
  ['battle2-status2', 'BattleView.open(DEV_SETUPS.status2, 3); var s = BattleView.st; Status.apply(s, s.enemies[0], "freeze", 4); Status.apply(s, s.enemies[1], "shock", 3); Status.apply(s, s.enemies[1], "brand", 2);' +
    ' Status.apply(s, s.allies[0], "exhaust", 2); Status.apply(s, s.allies[1], "fracture", 2); Status.apply(s, s.allies[2], "rot", 2); BattleView.render(); BattleView.tapUnit(s.enemies[0].uid)'],
  ['battle2-pos', 'BattleView.open(DEV_SETUPS.pos, 3); var s = BattleView.st; s.ap = 100; BattleView.render()'],
  ['battle2-act1', 'BattleView.open({ title: "앞줄의 망치", allies: DEV_SETUPS.full.allies, enemies: ["graveKeeper", "crusher", "graveWitch"].map(function (k) { return Run.scaled(k, 1, "battle"); }) }, 3)'],
  ['battle2-act1unit', 'BattleView.open({ allies: DEV_SETUPS.small.allies, enemies: ["graveKeeper", "corpsePriest"].map(function (k) { return Run.scaled(k, 1, "battle"); }) }, 3); BattleView.tapUnit(BattleView.st.enemies[0].uid)'],
  ['battle2-elite', 'BattleView.open({ title: "뼈를 엮는 강령술사", allies: DEV_SETUPS.full.allies, enemies: ["ghoul", "necromancer", "corpsePriest"].map(function (k) { return Run.scaled(k, 1, "elite"); }) }, 3);' +
    ' var s = BattleView.st; Mon.summon(s, s.enemies[1], "risenBone"); Events.take(s); BattleView.render()'],
  ['battle2-eliteunit', 'BattleView.open({ allies: DEV_SETUPS.small.allies, enemies: ["executioner", "weeper"].map(function (k) { return Run.scaled(k, 1, "elite"); }) }, 3); BattleView.tapUnit(BattleView.st.enemies[0].uid)'],
  ['battle2-enemy', 'BattleView.open(DEV_SETUPS.full, 3); Combat.endTurn(BattleView.st); var sm = BattleView.st.enemies[0]; sm.intent = { act: "smash", target: BattleView.st.allies[1].uid }; BattleView.refresh()'],
  ['battle2-ess1', 'BattleView.open(DEV_SETUPS.ess1, 3); var s = BattleView.st, A = s.allies; s.ap = 100; A[0].shield = 26;' +
    ' s.hand = [["shieldBash", 0], ["crush", 0], ["burst", 1], ["curseShift", 2], ["blessing", 3]].map(function (x, i) { return { uid: 700 + i, id: x[0], owner: A[x[1]].uid }; }); BattleView.render()'],
  ['battle2-ess1b', 'BattleView.open(DEV_SETUPS.ess1, 3); var s = BattleView.st, A = s.allies; s.ap = 100;' +
    ' s.hand = [["breathe", 0], ["hunger", 1], ["arrowRain", 2], ["witherTouch", 2], ["rotCurse", 2], ["netherHand", 3], ["funeralPrayer", 3]].map(function (x, i) { return { uid: 710 + i, id: x[0], owner: A[x[1]].uid }; }); BattleView.render()'],
  ['battle2-ess1unit', 'BattleView.open(DEV_SETUPS.ess1, 3); BattleView.tapUnit(BattleView.st.allies[0].uid)'],
  ['battle2-curse', 'BattleView.open(DEV_SETUPS.ess1, 3); var s = BattleView.st; s.ap = 100; s.allies[1].status = { weak: 2, burn: 3, poison: 4, exhaust: 1 };' +
    ' s.hand.push({ uid: 720, id: "curseShift", owner: s.allies[2].uid }); Combat.play(s, 720, [s.allies[1].uid, s.enemies[2].uid]); BattleView.chosen = ["burn"]; BattleView.refresh()'],
  ['party2-ess', 'var pe = Party.create(13); ESSENCE_GROUPS.act1.forEach(function (k) { Party.gain(pe, k); }); Party.equip(pe, pe.members[0].key, 1); PartyView.open(pe); PartyView.sel = 0; PartyView.render()'],
  ['battle2-boss', 'BattleView.open({ title: "1막 · 보스 · 장송의 종", allies: DEV_SETUPS.ess1.allies.slice(0, 2), enemies: [Run.scaled("funeralBell", 1, "boss"), Run.scaled("archer", 1, "boss")] }, 3);' +
    ' var s = BattleView.st; s.enemies[0].gimmick = { toll: 2 }; s.enemies[0].turnDmg = 12; Status.apply(s, s.allies[0], "resonance", 2); Events.take(s); BattleView.render()'],
  ['battle2-boss2', 'BattleView.open({ title: "1막 · 보스 · 장송의 종", allies: DEV_SETUPS.ess1.allies.slice(0, 2), enemies: [Run.scaled("funeralBell", 1, "boss"), Run.scaled("archer", 1, "boss")] }, 3);' +
    ' var s = BattleView.st, b = s.enemies[0]; Combat.damage(s, s.allies[0], b, 130, "phys", true); b.gimmick.toll = 3; b.intent = { act: "knell", target: null }; Events.take(s); BattleView.render()'],
  ['battle2-bossunit', 'BattleView.open({ allies: DEV_SETUPS.small.allies, enemies: [Run.scaled("funeralBell", 1, "boss"), Run.scaled("archer", 1, "boss")] }, 3); BattleView.tapUnit(BattleView.st.enemies[0].uid)'],
  ['battle2-digger', 'BattleView.open({ title: "1막 · 보스 · 왕의 묘혈꾼", allies: DEV_SETUPS.ess1.allies.slice(0, 3), enemies: GAME_ENEMIES.graveDigger.lineup.map(function (k) { return Run.scaled(k, 1, "boss"); }), scale: Run.scale(1, "boss") }, 3);' +
    ' var s = BattleView.st, d = s.enemies[2]; d.gimmick = { grave: 2 }; d.intent = { act: "bury", target: null }; s.enemies[0].openIn = 1; Events.take(s); BattleView.render()'],
  ['battle2-digger2', 'BattleView.open({ title: "1막 · 보스 · 왕의 묘혈꾼", allies: DEV_SETUPS.ess1.allies.slice(0, 3), enemies: GAME_ENEMIES.graveDigger.lineup.map(function (k) { return Run.scaled(k, 1, "boss"); }), scale: Run.scale(1, "boss") }, 3);' +
    ' var s = BattleView.st, d = s.enemies[2]; Combat.damage(s, s.allies[0], d, 130, "phys", true); s.phase = "enemy"; Status.apply(s, s.allies[1], "buried", 1); s.phase = "player"; d.gimmick = { grave: 3 }; Events.take(s); BattleView.render()'],
  ['battle2-bride', 'BattleView.open({ title: "1막 · 보스 · 재의 신부", allies: DEV_SETUPS.ess1.allies.slice(0, 2), enemies: GAME_ENEMIES.ashBride.lineup.map(function (k) { return Run.scaled(k, 1, "boss"); }), scale: Run.scale(1, "boss") }, 3);' +
    ' var s = BattleView.st, b = s.enemies[1]; b.vows = ["silence"]; b.vowTurn = { attack: 0, cost: 0, broke: 0 }; BattleView.render()'],
  ['battle2-bride2', 'BattleView.open({ title: "1막 · 보스 · 재의 신부", allies: DEV_SETUPS.ess1.allies.slice(0, 2), enemies: GAME_ENEMIES.ashBride.lineup.map(function (k) { return Run.scaled(k, 1, "boss"); }), scale: Run.scale(1, "boss") }, 3);' +
    ' var s = BattleView.st, b = s.enemies[1]; Combat.damage(s, s.allies[0], b, 110, "phys", true); b.vows = ["peace", "temper"]; b.vowTurn = { attack: 1, cost: 30, broke: 1 }; s.allies[0].vowBreaks = 1; Events.take(s); BattleView.render()'],
  ['battle2-ess2', 'BattleView.open(DEV_SETUPS.ess2, 3); var s = BattleView.st, A = s.allies[0], B = s.allies[1], C = s.allies[2]; s.ap = 100;' +
    ' A.toll = 3; B.graveMark = 2; C.status.boneMinion = 2; C.status.veil = 1;' +
    ' s.hand = ["knellCard", "echo", "buryCard", "boneBurst", "wedding"].map(function (id, i) { return { uid: 800 + i, id: id, owner: [A, A, B, C, C][i].uid }; }); BattleView.render()'],
  ['battle2-ess2b', 'BattleView.open(DEV_SETUPS.ess2, 3); var s = BattleView.st, A = s.allies[0], B = s.allies[1], C = s.allies[2]; s.ap = 100;' +
    ' s.hand = ["shieldWall", "counterStance", "behead", "lifeDrain", "bouquetToss", "moveGrave"].map(function (id, i) { return { uid: 810 + i, id: id, owner: [A, A, B, C, C, B][i].uid }; }); BattleView.render()'],
  ['battle2-com1', 'BattleView.open(DEV_SETUPS.common1, 3); var s = BattleView.st, P = s.allies; s.ap = 100; s.food = 2;' +
    ' s.hand = [["dispatch", 2], ["dash", 2], ["throwDagger", 2], ["pilgrimage", 2], ["staffStrike", 2], ["recitePrayer", 2], ["pourOil", 2]].map(function (x, i) { return { uid: 820 + i, id: x[0], owner: P[x[1]].uid }; }); BattleView.render()'],
  ['battle2-com1b', 'BattleView.open(DEV_SETUPS.common1, 3); var s = BattleView.st, P = s.allies; s.ap = 100; s.food = 0;' +
    ' s.hand = [["dropLoad", 0], ["lendShoulder", 0], ["shareMeal", 0], ["holdFast", 0], ["kick", 1], ["pickpocket", 1], ["smokeBomb", 1]].map(function (x, i) { return { uid: 830 + i, id: x[0], owner: P[x[1]].uid }; }); BattleView.render()'],
  ['battle2-com1c', 'BattleView.open(DEV_SETUPS.common1, 3); var s = BattleView.st, P = s.allies; s.ap = 100; s.food = 2;' +
    ' s.hand = [["heartyStew", 3], ["preserveFood", 3], ["antidote", 3], ["endureTogether", 3], ["fallBack", 1], ["chainHook", 1], ["torchSwing", 2]].map(function (x, i) { return { uid: 840 + i, id: x[0], owner: P[x[1]].uid }; }); BattleView.render()'],
  ['run-reward-member', 'startNewRun(5); run.pendingReward = { gold: 250, loot: 10, choices: ["ashBride", "necromancer", "cook"], remove: true }; run.party.members[0].essences = [{ key: "ghoul", lv: 0 }]; showMap(); showReward();' +
    ' document.querySelector("#result .rchoice[data-id]").click(); document.querySelector("#result .rchoice[data-m]").click()'],
  ['run-map-food', 'startNewRun(5); run.food = 0; run.gold = 145; showMap(3)'],
  ['run-hunger', 'startNewRun(5); run.food = 0; run.party.members[1].hp = 6; startNode(Run.explore()[0])'],
  ['run-explore', 'startNewRun(5); run.progress = 47; mapShown = { act: 1, progress: 47 }; run.done = 3; Run.explore(); showMap(); document.querySelectorAll(".ex-room").forEach(function (e) { e.style.animation = "none"; })'],
  ['run-explore-go', 'startNewRun(5); run.progress = 47; mapShown = { act: 1, progress: 47 }; showMap()'],
  ['run-camp', 'startNewRun(5); var r = Run.addRoom("rest", true); startNode(r.id)'],
  ['run-camp-nofood', 'startNewRun(5); run.food = 3; var r = Run.addRoom("rest", true); startNode(r.id)'],
  ['run-treasure', 'startNewRun(5); var r = Run.addRoom("treasure", true); startNode(r.id)'],
  ['run-chest-gold', 'startNewRun(5); var r = Run.addRoom("treasure", true); startNode(r.id); TREASURE_CONFIG.chests = { equip: 1 }; document.getElementById("chest-open").click(); TREASURE_CONFIG.chests = { equip: 45, essence: 30, relic: 15, trap: 10 }'],
  ['run-chest-trap', 'startNewRun(5); var r = Run.addRoom("treasure", true); startNode(r.id); TREASURE_CONFIG.chests = { trap: 1 }; document.getElementById("chest-open").click(); TREASURE_CONFIG.chests = { equip: 45, essence: 30, relic: 15, trap: 10 }'],
  ['run-chest-ess', 'startNewRun(5); var r = Run.addRoom("treasure", true); startNode(r.id); TREASURE_CONFIG.chests = { essence: 1 }; document.getElementById("chest-open").click(); TREASURE_CONFIG.chests = { equip: 45, essence: 30, relic: 15, trap: 10 }; document.querySelectorAll(".rflip").forEach(function (e) { e.style.animation = "none"; })'],
  ['run-shop', 'startNewRun(5); run.gold = 160; run.food = 4; run.party.members[0].essences.push({ key: "hunter", lv: 0 }); var r = Run.addRoom("shop", true); startNode(r.id)'],
  ['run-shop-buy', 'startNewRun(5); run.gold = 160; var r = Run.addRoom("shop", true); startNode(r.id); document.querySelector(".rchoice[data-buy]:not([disabled])").click(); document.querySelector(".rchoice[data-m]").click()'],
  ['run-shop-remove', 'startNewRun(5); run.gold = 160; run.party.members[0].essences.push({ key: "hunter", lv: 0 }, { key: "ghoul", lv: 0 }); var r = Run.addRoom("shop", true); startNode(r.id); document.getElementById("shop-remove").click(); document.querySelector(".rchoice[data-rm]").click()'],
  ['run-event', 'startNewRun(5); var r = Run.addRoom("event", true); startNode(r.id)'],
  ['run-actclear', 'startNewRun(5); run.progress = Run.need(1); var id = Run.explore()[0]; Run.enter(id); Run.log().rooms = 9; Run.log().kills = 14; run.wins = 6; Run.log().cards = { basicAttack: 31, ghoulBite: 12 }; Run.log().lost = ["낡은 헬가"]; var st = Combat.begin(Object.assign({ seed: 1 }, Run.battleSetup(id))); st.enemies.forEach(function (e) { e.hp = 0; }); Combat.result(st); onBattleEnd(st)'],
  ['run-lose', 'startNewRun(5); var id = Run.explore()[0]; Run.enter(id); Run.log().rooms = 4; Run.log().kills = 5; run.wins = 2; Run.log().cards = { basicDefense: 9 }; var st = Combat.begin(Object.assign({ seed: 1 }, Run.battleSetup(id))); st.allies.forEach(function (a) { a.hp = 0; }); Combat.result(st); onBattleEnd(st)'],
  ['run-clear', 'startNewRun(5); run.act = 2; Run.log().rooms = 21; Run.log().kills = 37; run.wins = 15; Run.log().cards = { basicAttack: 52 }; showRunOver("clear")'],
  ['run-bossmap', 'startNewRun(5); run.progress = 125; mapShown = { act: 1, progress: 125 }; Run.explore(); showMap(); document.querySelectorAll(".ex-room").forEach(function (e) { e.style.animation = "none"; })'],
  ['battle2-preview', 'BattleView.open(DEV_SETUPS.targets, 3); BattleView.st.ap = 100; BattleView.st.hand.push({ uid: 901, id: "devStorm", owner: BattleView.st.allies[2].uid }); BattleView.tapCard(901)'],
];

// 개발자 메뉴(?dev=1): 버튼 → 메뉴 → 일반 전투 → 즉시 승리가 되는지
async function devCheck(browser, w, h) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('file://' + path.join(ROOT, 'index.html') + '?dev=1&seed=5');
  const bad = [];
  await page.click('#dev-btn');
  await page.screenshot({ path: path.join(OUT, `dev-menu-${w}x${h}.png`) });
  const seed = await page.evaluate(() => DEV.seed);
  if (seed !== 5) bad.push('시드가 고정되지 않음: ' + seed);
  await page.click('.dev-cmd >> text=일반 전투');
  if (await page.evaluate(() => document.getElementById('battle2').hidden)) bad.push('일반 전투가 열리지 않음');
  await page.waitForFunction(() => !BattleFx.busy, null, { timeout: 8000 });
  await page.click('#dev-btn'); await page.click('.dev-cmd >> text=즉시 승리');
  await page.waitForSelector('.b2-result', { timeout: 8000 }).catch(() => bad.push('즉시 승리 뒤 결과 창이 없음'));
  await page.screenshot({ path: path.join(OUT, `dev-win-${w}x${h}.png`) });
  if (errors.length) bad.push('오류: ' + errors.join(' / '));
  console.log(`  ${bad.length ? '실패' : '통과'}  개발자 메뉴 ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
  await page.close();
  return bad.length ? 1 : 0;
}

// 새 전투 화면: 카드 탭 → 대상 탭으로 공격, 못 쓰는 카드 이유, 턴 종료
async function battle2Check(page, w, h) {
  const bad = [];
  const idle = () => page.waitForFunction(() => !BattleFx.busy, null, { timeout: 8000 });
  await page.evaluate('BattleFx.instant = false; BattleFx.speed = 2; BattleView.open(DEV_SETUPS.small, 3)');
  await idle();
  const atk = await page.evaluate(() => { const c = BattleView.st.hand.find(c => c.id === 'basicAttack'); return c && c.uid; });
  if (!atk) bad.push('손패에 공격 카드가 없음 (시드 3)');
  else {
    const hp0 = await page.evaluate(() => BattleState.unitAt(BattleView.st, 'enemy', 1).hp);
    await page.click(`.b2-card[data-uid="${atk}"]`);
    if (await page.$$eval('.b2-slot.can', l => l.length) !== 2) bad.push('공격 대상(적 1·2열) 2칸이 빛나야 한다');
    await page.screenshot({ path: path.join(OUT, `battle2-select-${w}x${h}.png`) });
    await page.click('.b2-row.enemy .b2-slot[data-pos="1"]');
    if (!(await page.evaluate(() => BattleFx.busy))) bad.push('카드를 쓰면 연출이 재생돼야 한다');
    await idle();
    const hp1 = await page.evaluate(() => BattleState.unitAt(BattleView.st, 'enemy', 1).hp);
    if (hp1 !== hp0 - 10) bad.push(`공격 뒤 체력 ${hp0} → ${hp1} (10 줄어야 한다)`);
  }
  // 2명 고르는 카드: 첫 탭에 번호, 두 번째 탭에 쓰임. 고르지 않는 카드: 미리보기 뒤 한 번 더 탭
  await page.evaluate('BattleView.open(DEV_SETUPS.targets, 3); BattleView.st.ap = 100; BattleView.st.hand.push({ uid: 900, id: "devFan", owner: BattleView.st.allies[0].uid }, { uid: 901, id: "devCleave", owner: BattleView.st.allies[0].uid }); BattleView.render()');
  await idle();
  await page.click('.b2-card[data-uid="900"]');
  await page.click('.b2-row.enemy .b2-slot[data-pos="1"]');
  if (await page.$$eval('.b2-pick', l => l.length) !== 1) bad.push('고른 대상에 번호가 안 뜬다');
  await page.click('.b2-row.enemy .b2-slot[data-pos="4"]');
  await idle();
  const fan = await page.evaluate(() => BattleView.st.enemies.map(u => u.maxHp - u.hp));
  if (fan.join() !== '9,0,0,9') bad.push(`2명 공격 결과가 이상하다: ${fan}`);
  await page.click('.b2-card[data-uid="901"]');
  if (await page.$$eval('.b2-preview', l => l.length) !== 2) bad.push('휩쓸기 미리보기가 1·2열 두 칸에 떠야 한다');
  await page.click('.b2-card[data-uid="901"]');
  if (await page.evaluate(() => BattleView.st.hand.some(c => c.uid === 901))) bad.push('한 번 더 탭해도 휩쓸기가 안 쓰인다');
  await idle();
  // 버리기 고르기 창: 카드 1장 고르고 확인 → 버림 더미로
  await page.evaluate('BattleView.st.ap = 100; BattleView.st.hand.push({ uid: 970, id: "devSift", owner: BattleView.st.allies[0].uid }); BattleView.render()');
  await page.click('.b2-card[data-uid="970"]');
  await page.click('.b2-card[data-uid="970"]');
  await idle();
  if (!(await page.isVisible('.b2-choose'))) bad.push('버리기 고르기 창이 안 뜬다');
  else {
    await page.click('.b2-chcards .b2-card >> nth=0');
    await page.click('.b2-chok');
    await idle();
    if (await page.isVisible('.b2-choose')) bad.push('고른 뒤에도 고르기 창이 남아 있다');
    if (await page.evaluate(() => BattleView.st.phase) !== 'player') bad.push('고른 뒤 아군 차례로 돌아오지 않는다');
  }
  // 키워드 (U14·U55): 카드 글의 키워드는 굵게, 길게 누르면 설명 창 (카드는 골라지지 않는다)
  await page.evaluate('BattleView.open(DEV_SETUPS.status2, 3); BattleView.st.hand.push({ uid: 990, id: "devFreeze", owner: BattleView.st.allies[0].uid }); BattleView.render()');
  await idle();
  if (!(await page.$$eval('.b2-card[data-uid="990"] b.kw', l => l.length))) bad.push('카드 글의 키워드(빙결)가 굵게 안 보인다');
  const box = await page.$('.b2-card[data-uid="990"]');
  const bb = await box.boundingBox();
  await page.mouse.move(bb.x + 20, bb.y + 30);
  await page.mouse.down();
  await page.waitForTimeout(600);
  await page.mouse.up();
  await page.waitForTimeout(50);
  const pop = await page.evaluate(() => { const p = document.querySelector('#battle2 .b2-pop'); return p.hidden ? '' : p.textContent; });
  if (!pop.includes('빙결') || !pop.includes('스택형')) bad.push('길게 누르면 빙결 설명이 떠야 한다: ' + pop.slice(0, 40));
  await page.screenshot({ path: path.join(OUT, `battle2-keyword-${w}x${h}.png`) });
  if (await page.evaluate(() => BattleView.sel) !== null) bad.push('길게 누른 뒤 카드가 골라지면 안 된다');
  await page.click('#battle2 .b2-pop');
  // 위치: 갈고리로 맨 뒤 적을 당기면 미끄러지고, 끝나면 1번 칸에 그려진다
  await page.evaluate('BattleView.open(DEV_SETUPS.pos, 3); BattleView.st.ap = 100; BattleView.st.hand.push({ uid: 980, id: "devHook", owner: BattleView.st.allies[0].uid }); BattleView.render()');
  await idle();
  const back = await page.evaluate(() => BattleState.unitAt(BattleView.st, 'enemy', 4).uid);
  await page.click('.b2-card[data-uid="980"]');
  await page.click('.b2-row.enemy .b2-slot[data-pos="4"]');
  await page.waitForTimeout(260);
  await page.screenshot({ path: path.join(OUT, `battle2-slide-${w}x${h}.png`) });
  await idle();
  if (await page.getAttribute('.b2-row.enemy .b2-slot[data-pos="2"]', 'data-uid') !== String(back)) bad.push('당긴 적이 2번 칸에 안 그려진다');
  await page.evaluate('BattleView.st.ap = 0; BattleView.render()');
  await page.click('.b2-card');
  if (!(await page.isVisible('.b2-toast'))) bad.push('행동력 부족 이유가 안 뜬다');
  await page.click('.b2-end');
  // 적 차례 연출: 배너 → 적 한 명씩 행동 (말풍선) → 피해 숫자
  await page.waitForSelector('.b2-banner', { timeout: 2000 }).catch(() => bad.push('적 차례 배너가 안 뜬다'));
  await page.waitForSelector('.b2-bubble', { timeout: 3000 }).catch(() => bad.push('적 행동 말풍선이 안 뜬다'));
  await page.screenshot({ path: path.join(OUT, `battle2-anim-${w}x${h}.png`) });
  await page.click('.b2-end', { force: true });
  await idle();
  if (await page.evaluate(() => BattleView.st.turn) !== 2) bad.push('턴 종료가 안 된다 (연출 중에 다시 눌러도 한 번만)');
  await page.evaluate('BattleFx.instant = true');
  console.log(`  ${bad.length ? '실패' : '통과'}  새 전투 조작 ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
  return bad.length ? 1 : 0;
}

// 한 판: 새 원정 → 지도 칸 → 새 전투 → 승리 → 보상 고르기 → 지도 → 정비에서 장착 → 지도
async function runCheck(page, w, h) {
  const bad = [];
  await page.evaluate('clearSave(); showTitle()');
  await page.click('#title button >> text=새 원정');
  if (!(await page.isVisible('#map'))) bad.push('새 원정을 누르면 지도가 떠야 한다');
  if (!(await page.textContent('#map .ex-gauge')).includes('탐색도 0 / 120')) bad.push('탐색도 게이지 0 / 120이 보여야 한다');
  await page.click('#ex-go');
  const rooms = await page.$$eval('#map .ex-room', l => l.length);
  if (rooms < 2 || rooms > 4) bad.push('[탐색]을 누르면 후보 방 2~4개가 나와야 한다 (' + rooms + ')');
  await page.waitForTimeout(800);
  await page.click('#map .ex-room >> nth=0');
  if (!(await page.isVisible('#battle2'))) bad.push('지도 칸을 누르면 새 전투가 열려야 한다');
  if (await page.evaluate(() => BattleView.st.allies.length) !== 2) bad.push('전투에 원정대 2명이 나와야 한다');
  if (await page.evaluate(() => run.food) !== 16) bad.push('첫 방에 들어가면 식량 18 → 16');
  if (!(await page.textContent('.b2-top .resbar')).includes('식량 16')) bad.push('전투 위쪽 바에 식량 16이 보여야 한다');
  await page.evaluate('var s = BattleView.st; s.allies[0].hp = 61; s.enemies.forEach(function (e) { e.hp = 0; }); Combat.result(s); BattleView.render()');
  await page.click('.b2-close');
  await page.waitForSelector('#result .rchoice[data-id]', { state: 'visible', timeout: 3000 }).catch(() => bad.push('승리 뒤 정수 보상 창이 떠야 한다'));
  if (!(await page.textContent('#result .rgold')).includes('골드 +45')) bad.push('보상 창에 골드 +45가 보여야 한다');
  await page.click('#result .rchoice[data-id] >> nth=0');
  if (await page.$$eval('#result .rchoice[data-m]', l => l.length) !== 3) bad.push('정수를 고르면 대원 2명 + 보유 칸 버튼이 떠야 한다');
  await page.click('#result .rchoice[data-m="inv"]');
  await page.click('#reward-ok');
  if (!(await page.isVisible('#map')) || await page.isVisible('#result')) bad.push('보상을 고르면 탐색 화면으로 돌아와야 한다');
  if (!(await page.isVisible('#ex-go'))) bad.push('방을 끝내면 다시 [탐색] 버튼이 보여야 한다');
  const pr = await page.evaluate(() => run.progress);
  if (pr < 12 || pr > 22) bad.push('방을 끝내면 탐색도가 12~22 올라야 한다 (' + pr + ')');
  if (await page.evaluate(() => run.party.inv.length) !== 1) bad.push('고른 정수가 보유 칸에 없다');
  if (await page.evaluate(() => run.party.members[0].hp) !== 61) bad.push('전투 체력이 이어지지 않는다');
  if (!(await page.evaluate(() => hasSave()))) bad.push('방 사이에 저장이 없다');
  await page.click('#map-camp');
  if (!(await page.isVisible('#party2'))) bad.push('정비를 누르면 원정대 화면이 떠야 한다');
  if (await page.$('.p2-battle')) bad.push('런의 원정대 화면에는 [시험 전투]가 없어야 한다');
  await page.click('.p2-chip[data-inv="0"]');
  await page.click('.p2-member >> nth=0');
  await page.click('.p2-ok');
  await page.click('.p2-close');
  if (!(await page.isVisible('#map'))) bad.push('정비를 닫으면 탐색 화면으로 돌아와야 한다');
  if (await page.evaluate(() => run.party.members[0].essences.length) !== 1) bad.push('장착이 저장되지 않았다');
  console.log(`  ${bad.length ? '실패' : '통과'}  한 판 연결 ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
  return bad.length ? 1 : 0;
}

// 파티: 시험 전투에서 쓰러진 대원은 파티에서 사라지고, 체력은 이어진다
async function partyCheck(page, w, h) {
  const bad = [];
  await page.evaluate('PartyView.open(Party.create(11))');
  await page.click('.p2-battle');
  if (!(await page.isVisible('#battle2'))) bad.push('시험 전투가 안 열린다');
  await page.evaluate('var s = BattleView.st; s.allies[1].hp = 33; Combat.damage(s, null, s.allies[0], 999, "phys"); s.enemies.forEach(function (e) { e.hp = 0; }); Combat.result(s); BattleView.refresh()');
  if (await page.$('.b2-again')) bad.push('파티 전투 결과에 [다시]가 있으면 안 된다');
  await page.click('.b2-close');
  if (await page.$$eval('.p2-member', l => l.length) !== 1) bad.push('쓰러진 대원이 파티에 남아 있다');
  if (!(await page.isVisible('.p2-msg'))) bad.push('사망 안내가 없다');
  if (await page.evaluate(() => PartyView.party.members[0].hp) !== 33) bad.push('체력이 이어지지 않는다');
  // 정수 장착: 보유 정수 탭 → 대원 탭 → 확인 창(미리보기) → 장착
  await page.evaluate('var pe = Party.create(12); Party.gain(pe, "devBlade"); Party.gain(pe, "devBlade"); PartyView.open(pe)');
  await page.click('.p2-chip[data-inv="0"]');
  if (await page.$$eval('.p2-member.can', l => l.length) !== 2) bad.push('장착할 수 있는 대원 2명이 빛나야 한다');
  await page.click('.p2-member >> nth=0');
  const pop = await page.textContent('.p2-pop');
  if (!pop.includes('기본 공격 -2') || !pop.includes('해제할 수 없다')) bad.push('장착 확인 창 미리보기가 없다: ' + pop);
  await page.click('.p2-ok');
  if (await page.evaluate(() => PartyView.party.members[0].essences.length) !== 1) bad.push('장착이 안 됐다');
  await page.click('.p2-chip[data-inv="0"]');
  await page.click('.p2-member >> nth=0');
  if (!(await page.isVisible('.p2-toast'))) bad.push('같은 정수를 또 장착하려 하면 이유가 떠야 한다');
  if (await page.isVisible('.p2-pop')) bad.push('못 하는 장착에 확인 창이 뜨면 안 된다');
  console.log(`  ${bad.length ? '실패' : '통과'}  파티 전투·사망·정수 장착 ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
  return bad.length ? 1 : 0;
}

// 보스 (21번): 등장 배너가 이름과 문구를 보여 주고, 보스방에 들어가면 장송의 종이 나온다
async function bossCheck(page, w, h) {
  const bad = [];
  await page.evaluate('BattleFx.instant = false; BattleFx.speed = 1; BattleView.open({ title: "보스", allies: DEV_SETUPS.ess1.allies.slice(0, 2), enemies: [Run.scaled("funeralBell", 1, "boss"), Run.scaled("archer", 1, "boss")] }, 3)');
  await page.waitForTimeout(500);
  const banner = await page.evaluate(() => { const b = document.querySelector('.b2-banner.boss'); return b ? b.textContent : ''; });
  if (!banner.includes('장송의 종') || !banner.includes('종이 울린다')) bad.push('보스 등장 배너가 없다: ' + banner);
  await page.screenshot({ path: path.join(OUT, `battle2-bossintro-${w}x${h}.png`) });
  await page.evaluate('BattleFx.instant = true');
  await page.waitForTimeout(2500);
  if (await page.$$eval('.b2-row.enemy .b2-slot.big', l => l.length) !== 1) bad.push('큰 보스 칸(2칸 넓이)이 없다');
  if (!(await page.textContent('.b2-gauge')).includes('타종 0/4')) bad.push('타종 수치가 안 보인다');
  await page.evaluate('startNewRun(5); var b = Run.addRoom("boss", true); Run.enter(b.id); BattleView.open(Run.battleSetup(b.id), 3, onBattleEnd)');
  const bossName = await page.evaluate('GAME_ENEMIES[Run.bossKey(1)].name');
  if (!(await page.textContent('.b2-top')).includes(bossName)) bad.push('보스방 전투 제목에 보스 이름이 없다');
  // 끌어내기: 묘혈 칸(2열) 대원의 버튼 → 옆 칸 2명이 후보 → 하나를 누르면 자리가 바뀌고 행동력 -10
  await page.evaluate('BattleView.open({ allies: DEV_SETUPS.ess1.allies.slice(0, 3), enemies: GAME_ENEMIES.graveDigger.lineup.map(function (k) { return { key: k }; }) }, 3); var s = BattleView.st; s.enemies[2].gimmick = { grave: 2 }; Events.take(s); BattleView.render()');
  await page.click('.b2-pull');
  if (await page.$$eval('.b2-row.ally .b2-slot.can', l => l.length) !== 2) bad.push('끌어내기: 옆 칸 대원 2명이 후보여야 한다');
  await page.click('.b2-row.ally .b2-slot[data-pos="3"]');
  await page.waitForTimeout(100);
  const pr = await page.evaluate(() => { const s = BattleView.st; return [s.allies[1].pos, s.allies[2].pos, s.ap]; });
  if (JSON.stringify(pr) !== '[3,2,30]') bad.push('끌어내기 결과가 틀렸다: ' + JSON.stringify(pr));
  await page.click('.b2-pull');
  if (!(await page.textContent('.b2-toast')).includes('이미')) bad.push('두 번째 끌어내기에 이유가 떠야 한다');
  // 서약: 어기는 카드에 "위반" 표시, 쓰면 서약 띠가 붉어지고 그 대원이 피해
  await page.evaluate('BattleView.open({ allies: DEV_SETUPS.ess1.allies.slice(0, 2), enemies: GAME_ENEMIES.ashBride.lineup.map(function (k) { return { key: k }; }) }, 3); var s = BattleView.st, b = s.enemies[1];' +
    ' b.vows = ["silence"]; b.vowTurn = { attack: 0, cost: 0, broke: 0 }; s.ap = 100; s.hand = [{ uid: 760, id: "keeperCry", owner: s.allies[0].uid }, { uid: 761, id: "shieldUp", owner: s.allies[0].uid }]; BattleView.render()');
  if (!(await page.textContent('.b2-vow')).includes('침묵')) bad.push('서약 띠가 없다');
  if (await page.$$eval('.b2-cvow', l => l.length) !== 1) bad.push('스킬 카드 1장에만 위반 표시가 있어야 한다');
  await page.click('.b2-card[data-uid="760"]');
  await page.click('.b2-card[data-uid="760"]');
  await page.waitForTimeout(100);
  if (!(await page.$('.b2-vow.broke'))) bad.push('어긴 뒤 서약 띠가 붉어져야 한다');
  if (await page.evaluate(() => BattleView.st.allies[0].vowBreaks) !== 1) bad.push('위반 횟수가 1이어야 한다');
  console.log(`  ${bad.length ? '실패' : '통과'}  보스 등장·큰 보스·기믹 표시·끌어내기·서약 ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
  return bad.length ? 1 : 0;
}

// 1막 정수 (20번): 저주 옮기기를 손가락으로 (아군 → 적 → 디버프 고르기), 숨 고르기 잠금 안내
async function essCheck(page, w, h) {
  const bad = [];
  await page.evaluate('BattleView.open(DEV_SETUPS.ess1, 3); var s = BattleView.st; s.ap = 100; s.allies[1].status = { weak: 2, burn: 3 };' +
    ' s.hand = [{ uid: 730, id: "curseShift", owner: s.allies[2].uid }, { uid: 731, id: "breathe", owner: s.allies[0].uid }, { uid: 732, id: "shieldUp", owner: s.allies[0].uid }]; BattleView.render()');
  await page.click('.b2-card[data-uid="730"]');
  const allyCan = await page.$$eval('.b2-row.ally .b2-slot.can', l => l.length);
  if (allyCan !== 4) bad.push('저주 옮기기: 먼저 아군 4명이 후보여야 한다 (' + allyCan + ')');
  await page.click('.b2-row.ally .b2-slot[data-uid="' + await page.evaluate(() => BattleView.st.allies[1].uid) + '"]');
  const enemyCan = await page.$$eval('.b2-row.enemy .b2-slot.can', l => l.length);
  if (enemyCan !== 4) bad.push('저주 옮기기: 그다음 적 4명이 후보여야 한다 (' + enemyCan + ')');
  await page.click('.b2-row.enemy .b2-slot[data-uid="' + await page.evaluate(() => BattleView.st.enemies[3].uid) + '"]');
  await page.waitForTimeout(100);
  if (await page.$$eval('.b2-chst', l => l.length) !== 2) bad.push('옮길 디버프 버튼 2개가 떠야 한다');
  await page.click('.b2-chst[data-key="weak"]');
  await page.click('.b2-chok');
  await page.waitForTimeout(100);
  const r = await page.evaluate(() => { const s = BattleView.st; return [Object.keys(s.allies[1].status).length, s.enemies[3].status.weak || 0]; });
  if (r[0] !== 0 || r[1] !== 2) bad.push('옮기기 결과가 틀렸다: ' + JSON.stringify(r));
  await page.click('.b2-card[data-uid="731"]');
  await page.click('.b2-card[data-uid="731"]');
  await page.waitForTimeout(100);
  await page.click('.b2-card[data-uid="732"]');
  const toast = await page.textContent('.b2-toast');
  if (!toast.includes('숨을 고르는')) bad.push('숨 고르기 뒤 같은 대원 카드를 누르면 이유가 떠야 한다: ' + toast);
  console.log(`  ${bad.length ? '실패' : '통과'}  1막 정수 (저주 옮기기·숨 고르기) ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
  return bad.length ? 1 : 0;
}

// 보상 창: 대원에게 바로 장착(미리보기·확인), 엘리트 보상의 정수 제거
async function rewardCheck(page, w, h) {
  const bad = [];
  await page.evaluate('startNewRun(4); run.pendingReward = { gold: 100, loot: 0, choices: ["executioner", "hunter", "cook"], remove: true }; showMap(); showReward()');
  await page.click('#result .rchoice[data-id="hunter"]');
  const m0 = await page.evaluate(() => run.party.members[0].key);
  await page.click(`#result .rchoice[data-m="${m0}"]`);
  const sm = await page.textContent(`#result .rchoice[data-m="${m0}"] small`);
  if (!sm.includes('기본 공격')) bad.push('대원 버튼에 기본 카드 변화 미리보기가 있어야 한다: ' + sm);
  await page.click('#reward-ok');
  if (await page.evaluate(() => run.party.members[0].essences.map(e => e.key).join()) !== 'hunter') bad.push('고른 대원에게 바로 장착되어야 한다');
  await page.evaluate('run.pendingReward = { gold: 100, loot: 0, choices: ["executioner", "hunter", "cook"], remove: true }; showReward()');
  await page.click('#result .rchoice[data-id="hunter"]');
  if (!(await page.isDisabled(`#result .rchoice[data-m="${m0}"]`))) bad.push('같은 정수를 가진 대원은 고를 수 없어야 한다');
  await page.click('#reward-back');
  await page.click('#reward-remove');
  await page.click('#result .rchoice[data-rm] >> nth=0');
  await page.screenshot({ path: path.join(OUT, `run-reward-remove-${w}x${h}.png`) });
  await page.click('#reward-ok');
  if (await page.evaluate(() => run.party.members[0].essences.length) !== 0 || await page.isVisible('#result')) bad.push('제거하면 정수가 빠지고 창이 닫혀야 한다');
  console.log(`  ${bad.length ? '실패' : '통과'}  보상 창 (바로 장착·중복 막기·제거) ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
  return bad.length ? 1 : 0;
}

// 방랑 상인: 식량 사기 → 위쪽 바 갱신, 정수 사서 장착, 떠나면 탐색 화면
async function shopCheck(page, w, h) {
  const bad = [];
  await page.evaluate('startNewRun(6); run.gold = 300; var r = Run.addRoom("shop", true); startNode(r.id)');
  const f0 = await page.evaluate(() => run.food);
  await page.click('.rchoice[data-food="5"]');
  if (await page.evaluate(() => run.food) !== f0 + 5) bad.push('식량 +5를 누르면 식량이 5 늘어야 한다');
  if (!(await page.textContent('#map .resbar')).includes('골드 265')) bad.push('위쪽 바 골드가 300 - 35 = 265가 되어야 한다');
  await page.click('.rchoice[data-buy="0"]');
  const m0 = await page.evaluate(() => run.party.members[0].key);
  await page.click(`.rchoice[data-m="${m0}"]`);
  await page.click('#reward-ok');
  if (await page.evaluate(() => run.party.members[0].essences.length) !== 1) bad.push('산 정수가 대원에게 장착되어야 한다');
  if (!(await page.isDisabled('.rchoice[data-buy="0"]'))) bad.push('팔린 정수는 다시 살 수 없어야 한다');
  await page.click('#shop-leave');
  if (await page.isVisible('#result') || !(await page.isVisible('#ex-go'))) bad.push('떠나면 창이 닫히고 [탐색]이 보여야 한다');
  console.log(`  ${bad.length ? '실패' : '통과'}  방랑 상인 (식량·정수 사기·떠나기) ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
  return bad.length ? 1 : 0;
}

// 1막 끝 (구현 31번): 이벤트방 지나가기, 보스를 이기면 막 돌파 창 → 보스 보상 → 2막 탐색, 전멸하면 기록 창 → 새 원정
async function actCheck(page, w, h) {
  const bad = [];
  await page.evaluate('startNewRun(7); run.done = 1; var r = Run.addRoom("event", true); startNode(r.id)');
  await page.click('#event-pass');
  if (await page.isVisible('#result') || !(await page.isVisible('#ex-go'))) bad.push('이벤트방을 지나가면 창이 닫히고 [탐색]이 보여야 한다');
  await page.evaluate('run.progress = Run.need(1); run.rooms = []; showMap()');
  await page.click('#ex-go');
  await page.waitForTimeout(800);
  await page.click('#map .ex-room >> nth=0');
  if (!(await page.isVisible('#battle2'))) bad.push('보스방을 누르면 보스 전투가 열려야 한다');
  await page.evaluate('var s = BattleView.st; s.enemies.forEach(function (e) { e.hp = 0; }); Combat.result(s); BattleView.render()');
  await page.click('.b2-close');
  if (!(await page.isVisible('#act-go'))) bad.push('보스를 이기면 "1막 돌파" 창이 떠야 한다');
  else {
    if (!(await page.textContent('#result h3')).includes('1막 돌파')) bad.push('제목은 1막 돌파');
    if (!(await page.textContent('#result .rec')).includes('도달한 막')) bad.push('돌파 창에 원정 기록이 보여야 한다');
    await page.click('#act-go');
  }
  await page.waitForSelector('#result .rchoice[data-id]', { state: 'visible', timeout: 3000 }).catch(() => bad.push('[계속]을 누르면 보스 보상 창이 떠야 한다'));
  await page.click('#result .rest-go >> text=넘기기').catch(() => bad.push('보상 창에 [넘기기]가 있어야 한다'));
  if (!(await page.textContent('#map .ex-gauge')).includes('0 / 130')) bad.push('2막 탐색도 0 / 130이 보여야 한다');
  await page.evaluate('var id = Run.explore()[0]; startNode(id)');
  if (!(await page.isVisible('#battle2'))) bad.push('2막 첫 방은 전투');
  await page.evaluate('var s = BattleView.st; s.allies.forEach(function (a) { a.hp = 0; }); Combat.result(s); BattleView.render()');
  await page.click('.b2-close');
  if (!(await page.isVisible('#new-run-btn'))) bad.push('전멸하면 원정 실패 창이 떠야 한다');
  else {
    const t = await page.textContent('#result .rec');
    if (!t.includes('실패 원인') || !t.includes('2막')) bad.push('실패 창에 기록(도달한 막 2막, 실패 원인)이 보여야 한다');
    if (await page.evaluate(() => hasSave())) bad.push('원정이 끝나면 저장이 지워져야 한다');
    await page.click('#new-run-btn');
    if (!(await page.isVisible('#map')) || await page.evaluate(() => run.act) !== 1) bad.push('[새 원정 시작]을 누르면 1막 지도로');
  }
  console.log(`  ${bad.length ? '실패' : '통과'}  1막 끝 (이벤트방·막 돌파·실패 기록) ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
  return bad.length ? 1 : 0;
}

// 모든 카드: 이름이 잘리지 않고, 긴 이름이 카드를 넓히지 않는다 (6장씩 손패에 놓고 잰다)
async function cardNameCheck(page, w, h) {
  const bad = await page.evaluate(() => {
    BattleView.open(DEV_SETUPS.common1, 3); const s = BattleView.st, out = [], ids = Object.keys(GAME_CARDS); s.ap = 100;
    for (let i = 0; i < ids.length; i += 6) {
      s.hand = ids.slice(i, i + 6).map(function (id, j) { return { uid: 900 + j, id: id, owner: s.allies[0].uid }; }); BattleView.render();
      document.querySelectorAll('.b2-hand .b2-card').forEach(function (e) { const n = e.querySelector('.b2-cname');
        if (n.scrollWidth > n.clientWidth + 1 || e.getBoundingClientRect().width > 65) out.push(n.textContent); });
    }
    return out;
  });
  console.log(`  ${bad.length ? '실패' : '통과'}  카드 이름 폭 (${await page.evaluate(() => Object.keys(GAME_CARDS).length)}장) ${w}×${h}${bad.length ? '\n        넘침: ' + bad.join(', ') : ''}`);
  return bad.length ? 1 : 0;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  let fail = 0;
  for (const [w, h] of SIZES) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('file://' + path.join(ROOT, 'index.html'));
    await page.evaluate('BattleFx.instant = true');
    for (const [name, code] of SCREENS) {
      errors.length = 0;
      await page.evaluate(code);
      await page.waitForTimeout(150);
      const fit = await page.evaluate(() => [document.documentElement.scrollHeight, window.innerHeight]);
      const file = path.join(OUT, `${name}-${w}x${h}.png`);
      await page.screenshot({ path: file });
      const bad = [];
      if (fit[0] > fit[1]) bad.push(`스크롤 생김 (높이 ${fit[0]} > ${fit[1]})`);
      if (errors.length) bad.push('오류: ' + errors.join(' / '));
      if (bad.length) fail++;
      console.log(`  ${bad.length ? '실패' : '통과'}  ${name} ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
    }
    fail += await battle2Check(page, w, h);
    fail += await partyCheck(page, w, h);
    fail += await essCheck(page, w, h);
    fail += await cardNameCheck(page, w, h);
    fail += await rewardCheck(page, w, h);
    fail += await shopCheck(page, w, h);
    fail += await actCheck(page, w, h);
    fail += await bossCheck(page, w, h);
    fail += await runCheck(page, w, h);
    if (await page.$('#dev-btn')) { fail++; console.log('  실패  ?dev=1 없이도 DEV 버튼이 보인다'); }
    await page.close();
    fail += await devCheck(browser, w, h);
  }
  await browser.close();
  console.log(`\n화면 점검 끝 (실패 ${fail}), 사진: ${OUT}`);
  process.exit(fail ? 1 : 0);
})();
