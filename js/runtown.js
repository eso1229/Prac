// 마을 규칙 (content/town.md, 구현 47번). 화면 요소는 다루지 않는다 (화면은 js/townview.js)
// run.town = { act: 방금 돌파한 막 } 마을에 있는 동안만 있다. 다음 막(run.act)은 이미 정해져 있다
Object.assign(Run, {
  // 막 보스를 쓰러뜨렸다 (다음 막이 있을 때): 마을 도착, 살아 있는 대원 모두 체력 최대로
  arriveTown: function (act) {
    run.town = { act: act };
    if (TOWN_CONFIG.heal) run.party.members.forEach(function (m) { m.hp = m.maxHp; });
  },
  inTown: function () { return !!run.town; },
  // [출발]: 마을을 떠나 다음 막 탐색으로
  leaveTown: function () {
    if (!run.town) return false;
    run.town = null;
    return true;
  },
  // 게시판: 다음 막 보스 { key, name, note(게시판 글), hint(기믹 한 줄) }
  board: function () {
    const k = Run.bossKey(run.act), d = GAME_ENEMIES[k];
    return { key: k, name: d.name, note: d.boardNote || "", hint: d.boardHint || (d.passiveName ? d.passiveName + ": " + d.passiveDesc : "") };
  },
});
