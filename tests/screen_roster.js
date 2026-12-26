// 장착 현황을 보는 동안 원정과 보상은 읽기 전용이다.
'use strict';
const assert = require('node:assert/strict');
const scenes = Object.fromEntries(require('./screens').SCREENS);
module.exports = async function rosterCheck(page, w, h) {
  const errors = [], report = e => errors.push(e.message);
  page.on('pageerror',report);
  const click = selector => page.click(selector,{timeout:5000});
  const tab = i => page.locator('[data-roster]').nth(i).click({timeout:5000});
  const state = () => page.evaluate(() => JSON.stringify(run));
  try {
    await page.evaluate(() => {
      startNewRun(5);
      const p = run.party;
      Party.recruit(p); Party.recruit(p);
      Party.equipNew(p,p.members[0].key,'hunter');
      Party.equipNew(p,p.members[1].key,'cook');
      run.pendingReward={gold:90,loot:0,choices:['giant','archivist','ghoul','thief','hunter','cook'],picks:2,remove:true};
      showMap(); showReward();
    });
    const before = await state();
    await click('#ess-review');
    assert.equal(await page.locator('[data-roster]').count(),4);
    await tab(2);
    assert.ok(await page.isVisible('.ess-review .cempty'));
    await tab(1);
    await click('[data-owned="0"]');
    assert.match(await page.textContent('#ess-pop h3'),/요리사/);
    await click('#ess-pop .ess-close button');
    await click('#ess-return');
    assert.equal(await page.locator('.reward-list [data-id]').count(),6);
    assert.equal(await state(),before);
    await click('[data-id="giant"].rchoice');
    await page.locator('.rchoice[data-m]').nth(1).click();
    await click('#ess-review');
    assert.match(await page.textContent('.owned-ess'),/요리사/);
    await click('#ess-return');
    assert.ok(await page.isVisible('#reward-ok'));
    assert.equal(await state(),before);
    await click('#reward-back');
    await click('#reward-remove');
    assert.equal(await page.locator('[data-rm]').count(),1);
    await click('[data-rm]');
    await tab(1);
    assert.equal(await page.locator('#reward-ok').count(),0);
    assert.match(await page.textContent('[data-rm]'),/요리사/);
    await click('[data-rm]');
    await click('#reward-ok');
    assert.deepEqual(await page.evaluate(()=>[run.party.members[0].essences.length,run.party.members[1].essences.length,run.pendingReward.picks]),[1,0,1]);

    // 장착 정수 둘을 바치는 이벤트는 대원을 바꿔도 첫 선택이 남는다.
    await page.evaluate(scenes['run-event-pyre']);
    await tab(1);
    await click('[data-ref]');
    assert.ok(await page.isEnabled('#ev-pick-ok'));
    await click('#ev-pick-ok');
    assert.deepEqual(await page.evaluate(()=>run.party.members.map(m=>m.essences.length)),[0,1]);
    assert.deepEqual(errors,[]);
    console.log('  통과  장착 현황·대원별 제거·두 대원 봉헌 '+w+'×'+h);
    return 0;
  } catch(e) {
    console.log('  실패  장착 현황 '+w+'×'+h,e.stack,errors);
    return 1;
  } finally { page.off('pageerror',report); }
};
