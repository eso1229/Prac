// 실제 새로고침과 버튼 입력으로 저장 시점을 확인한다.
'use strict';
const assert = require('node:assert/strict');

module.exports = async function (page, w, h) {
  const errors = [], error = e => errors.push(e.message);
  page.on('pageerror', error);
  const ev = s => page.evaluate(s);
  const resume = async () => {
    await page.reload();
    await ev('BattleFx.instant = true');
    await page.click('#title .cstart');
  };
  try {
    await ev('startNewRun(5); run.gold=67; saveRun(); run.gold=79; saveRun(); showTitle()');
    for (const raw of ['invalid', '{"v":5,"run":{"act":1}}', '']) {
      await page.evaluate(t => localStorage.setItem(SaveData.KEY, t), raw);
      await page.click('#title .cstart');
      assert.equal(await ev('localStorage.getItem(SaveData.KEY)'), raw);
      await page.click('#load-error button:last-child');
    }
    await page.click('#title .cstart');
    await page.click('#load-error button:nth-of-type(2)');
    assert.equal(await ev('run.gold'), 67);
    await ev('var setter=Storage.prototype.setItem; Storage.prototype.setItem=()=>{throw Error("quota")}; run.gold=24; saveRun()');
    assert(await page.isVisible('#save-error'));
    await ev('Storage.prototype.setItem=setter');
    await page.click('#save-error');
    assert.equal(await ev('SaveData.read(localStorage.getItem(SaveData.KEY)).gold'), 24);

    await ev('run.party.soul=9; saveRun(); openParty(); PartyView.askLevel(run.party.members[0].key)');
    await page.locator('#party2 .p2-stat').first().click();
    await resume();
    assert.deepEqual(await ev('[run.party.members[0].lv,run.party.soul]'), [2,6]);
    await ev('Gear.gain(run.party,"quiltedArmor"); openParty(); PartyView.tab="gear"; PartyView.render()');
    await page.click('#party2 .p2-chip[data-gi="0"]');
    await page.locator('#party2 .p2-member').first().click();
    await resume();
    assert.equal(await ev('run.party.members[0].gear.body.key'), 'quiltedArmor');

    await ev('startNewRun(5);startNode(Run.explore()[0]);Combat.endTurn(BattleView.st)');
    const food = await ev('run.food');
    await resume();
    assert.deepEqual(await ev('[BattleView.st.turn,run.food]'), [1,food]);
    await ev('BattleView.st.enemies.forEach(e=>e.hp=0);Combat.result(BattleView.st);BattleView.refresh()');
    const reward = await ev('[run.gold,run.party.soul,run.pendingReward.choices,run.wins]');
    assert.equal(reward[3], 1);
    await ev('BattleView.refresh()');
    await resume();
    assert.deepEqual(await ev('[run.gold,run.party.soul,run.pendingReward.choices,run.wins]'), reward);
    await page.click('#reward-skip');
    await page.click('#reward-skip-ok');
    await resume();
    assert.deepEqual(await ev('[run.pendingReward,run.wins]'), [null,1]);

    // 2막 세 번째 방. 전투와 도굴 상자 사이에 창이 닫혀도 지도에서 미완료 절차로 돌아간다.
    await ev(`Run.create(5); run.act=2; Party.recruit(run.party); run.food=59; Run.explore();
      for (const id of ['a2r3','a2r7']) { Run.enter(id); Run.resolve(); Run.explore(); }
      Run.node('a2r8').terrain=['graverob']; showMap(); startNode('a2r8');
      BattleView.st.enemies.forEach(e=>e.hp=0); Combat.result(BattleView.st); BattleView.refresh()`);
    await page.click('.b2-close');
    const progress = () => ev('[run.food,run.gold,run.party.soul,run.wins,run.done,Run.chase().left,run.inNode]');
    const paid = await progress();
    assert.deepEqual(paid.slice(3),[1,2,4,'a2r8']);
    const options = await ev('run.pendingReward.choices');
    await ev('showScreen("map")');
    await page.click('.mb-room.at');
    assert.equal(await page.textContent('#mb-resume'),'보상 확인');
    await page.click('#mb-resume');
    assert.deepEqual(await ev('run.pendingReward.choices'),options);
    await page.click('#reward-skip');
    await page.click('#reward-skip-ok');
    assert(await page.isVisible('#chest-open'));
    await ev('showScreen("map")');
    await page.click('.mb-room.seen.battle.at');
    assert.equal(await page.textContent('#mb-resume'),'상자 확인');
    assert.equal(await page.locator('.mb-far,#mb-go').count(),0);
    await page.click('#mb-resume');
    assert(await page.isVisible('#chest-pass'));
    assert.deepEqual(await progress(),paid);
    await resume();
    assert(await page.isVisible('#chest-pass'));
    assert.deepEqual(await progress(),paid);
    await page.click('#chest-pass');
    assert.deepEqual(await ev('[run.inNode,run.map.at,run.done,Run.chase().left,run.wins,run.food]'),[null,'a2r8',3,3,1,paid[0]]);
    await page.click('.mb-room.revisit.start');
    await page.click('#mb-go');
    assert.deepEqual(await ev('[run.map.at,run.food,run.wins]'),['a2r1',paid[0]-1,1]);

    await ev('startNewRun(5);startNode(Run.explore()[0]);BattleView.st.allies.forEach(a=>a.hp=0);Combat.result(BattleView.st);BattleView.refresh()');
    assert.equal(await ev('hasSave()'), false);
    await page.reload();
    assert.equal(await page.locator('#title .cstart').first().textContent(), await ev('TEXT.run.newRun'));
    assert.deepEqual(errors, []);
    console.log('  통과  저장 복구·정비·승패 재접속 ' + w + '×' + h);
    return 0;
  } catch (e) {
    console.error('  실패  저장 재접속', e);
    return 1;
  } finally { page.off('pageerror', error); }
};
