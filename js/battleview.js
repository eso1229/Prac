// 새 전투 화면 (구현 5번~). 새 엔진(Combat)의 상태를 그리고 입력을 엔진에 넘긴다.
// 엔진 규칙은 여기서 만들지 않는다. 17번에서 본 게임 흐름과 연결하기 전까지는 개발자 메뉴로 연다.
// 배치는 content/ui.md: U1(위→아래 순서) U2(마주보기) U3(유닛 칸) U5(손패) U6(행동력) U7(더미) U8(로그) U9(턴 종료) U12(탭-탭) U15(대원 색) U19(못 쓰는 이유) U21(계산된 수치) U32(종류 색)
const ALLY_COLORS = ["#c9783a", "#5a9bd4", "#7fb069", "#b07cc6"]; // 대원 고유 색 (파티 순서)
const UNIT_ICONS = { // 그림 대신 단순한 실루엣 (U75)
  ally: '<circle cx="12" cy="7" r="4"/><path d="M4 22c0-6 3.5-10 8-10s8 4 8 10z"/>',
  enemy: '<path d="M12 2C7 2 4 5.5 4 10c0 2.5 1 4.2 2.5 5.3V19h3v-2h1v2h3v-2h1v2h3v-3.7C19 14.2 20 12.5 20 10c0-4.5-3-8-8-8z"/>' +
    '<circle cx="9" cy="10" r="2" class="hole"/><circle cx="15" cy="10" r="2" class="hole"/>',
};

