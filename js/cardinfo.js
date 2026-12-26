// 카드 설명 (화면 전용): 카드 글(계산된 수치), 대상 표기, 설명 창의 줄. 전투 화면(js/battleview.js)과 정비 화면(js/partyview.js)이 함께 쓴다
// st = 전투 상태 (전투 밖이면 null: 손패·보존 장수에 따른 값은 기본으로)
const CardInfo = {
  // 카드 글: 계산된 수치만 (U21). 기본 스탯일 때보다 크면 초록, 작으면 빨강 (U22)
  // card = 그 카드 (힘 모으기처럼 카드에 따라 달라지는 특성용). 상태의 양은 저주 손길(+턴)까지 넣어 보여 준다
  fxText: function (owner, list, card, st) {
    if (st && owner && owner.side === "ally") owner.handN = st.hand.length; // 넘치는 손 (손패에 있는 이 카드 포함)
    let last = ""; // 바로 앞 효과의 칸 조건: 같으면 "3·4열:"을 되풀이하지 않는다
    return list.map(function (f) {
      let v = null;
      if (owner) f = Trait4.fx(owner, f); // 쏟아지는 손: 장착한 정수의 수
      const statBase = function (s) { return s === "maxHp" ? GAME_RULES.baseHp : GAME_RULES["base" + s.charAt(0).toUpperCase() + s.slice(1)]; };
      const baseOf = function () { return Math.floor(statBase(f.stat) * f.k + (f.plus ? statBase(f.plus.stat) * f.plus.k : 0)); };
      if (f.perRetain || f.perPlayed) f = Fx.adjust(st, f, null); // 무거운 책: 지금 보존 중인 손패만큼, 시간의 칼날: 이번 턴 쓴 카드만큼
      const mark = function (x, base) { return x !== base ? '<b class="' + (x > base ? "up" : "down") + '">' + x + "</b>" : x; };
      if (f.op === "sacrifice") v = Fx.sacrificeAmount(owner, f);
      else if (f.op === "status") v = mark(Fx.statusAmount(owner, f), f.stat ? baseOf() : f.n);
      else if (f.fromShield || f.stat === "lostHp" || f.perRetain || f.perPlayed) v = Fx.calc(owner, null, f, card); // 방패 돌진: 지금 방어막, 붉은 갑주: 잃은 체력, 무거운 책: 보존 장수
      else if (f.stat) v = mark(Fx.calc(owner, null, f, card), baseOf());
      else if (f.n !== undefined) v = f.n;
      if (f.op === "onKill") v = CardInfo.fxText(owner, f.fx, card, st);
      let s = f.text !== undefined ? f.text : TEXT.fx[f.op] ? TEXT.fx[f.op](v, f, owner) : ""; // text = 카드 글을 이 글로 (빈 글이면 숨김)
      if (s && f.text === undefined && TEXT.fxTo[f.to]) s += TEXT.fxTo[f.to]; // (자신)·(뒤 칸 아군)
      // 칸 조건: 지금 칸이 맞으면 밝게, 아니면 흐리게
      const same = f.ownerPos && String(f.ownerPos) === last;
      last = String(f.ownerPos || "");
      return f.ownerPos ? '<span class="' + (Pos.ok(owner, f) ? "pos-on" : "pos-off") + '">' + (same ? "" : TEXT.ownerPos(f.ownerPos)) + s + "</span>" : s;
    }).filter(Boolean).join(", ");
  },

  targetLabel: function (d) {
    if (d.refund) return TEXT.battle.refundTarget;
    const t = TEXT.target[d.target];
    return typeof t === "function" ? t(d.n || 1) : (t || "");
  },

  // 카드 데이터 d의 글 전체 (뽑힘·버림 효과 포함)
  text: function (d, owner, card, st) {
    const T = TEXT.battle;
    return CardInfo.fxText(owner, d.fx, card, st) + (d.freeAfter ? "<br>" + T.freeAfter[d.freeAfter] : "") + (d.refund ? "<br>" + T.refund(d.refund) : "") + (d.noPullCut ? ", " + T.noPullCut(d.noPullCut) : "") + (d.onDrawn ? "<br>" + T.onDrawn + CardInfo.fxText(owner, d.onDrawn, card, st) : "") + (d.onDiscard ? "<br>" + T.onDiscard + CardInfo.fxText(owner, d.onDiscard, card, st) : "");
  },
  // 설명 창의 줄: [비용 · 종류 · 대상], [표시] 카드 글. 표시와 본문의 키워드는 눌렀을 때만 풀이한다. cost = 지금 비용 (없으면 원래 비용)
  lines: function (d, owner, card, st, tag, cost) {
    const fallback = (d.fx || []).some(f => f.op === "courtBreak") ? " · " + TEXT.fx.courtFallback : "";
    const T = TEXT.battle, text = (tag ? "[" + tag + "] " : "") + CardInfo.text(d, owner, card, st) + fallback;
    const head = [T.costLabel(cost === undefined ? d.cost : cost, d.cost), TEXT.cardType[d.type], CardInfo.targetLabel(d)];
    // 설명 창에서 효과 이름과 수치가 서로 다른 줄로 떨어지지 않게 한다. 키워드는 계속 누를 수 있다.
    const grouped = text.replace(/(?:물리 피해|마법 피해|피해|방어막|회복|행동력|뽑기|비축|연타|희생|밀기|당기기) [+-]?(?:<b class="(?:up|down)">\d+<\/b>|\d+)(?:%|턴|장|회|칸)?/g, '<span class="fx-value">$&</span>');
    return ['<span class="ci-head">' + head.filter(Boolean).map(part => "<span>" + part + "</span>").join(" · ") + "</span>",
      '<span class="ci-text">' + Kw.mark(grouped) + "</span>"];
  },
  // 정비 화면용: 파티 대원(없으면 기본 스탯)을 전투 유닛 모양으로 (특성·장비 포함)
  unitOf: function (p, m) {
    const a = m ? Party.battleAllies(p).find(function (x) { return x.key === m.key; }) : { key: "x", name: "" };
    return BattleState.makeUnit({ nextUid: 0 }, "ally", a, 1);
  },
  // 정수 하나의 설명 줄: 특성, 카드마다 이름·장수 + 위 lines (owner = 그 대원 유닛, 보유 칸 정수면 기본 스탯)
  // e = 정수 키 또는 { key, lv } (강화 반영: 카드는 강화된 수치, 끝에 강화 ①②③ 목록)
  essLines: function (e, owner) {
    const key = EssUp.keyOf(e), lv = EssUp.lv(e), d = GAME_ESSENCES[key], T = TEXT.battle, out = [];
    if (d.trait) out.push('<b class="kw-kw">' + T.trait + " · " + d.trait.name + "</b> " + Kw.mark(d.trait.desc));
    if (EssUp.can(key)) out.push('<div class="ci-up"><b>' + T.upTitle(lv, EssUp.max(key)) + "</b>" + ESSENCE_UP[key].slice(0, EssUp.max(key)).map(function (s, i) {
      return '<div class="' + (i < lv ? "on" : "") + '">' + T.upStep(i, i < lv) + " " + Kw.keepPercent(s.d) + "</div>";
    }).join("") + "</div>");
    else if (ESSENCE_GROUPS.event.includes(key)) out.push('<div class="ci-up">' + T.upEvent +
      EssUp.steps(key, lv).map(s => '<div class="on">✓ ' + Kw.keepPercent(s.d) + '</div>').join("") + "</div>");
    else out.push('<div class="ci-up">' + (TOWN_GUESTS[key] ? TEXT.town.guestEss(key) : T.upNever) + "</div>");
    if (TOWN_GUESTS[key]) out.push('<div class="guest-build">' + TEXT.town.guestBuild[key] + '</div>');
    return out.concat(CardInfo.essCards(e, owner));
  },
  essCards: function (e, owner) {
    const T = TEXT.battle, out = [];
    EssUp.cards(e).forEach(function (c) {
      const cd = GAME_CARDS[c.id];
      out.push('<div class="ci-card t-' + cd.type + '">' + itemArt("card", c.id) + '<b>' + cd.name + " ×" + c.n + "</b>" + CardInfo.lines(cd, owner, null, null, cd.once ? T.tagOnce : cd.retain ? T.tagRetain : "").map(function (l) { return "<div>" + l + "</div>"; }).join("") + "</div>");
    });
    return out;
  },
};
