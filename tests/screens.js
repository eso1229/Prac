// 사진을 찍을 화면 목록 (tests/screen.js가 읽는다). [이름, 브라우저에서 실행할 코드]. 새 화면은 여기에 더한다
'use strict';
// 점검할 화면: 이름과 그 화면을 여는 코드 (페이지 안에서 실행)
const SCREENS = [
  ['title', 'clearSave(); showTitle()'],
  ['settings', 'showTitle(); Settings.open()'],
  ['settings-run', 'startNewRun(5); Settings.open()'],
  ['ask-new', 'startNewRun(5); showTitle(); askNewRun()'],
  ['codex-enemy', '(document.getElementById("settings-pop") || { remove: function () {} }).remove(); CodexView.open()'],
  ['codex-boss', 'CodexView.open(); CodexView.show("graveDigger")'],
  ['codex-ess', 'CodexView.open(); CodexView.tab = "ess"; CodexView.render()'],
  ['codex-ess-one', 'CodexView.open(); CodexView.tab = "ess"; CodexView.render(); CodexView.show("hunter")'],
  ['codex-epi', 'CodexView.open(); CodexView.tab = "epi"; CodexView.render()'],
  ['codex-epi-one', 'CodexView.open(); CodexView.tab = "epi"; CodexView.render(); CodexView.show("cursed")'],
  ['codex-event', 'CodexView.open(); CodexView.tab = "event"; CodexView.render()'],
  ['codex-event-one', 'CodexView.open(); CodexView.tab = "event"; CodexView.render(); CodexView.show("bridal1")'],
  ['codex-relic', 'CodexView.open(); CodexView.tab = "relic"; CodexView.render()'],
  ['codex-relic2', 'CodexView.open(); CodexView.tab = "relic"; CodexView.render(); var b = Array.from(document.querySelectorAll("button")).find(function (x) { return x.textContent.indexOf("마르지 않는 우물") >= 0; }); b.scrollIntoView(); b.click()'],
  ['codex-gear-one', 'CodexView.open(); CodexView.tab = "gear"; CodexView.render(); CodexView.show(GEAR_GROUPS.act1[0])'],
  ['map', 'startNewRun(5)'],
  ['run-battle', 'startNewRun(5); startNode(Run.explore()[0])'],
  ['run-reward', 'startNewRun(5); Run.enter(Run.explore()[0]); Run.resolve(); run.pendingReward = { gold: 45, loot: 5, choices: Run.rewardChoices({ enemies: [{ key: "ghoul" }] }, "battle", 1), remove: false }; showMap(); showReward(); document.querySelectorAll(".rflip").forEach(function (e) { e.style.animation = "none"; })'],
  ['run-town', 'startNewRun(5); Party.recruit(run.party); run.act = 2; Run.arriveTown(1); showTown()'],
  ['run-town-tavern', 'startNewRun(5); run.gold = 200; RunEvent.ev().town = { brother: true }; run.act = 2; Run.arriveTown(1); showTown(); showTavern()'],
  ['run-town-tavern-ess', 'startNewRun(5); run.act = 2; Run.arriveTown(1); showTown(); showTavernEss(run.tavern.offers[0].essences[0])'],
  ['run-town-shop', 'startNewRun(5); run.gold = 300; run.act = 2; Run.arriveTown(1); showTown(); showShop()'],
  ['run-town-smith', 'startNewRun(5); run.gold = 300; ["devSword", "devMail"].forEach(function (k) { Gear.gain(run.party, k, 0, 1); }); Gear.equip(run.party, run.party.members[0].key, 0); run.act = 2; Run.arriveTown(1); showTown(); showSmith("", Run.smithTargets()[0].ref)'],
  ['run-town-temple', 'startNewRun(5); run.gold = 300; var M = run.party.members; Party.equipNew(run.party, M[0].key, "porter"); Mark.add(M[0], "plague", 3); Mark.add(M[1], "frailty", "act"); run.act = 2; Run.arriveTown(1); showTown(); showTemple()'],
  ['run-town-board', 'startNewRun(5); run.act = 2; Run.arriveTown(1); showTown(); showBoard()'],
  ['run-town-go', 'startNewRun(5); run.act = 2; Run.arriveTown(1); showTown(); showDepart()'],
  ['run-town-reward', 'startNewRun(5); Run.nearBoss(); var bid = Run.explore()[0]; Run.enter(bid); var bst = Combat.begin(Object.assign({ seed: 1 }, Run.battleSetup(bid))); bst.enemies.forEach(function (e) { e.hp = 0; }); Combat.result(bst); onBattleEnd(bst); document.querySelectorAll(".rflip").forEach(function (e) { e.style.animation = "none"; })'],
  ['run-rest', 'startNewRun(5); showMap(); showRest(42)'],
  ['run-party', 'startNewRun(5); Party.gain(run.party, "tempSteel"); Party.gain(run.party, "tempEmber"); Party.recruit(run.party); openParty()'],
  ['run-over', 'startNewRun(5); showRunOver("lose", "")'],
  ['battle2-small', 'BattleView.open(DEV_SETUPS.small, 3)'],
  ['battle2-full', 'BattleView.open(DEV_SETUPS.full, 3)'],
  ['battle2-pile', 'BattleView.open(DEV_SETUPS.full, 3); BattleView.showPile("deck")'],
  ['battle2-targets', 'BattleView.open(DEV_SETUPS.targets, 3); BattleView.st.ap = 100; var c = { uid: 900, id: "devFan", owner: BattleView.st.allies[1].uid };' +
    ' BattleView.st.hand.push(c); BattleView.tapCard(900); BattleView.tapUnit(BattleView.st.enemies[0].uid)'],
  ['run-map-level', 'startNewRun(5); run.party.soul = 99; run.gold = 1234; Object.keys(GAME_RELICS).slice(0, 12).forEach(function (k) { run.relics.push(k); }); showMap()'],
  ['run-event-lamp', 'startNewRun(5); run.party.soul = 6; Party.gain(run.party, "giant"); var ln = Run.addRoom("event", true); Run.enter(ln.id); RunEvent.start("lampKeeper"); eventScene()'],
  ['party-level', 'var pl = Party.create(5); Party.recruit(pl); Party.recruit(pl); pl.soul = 999; var kl = ESSENCE_GROUPS.common; pl.members.forEach(function (m, j) { for (var i = 0; i < 5 - j; i++) Level.up(pl, m.key, "atk"); kl.slice(j * 6, j * 6 + 6).forEach(function (k) { Party.equipNew(pl, m.key, k); }); }); for (var i = 0; i < 20; i++) Party.gain(pl, kl[(24 + i) % kl.length]); pl.soul = 8; PartyView.open(pl, "", function () {});'],
  ['party-level-up', 'var pl = Party.create(5); Party.recruit(pl); Party.recruit(pl); pl.soul = 999; var kl = ESSENCE_GROUPS.common; pl.members.forEach(function (m, j) { for (var i = 0; i < 5 - j; i++) Level.up(pl, m.key, "atk"); kl.slice(j * 6, j * 6 + 6).forEach(function (k) { Party.equipNew(pl, m.key, k); }); }); for (var i = 0; i < 20; i++) Party.gain(pl, kl[(24 + i) % kl.length]); pl.soul = 8; PartyView.open(pl, "", function () {}); pl.soul = 20; PartyView.render(); PartyView.askLevel(pl.members[2].key)'],
  ['party-level-high', 'var pl = Party.create(5); Party.recruit(pl); Party.recruit(pl); pl.soul = 999; var kl = ESSENCE_GROUPS.common; pl.members.forEach(function (m, j) { for (var i = 0; i < 5; i++) Level.up(pl, m.key, "atk"); kl.slice(j * 6, j * 6 + 6).forEach(function (k) { Party.equipNew(pl, m.key, k); }); }); for (var i = 0; i < 20; i++) Party.gain(pl, kl[(24 + i) % kl.length]); pl.soul = 8; PartyView.open(pl, "", function () {}); pl.soul = 20; PartyView.render(); PartyView.askLevel(pl.members[2].key)'],
  ['party-level-poor', 'startNewRun(5); openParty(); PartyView.askLevel(run.party.members[0].key)'],
  ['party-burn', 'var pl = Party.create(5); Party.recruit(pl); Party.recruit(pl); pl.soul = 999; var kl = ESSENCE_GROUPS.common; pl.members.forEach(function (m, j) { for (var i = 0; i < 5 - j; i++) Level.up(pl, m.key, "atk"); kl.slice(j * 6, j * 6 + 6).forEach(function (k) { Party.equipNew(pl, m.key, k); }); }); for (var i = 0; i < 20; i++) Party.gain(pl, kl[(24 + i) % kl.length]); pl.soul = 8; PartyView.open(pl, "", function () {}); PartyView.sel = 0; PartyView.render(); PartyView.askDiscard(0)'],
  ['party-4', 'var pp = Party.create(5); Party.recruit(pp); Party.recruit(pp); pp.members[1].hp = 40; PartyView.open(pp, "테스트 메시지")'],
  ['party-equip', 'var pq = Party.create(6); Party.recruit(pq); Party.recruit(pq); ["devBlade", "devWall", "devStar", "devCrown"].forEach(function (k) { Party.gain(pq, k); Party.equip(pq, pq.members[0].key, 0); });' +
    ' for (var i = 0; i < 20; i++) Party.gain(pq, Object.keys(DEV_ESSENCES)[i % 4]); PartyView.open(pq); PartyView.sel = 1; PartyView.render()'],
  ['party-confirm', 'var pc = Party.create(7); Party.gain(pc, "devStar"); PartyView.open(pc); PartyView.sel = 0; PartyView.render(); PartyView.askEquip(pc.members[0].key, 0)'],
  ['battle-act2', 'startNewRun(5); Party.recruit(run.party); var c = GAME_ENCOUNTERS[2].three[0]; BattleView.open({ title: c.name, allies: Party.battleAllies(run.party), enemies: c.enemies.map(function (k) { return Run.scaled(k, 2, "battle"); }) }, 3);' +
    ' var s = BattleView.st; s.allies.forEach(function (u) { Status.apply(s, u, "oblivion", 1); }); Status.apply(s, s.enemies[0], "anoint", 2); BattleView.refresh()'],
  ['battle-act2-info', 'startNewRun(5); var c = GAME_ENCOUNTERS[2].three[4]; BattleView.open({ title: c.name, allies: Party.battleAllies(run.party), enemies: c.enemies.map(function (k) { return Run.scaled(k, 2, "battle"); }) }, 3);' +
    ' BattleView.showUnit(BattleView.st.enemies[0].uid)'],
  ['battle-elite2', 'startNewRun(5); Party.recruit(run.party); var e = GAME_ENCOUNTERS[2].elite[2]; BattleView.open({ title: e.name, allies: Party.battleAllies(run.party), enemies: e.strong.map(function (k) { return Run.scaled(k, 2, "elite"); }) }, 3);' +
    ' var s = BattleView.st; Mon.summon(s, s.enemies[2], "reliquary"); Status.apply(s, s.allies[1], "challenge", 2, s.enemies[0]); BattleView.refresh()'],
  ['battle-ess2a', 'BattleView.open(DEV_SETUPS.ess2a, 3); var s = BattleView.st; s.hand = ["kgRampart", "zlFrenzy", "zlMartyr", "emShroud", "spThrust"].map(function (id, i) { return { uid: 970 + i, id: id, owner: s.allies[[0, 2, 2, 3, 1][i]].uid }; }); BattleView.refresh()'],
  ['battle-ess2b', 'BattleView.open(DEV_SETUPS.ess2b, 3); var s = BattleView.st; s.hand = ["cmSword", "rdTrample", "rdLance", "abRelic", "abConsecrate"].map(function (id, i) { return { uid: 970 + i, id: id, owner: s.allies[[0, 1, 1, 2, 2][i]].uid }; }); BattleView.refresh()'],
  ['battle-ess2b-card', 'BattleView.open(DEV_SETUPS.ess2b, 3); var s = BattleView.st; s.hand = [{ uid: 980, id: "rdTrample", owner: s.allies[1].uid }]; BattleView.refresh(); BattleView.showCard(980)'],
  ['battle-ess2c', 'BattleView.open(DEV_SETUPS.ess2c, 3); var s = BattleView.st; s.hand = ["smSunMoon", "jdInterrogate", "jdClose", "cdBaton", "cdFinale"].map(function (id, i) { return { uid: 970 + i, id: id, owner: s.allies[[0, 1, 1, 2, 2][i]].uid }; }); s.allies[1].verdictN = 2; BattleView.refresh()'],
  ['battle-ess2c-card', 'BattleView.open(DEV_SETUPS.ess2c, 3); var s = BattleView.st; s.hand = [{ uid: 980, id: "cdBaton", owner: s.allies[2].uid }]; BattleView.refresh(); BattleView.showCard(980)'],
  ['battle-ess2c-verdict', 'BattleView.open(DEV_SETUPS.ess2c, 3); var s = BattleView.st; s.enemies.forEach(function (u) { u.intent = null; }); Combat.endTurn(s); BattleView.refresh()'],
  ['battle-ess2a-card', 'BattleView.open(DEV_SETUPS.ess2a, 3); var s = BattleView.st; s.hand = [{ uid: 980, id: "zlMartyr", owner: s.allies[2].uid }]; BattleView.refresh(); BattleView.showCard(980)'],
  ['battle-boss2-twin', 'startNewRun(5); Party.recruit(run.party); BattleView.open({ title: "해와 달의 성상", allies: Party.battleAllies(run.party), enemies: ["sunStatue", "moonStatue"].map(function (k) { return Run.scaled(k, 2, "boss"); }) }, 3);' +
    ' Events.take(BattleView.st); BattleView.refresh()'],
  ['battle-boss2-judge', 'startNewRun(5); Party.recruit(run.party); BattleView.open({ title: "이단 재판장", allies: Party.battleAllies(run.party), enemies: ["cryptKnight", "heresyJudge", "inquisitor"].map(function (k) { return Run.scaled(k, 2, "boss"); }) }, 3);' +
    ' var s = BattleView.st, J = s.enemies[1]; Events.take(s); s.hand.pop(); Boss.sins(s, J, 1, "hand"); Boss.set(s, J, "verdict", 2); Events.take(s); BattleView.refresh()'],
  ['battle-boss2-choir', 'startNewRun(5); Party.recruit(run.party); BattleView.open({ title: "성가대장", allies: Party.battleAllies(run.party), enemies: ["cryptKnight", "choirWraith", "choirMaster"].map(function (k) { return Run.scaled(k, 2, "boss"); }) }, 3);' +
    ' var s = BattleView.st; Events.take(s); BattleView.showUnit(s.enemies[2].uid)'],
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
  ['party2-esscards', 'var pk = Party.create(13); Party.gain(pk, "frostMage"); Party.equip(pk, pk.members[0].key, 0); PartyView.open(pk); document.querySelector(".p2-member .p2-chip[data-ess]").click()'],
  ['party2-essup', 'var pu = Party.create(13); Party.gain(pu, "wanderSoldier"); Party.equip(pu, pu.members[0].key, 0); EssUp.upgrade(pu.members[0].essences[0], pu.members[0]); EssUp.upgrade(pu.members[0].essences[0], pu.members[0]); PartyView.open(pu); document.querySelector(".p2-member .p2-chip[data-ess]").click()'],
  ['battle2-brew', 'var bs = { allies: [{ key: "a", name: "갑", essences: [{ key: "alchemist", lv: 2 }] }], enemies: DEV_SETUPS.small.enemies }; BattleView.open(bs, 3); var s = BattleView.st; s.ap = 100;' +
    ' var id = EssUp.cards({ key: "alchemist", lv: 2 })[0].id; s.hand.push({ uid: 730, id: id, owner: s.allies[0].uid }); Combat.play(s, 730); BattleView.refresh()'],
  ['battle2-eventess', 'BattleView.open(DEV_SETUPS.event1, 3)'],
  ['battle2-eventess2', 'BattleView.open(DEV_SETUPS.event1, 3); var s = BattleView.st; if (s.pending) Piles.choose(s, []); s.ap = 100; s.hand.push({ uid: 740, id: "tapeThrow", owner: s.allies[3].uid }); Combat.play(s, 740, [s.enemies[1].uid]); BattleView.refresh()'],
  ['party2-eventess', 'var pv = Party.create(13); Party.equipNew(pv, pv.members[0].key, "bridalHost"); PartyView.open(pv); document.querySelector(".p2-member .p2-chip[data-ess]").click()'],
  ['party2-merge', 'var pm = Party.create(13); Party.equipNew(pm, pm.members[0].key, "porter"); Party.gain(pm, "porter"); Party.gain(pm, "porter"); PartyView.open(pm); PartyView.sel = 0; PartyView.render(); PartyView.askMerge(0)'],
  ['party2-release', 'var pr = Party.create(14); Party.recruit(pr); Party.equipNew(pr, pr.members[1].key, "herald"); PartyView.open(pr, "", function () {}); PartyView.askRelease(pr.members[1].key)'],
  ['party2-invcards', 'var pj = Party.create(13); Party.gain(pj, "bloodKnight"); PartyView.open(pj); PartyView.sel = 0; PartyView.render(); document.querySelector(".p2-cards").click()'],
  ['battle2-cardinfo', 'BattleView.open(DEV_SETUPS.relic1, 3); BattleView.tapCard(BattleView.st.hand[4].uid); document.querySelector(".b2-cinfo").click()'],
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
  ['battle2-colossus', 'BattleView.open({ title: "3막 · 보스 · 얼어붙은 거신", allies: DEV_SETUPS.full.allies, enemies: ["frozenColossus", "frostBreath"].map(function (k) { return Run.scaled(k, 3, "boss"); }), scale: Run.scale(3, "boss") }, 3);' +
    ' var s = BattleView.st, b = s.enemies[0]; Colossus.peel(s, b, "left", 3); Colossus.aim(b, "heart"); Status.apply(s, b, "burn", 2); Events.take(s); BattleView.render()'],
  ['battle2-lake', 'BattleView.open({ title: "3막 · 보스 · 거울 호수의 여인", allies: DEV_SETUPS.full.allies, enemies: GAME_ENEMIES.mirrorLady.lineup.map(function (k) { return Run.scaled(k, 3, "boss"); }), scale: Run.scale(3, "boss") }, 3);' +
    ' var s = BattleView.st, u = s.enemies[1]; u.lake = { nums: [1, 3], played: 2, hist: [], got: [{ n: 1, id: "basicAttack", by: s.allies[0].uid, kind: "attack", value: 38 }] }; Events.take(s); BattleView.render()'],
  ['battle2-pact', 'BattleView.open({ title: "3막 · 보스 · 서리 계약자", allies: DEV_SETUPS.full.allies, enemies: GAME_ENEMIES.frostBroker.lineup.map(function (k) { return Run.scaled(k, 3, "boss"); }), scale: Run.scale(3, "boss") }, 3);' +
    ' var s = BattleView.st, u = s.enemies[1]; u.pact = { offer: { key: "bolt", mul: 1.5 }, taken: false, debts: [{ key: "blood", mul: 1, left: 3 }, { key: "fire", mul: 1, left: 1 }] }; Events.take(s); BattleView.render()'],
  ['battle-ess3a', 'BattleView.open(DEV_SETUPS.ess3a, 3); var s = BattleView.st; s.enemies[0].status.freeze = 3; s.hand = ["igInhale", "shBite", "itSplit", "btChoke", "icHone"].map(function (id, i) { return { uid: 980 + i, id: id, owner: s.allies[[0, 1, 2, 2, 3][i]].uid }; }); Events.take(s); BattleView.render()'],
  ['battle-ess3b', 'BattleView.open(DEV_SETUPS.ess3b, 3); var s = BattleView.st, A = s.allies; s.turnPlays = 2; A[0].intact = true; A[1].flurryN = 2; A[3].paidN = 2; s.debts = [{ id: "d1", kind: "ap", n: 20, left: 1, owner: A[3].uid }, { id: "d2", kind: "hp", n: 8, left: 2, owner: A[3].uid }, { id: "d3", kind: "frost", n: 1, left: 2, owner: A[3].uid }];' +
    ' s.hand = ["fcSpear", "bhTrack", "mlWave", "brBlade", "brErase"].map(function (id, i) { return { uid: 980 + i, id: id, owner: A[[0, 1, 2, 3, 3][i]].uid }; }); Events.take(s); BattleView.render()'],
  ['battle-ess3b-settle', 'BattleView.open(DEV_SETUPS.ess3b, 3); var s = BattleView.st, A = s.allies; s.debts = [{ id: "d1", kind: "ap", n: 20, left: 1, owner: A[3].uid }, { id: "d2", kind: "hp", n: 8, left: 2, owner: A[3].uid }]; s.pending = { kind: "debt", n: 1, options: ["d1", "d2"] }; s.phase = "choose"; Events.take(s); BattleView.render()'],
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
  ['battle2-rare1', 'BattleView.open(DEV_SETUPS.rare1, 3); var s = BattleView.st, P = s.allies; s.ap = 100;' +
    ' s.hand = [["poisonBlade", 2], ["poisonFog", 2], ["venom", 2], ["flameFist", 0], ["fireRing", 0], ["innerFire", 0], ["lightning", 2]].map(function (x, i) { return { uid: 850 + i, id: x[0], owner: P[x[1]].uid }; }); BattleView.render()'],
  ['battle2-rare1b', 'BattleView.open(DEV_SETUPS.rare1, 3); var s = BattleView.st, P = s.allies; s.ap = 100; s.enemies[0].status.shock = 3; s.enemies[1].status.freeze = 4; s.enemies[2].status.poison = 6; s.enemies[3].status.stun = 1;' +
    ' s.hand = [["chainLightning", 2], ["discharge", 2], ["frostArrow", 1], ["iceJail", 1], ["shatter", 1], ["coldBolt", 3], ["blizzard", 3]].map(function (x, i) { return { uid: 860 + i, id: x[0], owner: P[x[1]].uid }; }); BattleView.render()'],
  ['battle2-rare1c', 'BattleView.open(DEV_SETUPS.rare1, 3); var s = BattleView.st, P = s.allies; s.ap = 100; P[0].costCut = { crownStrike: 10 };' +
    ' s.hand = [["iceShield", 3], ["rattle", 0], ["crownStrike", 0], ["discipline", 0], ["shockSpear", 1], ["thunderbolt", 1], ["conductArmor", 1]].map(function (x, i) { return { uid: 870 + i, id: x[0], owner: P[x[1]].uid }; }); BattleView.render()'],
  ['battle2-rare2', 'BattleView.open(DEV_SETUPS.rare2, 3); var s = BattleView.st, P = s.allies; s.ap = 100; P[0].shield = 22;' +
    ' s.hand = [["stepIn", 0], ["shieldCharge", 0], ["steadfast", 0], ["endureBody", 0], ["bodyBlock", 0], ["bodySlam", 0], ["brewPotion", 2]].map(function (x, i) { return { uid: 890 + i, id: x[0], owner: P[x[1]].uid }; }); BattleView.render()'],
  ['battle2-rare2b', 'BattleView.open(DEV_SETUPS.rare2, 3); var s = BattleView.st, P = s.allies; s.ap = 100; P[0].nextBuff = { attack: 50 };' +
    ' s.hand = [["acidFlask", 2], ["distill", 2], ["honeBlade", 1], ["mendArmor", 1], ["makeshiftHammer", 1], ["bodySlam", 0], ["potionVital", 2]].map(function (x, i) { return { uid: 900 + i, id: x[0], owner: P[x[1]].uid, temp: x[0] === "potionVital" }; }); BattleView.render()'],
  ['battle2-rare2c', 'BattleView.open(DEV_SETUPS.rare2, 3); var s = BattleView.st, P = s.allies; s.ap = 100;' +
    ' s.hand = [["marchDrum", 3], ["beat", 3], ["restBeat", 3], ["warDrum", 3], ["meditate", 2], ["heavyBlow", 2], ["silentVow", 2]].map(function (x, i) { return { uid: 910 + i, id: x[0], owner: P[x[1]].uid }; }); BattleView.render()'],
  ['battle2-rare2d', 'BattleView.open(DEV_SETUPS.rare2, 3); var s = BattleView.st, P = s.allies; s.ap = 100;' +
    ' s.hand = [["scatterCoins", 1], ["coinPurse", 1], ["ledgerShield", 1], ["potionAwaken", 2], ["potionCatalyst", 2]].map(function (x, i) { return { uid: 920 + i, id: x[0], owner: P[x[1]].uid, temp: x[0].indexOf("potion") === 0 }; }); BattleView.render()'],
  ['battle2-epic1', 'BattleView.open(DEV_SETUPS.epic1, 3); var s = BattleView.st, P = s.allies; s.ap = 100; P[0].hp = 40; P[0].duelT = s.enemies[0].uid; P[0].duelN = 2;' +
    ' s.hand = [["bloodStrike", 0], ["bloodOath", 0], ["thirst", 0], ["crimsonArmor", 0], ["takeAim", 0], ["thrustRetreat", 0], ["showdown", 0]].map(function (x, i) { return { uid: 940 + i, id: x[0], owner: P[x[1]].uid }; }); BattleView.render()'],
  ['battle2-epic1b', 'BattleView.open(DEV_SETUPS.epic1, 3); var s = BattleView.st, P = s.allies; s.ap = 100; s.nextCut = 10;' +
    ' s.hand = [["parry", 0], ["warCouncil", 1], ["seizeChance", 1], ["command", 1], ["formation", 1], ["bookmark", 1], ["indexCard", 1]].map(function (x, i) { return { uid: 950 + i, id: x[0], owner: P[x[1]].uid }; }); BattleView.render()'],
  ['battle2-epic1c', 'BattleView.open(DEV_SETUPS.epic1, 3); var s = BattleView.st, P = s.allies; s.ap = 100;' +
    ' s.hand = [["heavyTome", 1], ["transcribe", 1], ["manaShot", 2], ["condense", 2], ["ashStorm", 2], ["manaVeil", 2], ["readStars", 2]].map(function (x, i) { return { uid: 960 + i, id: x[0], owner: P[x[1]].uid }; }); BattleView.render()'],
  ['battle2-epic1d', 'BattleView.open(DEV_SETUPS.epic1, 3); var s = BattleView.st, P = s.allies; s.ap = 100; s.enemies[0].status.weak = 2; s.enemies[0].status.rot = 2;' +
    ' s.hand = [["meteor", 2], ["starShield", 2], ["weaveCurse", 2], ["linkPain", 2], ["witherSong", 2], ["curseBurst", 2], ["healingHand", 3]].map(function (x, i) { return { uid: 970 + i, id: x[0], owner: P[x[1]].uid }; }); BattleView.render()'],
  ['battle2-epic1e', 'BattleView.open(DEV_SETUPS.epic1, 3); var s = BattleView.st, P = s.allies; s.ap = 100; s.enemies[0].status.brand = 2;' +
    ' s.hand = [["sanctuary", 3], ["purifyPrayer", 3], ["sufferFor", 3], ["silverArrow", 3], ["blessedWater", 3], ["purifyingLight", 3], ["judgment", 3]].map(function (x, i) { return { uid: 980 + i, id: x[0], owner: P[x[1]].uid }; }); BattleView.render()'],
  ['battle2-epic1-keep', 'BattleView.open(DEV_SETUPS.epic1, 3); var s = BattleView.st, P = s.allies; s.ap = 30;' +
    ' s.hand = [["judgment", 3], ["heavyTome", 1], ["meteor", 2]].map(function (x, i) { return { uid: 990 + i, id: x[0], owner: P[x[1]].uid }; }); Combat.endTurn(s); BattleView.refresh()'],
  ['battle2-legend1', 'BattleView.open(DEV_SETUPS.legend1, 3); var s = BattleView.st, P = s.allies; s.ap = 100;' +
    ' s.hand = [["advanceOrder", 0], ["warBanner", 0], ["knightSword", 0], ["lastOrder", 0], ["foresight", 2], ["fateTwist", 2], ["ashRain", 2]].map(function (x, i) { return { uid: 1100 + i, id: x[0], owner: P[x[1]].uid }; }); BattleView.render()'],
  ['battle2-legend1b', 'BattleView.open(DEV_SETUPS.legend1, 3); var s = BattleView.st, P = s.allies; s.ap = 100; s.turnPlays = 2;' +
    ' s.hand = [["rewind", 2], ["stolenBreath", 1], ["sandFlip", 1], ["stoppedMoment", 1], ["timeBlade", 1], ["turnBack", 1], ["layHands", 3]].map(function (x, i) { return { uid: 1110 + i, id: x[0], owner: P[x[1]].uid }; }); BattleView.render()'],
  ['battle2-legend1c', 'BattleView.open(DEV_SETUPS.legend1, 3); var s = BattleView.st, P = s.allies; s.ap = 100; s.ap = -20;' +
    ' s.hand = [["guardLight", 3], ["bearBurden", 3], ["saintsMarch", 3], ["lastMiracle", 3], ["basicAttack", 1]].map(function (x, i) { return { uid: 1120 + i, id: x[0], owner: P[x[1]].uid }; }); BattleView.render()'],
  ['battle2-legend1-foresee', 'BattleView.open(DEV_SETUPS.legend1, 3); var s = BattleView.st, P = s.allies; s.ap = 100; s.hand = [{ uid: 1130, id: "foresight", owner: P[2].uid }]; Combat.play(s, 1130); BattleView.refresh()'],
  ['battle2-gear1', 'BattleView.open(DEV_SETUPS.gear1, 3); BattleView.showUnit(BattleView.st.allies[2].uid)'],
  ['run-reward-gear', 'startNewRun(5); run.pendingReward = { gold: 45, loot: 0, choices: ["ghoul", "hunter", "thief"], remove: false, gear: { key: "witchStaff", got: true } }; showMap(); showReward()'],
  ['run-party-gear-legend', 'startNewRun(5); ["dawnBlade", "citadelHelm", "lifeTreeArmor", "oathBoots", "stillScepter", "rustySword", "chainShirt"].forEach(function (k) { Gear.gain(run.party, k); }); run.party.gear[1].lv = 3; Gear.equip(run.party, run.party.members[0].key, 0); openParty(); PartyView.tab = "gear"; GearView.sel = { inv: 0 }; PartyView.render()'],
  ['battle2-gear2', 'BattleView.open(DEV_SETUPS.gear2, 3); var s = BattleView.st; s.allies[2].gToll = 3; BattleView.render(); BattleView.showUnit(s.allies[3].uid)'],
  ['battle2-gear3', 'BattleView.open(DEV_SETUPS.gear3, 3); var s = BattleView.st; BattleView.render(); BattleView.showUnit(s.allies[1].uid)'],
  ['battle2-gear3b', 'BattleView.open(DEV_SETUPS.gear3, 3); var s = BattleView.st; BattleView.render(); BattleView.showUnit(s.allies[3].uid)'],
  ['run-reward-food', 'startNewRun(5); var r = Run.addRoom("battle", true); r.terrain = []; Run.enter(r.id); var fst = Combat.begin(Object.assign({ seed: 1 }, Run.battleSetup(r.id))); fst.enemies.forEach(function (e) { e.hp = 0; }); Combat.result(fst); onBattleEnd(fst)'],
  ['map-piece', 'startNewRun(5); for (var wi = 0; wi < 5; wi++) { Run.explore(); var wr = run.rooms.slice().sort(function (a, b) { return Run.tourFrom(a.id) - Run.tourFrom(b.id); })[0]; Run.enter(wr.id); wr.got = !!wr.piece; wr.terrain = []; Run.resolve(); } run.food = 14; run.keys = 1; Run.explore(); Run.makePiece(run.rooms[0], "lock"); mapShown = { act: 1, pieces: run.pieces }; MapBoard.sel = run.rooms[0].id; showMap()'],
  ['room-piece-lock', 'startNewRun(5); run.done = 5; var pr = Run.makePiece(Run.addRoom("battle", true), "lock"); pr.pieceEv = "pieceDoor"; startNode(pr.id)'],
  ['room-piece-toll', 'startNewRun(5); run.done = 5; run.gold = 80; var pr = Run.makePiece(Run.addRoom("battle", true), "toll"); pr.pieceEv = "pieceGate"; startNode(pr.id)'],
  ['room-piece-got', 'startNewRun(5); run.done = 5; run.gold = 80; var pr = Run.makePiece(Run.addRoom("battle", true), "toll"); pr.pieceEv = "pieceGate"; startNode(pr.id); eventResult(RunEvent.choose(0))'],
  ['room-piece-scale', 'startNewRun(5); run.done = 5; run.gold = 80; var pr = Run.makePiece(Run.addRoom("battle", true), "toll"); pr.pieceEv = "pieceScale"; startNode(pr.id); RunEvent.choose(0); eventScene()'],
  ['room-piece-clerk', 'startNewRun(5); run.done = 5; run.gold = 80; var pr = Run.makePiece(Run.addRoom("battle", true), "toll"); pr.pieceEv = "pieceClerk"; startNode(pr.id)'],
  ['room-piece-debt', 'startNewRun(5); run.done = 5; run.gold = 80; RunEvent.ev().mem = { debt: true }; var pr = Run.makePiece(Run.addRoom("battle", true), "toll"); startNode(pr.id)'],
  ['room-piece-sleeper', 'startNewRun(5); run.done = 5; run.keys = 1; run.party.members[0].essences.push({ key: "thief", lv: 0 }); var pr = Run.makePiece(Run.addRoom("battle", true), "lock"); pr.pieceEv = "pieceSleeper"; startNode(pr.id)'],
  ['room-piece-levers', 'startNewRun(5); run.done = 5; var pr = Run.makePiece(Run.addRoom("battle", true), "lock"); pr.pieceEv = "pieceLevers"; startNode(pr.id); RunEvent.choose(1); RunEvent.node().event.page = "bell"; eventScene()'],
  ['room-piece-friend', 'startNewRun(5); run.done = 5; RunEvent.ev().mem = { soldier: "kind" }; var pr = Run.makePiece(Run.addRoom("battle", true), "lock"); pr.pieceEv = "pieceInside"; startNode(pr.id)'],
  ['run-reward-guard', 'startNewRun(5); run.done = 5; var gr = Run.makePiece(Run.addRoom("battle", true), "guard"); Run.enter(gr.id); PIECE_CONFIG.keys.elite = 1; var gst = Combat.begin(Object.assign({ seed: 1 }, Run.battleSetup(gr.id))); gst.enemies.forEach(function (e) { e.hp = 0; }); Combat.result(gst); onBattleEnd(gst); PIECE_CONFIG.keys.elite = 0.4'],
  ['battle-solo', 'startNewRun(5); var r = Run.addRoom("battle", true); r.terrain = []; startNode(r.id)'],
  ['battle-limit', 'startNewRun(5); var r = Run.addRoom("battle", true); r.terrain = ["mud"]; startNode(r.id); BattleView.st.turn = 24; BattleView.render()'],
  ['battle-limit-on', 'startNewRun(5); var r = Run.addRoom("battle", true); r.terrain = []; startNode(r.id); BattleView.st.turn = 28; BattleView.render()'],
  ['battle-terrain', 'startNewRun(5); var r = Run.addRoom("battle", true); r.terrain = ["dark", "mud"]; startNode(r.id)'],
  ['battle-terrain-pop', 'startNewRun(5); var r = Run.addRoom("battle", true); r.terrain = ["stench", "graveyard"]; startNode(r.id); BattleView.showTerrain()'],
  ['map-terrain-explain', 'startNewRun(5); showMap(); Explain.open("terrain", "mud,graverob")'],
  ['battle-unit-bell', 'startNewRun(5); document.querySelectorAll(".explain-pop").forEach(function (e) { e.remove(); }); BattleView.open({ allies: Party.battleAllies(run.party), enemies: [Run.scaled("funeralBell", 1, "boss")] }, 3); BattleView.showUnit(BattleView.st.enemies[0].uid)'],
  ['map-terrain-scout', 'startNewRun(5); GAME_ESSENCES.devScout = { name: "정찰", grade: "common", trait: { name: "정찰", desc: "", terrainScout: 1 }, cards: [] }; Party.equipNew(run.party, run.party.members[0].key, "devScout"); run.rooms[0].terrain = ["forage", "graverob"]; MapBoard.sel = run.rooms[0].id; showMap()'],
  ['room-graverob', 'startNewRun(5); var r = Run.addRoom("battle", true); Run.enter(r.id); r.chest = true; showMap(); showTreasure()'],
  ['battle2-gear2b', 'BattleView.open(DEV_SETUPS.gear2, 3); var s = BattleView.st; s.allies[2].gToll = 2; BattleView.render()'],
  ['run-reward-unique', 'startNewRun(5); run.pendingReward = { gold: 100, loot: 0, choices: ["gatekeeper", "hunter", "thief"], remove: true, gear: { key: "gatePlate", got: true } }; showMap(); showReward()'],
  ['battle2-relic1', 'BattleView.open(DEV_SETUPS.relic1, 3)'],
  ['battle2-relic-seal', 'BattleView.open(DEV_SETUPS.relic1, 3); Combat.endTurn(BattleView.st); BattleView.render()'],
  ['battle2-relic-list', 'BattleView.open(DEV_SETUPS.relic1, 3); document.querySelector(".rb-relics").click()'],
  ['run-reward-relic', 'startNewRun(5); run.relics = ["walkerStaff", "barredDoor"]; run.pendingReward = { gold: 100, loot: 0, choices: ["gatekeeper", "hunter", "thief"], remove: true, gear: { key: "gatePlate", got: true }, relic: { key: "oldVestment" } }; showMap(); showReward()'],
  ['run-chest-relic', 'startNewRun(5); var r = Run.addRoom("treasure", true); startNode(r.id); TREASURE_CONFIG.chests = { relic: 1 }; document.getElementById("chest-open").click(); TREASURE_CONFIG.chests = { equip: 45, essence: 30, relic: 15, trap: 10 }'],
  ['run-shop-gear', 'startNewRun(5); run.gold = 300; var r = Run.addRoom("shop", true); startNode(r.id); document.querySelector("#result .popup").scrollTop = 220'],
  ['run-shop-key', 'startNewRun(5); run.gold = 300; var r = Run.addRoom("shop", true); startNode(r.id); document.getElementById("shop-key").scrollIntoView()'],
  ['run-shop-relic', 'startNewRun(5); run.gold = 300; var r = Run.addRoom("shop", true); startNode(r.id); document.getElementById("shop-relic").scrollIntoView()'],
  ['run-camp-censer', 'startNewRun(5); run.relics = ["ashCenser"]; var r = Run.addRoom("rest", true); startNode(r.id)'],
  ['run-censer-pick', 'startNewRun(5); run.relics = ["ashCenser"]; Party.equipNew(run.party, run.party.members[0].key, "hunter"); var r = Run.addRoom("rest", true); startNode(r.id); document.getElementById("camp-censer").click(); document.querySelector("#result .rchoice[data-rm]").click()'],
  ['run-tongs', 'startNewRun(5); Party.equipNew(run.party, run.party.members[0].key, "hunter"); run.relics = ["undertakerTongs", "rustyDrum", "frostBell"]; run.tongs = true; showMap()'],
  ['run-reward-legend', 'startNewRun(5); run.pendingReward = { gold: 250, loot: 10, choices: ["oldCommander", "timeThief", "bloodKnight"], remove: true }; showMap(); showReward()'],
  ['run-reward-cards', 'startNewRun(5); run.pendingReward = { gold: 250, loot: 10, choices: ["oldCommander", "timeThief", "bloodKnight"], remove: true }; showMap(); showReward(); document.querySelector(".ess-see").click()'],
  ['run-shop-cards', 'startNewRun(5); run.gold = 60; var r = Run.addRoom("shop", true); startNode(r.id)'],
  ['run-reward-member', 'startNewRun(5); run.pendingReward = { gold: 250, loot: 10, choices: ["ashBride", "necromancer", "cook"], remove: true }; run.party.members[0].essences = [{ key: "ghoul", lv: 0 }]; showMap(); showReward();' +
    ' document.querySelector("#result .rchoice[data-id]").click(); document.querySelector("#result .rchoice[data-m]").click()'],
  ['run-map-food', 'startNewRun(5); run.food = 0; run.gold = 145; showMap(3)'],
  ['run-hunger', 'startNewRun(5); run.food = 0; run.party.members[1].hp = 6; startNode(Run.explore()[0])'],
  ['run-explore', 'startNewRun(8); run.keys = 1; for (var wi = 0; wi < 8; wi++) { Run.explore(); var wr = run.rooms.slice().sort(function (a, b) { return Run.tourFrom(a.id) - Run.tourFrom(b.id); })[0]; Run.enter(wr.id); wr.got = !!wr.piece; wr.terrain = []; Run.resolve(); } run.food = 14; mapShown = { act: 1, pieces: run.pieces }; Run.lookFar(); showMap()'],
  ['run-explore-go', 'startNewRun(8); for (var wi = 0; wi < 6; wi++) { Run.explore(); var wr = run.rooms.slice().sort(function (a, b) { return Run.tourFrom(a.id) - Run.tourFrom(b.id); })[0]; Run.enter(wr.id); wr.got = !!wr.piece; wr.terrain = []; Run.resolve(); } run.food = 14; run.food = 0; var fr = Run.explore().sort(function (a, b) { return Run.backSteps(Run.node(b)) - Run.backSteps(Run.node(a)); })[0]; MapBoard.sel = fr; showMap()'],
  ['run-camp', 'startNewRun(5); var r = Run.addRoom("rest", true); startNode(r.id)'],
  ['run-camp-nofood', 'startNewRun(5); run.food = 3; var r = Run.addRoom("rest", true); startNode(r.id)'],
  ['run-treasure', 'startNewRun(5); var r = Run.addRoom("treasure", true); startNode(r.id)'],
  ['run-chest-gear', 'startNewRun(5); var r = Run.addRoom("treasure", true); startNode(r.id); TREASURE_CONFIG.chests = { equip: 1 }; document.getElementById("chest-open").click(); TREASURE_CONFIG.chests = { equip: 45, essence: 30, relic: 15, trap: 10 }'],
  ['run-chest-trap', 'startNewRun(5); var r = Run.addRoom("treasure", true); startNode(r.id); TREASURE_CONFIG.chests = { trap: 1 }; document.getElementById("chest-open").click(); TREASURE_CONFIG.chests = { equip: 45, essence: 30, relic: 15, trap: 10 }'],
  ['run-chest-ess', 'startNewRun(5); var r = Run.addRoom("treasure", true); startNode(r.id); TREASURE_CONFIG.chests = { essence: 1 }; document.getElementById("chest-open").click(); TREASURE_CONFIG.chests = { equip: 45, essence: 30, relic: 15, trap: 10 }; document.querySelectorAll(".rflip").forEach(function (e) { e.style.animation = "none"; })'],
  ['run-shop', 'startNewRun(5); run.gold = 160; run.food = 4; run.party.members[0].essences.push({ key: "hunter", lv: 0 }); var r = Run.addRoom("shop", true); startNode(r.id)'],
  ['run-shop-buy', 'startNewRun(5); run.gold = 160; var r = Run.addRoom("shop", true); startNode(r.id); document.querySelector(".rchoice[data-buy]:not([disabled])").click(); document.querySelector(".rchoice[data-m]").click()'],
  ['run-party-gear', 'startNewRun(5); Party.recruit(run.party); DEV_GEAR_KEYS.forEach(function (k) { Gear.gain(run.party, k); }); Gear.equip(run.party, run.party.members[0].key, 2); Gear.equip(run.party, run.party.members[1].key, 0); run.party.gear[0].lv = 2; openParty(); PartyView.tab = "gear"; GearView.sel = { inv: 0 }; PartyView.render()'],
  ['run-party-gear-worn', 'startNewRun(5); DEV_GEAR_KEYS.forEach(function (k) { Gear.gain(run.party, k); Gear.equip(run.party, run.party.members[0].key, 0); }); openParty(); PartyView.tab = "gear"; GearView.sel = { m: run.party.members[0].key, slot: "body" }; PartyView.render()'],
  ['run-shop-sell', 'startNewRun(5); run.gold = 20; DEV_GEAR_KEYS.forEach(function (k) { Gear.gain(run.party, k); }); var r = Run.addRoom("shop", true); startNode(r.id); document.getElementById("shop-sell").click(); document.querySelector(".rchoice[data-sell]").click()'],
  ['run-shop-remove', 'startNewRun(5); run.gold = 160; run.party.members[0].essences.push({ key: "hunter", lv: 0 }, { key: "ghoul", lv: 0 }); var r = Run.addRoom("shop", true); startNode(r.id); document.getElementById("shop-remove").click(); document.querySelector(".rchoice[data-rm]").click()'],
  ['run-event', 'startNewRun(5); var r = Run.addRoom("event", true); startNode(r.id)'],
  ['run-event-shrine', 'startNewRun(5); run.gold = 40; var r = Run.addRoom("event", true); r.event = { key: "devShrine", page: null }; startNode(r.id)'],
  ['run-event-pick', 'startNewRun(5); var r = Run.addRoom("event", true); r.event = { key: "devShrine", page: null }; startNode(r.id); document.querySelector(".rchoice[data-ev=\'0\']").click()'],
  ['run-event-result', 'startNewRun(5); var r = Run.addRoom("event", true); r.event = { key: "devShrine", page: null }; startNode(r.id); document.querySelector(".rchoice[data-ev=\'0\']").click(); document.querySelector(".rchoice[data-m]").click()'],
  ['run-event-trap', 'startNewRun(5); var r = Run.addRoom("event", true); r.event = { key: "devPit", page: null }; startNode(r.id)'],
  ['run-event-forge', 'startNewRun(5); var P = run.party; Party.equipNew(P, P.members[0].key, "wanderSoldier"); Party.equipNew(P, P.members[1].key, "giant"); P.inv.push({ key: "hunter", lv: 1 }); var r = Run.addRoom("event", true); r.event = { key: "forge", page: null }; startNode(r.id); document.querySelector(".rchoice[data-ev=\'0\']").click()'],
  ['run-event-echo', 'startNewRun(5); var P = run.party; P.inv = [{ key: "hunter", lv: 0 }, { key: "giant", lv: 0 }, { key: "bloodKnight", lv: 0 }]; var r = Run.addRoom("event", true); r.event = { key: "essEcho", page: null }; startNode(r.id); document.querySelector(".rchoice[data-ev=\'0\']").click(); document.querySelector(".rchoice[data-ref=\'inv:2\']").click()'],
  ['run-event-offer', 'startNewRun(5); var r = Run.addRoom("event", true); r.event = { key: "armory", page: null }; startNode(r.id); document.querySelector(".rchoice[data-ev=\'0\']").click(); document.getElementById("ev-go").click()'],
  ['run-event-pilgrims', 'startNewRun(5); run.food = 2; var r = Run.addRoom("event", true); r.event = { key: "starvingPilgrims", page: null }; startNode(r.id)'],
  ['run-event-pyre', 'startNewRun(5); var P = run.party; Party.equipNew(P, P.members[0].key, "wanderSoldier"); Party.equipNew(P, P.members[1].key, "giant"); Party.equipNew(P, P.members[1].key, "thief"); run.gold = 100; var r = Run.addRoom("event", true); r.event = { key: "pyre", page: null }; startNode(r.id); document.querySelector(".rchoice[data-ev=\'1\']").click(); document.querySelector(".rchoice[data-ref]").click()'],
  ['run-event-gamble', 'startNewRun(5); run.party.inv = [{ key: "giant", lv: 0 }]; var r = Run.addRoom("event", true); r.event = { key: "skullGambler", page: null }; startNode(r.id); document.querySelector(".rchoice[data-ev=\'1\']").click()'],
  ['run-event-sell', 'startNewRun(5); var P = run.party; P.inv = [{ key: "bloodKnight", lv: 0 }]; Party.equipNew(P, P.members[0].key, "hunter"); var r = Run.addRoom("event", true); r.event = { key: "essHunter", page: null }; startNode(r.id); document.querySelector(".rchoice[data-ev=\'0\']").click()'],
  ['run-event-act1', 'startNewRun(5); run.bosses = ["funeralBell"]; var r = Run.addRoom("event", true); r.event = { key: "bellRope", page: null }; startNode(r.id)'],
  ['run-event-series', 'startNewRun(5); var r = Run.addRoom("event", true); r.event = { key: "bridal1", page: null }; startNode(r.id)'],
  ['run-map-series', 'startNewRun(5); RunEvent.series().bridal = { route: "company", next: 2, at: 1 }; for (var wi = 0; wi < 1; wi++) { Run.explore(); var wr = run.rooms.slice().sort(function (a, b) { return Run.tourFrom(a.id) - Run.tourFrom(b.id); })[0]; Run.enter(wr.id); wr.got = !!wr.piece; wr.terrain = []; Run.resolve(); } run.food = 14; showMap(); MapBoard.sel = run.map.cells.find(function (c) { return c.series; }).id; showMap()'],
  ['run-event-series3', 'startNewRun(5); RunEvent.series().surveyor = { route: "thief", next: 3, at: 1 }; var r = Run.addRoom("event", true); r.series = "survey3c"; r.event = { key: "survey3c", page: null }; startNode(r.id)'],
  ['run-event-confess', 'startNewRun(5); var M = run.party.members; Mark.add(M[0], "plague", 2); Mark.add(M[0], "frailty", "act"); var r = Run.addRoom("event", true); r.event = { key: "confessional", page: null }; startNode(r.id); document.querySelector(".rchoice[data-ev=\'0\']").click()'],
  ['run-event-gate', 'startNewRun(5); run.act = 2; run.bosses = ["funeralBell", "sunStatue", "mirrorLady"]; var r = Run.addRoom("event", true); r.event = { key: "sunMoonGate", page: null }; startNode(r.id)'],
  ['run-event-funeral', 'startNewRun(5); run.act = 2; run.bosses = ["ashBride", "sunStatue", "mirrorLady"]; var r = Run.addRoom("event", true); r.event = { key: "bossFuneral", page: "veil" }; startNode(r.id)'],
  ['run-event-incense', 'startNewRun(5); run.act = 2; run.bosses = ["ashBride", "sunStatue", "mirrorLady"]; RunEvent.remember("robber", "paid"); Party.equipNew(run.party, run.party.members[0].key, "embalmer"); var r = Run.addRoom("event", true); r.event = { key: "sleepIncense", page: null }; startNode(r.id)'],
  ['run-event-desk', 'startNewRun(5); run.act = 3; run.bosses = ["funeralBell", "sunStatue", "mirrorLady"]; var r = Run.addRoom("event", true); r.event = { key: "nameDesk", page: null }; startNode(r.id)'],
  ['run-event-lake3', 'startNewRun(5); run.act = 3; run.bosses = ["funeralBell", "sunStatue", "mirrorLady"]; RunEvent.remember("mirror", "gold"); var r = Run.addRoom("event", true); r.event = { key: "silentLake", page: "gold" }; startNode(r.id)'],
  ['map-debt3', 'startNewRun(5); run.act = 3; run.bosses = ["funeralBell", "sunStatue", "frostBroker"]; run.party.inv = [{ key: "giant", lv: 0 }]; RunEvent.setFlag("debt3", 3); showMap()'],
  ['party-debt3', 'startNewRun(5); run.act = 3; run.bosses = ["funeralBell", "sunStatue", "mirrorLady"]; RunEvent.setFlag("debt3", 2); openParty()'],
  ['battle2-belltoll', 'startNewRun(5); run.bosses = ["funeralBell"]; RunEvent.setFlag("bellCut"); var b = Run.addRoom("boss", true); BattleView.open(Run.battleSetup(b.id), 3)'],
  ['run-event-won', 'startNewRun(5); var r = Run.addRoom("event", true); r.event = { key: "devArena", page: "won" }; startNode(r.id)'],
  ['run-party-marks', 'startNewRun(5); var m = run.party.members[0]; Mark.add(m, "keenWill", 3); Mark.add(m, "plague", "act"); Mark.add(run.party.members[1], "pathfinder", "perm"); openParty()'],
  ['run-actclear', 'startNewRun(5); Run.nearBoss(); var id = Run.explore()[0]; Run.enter(id); Run.log().rooms = 9; Run.log().kills = 14; run.wins = 6; Run.log().cards = { basicAttack: 31, ghoulBite: 12 }; Run.log().lost = ["낡은 헬가"]; var st = Combat.begin(Object.assign({ seed: 1 }, Run.battleSetup(id))); st.enemies.forEach(function (e) { e.hp = 0; }); Combat.result(st); onBattleEnd(st)'],
  ['run-lose', 'startNewRun(5); var id = Run.explore()[0]; Run.enter(id); Run.log().rooms = 4; Run.log().kills = 5; run.wins = 2; Run.log().cards = { basicDefense: 9 }; var st = Combat.begin(Object.assign({ seed: 1 }, Run.battleSetup(id))); st.allies.forEach(function (a) { a.hp = 0; }); Combat.result(st); onBattleEnd(st)'],
  ['run-clear', 'startNewRun(5); run.act = 3; Run.log().rooms = 21; Run.log().kills = 37; run.wins = 15; Run.log().cards = { basicAttack: 52 }; showRunOver("clear")'],
  ['run-town-act2', 'startNewRun(5); Party.recruit(run.party); run.act = 3; Run.arriveTown(2); showTown()'],
  ['run-town-board3', 'startNewRun(5); run.act = 3; run.bosses = ["funeralBell", "sunStatue", "frozenColossus"]; Run.arriveTown(2); showTown(); showBoard()'],
  ['map-act3', 'startNewRun(5); run.act = 3; run.bosses = ["funeralBell", "sunStatue", "frozenColossus"]; showMap()'],
  ['battle-ice', 'startNewRun(5); run.act = 3; run.bosses = ["funeralBell", "sunStatue", "frozenColossus"]; var r = Run.addRoom("battle", true); r.terrain = ["blizzard", "iceRoad"]; BattleView.open(Run.battleSetup(r.id), 3)'],
  ['reward-skip', 'startNewRun(4); run.pendingReward = { gold: 100, loot: 0, choices: ["executioner", "hunter", "cook"], remove: true }; showMap(); showReward(); document.getElementById("reward-skip").click()'],
  ['map-road', 'startNewRun(5); run.done = 1; run.road = { at: 1, act: 1, rng: Rng.make(1), seen: [], line: { who: run.party.members[0].name, t: "우리 말고도 여길 지나간 사람이 있어. 돌아간 발자국은 없고.", fx: null } }; showMap()'],
  ['map-road-find', 'startNewRun(5); run.done = 1; run.road = { at: 1, act: 1, rng: Rng.make(1), seen: [], line: { who: null, t: "해골이 동전 주머니를 꼭 쥐고 있었다. 헬가가 손가락을 하나씩 폈다.", fx: { gold: 10 } } }; showMap()'],
  ['map-road-bad', 'startNewRun(5); run.done = 1; run.road = { at: 1, act: 1, rng: Rng.make(1), seen: [], line: { who: null, t: "썩은 바닥이 내려앉았다. 마르타가 허리까지 빠졌다가 기어 나왔다.", fx: { hp: -5, who: "마르타" } } }; showMap()'],
  ['map-chase', 'startNewRun(8); for (var wi = 0; wi < 7; wi++) { Run.explore(); var wr = run.rooms.slice().sort(function (a, b) { return Run.tourFrom(a.id) - Run.tourFrom(b.id); })[0]; Run.enter(wr.id); wr.got = !!wr.piece; wr.terrain = []; Run.resolve(); } run.food = 14; Run.explore(); var ch = Run.chase(); ch.left = 0; ch.met = false; ch.hunt = true; ch.at = run.rooms[0].id; MapBoard.sel = ch.at; showMap()'],
  ['map-echo', 'startNewRun(5); Run.explore(); var ec = run.rooms[0]; ec.type = "rest"; Run.enter(ec.id); RunEvent.remember("robber", "paid"); RunEvent.later("robberHole", 1); Run.resolve(); Run.explore(); ec = run.map.cells.find(function (c) { return c.series; }); showMap(); MapBoard.sel = ec.id; showMap()'],
  ['map-warped', 'startNewRun(5); Run.explore(); run.map.warp = "piece"; Run.warpGo(); run.rooms = []; Run.explore(); showMap()'],
  ['run-event-trial', 'startNewRun(5); RunEvent.deed(-2, "측량사의 지도책을 빼앗은 일"); var r = Run.addRoom("event", true); r.event = { key: "footTrial", page: "bad" }; startNode(r.id)'],
  ['party-epithet', 'startNewRun(5); run.party.members[0].title = "채찍 자국의"; run.party.members[1].title = "쉰 목소리"; PartyView.open(run.party, "", showMap)'],
  ['party-epithet-tap', 'startNewRun(5); run.party.members[0].title = "말없는"; PartyView.open(run.party, "", showMap); Explain.open("epi", "silent")'],
  ['run-event-epi-offer', 'document.querySelector(".explain-pop .ess-close button").click(); startNewRun(5); run.gold = 200; var r = Run.addRoom("event", true); r.event = { key: "nameMason", page: null }; startNode(r.id); eventResult(RunEvent.choose(0, run.party.members[0].key)); r.event.page = "~offer"; r.event.offer = { kind: "epi", keys: ["steadfast", "swift", "tenacious"] }; showEvent()'],
  ['run-event-epi-pick', 'startNewRun(5); while (Party.recruit(run.party)); run.gold = 200; run.party.members[0].title = "말없는"; run.party.members[1].title = "굶주린"; run.party.members[2].title = "그을린"; run.party.members[3].title = "재투성이"; var r = Run.addRoom("event", true); r.event = { key: "namesWell", page: null }; startNode(r.id); eventPickMember(0, RunEvent.scene().choices[0])'],
  ['map-chase-note', 'startNewRun(5); Run.chaseNow(); Run.chase().at = run.map.cells[0].to[0]; showMap(); Explain.open("note", "chase")'],
  // 방금 찍은 추격 설명을 닫고 다음 화면으로 간다.
  ['codex-coachman', 'document.querySelector(".explain-pop .ess-close button").click(); CodexView.open(); CodexView.tab = "ess"; CodexView.render(); CodexView.show("coachman")'],
  ['codex-frost-cards', 'CodexView.open(); CodexView.tab = "ess"; CodexView.render(); CodexView.show("frostBroker")'],
  ['codex-flow-relic', 'CodexView.open(); CodexView.tab = "relic"; CodexView.render(); CodexView.show("looseLedger")'],
  ['codex-event-shield', 'CodexView.open(); CodexView.tab = "gear"; CodexView.render(); CodexView.show("doorShield")'],
  ['map-caught', 'startNewRun(5); Run.chaseNow(); showMap()'],
  ['battle-chase', 'startNewRun(5); Run.chaseNow(); showMap(); document.getElementById("chase-go").click()'],
  ['run-bossmap', 'startNewRun(5); Run.nearBoss(); mapShown = { act: 1, pieces: 4 }; Run.explore(); MapBoard.sel = run.rooms[0].id; showMap()'],
  ['battle2-preview', 'BattleView.open(DEV_SETUPS.targets, 3); BattleView.st.ap = 100; BattleView.st.hand.push({ uid: 901, id: "devStorm", owner: BattleView.st.allies[2].uid }); BattleView.tapCard(901)'],
];

module.exports = { SCREENS };
