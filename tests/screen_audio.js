// U77. 실제 음원 로딩과 브라우저의 재생 상태를 검사한다. 기기 스피커 음질은 별도 확인.
'use strict';
const assert = require('node:assert/strict');
const scenes = Object.fromEntries(require('./screens').SCREENS);
module.exports = async function audioCheck(page,w,h) {
  const wait = expr => page.waitForFunction(expr,null,{timeout:8000});
  const ev = expr => page.evaluate(expr);
  const errors = [], report = e => errors.push(e.message);
  page.on('pageerror',report);
  const saved = await ev('localStorage.getItem(Settings.KEY)');
  try {
    await ev('localStorage.removeItem(Settings.KEY)');
    await page.reload();
    assert.equal(await ev('!!GameAudio.ctx || !!GameAudio.started'),false);
    await page.click('.title-set');
    await wait('GameAudio.playing?.name==="hearth"');
    const local = await ev('GameAudio.local');
    if (!local) await wait('GameAudio.ctx.state==="running" && GameAudio.bank?.duration>=13.99');
    else await wait('GameAudio.playing.src.currentTime>0');
    for (const [k,v] of [['music',20],['effects',40]]) {
      await page.locator('[data-volume="'+k+'"]').fill(String(v));
      assert.equal(await ev('Settings.get("'+k+'")'),v);
    }
    await page.click('.set-box .volume-btn');
    await page.reload();
    await page.click('.title-set');
    assert.deepEqual(await ev('[Settings.get("music"),Settings.get("effects"),Settings.get("muted"),!!GameAudio.playing]'),[20,40,true,false]);
    await page.click('.set-box .volume-btn');
    await page.click('#set-close');
    await ev('BattleFx.instant=true;startNewRun(5)');
    for (let act=1;act<=5;act++) {
      await ev('run.act='+act+';GameAudio.scene("map")');
      await wait('GameAudio.playing?.name==="act'+act+'"');
      if (!local) assert.ok(await ev('GameAudio.playing.src.buffer.duration>40'));
      else await wait('GameAudio.playing.src.currentTime>0');
    }
    await ev(scenes['battle2-colossus']);
    await wait('GameAudio.playing?.name==="boss"');
    assert.equal(await ev('(()=>{const src=GameAudio.playing.src;GameAudio.scene("battle2");return GameAudio.playing.src===src})()'),true);
    if (!local) await wait('!!GameAudio.bank');
    await ev('for(let i=0;i<12;i++) GameAudio.battle({type:"damage",kind:"mag",hp:7,unit:BattleView.st.enemies[0].uid})');
    assert.equal(await ev('GameAudio.voices.size'),1);
    await ev('for(const k in GameAudio.cue) GameAudio.fx(k)');
    assert.equal(await ev('GameAudio.voices.size'),3);
    await ev('window.dispatchEvent(new Event("pagehide"))');
    await wait(local ? 'GameAudio.playing.src.paused' : 'GameAudio.ctx.state==="suspended"');
    assert.equal(await ev('GameAudio.voices.size'),0);
    await ev('window.dispatchEvent(new Event("pageshow"))');
    await wait(local ? '!GameAudio.playing.src.paused' : 'GameAudio.ctx.state==="running"');
    await page.click('.b2-top .volume-btn');
    await wait(local ? 'GameAudio.playing.src.paused' : 'GameAudio.music.gain.value<.001 && GameAudio.effects.gain.value<.001');
    await ev('GameAudio.fx("turn")');
    assert.equal(await ev('GameAudio.voices.size'),0);
    await page.click('.b2-top .volume-btn');
    await ev('GameAudio.scene("map");GameAudio.scene("battle2");GameAudio.scene("town")');
    await wait('GameAudio.playing?.name==="hearth" && !GameAudio.pending');
    // 실제 버튼 한 번에 일반음과 전용음이 겹치지 않는다. 화면이 바뀌는 버튼도 포함한다.
    await ev(`window.heard=[]; window.originalFx=GameAudio.fx;
      GameAudio.fx=key=>{heard.push(key);originalFx(key)};showTitle()`);
    const clickSound = async (selector, sound) => {
      await ev('heard.length=0');
      await page.click(selector,{timeout:4500});
      await wait('!GameAudio.pendingClick');
      assert.deepEqual(await ev('heard.slice()'),[sound],selector);
    };
    await clickSound('.title-set','button');
    await clickSound('#set-close','button');
    await ev(scenes['run-town-shop']);
    await clickSound('[data-gbuy="0"]','cashier');
    await clickSound('#shop-refresh','coin');
    await ev('startNewRun(6);run.gold=300;startNode(Run.addRoom("shop",true).id)');
    await clickSound('[data-food="5"]','cashier');
    await clickSound('[data-buy="0"]','button');
    await clickSound('#reward-back','button');
    await ev(scenes['run-reward-gear']);
    await clickSound('[data-id="hunter"]','button');
    await clickSound('[data-m="'+await ev('run.party.members[0].key')+'"]','button');
    await clickSound('#reward-ok','equip');
    assert.deepEqual(errors,[]);
    console.log('  통과  소리 7곡·음량 저장·음소거·연타·화면 전환과 복귀 '+w+'×'+h);
    return 0;
  } catch(e) {
    console.log('  실패  소리 '+w+'×'+h,e.stack);
    return 1;
  } finally {
    page.off('pageerror',report);
    await page.evaluate(old => old===null ? localStorage.removeItem(Settings.KEY) : localStorage.setItem(Settings.KEY,old),saved);
    await page.reload();
  }
};
