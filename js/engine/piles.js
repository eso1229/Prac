// 카드 더미 규칙 (구현 12번, content/cards.md "손패·행동력", "카드가 가는 곳"). 화면을 모른다.
// 카드 데이터 표시: once 일회용(쓰면 제외) / retain 보존(턴 끝에 손패에 남음) / onDrawn 뽑힘: 효과 / onDiscard 버림: 효과
// 카드 한 장 표시: temp 임시 카드(덱에 섞이지 않고, 쓰거나 턴이 끝나면 제외) / retain 이번에만 보존
// 고르는 효과(버리기·찾기·옮길 디버프)는 st.pending에 멈춰 두고, 화면이 Piles.choose로 고르면 남은 효과를 이어서 실행한다.
const Piles = {
  // 교체는 카드 사용이나 효과로 버리고 뽑는 행동과 별개다. 행동력이 부족해도 가능하다.
  canRedraw: function (st, c) {
    return st.phase === "player" && !st.over && !st.pending && st.redrawLeft > 0 &&
      !!c && st.hand.includes(c) && !c.temp && !c.sin && !GAME_CARDS[c.id].sin &&
      (st.deck.length > 0 || st.discard.length > 0);
  },
  redraw: function (st, uid) {
    const c = Combat.card(st, uid);
    if (!Piles.canRedraw(st, c)) return false;
    // 10장일 때도 한 자리를 비운다. 재섞기에 지금 낸 카드가 섞이지 않도록 마지막에 버린다.
    const i = st.hand.indexOf(c);
    st.hand.splice(i, 1);
    BattleState.draw(st, 1, false); // 뽑힘 효과 없이 기존 섞기와 닳은 기도서는 유지
    const next = st.hand.pop();
    st.hand.splice(i, 0, next);
    delete c.retain;
    st.discard.push(c);
    st.redrawLeft--;
    Events.emit(st, "redraw", { out: c.id, id: next.id, card: next.uid, left: st.redrawLeft });
    return true;
  },

  // 효과로 뽑기: 뽑힌 카드의 "뽑힘:" 효과가 발동한다 (턴 시작 손패 채우기는 발동하지 않음)
  draw: function (st, n) {
    const before = st.hand.length;
    BattleState.draw(st, n, false);
    const got = st.hand.slice(before);
    got.forEach(function (c) { Piles.trigger(st, c, "onDrawn"); });
    return got;
  },
  // 카드 한 장을 효과로 버림 더미로: "버림:" 효과가 발동한다
  discardCard: function (st, c) {
    const i = st.hand.indexOf(c);
    if (i < 0) return;
    st.hand.splice(i, 1);
    delete c.retain;
    if (c.temp) { st.exile.push(c); Events.emit(st, "to_exile", { card: c.uid, temp: true }); Trait.onExile(st, c); }
    else { st.discard.push(c); Events.emit(st, "discard", { card: c.uid }); }
    Piles.trigger(st, c, "onDiscard");
    Relic.onDiscard(st); // 장례 종의 추
    Trait.onDiscard(st, c); // 꺼진 등불
  },
  // 덱 맨 위 카드를 효과·특성으로 버림 더미로 (눈금: 측량사의 정수). 버린 카드와 같다 ("버림:" 발동)
  discardTop: function (st, uid) {
    const c = st.deck.find(function (x) { return x.uid === uid; });
    if (!c) return;
    st.deck.splice(st.deck.indexOf(c), 1);
    st.discard.push(c);
    Events.emit(st, "discard", { card: c.uid, top: true });
    Piles.trigger(st, c, "onDiscard");
    Relic.onDiscard(st);
    Trait.onDiscard(st, c);
  },
  // 뽑힘·버림 효과: 카드 주인(살아 있으면)이 자신을 대상으로 실행한다. 고르는 효과는 넣지 않는다
  trigger: function (st, c, key) {
    const d = GAME_CARDS[c.id], owner = BattleState.unitById(st, c.owner);
    if (!d[key] || !owner || owner.hp <= 0) return;
    Events.emit(st, "trigger", { card: c.uid, id: c.id, kind: key });
    Fx.run(st, { owner: owner, targets: [owner], kills: 0, noWait: true }, d[key]);
  },
  // 임시 카드 n장을 손패에 만든다 (손패 최대를 넘으면 만들지 않는다)
  // by = 만든 대원 (필사: 주인은 원래 카드 주인, 만든 사람은 기록관). 조제(연금술사)는 만든 사람을 본다
  makeTemp: function (st, owner, id, n, by) {
    for (let i = 0; i < n; i++) {
      if (st.hand.length >= GAME_RULES.handMax) break;
      const c = { uid: st.nextUid++, id: id, owner: owner.uid, temp: true, by: (by || owner).uid };
      st.hand.push(c);
      Events.emit(st, "make_temp", { card: c.uid, id: id });
    }
  },
  // 더미에서 카드 한 장을 손패로 (뽑힌 것과 같다: "뽑힘:" 발동)
  toHand: function (st, pile, id) {
    const c = pile.find(function (x) { return x.uid === id; });
    if (!c) return;
    pile.splice(pile.indexOf(c), 1);
    st.hand.push(c);
    Events.emit(st, "draw", { card: c.uid, start: false, search: true });
    Piles.trigger(st, c, "onDrawn");
  },
  // 찾기 조건: { type, id } (없으면 아무 카드)
  match: function (c, filter) {
    const d = GAME_CARDS[c.id];
    return !filter || ((!filter.type || d.type === filter.type) && (!filter.id || EssUp.baseId(c.id) === filter.id));
  },

  // 턴 끝에 기록과 봉인된 기록함 모두 0장부터 고른다. 임시 카드는 기록 몫으로만 고른다.
  askKeep: function (st) {
    if (st.keepAsked) return false;
    st.keepAsked = true;
    const record = Trait.keepLeft(st), seal = Relic.fx(st).seal || 0;
    if (!record && !seal) return false;
    const pool = st.hand.filter(c => !c.retain && !GAME_CARDS[c.id].retain);
    const normal = pool.filter(c => !c.temp);
    const options = (record ? normal.concat(pool.filter(c => c.temp)) : normal).map(c => c.uid);
    if (!options.length) return false;
    const tempLimit = Math.min(record, options.length);
    const n = Math.min(options.length, tempLimit + Math.min(seal, normal.length));
    const kind = record ? "keep" : "seal";
    st.pending = { kind, n, tempLimit, options, upTo: true };
    st.phase = "choose";
    Events.emit(st, "choose", { kind, n, options });
    return true;
  },

  // ---- 고르기 ----
  // 골라야 하는 장수 (후보가 모자라면 있는 만큼)
  chooseCount: function (st) { return st.pending ? Math.min(st.pending.n, st.pending.options.length) : 0; },
  chooseMin: function (st) {
    const p = st.pending;
    return p?.min ?? (p?.upTo ? 0 : Piles.chooseCount(st));
  },
  // 기록함으로는 임시 카드를 고를 수 없다. 선택 순서에 관계없이 기록 몫을 먼저 배정한다.
  fitsKeep: function (st, ids) {
    return st.pending.kind !== "keep" || st.hand.filter(c => c.temp && ids.includes(c.uid)).length <= st.pending.tempLimit;
  },
  // 고른 카드 uid 목록을 받아 처리하고 남은 효과를 이어 간다. 성공하면 true
  choose: function (st, uids) {
    const p = st.pending;
    if (!p) return false;
    uids = (uids || []).filter(function (id, i, l) { return l.indexOf(id) === i; });
    if (uids.length < Piles.chooseMin(st) || uids.length > Piles.chooseCount(st) ||
        !Piles.fitsKeep(st, uids) || uids.some(id => !p.options.includes(id))) return false;
    st.pending = null;
    st.phase = "player";
    Events.emit(st, "chosen", { kind: p.kind, cards: uids });
    if (p.kind === "discard") {
      const cards = uids.map(function (id) { return st.hand.find(function (c) { return c.uid === id; }); }), costs = cards.map(function (c) { return Combat.cost(st, c); });
      cards.forEach(function (c) { Piles.discardCard(st, c); });
      if (p.apHalf) Fx.distill(st, costs, p.apHalf); // 증류: 버린 카드 비용의 절반만큼 행동력
    } else if (p.kind === "burn" || p.kind === "sweep") {
      if (uids.length) {
        Trait5.burn(st, p.by);
        Piles.exileCard(st, st.hand.find(x => x.uid === uids[0]));
      }
      if (p.kind === "sweep") {
        if (!Combat.result(st)) Combat.endTurn(st);
        return true;
      }
    } else if (p.kind === "exile" || p.kind === "vexile") { // 죄목 기록·판결: 고른 손패를 제외
      uids.forEach(function (id) { Piles.exileCard(st, st.hand.find(function (x) { return x.uid === id; })); });
      if (p.kind === "vexile") { if (uids.length) st.verdictCut = (st.verdictCut || 0) + 1; Combat.endTurn(st); return true; }
    } else if (p.kind === "unexile") { // 장부 덮기: 제외 더미에서 손패로, 이번 턴 비용 0
      const c = st.exile.find(function (x) { return x.uid === uids[0]; });
      st.exile.splice(st.exile.indexOf(c), 1);
      st.hand.push(c);
      if (!p.normalCost) c.cut = { turn: st.turn, n: 999 };
      Events.emit(st, "draw", { card: c.uid, start: false, search: true });
    } else if (p.kind === "debt") { // 이름 지우기 (계약의 정수)
      Trait3.settle(st, uids[0]);
    } else if (p.kind === "status") { // 저주 옮기기: 고른 디버프를 적에게
      Status.transfer(st, BattleState.unitById(st, p.from), BattleState.unitById(st, p.to), uids[0]);
    } else if (p.kind === "search") {
      const c = st.deck.find(function (x) { return x.uid === uids[0]; });
      st.deck.splice(st.deck.indexOf(c), 1);
      st.hand.push(c);
      Events.emit(st, "draw", { card: c.uid, start: false, search: true });
      Rng.shuffle(st.rng, st.deck);
      Events.emit(st, "shuffle", { count: st.deck.length, search: true });
      Piles.trigger(st, c, "onDrawn");
    } else if (p.kind === "foresee") { // 예지: 고른 1장은 손패로, 나머지는 덱 맨 아래로
      uids.forEach(function (id) { Piles.toHand(st, st.deck, id); });
      p.options.filter(function (id) { return uids.indexOf(id) < 0; }).forEach(function (id) {
        const c = st.deck.find(function (x) { return x.uid === id; });
        st.deck.splice(st.deck.indexOf(c), 1); st.deck.unshift(c);
      });
    } else if (p.kind === "back") { // 되감기·모래 뒤집기: 버림 더미에서 손패로
      uids.forEach(function (id) { Piles.toHand(st, st.discard, id); });
    } else if (p.kind === "peek") { // 눈금: 덱 맨 위 카드를 버린다 (안 골라도 된다)
      uids.forEach(function (id) { Piles.discardTop(st, id); });
      return true;
    } else if (p.kind === "dir") { // 줄자 던지기: 고른 쪽으로 (남은 효과보다 먼저)
      p.ctx.queue.unshift({ op: uids[0], n: p.dirN });
    } else if (p.kind === "brew") { // 물약 조제 (강화): 고르지 않은 물약은 사라진다
      p.options.filter(function (id) { return uids.indexOf(id) < 0; }).forEach(function (id) { const c = st.hand.find(function (x) { return x.uid === id; }); if (c) st.hand.splice(st.hand.indexOf(c), 1); });
    } else if (p.kind === "free" || p.kind === "copy") {
      const c = st.hand.find(x => x.uid === uids[0]);
      if (p.kind === "free") { c.free = true; Events.emit(st, "free", { card: c.uid }); }
      else { const ctx = Fx.unpack(st, p.ctx); Piles.makeTemp(st, BattleState.unitById(st, c.owner), c.id, 1, ctx.owner); }
    } else if (p.kind === "retain" || p.kind === "keep" || p.kind === "seal") {
      if (p.record) st.keepUsed += p.record; // 책갈피와 함께 제시한 기록은 건너뛰어도 다시 묻지 않는다.
      st.hand.forEach(c => { if (uids.includes(c.uid)) c.retain = true; });
      if (uids.length) Events.emit(st, "retain", { count: uids.length, pick: true });
      if (p.kind !== "retain") { Combat.endTurn(st); return true; }
    }
    if (Fx.resume(st, Fx.unpack(st, p.ctx))) Piles.finishPlay(st);
    return true;
  },
  // 다 쓴 카드가 가는 곳: 일회용·임시는 제외, 나머지는 버림 더미. 그다음 승패 확인
  finishPlay: function (st) {
    const c = st.playing, multi = !!(c && c.multi);
    st.playing = null;
    if (c) { const w = BattleState.unitById(st, c.owner); if (w) Frost.actEnd(st, w); } // 벼린 얼음
    Lake.end(st); // 비친 카드 (3막 보스)
    if (c) { delete c.courtPower; delete c.commandHits; delete c.platePct; delete c.boost; delete c.free; delete c.multi; const o = BattleState.unitById(st, c.owner); if (o) o.finaleOn = false; } // 날 갈기·갑옷 손질·명령은 이 카드로 끝
    if (c) {
      if (c.temp || GAME_CARDS[c.id].once) { st.exile.push(c); Events.emit(st, "to_exile", { card: c.uid, temp: !!c.temp }); }
      else if (!GearFx3.takeBack(st, c)) { st.discard.push(c); Events.emit(st, "to_discard", { card: c.uid }); } // 비친 얼굴이면 손패로
      if (GAME_CARDS[c.id].once && !st.over) Trait.onOnce(st); // 봉인된 이름 (성물함의 정수)
      if ((c.temp || GAME_CARDS[c.id].once) && !st.over) Trait.onExile(st, c); // 판결 (판결의 정수)
      Relic.afterPlay(st, c, multi, !!(c.temp || GAME_CARDS[c.id].once)); // 타다 남은 편지·못이 든 주머니 (유물)
    }
    if (c) Trait5.after(st, c, BattleState.unitById(st, c.owner));
    if (c) Trait4.afterPlay(st, c, BattleState.unitById(st, c.owner)); // 피 냄새, 소리 없는 말, 이어 꿰매기 (4막 정수)
    if (c) Trait.afterCard(BattleState.unitById(st, c.owner), c, st); // 이번 턴 첫 공격 표시
    if (c) { GearFx4.afterPlay(st); GearFx4.afterCard(c); } // 모두의 손 (4막 고유 장비)
    Vow.afterPlay(st); // 서약 위반의 벌
    if (c) Court.finish(st, c);
    Combat.result(st);
    if (st.endAfter) { st.endAfter = false; if (!st.over) Combat.endTurn(st); } // 명상: 아군 턴을 바로 끝낸다
  },
  // 손패의 카드를 제외 더미로 (죄목 기록·판결)
  exileCard: function (st, c) {
    const i = st.hand.indexOf(c);
    if (i < 0) return;
    st.hand.splice(i, 1);
    delete c.retain;
    st.exile.push(c);
    Events.emit(st, "to_exile", { card: c.uid, temp: !!c.temp });
    Trait.onExile(st, c);
  },
  // 턴 끝 손패: 보존은 남고, 임시 카드는 제외, 나머지는 버림 더미 (버림: 효과는 발동하지 않는다)
  endTurnHand: function (st) {
    const keep = [], out = { discard: 0, temp: 0, kept: 0 };
    st.hand.forEach(function (c) {
      if (c.retain || GAME_CARDS[c.id].retain) { keep.push(c); out.kept++; }
      else if (c.temp) { st.exile.push(c); out.temp++; Trait.onExile(st, c); }
      else { st.discard.push(c); out.discard++; }
      if (c.retain) delete c.retain; // 이번에만 보존한 카드는 한 번 남고 끝
    });
    st.hand = keep;
    Events.emit(st, "discard_hand", { count: out.discard, temp: out.temp, kept: out.kept });
  },
};
