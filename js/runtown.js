// 마을 규칙 (content/town.md, 구현 47번). 화면 요소는 다루지 않는다 (화면은 js/townview.js)
// run.town = { act: 방금 돌파한 막 } 마을에 있는 동안만 있다. 다음 막(run.act)은 이미 정해져 있다
Object.assign(Run, {
  // 막 보스를 쓰러뜨렸다 (다음 막이 있을 때): 마을 도착, 살아 있는 대원 모두 체력 최대로
  arriveTown: function (act) {
    const pending = RunEvent.ev().town || {};
    run.town = { act: act };
    if (pending.guild) run.town.guild = true;
    delete pending.guild;
    if (TOWN_CONFIG.heal) run.party.members.forEach(function (m) { m.hp = m.maxHp; });
    Run.tavernOpen();
    run.townShop = null; // 마을 상점: 귀환마다 새 진열 (처음 들를 때 만든다)
  },

  // 진열가는 만들 때 한 번만, 그 밖의 비용은 결제 전에 계산한다. 개인 할인과는 곱연산.
  townPrice: function (gold) {
    const rate = run?.town?.guild ? 100 - TOWN_CONFIG.guildCut : 100;
    return Math.max(1, Math.round(gold * rate / 100));
  },

  // ---- 마을 상점 (구현 49번): run.townShop = { stock, gear, removed: true(정수 제거는 신전), refresh: 새로고침 횟수 } ----
  townShop: function () {
    if (!run.town) return null;
    if (!run.townShop) { const C = TOWN_SHOP_CONFIG; run.townShop = { stock: Run.shopEss(C.grades, run.act, C.essences), gear: Run.shopGear(C.grades, run.act, C.gear), removed: true, refresh: 0 }; }
    return run.townShop;
  },
  shopRefreshPrice: function () { const sh = Run.shop(), R = (run.town ? TOWN_SHOP_CONFIG : SHOP_CONFIG).refresh; return Run.townPrice(R.base + R.step * ((sh && sh.refresh) || 0)); }, // 마을 상점과 방랑 상인 (상인마다 따로)
  // 새로고침: 15 → 30 → 45… 팔리지 않은 진열을 다시 뽑는다 (산 자리는 "팔림"으로 남는다). 성공하면 true
  refreshShop: function () {
    const sh = Run.shop(); if (!sh) return false;
    const n = Run.shopRefreshPrice(), C = run.town ? TOWN_SHOP_CONFIG : SHOP_CONFIG, act = run.town ? run.act : Run.node(run.inNode).act;
    if (run.gold < n) return false;
    run.gold -= n;
    sh.refresh = (sh.refresh || 0) + 1;
    const keepE = sh.stock.filter(function (x) { return x.sold; }), keepG = sh.gear.filter(function (x) { return x.sold; });
    const newE = Run.shopEss(C.grades, act, C.essences - keepE.length, keepE.map(function (x) { return x.key; }));
    const newG = Run.shopGear(C.grades, act, C.gear - keepG.length, keepG.map(function (x) { return x.key; }));
    sh.stock = sh.stock.map(function (x) { return x.sold ? x : newE.shift() || x; });
    sh.gear = sh.gear.map(function (x) { return x.sold ? x : newG.shift() || x; });
    if (!run.town && sh.relic && !sh.relic.sold) sh.relic = Run.shopRelic(act);
    return true;
  },

  // ---- 선술집 (구현 48번): run.tavern = { offers: [매물], refresh: 이번 귀환 새로고침 횟수 } ----
  // 매물 = { name, title, hp, atk, def, mag, essences: [정수 키], price, cut?: 할인 %, brother?: true, hired?: true }
  tavernOpen: function () {
    const E = RunEvent.ev(), T = E.town || {}, offers = [];
    const guest = TOWN_GUESTS[T.guest];
    if (guest && guest.act === run.town.act) offers.push(Run.guestOffer(T.guest));
    delete T.guest;
    if (T.brother) offers.push(Run.makeOffer({ brother: true }));
    if (T.tavernCut) offers.push(Run.makeOffer({ cut: T.tavernCut }));
    while (offers.length < TAVERN_CONFIG.offers) offers.push(Run.makeOffer({}));
    delete T.brother; delete T.tavernCut; // 다음 마을 한 번만
    run.tavern = { offers: offers, refresh: 0 };
  },
  // 일반 매물과 같은 레벨·가격표. 성장 능력치와 두 번째 정수까지 인물별로 고정한다.
  guestOffer: function (key) {
    const g = TOWN_GUESTS[key], lv = LEVEL_CONFIG.hire[Math.min(3, g.act)];
    const o = { guest: key, name: g.name, title: EPITHETS[key].name, lv: lv,
      hp: g.hp + (lv - 1) * LEVEL_CONFIG.hp, atk: g.atk, def: g.def, mag: g.mag, essences: [key, g.second] };
    o[g.growth] += (lv - 1) * LEVEL_CONFIG.stat;
    o.price = Run.offerPrice(o);
    return o;
  },
  // 매물 1명. o.brother = 용병의 동생 (정수 2개, 1개 에픽, 할인), o.cut = 할인 %
  makeOffer: function (o) {
    const C = TAVERN_CONFIG, act = run.town ? run.town.act : run.act, w = C.grades[Math.min(3, act)] || C.grades[3], B = C.brother;
    const n = o.brother ? B.ess : Rng.weighted(run.rng, C.essCount.map(function (x) { return [x[0], x[1]]; }));
    const keys = [];
    if (o.brother) for (let i = 0; i < B.epic; i++) { const k = Run.commonPick(REWARD_CONFIG.gradeOrder.map(function (g) { return g === "epic" ? 1 : 0; }), keys); if (k) keys.push(k); }
    for (let g = 0; keys.length < n && g < 50; g++) { const k = Run.commonPick(w, keys); if (k) keys.push(k); }
    const nm = Party.makeName(run.party);
    const off = { name: nm.name, title: o.brother ? TEXT.town.brotherTitle : nm.title, hp: Run.int(C.hp[0], C.hp[1]),
      atk: Run.int(C.stat[0], C.stat[1]), def: Run.int(C.stat[0], C.stat[1]), mag: Run.int(C.stat[0], C.stat[1]), essences: keys, lv: LEVEL_CONFIG.hire[Math.min(3, act)] || 1 };
    for (let i = 1; i < off.lv; i++) { off.hp += LEVEL_CONFIG.hp; off[Rng.pick(run.rng, Level.STATS)] += LEVEL_CONFIG.stat; } // 막에 맞는 레벨
    if (o.brother) { off.brother = true; off.cut = B.cut; } else if (o.cut) off.cut = o.cut;
    off.price = Run.offerPrice(off);
    return off;
  },
  // 능력 점수 = (HP-100)/10 + (ATK+DEF+MAG-30)
  offerScore: function (o) { return (o.hp - 100) / 10 + (o.atk + o.def + o.mag - 30); },
  // 영입가 = 40 + 정수 가격 합 × 50% + 능력 점수 × 5, 할인이 있으면 깎는다 (최소 1)
  offerPrice: function (o, beforeDiscount) {
    const P = TAVERN_CONFIG.price, ess = o.essences.reduce(function (s, k) { return s + SHOP_CONFIG.essPrice[GAME_ESSENCES[k].grade]; }, 0);
    const base = Math.round(P.base + ess * P.essPct / 100 + Run.offerScore(o) * P.perScore) + EPITHET_CONFIG.price[(Epithet.of(o) || { type: "zero" }).type]; // 수식어: 긍정 +, 부정 -
    if (beforeDiscount) return base;
    return Run.townPrice(base * (100 - (o.cut || 0)) / 100);
  },
  // 영입할 수 없는 이유 (되면 null)
  hireWhy: function (i) {
    const o = run.tavern && run.tavern.offers[i], T = TEXT.town;
    if (!o) return T.noOffer;
    if (o.hired) return T.hired;
    if (run.party.members.length >= GAME_RULES.partyMax) return T.partyFull;
    if (run.gold < o.price) return TEXT.event.noGold;
    return null;
  },
  // 영입: 풀 체력, 장비 없음, 정수는 장착된 채 맨 뒤 칸으로. 새 대원 또는 null
  hire: function (i) {
    if (!run.town || Run.hireWhy(i)) return null;
    const o = run.tavern.offers[i];
    run.gold -= o.price;
    o.hired = true;
    const m = Party.recruit(run.party, { name: o.name, title: o.title, hp: o.hp, maxHp: o.hp, atk: o.atk, def: o.def, mag: o.mag, essences: o.essences, lv: o.lv || (o.essences.length > Level.slotsAt(1) ? 2 : 1) }); // 레벨이 없던 저장의 매물
    Relic.partyHp(run.relics || [], run.party.members); // 거신의 손톱
    Relic4.seats(run.relics || [], run.party.members); // 빈 왕좌
    return m;
  },
  // 새로고침: 15 → 30 → 45… 남은 일반 매물을 다시 뽑는다 (영입한 자리·용병의 동생·할인 매물은 그대로)
  refreshPrice: function () { const R = TAVERN_CONFIG.refresh; return Run.townPrice(R.base + R.step * (run.tavern ? run.tavern.refresh : 0)); },
  refreshTavern: function () {
    const n = Run.refreshPrice();
    if (!run.town || run.gold < n) return false;
    run.gold -= n;
    run.tavern.refresh++;
    run.tavern.offers = run.tavern.offers.map(function (o) { return o.hired || o.guest || o.brother || o.cut ? o : Run.makeOffer({}); });
    return true;
  },
  inTown: function () { return !!run.town; },
  // ---- 대장간. 착용 여부와 장비에 관계없이 이번 귀환의 횟수를 공유한다. ----
  // 강화할 수 있는 장비 (착용·보유 칸): [{ ref, it, m }] (js/runevent.js의 이름과 같다)
  smithTargets: function () { return RunEvent.gearTargets({ up: true }); },
  smithLimit: function () { return run.town ? SMITH_CONFIG.perReturn[run.town.act - 1] || 0 : 0; },
  smithLeft: function () { return Math.max(0, Run.smithLimit() - (run.town?.smith || 0)); },
  smithBase: function (it) { return Run.townPrice(SMITH_CONFIG.base[Gear.data(it.key).grade] * ((it.lv || 0) + 1)); },
  smithRate: function () { return SMITH_CONFIG.multipliers[run.town?.smith || 0]; },
  smithPrice: function (it) { return Run.smithBase(it) * (Run.smithRate() || 1); },
  // 강화할 수 없는 이유 (되면 null)
  smithWhy: function (ref) {
    const x = Run.smithTargets().find(function (t) { return t.ref === ref; }), T = TEXT.town;
    if (!x) return T.noTarget;
    if (!Run.smithLeft()) return Run.smithLimit() === 1 ? T.smithUsed : T.smithSpent;
    if (run.gold < Run.smithPrice(x.it)) return TEXT.event.noGold;
    return null;
  },
  // 강화 (확정). 강화한 장비 또는 null
  smithUp: function (ref) {
    if (!run.town || Run.smithWhy(ref)) return null;
    const x = Run.smithTargets().find(function (t) { return t.ref === ref; });
    run.gold -= Run.smithPrice(x.it);
    run.town.smith = (run.town.smith || 0) + 1;
    Gear.upgrade(x.it, x.m);
    return x.it;
  },

  // 2막 뒤부터 귀환마다 한 번. 상점 새로고침이나 저장 시점에 따라 내용물이 바뀌지 않는다.
  hasSmithChest: function () { return !!run.town && run.town.act >= SMITH_CONFIG.chest.from; },
  smithChestWhy: function () {
    const T = TEXT.town;
    if (!Run.hasSmithChest() || run.town.chestGear) return T.chestUsed;
    if ((run.keys || 0) < SMITH_CONFIG.chest.keys) return T.keyShort;
    if (Gear.invFull(run.party)) return T.chestFull;
    return null;
  },
  openSmithChest: function () {
    if (Run.smithChestWhy()) return null;
    const c = SMITH_CONFIG.chest, rng = Rng.make(run.seed + run.town.act * c.seedStep);
    const key = Gear.rollCommon(rng, c.grades);
    if (!key || !Gear.gain(run.party, key, 0, run.act)) return null;
    run.keys -= c.keys;
    run.town.chestGear = key;
    return key;
  },

  // ---- 신전 (구현 50번): 장착 정수 제거 (귀환마다 3번, run.town.removed = 쓴 횟수), 저주 지우기 ----
  templePrice: function (key) { const k = Relic.fxOf(run.relics || []).tongs || 1; return Run.townPrice(Math.floor(TEMPLE_CONFIG.removePrice[GAME_ESSENCES[key].grade] * k)); }, // 장의사의 집게: 반값
  templeLeft: function () { return run.town ? Math.max(0, TEMPLE_CONFIG.removeMax - (run.town.removed || 0)) : 0; },
  // 장착 정수 제거: 그 정수의 카드가 사라지고 기본 카드가 되살아난다. 제거한 정수 또는 null
  templeRemove: function (memberKey, idx) {
    const m = Party.member(run.party, memberKey), e = m && m.essences[idx];
    if (!run.town || !e || !Run.templeLeft() || run.gold < Run.templePrice(e.key)) return null;
    run.gold -= Run.templePrice(e.key);
    run.town.removed = (run.town.removed || 0) + 1;
    return Party.removeEssence(run.party, memberKey, idx);
  },
  // 저주 지우기: 대원의 i번 각인(저주)을 지운다. 성공하면 true
  cursePrice: function () { return Run.townPrice(TEMPLE_CONFIG.cursePrice); },
  cureCurse: function (memberKey, i) {
    const m = Party.member(run.party, memberKey), it = m && Mark.list(m)[i];
    if (!run.town || !it || Mark.data(it.key).type !== "curse" || run.gold < Run.cursePrice()) return false;
    run.gold -= Run.cursePrice();
    Mark.remove(m, i);
    return true;
  },

  // [출발]: 마을을 떠나 다음 막 탐색으로
  leaveTown: function () {
    if (!run.town) return false;
    run.town = null;
    run.tavern = null;
    run.townShop = null;
    Run.actMark(); // 다음 막의 정산은 여기서부터 센다
    return true;
  },
  // 게시판: 다음 막 보스 { key, name, note(게시판 글), hint(기믹 한 줄) }
  board: function () {
    const k = Run.bossKey(run.act), d = GAME_ENEMIES[k];
    return { key: k, name: d.title || d.name, note: d.boardNote || "", hint: d.boardHint || (d.passiveName ? d.passiveName + ": " + d.passiveDesc : "") };
  },
});
