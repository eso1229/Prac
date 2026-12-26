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

    // 정비에서 유물 확인 후에도 보던 정수와 탭은 유지한다.
    const member = await page.evaluate(() => {
      startNewRun(5);
      run.gold=900; run.food=20; run.relics=['walkerStaff','oldVestment'];
      run.act=2; Run.arriveTown(1);
      const m=run.party.members[1];
      for (const k of ['hunter','porter','cook']) Party.equipNew(run.party,m.key,k);
      Party.gain(run.party,'crusher');
      showTown();
      return m.key;
    });
    await click('#town-party');
    await click('#party2 [data-inv="0"]');
    await click('#party2 .relic-count');
    assert.equal(await page.locator('#relic-pop .relic-row').count(),2);
    await click('#relic-pop .rchoice');
    const rows = await page.locator('#party2 .p2-card-list span').evaluateAll(els=>els.map(el=>el.offsetTop));
    assert.ok(rows.length>1 && rows.every((top,i)=>!i || top>rows[i-1]));
    await click('#party2 .epi-tap');
    assert.ok(!(await page.textContent('.explain-pop')).includes(await page.evaluate(()=>TEXT.epi.onlyEvent)));
    await click('.explain-pop .ess-close button');
    await click('#party2 .p2-close');

    await click('[data-f="shop"]');
    const bar = page.locator('.shop-balances');
    const y = (await bar.boundingBox()).y;
    assert.ok(await page.evaluate(()=>{const shop=document.querySelector('.popup.shop'); shop.scrollTop=200; return shop.scrollTop>0;}));
    assert.ok(Math.abs((await bar.boundingBox()).y-y)<1);
    await click('.shop-balances .relic-count');
    await click('#relic-pop .rchoice');
    await click('#shop-leave');
    await click('[data-f="temple"]');
    await click('#temple-remove');
    await tab(1);
    for (const remaining of [2,1,0]) {
      const gold = await page.evaluate(()=>run.gold-Run.templePrice(run.party.members[1].essences[0].key));
      await click('[data-rm]');
      await click('#reward-ok');
      assert.equal(await page.getAttribute('[data-roster][aria-pressed="true"]','data-roster'),member);
      assert.equal(await page.locator('[data-rm]').count(),remaining);
      assert.equal(await page.locator('#reward-ok').count(),0);
      assert.equal(await page.evaluate(()=>run.gold),gold);
    }
    await click('#reward-back');
    await click('#temple-back');
    // 장착한 정수는 한 장 단위로 편성한다. 취소와 확정 후 저장을 구분한다.
    await page.evaluate(()=>{
      Party.equipNew(run.party,run.party.members[0].key,'gatekeeper');
      Party.recruit(run.party);
      showTown();
    });
    await click('#town-party');
    const openCards=()=>click('#party2 [data-ess="gatekeeper"]');
    const deckSize=()=>page.evaluate(()=>Combat.buildDeck(Party.battleAllies(run.party)).length);
    const full=await deckSize();
    await openCards();
    await click('.plan-minus');
    assert.ok(await page.evaluate(()=>{
      const el=document.querySelector('.p2-plan'), r=el.getBoundingClientRect();
      return r.bottom<=innerHeight+1 && r.top>=-1 && el.scrollWidth<=el.clientWidth+1;
    }));
    await click('.p2-plan .p2-no');
    assert.equal(await deckSize(),full);
    await openCards();
    await click('.plan-minus');
    await click('.plan-minus');
    assert.equal(await page.locator('.plan-minus:enabled').count(),0);
    assert.ok((await page.innerText('.plan-head')).includes(String(full-2)));
    await click('.plan-plus');
    await click('.p2-plan .p2-ok');
    assert.equal(await deckSize(),full-1);
    await click('#party2 .p2-close');
    assert.ok(await page.evaluate(()=>loadRun()));
    assert.equal(await deckSize(),full-1);
    assert.deepEqual(errors,[]);
    console.log('  통과  장착 현황·대원별 제거·두 대원 봉헌·정비·상점·신전·카드 편성 '+w+'×'+h);
    return 0;
  } catch(e) {
    console.log('  실패  장착 현황 '+w+'×'+h,e.stack,errors);
    return 1;
  } finally { page.off('pageerror',report); }
};
