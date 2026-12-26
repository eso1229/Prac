// 런 진행 중 전투가 아닌 방 (js/run.js에서 나눔): 야영지, 보물방, 방랑 상인, 빈 이벤트방. 화면을 모른다 (화면은 js/roomview.js)
// Run에 함수를 더한다 (Run.camp, Run.openChest, Run.shop …). 이벤트방 진행은 js/runevent.js
Object.assign(Run, {
  // ---- 휴식 ----
  // 휴식 회복 비율: 기본 restHeal, 요리사의 정수(camp)가 있으면 그 값 (가장 큰 값 하나)
  restRate: function () { return Math.max(MAP_CONFIG.restHeal, Trait.best(run.party.members, "camp")); },
  // 야영지 (rooms.md): rest = true면 식량 3을 써서 살아 있는 대원 회복, false면 그냥 지나간다. 방을 끝낸다
  // { healed, used } 또는 null (야영지 안이 아니거나 식량이 모자람)
  camp: function (rest) {
    const n = runIndex[run.inNode];
    if (!n || n.type !== "rest" || (rest && run.food < MAP_CONFIG.campFood)) return null;
    let total = 0;
    if (rest) {
      run.food -= MAP_CONFIG.campFood;
      run.party.members.forEach(function (m) {
        const h = Math.min(m.maxHp - m.hp, Math.ceil(m.maxHp * Run.restRate()));
        m.hp += h;
        total += h;
      });
    }
    Run.resolve();
    return { healed: total, used: rest ? MAP_CONFIG.campFood : 0 };
  },
  // 재 묻은 향로: 야영지에서 회복 대신 장착 정수 1개 제거 (식량을 쓰지 않는다). 방을 끝낸다. 제거한 정수 또는 null
  campRemove: function (memberKey, idx) {
    const n = runIndex[run.inNode];
    if (!n || n.type !== "rest" || !Relic.has(run.relics, "censer")) return null;
    const e = Party.removeEssence(run.party, memberKey, idx);
    if (e) Run.resolve();
    return e;
  },

  // ---- 보물방 (rooms.md "보물방과 상자", 수치는 data/map.js TREASURE_CONFIG) ----
  // 막 보정을 더한 등급 확률표 (kind = 상자 종류, 또는 등급표 배열)
  chestGrades: function (kind, act) {
    const T = TREASURE_CONFIG, base = Array.isArray(kind) ? kind : T.grades[kind], top = Math.max.apply(null, Object.keys(T.actShift).map(Number));
    const sh = act > 1 ? T.actShift[Math.min(act, top)] : [0, 0, 0, 0];
    return base.map(function (v, i) { return Math.max(0, v + sh[i]); });
  },
  // 상자를 연다 (방을 끝낸다). { kind: 'equip', grade, gear: { key, got } } / { kind: 'relic', grade, relic: { key } 또는 { gold } } / { kind: 'essence', choices } (보상 창) / { kind: 'trap', dmg }
  openChest: function () {
    const n = runIndex[run.inNode], T = TREASURE_CONFIG;
    if (!n || (n.type !== "treasure" && !n.chest)) return null;
    if (n.chest) { n.chest = false; n.chestDone = true; } // 도굴 가능 (지형): 전투 방의 상자
    const kind = Rng.weighted(run.rng, Object.keys(T.chests).map(function (k) { return [k, T.chests[k]]; })), out = { kind: kind };
    if (kind === "trap") {
      out.dmg = T.trapDmg;
      run.party.members.forEach(function (m) { m.hp = Math.max(1, m.hp - T.trapDmg); });
    } else if (kind === "essence") {
      const w = Run.chestGrades("essence", n.act), ch = [];
      for (let g = 0; ch.length < T.essenceChoices && g < 50; g++) { const k = Run.commonPick(w, ch); if (k) ch.push(k); }
      out.choices = ch;
    } else if (kind === "relic") { // 유물 상자 (39번)
      out.relic = Run.relicDrop(Run.chestGrades("relic", n.act));
      if (out.relic.key) out.grade = GAME_RELICS[out.relic.key].grade;
    } else { // 장비 상자 (41번): 공용 장비 1개, 보유 칸이 가득 차면 교체 대기
      const key = Gear.rollCommon(run.rng, Run.chestGrades("equip", n.act));
      out.gear = Run.offerGear(key, n.act);
      out.grade = GAME_EQUIPMENT[key].grade;
    }
    Run.resolve();
    if (out.choices) run.pendingReward = { gold: 0, loot: 0, choices: out.choices, remove: false, src: "chest" };
    return out;
  },
  // ---- 방랑 상인 (수치는 data/economy.js SHOP_CONFIG). 진열은 방에 저장해 이어하기에도 같다 ----
  // { stock: [{ key, price, sold }](정수), gear: [{ key, price, sold }](장비), removed } 또는 null (상인 방 밖)
  // 마을에 있으면 마을 상점 (run.townShop, js/runtown.js)
  shop: function () {
    if (run.town) return Run.townShop();
    const n = runIndex[run.inNode], C = SHOP_CONFIG;
    if (!n || n.type !== "shop") return null;
    if (!n.shop) n.shop = { stock: Run.shopEss(C.grades, n.act, C.essences), removed: false };
    if (!n.shop.gear) n.shop.gear = Run.shopGear(C.grades, n.act, C.gear); // 장비 진열 (41번, 그 전 저장에는 없다)
    if (n.shop.relic === undefined) n.shop.relic = Run.shopRelic(n.act); // 유물 진열 (2026-12-22, 그 전 저장에는 없다)
    return n.shop;
  },
  // 유물 진열: 안 가진 유물 1개 { key, price, sold } (다 가졌으면 null)
  shopRelic: function (act) {
    const k = Relic.roll(run.rng, Run.chestGrades("relic", act), run.relics || [], act);
    return k ? { key: k, price: SHOP_CONFIG.relicPrice[GAME_RELICS[k].grade], sold: false } : null;
  },
  buyRelic: function () {
    const sh = Run.shop(), it = sh && sh.relic;
    if (!it || it.sold || run.gold < it.price) return false;
    run.gold -= it.price;
    it.sold = true;
    Run.gainRelic(it.key);
    return true;
  },
  // 열쇠: 들를 때마다 1개
  buyKey: function () {
    const sh = Run.shop();
    if (!sh || run.town || sh.key || run.gold < SHOP_CONFIG.keyPrice) return false;
    run.gold -= SHOP_CONFIG.keyPrice;
    sh.key = true;
    run.keys = (run.keys || 0) + 1;
    return true;
  },
  // 진열: 공용 정수 n개 / 공용 장비 n개 (서로 다르다, taken = 뺄 키). grades = 등급 %, act = 막 보정
  shopEss: function (grades, act, n, taken) {
    const w = Run.chestGrades(grades, act), keys = [], skip = (taken || []).slice();
    for (let g = 0; keys.length < n && g < 50; g++) { const k = Run.commonPick(w, skip); if (k) { keys.push(k); skip.push(k); } }
    return keys.map(function (k) { return { key: k, price: Run.townPrice(SHOP_CONFIG.essPrice[GAME_ESSENCES[k].grade]), sold: false }; });
  },
  shopGear: function (grades, act, n, taken) {
    const w = Run.chestGrades(grades, act), keys = [], skip = taken || [];
    for (let g = 0; keys.length < n && g < 50; g++) { const k = Gear.rollCommon(run.rng, w); if (k && keys.indexOf(k) < 0 && skip.indexOf(k) < 0) keys.push(k); }
    return keys.map(function (k) { return { key: k, price: Run.townPrice(Gear.price(k)), sold: false }; });
  },
  foodPrice: function () { return run.town ? Run.townPrice(TOWN_SHOP_CONFIG.foodPrice) : SHOP_CONFIG.foodPrice; }, // 마을 5, 방랑 상인 7
  // 정수 사기: i번 진열품을 memberKey 대원에게 바로 장착("inv"면 보유 칸). 성공하면 true
  buyEssence: function (i, memberKey) {
    const sh = Run.shop(), it = sh && sh.stock[i];
    if (!it || it.sold || run.gold < it.price) return false;
    if (memberKey && memberKey !== "inv" ? !Party.equipNew(run.party, memberKey, it.key) : !Party.gain(run.party, it.key)) return false;
    run.gold -= it.price;
    it.sold = true;
    return true;
  },
  // 장비 사기: i번 진열 장비를 보유 칸으로 (그 막의 장비). 성공하면 true (골드가 모자라거나 보유 칸이 가득 차면 false)
  buyGear: function (i, replace) {
    const sh = Run.shop(), it = sh && sh.gear[i], act = run.town ? run.act : runIndex[run.inNode].act; // 마을에서 사면 다음 막의 장비
    if (!it || it.sold || run.gold < it.price || !Gear.gain(run.party, it.key, 0, act, replace)) return false;
    run.gold -= it.price;
    it.sold = true;
    return true;
  },
  // 식량 n개 사기 (최대 60까지). 산 개수
  buyFood: function (n) {
    if (!Run.shop()) return 0;
    const p = Run.foodPrice(), k = Math.max(0, Math.min(n, ECONOMY.maxFood - run.food, Math.floor(run.gold / p)));
    run.food += k;
    run.gold -= k * p;
    return k;
  },
  shopRemovePrice: function (key) { return SHOP_CONFIG.removePrice[GAME_ESSENCES[key].grade]; },
  // 정수 제거 (들를 때마다 1번): 장착한 정수 1개, 등급에 따른 골드. 제거한 정수 또는 null
  shopRemove: function (memberKey, idx) {
    const sh = Run.shop(), m = Party.member(run.party, memberKey), e = m && m.essences[idx];
    if (!sh || sh.removed || !e || run.gold < Run.shopRemovePrice(e.key)) return null;
    run.gold -= Run.shopRemovePrice(e.key);
    sh.removed = true;
    return Party.removeEssence(run.party, memberKey, idx);
  },
  // 상인을 떠난다 (방을 끝낸다)
  // 장비 팔기 (구현 36번): 보유 칸의 장비를 기준 가격의 20%에. 받은 골드 (없으면 0)
  sellGear: function (invIdx) {
    const g = Gear.sell(run.party, invIdx);
    run.gold += g;
    return g;
  },
  leaveShop: function () {
    if (run.town || !Run.shop()) return false;
    Run.resolve();
    return true;
  },
  // 이벤트방의 빈 방(나올 이벤트가 없을 때)을 지나간다: 식량 +1, 방이 끝난다. 이벤트가 있으면 false (js/runevent.js)
  passEvent: function () {
    const n = runIndex[run.inNode];
    if (!n || n.type !== "event") return false;
    const e = RunEvent.start();
    if (e.key) return false;
    RunEvent.passEmpty();
    return true;
  },
  // 상자를 열지 않고 지나간다
  passChest: function () {
    const n = runIndex[run.inNode];
    if (!n || (n.type !== "treasure" && !n.chest)) return false;
    if (n.chest) { n.chest = false; n.chestDone = true; }
    Run.resolve();
    return true;
  }
});
