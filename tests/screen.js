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
  ['map', 'startNewRun()'],
  ['battle', 'startNewRun(); startBattle(ENCOUNTERS.battle[0], 1)'],
  ['camp', 'startNewRun(); showCamp()'],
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
  if (await page.evaluate(() => document.getElementById('game').hidden)) bad.push('일반 전투가 열리지 않음');
  await page.click('#dev-btn'); await page.click('.dev-cmd >> text=즉시 승리');
  await page.waitForTimeout(100);
  if (await page.evaluate(() => document.getElementById('result').hidden)) bad.push('즉시 승리 뒤 결과 창이 없음');
  await page.screenshot({ path: path.join(OUT, `dev-win-${w}x${h}.png`) });
  if (errors.length) bad.push('오류: ' + errors.join(' / '));
  console.log(`  ${bad.length ? '실패' : '통과'}  개발자 메뉴 ${w}×${h}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
  await page.close();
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
    if (await page.$('#dev-btn')) { fail++; console.log('  실패  ?dev=1 없이도 DEV 버튼이 보인다'); }
    await page.close();
    fail += await devCheck(browser, w, h);
  }
  await browser.close();
  console.log(`\n화면 점검 끝 (실패 ${fail}), 사진: ${OUT}`);
  process.exit(fail ? 1 : 0);
})();
