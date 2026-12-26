// 정비 화면의 [장비] 탭 (구현 36번): 대원 × 4칸(무기·머리·상체·하체), 보유 장비 30칸, 착용·벗기·옮기기·버리기.
// 규칙은 js/engine/gear.js. 화면 틀(확인 창·알림)은 js/partyview.js를 함께 쓴다. 탭-탭: 장비를 누르고 대원을 누른다
const GearView = {
  sel: null, // { inv: 보유 칸 번호 } 또는 { m: 대원 키, slot: 칸 }

  html: function () {
    const p = Gear.fix(PartyView.party), T = TEXT.gear, s = GearView.sel, it = GearView.selItem();
    return '<div class="p2-members">' + (p.members.length ? p.members.map(GearView.memberHtml).join("") : '<div class="p2-empty">' + TEXT.party.allDead + "</div>") + "</div>" +
      '<div class="p2-invhead">' + T.inv(p.gear.length, GEAR_CONFIG.invMax) + "</div>" +
      '<div class="p2-inv">' + (p.gear.length ? p.gear.map(function (g, i) {
        return GearView.chipHtml(g, ' data-gi="' + i + '"', s && s.inv === i ? " sel" : "");
      }).join("") : '<div class="p2-none">' + T.invEmpty + "</div>") + "</div>" +
      '<div class="p2-info">' + (it ? GearView.info(it, s.inv !== undefined ? T.pickMember : T.pickMove) : "") + "</div>";
  },
  bottomHtml: function () {
    const s = GearView.sel, T = TEXT.gear;
    if (!s) return "";
    const it = GearView.selItem();
    return (it ? Explain.tag("gear", it.key + ":" + (it.lv || 0), TEXT.explain.see, "g2-see") : "") + (s.inv !== undefined ? '<button class="g2-discard">' + T.discard + "</button>" : '<button class="g2-unequip">' + T.unequip + "</button>");
  },
  selItem: function () {
    const p = PartyView.party, s = GearView.sel;
    if (!s) return null;
    if (s.inv !== undefined) return p.gear[s.inv] || null;
    const m = Party.member(p, s.m);
    return m ? Gear.slotOf(m, s.slot) : null;
  },
  // 대원 한 줄: 체력, 장비를 더한 스탯, 4칸
  memberHtml: function (m, i) {
    const s = GearView.sel, T = TEXT.gear, pct = Math.max(0, Math.round(100 * m.hp / m.maxHp));
    const it = GearView.selItem(), slotSel = it && Gear.data(it.key).slot;
    const can = it && !(s.m === m.key);
    const slots = GEAR_CONFIG.slots.map(function (sl) {
      const g = Gear.slotOf(m, sl), mine = s && s.m === m.key && s.slot === sl;
      return g ? GearView.chipHtml(g, ' data-m="' + m.key + '" data-slot="' + sl + '"', mine ? " sel" : "")
        : '<span class="p2-slot g2-empty' + (can && sl === slotSel ? " can" : "") + '">' + T.slot[sl] + "</span>";
    });
    return '<div class="p2-member' + (can ? " can" : "") + '" data-key="' + m.key + '" style="--c:' + (ALLY_COLORS[i] || "#888") + '">' +
      '<div class="p2-pos">' + partyPortrait(m.name) + "<b>" + (i + 1) + (i === 0 ? "<small>" + TEXT.battle.front + "</small>" : "") + "</b></div>" +
      '<div class="p2-body"><div class="p2-line"><span class="p2-name">' + Party.fullName(m) + '</span><span class="p2-hp">' + m.hp + "/" + m.maxHp + "</span></div>" +
        '<div class="p2-hpbar"><div class="p2-hpfill" style="width:' + pct + '%"></div></div>' +
        '<div class="g2-stats">' + T.stats(m, Gear.total(m)) + "</div>" +
        '<div class="p2-slots">' + slots.join("") + "</div></div></div>";
  },
  // 장비 칩 (등급 색, 강화 +n)
  chipHtml: function (g, attr, cls) {
    const d = Gear.data(g.key) || { name: g.key, grade: "common" };
    return '<span class="p2-chip g-' + d.grade + cls + '"' + attr + ">" + itemArt("gear", g.key) + d.name + (g.lv ? "+" + g.lv : "") + "</span>";
  },
  // 장비 설명: 이름(등급) · 칸 · 스탯 · 카드 · 글
  info: function (g, hint) {
    const d = Gear.data(g.key), T = TEXT.gear;
    return d ? d.name + (g.lv ? "+" + g.lv : "") + " (" + TEXT.grade[d.grade] + " · " + T.slot[d.slot] + ") · " + T.statList(Gear.stats(g)) +
      (d.cards ? " · " + T.cards(d.cards) : "") + GearView.fxHtml(d, g.lv) + (hint ? " · <b>" + hint + "</b>" : "") + Explain.flavor(d.desc) : g.key;
  },
  // 특수효과 글: 이름(굵게) 설명, 3강 효과 (3강이면 켜진 색)
  // 전투에서 키워드 설명은 효과 본문에만 붙인다. 효과 이름은 그대로 둔다.
  fxHtml: function (d, lv, mark = text => text) {
    return (d.fxText || []).map(function (x) { return " · <b>" + x[0] + "</b> " + mark(x[1]); }).join("") +
      (d.up3Text ? ' · <span class="g2-up3' + ((lv || 0) >= GEAR_CONFIG.upMax ? " on" : "") + '"><b>' + TEXT.gear.fxUp3 + "</b> " + mark(d.up3Text) + "</span>" : "");
  },

  bind: function (el) {
    const p = PartyView.party, T = TEXT.gear;
    const redraw = function () { PartyView.render(); };
    el.querySelectorAll(".p2-chip[data-gi]").forEach(function (c) {
      c.onclick = function (ev) {
        ev.stopPropagation();
        const i = +c.dataset.gi;
        GearView.sel = GearView.sel && GearView.sel.inv === i ? null : { inv: i };
        redraw();
      };
    });
    el.querySelectorAll(".p2-chip[data-slot]").forEach(function (c) {
      c.onclick = function (ev) {
        const s = GearView.sel;
        if (s && s.m !== c.dataset.m) return; // 고른 장비가 있으면 대원 탭으로
        ev.stopPropagation();
        GearView.sel = s && s.slot === c.dataset.slot ? null : { m: c.dataset.m, slot: c.dataset.slot };
        redraw();
      };
    });
    el.querySelectorAll(".p2-member").forEach(function (row) {
      row.onclick = function (ev) {
        ev.stopPropagation();
        const s = GearView.sel;
        if (!s || s.m === row.dataset.key) return;
        const ok = s.inv !== undefined ? Gear.equip(p, row.dataset.key, s.inv) : Gear.move(p, s.m, s.slot, row.dataset.key);
        if (ok) GameAudio.fx("equip");
        GearView.sel = null;
        PartyView.changed();
      };
    });
    const un = el.querySelector(".g2-unequip");
    if (un) un.onclick = function () {
      if (!Gear.unequip(p, GearView.sel.m, GearView.sel.slot)) { PartyView.toast(T.full); return; }
      GearView.sel = null;
      PartyView.changed();
    };
    const dis = el.querySelector(".g2-discard");
    if (dis) dis.onclick = function () {
      const i = GearView.sel.inv, d = Gear.data(p.gear[i].key);
      PartyView.confirm(T.discardTitle(d.name), [T.discardNote], T.discard, function () { Gear.discard(p, i); GearView.sel = null; PartyView.changed(); });
    };
  },
};

