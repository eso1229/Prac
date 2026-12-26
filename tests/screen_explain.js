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
  // 도감과 설명 창에서 짧은 이야기와 효과를 구분한다. 본문의 이름 태그는 인용부호가 아니다.
  bad.push(...await page.evaluate(() => {
    const errors = [], box = document.createElement("div");
    const check = (entry, line) => {
      box.innerHTML = entry.lines.join("");
      const quotes = box.querySelectorAll(".flavor");
      if (quotes.length !== 1 || quotes[0].textContent !== "“" + line + "”") errors.push(entry.title);
    };
    for (const [kind, items] of [["gear", GAME_EQUIPMENT], ["relic", GAME_RELICS], ["epi", EPITHETS]]) {
      for (const [key, d] of Object.entries(items)) {
        if (key.startsWith("dev")) continue;
        const line = kind === "gear" ? d.desc : d.line;
        if (!line) continue;
        check(Explain.kinds[kind](key), line);
        check(CodexView.detail[kind](key), line);
      }
    }
    box.innerHTML = eventText(RunEvent.fill('앞에서 "{앞:이} 온다." 뒤에서 “조심해.”'));
    if (box.querySelectorAll(".ev-ln > br").length !== 1 || box.querySelector(".spoken br")) errors.push("대사 뒤 줄바꿈");
    if (box.querySelectorAll(".spoken").length !== 2 || !box.querySelector(".spoken .ev-n") || box.textContent.includes('"')) errors.push("대사와 대원 이름");
    box.innerHTML = eventText('목소리가 들렸다. “거기 누구냐? 멈춰!”<br>길은 1.5칸 남았다.');
    if (box.querySelectorAll(".ev-ln").length !== 2 || box.querySelectorAll("br").length !== 2) errors.push("문장과 문단 구분");
    if (document.querySelector("#title .cempty")) errors.push("타이틀 아래 문구");
    return errors;
  }));
  await page.evaluate('CodexView.open(); CodexView.show("stormMage","ess")');
  const split = await page.evaluate(() => {
    const before = Settings.get('text');
    Settings.set('text', 1.3);
    const terms = document.querySelectorAll('#codex .ci-box b.kw, #codex .fx-value, #codex .ci-head span');
    // 굵은 키워드와 숫자는 같은 줄에서도 사각형이 둘이다. 세로로 겹치는지 확인한다.
    const cut = Array.from(terms).filter(el => {
      const boxes = Array.from(el.getClientRects());
      return boxes.length > 1 && boxes[boxes.length - 1].top >= boxes[0].bottom;
    }).map(el => el.textContent);
    Settings.set('text', before);
    return cut;
  });
  if (split.length) bad.push('큰 글자에서 갈라진 키워드와 수치 ' + split.join(', '));
  await see('마법 공격', '#codex .p2-pop [data-kw="마법 공격"]:visible', '강화');
  await see('마법 피해', '#codex .ci-text [data-kw="마법 피해"]:visible', '마력');
  if (await page.evaluate(() => Kw.get('마법 피해').desc.includes('물리'))) bad.push('마법 피해에 물리 설명이 남음');
  await page.click('#codex .p2-no');
  await page.evaluate('CodexView.show("hunter","ess")');
  const phys = '#codex .ci-text [data-kw="물리 피해"]:visible';
  await see('물리 피해', phys, '공격력');
  await see('물리 피해 다시 열기', phys, '공격력');
  if (!await page.evaluate(() => {
    const b = document.querySelector('#codex .ci-text [data-kw="물리 피해"]');
    return b?.parentElement.classList.contains('fx-value') && !document.querySelector('.explain-pop') &&
      TEXT.fx.dmg(5, GAME_CARDS.shieldCharge.fx[0]).startsWith('물리 피해 5') &&
      TEXT.fx.dmg(5, {}).startsWith('피해 5') && !TEXT.gear.drop('검', true).includes('정비');
  })) bad.push('피해 종류, 수치 묶음, 설명 닫기 또는 장비 보상 문구');
  await page.click('#codex .p2-no');
  await page.click('#codex .cx-close');
  // 탐색 화면에서는 이전 정찰 속성이 있어도 지형을 노출하지 않는다
  await page.evaluate('startNewRun(5); GAME_ESSENCES.devScout = { name: "정찰", grade: "common", trait: { name: "정찰", desc: "", terrainScout: 1 }, cards: [] }; Party.equipNew(run.party, run.party.members[0].key, "devScout");' +
    ' run.rooms[0].terrain = ["mud", "stench"]; MapBoard.sel = run.rooms[0].id; showMap()');
  if (await page.evaluate(() => !!document.querySelector('#map .mb-info [data-i^="terrain:"]') || /시취|진흙/.test(document.querySelector('#map .mb-info').textContent))) bad.push('전투 전 지형 노출');
  await see('식량', '#map .rb-food', '굶주려서'); await see('지도 조각', '#map .ex-gauge', '열쇠');
  await page.evaluate('Run.makePiece(run.rooms[0], "lock"); showMap()');
  await see('조각 방', '#map .mb-info .ex-see[data-i]', '열쇠', '!run.inNode');
  await page.evaluate('delete GAME_ESSENCES.devScout; run.party.members[0].essences = []');
  // 전투: 지형·서약·잿바람 띠, 적 상세의 키워드(뒤 창은 그대로), 더미의 카드
  await page.evaluate('startNewRun(5); var xb = { title: "점검", allies: Party.battleAllies(run.party), enemies: ["graveKeeper", "ashBride"].map(function (k) { return Run.scaled(k, 1, "boss"); }), terrain: ["dark"] }; BattleView.open(xb, 3); BattleView.st.turn = 29; BattleView.render()');
  await see('서약 띠', '.b2-vow', '어긴 대원'); await see('잿바람 띠', '.b2-limit', '방어막으로 막을 수 없다');
  await page.evaluate('BattleView.open(Object.assign({}, xb, { terrain: [], enemies: ["graveKeeper", "corpsePriest"].map(function (k) { return Run.scaled(k, 1, "battle"); }) }), 3); BattleView.showUnit(BattleView.st.enemies[1].uid)');
  const unit = await page.textContent('#battle2 .b2-pop');
  if (!unit.includes('다음 행동') || !unit.includes('방어막')) bad.push('적 상세에 다음 행동과 행동 효과가 없다: ' + unit.slice(0, 60));
  await see('적 상세의 키워드', '#battle2 .b2-pop b.kw[data-kw]', '', '!document.querySelector("#battle2 .b2-pop").hidden');
  await page.evaluate('BattleView.showPile("deck")');
  await see('더미의 카드', '.b2-prow', '비용', '!document.querySelector("#battle2 .b2-pop").hidden');
  await page.evaluate('BattleView.render()');
  await page.click('.b2-hand .b2-card >> nth=0');
  if (await page.$('.explain-pop')) bad.push('손패의 카드를 누르면 설명이 아니라 카드가 골라져야 한다');
  // 장비 효과 이름과 실제 카드 키워드는 같은 단어여도 구별한다.
  await page.evaluate(() => {
    BattleView.open({allies:[{key:'a',name:'시전자',gear:['boneStaff']}],enemies:[{key:'dummy'}]},3);
    const s = BattleView.st;
    s.hand = [{uid:s.nextUid++,id:'lifeDrain',owner:s.allies[0].uid}];
    BattleView.render();
    BattleView.showUnit(s.allies[0].uid);
  });
  const detail = '#battle2 .b2-pop';
  if (!(await page.textContent(detail)).includes('생명 흡수') || await page.$(detail+' [data-kw="흡수"]')) bad.push('장비 효과 이름에 흡수 설명이 붙었다');
  await see('지팡이 효과 본문',detail+' [data-kw="마법 피해"]','마력');
  await page.evaluate('BattleView.showCard(BattleView.st.hand[0].uid)');
  if (!(await page.textContent(detail)).includes('흡수 100%')) bad.push('생명 흡수 카드에 회복 비율이 없다');
  await see('카드의 흡수',detail+' [data-kw="흡수"]','자신의 체력');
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
