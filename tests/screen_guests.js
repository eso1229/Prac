// 사건에서 약속, 귀환, 영입과 재접속. 이번 마을의 인장 할인이 다른 막에 남지 않아야 한다.
'use strict';
const assert = require('node:assert/strict');
module.exports = async function(page,w,h) {
  const ev = s => page.evaluate(s), click = s => page.click(s,{timeout:3500});
  const resume = async () => { await page.reload(); await ev('BattleFx.instant=true'); await click('#title .cstart'); };
  const errors = [], report = e => errors.push(e.message);
  page.on('pageerror',report);
  try {
    await ev('startNewRun(5);run.gold=500;var nr=Run.addRoom("event",true);Run.enter(nr.id);RunEvent.start("brokenIron");eventScene()');
    await click('[data-i="guest:brokenIron"]');
    assert.match(await page.textContent('.explain-pop'),/사슬을 끊은 리브.*기본 영입가.*끊긴 사슬/s);
    await click('.explain-pop .ess-close button');
    assert.ok(await ev('!run.ev.town.guest'));
    await click('[data-ev="0"]');
    await click('#ev-go');
    await resume();
    assert.equal(await ev('run.ev.town.guest'),'brokenIron');
    await ev('var nr=Run.addRoom("event",true);Run.enter(nr.id);RunEvent.start("guildSeal");eventScene()');
    await click('[data-ev="0"]'); await click('#ev-go');
    await ev('run.act=2;Run.arriveTown(1);saveRun();showTown()');
    assert.match(await page.textContent('#town'), /20% 할인.*리브 대기 중/s);
    await click('#town-go');
    assert.match(await page.textContent('#result'),/리브는 이번/);
    await click('#depart-back');
    await click('.tw-fac.tavern');
    await click('.guest [data-k="brokenIron"]');
    assert.match(await page.textContent('#result'),/리브 전용/);
    await click('#tw-essback');
    const price = await ev('run.tavern.offers[0].price');
    await click('#tw-refresh');
    await resume();
    await click('.tw-fac.tavern');
    assert.match(await page.textContent('.tw-offer.guest .tw-hire'),new RegExp(price+'골드'));
    await click('.guest .tw-hire');
    await resume();
    assert.deepEqual(await ev('[run.gold,run.party.members[2].name,run.tavern.offers[0].hired,Run.foodPrice()]'),[500-12-price,'리브',true,4]);
    await click('#town-go');await click('#depart-ok');
    assert.deepEqual(await ev('[run.town,run.tavern,Run.foodPrice()]'),[null,null,7]);
    await ev('run=null;showTitle();CodexView.open();CodexView.show("falseFace","event")');
    await click('#codex [data-i="guest:falseFace"]');
    assert.match(await page.textContent('.explain-pop'),/왕의 대역 카시안/);
    await click('.explain-pop .ess-close button');
    await ev('CodexView.show("falseFace","ess")');
    assert.match(await page.textContent('#codex .p2-pop'),/4막.*카시안 영입/);
    assert.deepEqual(errors,[]);
    console.log('  통과  이벤트 인연과 상단의 인장 '+w+'×'+h);
    return 0;
  } catch (e) { console.log('  실패  이벤트 인연과 상단의 인장 '+w+'×'+h,e.stack); return 1; }
  finally { page.off('pageerror',report); }
};
