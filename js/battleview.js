// 새 전투 화면 (구현 5번~). 새 엔진(Combat)의 상태를 그리고 입력을 엔진에 넘긴다.
// 엔진 규칙은 여기서 만들지 않는다. 17번에서 본 게임 흐름과 연결하기 전까지는 개발자 메뉴로 연다.
// 배치는 content/ui.md: U1(위→아래 순서) U2(마주보기) U3(유닛 칸) U5(손패) U6(행동력) U7(더미) U8(로그) U9(턴 종료) U12(탭-탭) U15(대원 색) U19(못 쓰는 이유) U21(계산된 수치) U32(종류 색)
// 대상 고르기 (6번): U12 어느 카드든 빛나는 칸을 눌러 쓴다, U16 카드 주인 칸이 떠오름, U17 예상 수치 미리보기, U18 취소, U20 쓸 행동력 깜빡임
const ALLY_COLORS = ["#c9783a", "#5a9bd4", "#7fb069", "#b07cc6"]; // 대원 고유 색 (파티 순서)
const UNIT_ICONS = { // 그림 대신 단순한 실루엣 (U75)
  ally: '<circle cx="12" cy="7" r="4"/><path d="M4 22c0-6 3.5-10 8-10s8 4 8 10z"/>',
  enemy: '<path d="M12 2C7 2 4 5.5 4 10c0 2.5 1 4.2 2.5 5.3V19h3v-2h1v2h3v-2h1v2h3v-3.7C19 14.2 20 12.5 20 10c0-4.5-3-8-8-8z"/>' +
    '<circle cx="9" cy="10" r="2" class="hole"/><circle cx="15" cy="10" r="2" class="hole"/>',
};

// 적 예고 아이콘 (U4): 공격 = 칼, 방어 = 방패, 버프 = 위 화살표, 디버프 = 해골, 소환 = 무덤, 준비 = 모래시계
const INTENT_ICONS = {
 attack:'<path d="M22 1l-1 6-11 10-3-3L17 3zm-2 3L9 14l1 1zM3 10l5 3 5 6 1 3-5-4-4 4H2v-3l4-4z" fill-rule="evenodd"/>',
 defense:'<path fill-rule="evenodd" d="M12 1L2 5l1 9 4 6 5 3 6-4 3-6 1-8zM5 7l7-3 7 3-1 6-6 7V7z"/>',
 buff:'<path d="M12 1l7 9-5-2v12l-2 3-2-3V8l-5 2zM1 7l7 5v3l-5-3zm22 0-7 5v3l5-3zM3 14l5 3v3zM21 14l-5 3v3z"/>',
 debuff:'<path fill-rule="evenodd" d="M7 2l9-1 6 6-1 8-4 2-1 5h-2v-3h-1v3h-2v-3h-1v3H7l-1-5-4-3V7zM4 8l6 2-1 4-4-1zm16 0-6 2 1 4 4-1zm-8 5-2 4h4z"/>',
 summon:'<path fill-rule="evenodd" d="M2 22l2-4h1V6l4-4h6l4 4v12h2l1 4zm9-17v3H8v3h3v6h2v-6h3V8h-3V5z"/>',
 charge:'<path fill-rule="evenodd" d="M3 1h18v3h-2v4l-5 4 5 5v3h2v3H3v-3h2v-4l5-4-5-4V4H3zm4 3v3h10V4zm5 10-5 5h10z"/>'
};
const PILE_ICONS = Object.fromEntries(Object.entries({
 deck:'M6 3L18 1l3 18-12 2zm3 2 2 13 8-1-2-13zm3 1 2 3 3 1-2 2-1 4-1-3-2-2 2-2zM4 5L1 7l5 16 11-1-10-1z',
 discard:'M2 10l8-9 9 6-4 5-3-2 3-3-5-4-5 6 4 3-3 1zm3 4 6-3 5 3 5-5 2 7-5 5-8 2-7-3-2-5zm0 2 1 3 5 1 6-1 3-4-5 2-4-3z',
 exile:'M13 0Q5 5 6 13l-4-3Q0 20 11 23q-5-4 1-10l1 5 3-3-2 8q11-6 6-16l-3 5Q12 10 13 0z'
}).map(([k,d])=>[k,'<svg aria-hidden="true" viewBox="0 0 24 24"><path fill-rule="evenodd" d="'+d+'"/></svg>']));


