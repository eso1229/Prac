// 실제 터치 순서로 검사한다. 마우스 이벤트만 보내면 포인터 취소와 뒤따르는 클릭을 놓친다.
'use strict';
const assert = require('node:assert/strict');
module.exports = async function dragCheck(page, w, h) {
  const touch = await page.context().newCDPSession(page);
  const errors = [], report = e => errors.push(e.message);
  page.on('pageerror', report);
  const card = '.b2-hand .b2-card', enemy = '.b2-slot.enemy[data-pos="2"]';
  const ally = '.b2-slot.ally[data-pos="2"]', first = '.b2-slot.ally[data-pos="1"]';
  const start = id => page.evaluate(id => {
    BattleFx.instant = true;
    Settings.set('tips', true);
    BattleView.open({allies:DEV_SETUPS.targets.allies.slice(0,2), enemies:[{key:'dummy'},{key:'dummy'}]}, 3);
    const s = BattleView.st;
    s.ap = 70;
    s.hand = [{uid:900, id, owner:s.allies[0].uid}];
    BattleView.render();
  }, id);
  const snapshot = () => page.evaluate(() => {
    const s = BattleView.st;
    return {ap:s.ap, cards:s.hand.length, picks:BattleView.picks.slice(), sel:BattleView.sel,
      hp:s.enemies.map(u=>u.hp), shield:s.allies.map(u=>u.shield), pop:!!document.querySelector('.b2-pop:not([hidden])')};
  });
  const point = async selector => {
    const r = await page.locator(selector).boundingBox();
    return {x:r.x+r.width/2,y:r.y+r.height/2};
  };
  const send = (type, p) => touch.send('Input.dispatchTouchEvent',{type,touchPoints:p ? [p] : []});
  const aim = async target => {
    const from = await point(card);
    const to = typeof target === 'string' ? await point(target) : target;
    await send('touchStart',from);
    await send('touchMove',{x:from.x,y:from.y-25});
    await send('touchMove',to);
  };
  const release = async (type='touchEnd') => {
    await send(type);
    assert.equal(await page.locator('.drag-layer,.drag-over,.drag-preview,.drag-source').count(),0);
    return snapshot();
  };
  const drag = async target => { await aim(target); return release(); };
  try {
    await page.reload();
    await start('basicAttack');
    const before = await snapshot();
    await send('touchStart',await point(card));
    await page.locator('.b2-pop').waitFor({state:'visible',timeout:3000});
    await send('touchEnd');
    await page.waitForTimeout(120);
    assert.equal((await snapshot()).pop,true);
    await send('touchStart',await point('.b2-pop h3'));
    await send('touchEnd');
    await page.locator('.b2-pop').waitFor({state:'hidden',timeout:3000});
    assert.deepEqual(await snapshot(),before);
    assert.deepEqual(await drag(ally),before);
    await aim(enemy);
    await send('touchMove',await point(card));
    assert.deepEqual(await release(),before);
    await aim(enemy);
    assert.deepEqual(await release('touchCancel'),before);
    await aim(enemy);
    await page.waitForTimeout(480);
    assert.deepEqual(await snapshot(),before);
    assert.equal(await page.locator('.ready .drag-arrow').count(),1);
    assert.equal(await page.locator(enemy+' .drag-preview').count(),1);
    const attack = await release();
    assert.deepEqual(attack.hp,[before.hp[0],before.hp[1]-10]);
    assert.equal(attack.ap,60);
    assert.equal(attack.cards,0);

    await start('basicAttack');
    await page.evaluate('BattleView.st.enemies[0].status.taunt=1');
    assert.deepEqual(await drag(enemy),before);
    await page.evaluate('BattleView.st.ap=0');
    assert.deepEqual(await drag('.b2-slot.enemy[data-pos="1"]'),{...before,ap:0});
    await start('basicDefense');
    assert.deepEqual(await drag(enemy),before);
    const defense = await drag(ally);
    assert.ok(!defense.shield[0] && defense.shield[1]>0 && defense.ap===60);
    await start('chainLightning');
    assert.deepEqual(await drag(ally),before);
    const all = await drag({x:w-3,y:(await point('.b2-row.enemy')).y});
    assert.ok(all.ap===30 && all.hp.every((n,i)=>n<before.hp[i]));
    await start('crimsonArmor');
    const team = await drag({x:3,y:(await point('.b2-row.ally')).y});
    assert.ok(team.ap===50 && team.shield.every(n=>n>0));
    await start('breathe');
    assert.equal((await drag('.b2-top')).cards,0);
    await start('shieldUp');
    assert.deepEqual(await drag(enemy),before);
    const guard = await drag(ally);
    assert.deepEqual(guard.shield,[0,26]);
    assert.equal(guard.ap,55);
    await start('bpArmor');
    await page.click(card);
    await page.click(ally);
    assert.deepEqual((await snapshot()).shield,[0,24]);
    await start('devBrace');
    const self = await drag(enemy);
    assert.ok(self.shield[0]>0 && !self.shield[1]);

    await start('smShield');
    const partial = await drag(ally);
    assert.ok(partial.picks.length===1 && partial.ap===70 && partial.sel===900);
    assert.deepEqual(await drag(ally),partial);
    const both = await drag(first);
    assert.ok(both.shield.every(n=>n>0) && both.ap===50);
    await start('curseShift');
    assert.deepEqual(await drag(enemy),before);
    assert.equal((await drag(first)).picks.length,1);
    await page.click(enemy);
    assert.equal((await snapshot()).ap,60);
    await start('discharge');
    await page.evaluate('BattleView.st.enemies[1].status.shock=1');
    assert.deepEqual(await drag({x:w-3,y:(await point(enemy)).y}),before);
    assert.equal((await drag(enemy)).ap,60);
    assert.deepEqual(errors,[]);
    console.log('  통과  카드 끌기와 취소, 진영·복수 대상, 도발과 방전 '+w+'×'+h);
    return 0;
  } catch(e) {
    console.log('  실패  카드 끌기 '+w+'×'+h,e.stack);
    return 1;
  } finally {
    await touch.detach();
    page.off('pageerror',report);
  }
};