// 보상 창과 같은 영역에서 한 번에 하나만 처리한다. 새로고침해도 다음 선택부터 이어진다.
function gearOverflow(done) {
  const offer = run.gearOffers && run.gearOffers[0];
  if (!offer) return false;
  compareGear(offer, function (idx) {
    if (offer !== run.gearOffers[0] || !Run.decideGear(idx)) return;
    saveRun();
    if (!gearOverflow(done)) done();
  });
  return true;
}

function compareGear(incoming, decide, price) {
  const T = TEXT.gear, R = TEXT.run, items = run.party.gear;
  function detail(item, label) {
    return '<div class="swap-info"><b>' + label + '</b>' + itemArt("gear", item.key) + GearView.info(item) + '</div>';
  }
  function draw(idx) {
    const picking = idx === undefined, cancel = idx === null;
    const cost = price === undefined ? "" : " · " + R.shop.price(price);
    const box = roomPopup('<h3>' + T.compare + cost + '</h3>' + detail(incoming, T.found) +
      (picking ? '<div class="ptrait">' + T.compareHelp + '</div><div class="swap-list">' + items.map(function (g, i) {
        const d = Gear.data(g.key);
        return essBtn("g-" + d.grade, 'data-old="' + i + '"', itemArt("gear", g.key) + d.name + (g.lv ? "+" + g.lv : ""),
          T.slot[d.slot] + " · " + T.statList(Gear.stats(g)));
      }).join("") + '</div>' : cancel ? '<p>' + T.confirmLeave + '</p>' : detail(items[idx], T.owned)) +
      (!picking ? '<button class="punequip" id="swap-ok">' + (cancel ? T.decline : T.replace + cost) + '</button>' : '') +
      '<button class="rchoice rest-go" id="swap-back">' + (picking && price === undefined ? T.decline : R.back) + '</button>');
    box.querySelectorAll("[data-old]").forEach(function (b) { b.onclick = function () { draw(+b.dataset.old); }; });
    box.querySelector("#swap-back").onclick = function () {
      if (!picking) draw();
      else if (price === undefined) draw(null);
      else decide(null);
    };
    if (!picking) box.querySelector("#swap-ok").onclick = function () { decide(idx); };
  }
  draw();
}
