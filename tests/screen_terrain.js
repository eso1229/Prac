// 실제 지도 → 지형 안내 → 연전 → 두 번 선택. 승리 조건만 앞당긴다.
'use strict';
module.exports = async function terrainCheck(page, w, h) {
  const bad = [];
  const start = list => page.evaluate(terrain => {
    startNewRun(8);
    const room = run.rooms.find(n => n.type === 'battle');
    room.terrain = terrain;
    startNode(room.id);
  }, list);
  const win = () => page.evaluate(() => {
    const st = BattleView.st;
    st.enemies.forEach(e => e.hp = 0);
    Combat.result(st);
    BattleView.refresh();
  });
  await start([]);
  if (await page.$('.terrain-notice')) bad.push('지형 없는 전투');
  await start(['dark']);
  if (!(await page.isVisible('.terrain-notice'))) bad.push('시작 안내');
  await page.waitForSelector('.terrain-notice', {state:'detached',timeout:4500});
  await page.click('.b2-terrain');
  if (!(await page.isVisible('.b2-pbox .terrain-line'))) bad.push('다시 열기');
  await start(['graveyard','wail']);
  await page.waitForTimeout(250);
  if (!await page.evaluate(() => {
    const p = document.querySelector('.terrain-notice'), r = p.getBoundingClientRect();
    return p.querySelectorAll('.terrain-line').length === 2 && Math.abs(r.top + r.height/2 - innerHeight/2) < 2;
  })) bad.push('중앙 안내 2종');
  await win();
  if (!await page.evaluate(() => !run.pendingReward && run.room.grave === 1 && !document.querySelector('.terrain-notice'))) bad.push('첫 승리 정산 대기');
  await page.click('.b2-close');
  if (!(await page.textContent('.terrain-notice')).includes('2 / 2')) bad.push('둘째 전투');
  await win();
  await page.click('.b2-close');
  if (await page.locator('.reward-list [data-id]').count() !== 6) bad.push('후보 6개');
  for (const who of [':not([disabled])', '[data-m="inv"]']) {
    await page.locator('.reward-list [data-id]').last().click();
    if (await page.textContent('#result .ptrait') !== '받을 대원을 고른다') bad.push('정수 수령 안내');
    await page.locator('#result [data-m]' + who).first().click();
    await page.click('#reward-ok');
    if (who.startsWith(':')) {
      await page.evaluate('showTitle(); tryResume(false)');
      if (await page.locator('.reward-list [data-id]').count() !== 5) bad.push('저장 후 남은 후보');
    }
  }
  if (!await page.evaluate(() => !run.pendingReward && !run.inNode && run.party.inv.length === 1 && run.party.members[0].essences.length === 1 && !document.getElementById('map').hidden)) bad.push('두 개 선택 후 지도');
  const overflow = await page.evaluate(() => {
    const prev = Settings.get("text"), errors = [];
    const keys = Object.keys(GAME_ESSENCES).filter(k => GAME_ESSENCES[k].trait && !k.startsWith("dev"));
    for (const zoom of [1, 1.3]) {
      Settings.set("text", zoom);
      for (const picks of [undefined, 2]) {
        run.pendingReward = {choices:keys, picks};
        showReward();
        const buttons = document.querySelectorAll(".ess-offer");
        if (buttons.length !== keys.length) errors.push("정수 누락");
        buttons.forEach(btn => {
          const see = btn.nextElementSibling;
          if (!see?.matches(".ess-see") || Math.abs(see.offsetHeight - btn.offsetHeight) > 1) errors.push("카드 보기 높이 " + btn.dataset.id);
          const line = btn.querySelector(".offer-cards");
          const k = btn.dataset.id, kind = GAME_ENEMIES[k] ? TEXT.run.monster : TEXT.run.common;
          if (!line || line.textContent !== TEXT.party.cardList(GAME_ESSENCES[k].cards) ||
              line.scrollWidth > line.clientWidth + 1 || line.clientHeight > 19) errors.push("카드 " + k);
          if (btn.querySelector(".offer-trait") || btn.querySelector(".rkind").textContent !== kind + " · " + TEXT.grade[GAME_ESSENCES[k].grade]) errors.push(k);
        });
        document.querySelectorAll(".offer-title > span[class^='g-']").forEach(el => {
          const range = document.createRange();
          range.selectNodeContents(el);
          if (range.getClientRects().length > 1 || el.scrollWidth > el.clientWidth + 1 || el.closest("button").scrollWidth > el.closest("button").clientWidth + 1) errors.push(el.textContent);
        });
      }
    }
    Settings.set("text", prev);
    run.pendingReward = null;
    document.getElementById("result").hidden = true;
    showMap();
    return errors;
  });
  if (overflow.length) bad.push("정수 이름 줄바꿈 또는 잘림 " + overflow.join(", "));
  console.log(`  ${bad.length ? '실패' : '통과'}  지형 안내와 공동묘지 합산 ${w}×${h} ${bad.join(', ')}`);
  return bad.length ? 1 : 0;
};
