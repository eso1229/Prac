// 눌러서 보는 설명 (js/explain.js) 화면 점검: 누르면 뜨고, 뒤 화면은 그대로이고, 닫으면 그 창만 닫힌다. tests/screen.js가 부른다
'use strict';
module.exports = async function explainCheck(page, w, h) {
  const bad = [], top = () => page.evaluate(() => { const l = document.querySelectorAll('.explain-pop'); return l.length ? l[l.length - 1].textContent : ''; });
  // sel을 눌러 want가 들어간 설명이 뜨는지 보고 닫는다. keep = 닫은 뒤에도 참이어야 하는 것
  const see = async (name, sel, want, keep) => {
    try { await page.click(sel + ' >> nth=0', { timeout: 3000 }); } catch (e) { bad.push(name + ': 누를 수 없다'); return; }
    const t = await top();
    if (!t.includes(want)) bad.push(`${name}: 설명에 "${want}"가 없다: ${t.slice(0, 50)}`);
    if (await page.evaluate(() => { const b = document.querySelector('.explain-pop .popup'); if (!b) return false; const r = b.getBoundingClientRect(); return r.top < 0 || r.bottom > innerHeight + 1; })) bad.push(name + ': 창이 화면을 넘는다');
    if (t) await page.click('.explain-pop .ess-close button');
    if (await page.$('.explain-pop')) bad.push(name + ': 닫히지 않는다');
    if (keep && !(await page.evaluate(keep))) bad.push(name + ': 뒤 화면이 바뀌었다');
  };
  await page.evaluate('document.getElementById("result").hidden = true');
  // 탐색 화면: 지형을 눌러도 방에 들어가지 않는다
  await page.evaluate('startNewRun(5); GAME_ESSENCES.devScout = { name: "정찰", grade: "common", trait: { name: "정찰", desc: "", terrainScout: 1 }, cards: [] }; Party.equipNew(run.party, run.party.members[0].key, "devScout");' +
    ' var xr = Run.addRoom("battle", true); xr.terrain = ["mud", "stench"]; showMap()');
  await see('탐색 지형', '#map .ex-terrain[data-i]', '시취', '!run.inNode && !document.getElementById("map").hidden');
  await see('식량', '#map .rb-food', '굶주림'); await see('지도 조각', '#map .ex-gauge', '열쇠');
  await page.evaluate('run.rooms = []; Run.makePiece(Run.addRoom("battle", true), "lock"); showMap()');
  await see('조각 방', '#map .ex-terrain[data-i]', '열쇠', '!run.inNode');
  await page.evaluate('delete GAME_ESSENCES.devScout; run.party.members[0].essences = []');
  // 전투: 지형·서약·잿바람 띠, 적 상세의 키워드(뒤 창은 그대로), 더미의 카드
  await page.evaluate('startNewRun(5); var xb = { title: "점검", allies: Party.battleAllies(run.party), enemies: ["graveKeeper", "ashBride"].map(function (k) { return Run.scaled(k, 1, "boss"); }), terrain: ["dark"] }; BattleView.open(xb, 3); BattleView.st.turn = 29; BattleView.render()');
  await see('서약 띠', '.b2-vow', '어기면'); await see('잿바람 띠', '.b2-limit', '방어막으로 막지 못한다');
  await page.evaluate('BattleView.open(Object.assign({}, xb, { terrain: [], enemies: ["graveKeeper", "corpsePriest"].map(function (k) { return Run.scaled(k, 1, "battle"); }) }), 3); BattleView.showUnit(BattleView.st.enemies[1].uid)');
  const unit = await page.textContent('#battle2 .b2-pop');
  if (!unit.includes('다음 행동') || !unit.includes('방어막')) bad.push('적 상세에 다음 행동과 행동 효과가 없다: ' + unit.slice(0, 60));
  await see('적 상세의 키워드', '#battle2 .b2-pop b.kw[data-kw]', '', '!document.querySelector("#battle2 .b2-pop").hidden');
  await page.evaluate('BattleView.showPile("deck")');
  await see('더미의 카드', '.b2-prow', '비용', '!document.querySelector("#battle2 .b2-pop").hidden');
  await page.evaluate('BattleView.render()');
  await page.click('.b2-hand .b2-card >> nth=0');
  if (await page.$('.explain-pop')) bad.push('손패의 카드를 누르면 설명이 아니라 카드가 골라져야 한다');
  // 상점: 골드가 없어 흐린 장비·유물도 [설명]은 눌린다
  await page.evaluate('startNewRun(5); run.gold = 0; var xs = Run.addRoom("shop", true); Run.enter(xs.id); showMap(); showShop()');
  await see('상점 장비', '#result .ex-see[data-i^="gear"]', '', '!document.getElementById("result").hidden');
  await see('상점 유물', '#result .ex-see[data-i^="relic"]', '유물');
  // 이벤트: 저주가 붙는 선택지, 정비: 각인과 장비
  await page.evaluate('startNewRun(5); var xe = Run.addRoom("battle", true); Run.makePiece(xe, "toll"); xe.pieceEv = "pieceBlood"; startNode(xe.id)');
  await see('이벤트의 저주', '#result .ex-see[data-i^="mark"]', '받는 회복', 'RunEvent.node().event.key === "pieceBlood"');
  await page.evaluate('document.getElementById("result").hidden = true; startNewRun(5); Mark.add(run.party.members[0], "plague", 3); Gear.gain(run.party, GEAR_GROUPS.act1[0], 0, 1); openParty()');
  await see('정비의 각인', '#party2 .p2-marks [data-i]', '중독');
  await page.click('.p2-tab[data-tab="gear"]'); await page.click('#party2 .p2-chip[data-gi]');
  await see('정비의 장비', '.g2-see', '', 'GearView.sel !== null');
  await page.evaluate('PartyView.tab = "ess"; GearView.sel = null; showTitle()');
  console.log(`  ${bad.length ? '실패' : '통과'}  눌러서 보는 설명 ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
  return bad.length ? 1 : 0;
};
