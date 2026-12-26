// 파티·정비 화면 (구현 9번~): 대원 목록과 체력, 정수 장착(10번: 슬롯 4, 보유 칸 20, 해제 없음). [장비] 탭은 js/gearview.js (36번)
// 규칙은 js/engine/party.js에 있고 여기서는 그리고 입력만 넘긴다. 런에서는 지도·휴식의 [정비]로, 개발자 메뉴에서도 연다.
// content/ui.md: U56 등급 색, U62 장착 미리보기와 확인, U63 대원 × 슬롯 4칸 격자 · 탭-탭, U71 되돌릴 수 없는 선택은 확인 창
const PartyView = {
  party: null, msg: "", sel: null, onClose: null, tab: "ess", // sel = 고른 보유 정수의 칸 번호, tab = 정수 | 장비 (js/gearview.js)

  // onClose: [닫기]에서 부른다 (런). 없으면 개발용: 시작 화면으로, [시험 전투] 버튼이 보인다
  open: function (party, msg, onClose) {
    PartyView.party = party;
    PartyView.onClose = onClose || null;
    PartyView.msg = msg || "";
    PartyView.sel = null;
    GearView.sel = null;
    PartyView.tab = "ess"; // 열 때마다 [정수] 탭부터
    showScreen("party2");
    PartyView.render();
  },

  // 확정한 변경만 저장한다. 개발용 시험 파티는 원정 저장을 건드리지 않는다.
  changed: function () {
    if (PartyView.onClose && run && PartyView.party === run.party) saveRun();
    PartyView.render();
  },

  render: function () {
    const p = PartyView.party, T = TEXT.party, el = document.getElementById("party2");
    const selEss = PartyView.sel !== null ? p.inv[PartyView.sel] : null, gear = PartyView.tab === "gear";
    el.innerHTML =
      '<div class="p2-top"><span>' + T.title + "</span><span>" + TEXT.level.soul + " " + (p.soul || 0) + " · " + T.count(p.members.length, GAME_RULES.partyMax) + "</span></div>" +
      (PartyView.msg ? '<div class="p2-msg">' + PartyView.msg + "</div>" : "") +
      '<div class="p2-tabs"><button class="p2-tab' + (gear ? "" : " on") + '" data-tab="ess">' + T.tabEss + '</button><button class="p2-tab' + (gear ? " on" : "") + '" data-tab="gear">' + T.tabGear + "</button>" +
        (run?.party === p ? RelicView.countButton(run.relics, "p2-tab") : "") + "</div>" +
      (gear ? GearView.html() + '<div class="p2-bottom">' + GearView.bottomHtml() + '<button class="p2-close">' + T.close + "</button></div>" + '<div class="p2-pop" hidden></div><div class="p2-toast" hidden></div>' : PartyView.essHtml(p, selEss));
    el.querySelectorAll(".p2-tab[data-tab]").forEach(function (b) { b.onclick = function () { PartyView.tab = b.dataset.tab; PartyView.sel = null; GearView.sel = null; PartyView.render(); }; });
    if (gear) { el.querySelector(".p2-close").onclick = function () { if (PartyView.onClose) PartyView.onClose(); else showTitle(); }; GearView.bind(el); return; }
    PartyView.bind(el);
  },
  // [정수] 탭
  essHtml: function (p, selEss) {
    const T = TEXT.party;
    return '<div class="p2-members">' + (p.members.length ? p.members.map(PartyView.memberHtml).join("") : '<div class="p2-empty">' + T.allDead + "</div>") + "</div>" +
      '<div class="p2-invhead">' + T.inv(p.inv.length, GAME_RULES.essInvMax) +
        (p.members.some(m=>m.essences.length) ? '<span class="p2-plan-hint">' + TEXT.deckChoice.hint + '</span>' : "") + "</div>" +
      '<div class="p2-inv">' + (p.inv.length ? p.inv.map(function (e, i) {
        return PartyView.chipHtml(e, ' data-inv="' + i + '"', PartyView.sel === i ? " sel" : "");
      }).join("") : '<div class="p2-none">' + T.invEmpty + "</div>") + "</div>" +
      '<div class="p2-info">' + (selEss ? '<span class="p2-ess-copy">' + PartyView.essInfo(selEss) + '<b>' + T.pickMember + '</b></span><button class="p2-cards" data-key="' + selEss.key + '">' + T.seeCards + "</button>" : "") + "</div>" +
      '<div class="p2-bottom">' +
        (selEss ? (Party.mergeTargets(p, PartyView.sel).length ? '<button class="p2-merge">' + T.merge + "</button>" : "") + '<button class="p2-discard">' + T.discard + " +" + Level.burnValue(selEss) + "</button>" : (PartyView.onClose ? "" : '<button class="p2-battle"' + (p.members.length ? "" : " disabled") + ">" + T.testBattle + "</button>")) +
        '<button class="p2-close">' + T.close + "</button></div>" +
      '<div class="p2-pop" hidden></div><div class="p2-toast" hidden></div>';
  },

  // 대원 한 줄: 칸 번호, 별칭 + 이름, 체력, 정수 슬롯 4칸. 정수를 골랐으면 장착할 수 있는 대원이 빛난다
  memberHtml: function (m, i) {
    const p = PartyView.party, pct = Math.max(0, Math.round(100 * m.hp / m.maxHp));
    const can = PartyView.sel !== null && !Party.equipBlock(p, m.key, PartyView.sel);
    const slots = [];
    for (let s = 0; s < Math.max(Level.slots(m), m.essences.length); s++) {
      const e = m.essences[s];
      slots.push(e ? PartyView.chipHtml(e, ' data-ess="' + e.key + '"', e.bench?.length && EssUp.plan(e,p.members.length).out.length ? " edited" : "", true) : '<span class="p2-slot' + (can && s === m.essences.length ? " can" : "") + '"></span>');
    }
    return '<div class="p2-member' + (can ? " can" : "") + '" data-key="' + m.key + '" style="--c:' + (ALLY_COLORS[i] || "#888") + '">' +
      '<div class="p2-pos">' + partyPortrait(m.name) + "<b>" + (i + 1) + (i === 0 ? "<small>" + TEXT.battle.front + "</small>" : "") + "</b></div>" +
      '<div class="p2-body"><div class="p2-line"><span class="p2-name">' + epiFull(m) + '</span><span class="p2-hp">' + m.hp + "/" + m.maxHp +
        (PartyView.sel === null ? ' <button class="p2-release p2-lv' + (Level.can(p, m) ? " on" : "") + '">' + TEXT.level.lv(Level.of(m)) + "</button>" : "") + // 레벨 (data/level.js)
        (PartyView.sel === null && p.members.length > 1 ? ' <button class="p2-release">' + TEXT.party.release + "</button>" : "") + "</span></div>" + // 대원 방출 (구현 51번)
        (Mark.list(m).length ? '<div class="p2-marks">' + markLine(m) + "</div>" : "") + // 각인 (축복·저주, 구현 42번)
        '<div class="p2-hpbar"><div class="p2-hpfill" style="width:' + pct + '%"></div></div>' +
        '<div class="p2-slots" style="grid-template-columns:repeat(' + Math.min(slots.length, 4) + ',minmax(0,1fr))">' + slots.join("") + "</div></div>" +
      "</div>";
  },

  // 정수 칩 (U56 등급 색)
  chipHtml: function (e, attr, cls, short) { // 장착 칸은 접미사를 줄이고, 보유 목록은 전체 이름을 표시한다.
    const d = GAME_ESSENCES[e.key] || { name: e.key, grade: "common" };
    return '<span class="p2-chip g-' + d.grade + cls + '"' + attr + ">" + itemArt("ess", e.key) + (short ? d.name.replace(/의 정수$/, "") : d.name) + (e.lv ? "+" + e.lv : "") + "</span>";
  },
  essInfo: function (e) {
    const d = GAME_ESSENCES[e.key], trait = EssUp.trait(e);
    if (!d) return e.key;
    const cards = EssUp.cards(e).map(c => '<span>' + TEXT.party.cardList([c]) + '</span>');
    return '<b>' + d.name + (e.lv ? " +" + e.lv : "") + ' · ' + TEXT.grade[d.grade] + '</b>' +
      (trait ? '<span><strong>' + trait.name + '</strong> ' + trait.desc + '</span>' : '') +
      '<span class="p2-card-list">' + cards.join("") + '</span>';
  },

  bind: function (el) {
    const p = PartyView.party;
    el.querySelector(".p2-close").onclick = function () { if (PartyView.onClose) PartyView.onClose(); else showTitle(); };
    const battle = el.querySelector(".p2-battle");
    if (battle) battle.onclick = function () { PartyView.testBattle(); };
    const cards = el.querySelector(".p2-cards");
    if (cards) cards.onclick = function (ev) { ev.stopPropagation(); PartyView.showEss(p.inv[PartyView.sel], null); };
    const merge = el.querySelector(".p2-merge");
    if (merge) merge.onclick = function () { PartyView.askMerge(PartyView.sel); };
    el.querySelectorAll(".p2-lv").forEach(function (b) { b.onclick = function (ev) { ev.stopPropagation(); PartyView.askLevel(b.closest(".p2-member").dataset.key); }; });
    el.querySelectorAll(".p2-release:not(.p2-lv)").forEach(function (b) { b.onclick = function (ev) { ev.stopPropagation(); PartyView.askRelease(b.closest(".p2-member").dataset.key); }; });
    const disc = el.querySelector(".p2-discard");
    if (disc) disc.onclick = function () { PartyView.askDiscard(PartyView.sel); };
    el.querySelectorAll(".p2-chip[data-inv]").forEach(function (c) {
      c.onclick = function (ev) {
        ev.stopPropagation();
        const i = +c.dataset.inv;
        PartyView.sel = PartyView.sel === i ? null : i;
        PartyView.render();
      };
    });
    el.querySelectorAll(".p2-chip[data-ess]").forEach(function (c) {
      c.onclick = function (ev) {
        if (PartyView.sel !== null) return; // 고른 정수가 있으면 대원 탭으로
        ev.stopPropagation();
        const mk = c.closest(".p2-member").dataset.key, mm = Party.member(p, mk);
        PartyView.showEss(mm.essences.find(function (x) { return x.key === c.dataset.ess; }), mk); // 특성과 카드 설명 (그 대원의 스탯으로)
      };
    });
    el.querySelectorAll(".p2-member").forEach(function (m) {
      m.onclick = function (ev) {
        ev.stopPropagation();
        if (PartyView.sel === null) return;
        const why = Party.equipBlock(p, m.dataset.key, PartyView.sel);
        if (why) PartyView.toast(why); else PartyView.askEquip(m.dataset.key, PartyView.sel);
      };
    });
  },

  deckPreview: function (p, memberKey, e) {
    const delta = Party.deckChange(p, memberKey, e), T = TEXT.party;
    const names = Object.assign({ total: T.deckTotal }, TEXT.cardType, { cost: T.baseMean });
    return '<span class="deck-delta">' + Object.keys(names).map(function (k) {
      return '<span>' + names[k] + '<strong>' + delta.before[k] + ' → ' + delta.after[k] + '</strong></span>';
    }).join("") + (delta.before.redraw !== delta.after.redraw ?
      '<strong class="deck-redraw">' + T.redrawGain(delta.before.redraw, delta.after.redraw) + '</strong>' : "") +
      '</span><span class="deck-added">' + delta.cards.map(function (c) {
      return '<span>' + itemArt("card", c.id) + GAME_CARDS[c.id].name + " ×" + c.n + '</span>';
    }).join("") + '</span>';
  },
  // 장착 확인 (U62·U71): 덱이 어떻게 바뀌는지 보여 주고, 해제할 수 없다고 알린다
  askEquip: function (memberKey, invIdx) {
    const p = PartyView.party, T = TEXT.party, e = p.inv[invIdx], m = Party.member(p, memberKey);
    const d = GAME_ESSENCES[e.key];
    PartyView.confirm(T.equipTitle(d.name, Party.fullName(m)), [T.equipChange(Object.assign(Party.equipPreview(p, memberKey, e.key), { cards: EssUp.cards(e).reduce(function (n, c) { return n + c.n; }, 0) })),
      PartyView.deckPreview(p, memberKey, e), d.trait ? d.trait.name + " · " + (EssUp.trait(e).desc || d.trait.desc) : "", T.burnValue(Level.burnValue(e)), "<b>" + T.noUnequip + "</b>"], T.equip, function () {
      if (Party.equip(p, memberKey, invIdx)) GameAudio.fx("equip");
      PartyView.sel = null;
      PartyView.changed();
    });
  },
  // 합치기 (구현 51번): 합칠 곳(장착한 대원·보유 칸)을 고르고 확인
  askMerge: function (invIdx) {
    const p = PartyView.party, T = TEXT.party, src = p.inv[invIdx], d = GAME_ESSENCES[src.key], pop = document.querySelector("#party2 .p2-pop");
    pop.innerHTML = '<div class="p2-pbox"><h3>' + T.mergeTitle(d.name) + "</h3><p>" + T.mergeNote + "</p>" +
      Party.mergeTargets(p, invIdx).map(function (t, j) {
        return '<button class="p2-mt" data-j="' + j + '">' + T.mergeTo(t.m ? Party.fullName(t.m) : T.invSlot, EssUp.lv(t.e)) + "<small>+" + EssUp.lv(t.e) + " → +" + (EssUp.lv(t.e) + 1) + " · " + EssUp.next(t.e) + "</small></button>";
      }).join("") + '<div class="p2-pbtns"><button class="p2-no">' + T.cancel + "</button></div></div>";
    pop.hidden = false;
    pop.querySelectorAll(".p2-mt").forEach(function (b) { b.onclick = function () {
      const e = Party.merge(p, invIdx, Number(b.dataset.j));
      pop.hidden = true; PartyView.sel = null; PartyView.changed();
      if (e) PartyView.toast(T.merged(d.name, e.lv));
    }; });
    pop.querySelector(".p2-no").onclick = function () { pop.hidden = true; };
  },
  // 대원 방출 (구현 51번): 정수는 사라지고 장비는 보유 칸으로
  askRelease: function (memberKey) {
    const p = PartyView.party, T = TEXT.party, m = Party.member(p, memberKey);
    PartyView.confirm(T.releaseTitle(Party.fullName(m)), [T.releaseNote(m.essences.length, Gear.worn(m).length)], T.releaseConfirm, function () {
      Party.release(p, memberKey);
      PartyView.changed();
      PartyView.toast(T.released(Party.fullName(m)));
    });
    // 방출 버튼과 같은 쪽에는 취소를 두고, 두 번 누른 터치가 확정으로 이어지지 않게 한다.
    const box = document.querySelector("#party2 .p2-pop .p2-pbox");
    box.classList.add("p2-dismiss");
    const ok = box.querySelector(".p2-ok");
    ok.disabled = true;
    box.querySelector(".p2-no").focus({preventScroll:true});
    setTimeout(() => { ok.disabled = false; }, 550);
  },
  // 레벨 올리기 (level.js): 무엇이 늘어나는지 보여 주고 능력치 하나를 고른다
  askLevel: function (memberKey) {
    const p = PartyView.party, L = TEXT.level, m = Party.member(p, memberKey), c = Level.cost(m), lv = Level.of(m), pop = document.querySelector("#party2 .p2-pop"), can = Level.can(p, m), nx = Level.next(p), g = Level.party(p);
    pop.innerHTML = '<div class="p2-pbox"><h3>' + Party.fullName(m) + " · " + L.lv(lv) + (c === null ? "" : " → " + (lv + 1)) + "</h3><p>" + TEXT.party.stats(m) + "</p>" +
      (c === null ? "<p>" + L.maxed + "</p>" : "<p>" + L.need(c, p.soul || 0) + "</p><p>" + L.gives(Level.gives(lv + 1).hp, Level.slotsAt(lv) + (m.seat || 0), Level.slotsAt(lv + 1) + (m.seat || 0)) + "</p>") +
      "<p>" + L.party(GAME_RULES.handSize + g.hand, GAME_RULES.apGain + g.ap) + (nx ? " " + L.next(nx) : "") + "</p>" +
      (c === null ? "" : "<p>" + (can ? L.pick : L.short) + '</p><div class="p2-pbtns">' + Level.STATS.map(function (s) { return '<button class="p2-ok p2-stat" data-s="' + s + '"' + (can ? "" : " disabled") + ">" + L.stat[s] + " +" + Level.gives(lv + 1).stat + "</button>"; }).join("") + "</div>") +
      '<div class="p2-pbtns"><button class="p2-no">' + (c === null ? TEXT.party.close : TEXT.party.cancel) + "</button></div></div>";
    pop.hidden = false; pop.onclick = null;
    pop.querySelectorAll(".p2-stat").forEach(function (b) { b.onclick = function () { if (!Level.up(p, memberKey, b.dataset.s)) return; pop.hidden = true; PartyView.changed(); PartyView.toast(L.done(m.name, Level.of(m))); }; });
    pop.querySelector(".p2-no").onclick = function () { pop.hidden = true; };
  },
  askDiscard: function (invIdx) {
    const p = PartyView.party, T = TEXT.party, d = GAME_ESSENCES[p.inv[invIdx].key];
    PartyView.confirm(T.discardTitle(d.name), [TEXT.level.burnNote(Level.burnValue(p.inv[invIdx]))], T.discard, function () {
      const n = Level.burn(p, invIdx);
      PartyView.sel = null;
      PartyView.changed();
      PartyView.toast(TEXT.level.got(n));
    });
  },
  // 장착한 정수의 카드 편성. 닫으면 버리고 적용할 때만 원정에 기록한다.
  editCards: function (e, m, pop) {
    const p = PartyView.party, T = TEXT.deckChoice, d = GAME_ESSENCES[e.key], size = p.members.length;
    const start = EssUp.plan(e,size), total = Combat.buildDeck(Party.battleAllies(p)).length;
    const lines = CardInfo.essLines(e,CardInfo.unitOf(p,m));
    const info = lines.splice(0,lines.length - start.rows.length);
    let plan = start;
    pop.innerHTML = '<div class="p2-pbox ci-box p2-plan">' +
      '<h3>' + itemArt("ess",e.key) + d.name + (e.lv ? " +" + e.lv : "") + ' <small>' + m.name + '</small></h3>' +
      '<div class="plan-head"><strong>' + T.title + '</strong><span aria-live="polite"></span></div>' +
      '<div class="plan-note"></div><div class="plan-scroll">' +
      info.map(l=>'<div>' + l + '</div>').join("") + lines.join("") + '</div>' +
      '<div class="p2-pbtns"><button class="p2-no">' + TEXT.party.close + '</button>' +
      '<button class="p2-ok">' + T.apply + '</button></div></div>';
    pop.hidden = false;
    const cards = pop.querySelectorAll(".plan-scroll > .ci-card"), ok = pop.querySelector(".p2-ok");
    const update = function () {
      const changed = plan.rows.some((c,i)=>c.n !== start.rows[i].n);
      ok.disabled = !changed;
      pop.querySelector(".plan-head span").textContent = T.deck(total+plan.count-start.count);
      const blocked = !changed && (e.bench?.length || 0) > start.out.length;
      const tip = !plan.limit ? T.solo : blocked ? T.extra : T.limit(plan.limit);
      pop.querySelector(".plan-note").textContent = tip;
      cards.forEach((card,i) => {
        const row = plan.rows[i], name = GAME_CARDS[row.id].name;
        const canDrop = EssUp.plan(e,size,plan.out.concat(row.base)).count < plan.count;
        card.classList.toggle("plan-out",!row.n);
        card.querySelector("b").textContent = name;
        card.querySelector("output").textContent = T.count(row.n,row.total);
        const minus = card.querySelector(".plan-minus");
        minus.disabled = !canDrop;
        card.querySelector(".plan-plus").disabled = row.n === row.total;
        card.querySelector("small.plan-lock").textContent = row.n && !canDrop && plan.out.length < plan.limit ? T.repeat : "";
      });
    };
    cards.forEach((card,i) => {
      const {base,id} = plan.rows[i], name = GAME_CARDS[id].name;
      card.insertAdjacentHTML("beforeend",'<div class="plan-step"><button class="plan-minus">−</button>' +
        '<output></output><button class="plan-plus">+</button></div><small class="plan-lock"></small>');
      const minus = card.querySelector(".plan-minus"), plus = card.querySelector(".plan-plus");
      minus.setAttribute("aria-label",T.remove(name));
      plus.setAttribute("aria-label",T.add(name));
      minus.onclick = () => { plan = EssUp.plan(e,size,plan.out.concat(base)); update(); };
      plus.onclick = () => { plan = EssUp.plan(e,size,plan.out.filter((_,j)=>j !== plan.out.lastIndexOf(base))); update(); };
    });
    const close = () => { pop.hidden = true; };
    pop.onclick = ev => { if (ev.target === pop) close(); };
    pop.querySelector(".p2-no").onclick = close;
    ok.onclick = () => {
      if (!Party.setBench(p,m.key,e,plan.out)) return;
      PartyView.changed();
      PartyView.toast(T.saved + " · " + T.deck(total+plan.count-start.count));
    };
    update();
  },
  // 정수 설명 창: 특성, 카드마다 비용·종류·대상·글과 누를 수 있는 키워드. memberKey가 있으면 그 대원의 스탯으로 계산 (보유 칸은 기본 스탯)
  showEss: function (e, memberKey) { // e = { key, lv }
    const p = PartyView.party, m = memberKey ? Party.member(p, memberKey) : null, d = GAME_ESSENCES[e.key], pop = document.querySelector("#party2 .p2-pop");
    if (m) return PartyView.editCards(e,m,pop);
    pop.innerHTML = '<div class="p2-pbox ci-box"><h3>' + itemArt("ess", e.key) + '<span class="g-' + d.grade + '">' + d.name + (e.lv ? "+" + e.lv : "") + "</span> <small>" + TEXT.grade[d.grade] + (m ? " · " + Party.fullName(m) : " · " + TEXT.party.baseStats) + "</small></h3>" +
      CardInfo.essLines(e, CardInfo.unitOf(p, m)).map(function (l) { return "<div>" + l + "</div>"; }).join("") +
      '<div class="p2-pbtns"><button class="p2-no">' + TEXT.party.close + "</button></div></div>";
    pop.hidden = false;
    pop.onclick = function () { pop.hidden = true; };
  },
  confirm: function (title, lines, okText, onOk) {
    const pop = document.querySelector("#party2 .p2-pop");
    pop.innerHTML = '<div class="p2-pbox"><h3>' + title + "</h3>" + lines.map(function (l) { return "<p>" + l + "</p>"; }).join("") +
      '<div class="p2-pbtns"><button class="p2-ok">' + okText + '</button><button class="p2-no">' + TEXT.party.cancel + "</button></div></div>";
    pop.hidden = false;
    pop.querySelector(".p2-ok").onclick = function () { pop.hidden = true; onOk(); };
    pop.querySelector(".p2-no").onclick = function () { pop.hidden = true; };
  },
  toast: function (text) {
    const t = document.querySelector("#party2 .p2-toast");
    t.textContent = text;
    t.hidden = false;
    clearTimeout(PartyView.toastTimer);
    PartyView.toastTimer = setTimeout(function () { t.hidden = true; }, 1600);
  },

  // 파티로 시험 전투 (개발용): 끝나면 체력과 사망을 파티에 반영하고 돌아온다
  testBattle: function () {
    const p = PartyView.party;
    BattleView.open({ allies: Party.battleAllies(p), grow: Level.party(p), enemies: DEV_SETUPS.full.enemies }, Rng.int(p.rng, 1, 999999), function (st) {
      const dead = Party.afterBattle(p, st);
      PartyView.open(p, dead.length ? TEXT.party.died(dead.map(Party.fullName).join(", ")) : "", PartyView.onClose);
    });
  },
};
