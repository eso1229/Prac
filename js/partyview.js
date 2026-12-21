// 파티 화면 (구현 9번~): 대원 목록과 체력. 10번에서 정수 장착(슬롯·보유 칸)이 붙는다.
// 규칙은 js/engine/party.js에 있고 여기서는 그리고 입력만 넘긴다. 17번 전까지는 개발자 메뉴로 연다.
const PartyView = {
  party: null, msg: "",

  open: function (party, msg) {
    PartyView.party = party;
    PartyView.msg = msg || "";
    showScreen("party2");
    PartyView.render();
  },

  render: function () {
    const p = PartyView.party, T = TEXT.party, el = document.getElementById("party2");
    el.innerHTML =
      '<div class="p2-top"><span>' + T.title + "</span><span>" + T.count(p.members.length, GAME_RULES.partyMax) + "</span></div>" +
      (PartyView.msg ? '<div class="p2-msg">' + PartyView.msg + "</div>" : "") +
      '<div class="p2-members">' + (p.members.length ? p.members.map(PartyView.memberHtml).join("") : '<div class="p2-empty">' + T.allDead + "</div>") + "</div>" +
      '<div class="p2-bottom"><button class="p2-battle"' + (p.members.length ? "" : " disabled") + ">" + T.testBattle + '</button><button class="p2-close">' + T.close + "</button></div>";
    PartyView.bind(el);
  },

  memberHtml: function (m, i) {
    const pct = Math.max(0, Math.round(100 * m.hp / m.maxHp));
    return '<div class="p2-member" data-key="' + m.key + '" style="--c:' + (ALLY_COLORS[i] || "#888") + '">' +
      '<div class="p2-pos">' + (i + 1) + (i === 0 ? "<small>" + TEXT.battle.front + "</small>" : "") + "</div>" +
      '<div class="p2-info"><div class="p2-name">' + Party.fullName(m) + "</div>" +
        '<div class="p2-hpbar"><div class="p2-hpfill" style="width:' + pct + '%"></div></div>' +
        '<div class="p2-stats">' + TEXT.party.stats(m) + "</div></div>" +
      "</div>";
  },

  bind: function (el) {
    el.querySelector(".p2-close").onclick = function () { showTitle(); };
    el.querySelector(".p2-battle").onclick = function () { PartyView.testBattle(); };
  },

  // 파티로 시험 전투 (개발용): 끝나면 체력과 사망을 파티에 반영하고 돌아온다
  testBattle: function () {
    const p = PartyView.party;
    BattleView.open({ allies: Party.battleAllies(p), enemies: DEV_SETUPS.full.enemies }, Rng.int(p.rng, 1, 999999), function (st) {
      const dead = Party.afterBattle(p, st);
      PartyView.open(p, dead.length ? TEXT.party.died(dead.map(Party.fullName).join(", ")) : "");
    });
  },
};
