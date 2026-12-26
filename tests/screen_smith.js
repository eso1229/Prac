// 대장간의 비용 안내, 취소와 저장. 작은 화면에서 목록 끝까지 내려도 두 버튼이 보여야 한다.
'use strict';
const assert = require('node:assert/strict');

module.exports = async function (page, w, h) {
  const ev = s => page.evaluate(s);
  const click = s => page.click(s, {timeout:3000});
  try {
    await ev('startNewRun(5); run.gold=500; run.keys=5; run.act=4; Run.arriveTown(3); run.town.smith=1; GEAR_GROUPS.common.slice(0,24).forEach(k=>Gear.gain(run.party,k,0,3)); showTown()');
    await click('.tw-fac.smith');
    await click('.smith-list [data-ref]');
    assert.match(await page.textContent('.smith-total'), /15 × 2 = 30골드.*470/);
    await click('#smith-chest');
    await click('#smith-back');
    assert.deepEqual(await ev('[run.gold,run.keys,Run.smithLeft()]'), [500,5,2]);
    await click('.tw-fac.smith');
    await click('.smith-list [data-ref]');
    await click('#smith-ok');
    assert.deepEqual(await ev('[run.gold,Run.smithLeft(),run.party.gear[0].lv]'), [470,1,1]);
    await page.locator('.smith-list [data-ref]').last().click();
    assert.ok(await ev('document.querySelector(".smith-list").scrollTop>0 && document.querySelector(".smith-actions").getBoundingClientRect().bottom<=innerHeight'));
    await click('#smith-chest');
    await click('#smith-open');
    assert.ok(await page.isVisible('.smith-loot'));
    await page.reload();
    await ev('BattleFx.instant=true');
    await click('#title .cstart');
    await click('.tw-fac.smith');
    await click('#smith-chest');
    assert.ok(await page.isVisible('.smith-loot') && !(await page.$('#smith-open')));
    assert.deepEqual(await ev('[run.gold,run.keys,Run.smithLeft(),run.party.gear.length]'), [470,2,1,25]);
    await ev('startNewRun(5); run.gold=1; run.keys=3; run.act=3; Run.arriveTown(2); for(let i=0;i<GEAR_CONFIG.invMax;i++)Gear.gain(run.party,"devSword",0,1); showTown(); showSmith()');
    await click('.smith-list [data-ref]');
    assert.ok(await page.isDisabled('#smith-ok'));
    await click('#smith-chest');
    assert.ok(await page.isDisabled('#smith-open'));
    await click('#smith-back');
    assert.deepEqual(await ev('[run.gold,run.keys,Run.smithLeft()]'), [1,3,2]);
    console.log('  통과  대장간 강화와 봉인 상자 ' + w + '×' + h);
    return 0;
  } catch (e) {
    console.log('  실패  대장간 강화와 봉인 상자 ' + w + '×' + h, e.message);
    return 1;
  }
};
