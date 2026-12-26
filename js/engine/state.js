// 전투 상태 만들기와 기본 조작 (덱·손패·유닛 찾기). 화면을 모른다.
// 유닛: { uid, side: 'ally'|'enemy', key, name, pos(1~4), hp, maxHp, atk, def, mag, shield, status: {} }
// 카드: { uid, id, owner }  (id = 카드 데이터 키, owner = 소유 대원의 uid)
const BattleState = {
  // 새 전투 상태. opt = { seed, allies: [유닛 재료], enemies: [유닛 재료], deck: [카드 재료] }
  // 유닛 재료: { key, name, hp, maxHp, atk, def, mag }   카드 재료: { id, owner(대원 key) }
  create: function (opt) {
    const st = {
      rng: Rng.make(opt.seed), events: [], eventSeq: 0, nextUid: 1,
      turn: 0, phase: 'start',
      ap: GAME_RULES.apStart, apMax: GAME_RULES.apMax,
      deck: [], hand: [], discard: [], exile: [],
      playing: null, pending: null, reserve: 0, // 쓰는 중인 카드, 고르기 대기, 비축 (piles.js)
      allies: [], enemies: [],
    };
    (opt.allies || []).forEach(function (u, i) { st.allies.push(BattleState.makeUnit(st, 'ally', u, i + 1)); });
    let p = 1; // 큰 보스는 2칸을 차지한다
    (opt.enemies || []).forEach(function (u) { st.enemies.push(BattleState.makeUnit(st, 'enemy', u, p)); p += u.size || 1; });
    (opt.deck || []).forEach(function (c) {
      const owner = st.allies.find(function (a) { return a.key === c.owner; });
      st.deck.push({ uid: st.nextUid++, id: c.id, owner: owner ? owner.uid : null });
    });
    return st;
  },
  makeUnit: function (st, side, u, pos) {
    const maxHp = u.maxHp || u.hp || GAME_RULES.baseHp;
    return {
      uid: st.nextUid++, side: side, key: u.key, name: u.name || u.key, pos: pos,
      hp: u.hp === undefined ? maxHp : u.hp, maxHp: maxHp,
      atk: u.atk === undefined ? GAME_RULES.baseAtk : u.atk,
      def: u.def === undefined ? GAME_RULES.baseDef : u.def,
      mag: u.mag === undefined ? GAME_RULES.baseMag : u.mag,
      shield: 0, status: {}, size: u.size || 1, // size 2 = 큰 보스 (pos와 pos+1 두 칸)
      ess: (u.essences || []).map(function (e) { return typeof e === "string" ? e : e.key; }), epi: u.epi || null, lv: u.lv || 1, seat: u.seat || 0, traits: Trait.of(u.essences, u.epi), // 장착한 정수와 합친 특성 (trait.js)
      gear: (u.gear || []).map(function (g) { return typeof g === "string" ? { key: g, lv: 0 } : g; }), gfx: Gear.fxOf(u.gear), // 착용 장비와 합친 특수효과 (gearfx.js)
      marks: (u.marks || []).slice(), mods: Epithet.mods(Mark.mods(u.marks), u.epi), mfx: Mark.fxOf(u.marks), // 각인 (mark.js): 받는·주는 피해, 받는 회복 %, 전투 시작 효과
      gimmick: u.gimmick ? Object.assign({}, u.gimmick) : undefined, // 보스 기믹 시작값 (끊어지지 않는 종줄: 타종 -2)
    };
  },
  // 살아 있는 유닛 (칸 순서)
  living: function (st, side) {
    return st[side === 'ally' ? 'allies' : 'enemies']
      .filter(function (u) { return u.hp > 0; })
      .sort(function (a, b) { return a.pos - b.pos; });
  },
  // 그 칸에 선 유닛 (큰 보스는 차지한 두 칸 모두)
  unitAt: function (st, side, pos) {
    return BattleState.living(st, side).find(function (u) { return u.pos <= pos && pos < u.pos + (u.size || 1); }) || null;
  },
  // 살아 있는 유닛이 차지한 칸 수 (최대 4)
  slots: function (st, side) {
    return BattleState.living(st, side).reduce(function (n, u) { return n + (u.size || 1); }, 0);
  },
  unitById: function (st, uid) {
    return st.allies.concat(st.enemies).find(function (u) { return u.uid === uid; }) || null;
  },
  // 전투 시작: 덱을 섞는다
  start: function (st) {
    Rng.shuffle(st.rng, st.deck);
    st.phase = 'player';
    Events.emit(st, 'battle_start', {});
  },
  // 턴 시작에는 손에 카드가 없는 대원을 우선한다. 기존 더미에서 먼저 만난
  // 한 장씩만 앞으로 보내고, 나머지 순서와 난수는 유지한다. 효과 뽑기·교체와 구분한다.
  spread: function (st,n) {
    const missing = new Set(BattleState.living(st,"ally").map(u=>u.uid));
    if (missing.size < 2 || n <= 0) return;
    for (const c of st.hand) missing.delete(c.owner);
    const first = [];
    for (let i=st.deck.length-1; i>=0 && first.length<n && missing.size; i--) {
      if (missing.delete(st.deck[i].owner)) first.push(st.deck.splice(i,1)[0]);
    }
    st.deck.push(...first.reverse());
  },
  // n장 뽑기. 덱이 비면 버림 더미를 섞어 덱으로. 손패는 최대 handMax장. start = 턴 시작 뽑기
  draw: function (st, n, start) {
    if (start) BattleState.spread(st,Math.min(n,GAME_RULES.handMax-st.hand.length-(st.kingId && King.sinDue(st) ? 1 : 0)));
    let got = 0;
    for (let i = 0; i < n; i++) {
      if (st.hand.length >= GAME_RULES.handMax - (start && st.kingId && King.sinDue(st) ? 1 : 0)) break;
      if (!st.deck.length) {
        if (!st.discard.length) break;
        st.deck = Rng.shuffle(st.rng, st.discard);
        st.discard = [];
        Events.emit(st, 'shuffle', { count: st.deck.length });
        Relic.onShuffle(st); // 닳은 기도서
      }
      const c = st.deck.pop();
      st.hand.push(c);
      got++;
      Events.emit(st, 'draw', { card: c.uid, start: !!start });
    }
    return got;
  },
};