const BattleView = {
  st: null, setup: null, sel: null, picks: [], chosen: [], logs: [], carry: 0, pulling: false, // pulling = 끌어내기 대상 고르는 중

  // 전투 열기. setup = { allies, enemies, deck?, title? } (title이 없으면 "시험 전투")
  // onClose(st): 결과 화면의 [닫기]에서 부른다 (파티 전투). 주면 [다시]는 없다
  // onFinish는 승패가 난 순간에 한 번만 호출하고 돌려준 정산 결과를 닫기에 넘긴다.
  open: function (setup, seed, onClose, onFinish) {
    BattleView.onFinish = onFinish || null;
    BattleView.outcome = null;
    BattleView.setup = setup;
    BattleView.onClose = onClose || null;
    BattleView.st = Combat.begin({ seed: seed, bosses: setup.bosses, kingDoor: setup.kingDoor, keepsakeCount: setup.keepsakeCount, allies: setup.allies, enemies: setup.enemies, deck: setup.deck, scale: setup.scale, grow: setup.grow, food: setup.food, gold: setup.gold, relics: setup.relics, terrain: setup.terrain, owed: setup.owed });
    BattleView.sel = null;
    BattleView.picks = [];
    BattleView.chosen = [];
    BattleView.logs = [];
    BattleFx.init();
    document.getElementById("battle2").dataset.scene = battleScene(BattleView.st.enemies);
    showScreen("battle2");
    BattleView.render(); // 첫 화면: 손패는 숨기고 배너 → 뽑기 연출
    document.getElementById("battle2").classList.add("b2-intro");
    BattleView.refresh();
  },

  // 엔진 이벤트를 꺼내 로그로 바꾸고, 연출(js/battlefx.js)로 재생한 뒤 다시 그린다
  refresh: function () {
    const st = BattleView.st, T = TEXT.battle, events = Events.take(st);
    if (st.over && BattleView.onFinish) {
      const finish = BattleView.onFinish;
      BattleView.onFinish = null;
      BattleView.outcome = finish(st);
      if (BattleView.outcome?.result === "wearer") return onBattleEnd(st, BattleView.outcome);
    }
    events.forEach(function (e) {
      const u = e.unit ? BattleState.unitById(st, e.unit) : null;
      if (e.type === "turn" && e.side === "ally") BattleView.logs.push(T.logTurn(e.turn));
      else if (e.type === "guest_bond") BattleView.logs.push(u.name + " · " + TEXT.bond.label(e.key, e.value));
      else if (e.type === "ap") BattleView.carry = e.from;
      else if (e.type === "redraw") BattleView.logs.push(T.logRedraw(GAME_CARDS[e.id].name, e.left));
      else if (e.type === "play") BattleView.logs.push(T.logPlay(BattleState.unitById(st, e.owner).name, GAME_CARDS[e.id].name));
      else if (e.type === "damage") BattleView.logs.push(T.logDamage(u.name, e.amount, e.blocked));
      else if (e.type === "shield" && e.amount > 0) BattleView.logs.push(T.logShield(u.name, e.amount));
      else if (e.type === "death") BattleView.logs.push(T.logDeath(u.name));
      else if (e.type === "heal" && e.amount) BattleView.logs.push(T.logHeal(u.name, e.amount));
      else if (e.type === "revive") BattleView.logs.push(T.logRevive(u.name));
      else if (e.type === "summon") BattleView.logs.push(T.logSummon(u.name));
      else if (e.type === "undying") BattleView.logs.push(u.name + " " + T.undying);
      else if (e.type === "limit") BattleView.logs.push(TEXT.limit.log(e.stage, e.pct)); // 잿바람 (턴 제한)
      else if (e.type === "terrain") BattleView.logs.push(GAME_TERRAIN[e.key].line); // 지형 (구현 59번)
      else if (e.type === "balance") BattleView.logs.push(TEXT.boss.logBalance(u.name, e.amount)); // 2막 보스 (구현 55번)
      else if (e.type === "alone") BattleView.logs.push(u.name + " · " + TEXT.boss.alone);
      else if (e.type === "sin") BattleView.logs.push(TEXT.boss.logSin(u.name, BattleState.unitById(st, e.owner).name, e.where === "hand"));
      else if (e.type === "sin_punish") BattleView.logs.push(TEXT.boss.logSinPunish(BattleState.unitById(st, e.target).name));
      else if (e.type === "guard") BattleView.logs.push(T.logGuard(u.name, BattleState.unitById(st, e.target).name, e.amount)); // 호위 (2막)
      else if (e.type === "seize") BattleView.logs.push(T.logSeize(u.name, BattleState.unitById(st, e.from).name, GAME_STATUS[e.key].name)); // 몰수 (2막)
      else if (e.type === "boss_intro" || (e.type === "phase" && e.line)) BattleView.logs.push(u.name + ": " + e.line);
      else if (e.type === "owed_pay") BattleView.logs.push(TEXT.boss.owedPay);
      else if (e.type === "lake") BattleView.logs.push(TEXT.boss.lake + " · " + TEXT.boss.lakeNums(e.nums));
      else if (e.type === "reflect_back") BattleView.logs.push(u.name + " · " + TEXT.boss.reflectBack);
      else if (e.type === "pact_offer" || e.type === "pact_take" || e.type === "pact_pay") BattleView.logs.push(Pact.deal(u, e.key).name + (e.type === "pact_offer" ? "?" : " · " + (e.type === "pact_take" ? TEXT.boss.pactTaken : TEXT.boss.pactPay)));
      else if (e.type === "debt_pay") BattleView.logs.push(T.logDebt(u.name, T.debtName(e.kind, e.n)));
      else if (e.type === "debt_clear") BattleView.logs.push(T.logDebtClear(u.name, T.debtName(e.kind, e.n)));
      else if (e.type === "boss_down") BattleView.logs.push(e.line);
      else if (e.type === "part") BattleView.logs.push(TEXT.boss.logPart(u.name, e.part, e.value));
      else if (e.type === "possess") BattleView.logs.push(TEXT.host.logPossess(u.name)); // 4막
      else if (e.type === "crown") BattleView.logs.push(TEXT.host.logCrown(u.name));
      else if (e.type === "rite") BattleView.logs.push(TEXT.host.logRite(u.name, e.left));
      else if (e.type === "rite_stop") BattleView.logs.push(TEXT.host.riteStop);
      else if (e.type === "rite_done") BattleView.logs.push(u.name + " · " + TEXT.host.riteDone);
      else if (e.type === "vessel_hit") BattleView.logs.push(TEXT.host.logVessel(u.name, BattleState.unitById(st, e.target).name));
      else if (e.type === "rejoin") BattleView.logs.push(u.name + " · " + TEXT.host.rejoin);
      else if (e.type === "unpossess") BattleView.logs.push(TEXT.host.logUnpossess(u.name));
      else if (e.type === "sewn") BattleView.logs.push(TEXT.host.logSewn(u.name, e.name));
      else if (e.type === "martyr") BattleView.logs.push(TEXT.host.logMartyr(u.name));
      else if (e.type === "host" && (e.why === "offer" || e.why === "hollow")) BattleView.logs.push(TEXT.host.logHasten(u.name, e.value));
      else if (e.type === "whisper_hit") BattleView.logs.push(TEXT.host.logWhisper(u.name, BattleState.unitById(st, e.target).name));
      else if (e.type === "siphon") BattleView.logs.push(TEXT.host.logSiphon(u.name, BattleState.unitById(st, e.by).name, e.amount));
      else if (e.type === "transform") BattleView.logs.push(TEXT.boss.opened + " · " + u.name);
      else if (e.type === "miss") BattleView.logs.push(u.name + " " + TEXT.boss.miss);
      else if (e.type === "pull_out") BattleView.logs.push(TEXT.boss.pullOut(e.cost) + " · " + u.name + " ↔ " + BattleState.unitById(st, e.other).name);
      else if (e.type === "vow") BattleView.logs.push(e.vows.length ? (u.side === "ally" ? TEXT.boss.vowOf(u.name) + " · " + BattleView.vowNames(u, e.vows) : TEXT.boss.logVow(BattleView.vowNames(u, e.vows))) : TEXT.boss.vowEnd);
      else if (e.type === "vow_break") BattleView.logs.push(TEXT.boss.logVowBreak(u.name, BattleView.vowNames(BattleState.unitById(st, e.boss || e.holder), e.keys)));
      else if (e.type === "vow_kept") BattleView.logs.push(e.n ? TEXT.boss.logVowKeptMine(u.name, e.n) : TEXT.boss.logVowKept);
      else if (e.type === "bone_break") BattleView.logs.push(TEXT.battle.logBoneBreak(u.name, e.blocked));
      else if (e.type === "next_buff") BattleView.logs.push(T.logNextBuff(u.name, e.kind, e.pct));
      else if (e.type === "reserve" && u) BattleView.logs.push(e.why === "aftermath" ? T.logAftermath(u.name, e.gain) : T.logQuiet(u.name, e.gain));
      else if (e.type === "star") BattleView.logs.push(T.logStar(u.name, e.ap));
      else if (e.type === "relic") BattleView.logs.push(TEXT.relic.log(GAME_RELICS[e.key].name));
      else if (e.type === "hand_plus") BattleView.logs.push(T.logHandPlus(e.n));
      else if (e.type === "next_cut") BattleView.logs.push(e.attack ? TEXT.fx.nextAtkCut(0, e) : T.logNextCut(e.n));
      else if (e.type === "free") BattleView.logs.push(T.logFree(GAME_CARDS[(st.hand.find(function (c) { return c.uid === e.card; }) || { id: "basicAttack" }).id].name));
      else if (e.type === "duel") BattleView.logs.push(T.logDuel(u.name, BattleState.unitById(st, e.target).name, e.n));
      else if (e.type === "overflow") BattleView.logs.push(T.logOverflow(BattleState.unitById(st, e.target).name));
      else if (e.type === "reroll") BattleView.logs.push(T.logReroll(u.name, e.fail));
      else if (e.type === "atone") BattleView.logs.push(T.logAtone(u.name, BattleState.unitById(st, e.target).name));
      else if (e.type === "debt") BattleView.logs.push(T.logDebt(e.n));
      else if (e.type === "take_debuffs") BattleView.logs.push(T.logTakeDebuffs(u.name));
      else if (e.type === "retain" && e.pick) BattleView.logs.push(T.logRetainPick(e.count));
      else if (e.type === "gold") BattleView.logs.push(T.logGold(u.name, e.gain));
      else if (e.type === "ember") BattleView.logs.push(T.logEmber(u.name, e.ap));
      else if (e.type === "low_ap") BattleView.logs.push(T.logLowAp(u.name, e.ap));
      else if (e.type === "food") BattleView.logs.push(T.logFood(e.from, e.to));
      else if (e.type === "hand_debt") BattleView.logs.push(T.logHandDebt(e.n));
      else if (e.type === "status_resist" && u && u.side === "ally" && (e.key === "exhaust" || e.key === "despair") && Trait.fatigueCut(st)) BattleView.logs.push(T.logResist(u.name, GAME_STATUS[e.key].name));
      else if (e.type === "ally_grave") BattleView.logs.push(TEXT.battle.logAllyGrave(u.name, e.pos));
      else if (e.type === "bell_stop") BattleView.logs.push(u.name + " " + (e.cancel ? TEXT.boss.knellCancel : TEXT.boss.bellStop));
      else if (e.type === "transfer") BattleView.logs.push(T.logTransfer(u.name, GAME_STATUS[e.key].name));
      else if (e.type === "sacrifice") BattleView.logs.push(T.logSacrifice(u.name, e.amount));
      else if (e.type === "status" && !e.tick && e.value > (e.from || 0)) BattleView.logs.push(T.logStatus(u.name, GAME_STATUS[e.key].name, e.value));
      else if (e.type === "wearer") BattleView.logs.push(WearView.log(e,u));
      else if (e.type === "king") BattleView.logs.push(KingView.log(st,e));
      else if (e.type === "court") BattleView.logs.push(TEXT.court.log(u.name, e));
      else if (e.type === "guard" && u.key === "redGuard") BattleView.logs.push(TEXT.court.log(u.name, { what: "guard", n: e.amount }));
      else if (e.type === "stunned") BattleView.logs.push(T.logStunned(u.name));
      else if (e.type === "trigger") BattleView.logs.push(T.logTrigger(GAME_CARDS[e.id].name, e.kind));
      else if (e.type === "enemy_act") BattleView.logs.push(T.logEnemy(u.name, e.name));
      else if (e.type === "turn" && e.side === "enemy") BattleView.logs.push(T.logEnemyTurn);
    });
    BattleFx.play(events, function () {
      if (BattleView.st !== st) return;
      const opening = document.getElementById("battle2").classList;
      const intro = opening.contains("b2-intro");
      opening.remove("b2-intro");
      BattleView.render();
      if (intro && !st.over && st.terrain?.length) BattleView.terrainNotice(st);
      setTimeout(function () { if (BattleView.st === st) Tips.battle(); }, BattleFx.ms(900)); // 첫 전투 안내 (U70): 카드가 손에 다 들어온 뒤
    });
  },

  color: function (unit) { return ALLY_COLORS[BattleView.st.allies.indexOf(unit)] || "#888"; },

  // ---- 그리기 ----
  // 위쪽 바의 식량·골드 (런이면 런의 골드 + 이 전투에서 얻은 골드). 방에 들어가며 먹은 식량은 첫 그림에서만 떠오른다
  res: function () {
    const st = BattleView.st, g = (typeof run !== "undefined" && run ? run.gold || 0 : st.purse || 0) + (st.gold || 0), loss = BattleView.setup.foodLoss;
    BattleView.setup.foodLoss = 0;
    return resBar(st.food || 0, g, loss, st.relics, 2);
  },
  render: function () {
    const st = BattleView.st, T = TEXT.battle, el = document.getElementById("battle2");
    const selCard = BattleView.sel !== null ? Combat.card(st, BattleView.sel) : null;
    const blocked = selCard && Combat.cannotPlay(st, selCard);
    const choose = selCard && !blocked && Combat.needsTarget(st, selCard);
    const targets = BattleView.pulling ? Boss.pullOptions(st) : choose ? Combat.targets(st, selCard, BattleView.picks) : selCard && !blocked ? BattleView.useSpots(selCard) : [];
    // 미리보기: 고르는 카드는 후보마다 따로(차례대로 고르는 카드는 앞에서 고른 대상과 함께), 고르지 않는 카드는 맞힐 대상 전체
    let prev = {};
    const swapping = selCard && Combat.data(selCard).fx.some(function (f) { return f.op === "swap"; });
    const chain = selCard && (swapping || Combat.spec(st, selCard).type === "allyThenEnemy") ? BattleView.picks : [];
    if (selCard && choose) targets.forEach(function (id) {
      if (chain.includes(id)) return;
      const p = Combat.preview(st, selCard.uid, chain.concat(id));
      if (p[id]) prev[id] = p[id];
      const w = st.wearer;
      if (w && id === w.uid && w.host && p[w.host]) prev[w.host] = p[w.host];
    });
    else if (selCard && !blocked) prev = Combat.preview(st, selCard.uid);
    // 예고형 행동이 노리는 아군 (U4: 붉은 표시)
    const aimed = {}, zone = Combat.zones(st);
    if (st.wearer && !st.over) Wearer.plan(st).targets.forEach(a=>aimed[a.uid]=1);
    BattleState.living(st, "enemy").forEach(function (u) {
      if (Terrain.dark(st) || !Status.canAct(u) || Mon.willHide(st, u)) return;
      CourtView.intents(u).forEach(function (it) {
        const t = CourtView.aim(u, it);
        if (t) aimed[t.uid] = (aimed[t.uid] || 0) + 1;
      }); // 어두움: 노리는 대원도 가린다
    });
    const g = Boss.grave(st), gi = g && g.boss.intent;
    const view = { targets: targets, picks: BattleView.picks, prev: prev, owner: selCard ? selCard.owner : null, aimed: aimed, zone: zone,
      marks: BattleView.graveMarks(st), grave: g ? g.pos : 0, bury: !!(gi && Combat.act(g.boss, gi.act) && Combat.act(g.boss, gi.act).target === "graveSlot") };
    const echo = st.turn === 1 && !st.turnPlays && (BattleView.setup.eventNotes || []).length;
    const logText = BattleView.pulling ? TEXT.boss.pullPick : selCard ? (choose ? T.pickTarget(BattleView.picks.length, Combat.pickCount(st, selCard)) : "") : echo ? TEXT.event.bossEcho : (BattleView.logs[BattleView.logs.length - 1] || "");
    const compact = st.hand.length > 5;
    const handAttrs = compact ? 'class="b2-hand compact" style="--cols:' + Math.ceil(st.hand.length / 2) + '"' : 'class="b2-hand"';
    let summary = "";
    if (selCard) {
      const d = Combat.data(selCard), spec = Combat.spec(st, selCard), owner = BattleState.unitById(st, selCard.owner);
      const target = BattleView.targetLabel({ target: spec.type, n: spec.n });
      summary = '<span class="b2-summary"><strong>' + owner.name + " · " + d.name + '</strong>　' +
        T.costLabel(Combat.cost(st, selCard), d.cost) + (target ? " · " + target : "") +
        '<span class="b2-effect">' + BattleView.cardText(selCard) + "</span></span>";
    }
    const anyPlayable = st.hand.some(c => !Combat.cannotPlay(st, c));
    const canSwap = !BattleView.pulling && !BattleView.picks.length && st.hand.some(c => Piles.canRedraw(st, c));
    let actions = !anyPlayable && canSwap ? T.redrawHint : logText;
    if (selCard) {
      const locked = selCard.temp || selCard.sin || Combat.data(selCard).sin;
      const empty = !st.deck.length && !st.discard.length;
      const label = locked ? T.redrawLocked : empty && st.redrawLeft ? T.redrawEmpty : T.redraw + " <b>" + st.redrawLeft + "</b>";
      actions = '<div class="b2-actions"><button class="b2-cinfo">' + T.cardInfo + '</button>' +
        (blocked ? '<span class="b2-toast">' + blocked + '</span>' : '<span>' + logText + '</span>') +
        '<button class="b2-redraw"' + (canSwap && Piles.canRedraw(st, selCard) ? "" : " disabled") + '>' + label + '</button></div>';
    }
    el.innerHTML =
      '<div class="b2-top"><span class="b2-ttl">' + (BattleView.setup.title || TEXT.party.testBattle) + '<span class="b2-turn">' + T.turnLabel(st.turn) + '</span></span>' + BattleView.res() + "<span>" + Settings.soundButton() + ' <button class="b2-speed">' + BattleFx.speed + "×</button></span></div>" +
      KingView.bar(st) + WearView.bar(st) +
      '<div class="b2-row enemy">' + [1, 2, 3, 4].map(function (p) { return BattleView.slotHtml("enemy", p, view); }).join("") + "</div>" +
      '<div class="b2-vs">' + BattleView.limitHtml(st) + BattleView.terrainHtml(st) + BattleView.vowHtml(st) + BattleView.lakeHtml(st) + BattleView.pactHtml(st) + BattleView.debtHtml(st) + CourtView.warning(st) + "</div>" +
      '<div class="b2-row ally">' + [4, 3, 2, 1].map(function (p) { return BattleView.slotHtml("ally", p, view); }).join("") + "</div>" +
      '<div class="b2-log' + (selCard ? " hint" : "") + '">' + summary + actions + "</div>" +
      '<div ' + handAttrs + '>' +
        st.hand.map(function (c) { return BattleView.cardHtml(c); }).join("") + "</div>" +
      '<div class="b2-bottom">' +
        '<div class="b2-piles">' + ["deck", "discard", "exile"].map(function (k) {
          return '<button class="b2-pile" data-pile="' + k + '">' + PILE_ICONS[k] + T[k] + "<b>" + st[k].length + "</b></button>";
        }).join("") + "</div>" +
        BattleView.apHtml(selCard ? Combat.cost(st, selCard) : 0) +
        '<button class="b2-end' + (anyPlayable || canSwap ? "" : " glow") + '">' + T.endTurn + "</button>" +
      "</div>" +
      (st.pending ? BattleView.chooseHtml() : "") +
      (st.over ? BattleView.resultHtml() : "") +
      '<div class="b2-toast" hidden></div><div class="b2-pop" hidden></div>';
    // 실제 폭에서 넘치는 긴 문장만 한 단계 줄인다. 짧은 카드는 큰 글씨를 유지한다.
    const texts = el.querySelectorAll(".b2-hand:not(.compact) .b2-ctext");
    Array.from(texts).filter(e => e.scrollHeight > e.clientHeight + 1).forEach(e => e.classList.add("fit"));
    BattleView.bind(el);
  },

  slotHtml: function (side, pos, view) {
    const st = BattleView.st, u = BattleState.unitAt(st, side, pos);
    const grave = side === "ally" && view.grave === pos ? '<span class="b2-gravemark' + (view.bury ? " bury" : "") + '">' + (view.bury ? TEXT.boss.bury : TEXT.boss.grave) + "</span>" : "";
    // 묘혈의 정수: 대원이 표시한 적 칸 (대원 색 테두리)
    const mark = side === "enemy" ? (view.marks[pos] || []).map(function (a) { return '<span class="b2-gravemark mine" style="border-color:' + BattleView.color(a) + '">' + TEXT.boss.grave + "</span>"; }).join("") : "";
    if (!u) return '<div class="b2-slot empty' + (grave ? " grave" : "") + '" data-pos="' + pos + '">' + grave + "</div>";
    if (u.pos !== pos) return ""; // 큰 보스의 두 번째 칸 (앞 칸에서 2칸 넓이로 그렸다)
    const pct = Math.max(0, Math.round(100 * u.hp / u.maxHp));
    const picked = view.picks.indexOf(u.uid);
    const cls = (view.targets.indexOf(u.uid) >= 0 && picked < 0 ? " can" : "") + (picked >= 0 ? " picked" : "") + (view.owner === u.uid ? " owner" : "") +
      (view.aimed[u.uid] || view.zone.has(u.uid) ? " aimed" : "") + (Mon.data(u).elite ? " elite" : "") + (u.summon ? " summon" : "") + (Mon.data(u).boss ? " boss" : "") + (u.size > 1 ? " big" : "") + (u.shield ? " shielded" : "") + (grave ? " grave" : "");
    const style = side === "ally" ? ' style="--c:' + BattleView.color(u) + '"' : u.size > 1 ? ' style="grid-column: span ' + u.size + '"' : "";
    return '<div class="b2-slot ' + side + cls + (u.kneelUntil ? " kneeling" : "") + '" data-pos="' + pos + '" data-uid="' + u.uid + '"' + style + ">" +
      '<div class="b2-intent">' + (side === "enemy" ? BattleView.intentHtml(u) : WearView.badge(BattleView.st,u) || (view.aimed[u.uid] || view.zone.has(u.uid) ? '<span class="b2-aim">' + (view.aimed[u.uid] ? (BattleView.st.wearer ? TEXT.wearer.incoming : TEXT.battle.aimed) : TEXT.battle.zoneAlert) + "</span>" : "")) +
        (pos === 1 ? '<span class="b2-front">' + TEXT.battle.front + "</span>" : "") + "</div>" +
      (picked >= 0 ? '<span class="b2-pick">' + (picked + 1) + "</span>" : "") +
      BattleView.previewHtml(view.prev[u.uid]) +
      grave + mark +
      (grave && !st.over ? '<button class="b2-pull' + (Boss.pullBlock(st) ? " off" : "") + '">' + TEXT.boss.pullOut(Boss.pullCost(st)) + "</button>" : "") +
      (Mon.data(u).elite ? '<span class="b2-elite" title="' + TEXT.battle.elite + '">♛</span>' : "") +
      '<div class="b2-figure">' + battleFigure(u) + CourtView.badge(u) + "</div>" +
      '<div class="b2-name' + (u.name.length > 6 ? " long" : "") + (u.name.replace(/ /g, "").length > 7 ? " x" : "") + '">' + u.name + "</div>" +
      '<div class="b2-hpbar"><div class="b2-hpfill" style="width:' + pct + '%"></div>' +
        (u.shield ? '<span class="b2-shield">' + u.shield + "</span>" : "") + "</div>" +
      '<div class="b2-hp">' + u.hp + "/" + u.maxHp + "</div>" +
      BattleView.gaugeHtml(u) + BattleView.partsHtml(u) +
      '<div class="b2-status">' + BattleView.statusHtml(u) + "</div>" +
      "</div>";
  },

  // 상태 아이콘 줄 (U3): 한 글자 + 남은 턴(중독은 X, 스택형은 스택). 칸이 좁아 3개까지, 넘치면 2개 + "+N" (전부는 칸을 눌러서)
  statusContent: function (key, value) {
    const d = GAME_STATUS[key];
    return (signArt(key, false, d.name) || d.mark) + "<small>" + value + "</small>";
  },

  // 먼저 풀어야 하는 상태가 +N 안으로 들어가지 않게 표시 순서만 바꾼다.
  statusRows: function (u) {
    const st = BattleView.st, rows = Status.list(u);
    if (u.side !== "ally") return rows;
    rows.forEach(function (s) {
      if (s.key === "vessel") s.warning = "턴 종료 시 그릇 발동";
      if (s.key === "whisper") {
        if (s.value >= Host.CFG.burstAt) s.warning = "턴 종료 시 속삭임 발동";
        else if (s.value === Host.CFG.burstAt - 1 && u.playedOn !== st.turn &&
          !Status.has(u, "ward") && !GearFx.immune(u, "whisper") &&
          BattleState.living(st, "enemy").some(e => Mon.passive(e).haze)) {
          s.warning = "쉬면 향 연기로 속삭임 발동";
          s.pending = true;
        }
      }
    });
    const rank = s => s.warning ? 0 : s.key === "stun" ? 1 : s.key === "whisper" || s.key === "bled" ? 2 : 3;
    return rows.sort((a, b) => rank(a) - rank(b));
  },

  statusHtml: function (u) {
    const l = BattleView.statusRows(u), show = l.length > 3 ? 2 : 3;
    return l.slice(0, show).map(function (s) {
      const cls = s.pending ? " caution" : s.warning ? " danger" : "";
      const mark = s.warning ? '<b title="' + s.warning + '">!</b>' : "";
      return '<span class="b2-st ' + s.data.type + cls + '" data-k="' + s.key + '">' + mark + BattleView.statusContent(s.key, s.value) + "</span>";
    }).join("") + (l.length > show ? '<span class="b2-st more">+' + (l.length - show) + "</span>" : "");
  },

  // 유닛 상세 (U51·U52·U53 일부): 스탯과 걸린 상태의 설명·남은 턴
  showUnit: function (uid) {
    const u = BattleState.unitById(BattleView.st, uid), T = TEXT.battle;
    const d = Mon.data(u), acts = u.side === "enemy" && GAME_ENEMIES[u.key] ? Combat.acts(u) : [];
    // 적 상세 (U51): 스탯, 패시브, 행동표(확률), 걸린 상태
    const traits = (u.ess || []).map(function (k) { const e = GAME_ESSENCES[k]; return e && e.trait ? Object.assign({ grade: e.grade }, e.trait) : null; }).filter(Boolean); // 등급 색 (U56)
    const statuses = BattleView.statusRows(u);
    const warnings = statuses.filter(s => s.warning).map(s => '<b class="b2-risk">! ' + s.warning + '</b>');
    const lines = [TEXT.party.stats(u)].concat(warnings, CourtView.lines(u), KingView.lines(u), BattleView.intentLines(u), BattleView.gaugeLines(u))
      .concat(d.passiveName ? ['<b class="kw-kw">' + T.passive + " · " + d.passiveName + "</b> " + Kw.mark(d.passiveDesc)] : [])
      .concat(d.vows ? ['<b class="kw-kw">' + TEXT.boss.vowKinds + "</b> " + Object.keys(d.vows).map(function (k) { return d.vows[k].name + "(" + d.vows[k].desc + ")"; }).join(", ")] : [])
      .concat(u.epi ? [Explain.epiLine(u.epi)] : [])
      .concat(traits.map(function (t) { return '<b class="kw-kw">' + T.trait + " · " + t.name + "</b> " + '<span class="g-tag g-' + t.grade + '">' + TEXT.grade[t.grade] + "</span> " + Kw.mark(t.desc); }))
      .concat((u.gear || []).filter(function (g) { return Gear.data(g.key) && Gear.data(g.key).fxText; }).map(function (g) { const e = Gear.data(g.key); return '<b class="kw-kw">' + TEXT.gear.fxDetail + " · " + e.name + "</b>" + GearView.fxHtml(e, g.lv, Kw.mark); }))
      .concat((u.marks || []).map(function (it) { const m = Mark.data(it.key); return '<b class="mk-' + m.type + '">' + signArt(it.key, true) + TEXT.event.markKind[m.type] + " · " + m.name + "</b> (" + TEXT.event.dur(it.left) + ") " + Kw.mark(m.desc); }))
      .concat(statuses.map(function (s) {
        return '<b class="' + s.data.type + '">' + signArt(s.key) + s.data.name + " " + T.statusTurns(s.data, s.value) + (s.key === "burn" ? " " + T.burnPer(Relic.dot(BattleView.st, u, Status.burnDamage(u))) : "") + "</b> · " + Explain.other(s.data.desc, s.data.name);
      }))
      .concat(acts.length ? ['<b class="kw-kw">' + T.acts + "</b>" + CodexView.actsHtml(u, u.key, acts)] : [])
      .concat(u.host > 0 || u.face ? ['<b class="kw-kw">' + (u.demon ? TEXT.host.personTable : TEXT.host.demonTable) + "</b>" + CodexView.actsHtml(Object.assign({}, u, { demon: !u.demon }), u.key, u.demon ? d.acts : d.demonActs)] : [])
      .concat(u.sewn ? ['<b class="kw-kw">' + d.passiveName + "</b>" + CodexView.actsHtml(u, u.key, u.sewn.map(function (id) { return Combat.act(u, id); }))] : []); // 행동마다 효과까지 (도감과 같은 글, 지금 스탯으로)
    BattleView.popup(u.name + (d.boss ? " · " + TEXT.boss.title + (d.phases ? " " + TEXT.boss.phase(u.phase + 1 || 1) : "") : d.elite ? " · " + T.elite : u.summon ? " · " + T.summoned : ""), lines);
  },

  // 머리 위 예고 아이콘의 뜻 (어두움이면 가린다)
  intentLines: function (u) {
    const T = TEXT.explain, dark = Terrain.dark(BattleView.st);
    if (u.side !== "enemy" || !u.intent || Status.has(u, "stun")) return [];
    if (!dark && Mon.willHide(BattleView.st, u)) return [TEXT.battle.avoidFront];
    const title = "<b>" + T.intentTitle + "</b> · ";
    if (dark) return [title + T.intentDark];
    return CourtView.intents(u).map(function (it) {
      const a = Court.herald(BattleView.st, u, Combat.act(u, it.act));
      if (!a) return "";
      if (a.id === "courtOrder") return title + a.name + " · " + TEXT.court.orderHint;
      const aimed = CourtView.aim(u, it);
      const target = a.id === "threeBalls" ? TEXT.court.random : aimed ? aimed.name : TEXT.codex.target[a.aim || a.target];
      const power = BattleView.intentPower(u, it, a);
      return title + [a.name, T.intent[Combat.actKind(a)], target, power && T.intentPower(power)].filter(Boolean).join(" · ");
    }).filter(Boolean);
  },
  // 칸 안의 수치 (타종·판결 등)의 뜻
  gaugeLines: function (u) {
    const last = u.relayOwner && BattleState.unitById(BattleView.st, u.relayOwner);
    return (last ? [TEXT.bond.last(last.name)] : []).concat(Boss.gauges(u).map(function (x) { return "<b>" + TEXT.boss.gauge[x.key] + " " + x.value + (x.max ? "/" + x.max : "") + "</b> · " + TEXT.explain.gauge[x.key]; }));
  },

  // 서약 띠 (적 줄과 아군 줄 사이): 재의 신부의 서약, 서약의 정수를 가진 대원의 서약. 이번 턴에 어겼으면 붉게
  // 잿바람 (턴 제한): 시작 3턴 전부터 알린다
  limitHtml: function (st) {
    const L = Limit.info(st);
    return L ? '<div class="b2-limit' + (L.left ? "" : " on") + '" data-i="note:limit">' + (L.left ? TEXT.limit.soon(L.left, L.pct) : TEXT.limit.now(L.stage, L.pct)) + "</div>" : "";
  },
  // 지형 (구현 59번): 이 전투의 환경 효과 이름. 누르면 설명
  terrainHtml: function (st) {
    return st.terrain?.length ? '<button class="b2-terrain">' + TEXT.terrain.label + st.terrain.map(function (k) {
      return "<b>" + terrainSign(k) + GAME_TERRAIN[k].name + (k === "graveyard" && BattleView.setup.graveRound ? " " + BattleView.setup.graveRound + "/2" : "") + "</b>";
    }).join("") + "</button>" : "";
  },
  terrainNotice: function (st) {
    const el = document.createElement("div"), ms = st.terrain.length > 1 ? 4800 : 3200;
    el.className = "terrain-notice";
    el.setAttribute("role", "status");
    el.style.setProperty("--duration", ms + "ms");
    el.innerHTML = "<h3>" + TEXT.terrain.title + "</h3>" + st.terrain.map(k => Explain.terrainLine(k, BattleView.setup, true)).join("");
    document.getElementById("battle2").appendChild(el);
    setTimeout(function () {
      if (!el.isConnected) return;
      el.remove();
      if (BattleView.st === st) Tips.battle();
    }, ms);
  },
  showTerrain: function () {
    const st = BattleView.st;
    BattleView.popup(TEXT.terrain.title, st.terrain.map(k => Explain.terrainLine(k, BattleView.setup)));
  },
  vowHtml: function (st) {
    return Vow.holders(st).map(function (h) {
      const V = Vow.kinds(h), broke = h.vowTurn && h.vowTurn.broke, mine = h.side === "ally";
      return '<div class="b2-vow' + (mine ? " mine" : "") + (broke ? " broke" : "") + '" data-i="vow:">' + (mine ? TEXT.boss.vowOf(h.name) : TEXT.boss.vow) + " · " +
        h.vows.map(function (k) { return "<b>" + V[k].name + "</b> " + V[k].short; }).join(" · ") +
        (broke ? ' <span class="b2-vowx">' + TEXT.boss.vowBroke + "</span>" : "") + "</div>";
    }).join("");
  },
  // 호수 띠 (거울 호수의 여인): 비칠 순서, 지금까지 쓴 장수, 비친 카드와 되돌아올 것. 다음 카드가 비치면 붉게
  lakeHtml: function (st) {
    const u = Lake.of(st), T = TEXT.boss, l = u && u.lake;
    if (!l || !l.nums.length) return "";
    const next = Lake.next(u);
    return '<div class="b2-vow b2-lake' + (next ? " broke" : "") + '" data-uid="' + u.uid + '">' + T.lake + " · <b>" + T.lakeNums(l.nums) + "</b> · " + (next ? '<span class="b2-vowx">' + T.lakeNext + "</span>" : T.lakeNow(l.played)) +
      l.got.map(function (o) { return "<br>" + T.lakeGot(GAME_CARDS[o.id].name, o.kind, o.value, BattleState.unitById(st, o.by).name); }).join("") + "</div>";
  },
  // 거래 띠 (서리 계약자): 이번 턴 거래와 [받는다] 단추, 갚을 날
  pactHtml: function (st) {
    const u = Pact.of(st), T = TEXT.boss, p = u && u.pact;
    if (!p) return "";
    const o = p.offer, line = p.taken ? T.pactTaken : o ? CodexView.dealText(Pact.deal(u, o.key), o.mul) + ' <button class="b2-take">' + T.pactTake + "</button>" : T.pactFull;
    return '<div class="b2-vow b2-pact">' + line + (p.debts.length ? "<br>" + T.pactDue + " · " + p.debts.map(function (x) { const d = Pact.deal(u, x.key); return d.name.split(" ")[0].replace(/[을를]$/, "") + " <b>" + T.pactLeft(x.left) + "</b>"; }).join(" · ") : "") + "</div>";
  },
  // 갚을 날 (계약의 정수): 대가마다 남은 턴
  debtHtml: function (st) {
    const l = st.debts || [], T = TEXT.battle;
    return l.length ? '<div class="b2-vow b2-pact b2-debt">' + T.debtDue + " · " + l.map(function (x) { return T.debtName(x.kind, x.n) + " <b>" + TEXT.boss.pactLeft(x.left) + "</b>"; }).join(" · ") + "</div>" : "";
  },
  // 대원이 표시한 묘혈 칸: { 적 칸 번호: [대원...] } (큰 적은 앞 칸에 모은다)
  graveMarks: function (st) {
    const m = {};
    BattleState.living(st, "ally").forEach(function (a) {
      if (!a.graveMark || !Trait.get(a).graveMark) return;
      const t = BattleState.unitAt(st, "enemy", a.graveMark), p = t ? t.pos : a.graveMark;
      (m[p] = m[p] || []).push(a);
    });
    return m;
  },
  vowNames: function (h, keys) { const V = Vow.kinds(h); return keys.map(function (k) { return V[k] ? V[k].name : k; }).join(" · "); },
  // 기믹 수치 (bosses.md "기믹 표시"): 칸 안에 늘 보인다. 예) 타종 2/4 · 멈춤 12/30, 대원의 타종 3/7
  gaugeHtml: function (u) {
    const g = Boss.gauges(u);
    return g.length ? '<div class="b2-gauge' + (g.length > 1 ? " two" : "") + '">' + g.map(function (x) {
      return '<span class="g-' + x.key + (x.remaining ? " bond-left" : x.max && x.value >= x.max ? " full" : "") + '">' + TEXT.boss.gauge[x.key] + " " + x.value + (x.max ? "/" + x.max : "") + "</span>";
    }).join(" · ") + "</div>" : "";
  },
  // 거신의 부위 (3막 보스): 남은 겹. 누르면 때릴 부위로 고른다. 대상을 고르는 카드를 들고 누르면 그 부위를 바로 친다
  partsHtml: function (u) {
    if (!u.parts) return "";
    return '<div class="b2-parts">' + Colossus.KEYS.map(function (k) {
      const v = u.parts[k];
      return '<button class="b2-part' + (u.aim === k ? " on" : "") + (v ? "" : " broken") + '" data-part="' + k + '" data-boss="' + u.uid + '">' + TEXT.boss.part[k] + "<b>" + (v || TEXT.boss.partBroken) + "</b></button>";
    }).join("") + "</div>";
  },
  tapPart: function (uid, k) {
    if (BattleFx.busy) return;
    const st = BattleView.st, c = BattleView.sel !== null ? Combat.card(st, BattleView.sel) : null;
    Colossus.aim(BattleState.unitById(st, uid), k);
    if (c && Combat.needsTarget(st, c) && Combat.targets(st, c, BattleView.picks).indexOf(uid) >= 0) BattleView.tapUnit(uid); else BattleView.render();
  },
  // 적 머리 위 예고 (U4): 아이콘 + 예상 피해(방어막 반영 전). 전원 공격은 "전원", 예고형은 "!". 다중 행동은 둘 다
  intentHtml: function (u) {
    if (Status.has(u, "stun")) return '<span class="b2-int k-stun">' + TEXT.battle.stunned + "</span>";
    if (Terrain.dark(BattleView.st)) return u.intent ? '<span class="b2-int k-dark">' + TEXT.terrain.hidden + "</span>" : ""; // 어두움 (지형)
    if (Mon.willHide(BattleView.st, u)) return '<span class="b2-int">' + TEXT.battle.avoidFront + "</span>";
    if (u.kneelUntil && !u.intent) return '<span class="b2-int k-stun">' + GAME_STATUS.kneeling.name + '</span>';
    if (u.intent && u.intent.act === "courtOrder") return CourtView.command(u);
    if (u.intent && u.intent.act === "reread") return CourtView.read(u);
    if (u.intent && u.intent.act === "swordLift") return '<span class="b2-int k-charge">' + TEXT.court.judgment + '</span>';
    if (u.intent && (u.key === "tornHerald" || u.key === "laughingJester")) return '<span class="court-acts">' + CourtView.intents(u).map(it => CourtView.intent(u, it)).join("<em>?</em>") + "</span>";
    return [u.intent, u.intent2].map(function (it) { return it ? BattleView.intentOne(u, it) : ""; }).join("");
  },
  intentOne: function (u, it) {
    const a = Combat.act(u, it.act);
    if (!a) return "";
    if (a.id === "kingSide") return '<span class="b2-int k-buff">' + TEXT.king.roles[u.king.past[3]] + '</span>';
    if (!a.fx.length) return '<span class="b2-int k-' + Combat.actKind(a) + '">' + a.name + "</span>"; // 비틀거림처럼 아무것도 안 하는 행동
    const kind = Combat.actKind(a);
    const power = BattleView.intentPower(u, it, a);
    return '<span class="b2-int k-' + kind + '"><svg viewBox="0 0 24 24">' + INTENT_ICONS[kind] + "</svg>" +
      power + (a.target === "allyAll" && power ? '<small>' + TEXT.battle.allTargets + "</small>" : "") + (a.telegraph ? "<b>" + (TEXT.battle.zone[a.target] || "!") + "</b>" : "") + "</span>";
  },
  intentPower: function (u, it, a) {
    if (u.king) a = King.preview(BattleView.st,u,it.act);
    let n = 0;
    let hits = 1;
    Trait.aura(BattleView.st, u); // 쇠약 (저주 직조사)
    const aimed = it.target ? BattleState.unitById(BattleView.st, it.target) : null;
    a.fx.forEach(function (f) {
      f = Crowd.fx(u, f);
      if (f.op !== "dmg" || f.to === "sides") return; // 옆 칸이 맞는 피해는 더하지 않는다
      if (f.perStatus && aimed) f = Object.assign({}, f, { k: f.k + f.perStatus.k * (aimed.status[f.perStatus.key] || 0), perStatus: null }); // 깨뜨리기: 예고한 대상의 지금 스택으로
      n += Fx.calc(u, null, f); hits = Math.max(hits, f.hits || f.randomHits || 1);
    });
    return n ? String(n) + (hits > 1 ? "×" + hits : "") : "";
  },

  // 예상 수치 (U17): 잃는 체력(빨강, 쓰러지면 해골), 방어막이 막는 양, 얻는 방어막(파랑), 회복(초록)
  previewHtml: function (p) {
    if (!p) return "";
    const parts = [];
    if (p.hp || p.blocked) parts.push('<b class="pv-dmg">' + (p.lethal ? '<svg class="pv-skull" viewBox="0 0 24 24">' + INTENT_ICONS.debuff + "</svg>" : "") + "-" + p.hp + "</b>" + (p.blocked ? '<i class="pv-blk">막' + p.blocked + "</i>" : ""));
    if (p.shield) parts.push('<b class="pv-sh">+' + p.shield + "</b>");
    if (p.heal) parts.push('<b class="pv-heal">+' + p.heal + "</b>");
    if (p.chooseDirection) parts.push('<span class="pv-path">' + TEXT.battle.directionHint + '</span>');
    if (p.move) {
      const m = p.move, T = TEXT.battle;
      // 효과가 한꺼번에 바뀌면 범위와 직접 고른 대상의 변화를 먼저 보여 준다.
      const rank = function (x) { return x.key === "zone" ? 0 : x.pos === m.from ? 1 : 2; };
      const notes = m.changes.slice().sort(function (a, b) { return rank(a) - rank(b); }).map(T.moveNote);
      if (notes.length > 3) notes.splice(2, notes.length - 2, "+" + (notes.length - 2));
      parts.push('<span class="pv-path' + (m.from === m.to ? ' blocked' : '') + '">' + T.movePath(m) + '</span>');
      if (notes.length) parts.push('<small class="pv-note">' + notes.join("<br>") + '</small>');
    }
    return parts.length ? '<div class="b2-preview">' + parts.join(" ") + "</div>" : "";
  },

  // 버리기·찾기 고르기 창: 후보 카드를 눌러 고르고 [확인]
  chooseHtml: function () {
    const st = BattleView.st, p = st.pending, T = TEXT.battle, need = Piles.chooseCount(st);
    if (p.kind === "status") { // 저주 옮기기: 옮길 디버프 버튼
      const from = BattleState.unitById(st, p.from);
      return '<div class="b2-choose"><div class="b2-chbox"><h3>' + T.chooseStatus + "</h3>" +
        '<div class="b2-chstatus">' + p.options.map(function (k) {
          const d = GAME_STATUS[k];
          return '<button class="b2-chst' + (BattleView.chosen.indexOf(k) >= 0 ? " chosen" : "") + '" data-key="' + k + '">' + signArt(k) + d.name + " " + T.statusTurns(d, from.status[k] || 0) + "</button>";
        }).join("") + "</div>" +
        '<button class="b2-chok"' + (BattleView.chosen.length === need ? "" : " disabled") + ">" + T.chooseOk(BattleView.chosen.length, need) + "</button></div></div>";
    }
    if (p.kind === "debt") { // 이름 지우기 (계약의 정수): 지울 대가 버튼
      return '<div class="b2-choose"><div class="b2-chbox"><h3>' + T.chooseDebt + '</h3><div class="b2-chstatus">' + p.options.map(function (k) {
        const x = st.debts.find(function (d) { return d.id === k; });
        return '<button class="b2-chst' + (BattleView.chosen.indexOf(k) >= 0 ? " chosen" : "") + '" data-key="' + k + '">' + T.debtName(x.kind, x.n) + " · " + TEXT.boss.pactLeft(x.left) + "</button>";
      }).join("") + '</div><button class="b2-chok"' + (BattleView.chosen.length === need ? "" : " disabled") + ">" + T.chooseOk(BattleView.chosen.length, need) + "</button></div></div>";
    }
    if (p.kind === "dir") { // 줄자 던지기: 밀기·당기기 버튼
      return '<div class="b2-choose"><div class="b2-chbox"><h3>' + T.chooseDir + '</h3><div class="b2-chstatus">' + p.options.map(function (k) {
        const path = Pos.direction(st, k);
        return '<button class="b2-chst b2-dir' + (BattleView.chosen.indexOf(k) >= 0 ? " chosen" : "") + '" data-key="' + k + '">' +
          T.dirName[k] + '<b>' + T.movePath(path) + '</b>' +
          path.changes.map(function (x) { return '<small>' + T.moveNote(x) + '</small>'; }).join("") + "</button>";
      }).join("") + '</div><button class="b2-chok"' + (BattleView.chosen.length === need ? "" : " disabled") + ">" + T.chooseOk(BattleView.chosen.length, need) + "</button></div></div>";
    }
    const fromHand = { discard: 1, keep: 1, seal: 1, retain: 1, free: 1, copy: 1, brew: 1, exile: 1, vexile: 1, sweep: 1, burn: 1 }, title = { sweep: T.chooseSweep, burn: T.chooseBurn, exile: T.chooseExile, vexile: T.chooseVexile(p.left), unexile: p.normalCost ? T.chooseRead : T.chooseUnexile, peek: T.choosePeek, brew: T.chooseBrew, keep: T.chooseKeep(p.tempLimit, need), seal: T.chooseSeal(need), retain: p.record ? T.chooseBookmark(need) : T.chooseRetain, free: T.chooseFree, copy: T.chooseCopy, foresee: T.chooseForesee, back: T.chooseBack(need) };
    const skipKeep = !BattleView.chosen.length && ["keep", "seal", "retain"].includes(p.kind);
    const pool = fromHand[p.kind] ? st.hand : p.kind === "back" ? st.discard : p.kind === "unexile" ? st.exile : st.deck;
    const cards = p.options.map(function (id) { return pool.find(function (c) { return c.uid === id; }); }).filter(Boolean);
    if (p.kind === "search") cards.sort(function (a, b) { return GAME_CARDS[a.id].name < GAME_CARDS[b.id].name ? -1 : 1; }); // 덱 순서를 알 수 없게
    return '<div class="b2-choose"><div class="b2-chbox"><h3>' + (p.kind === "discard" ? T.chooseDiscard(need) : title[p.kind] || T.chooseSearch) + "</h3>" +
      '<div class="b2-chcards">' + cards.map(function (c) { return BattleView.cardHtml(c, true); }).join("") + "</div>" +
      '<button class="b2-chok"' + (BattleView.chosen.length >= Piles.chooseMin(st) ? "" : " disabled") + ">" + (skipKeep ? T.noRetain : T.chooseOk(BattleView.chosen.length, need)) + "</button></div></div>";
  },

  // choosing = 고르기 창 안의 카드 (흐리게 하지 않고, 고른 카드는 표시)
  // 카드 글 (키워드 표시 전)
  cardText: function (c) {
    return CardInfo.text(Combat.data(c), BattleState.unitById(BattleView.st, c.owner), c, BattleView.st);
  },
  cardTag: function (c) {
    const d = Combat.data(c), T = TEXT.battle;
    const o = BattleState.unitById(BattleView.st, c.owner);
    return [Court.isMarked(BattleView.st, c) ? TEXT.court.tag : "", Frost.iced(BattleView.st, c) ? T.tagIced : "", o && BattleView.st.hand.indexOf(c) >= 0 && Trait3.echoes(BattleView.st, c, o, (BattleView.st.turnPlays || 0) + 1) ? T.tagEcho : "", c.falseRate ? T.tagFalse : c.temp ? T.tagTemp : d.once ? T.tagOnce : (d.retain || c.retain) ? T.tagRetain : ""].filter(Boolean).join("·"); // 언 카드 (3막 서리)
  },
  // 카드 설명 (U14: 길게 누르기, 고른 카드의 ⓘ): 비용·종류·대상, 카드 글과 누를 수 있는 키워드
  showCard: function (uid) {
    const r = BattleView.cardExplain(uid);
    if (r && Combat.card(BattleView.st, uid)) r.lines.push(TEXT.battle.redrawHelp(BattleView.st.redrawMax, GAME_RULES.redrawAt));
    if (r) BattleView.popup(r.title, r.lines);
  },
  cardExplain: function (uid) {
    const st = BattleView.st, c = st.hand.concat(st.deck, st.discard, st.exile).find(function (x) { return x.uid === uid; });
    if (!c) return null;
    const owner = BattleState.unitById(st, c.owner);
    return { title: itemArt("card", c.id) + Combat.data(c).name + " · " + owner.name, lines: (Court.isMarked(st, c) ? [TEXT.court.warning] : []).concat(CardInfo.lines(Combat.data(c), owner, c, st, BattleView.cardTag(c), Combat.cost(st, c))) };
  },
  cardHtml: function (c, choosing) {
    const st = BattleView.st, d = Combat.data(c), owner = BattleState.unitById(st, c.owner);
    const off = choosing ? null : Combat.cannotPlay(st, c);
    const brief = TEXT.battle.comboHand[EssUp.baseId(c.id)], f = d.fx[0];
    const full = brief ? brief(Fx.calc(owner, null, f, c) + (f.plusShield ? Math.floor(owner.shield * f.plusShield) : 0),
      f.perStatus && Math.floor(owner[f.stat] * f.perStatus.k), d.refund) : BattleView.cardText(c), text = Kw.mark(d.target === "byPos" ? full.replace(/ \((적|아군)[^)]*\)/g, "") : full), tag = BattleView.cardTag(c);
    const vowx = !choosing && !off && Vow.breaks(st, c); // 쓰면 서약 위반
    const cls = (Court.isMarked(st, c) ? " scorched" : "") + (c.temp ? " temp" : "") + ((d.retain || c.retain) ? " keep" : "") + (choosing && BattleView.chosen.indexOf(c.uid) >= 0 ? " chosen" : "") + (Frost.iced(st, c) ? " iced" : ""); // iced = 언 카드 (3막 서리)
    return '<div class="b2-card t-' + d.type + cls + (BattleView.sel === c.uid ? " sel" : "") + (off ? " off" : "") + (vowx ? " vowx" : "") + '" data-uid="' + c.uid + '"' +
      ' style="--c:' + BattleView.color(owner) + '">' +
      (st.wearer?.host && c.owner===st.wearer.host ? '<b class="wear-disabled">'+TEXT.wearer.locked+'</b>' : "") +
      '<div class="b2-band"></div><span class="b2-etch">' + itemArt("card", c.id) + "</span>" +
      '<div class="b2-cost' + (Combat.cost(st, c) < d.cost ? " down" : "") + '">' + Combat.cost(st, c) + (Combat.cost(st, c) < d.cost ? "<s>" + d.cost + "</s>" : "") + "</div>" + // 비용이 줄면 색과 원래 값 (U31)
      (tag ? '<div class="b2-ctag">' + tag + "</div>" : "") +
      (vowx ? '<div class="b2-cvow">' + TEXT.boss.cardVow + "</div>" : "") +
      '<div class="b2-cname' + (d.name.length > 5 ? " long" : "") + (d.name.length > 7 ? " x" : "") + '">' + d.name + "</div>" +
      '<div class="b2-ctext' + (text.replace(/<[^>]*>/g, "").length > 18 ? " dense" : "") + '">' + text + "</div>" + // 글이 길면 작게 5줄 (칸에 따라 다른 카드의 대상은 설명 창에서)
      '<div class="b2-ctarget">' + (d.target === "byPos" ? "" : d.target === "enemy12All" ? TEXT.battle.handFrontPair : BattleView.targetLabel(d)) + "</div>" +
      '<div class="b2-owner">' + owner.name + "</div>" +
      "</div>";
  },

  // 카드 글·대상 표기는 js/cardinfo.js (정비 화면과 함께 쓴다)
  fxText: function (owner, list, card) { return CardInfo.fxText(owner, list, card, BattleView.st); },
  targetLabel: function (d) { return CardInfo.targetLabel(d); },

  // 행동력 원형 게이지 (U6): 이월된 양은 어두운 색, 이번 턴에 받은 양은 밝은 색. spend = 고른 카드 비용 (U20: 그만큼 깜빡임)
  apHtml: function (spend) {
    const st = BattleView.st, C = 2 * Math.PI * 22, ap = Math.max(0, st.ap); // 빌린 시간: 빚(음수)이면 원은 비우고 숫자를 빨갛게
    const carry = Math.max(0, Math.min(BattleView.carry, ap)), fresh = ap - carry;
    const arc = function (from, len, cls) {
      return '<circle r="22" cx="26" cy="26" class="' + cls + '" stroke-dasharray="' + (C * len / st.apMax) + " " + C + '" stroke-dashoffset="' + (-C * from / st.apMax) + '"/>';
    };
    return '<div class="b2-ap"><svg viewBox="0 0 52 52"><circle r="22" cx="26" cy="26" class="bg"/>' +
      arc(0, carry, "carry") + arc(carry, fresh, "fresh") + (spend ? arc(Math.max(0, ap - spend), Math.min(spend, ap), "spend") : "") + "</svg>" +
      '<div class="b2-apnum' + (st.ap < 0 ? " debt" : "") + '">' + st.ap + "<small>/" + st.apMax + "</small></div>" +
      (st.reserve ? '<div class="b2-reserve">' + TEXT.battle.reserveLabel(st.reserve) + "</div>" : "") + "</div>";
  },

  resultHtml: function () {
    const T = TEXT.battle, win = BattleView.st.over === "win";
    if (win && BattleView.setup.graveRound === 1) {
      const r = BattleView.outcome, R = TEXT.run;
      return '<div class="b2-result"><div class="b2-rbox">' + terrainSign("graveyard") + '<h3>' + R.graveWon + '</h3><p>' + R.graveWait +
        (r?.dead.length ? '<br>' + TEXT.party.died(r.dead.map(Party.fullName).join(", ")) : "") +
        (r?.care?.total ? '<br>' + R.care(r.care.pct, r.care.total) : "") + '</p><button class="b2-close">' + R.graveNext + '</button></div></div>';
    }
    return '<div class="b2-result"><div class="b2-rbox"><h3>' + (win ? T.winTitle : T.loseTitle) + "</h3><p>" + (win ? T.win : T.lose) + "</p>" +
      (BattleView.onClose ? "" : '<button class="b2-again">' + T.again + "</button>") + '<button class="b2-close">' + T.close + "</button></div></div>";
  },

  // ---- 입력 ----
  bind: function (el) {
    const st = BattleView.st;
    el.querySelectorAll(".b2-hand .b2-card").forEach(function (b) {
      b.onclick = function (ev) { ev.stopPropagation(); BattleView.tapCard(+b.dataset.uid); };
      CardDrag.bind(b);
    });
    // 고르기 창: 카드를 눌러 고르기·빼기, 다 고르면 [확인]
    el.querySelectorAll(".b2-chcards .b2-card").forEach(function (b) {
      Kw.longPress(b, function () { BattleView.showCard(+b.dataset.uid); });
      b.onclick = function (ev) {
        ev.stopPropagation();
        if (BattleFx.busy || !b.isConnected || !st.pending) return;
        const id = +b.dataset.uid, i = BattleView.chosen.indexOf(id), need = Piles.chooseCount(st);
        const scroll = b.parentElement.scrollTop;
        if (i >= 0) BattleView.chosen.splice(i, 1);
        else if (need === 1) BattleView.chosen = [id];
        else if (BattleView.chosen.length < need) {
          if (!Piles.fitsKeep(st, BattleView.chosen.concat(id))) {
            BattleView.toast(TEXT.battle.keepTempLimit(st.pending.tempLimit));
            return;
          }
          BattleView.chosen.push(id);
        }
        BattleView.render();
        el.querySelector(".b2-chcards").scrollTop = scroll;
      };
    });
    el.querySelectorAll(".b2-chst").forEach(function (b) {
      b.onclick = function (ev) { ev.stopPropagation(); BattleView.chosen = [b.dataset.key]; BattleView.render(); };
    });
    const chok = el.querySelector(".b2-chok");
    if (chok) chok.onclick = function (ev) {
      ev.stopPropagation();
      if (BattleFx.busy || !chok.isConnected || st !== BattleView.st || !st.pending) return;
      const kind = st.pending.kind;
      if (!Piles.choose(st, BattleView.chosen)) return;
      // 이전 화면을 쓰는 전투 연출이 끝날 때까지 확인 창이 남거나 다시 눌리지 않게 한다.
      chok.closest(".b2-choose").remove();
      if (kind === "keep" || kind === "seal" || kind === "retain") {
        BattleView.chosen.forEach(id => el.querySelector('.b2-hand [data-uid="' + id + '"]')?.classList.add("keep"));
      }
      BattleView.chosen = [];
      BattleView.refresh();
    };
    const redraw = el.querySelector(".b2-redraw");
    if (redraw) {
      const uid = BattleView.sel;
      redraw.onclick = function (ev) {
        ev.stopPropagation();
        if (BattleFx.busy || st !== BattleView.st || uid !== BattleView.sel || BattleView.picks.length || BattleView.pulling) return;
        if (!Piles.redraw(st, uid)) return;
        BattleView.cancel();
        BattleView.refresh();
      };
    }
    const ci = el.querySelector(".b2-cinfo");
    if (ci) ci.onclick = function (ev) { ev.stopPropagation(); BattleView.showCard(BattleView.sel); }; // 고른 카드 설명
    const pull = el.querySelector(".b2-pull");
    if (pull) pull.onclick = function (ev) { ev.stopPropagation(); BattleView.tapPull(); };
    if (st.wearer) WearView.bind(el,st);
    const deal = el.querySelector(".king-take");
    if (deal) deal.onclick = function (ev) {
      ev.stopPropagation();
      if (BattleFx.busy || !KingSide.take(st)) return;
      BattleView.cancel();
      BattleView.refresh();
    };
    const tk = el.querySelector(".b2-take");
    if (tk) tk.onclick = function (ev) { ev.stopPropagation(); if (BattleFx.busy || !Pact.take(st)) return; BattleView.cancel(); BattleView.refresh(); }; // 거래를 받는다
    const lk = el.querySelector(".b2-lake");
    if (lk) lk.onclick = function (ev) { ev.stopPropagation(); if (!BattleFx.busy) BattleView.showUnit(+lk.dataset.uid); }; // 호수 띠: 여인의 설명
    el.querySelectorAll(".b2-part").forEach(function (b) { b.onclick = function (ev) { ev.stopPropagation(); BattleView.tapPart(+b.dataset.boss, b.dataset.part); }; }); // 거신의 부위
    el.querySelectorAll(".b2-slot[data-uid]").forEach(function (b) {
      b.onclick = function (ev) { ev.stopPropagation(); BattleView.tapUnit(+b.dataset.uid); };
    });
    el.querySelector(".b2-end").onclick = function (ev) {
      ev.stopPropagation();
      if (BattleFx.busy || st.over) return;
      BattleView.cancel();
      BattleView.chosen = []; // 기록(기록관): 턴 끝 고르기 창이 빈 선택으로 열린다
      Combat.endTurn(st);
      BattleView.refresh();
    };
    el.querySelectorAll(".b2-pile").forEach(function (b) {
      b.onclick = function (ev) { ev.stopPropagation(); BattleView.showPile(b.dataset.pile); };
    });
    const tr = el.querySelector(".b2-terrain");
    if (tr) tr.onclick = function (ev) { ev.stopPropagation(); BattleView.showTerrain(); };
    el.querySelector(".b2-log").onclick = function (ev) { ev.stopPropagation(); BattleView.showLog(); };
    const mute = function (ev) {
      ev.stopPropagation();
      Settings.toggleMute();
      ev.currentTarget.outerHTML = Settings.soundButton();
      el.querySelector(".volume-btn").onclick = mute;
    };
    el.querySelector(".volume-btn").onclick = mute;
    el.querySelector(".b2-speed").onclick = function (ev) { ev.stopPropagation(); BattleFx.toggleSpeed(); ev.target.textContent = BattleFx.speed + "×"; };
    const again = el.querySelector(".b2-again"), close = el.querySelector(".b2-close");
    if (again) again.onclick = function () { BattleView.open(BattleView.setup, Math.floor(Math.random() * 1000000)); };
    if (close) close.onclick = function () { if (BattleView.onClose) BattleView.onClose(st, BattleView.outcome); else showTitle(); };
    el.onclick = function () { if ((BattleView.sel !== null || BattleView.pulling) && !BattleFx.busy) { BattleView.cancel(); BattleView.render(); } }; // 빈 곳: 취소 (U18)
  },

  cancel: function () { BattleView.sel = null; BattleView.picks = []; BattleView.pulling = false; },
  // 끌어내기 (왕의 묘혈꾼): 옆 칸 대원이 하나면 바로, 둘이면 고른다
  tapPull: function () {
    const st = BattleView.st;
    if (BattleFx.busy) return;
    const why = Boss.pullBlock(st);
    if (why) { BattleView.toast(why); return; }
    const opts = Boss.pullOptions(st);
    BattleView.cancel();
    if (opts.length === 1) { Boss.pullOut(st, opts[0]); BattleView.refresh(); return; }
    BattleView.pulling = true;
    BattleView.render();
  },

  tapCard: function (uid) {
    if (BattleFx.busy) return;
    const st = BattleView.st, c = Combat.card(st, uid);
    if (!c || st.over || st.pending || st.phase !== "player") return;
    if (BattleView.sel === uid) {
      BattleView.cancel(); // 고른 카드를 다시 누르면 내려놓는다 (실수로 쓰지 않게, 2026-12-23)
    } else { BattleView.cancel(); BattleView.sel = uid; }
    BattleView.render();
  },

  // 대상을 고르지 않는 카드: 빛나는 칸(맞힐 대상, 무작위면 적 전체, 대상이 없으면 카드 주인) 중 아무 데나 누르면 쓴다
  useSpots: function (c) {
    const st = BattleView.st, auto = Combat.autoTargets(st, c);
    const l = auto.length ? auto : Combat.spec(st, c).type === "enemyRandom" ? BattleState.living(st, "enemy") : [BattleState.unitById(st, c.owner)];
    return l.map(function (u) { return u.uid; });
  },

  // 대상 탭: 고른 순서대로 모으고, 다 고르면 쓴다. 고른 대상을 다시 누르면 빠진다
  tapUnit: function (uid) {
    const st = BattleView.st;
    if (BattleFx.busy) return;
    if (BattleView.pulling) { // 끌어내기 대상
      const ok = Boss.pullOut(st, uid);
      BattleView.cancel();
      if (ok) BattleView.refresh(); else BattleView.render();
      return;
    }
    if (BattleView.sel === null) { BattleView.showUnit(uid); return; } // 카드를 고르지 않았으면 유닛 상세
    const c = Combat.card(st, BattleView.sel);
    if (!c || Combat.cannotPlay(st, c)) { BattleView.showUnit(uid); return; }
    const i = BattleView.picks.indexOf(uid);
    if (i >= 0) { BattleView.picks.splice(i, 1); BattleView.render(); return; }
    const manual = Combat.needsTarget(st, c);
    const spots = manual ? Combat.targets(st, c, BattleView.picks) : BattleView.useSpots(c);
    if (!spots.includes(uid)) {
      // 대상이 아닌 대원은 카드와 이미 고른 대상을 유지한 채 살펴본다.
      if (BattleState.unitById(st, uid).side === "ally") BattleView.showUnit(uid);
      return;
    }
    if (!manual) {
      Combat.play(st, c.uid); BattleView.cancel(); BattleView.refresh(); return;
    }
    BattleView.picks.push(uid);
    if (BattleView.picks.length >= Combat.pickCount(st, c)) {
      Combat.play(st, c.uid, BattleView.picks);
      BattleView.cancel();
      BattleView.refresh();
      return;
    }
    BattleView.render();
  },

  toast: function (text) {
    const t = document.querySelector("#battle2 > .b2-toast");
    t.textContent = text;
    t.hidden = false;
    clearTimeout(BattleView.toastTimer);
    BattleView.toastTimer = setTimeout(function () { t.hidden = true; }, 1400);
  },

  popup: function (title, lines) {
    document.querySelector(".terrain-notice")?.remove();
    const p = document.querySelector("#battle2 .b2-pop");
    p.innerHTML = '<div class="b2-pbox"><h3>' + title + "</h3>" + (lines.length ? lines.map(function (l) { return "<div>" + l + "</div>"; }).join("") : "<div>" + TEXT.battle.pileEmpty + "</div>") + "</div>";
    p.hidden = false;
    p.onclick = function (ev) { ev.stopPropagation(); p.hidden = true; };
  },

  // 더미 목록 (U7): 덱은 순서를 알 수 없게 이름순으로
  showPile: function (k) {
    const st = BattleView.st, count = {}, one = {}; // one = 그 이름의 카드 하나 (눌러서 설명)
    st[k].forEach(function (c) {
      const key = GAME_CARDS[c.id].name + " · " + BattleState.unitById(st, c.owner).name;
      count[key] = (count[key] || 0) + 1; one[key] = c;
    });
    BattleView.popup(TEXT.battle[k] + " " + st[k].length, Object.keys(count).sort().map(function (key) { return '<span class="b2-prow" data-i="card:' + one[key].uid + '">' + itemArt("card", one[key].id) + key + " ×" + count[key] + "</span>"; }));
  },

  showLog: function () { BattleView.popup("기록", (BattleView.setup.eventNotes || []).concat(BattleView.logs.slice(-30).reverse())); },
};
