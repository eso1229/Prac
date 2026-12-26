// 폰 크기 화면 점검: node tests/screen.js [사진 폴더]
// 화면마다 ① 스크롤 없이 한 화면에 들어가는지 ② 오류(pageerror)가 없는지 확인하고 사진을 찍는다.
// 미리 설치된 Playwright·Chromium을 쓴다 (개발용, 게임에 포함되지 않는다).
'use strict';
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const OUT = process.argv[2] || path.join(__dirname, 'out');
const SIZES = process.argv[3] ? [process.argv[3].split('x').map(Number)] : [[360, 640], [360, 600]]; // 크기 하나만: node tests/screen.js 폴더 360x640 
const PART = process.argv[4]; // shots(사진만) | flows(누르는 흐름만) | explain(설명 창만) | 없으면 둘 다. 크기 2개 × 2부분을 동시에 돌리면 빠르다

const { SCREENS } = require('./screens'); // 사진을 찍을 화면 목록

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
  await courtCheck(page, w, h, bad);
  if (errors.length) bad.push('오류: ' + errors.join(' / '));
  console.log(`  ${bad.length ? '실패' : '통과'}  개발자 메뉴 ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
  await page.close();
  return bad.length ? 1 : 0;
}

// 5막 1단계. 실제 DEV 단추로 시작하고, 설명/예고/경고가 겹치지 않는지 확인한다.
async function courtCheck(page, w, h, bad) {
  const before = await page.evaluate(() => {
    BattleFx.instant = true;
    return JSON.stringify(localStorage);
  });
  const n = await page.evaluate(() => DEV.commands.filter(c => c.group === '5막 조합').length);
  if (n !== 15) bad.push('5막 조합 ' + n);
  if (!await page.evaluate(() => {
    const doll = CodexView.detail.enemy("waxDoll");
    return CodexView.cell.enemy("waxDoll").sub.includes("30%") && doll.lines[0].includes("30%") &&
      !doll.lines.includes(TEXT.codex.noActs) && COURT_ENEMIES.every(k => ENEMY_ART.has(k));
  })) bad.push('궁정 도감 그림 또는 밀랍 인형 체력');
  await page.click('#dev-btn');
  await page.click('.dev-cmd >> text=복도의 웃음');
  await page.waitForSelector('.court-acts');
  await page.evaluate(() => {
    const st = BattleView.st, j = st.enemies[1];
    Court.touch(st, [j]); Court.finish(st, { owner: st.allies[0].uid });
    st.soot = 2; Court.mark(st); BattleView.render();
  });
  const masked = await page.evaluate(() => {
    const st = BattleView.st, j = st.enemies[1];
    const visible = () => [BattleView.intentHtml(j), ...BattleView.intentLines(j)].join('');
    const first = j.intent, old = visible();
    j.intent = j.mask.find(it => it.act !== first.act);
    const same = visible() === old;
    j.intent = first;
    return same && new Set(st.allies.map(a => partyPortrait(a.name))).size === 4 &&
      document.querySelectorAll('.court-act').length === 2 &&
      document.querySelectorAll('.court-badge i').length === 1 &&
      document.querySelectorAll('.scorched').length === 2 &&
      document.querySelector('#battle2').dataset.scene === 'courtHall';
  });
  if (!masked) bad.push('거짓 예고, 위세 점, 그을음 또는 복도 배경');
  await page.screenshot({ path: path.join(OUT, `court-soot-${w}x${h}.png`) });
  await page.click('.court-badge');
  if (!(await page.locator('.explain-pop').innerText()).includes('위세')) bad.push('위세 설명');
  await page.click('.explain-pop .ess-close button');
  await page.click('.court-warning');
  if (!(await page.locator('.explain-pop').innerText()).includes('5%')) bad.push('그을음 설명');
  await page.click('.explain-pop .ess-close button');
  await page.evaluate(() => {
    const st = BattleView.st;
    BattleView.showCard(st.hand.find(c => Court.isMarked(st, c)).uid);
  });
  const marked = await page.locator('#battle2 .b2-pop').innerText();
  if (!marked.includes('이번 턴에 쓰지 않으면') || marked.includes('최대 체력의 5%')) bad.push('그을음 경고와 키워드 설명 중복');
  await page.click('#battle2 .b2-pop [data-kw="그을음"]');
  if (!(await page.locator('.explain-pop').innerText()).includes('최대 체력의 5%')) bad.push('그을린 카드 상세의 체력 경고');
  await page.click('.explain-pop .ess-close button');
  await page.click('#battle2 .b2-pop h3');
  for (const [name, label] of [['타는 장부', 'guard'], ['다시 서는 근위', 'kneel'], ['본뜬 얼굴', 'wax']]) {
    const err = await page.evaluate(name => {
      DEV.commands.find(c => c.label === name && c.group === '5막 조합').run();
      const st = BattleView.st;
      if (name === '다시 서는 근위') {
        for (const m of st.allies) { Court.touch(st, [st.enemies[0]]); Court.finish(st, { owner: m.uid }); }
      }
      if (name === '본뜬 얼굴') {
        Combat.damage(st, null, st.enemies[1], st.enemies[1].hp, 'phys', true);
        Combat.enemyAct(st, st.enemies[2]); Combat.chooseIntents(st);
      }
      BattleView.render();
      if (name === '타는 장부' && document.querySelectorAll('.court-block').length !== 2) return '근위 표시';
      if (name === '다시 서는 근위' && (!document.querySelector('.kneeling') || !document.querySelector('.b2-aim'))) return '무릎과 전령';
      if (name === '본뜬 얼굴' && !document.querySelector('[data-foe="waxDoll"]')) return '밀랍 인형';
      if (document.documentElement.scrollHeight > innerHeight) return '스크롤';
      for (const badge of document.querySelectorAll('.court-badge,.court-block')) {
        if (badge.getBoundingClientRect().bottom > badge.closest('.b2-slot').querySelector('.b2-name').getBoundingClientRect().top + 1) return '위세와 이름 겹침';
      }
    }, name);
    if (err) bad.push(name + ' ' + err);
    await page.evaluate(() => Promise.all([...document.querySelectorAll('#battle2 img')].map(img => img.decode())));
    await page.screenshot({ path: path.join(OUT, `court-${label}-${w}x${h}.png`) });
  }
  await courtEliteCheck(page, w, h, bad);
  await page.click('#dev-btn');
  for (const [i,key] of ['ashBride','heresyJudge','frostBroker','crownPriest'].entries())
    await page.locator('.king-past').nth(i).selectOption(key);
  await page.click('.king-preview .king-link >> nth=1');
  if (!(await page.locator('.explain-pop').innerText()).includes('몸을 담보로')) bad.push('두 번째 벌의 예고');
  await page.click('.explain-pop .ess-close button');
  await page.click('.dev-cmd >> text=왕과 싸우기');
  await page.waitForSelector('.king-bar');
  await page.click('.king-bar b');
  if (!(await page.locator('.explain-pop').innerText()).includes('푸는 법')) bad.push('왕의 벌 설명');
  await page.click('.explain-pop .ess-close button');
  for (let i=0;i<2;i++) { await page.click('.b2-end'); await page.waitForFunction(()=>!BattleFx.busy); }
  if (!await page.evaluate(() => {
    const st=BattleView.st, k=King.get(st).king, text=document.querySelector('.king-bar').innerText;
    return text.includes('고백') && text.includes('죄목') && k.step===3 &&
      k.past[3]==='crownPriest' && !st.hand.some(c=>c.sin && Court.isMarked(st,c)) &&
      document.querySelector('#battle2').dataset.scene==='throneHall' && document.documentElement.scrollHeight<=innerHeight;
  })) bad.push('고백의 서약 또는 죄목');
  await page.screenshot({path:path.join(OUT, `king-vow-${w}x${h}.png`)});
  const nextPhase = async () => {
    await page.click('#dev-btn');
    await page.click('.dev-cmd >> text=다음 페이즈 시험');
    await page.waitForFunction(()=>!BattleFx.busy);
  };
  await nextPhase();
  await page.click('.b2-end');
  await page.waitForSelector('.king-take');
  if (!await page.evaluate(() => {
    const bar=document.querySelector('.king-bar');
    return bar.innerText.includes('그릇') && bar.innerText.includes('행동력 −20') &&
      document.querySelector('img[src$="lateKing-stand.webp"]') && bar.scrollWidth<=bar.clientWidth+1;
  })) bad.push('왕의 거래 조건과 그릇');
  await page.screenshot({path:path.join(OUT, `king-offer-${w}x${h}.png`)});
  await page.click('.king-take');
  if (!(await page.locator('.king-bar').innerText()).includes('상환') || await page.isVisible('.king-take')) bad.push('거래 수락');
  await nextPhase();
  if (!await page.evaluate(() =>
    document.querySelector('img[src$="lateKing-crack.webp"]') &&
    document.querySelector('.king-bar').innerText.includes('+12%') &&
    !King.get(BattleView.st).king.due && document.documentElement.scrollHeight<=innerHeight
  )) bad.push('왕의 마지막 모습과 거래 정리');
  await page.screenshot({path:path.join(OUT, `king-final-${w}x${h}.png`)});
  if (await page.evaluate(() => JSON.stringify(localStorage)) !== before) bad.push('5막 시험 전투가 저장을 바꿈');
}

async function courtEliteCheck(page, w, h, bad) {
  const labels = await page.evaluate(() => DEV.commands.filter(c => c.group === '5막 엘리트').map(c => c.label));
  if (labels.length !== 6) bad.push('5막 엘리트 조합 ' + labels.length);
  for (const [i, label] of labels.entries()) {
    const err = await page.evaluate(async label => {
      const saved = DEV.seed;
      DEV.seed = 1;
      DEV.commands.find(c => c.group === '5막 엘리트' && c.label === label).run();
      DEV.seed = saved;
      const st = BattleView.st, key = st.enemies.find(e => GAME_ENEMIES[e.key].elite).key;
      if (key === 'redChancellor' && !document.querySelector('.court-chosen')) return '어명 대상';
      if (key === 'burningScribe') {
        for (const c of st.hand.slice(0,2)) CourtElite.collect(st,c);
        BattleView.render();
        if (document.querySelectorAll('.court-ashes span').length !== 3) return '주운 재';
      }
      if (key === 'throneSword') {
        for (let step = 1; step <= 3; step++) {
          if (step > 1) { Combat.endTurn(st); BattleView.render(); }
          if (document.querySelector('.court-steps')?.textContent !== TEXT.court.step(step)) return '걸음 ' + step;
        }
      }
      await Promise.all([...document.querySelectorAll('#battle2 img')].map(img => img.decode()));
      if (!document.querySelector('[data-foe="' + key + '"]')) return '적 그림';
      if (document.documentElement.scrollHeight > innerHeight || document.querySelector('#battle2').innerText.includes('NaN')) return '화면 크기 또는 수치';
      for (const mark of document.querySelectorAll('.court-chosen,.court-ashes,.court-steps')) {
        if (mark.getBoundingClientRect().bottom > mark.closest('.b2-slot').querySelector('.b2-name').getBoundingClientRect().top + 1) return '표시와 이름 겹침';
      }
    }, label);
    if (err) bad.push(label + ' ' + err);
    await page.screenshot({ path: path.join(OUT, `court-elite-${i}-${w}x${h}.png`) });
  }
}

// 새 전투 화면: 카드 탭 → 대상 탭으로 공격, 못 쓰는 카드 이유, 턴 종료
async function battle2Check(page, w, h) {
  const bad = [];
  const idle = () => page.waitForFunction(() => !BattleFx.busy, null, { timeout: 8000 });
  await page.evaluate('BattleFx.instant = false; BattleFx.speed = 2; BattleView.open(DEV_SETUPS.small, 3)');
  await idle();
  const inspectAlly = async () => {
    const snapshot = () => page.evaluate(() => JSON.stringify([BattleView.sel, BattleView.picks, BattleView.st.ap, BattleView.st.hand]));
    const before = await snapshot();
    await page.click('.b2-row.ally .b2-slot[data-pos="1"]');
    if (!await page.isVisible('#battle2 .b2-pop') || !await page.evaluate(() =>
      document.querySelector('.b2-pop h3').textContent.includes(BattleState.unitAt(BattleView.st, 'ally', 1).name))) {
      bad.push('카드 선택 중 대원 상세가 안 뜬다'); return;
    }
    await page.click('#battle2 .b2-pop h3');
    if (before !== await snapshot()) bad.push('상세를 닫으면 카드나 대상이 바뀐다');
  };
  const atk = await page.evaluate(() => { const c = BattleView.st.hand.find(c => c.id === 'basicAttack'); return c && c.uid; });
  if (!atk) bad.push('손패에 공격 카드가 없음 (시드 3)');
  else {
    const last = await page.evaluate(() => BattleState.living(BattleView.st, 'enemy').length); // 맨 뒤 칸의 적도 고를 수 있다 (2026-12-23)
    const hp0 = await page.evaluate(p => BattleState.unitAt(BattleView.st, 'enemy', p).hp, last);
    await page.click(`.b2-card[data-uid="${atk}"]`);
    if (await page.$$eval('.b2-slot.can', l => l.length) !== last || last < 3) bad.push('공격 대상(살아 있는 적 모두)이 빛나야 한다');
    await page.screenshot({ path: path.join(OUT, `battle2-select-${w}x${h}.png`) });
    await inspectAlly();
    await page.click(`.b2-row.enemy .b2-slot[data-pos="${last}"]`);
    if (!(await page.evaluate(() => BattleFx.busy))) bad.push('카드를 쓰면 연출이 재생돼야 한다');
    await idle();
    const hp1 = await page.evaluate(p => BattleState.unitAt(BattleView.st, 'enemy', p).hp, last);
    if (hp1 !== hp0 - 10) bad.push(`공격 뒤 체력 ${hp0} → ${hp1} (10 줄어야 한다)`);
  }
  await page.evaluate(() => {
    const st = BattleView.st;
    st.ap = 100;
    st.hand = [{ uid: 998, id: "basicDefense", owner: st.allies[0].uid }];
    BattleView.render();
  });
  await page.click('.b2-card[data-uid="998"]');
  await page.click('.b2-row.ally .b2-slot[data-pos="1"]');
  await idle();
  if (await page.isVisible('#battle2 .b2-pop') || !await page.evaluate(() =>
    !BattleView.st.hand.length && BattleState.unitAt(BattleView.st, 'ally', 1).shield > 0)) bad.push('방어 카드는 대원에게 바로 써야 한다');
  // 꽉 찬 손패에서도 사용 불가 카드를 고르고 대원을 살펴본 뒤 같은 칸으로 교체한다.
  const exchange = await page.evaluate(() => {
    BattleFx.instant = true;
    BattleView.open(DEV_SETUPS.small, 3);
    const s = BattleView.st;
    BattleState.draw(s, 5);
    s.ap = 0;
    s.hand[0].id = "kgRampart";
    BattleView.render();
    return {before:s.hand[0].uid, after:s.deck.at(-1).uid};
  });
  await page.click('.b2-hand .b2-card');
  if (!await page.isEnabled('.b2-redraw') || await page.$('.b2-slot.can') || await page.$('.b2-end.glow')) bad.push('행동력이 없어도 교체만 열려야 한다');
  await inspectAlly();
  if (await page.evaluate(() => {
    const r = document.querySelector('.b2-redraw').getBoundingClientRect();
    return r.right > innerWidth || r.bottom > innerHeight || !document.elementFromPoint(r.x+10,r.y+10).closest('.b2-redraw');
  })) bad.push('교체 버튼이 가렸다');
  await page.screenshot({path:path.join(OUT, `battle2-redraw-${w}x${h}.png`)});
  await page.click('.b2-redraw');
  if (!await page.evaluate(x => {
    const s = BattleView.st;
    return s.hand.length===10 && s.hand[0].uid===x.after && s.discard.at(-1).uid===x.before &&
      s.redrawLeft===0 && s.ap===0 && BattleView.sel===null && !document.querySelector('.b2-redraw');
  },exchange)) bad.push('교체 때 카드 위치·행동력·남은 횟수 오류');
  await page.click('.b2-hand .b2-card');
  if (await page.isEnabled('.b2-redraw')) bad.push('0회에도 교체 버튼이 열린다');
  await page.evaluate(() => {
    BattleView.open(DEV_SETUPS.small, 3);
    const s=BattleView.st;
    s.redrawLeft=2;
    BattleView.tapCard(s.hand[0].uid);
    const btn=document.querySelector('.b2-redraw');
    btn.click(); btn.click();
    BattleFx.instant=false;
  });
  if (!await page.evaluate(() => BattleView.st.redrawLeft===1)) bad.push('연속 입력으로 두 번 교체했다');
  // 2명 고르는 카드: 첫 탭에 번호, 두 번째 탭에 쓰임. 고르지 않는 카드: 미리보기 뒤 빛나는 칸을 탭
  await page.evaluate('BattleView.open(DEV_SETUPS.targets, 3); BattleView.st.ap = 100; BattleView.st.hand.push({ uid: 900, id: "devFan", owner: BattleView.st.allies[0].uid }, { uid: 901, id: "devCleave", owner: BattleView.st.allies[0].uid }); BattleView.render()');
  await idle();
  await page.click('.b2-card[data-uid="900"]');
  await page.click('.b2-row.enemy .b2-slot[data-pos="1"]');
  if (await page.$$eval('.b2-pick', l => l.length) !== 1) bad.push('고른 대상에 번호가 안 뜬다');
  if (await page.isEnabled('.b2-redraw')) bad.push('여러 대상 중 일부를 고른 뒤에도 교체 가능');
  await inspectAlly();
  await page.click('.b2-row.enemy .b2-slot[data-pos="4"]');
  await idle();
  const fan = await page.evaluate(() => BattleView.st.enemies.map(u => u.maxHp - u.hp));
  if (fan.join() !== '9,0,0,9') bad.push(`2명 공격 결과가 이상하다: ${fan}`);
  await page.click('.b2-card[data-uid="901"]');
  if ((await page.innerText('.b2-actions')).includes('빛나는 칸')) bad.push('선택한 카드에 탭 사용 안내가 남아 있다');
  if (await page.$$eval('.b2-preview', l => l.length) !== 2) bad.push('휩쓸기 미리보기가 1·2열 두 칸에 떠야 한다');
  await page.click('.b2-card[data-uid="901"]'); // 카드를 다시 누르면 쓰지 않고 내려놓는다
  if (!(await page.evaluate(() => BattleView.sel === null && BattleView.st.hand.some(c => c.uid === 901)))) bad.push('카드를 두 번 누르면 쓰이지 않고 내려놓아야 한다');
  await page.click('.b2-card[data-uid="901"]');
  if (await page.$$eval('.b2-slot.can', l => l.length) !== 2) bad.push('휩쓸기가 맞힐 1·2열 두 칸이 빛나야 한다');
  await inspectAlly();
  await page.click('.b2-slot.can');
  if (await page.evaluate(() => BattleView.st.hand.some(c => c.uid === 901))) bad.push('빛나는 칸을 눌러도 휩쓸기가 안 쓰인다');
  await idle();
  // 버리기 고르기 창: 카드 1장 고르고 확인 → 버림 더미로
  await page.evaluate('BattleView.st.ap = 100; BattleView.st.hand.push({ uid: 970, id: "devSift", owner: BattleView.st.allies[0].uid }); BattleView.render()');
  await page.click('.b2-card[data-uid="970"]');
  await page.click('.b2-slot.can');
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
  if (!pop.includes('빙결') || pop.includes('5스택')) bad.push('카드에는 빙결 효과만 표시해야 한다: ' + pop.slice(0, 40));
  await page.click('#battle2 .b2-pop .ci-text [data-kw="빙결"]');
  const freeze = await page.locator('.explain-pop').innerText();
  if (!freeze.includes('빙결') || !freeze.includes('5스택')) bad.push('빙결을 누르면 5스택 설명이 떠야 한다: ' + freeze.slice(0, 40));
  await page.click('.explain-pop .ess-close button');
  if (!await page.isVisible('#battle2 .b2-pop') || await page.isVisible('.explain-pop')) bad.push('키워드 창만 닫혀야 한다');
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
  if (!(await page.textContent('#map .ex-gauge')).includes('지도 조각 0 / 4')) bad.push('지도 조각 0 / 4가 보여야 한다');
  const rooms = await page.$$eval('#map .mb-room.go', l => l.length), dark = await page.$$eval('#map .mb-room.goal', l => l.length);
  if (rooms < 1 || dark !== 5) bad.push('지도에 갈 수 있는 방과 조각 4개·보스방이 보여야 한다 (' + rooms + ', ' + dark + ')');
  await page.click('#map .mb-room.goal.boss');
  if (await page.$('#mb-go') || !(await page.textContent('.mb-info')).includes('조각 4개')) bad.push('잠긴 보스방은 들어갈 수 없고 까닭이 보여야 한다');
  await page.evaluate('run.rooms.forEach(function (r) { r.terrain = []; }); run.party.members.forEach(function (m) { m.title = ""; })'); // 지형(지름길·미로·공동묘지)과 수식어(굶주린: 식량 +1)는 이 점검에서 뺀다
  await page.click('#map .mb-room.go >> nth=0');
  if (await page.evaluate(() => run.inNode) || !(await page.textContent('#mb-go')).includes('식량 -2')) bad.push('방을 누르면 설명과 [들어간다](식량)가 보여야 한다');
  await page.click('#mb-go');
  if (!(await page.isVisible('#battle2'))) bad.push('지도 칸을 누르면 새 전투가 열려야 한다');
  if (await page.evaluate(() => BattleView.st.allies.length) !== 2) bad.push('전투에 원정대 2명이 나와야 한다');
  if (await page.evaluate(() => run.food) !== 16) bad.push('첫 방에 들어가면 식량 18 → 16');
  if (!(await page.textContent('.b2-top .resbar')).includes('식량 16')) bad.push('전투 위쪽 바에 식량 16이 보여야 한다');
  if (!await page.evaluate(() => {
    function replay() {
      const s = BattleView.st;
      const before = s.hand.map(c=>c.id);
      if (!Piles.redraw(s, s.hand[0].uid)) return null;
      return JSON.stringify([before,s.hand,s.discard,s.deck,s.redrawLeft,run.food]);
    }
    const first = replay();
    if (!first || !loadRun()) return false;
    resumeRun();
    return first === replay() && run.food === 16;
  })) bad.push('이어하기로 전투를 다시 열면 같은 교체와 식량을 재현해야 한다');
  await page.evaluate('var s = BattleView.st; s.allies[0].hp = 61; s.enemies.forEach(function (e) { e.hp = 0; }); Combat.result(s); BattleView.render()');
  await page.click('.b2-close');
  await page.waitForSelector('#result .rchoice[data-id]', { state: 'visible', timeout: 3000 }).catch(() => bad.push('승리 뒤 정수 보상 창이 떠야 한다'));
  if (await page.evaluate(() => run.party.members[0].hp) !== 61) bad.push('전투 체력이 이어지지 않는다'); // 지도로 돌아가면 길 위의 일이 체력을 바꿀 수 있어 여기서 잰다
  if (!(await page.textContent('#result .rgold')).includes('골드 +45')) bad.push('보상 창에 골드 +45가 보여야 한다');
  await page.click('#result .rchoice[data-id] >> nth=0');
  if (await page.$$eval('#result .rchoice[data-m]', l => l.length) !== 3) bad.push('정수를 고르면 대원 2명 + 보유 칸 버튼이 떠야 한다');
  await page.click('#result .rchoice[data-m="inv"]');
  await page.click('#reward-ok');
  if (!(await page.isVisible('#map')) || await page.isVisible('#result')) bad.push('보상을 고르면 탐색 화면으로 돌아와야 한다');
  if (!(await page.$$eval('#map .mb-room.go', l => l.length)) || !(await page.isVisible('#mb-look'))) bad.push('방을 끝내면 다음 방과 [멀리 살펴보기]가 보여야 한다');
  if (await page.evaluate(() => run.done) !== 1) bad.push('방을 끝내면 끝낸 방 수가 올라야 한다');
  await page.evaluate('var lf = run.food'); if (await page.isEnabled('#mb-look')) { await page.click('#mb-look'); if (await page.evaluate(() => lf - run.food) !== 3) bad.push('[멀리 살펴보기]는 식량 3'); }
  if (await page.evaluate(() => run.party.inv.length) !== 1) bad.push('고른 정수가 보유 칸에 없다');
  if (!(await page.evaluate(() => hasSave()))) bad.push('방 사이에 저장이 없다');
  // 뒤쫓는 것: 따라잡히면 창이 뜨고, 정비한 뒤에도 다시 뜨고, [맞선다]로 싸운다
  await page.evaluate('var keepRun = Run.write(); Run.chaseNow(); showMap()');
  if (await page.isVisible('#chase-ready')) { await page.click('#chase-ready'); await page.evaluate('saveRun(); showMap()'); }
  if (!(await page.isVisible('#chase-go'))) bad.push('마주치면 [맞선다] 창이 떠야 한다');
  else { await page.click('#chase-go'); if (!(await page.evaluate('BattleView.st.enemies[0].key === CHASE_CONFIG.enemy && !document.getElementById("battle2").hidden'))) bad.push('[맞선다]를 누르면 추적자와 싸워야 한다'); }
  await page.evaluate('Run.read(keepRun); saveRun(); showMap()');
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

// 도감 (구현 60번): 시작 화면에서 열고, 탭 5개의 모든 항목을 눌러 글이 깨지지 않았는지 본다
async function codexCheck(page, w, h) {
  const bad = [];
  await page.evaluate('showTitle()');
  await page.click('.codex-btn');
  if (!(await page.isVisible('#codex')) || await page.isVisible('#title')) bad.push('[도감]을 누르면 도감 화면이 떠야 한다');
  for (const t of ['enemy', 'ess', 'event', 'relic', 'gear']) {
    await page.click(`#codex .p2-tab[data-tab="${t}"]`);
    bad.push(...await page.evaluate(() => {
      const out = [], pop = document.querySelector('#codex .p2-pop');
      const wrong = s => /undefined|NaN|null|function|\[object/.test(s);
      document.querySelectorAll('#codex .cx-cell').forEach(b => {
        if (wrong(b.innerHTML)) out.push('칸 글: ' + b.innerHTML);
        b.click();
        const x = pop.querySelector('.ci-box');
        if (pop.hidden || wrong(x.innerHTML)) out.push(b.dataset.key + ' 설명: ' + x.textContent.slice(0, 200));
        if (x.scrollWidth > x.clientWidth + 1) out.push(b.dataset.key + ' 설명이 옆으로 넘친다');
        // 기본·최대 강화·장비 카드 모두 키워드 풀이는 독립 창에서만 보여 준다.
        for (const card of x.querySelectorAll('.ci-card')) {
          const text = card.querySelector('.ci-text');
          if (!text || !card.querySelector('.ci-head') || card.querySelector('b[class^="kw-"]')) out.push(b.dataset.key + ' 카드 본문 또는 중복 풀이');
          else for (const k of Kw.find(text.innerHTML)) {
            if (!text.querySelector('[data-kw="' + k.name + '"]')) out.push(b.dataset.key + ' 누를 수 없는 ' + k.name);
          }
        }
        x.querySelector('.p2-no').click();
        if (!pop.hidden) out.push(b.dataset.key + ' [닫기]가 안 된다');
      });
      return out;
    }));
  }
  await page.click('#codex [data-tab="ess"]');
  await page.click('#codex [data-key="lantern"]');
  await page.click('#codex .cx-combo summary');
  await page.click('#codex .cx-combo [data-ref="porter"]');
  if (!(await page.textContent('#codex .ci-box h3')).includes('짐꾼')) bad.push('버리기 조합에서 짐꾼으로 연결');
  await page.click('#codex .cx-back');
  if (!await page.isVisible('#codex .cx-combo[open] [data-ref="porter"]')) bad.push('뒤로 가면 열었던 조합이 보여야 한다');
  await page.click('#codex .p2-no');
  await page.click('#codex [data-key="torchbearer"]');
  const card = page.locator('#codex .ci-card:visible').first();
  const effect = await card.innerText();
  if (!effect.includes('행동력 +15') || !effect.includes('행동력 +10') || effect.includes('전투마다 한 번')) bad.push('기름 붓기 고유 효과와 뽑힘 수치');
  for (const [word, desc] of [['일회용', '전투마다 한 번'], ['뽑힘', '카드 효과로 이 카드를 뽑으면']]) {
    await card.locator('[data-kw="' + word + '"]').click();
    if (!(await page.locator('.explain-pop').innerText()).includes(desc)) bad.push(word + ' 설명');
    await page.click('.explain-pop .ess-close button');
    if (!await card.isVisible() || (await card.innerText()) !== effect) bad.push(word + ' 설명을 닫은 뒤 카드가 바뀜');
  }
  await page.click('#codex .p2-no');
  await page.click('#codex .cx-close');
  if (!(await page.isVisible('#title'))) bad.push('도감을 닫으면 시작 화면으로 돌아와야 한다');
  console.log(`  ${bad.length ? '실패' : '통과'}  도감 ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
  return bad.length ? 1 : 0;
}

// 연출 다듬기 (구현 62번): 방어막 깨짐, 상태 아이콘, 발동 이름, 길게 눌러 빨리 감기, 승리. 끝나면 조각이 남지 않는다
async function fx2Check(page, w, h) {
  const bad = [];
  await page.evaluate('startNewRun(5); BattleFx.instant = true; BattleView.open({ title: "연출", allies: Party.battleAllies(run.party), enemies: Object.keys(GAME_ENEMIES).filter(function (k) { return !GAME_ENEMIES[k].boss && !GAME_ENEMIES[k].dev; }).slice(6, 8).map(function (k) { return Run.scaled(k, 1, "battle"); }), relics: ["rustyDrum"] }, 7)').catch(e => bad.push(e.message.slice(0, 200)));
  await page.evaluate(() => {
    const s = BattleView.st, a = s.allies[0], e = s.enemies[0];
    const k = Object.keys(GAME_EQUIPMENT).find(x => (GAME_EQUIPMENT[x].fx || {}).thorns);
    a.gear = [{ key: k, lv: 0 }]; e.shield = 20; BattleView.render();
    BattleFx.instant = false; BattleFx.speed = 1; BattleFx.actor = a.uid;
    BattleFx.play([{ type: 'gear_fx', unit: a.uid, fx: 'thorns' }, { type: 'relic', key: 'rustyDrum' }, { type: 'status', unit: e.uid, key: 'weak', from: 0, value: 2 },
      { type: 'damage', src: a.uid, unit: e.uid, blocked: 20, hp: 9, amount: 29, left: e.hp - 9, shield: 0, kind: 'phys' }, { type: 'shuffle', count: 6 },
      { type: 'enemy_act', unit: e.uid, name: '시험', kind: 'attack' }, { type: 'enemy_act', unit: e.uid, name: '시험', kind: 'attack' }, { type: 'enemy_act', unit: e.uid, name: '시험', kind: 'attack' }], () => BattleView.render());
  });
  const see = await page.evaluate(() => ({ t: [...document.querySelectorAll('#battle2 .b2-float')].map(x => x.textContent), shard: document.querySelectorAll('.b2-bit.shard').length, chip: !!document.querySelector('.b2-row.enemy .b2-st[data-k="weak"]'), sh: document.querySelectorAll('.b2-row.enemy .shielded').length }));
  if (!see.t.some(x => /가시|갑옷/.test(x)) || !see.t.includes('녹슨 북')) bad.push('발동한 장비·유물 이름이 떠야 한다: ' + see.t.join(', '));
  if (!see.shard || see.sh) bad.push('방어막이 다 깨지면 조각이 흩어지고 테두리가 없어져야 한다');
  if (!see.chip) bad.push('건 상태 아이콘이 바로 붙어야 한다');
  await page.mouse.move(w / 2, h * 0.6); await page.mouse.down(); await page.waitForTimeout(330);
  if (!(await page.evaluate('BattleFx.hold')) || !(await page.isVisible('.b2-ff'))) bad.push('연출 중에 길게 누르면 빨리 감기');
  await page.mouse.up();
  if (await page.evaluate('BattleFx.hold')) bad.push('손을 떼면 보통 속도');
  await page.waitForFunction(() => !BattleFx.busy, null, { timeout: 8000 });
  await page.evaluate(() => { BattleView.st.enemies.forEach(e => { e.hp = 0; }); Combat.result(BattleView.st); BattleView.refresh(); });
  if (!(await page.isVisible('.b2-banner.win'))) bad.push('이기면 "승리"가 지나가야 한다');
  await page.waitForSelector('.b2-result', { timeout: 5000 }).catch(() => bad.push('승리 연출 뒤 결과 창'));
  await page.waitForTimeout(1300);
  const left = await page.evaluate(() => document.querySelectorAll('.b2-bit, .b2-dim, .b2-fly, .b2-back, .b2-float').length);
  if (left) bad.push('연출이 끝났는데 조각이 남아 있다: ' + left);
  await page.evaluate('BattleFx.instant = true');
  console.log(`  ${bad.length ? '실패' : '통과'}  연출 다듬기 ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
  return bad.length ? 1 : 0;
}

// 설정·저장 표시·첫 전투 안내·이벤트 글 (구현 63번)
async function settingsCheck(page, w, h) {
  const bad = [];
  await page.evaluate('BattleFx.instant = false; showTitle()');
  // 설정: 고른 값이 저장되고 적용된다
  await page.click('.title-set');
  await page.click('.set-opt[data-k="speed"][data-i="2"]'); await page.click('.set-opt[data-k="shake"][data-i="1"]'); await page.click('.set-opt[data-k="text"][data-i="2"]');
  await page.screenshot({ path: path.join(OUT, `settings-big-${w}x${h}.png`) });
  const s = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem(Settings.KEY)); Settings.data = { speed: 1, shake: true, text: 1, tips: false }; Settings.load(); BattleFx.init(); return [d.speed, d.shake, d.text, Settings.get('speed'), Settings.get('shake'), BattleFx.speed]; });
  if (JSON.stringify(s) !== JSON.stringify([3, false, 1.3, 3, false, 3])) bad.push('설정 저장: ' + JSON.stringify(s));
  // 글자를 가장 크게 해도 창이 화면을 넘지 않는다
  const over = async name => { const r = await page.evaluate(() => [...document.querySelectorAll('.popup, .p2-pbox, .b2-pbox')].filter(x => x.offsetParent || x.getClientRects().length).map(x => x.getBoundingClientRect()).filter(r => r.width && (r.left < -1 || r.right > window.innerWidth + 1 || r.top < -1 || r.bottom > window.innerHeight + 1)).length); if (r) bad.push(name + ' 창이 화면을 넘는다 (글자 더 크게)'); };
  await over('설정');
  await page.click('#set-close');
  if (await page.$('#settings-pop')) bad.push('설정 [닫기]');
  // 저장 표시, 첫 전투 안내
  await page.evaluate('clearSave(); showTitle()'); // 앞 점검의 원정이 남아 있으면 먼저 묻는다
  await page.click('text=새 원정');
  if (!(await page.waitForSelector('#save-mark', { timeout: 1000 }).catch(() => null))) bad.push('탐색 화면에서 저장하면 저장 표시가 떠야 한다');
  await page.click('#map .set-btn');
  if (!(await page.isVisible('#settings-pop'))) bad.push('탐색 화면의 [설정]');
  // 설정의 [도감]은 닫으면 탐색으로, [처음 화면으로]는 원정이 남는다. [새 원정]은 하던 원정이 있으면 먼저 묻는다
  await page.evaluate('Settings.data.text = 1.3; Settings.apply(); Settings.open()'); await over('원정 중 설정');
  await page.evaluate('Settings.data.text = 1; Settings.apply(); Settings.open()');
  await page.click('#set-codex'); await page.click('.cx-close');
  if (!(await page.isVisible('#map'))) bad.push('탐색에서 연 도감을 닫으면 탐색으로');
  const seedOf = () => page.evaluate(() => JSON.stringify([run.seed, run.done, run.food]));
  const was = await seedOf();
  await page.click('#map .set-btn'); await page.click('#set-title');
  await page.click('#title button >> text=새 원정');
  if (!(await page.isVisible('#ask-new-ok'))) bad.push('하던 원정이 있으면 [새 원정]이 먼저 물어야 한다'); else { await over('새 원정 확인'); await page.click('#ask-new-no'); }
  await page.click('#title button >> text=이어하기');
  if (!(await page.isVisible('#map')) || (await seedOf()) !== was) bad.push('[처음 화면으로] 뒤 [이어하기]로 그대로 돌아와야 한다');
  await page.click('#map .set-btn'); await page.click('#set-title'); await page.click('#title button >> text=새 원정'); await page.click('#ask-new-ok');
  if (!(await page.isVisible('#map')) || (await seedOf()) === was) bad.push('[지우고 새로 시작]은 새 원정');
  await page.click('#map .mb-room.go >> nth=0'); await page.click('#mb-go');
  for (let i = 1; i <= 3; i++) {
    const t = await page.waitForSelector('#tips', { timeout: 6000 }).catch(() => null);
    if (!t || !(await page.textContent('.tip-box')).startsWith(i + '/3')) { bad.push('첫 전투 안내 ' + i); break; }
    const out = await page.evaluate(() => { const r = document.querySelector('.tip-box').getBoundingClientRect(); return r.top < 0 || r.bottom > window.innerHeight; });
    if (out) bad.push('안내 상자가 화면을 넘는다 ' + i);
    await page.screenshot({ path: path.join(OUT, `tips${i}-${w}x${h}.png`) });
    await page.mouse.click(w / 2, h / 2);
  }
  if (await page.$('#tips') || !(await page.evaluate('Settings.get("tips")'))) bad.push('안내를 다 보면 사라지고 다시 뜨지 않아야 한다');
  await page.click('.b2-hand .b2-card'); await page.click('.b2-cinfo'); await over('카드 설명');
  // 비용 부족과 대원을 고를 때도 현재 보유량을 보여 준다.
  const funds = await page.evaluate(() => {
    const errors = [];
    for (const [key, index, gold, food] of [['bloodAltar',1,59,0],['starvingPilgrims',0,0,7]]) {
      startNewRun(6);
      Run.enter(Run.addRoom("event",true).id);
      run.gold=gold; run.food=food;
      showMap(); showEvent(key);
      document.querySelector('#result .ev-reveal')?.click();
      const hasFunds = () => document.querySelector('.ev-funds .rb-gold')?.textContent === '골드 '+gold &&
        document.querySelector('.ev-funds .rb-food')?.textContent === '식량 '+food;
      const b = document.querySelector('[data-ev="'+index+'"]');
      if (!hasFunds() || b.disabled !== (gold === 59)) errors.push(key+' 비용과 보유량');
      if (!b.disabled) {
        b.click();
        if (!hasFunds() || !document.querySelector('#result [data-m]') || run.food !== food) errors.push(key+' 지불 전');
      }
    }
    return errors;
  });
  bad.push(...funds);
  // 이벤트 글: 한 줄씩, 누르면 바로 전부 (그 탭은 선택지를 고르지 않는다)
  await page.evaluate('Settings.set("speed", 1); startNewRun(5); run.gold = 200; Party.equipNew(run.party, run.party.members[0].key, "giant"); var r = Run.addRoom("event", true); run.rooms.push({ id: r.id }); Run.enter(r.id); showMap(); showEvent("pyre")').catch(e => bad.push(e.message.slice(0, 200)));
  await over('이벤트');
  if (!(await page.$('.ev-reveal'))) bad.push('이벤트 글이 한 줄씩 나타나야 한다');
  await page.click('#result .rchoice >> nth=0', { force: true });
  if (await page.$('.ev-reveal') || await page.$('#ev-pick-ok')) bad.push('나타나는 중에 누르면 글만 모두 보여야 한다');
  // 정수를 태우는 선택은 고른 뒤 확인해야 사라진다 (U71)
  await page.click('#result .rchoice >> nth=0');
  await page.click('#result .rchoice[data-ref]');
  if (await page.evaluate('run.party.members[0].essences.length') !== 1) bad.push('확인하기 전에 정수가 사라지면 안 된다');
  await over('정수 고르기');
  await page.screenshot({ path: path.join(OUT, `event-confirm-${w}x${h}.png`) });
  await page.click('#ev-pick-ok');
  if (await page.evaluate('run.party.members[0].essences.length') !== 0) bad.push('[확인]을 누르면 정수가 사라져야 한다');
  await page.evaluate('Settings.data.text = 1; Settings.set("shake", true); BattleFx.instant = true');
  console.log(`  ${bad.length ? '실패' : '통과'}  설정·안내·이벤트 글 ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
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
  await page.evaluate('startNewRun(5); var b = Run.addRoom("boss", true); Run.enter(b.id); BattleView.open(Run.battleSetup(b.id), 3, onBattleEnd, settleBattle)');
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
  // 거신의 부위 (3막): 단추로 고르고, 카드를 들고 누르면 그 부위를 바로 친다
  await page.evaluate('BattleView.open({ allies: DEV_SETUPS.ess1.allies.slice(0, 2), enemies: [{ key: "frozenColossus" }] }, 3); var s = BattleView.st; s.hand = [{ uid: 770, id: "basicAttack", owner: s.allies[0].uid }]; Events.take(s); BattleView.render()');
  await page.click('.b2-part[data-part="right"]');
  if (await page.evaluate(() => BattleView.st.enemies[0].aim) !== 'right' || !(await page.$('.b2-part.on[data-part="right"]'))) bad.push('부위 단추로 때릴 부위를 고를 수 있어야 한다');
  await page.click('.b2-card[data-uid="770"]');
  await page.click('.b2-part[data-part="heart"]');
  await page.waitForTimeout(100);
  const pt = await page.evaluate(() => BattleView.st.enemies[0].parts);
  if (JSON.stringify(pt) !== '{"left":3,"right":3,"heart":2}') bad.push('카드를 들고 심장을 누르면 심장이 1겹 깨져야 한다: ' + JSON.stringify(pt));
  // 거래 (3막 서리 계약자): [받는다]를 누르면 바로 얻고 갚을 날이 적힌다
  await page.evaluate('BattleView.open({ allies: DEV_SETUPS.ess1.allies.slice(0, 2), enemies: [{ key: "frostBroker" }] }, 3); var s = BattleView.st; s.ap = 40; s.enemies[0].pact.offer = { key: "fire", mul: 1 }; Events.take(s); BattleView.render()');
  await page.click('.b2-take');
  await page.waitForTimeout(100);
  if (await page.evaluate(() => BattleView.st.ap) !== 70 || await page.$('.b2-take') || !(await page.textContent('.b2-pact')).includes('불 2턴 뒤')) bad.push('거래를 받으면 행동력 +30, 단추가 사라지고 갚을 날이 보여야 한다');
  // 서약: 어기는 카드에 "위반" 표시, 쓰면 서약 띠가 붉어지고 그 대원이 피해
  await page.evaluate('BattleView.open({ allies: DEV_SETUPS.ess1.allies.slice(0, 2), enemies: GAME_ENEMIES.ashBride.lineup.map(function (k) { return { key: k }; }) }, 3); var s = BattleView.st, b = s.enemies[1];' +
    ' b.vows = ["silence"]; b.vowTurn = { attack: 0, cost: 0, broke: 0 }; s.ap = 100; s.hand = [{ uid: 760, id: "keeperCry", owner: s.allies[0].uid }, { uid: 761, id: "shieldUp", owner: s.allies[0].uid }]; BattleView.render()');
  if (!(await page.textContent('.b2-vow')).includes('침묵')) bad.push('서약 띠가 없다');
  if (await page.$$eval('.b2-cvow', l => l.length) !== 1) bad.push('스킬 카드 1장에만 위반 표시가 있어야 한다');
  await page.click('.b2-card[data-uid="760"]');
  await page.click('.b2-slot.can');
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
  await page.click('.b2-slot.can');
  await page.waitForTimeout(100);
  await page.click('.b2-card[data-uid="732"]');
  const toast = await page.textContent('.b2-toast');
  if (!toast.includes('숨을 고르는')) bad.push('숨 고르기 뒤 같은 대원 카드를 누르면 이유가 떠야 한다: ' + toast);
  console.log(`  ${bad.length ? '실패' : '통과'}  1막 정수 (저주 옮기기·숨 고르기) ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
  return bad.length ? 1 : 0;
}