const BattleView = {
  st: null, setup: null, sel: null, logs: [], carry: 0,

  // 시험 전투 열기 (개발자 메뉴)
  open: function (setup, seed) {
    BattleView.setup = setup;
    BattleView.st = Combat.begin({ seed: seed, allies: setup.allies, enemies: setup.enemies });
    BattleView.sel = null;
    BattleView.logs = [];
    showScreen("battle2");
    BattleView.refresh();
  },

  // 엔진 이벤트를 꺼내 로그로 바꾸고 다시 그린다 (8번에서 이벤트를 연출로 재생한다)
  refresh: function () {
    const st = BattleView.st, T = TEXT.battle;
    Events.take(st).forEach(function (e) {
      const u = e.unit ? BattleState.unitById(st, e.unit) : null;
      if (e.type === "turn" && e.side === "ally") BattleView.logs.push(T.logTurn(e.turn));
      else if (e.type === "ap") BattleView.carry = e.from;
      else if (e.type === "play") BattleView.logs.push(T.logPlay(BattleState.unitById(st, e.owner).name, GAME_CARDS[e.id].name));
      else if (e.type === "damage") BattleView.logs.push(T.logDamage(u.name, e.amount, e.blocked));
      else if (e.type === "shield" && e.amount > 0) BattleView.logs.push(T.logShield(u.name, e.amount));
      else if (e.type === "death") BattleView.logs.push(T.logDeath(u.name));
    });
    BattleView.render();
  },

  color: function (unit) { return ALLY_COLORS[BattleView.st.allies.indexOf(unit)] || "#888"; },

  // ---- 그리기 ----
  render: function () {
    const st = BattleView.st, T = TEXT.battle, el = document.getElementById("battle2");
    const selCard = BattleView.sel !== null ? Combat.card(st, BattleView.sel) : null;
    const targets = selCard ? Combat.targets(st, selCard) : [];
    const anyPlayable = st.hand.some(function (c) { return !Combat.cannotPlay(st, c); });
    el.innerHTML =
      '<div class="b2-top"><span>시험 전투</span><span>' + T.turnLabel(st.turn) + "</span></div>" +
      '<div class="b2-row enemy">' + [1, 2, 3, 4].map(function (p) { return BattleView.slotHtml("enemy", p, targets); }).join("") + "</div>" +
      '<div class="b2-vs"></div>' +
      '<div class="b2-row ally">' + [4, 3, 2, 1].map(function (p) { return BattleView.slotHtml("ally", p, targets); }).join("") + "</div>" +
      '<div class="b2-log">' + (selCard && Combat.needsTarget(selCard) ? T.pickTarget : (BattleView.logs[BattleView.logs.length - 1] || "")) + "</div>" +
      '<div class="b2-hand">' + st.hand.map(function (c, i) { return BattleView.cardHtml(c, i, st.hand.length); }).join("") + "</div>" +
      '<div class="b2-bottom">' +
        '<div class="b2-piles">' + ["deck", "discard", "exile"].map(function (k) {
          return '<button class="b2-pile" data-pile="' + k + '">' + T[k] + " " + st[k].length + "</button>";
        }).join("") + "</div>" +
        BattleView.apHtml() +
        '<button class="b2-end' + (anyPlayable ? "" : " glow") + '">' + T.endTurn + "</button>" +
      "</div>" +
      (st.over ? BattleView.resultHtml() : "") +
      '<div class="b2-toast" hidden></div><div class="b2-pop" hidden></div>';
    BattleView.bind(el);
  },

  slotHtml: function (side, pos, targets) {
    const st = BattleView.st, u = BattleState.unitAt(st, side, pos);
    if (!u) return '<div class="b2-slot empty" data-pos="' + pos + '"></div>';
    const pct = Math.max(0, Math.round(100 * u.hp / u.maxHp));
    const can = targets.indexOf(u.uid) >= 0;
    const style = side === "ally" ? ' style="--c:' + BattleView.color(u) + '"' : "";
    return '<div class="b2-slot ' + side + (can ? " can" : "") + '" data-pos="' + pos + '" data-uid="' + u.uid + '"' + style + ">" +
      '<div class="b2-intent"></div>' +
      (pos === 1 ? '<span class="b2-front">' + TEXT.battle.front + "</span>" : "") +
      '<svg class="b2-icon" viewBox="0 0 24 24">' + UNIT_ICONS[side] + "</svg>" +
      '<div class="b2-name">' + u.name + "</div>" +
      '<div class="b2-hpbar"><div class="b2-hpfill" style="width:' + pct + '%"></div>' +
        (u.shield ? '<span class="b2-shield">' + u.shield + "</span>" : "") + "</div>" +
      '<div class="b2-hp">' + u.hp + "/" + u.maxHp + "</div>" +
      '<div class="b2-status"></div>' +
      "</div>";
  },

  cardHtml: function (c, i, n) {
    const st = BattleView.st, d = Combat.data(c), owner = BattleState.unitById(st, c.owner);
    const off = Combat.cannotPlay(st, c);
    const text = d.fx.map(function (f) {
      const v = Combat.amount(owner, f), base = Math.floor(GAME_RULES["base" + f.stat.charAt(0).toUpperCase() + f.stat.slice(1)] * f.k);
      const cls = v > base ? "up" : v < base ? "down" : "";
      return TEXT.fx[f.op](cls ? '<b class="' + cls + '">' + v + "</b>" : v, f.kind);
    }).join(", ");
    // 손패가 넓이를 넘으면 겹친다 (U5): 카드 폭 64, 화면 폭 344 기준
    const overlap = n > 5 ? Math.min(0, (344 - n * 64) / (n - 1) - 4) : 0;
    return '<div class="b2-card t-' + d.type + (BattleView.sel === c.uid ? " sel" : "") + (off ? " off" : "") + '" data-uid="' + c.uid + '"' +
      ' style="--c:' + BattleView.color(owner) + (i && overlap ? ";margin-left:" + overlap + "px" : "") + '">' +
      '<div class="b2-band"></div>' +
      '<div class="b2-cost">' + Combat.cost(st, c) + "</div>" +
      '<div class="b2-cname">' + d.name + "</div>" +
      '<div class="b2-ctext">' + text + "</div>" +
      '<div class="b2-owner">' + owner.name + "</div>" +
      "</div>";
  },

  // 행동력 원형 게이지 (U6): 이월된 양은 어두운 색, 이번 턴에 받은 양은 밝은 색
  apHtml: function () {
    const st = BattleView.st, C = 2 * Math.PI * 22;
    const carry = Math.min(BattleView.carry, st.ap), fresh = st.ap - carry;
    const arc = function (from, len, cls) {
      return '<circle r="22" cx="26" cy="26" class="' + cls + '" stroke-dasharray="' + (C * len / st.apMax) + " " + C + '" stroke-dashoffset="' + (-C * from / st.apMax) + '"/>';
    };
    return '<div class="b2-ap"><svg viewBox="0 0 52 52"><circle r="22" cx="26" cy="26" class="bg"/>' +
      arc(0, carry, "carry") + arc(carry, fresh, "fresh") + "</svg>" +
      '<div class="b2-apnum">' + st.ap + "<small>/" + st.apMax + "</small></div></div>";
  },

  resultHtml: function () {
    const T = TEXT.battle, win = BattleView.st.over === "win";
    return '<div class="b2-result"><div class="b2-rbox"><h3>' + (win ? T.winTitle : T.loseTitle) + "</h3><p>" + (win ? T.win : T.lose) + "</p>" +
      '<button class="b2-again">' + T.again + '</button><button class="b2-close">' + T.close + "</button></div></div>";
  },

  // ---- 입력 ----
  bind: function (el) {
    const st = BattleView.st;
    el.querySelectorAll(".b2-card").forEach(function (b) {
      b.onclick = function (ev) { ev.stopPropagation(); BattleView.tapCard(+b.dataset.uid); };
    });
    el.querySelectorAll(".b2-slot[data-uid]").forEach(function (b) {
      b.onclick = function (ev) { ev.stopPropagation(); BattleView.tapUnit(+b.dataset.uid); };
    });
    el.querySelector(".b2-end").onclick = function (ev) {
      ev.stopPropagation();
      BattleView.sel = null;
      Combat.endTurn(st);
      BattleView.refresh();
    };
    el.querySelectorAll(".b2-pile").forEach(function (b) {
      b.onclick = function (ev) { ev.stopPropagation(); BattleView.showPile(b.dataset.pile); };
    });
    el.querySelector(".b2-log").onclick = function (ev) { ev.stopPropagation(); BattleView.showLog(); };
    const again = el.querySelector(".b2-again");
    if (again) {
      again.onclick = function () { BattleView.open(BattleView.setup, Math.floor(Math.random() * 1000000)); };
      el.querySelector(".b2-close").onclick = function () { showTitle(); };
    }
    el.onclick = function () { if (BattleView.sel !== null) { BattleView.sel = null; BattleView.render(); } }; // 빈 곳: 취소 (U18)
  },

  tapCard: function (uid) {
    const st = BattleView.st, c = Combat.card(st, uid);
    const why = Combat.cannotPlay(st, c);
    if (why) { BattleView.sel = null; BattleView.render(); BattleView.toast(why); return; }
    if (BattleView.sel === uid) {
      if (!Combat.needsTarget(c)) { Combat.play(st, uid); BattleView.sel = null; BattleView.refresh(); return; } // 대상이 없는 카드: 한 번 더 탭
      BattleView.sel = null;
    } else BattleView.sel = uid;
    BattleView.render();
  },

  tapUnit: function (uid) {
    const st = BattleView.st;
    if (BattleView.sel === null) return; // 유닛 상세 보기는 뒤 단계 (U51·U52)
    if (Combat.targets(st, Combat.card(st, BattleView.sel)).indexOf(uid) < 0) return;
    Combat.play(st, BattleView.sel, uid);
    BattleView.sel = null;
    BattleView.refresh();
  },

  toast: function (text) {
    const t = document.querySelector("#battle2 .b2-toast");
    t.textContent = text;
    t.hidden = false;
    clearTimeout(BattleView.toastTimer);
    BattleView.toastTimer = setTimeout(function () { t.hidden = true; }, 1400);
  },

  popup: function (title, lines) {
    const p = document.querySelector("#battle2 .b2-pop");
    p.innerHTML = '<div class="b2-pbox"><h3>' + title + "</h3>" + (lines.length ? lines.map(function (l) { return "<div>" + l + "</div>"; }).join("") : "<div>" + TEXT.battle.pileEmpty + "</div>") + "</div>";
    p.hidden = false;
    p.onclick = function (ev) { ev.stopPropagation(); p.hidden = true; };
  },

  // 더미 목록 (U7): 덱은 순서를 알 수 없게 이름순으로
  showPile: function (k) {
    const st = BattleView.st, count = {};
    st[k].forEach(function (c) {
      const key = GAME_CARDS[c.id].name + " · " + BattleState.unitById(st, c.owner).name;
      count[key] = (count[key] || 0) + 1;
    });
    BattleView.popup(TEXT.battle[k] + " " + st[k].length, Object.keys(count).sort().map(function (key) { return key + " ×" + count[key]; }));
  },

  showLog: function () { BattleView.popup("기록", BattleView.logs.slice(-30).reverse()); },
};
