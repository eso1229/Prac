// 모바일 UI. 화면 전체 높이만 재면 내부에서 잘리는 글자와 버튼을 찾지 못한다.
'use strict';
const assert = require('node:assert/strict');
const scenes = Object.fromEntries(require('./screens').SCREENS);
module.exports = async function mobile(page, w, h) {
  const show = key => page.evaluate(scenes[key]);
  const tap = selector => page.click(selector, {timeout:3500});
  const errors = [], report = e => errors.push(e.message);
  page.on('pageerror', report);
  try {
    await page.reload();
    await page.evaluate('BattleFx.instant=true');
    for (const scale of [1, 1.15, 1.3]) {
      await page.evaluate(z => Settings.set('text',z), scale);
      await show('battle2-guest-bonds');
      await page.evaluate(() => {
        BattleView.setup.title='5막 · 보스 · 왕을 입은 것';
        const s=BattleView.st;
        s.food=120; run.gold=12345; run.party.soul=1560;
        s.relics=Object.keys(GAME_RELICS).slice(0,14);
        BattleView.render();
      });
      const check=await page.evaluate(()=>{
        const bad=[];
        for(const el of document.querySelectorAll('.b2-top,.b2-ttl,.b2-name,.b2-ctext,.b2-ctarget,.b2-owner')) {
          if(el.scrollWidth>el.clientWidth+1 || el.scrollHeight>el.clientHeight+1) bad.push(el.className);
        }
        const speed=document.querySelector('.b2-speed');
        if(speed.offsetHeight<36 || speed.offsetWidth<44) bad.push('전투 속도');
        if(document.querySelector('.b2-end').getBoundingClientRect().bottom>innerHeight) bad.push('턴 종료');
        return bad;
      });
      assert.deepEqual(check,[]);
      await tap('.b2-speed');
      assert.equal(await page.textContent('.b2-speed'),await page.evaluate('BattleFx.speed+"×"'));
      await show('wearer-aim');
      const portraits=await page.evaluate(()=>{
        BattleView.sel=BattleView.st.hand[1].uid;
        BattleView.render();
        return [...document.querySelectorAll('.b2-slot:not(.empty) .b2-figure')].map(el=>el.clientHeight);
      });
      assert.ok(portraits.length===5 && portraits.every(height=>height>=32),'최종전 카드 선택 '+portraits);
      await show('party2-ess');
      assert.ok(await page.$eval('.p2-cards',el=>el.offsetHeight>=44 && el.offsetWidth>=60));
      await tap('.p2-cards');
      await tap('#party2 .p2-pop .p2-no');
      for(const [key,sel] of [['run-shop','.popup'],['run-reward-member','.popup'],['run-event-court-feast','.popup'],['codex-ess','.cx-list']]){
        await show(key);
        const ok=await page.evaluate(q=>{
          const box=Array.from(document.querySelectorAll(q)).find(e=>e.offsetHeight);
          if(!box || box.scrollWidth>box.clientWidth+1) return false;
          box.scrollTop=box.scrollHeight;
          return box.scrollHeight-box.clientHeight-box.scrollTop<2;
        },sel);
        assert.ok(ok,key+' 목록 끝 '+scale);
      }
    }
    await show('party-4');
    await tap('#party2 .p2-release:not(.p2-lv)');
    assert.ok(await page.isDisabled('.p2-dismiss .p2-ok'));
    await tap('.p2-dismiss .p2-no');
    assert.equal(await page.evaluate('PartyView.party.members.length'),4);
    await tap('#party2 .p2-release:not(.p2-lv)');
    await tap('.p2-dismiss .p2-ok');
    assert.equal(await page.evaluate('PartyView.party.members.length'),3);
    assert.deepEqual(errors,[]);
    console.log('  통과  모바일 글씨 3단계·목록 끝·방출 확인 '+w+'×'+h);
    return 0;
  } catch(e) {
    console.log('  실패  모바일 UI '+w+'×'+h,e.message,errors);
    return 1;
  } finally { page.off('pageerror',report); }
};