// 보상 창: 대원에게 바로 장착(미리보기·확인), 엘리트 보상의 정수 제거
// 손패의 카드 글이 잘리거나 대상 글과 겹치지 않는다: 모든 카드를 기본 스탯과 높은 스탯으로 하나씩 그려 본다
async function cardFitCheck(page, w, h) {
  const bad = await page.evaluate(() => {
    const out = [];
    BattleView.open(DEV_SETUPS.relic1, 3);
    [0, 45].forEach(function (stat) {
      const a = BattleView.st.allies[0];
      if (stat) { a.atk = a.def = a.mag = stat; a.hp = a.maxHp = 240; }
      Object.keys(GAME_CARDS).forEach(function (k) {
        if (k.slice(0, 3) === 'dev') return;
        BattleView.st.hand = [{ uid: 900, id: k, owner: a.uid }];
        BattleView.render();
        const c = document.querySelector('.b2-hand .b2-card'), e = c.querySelector('.b2-ctext'), t = c.querySelector('.b2-ctarget'), r = document.createRange();
        r.selectNodeContents(e);
        const end = t.textContent.trim() ? t.getBoundingClientRect().top : c.querySelector('.b2-owner').getBoundingClientRect().top;
        if (e.scrollHeight > e.clientHeight + 1 || r.getBoundingClientRect().bottom > end + 1) out.push('카드 글이 넘친다: ' + GAME_CARDS[k].name + ' · ' + e.textContent);
      });
    });
    return out;
  });
  console.log(`  ${bad.length ? '실패' : '통과'}  카드 글 넘침 (모든 카드) ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
  return bad.length ? 1 : 0;
}

async function rewardCheck(page, w, h) {
  const bad = [];
  await page.evaluate('startNewRun(4); run.pendingReward = { gold: 100, loot: 0, choices: ["executioner", "hunter", "cook"], remove: true }; showMap(); showReward()');
  // [카드 보기]: 고르기 전에 특성·카드 설명이 뜨고, 닫으면 보상 창이 그대로 있다
  await page.click('.ess-see[data-see="hunter"]');
  const see = await page.evaluate(() => { const e = document.querySelector('#ess-pop .popup'), r = e.getBoundingClientRect(), d = GAME_ESSENCES.hunter; return { t: e.textContent, cards: e.querySelectorAll('.ci-card').length, need: d.cards.length, trait: d.trait.name, out: r.top < 0 || r.bottom > innerHeight, btn: document.querySelector('.ess-see').getBoundingClientRect().height }; });
  if (see.cards !== see.need || !see.t.includes(see.trait)) bad.push('[카드 보기]에 특성과 카드 설명이 모두 있어야 한다: ' + see.t);
  if (see.out) bad.push('[카드 보기] 창이 화면을 넘는다');
  if (see.btn < 44) bad.push('[카드 보기] 단추가 너무 작다: ' + see.btn);
  await page.click('#ess-pop .ess-close .rchoice');
  if (await page.evaluate(() => !!document.getElementById('ess-pop') || !document.querySelector('#result .rchoice[data-id="hunter"]'))) bad.push('카드 창을 닫으면 보상 고르기로 돌아와야 한다');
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
  await page.click('#reward-skip'); // 넘기기는 한 번 묻는다. 돌아가면 보상이 그대로 있다
  if (!(await page.evaluate(() => !!run.pendingReward && !!document.getElementById('reward-skip-ok')))) bad.push('넘기기를 누르면 확인 창이 떠야 한다');
  await page.click('#reward-back');
  await page.click('#reward-remove');
  await page.click('#result .rchoice[data-rm] >> nth=0');
  await page.screenshot({ path: path.join(OUT, `run-reward-remove-${w}x${h}.png`) });
  await page.click('#reward-ok');
  if (await page.evaluate(() => run.party.members[0].essences.length) !== 0 || await page.isVisible('#result')) bad.push('제거하면 정수가 빠지고 창이 닫혀야 한다');
  console.log(`  ${bad.length ? '실패' : '통과'}  보상 창 (바로 장착·중복 막기·제거) ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
  return bad.length ? 1 : 0;
}

// 식량 예상은 저장을 바꾸지 않고 실제 영입·구매 결과와 일치해야 한다.
async function foodCheck(page, w, h) {
  const bad = await page.evaluate(() => {
    const errors = [];
    startNewRun(5); run.gold = 600; run.act = 2; run.food = 14; Run.arriveTown(1); showTown();
    for (const staff of [false, true]) for (const hungry of [false, true]) {
      run.party.members.length = 1;
      run.party.members[0].title = "";
      run.relics = staff ? ["walkerStaff"] : [];
      run.tavern.offers[0].title = hungry ? EPITHETS.starving.name : "";
      const save = Run.write(), before = Run.eatNeed();
      showTavern();
      const hint = document.querySelector(".food-hire").textContent;
      if (Run.write() !== save) errors.push("영입 예상이 원정을 변경함");
      Run.hire(0);
      const after = Run.eatNeed();
      if (!hint.includes(before + " → " + after) || !hint.includes(Math.ceil(14 / before) + " → " + Math.ceil(14 / after) + "방")) errors.push("영입 예상 " + hint);
      Run.read(save);
    }
    run.relics = []; run.party.members[0].title = EPITHETS.starving.name;
    for (const n of [0, 1, 2, 3, 14]) {
      run.food = n; showDepart();
      const hint = document.querySelector(".food-depart").textContent;
      if (!hint.includes(TEXT.foodPreview.first(Math.ceil(n / Run.eatNeed()) + 1, ECONOMY.hunger))) errors.push("첫 굶주림 " + hint);
    }
    for (const [town, food, gold, amounts] of [[true, 14, 12, "1,2"], [true, 58, 100, "1,2"], [true, 14, 50, "1,5,10"], [true, 60, 50, ""], [true, 1, 4, ""], [false, 24, 22, "1,3"]]) {
      startNewRun(6);
      if (town) { run.act = 2; Run.arriveTown(1); showTown(); }
      else startNode(Run.addRoom("shop", true).id);
      run.food = food; run.gold = gold; showShop();
      const buttons = [...document.querySelectorAll("#result [data-food]")];
      if (buttons.map(b => b.dataset.food).join() !== amounts) errors.push("구매 수량 " + amounts);
      if (!amounts) {
        if (!document.querySelector(".food-none")) errors.push("구매 불가 설명");
        continue;
      }
      const btn = buttons[buttons.length - 1], k = Number(btn.dataset.food), price = k * Run.foodPrice();
      if (!btn.textContent.includes(price + "골드")) errors.push("표시 가격");
      btn.click();
      if (run.food !== food + k || run.gold !== gold - price) errors.push("실제 구매량 또는 가격");
    }
    return errors;
  });
  console.log(`  ${bad.length ? '실패' : '통과'}  식량 예상과 구매 한도 ${w}×${h} ${bad.join(', ')}`);
  return bad.length ? 1 : 0;
}

// 방랑 상인: 식량 사기 → 위쪽 바 갱신, 정수 사서 장착, 떠나면 탐색 화면
async function shopCheck(page, w, h) {
  const bad = [];
  // 구매와 상세 화면 왕복 뒤 같은 목록 위치로 돌아오는지 확인한다.
  const positions = await page.evaluate(() => {
    const errors = [];
    for (const town of [false,true]) {
      startNewRun(6);
      if (town) { run.act=2; Run.arriveTown(1); showTown(); }
      else startNode(Run.addRoom("shop",true).id);
      run.gold=2000; run.food=8; showShop();
      const list = () => document.querySelector('#result .popup.shop');
      for (const sel of ['[data-food="5"]','[data-gbuy="0"]','[data-buy="2"]','#shop-refresh']) {
        const el = list().querySelector(sel);
        if (!el || el.disabled) throw Error('상점 상품 없음 ' + sel);
        list().scrollTop = Math.max(30, el.offsetTop - list().clientHeight / 2);
        const y = list().scrollTop;
        if (y <= 0) throw Error("상점 준비 " + sel);
        el.click();
        if (sel.includes('data-buy')) {
          list().querySelector('[data-m="inv"]').click();
          list().querySelector('#reward-ok').click();
        }
        if (Math.abs(list().scrollTop - Math.min(y,list().scrollHeight-list().clientHeight)) > 2)
          errors.push((town ? '마을' : '방랑') + ' 스크롤 ' + sel);
      }
    }
    return errors;
  });
  bad.push(...positions);
  await page.evaluate('startNewRun(6); run.gold = 300; var r = Run.addRoom("shop", true); startNode(r.id)');
  if (!await page.evaluate(() => {
    const msg = document.querySelector('#result .ex-line'), range = document.createRange();
    range.selectNodeContents(msg.firstChild);
    return msg.querySelector('br') && range.getClientRects().length === 1;
  })) bad.push('상인의 첫 문장이 한 줄에 들어가야 한다');
  if (!await page.evaluate(() => Run.shop().stock.every((it, i) => {
    const b = document.querySelector('.ess-offer[data-buy="' + i + '"]');
    const price = b?.querySelector('.offer-meta strong.shop-price'), see = b?.nextElementSibling;
    return price && see?.matches('.ess-see') && Math.abs(see.offsetHeight - b.offsetHeight) <= 1 &&
      price.getBoundingClientRect().left - b.querySelector('.rkind').getBoundingClientRect().right <= 12 &&
      !b.querySelector('.offer-trait') &&
      b.querySelector('.rkind').textContent === TEXT.run.common + ' · ' + TEXT.grade[GAME_ESSENCES[it.key].grade] &&
      price.textContent === TEXT.run.shop.price(it.price);
  }))) bad.push('상점 정수의 종류, 등급, 가격');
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
  await page.evaluate('run.gold = 900; showShop()');
  await page.click('#shop-relic'); await page.click('#shop-key'); await page.click('#shop-refresh');
  const got = await page.evaluate(() => [run.relics.length, run.keys, run.gold === 900 - Run.shop().relic.price - 60 - 20]);
  if (JSON.stringify(got) !== '[1,1,true]' || !(await page.isDisabled('#shop-relic')) || !(await page.isDisabled('#shop-key'))) bad.push('유물·열쇠를 사고 진열을 새로고침해야 한다 ' + got);
  await page.click('#shop-leave');
  if (await page.isVisible('#result') || !(await page.isVisible('#mb-look'))) bad.push('떠나면 창이 닫히고 지도가 보여야 한다');
  console.log(`  ${bad.length ? '실패' : '통과'}  방랑 상인 (식량·정수 사기·떠나기) ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
  return bad.length ? 1 : 0;
}

// 장비 (구현 36번): 정비 → [장비] 탭, 보유 장비를 누르고 대원을 누르면 착용(체력 +), 착용 장비 → [벗기], 상인에서 팔면 골드가 는다
async function gearCheck(page, w, h) {
  const bad = [];
  await page.evaluate('startNewRun(6); run.gold = 0; Gear.gain(run.party, "devMail"); Gear.gain(run.party, "devSword"); openParty(); PartyView.tab = "ess"; PartyView.render()');
  await page.click('.p2-tab[data-tab="gear"]');
  const m0 = await page.evaluate(() => run.party.members[0].key);
  await page.click('.p2-chip[data-gi="0"]');
  await page.click(`.p2-member[data-key="${m0}"]`);
  const r = await page.evaluate(() => [run.party.members[0].gear.body && run.party.members[0].gear.body.key, run.party.members[0].maxHp, run.party.gear.length]);
  if (r[0] !== 'devMail' || r[1] !== 160 || r[2] !== 1) bad.push('사슬옷을 누르고 대원을 누르면 착용, 최대 체력 160: ' + JSON.stringify(r));
  if (!(await page.textContent(`.p2-member[data-key="${m0}"] .p2-hp`)).includes('160/160')) bad.push('대원 줄에 체력 160/160이 보여야 한다');
  await page.click(`.p2-chip[data-m="${m0}"][data-slot="body"]`);
  await page.click('.g2-unequip');
  if (await page.evaluate(() => run.party.gear.length) !== 2) bad.push('[벗기]를 누르면 보유 칸으로 돌아와야 한다');
  await page.click('.p2-close');
  await page.evaluate('var r = Run.addRoom("shop", true); startNode(r.id)');
  await page.click('#shop-sell');
  await page.click('.rchoice[data-sell="0"]'); // 벗은 사슬옷은 맨 뒤로 가서 0번이 검
  await page.click('#reward-ok');
  const s = await page.evaluate(() => [run.gold, run.party.gear.length]);
  if (s[0] !== 8 || s[1] !== 1) bad.push('시험용 검(40)을 팔면 골드 +8, 보유 1: ' + JSON.stringify(s));
  if (!(await page.textContent('#map .resbar')).includes('골드 8')) bad.push('위쪽 바 골드가 8이 되어야 한다');
  console.log(`  ${bad.length ? '실패' : '통과'}  장비 (착용·벗기·팔기) ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
  return bad.length ? 1 : 0;
}

// 흔들기 뒤 정수리 치기: 줄어든 비용(20)과 원래 값(30)이 함께 보인다 (구현 32번, U31)
async function costCheck(page, w, h) {
  const bad = [];
  await page.evaluate('BattleView.open(DEV_SETUPS.rare1, 3); var s = BattleView.st, A = s.allies[0]; s.ap = 100; s.hand = [{ uid: 880, id: "rattle", owner: A.uid }, { uid: 881, id: "crownStrike", owner: A.uid }]; BattleView.render()');
  if ((await page.textContent('.b2-card[data-uid="881"] .b2-cost')).trim() !== '30') bad.push('처음 정수리 치기 비용은 30');
  await page.evaluate('Combat.play(BattleView.st, 880, [BattleView.st.enemies[0].uid]); BattleView.refresh()');
  await page.waitForTimeout(100);
  const t = await page.textContent('.b2-card[data-uid="881"] .b2-cost');
  if (t !== '2030' || !(await page.$('.b2-card[data-uid="881"] .b2-cost.down s'))) bad.push('흔들기 뒤 비용 20 (원래 30 취소선)이 보여야 한다: ' + t);
  console.log(`  ${bad.length ? '실패' : '통과'}  비용 줄이기 표시 ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
  return bad.length ? 1 : 0;
}

// 희귀 2차 (구현 33번): 물약 조제 → 비용 0 임시 물약, 날 갈기 → 떠오르는 글과 강화된 카드 숫자, 명상 → 턴이 바로 넘어간다
async function rare2Check(page, w, h) {
  const bad = [];
  await page.evaluate('BattleView.open(DEV_SETUPS.rare2, 3); var s = BattleView.st, P = s.allies; s.ap = 100; s.deck = []; s.hand = [{ uid: 930, id: "brewPotion", owner: P[2].uid }, { uid: 931, id: "honeBlade", owner: P[1].uid }, { uid: 932, id: "basicAttack", owner: P[0].uid }, { uid: 933, id: "meditate", owner: P[2].uid }]; BattleView.render()');
  await page.click('.b2-card[data-uid="930"]'); await page.click('.b2-slot.can');
  await page.waitForTimeout(200);
  const pot = await page.$$eval('.b2-hand .b2-card.temp .b2-cost', l => l.map(e => e.textContent));
  if (pot.length !== 1 || pot[0] !== '010') bad.push('물약 조제 뒤 임시 물약 1장이 비용 0(원래 10 취소선)으로 보여야 한다: ' + JSON.stringify(pot));
  await page.click('.b2-card[data-uid="931"]');
  await page.click('.b2-slot[data-uid="' + await page.evaluate(() => BattleView.st.allies[0].uid) + '"]').catch(() => bad.push('날 갈기 대상(가렌)을 누를 수 없다'));
  await page.waitForTimeout(200);
  if (!(await page.innerHTML('.b2-card[data-uid="932"] .b2-ctext')).includes('class="up">15')) bad.push('날 갈기 뒤 가렌의 공격 카드가 피해 15(초록)로 보여야 한다');
  const t0 = await page.evaluate(() => BattleView.st.turn);
  await page.click('.b2-card[data-uid="933"]'); await page.click('.b2-slot.can');
  await page.waitForTimeout(300);
  if (await page.evaluate(() => BattleView.st.turn) !== t0 + 1) bad.push('명상을 쓰면 턴이 바로 넘어가야 한다');
  console.log(`  ${bad.length ? '실패' : '통과'}  희귀 2차 (물약·날 갈기·명상) ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
  return bad.length ? 1 : 0;
}

// 에픽 1차 (구현 34번): 기록관 → 턴을 끝내면 보존할 카드 고르기 창, 고르면 턴이 넘어가고 그 카드가 남는다. 명령 → 고른 카드 비용 0
async function epic1Check(page, w, h) {
  const bad = [];
  await page.evaluate('BattleView.open(DEV_SETUPS.epic1, 3); var s = BattleView.st, P = s.allies; s.ap = 100; s.deck = [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return { uid: 1010 + i, id: "basicAttack", owner: P[0].uid }; }); s.hand = [{ uid: 1001, id: "command", owner: P[1].uid }, { uid: 1002, id: "judgment", owner: P[3].uid }, { uid: 1003, id: "meteor", owner: P[2].uid }]; BattleView.render()');
  await page.click('.b2-card[data-uid="1001"]');
  await page.click('.b2-slot[data-uid="' + await page.evaluate(() => BattleView.st.allies[3].uid) + '"]').catch(() => bad.push('명령 대상(미라)을 누를 수 없다'));
  await page.waitForTimeout(200);
  if (!(await page.$('.b2-chcards .b2-card[data-uid="1002"]'))) bad.push('명령: 미라의 손패(심판)를 고르는 창이 떠야 한다');
  else {
    await page.click('.b2-chcards .b2-card[data-uid="1002"]'); await page.click('.b2-chok');
    await page.waitForTimeout(200);
    const c = await page.textContent('.b2-hand .b2-card[data-uid="1002"] .b2-cost');
    if (c !== '040') bad.push('명령 뒤 심판 비용이 0(원래 40 취소선)이어야 한다: ' + c);
  }
  const t0 = await page.evaluate(() => BattleView.st.turn);
  await page.click('.b2-end'); await page.waitForTimeout(200);
  const title = await page.textContent('.b2-choose h3').catch(() => '');
  if (!title.includes('기록')) bad.push('턴을 끝내면 기록(보존할 카드) 창이 떠야 한다: ' + title);
  else {
    await page.click('.b2-chcards .b2-card[data-uid="1003"]'); await page.click('.b2-chok');
    await page.waitForTimeout(400);
    const r = await page.evaluate(() => [BattleView.st.turn, BattleView.st.hand.some(c => c.uid === 1003), BattleView.st.hand.some(c => c.uid === 1002)]);
    if (r[0] !== t0 + 1 || !r[1] || r[2]) bad.push('고른 유성만 남고 턴이 넘어가야 한다: ' + JSON.stringify(r));
    const c = await page.textContent('.b2-hand .b2-card[data-uid="1003"] .b2-cost').catch(() => '');
    if (c !== '30') bad.push('다음 턴에는 명령이 풀려 비용이 원래대로: ' + c);
  }
  // 연출이 끝나기 전, 확인을 누른 같은 호출 안에서 기존 창이 사라져야 한다.
  const savedInstant = await page.evaluate(() => BattleFx.instant);
  const earlyClose = await page.evaluate(() => {
    BattleFx.instant = true;
    BattleView.open({ allies: [{key:"a",name:"갑",essences:["archivist"]}], enemies:[{key:"graveKeeper"}] }, 7);
    const st = BattleView.st, owner = st.allies[0].uid;
    const make = id => ({uid:st.nextUid++, id, owner});
    st.hand = ["bookmark","basicAttack","basicDefense","basicAttack"].map(make);
    st.deck = Array.from({length:10}, () => make("basicDefense"));
    Combat.play(st, st.hand[0].uid);
    BattleView.refresh();
    const click = sel => document.querySelector(sel).click();
    const confirm = () => {
      const button = document.querySelector(".b2-chok");
      BattleFx.instant = false;
      button.click();
      return !button.isConnected && !document.querySelector(".b2-choose") && BattleFx.busy;
    };
    click(".b2-chcards .b2-card");
    const one = !document.querySelector(".b2-chok").disabled;
    click(".b2-chcards .b2-card:not(.chosen)");
    return confirm() && one && st.hand.length === 5 && st.hand.filter(c => c.retain).length === 2;
  });
  if (!earlyClose) bad.push('책갈피와 기록을 함께 고른 직후 선택창이 닫혀야 한다');
  await page.waitForFunction(() => !BattleFx.busy);
  const end = await page.evaluate(() => {
    BattleFx.instant = true;
    document.querySelector(".b2-end").click();
    const st = BattleView.st;
    const advanced = st.turn === 2 && !st.pending && !document.querySelector(".b2-choose");
    document.querySelector(".b2-end").click();
    document.querySelector(".b2-chcards .b2-card")?.click();
    BattleFx.instant = false;
    document.querySelector(".b2-chok")?.click();
    return advanced && BattleFx.busy && st.turn === 3 && !document.querySelector(".b2-choose");
  });
  if (!end) bad.push('이미 쓴 기록은 건너뛰고 다음 턴에는 확인 즉시 창을 닫아야 한다');
  await page.waitForFunction(() => !BattleFx.busy);
  const skip = await page.evaluate(() => {
    BattleFx.instant = true;
    document.querySelector(".b2-end").click();
    const btn = document.querySelector(".b2-chok");
    if (!btn || btn.disabled || btn.textContent !== "보존 안 함") return false;
    btn.click();
    return BattleView.st.turn === 4 && !BattleView.st.pending && !document.querySelector(".b2-choose");
  });
  if (!skip) bad.push('0장으로 보존 안 함을 누르면 바로 다음 턴으로 넘어가야 한다');
  await page.evaluate(saved => { BattleFx.instant = saved; }, savedInstant);
  console.log(`  ${bad.length ? '실패' : '통과'}  에픽 1차 (명령·기록) ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
  return bad.length ? 1 : 0;
}

// 유품 넷으로 왕을 이긴 뒤: 결과 창 없이 숨은 보스로 이어지고, 앱을 껐다 켜도 왕과 다시 싸우지 않는다. 진짜 결말
async function wearerCheck(browser, w, h) { // 새로 고침을 하므로 다른 시험과 화면을 나눈다
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.goto('file://' + path.join(ROOT, 'index.html'));
  const bad = [], win = 'var s = BattleView.st; s.enemies.forEach(function (e) { e.hp = 0; }); Combat.result(s); BattleView.render()';
  const foe = () => page.evaluate('BattleView.st ? BattleView.st.enemies[0].key : ""');
  // 첫 전투 안내는 settingsCheck에서 세 단계 모두 확인한다. 결말 전용 원정은 이미 본 상태로 저장한다.
  await page.evaluate('Settings.set("tips",true); startNewRun(7); run.act = 5; run.keep = [1, 2, 3, 4]; Run.nearBoss(); showMap()');
  await page.click('#map .mb-room.go.boss');
  await page.click('#mb-go');
  await page.evaluate(win);
  await page.click('.b2-close');
  page.on('pageerror', e => bad.push(e.message));
  if (await page.isVisible('#new-run-btn') || await foe() !== 'kingWearer') bad.push('왕을 이기면 바로 왕을 입은 것과 싸워야 한다: ' + await foe());
  const hand = () => page.evaluate('BattleView.st.hand.map(function (c) { return c.id + c.owner; }).join()'), first = await hand();
  await page.reload();
  await page.click('#title .cstart >> text=이어하기');
  await page.waitForSelector('#battle2:not([hidden])', { timeout: 5000 }).catch(() => {});
  if (await foe() !== 'kingWearer') bad.push('껐다 켜면 왕을 입은 것과 처음부터 싸워야 한다: ' + await foe());
  else {
    if (await hand() !== first) bad.push('이어해도 첫 손패가 같아야 한다');
    await page.waitForFunction(() => !BattleFx.busy, null, { timeout: 8000 });
    await page.click('.wear-items [data-use="4"]'); await page.click('#wear-use');
    if (!(await page.evaluate('BattleView.st.wearer.used.join() === "4"')) || !(await page.isDisabled('.wear-items [data-use="3"]'))) bad.push('유품을 쓰면 그 턴에는 나머지 단추가 꺼져야 한다');
    await page.evaluate(win);
    await page.click('.b2-close');
    const t = await page.textContent('#result');
    if (!t.includes('막힌 창 하나가 깨졌다.') || !t.includes('4/4')) bad.push('진짜 결말 글과 유품 4/4');
    if (await page.evaluate('hasSave()')) bad.push('원정이 끝나면 저장이 지워져야 한다');
  }
  console.log(`  ${bad.length ? '실패' : '통과'}  왕 → 껐다 켜기 → 왕을 입은 것 → 진짜 결말 ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
  await page.close();
  return bad.length ? 1 : 0;
}

// 붐비는 3막 전투 (2026-12-24): 유물 9개, 골드 세 자리, 대원 4명, 긴 적 이름. 위쪽 줄이 꺾이거나 이름과 수치가 잘리면 안 된다
async function crowdedCheck(page, w, h) {
  const bad = await page.evaluate(() => {
    const out = [];
    startNewRun(5); while (run.party.members.length < 4) Party.recruit(run.party);
    run.act = 3; run.gold = 332; run.food = 23; run.party.soul = 22; run.relics = Object.keys(GAME_RELICS).slice(0, 9);
    const m = run.party.members[2]; Party.equipNew(run.party, m.key, 'funeralBell'); Gear.gain(run.party, 'bellMace', 0, 1); Gear.equip(run.party, m.key, 0);
    ['frozenCaptain', 'blizzardHunter', 'frostMidwife'].forEach(function (k) {
      const n = Run.addRoom('elite', true), st = Run.battleSetup(n.id);
      st.enemies = GAME_ENCOUNTERS[3].elite.find(function (e) { return e.id === k; }).strong.map(function (q) { return Run.scaled(q, 3, 'elite'); });
      BattleView.open(st, 3);
      document.querySelectorAll('#battle2 .b2-name, #battle2 .b2-gauge').forEach(function (e) { if (e.scrollWidth > e.clientWidth) out.push(k + ': 잘림 ' + e.textContent); });
      const top = document.querySelector('.b2-top .resbar'), turn = document.querySelector('.b2-top > span:last-child').getBoundingClientRect();
      if (top.offsetHeight > 21 || top.lastElementChild.getBoundingClientRect().right > turn.left) out.push(k + ': 위쪽 줄이 꺾이거나 겹친다');
    });
    const e = document.querySelector('.b2-hand .b2-cname'), names = {};
    Object.keys(GAME_CARDS).forEach(function (k) { names[GAME_CARDS[k].name.replace(/\+$/, '') + '+'] = 1; });
    Object.keys(names).forEach(function (n) { e.className = 'b2-cname' + (n.length > 5 ? ' long' : '') + (n.length > 7 ? ' x' : ''); e.textContent = n; if (e.scrollWidth > e.clientWidth) out.push('카드 이름 잘림 ' + n); });
    return out;
  });
  console.log(`  ${bad.length ? '실패' : '통과'}  붐비는 3막 전투 ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
  return bad.length ? 1 : 0;
}

// 마지막 막 끝. 2막은 계속, 4막은 보상과 마을, 5막은 보통 결말과 새 원정.
async function act2Check(page, w, h) {
  const bad = [];
  const win = 'var s = BattleView.st; s.enemies.forEach(function (e) { e.hp = 0; }); Combat.result(s); BattleView.render()';
  await page.evaluate('startNewRun(7); run.act = 2; run.bosses[1] = "heresyJudge"; Run.nearBoss(); showMap()');
  await page.click('#map .mb-room.go.boss');
  await page.click('#mb-go');
  await page.evaluate(win);
  await page.click('.b2-close');
  if (await page.isVisible('#new-run-btn') || !(await page.evaluate('hasSave() && run.act === 3'))) bad.push('2막 보스를 이기면 원정이 끝나지 않고 3막으로 이어져야 한다');
  await page.evaluate('startNewRun(7); run.act = 4; run.bosses[3] = "crownPriest"; Run.nearBoss(); showMap()');
  await page.click('#map .mb-room.go.boss');
  if (!(await page.textContent('#map')).includes('대관식의 사제')) bad.push('4막 보스방에 보스 이름이 보여야 한다');
  await page.click('#mb-go');
  if (!(await page.isVisible('#battle2'))) bad.push('보스방을 누르면 4막 보스 전투');
  else if (!(await page.evaluate('BattleView.st.enemies.some(function (e) { return e.key === "crownPriest"; })'))) bad.push('4막 보스 전투에 대관식의 사제');
  await page.evaluate(win);
  await page.click('.b2-close');
  if (!(await page.evaluate('hasSave() && run.act === 5 && run.town.act === 4 && run.pendingReward.choices.length === 3'))) bad.push('4막 돌파 보상과 마을');
  await page.click('#reward-skip');
  await page.click('#reward-skip-ok');
  await page.click('.tw-fac.board');
  const links = page.locator('.king-board .king-link');
  if (await links.count() !== 2) bad.push('게시판에 왕의 벌 두 가지');
  const names = await links.allTextContents();
  for (let i = 0; i < names.length; i++) {
    await links.nth(i).click();
    const help = await page.locator('.explain-pop').innerText();
    if (!help.includes(names[i]) || !help.includes('푸는 법')) bad.push(names[i] + ' 설명');
    await page.click('.explain-pop .ess-close button');
  }
  await page.click('#board-ok');
  await page.click('#town-go');
  await page.click('#depart-ok');
  if (!(await page.evaluate('run.act === 5 && !run.town && Run.explore().length > 0 && hasSave()'))) bad.push('마을에서 궁정으로');
  await page.evaluate('Run.nearBoss(); showMap()');
  await page.click('#map .mb-room.go.boss');
  await page.click('#mb-go');
  const actual = await page.evaluate(() => {
    const u = King.get(BattleView.st);
    return [King.pair(u)[0], King.pair({...u,phase:1})[0]];
  });
  if (names.join() !== actual.join()) bad.push('게시판과 왕의 두 벌이 다름');
  await page.evaluate(win);
  await page.click('.b2-close');
  if (!(await page.isVisible('#new-run-btn'))) bad.push('5막 전대 왕을 이기면 원정 완료 창');
  else {
    const t = await page.textContent('#result');
    if (!t.includes('원정 완료') || !t.includes('5막')) bad.push('원정 완료 창에 제목과 기록(도달한 막 5막)');
    if (!t.includes('종이 멎었다.') || !t.includes('들썩이는 것을 보았다고 했다.')) bad.push('보통 결말 글');
    await page.locator('#result .kingGrave').evaluate(img => img.decode());
    if (t.includes('실패 원인')) bad.push('원정 완료에는 실패 원인이 없다');
    if (await page.evaluate(() => hasSave())) bad.push('원정이 끝나면 저장이 지워져야 한다');
    await page.click('#new-run-btn');
    if (!(await page.isVisible('#map')) || await page.evaluate(() => run.act) !== 1) bad.push('[새 원정 시작]을 누르면 1막 지도로');
  }
  console.log(`  ${bad.length ? '실패' : '통과'}  마지막 막 끝 (2막 보스 → 3막, 4막 보스 → 마을 → 전대 왕 → 원정 완료) ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
  return bad.length ? 1 : 0;
}

// 1막 끝 (구현 31번, 47번): 이벤트방 지나가기, 보스를 이기면 보스 보상(1막 돌파) → 마을(게시판, 출발) → 2막 탐색, 전멸하면 기록 창 → 새 원정
async function actCheck(page, w, h) {
  const bad = [];
  await page.evaluate('startNewRun(7); run.done = 1; Object.keys(GAME_EVENTS).forEach(function (k) { RunEvent.ev().seen[k] = 9; }); var r = Run.addRoom("event", true); startNode(r.id)');
  await page.click('#event-pass');
  if (await page.isVisible('#result') || !(await page.isVisible('#mb-look'))) bad.push('이벤트방을 지나가면 창이 닫히고 지도가 보여야 한다');
  await page.evaluate('Run.nearBoss(); showMap()');
  await page.click('#map .mb-room.go.boss'); await page.click('#mb-go');
  if (!(await page.isVisible('#battle2'))) bad.push('보스방을 누르면 보스 전투가 열려야 한다');
  await page.evaluate('var s = BattleView.st; s.enemies.forEach(function (e) { e.hp = 0; }); Combat.result(s); BattleView.render()');
  await page.click('.b2-close');
  await page.waitForSelector('#result .rchoice[data-id]', { state: 'visible', timeout: 3000 }).catch(() => bad.push('보스를 이기면 보스 보상 창이 떠야 한다'));
  if (!(await page.textContent('#result')).includes('1막 돌파')) bad.push('보상 창에 "1막 돌파"가 보여야 한다');
  await page.click('#result .rest-go >> text=넘기기').catch(() => bad.push('보상 창에 [넘기기]가 있어야 한다'));
  await page.click('#reward-skip-ok').catch(() => bad.push('넘기기 확인 창에서 한 번 더 눌러야 한다'));
  if (!(await page.isVisible('#town'))) bad.push('보스 보상 뒤에는 마을 화면');
  else {
    if (await page.evaluate('run.party.members.some(function (m) { return m.hp < m.maxHp; })')) bad.push('마을에 오면 체력 최대');
    // 풍경 (구현 61번): 건물 5개가 겹치지 않고, 풍경 밖으로 나가지 않고, 손가락으로 누를 만큼 크다. 간판도 잘리지 않는다
    bad.push(...await page.evaluate(() => {
      const out = [], S = document.querySelector('.tw-scene').getBoundingClientRect(), fs = [...document.querySelectorAll('.tw-fac')], R = fs.map(b => b.getBoundingClientRect());
      if (fs.length !== TOWN_CONFIG.facilities.length) out.push('시설 단추 수');
      fs.forEach((b, i) => {
        const r = R[i], s = b.querySelector('.tw-sign').getBoundingClientRect(), k = b.dataset.f;
        if (Math.min(r.width, r.height) < 44) out.push(k + ' 단추가 너무 작다');
        [r, s].forEach(x => { if (x.left < S.left - 1 || x.right > S.right + 1 || x.top < S.top - 1 || x.bottom > S.bottom + 1) out.push(k + ' 단추나 간판이 풍경 밖으로 나간다'); });
        R.forEach((q, j) => { if (j > i && r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1) out.push(k + '와 ' + fs[j].dataset.f + ' 단추가 겹친다'); });
      });
      return out;
    }));
    for (const [f, back] of [['tavern', '#tw-back'], ['shop', null], ['smith', '#smith-back'], ['temple', '#temple-back']]) {
      await page.click('.tw-fac.' + f);
      if (!(await page.isVisible('#result'))) bad.push(f + ' 건물을 누르면 창이 떠야 한다');
      if (back) await page.click(back); else await page.evaluate('showTown()');
    }
    await page.click('.tw-fac.board');
    if (!(await page.textContent('#result')).includes('2막의 보스')) bad.push('게시판에 다음 막 보스');
    await page.click('#board-ok');
    await page.click('#town-go');
    await page.click('#depart-ok').catch(() => bad.push('[출발]을 누르면 확인 창'));
  }
  if (!(await page.textContent('#map .ex-gauge')).includes('0 / 4')) bad.push('2막 지도 조각 0 / 4가 보여야 한다');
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
    for (const [name, code] of PART === 'flows' || PART === 'explain' ? [] : SCREENS) {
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
    if (PART === 'shots') { await page.close(); continue; }
    if (PART === 'explain') { fail += await cardFitCheck(page, w, h); fail += await require('./screen_explain')(page, w, h); await page.close(); continue; }
    fail += await battle2Check(page, w, h);
    fail += await partyCheck(page, w, h);
    fail += await essCheck(page, w, h);
    fail += await cardNameCheck(page, w, h);
    fail += await cardFitCheck(page, w, h);
    fail += await rewardCheck(page, w, h);
    fail += await require("./screen_roster")(page, w, h);
    fail += await require("./screen_terrain")(page, w, h);
    fail += await shopCheck(page, w, h);
    fail += await foodCheck(page, w, h);
    fail += await actCheck(page, w, h);
    fail += await act2Check(page, w, h);
    fail += await crowdedCheck(page, w, h);
    fail += await costCheck(page, w, h);
    fail += await rare2Check(page, w, h);
    fail += await epic1Check(page, w, h);
    fail += await gearCheck(page, w, h);
    fail += await bossCheck(page, w, h);
    fail += await runCheck(page, w, h);
    fail += await codexCheck(page, w, h);
    fail += await fx2Check(page, w, h);
    fail += await settingsCheck(page, w, h);
    fail += await require('./screen_explain')(page, w, h);
    if (await page.$('#dev-btn')) { fail++; console.log('  실패  ?dev=1 없이도 DEV 버튼이 보인다'); }
    fail += await require('./screen_save')(page, w, h);
    fail += await require('./screen_smith')(page, w, h);
    fail += await require('./screen_guests')(page, w, h);
    fail += await require('./screen_drag')(page, w, h);
    fail += await require('./screen_audio')(page, w, h);
    fail += await require('./screen_mobile')(page, w, h);
    await page.close();
    fail += await devCheck(browser, w, h);
    fail += await wearerCheck(browser, w, h);
  }
  await browser.close();
  console.log(`\n화면 점검 끝 (실패 ${fail}), 사진: ${OUT}`);
  process.exit(fail ? 1 : 0);
})();
