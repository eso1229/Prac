// 새 전투 연출 (구현 8번): 엔진이 남긴 이벤트 목록을 화면에서 차례로 재생한다.
// 엔진은 연출을 기다리지 않는다. 재생하는 동안은 화면(DOM)만 고치고, 끝나면 BattleView.render()로 최종 상태를 그린다.
// content/ui.md: U23 뽑기, U24 사용, U26 턴 끝 쓸기, U27 섞기, U33 튀어나옴, U34 흔들림, U35 피해 숫자, U37 회복,
// 나머지 연출(섞기·깨짐·상태 아이콘·승리·발동 표시 등, 구현 62번)은 js/battlefx2.js가 이 묶음에 붙인다
//                U38 쓰러짐, U41 적 차례 강조·말풍선, U42 턴 배너, U43 큰 피해 화면 흔들림, U47 속도, U73 모션 줄이기
const BattleFx = {
  // 판화 타격 문양. 기존 전투 시간이 지나면 화면 갱신과 함께 사라진다.
  ink: {
    cut: '<path fill="#8d2e29" d="M3 92l50-57-9 15L99 5 61 52 22 81l16-21zM23 45l17 5-14 1zm28 17 15 17-8-18z"/><path fill="#fff0d6" d="M2 92l46-48-3 7L95 6 62 45l10-6-45 34 16-17zm25-58 15 11-11-4zm30 21 16 5-6 3zM18 56l14-1-8 4zM76 19l-18 15 6-10z"/>',
    spell: '<path fill="#907198" d="M50 6l7 30 27-17-18 26 31 5-32 6 17 24-28-17-5 33-7-33-27 19 19-26L2 51l32-6-16-23 25 14z"/><path fill="#f2e1ed" fill-rule="evenodd" d="M50 3l9 36 32 11-32 9-9 36-10-36-32-9 32-11zm0 27-7 16-13 4 14 5 6 15 6-15 14-5-13-4zM15 42l6-15 13-9-11 16zm72 15-6 16-16 10 13-15z"/>',
    guard: '<path fill="#213748" d="M50 10L18 22l5 39 27 27 25-26 6-40z"/><path fill="#c1deec" fill-rule="evenodd" d="M50 8L16 20l5 41 14 17 15 12 17-14 12-17 5-39zm0 8 27 9-4 31-10 15-13 11-13-12-10-14-4-31zM50 24l4 15 15 5-15 3-4 25-5-24-14-4 15-4zM3 26l12 8v6zm93 2L83 44l2-10z"/>',
    break: '<path fill="#3b5569" d="M38 11L8 21l12 43 21 14-7-22 9-17-11-9zm19 77 28-28 8-37-32-11 6 20-10 11 9 19z"/><path fill="#d2e5ec" d="M42 8L5 20l12 43 25 18-18-22-11-35 25-8zm17 3 35 11-9 41-29 25 22-29 8-32-24-9zm-5-9L33 36l12 7-13 15 16 36-7-34 14-19-12-7zm12 31 6 6-14 13zm-4 34 9-9-6-2zM20 10l10-7-2 8z"/>',
    heal: '<path fill="#446253" d="M39 20h22v14h16v21H61v17H39V55H22V34h17z"/><path fill="#d7ebcc" d="M46 15h8l1 23 20 2v8l-20 1-2 23h-7l-1-23-21-2v-7l21-2zM17 52l15 11 5 14-13-8zm66 0L67 64l-5 13 14-8zM26 77l17 3 8 8-17-3zm48 0-18 3-6 9 16-4zM23 16l3 7 6 2-6 2-3 7-2-7-6-2 6-2zm57 3 3 8 6 2-7 2-2 6-2-6-7-2 7-2z"/>'
  },
  impact: function (el, kind) {
    const F = BattleFx, host = el && el.querySelector(".b2-figure");
    if (!host || F.instant || !F.ink[kind]) return;
    F.focusUnit(el, kind);
    if (F.reduce) return;
    const mark = document.createElement("span");
    mark.className = "ink-impact";
    mark.setAttribute("aria-hidden", "true");
    mark.innerHTML = '<svg viewBox="0 0 100 100">' + F.ink[kind] + '</svg>';
    host.appendChild(mark);
    const a = F.anim(mark.firstChild, [
      {transform:kind === "cut" ? "translate(13%,-14%) scale(.65)" : "scale(.65)",opacity:.9},
      {transform:"scale(1)",opacity:1,offset:.22},
      {transform:"scale(1.02)",opacity:.92,offset:.65},
      {transform:kind === "heal" ? "translateY(-22%)" : "scale(1.18)",opacity:0}
    ], F.T.hit, "linear");
    if (a) a.oncancel = a.onfinish = function () { mark.remove(); };
    else mark.remove();
  },

  busy: false,
  instant: false, // true면 연출 없이 바로 그린다 (화면 점검용)
  speed: 1,       // 1배·2배 (U47). 모션 줄이기 설정이면 처음부터 2배 (U73)
  T: { card: 250, hit: 200, death: 320, move: 240, banner: 560, boss: 1800, act: 420, sweep: 260, draw: 80 }, // 1배 기준 밀리초

  init: function () {
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    BattleFx.speed = Settings.get("speed"); // 설정 (js/settings.js, U69·U73)
    BattleFx.reduce = !!reduce; // 조각·흔들림 같은 꾸밈은 뺀다
    BattleFx.actor = null;
    BattleFx.bindHold();
  },
  toggleSpeed: function () {
    BattleFx.speed = BattleFx.speed === 1 ? 2 : 1;
    Settings.set("speed", BattleFx.speed);
  },
  ms: function (t) { return t / (BattleFx.speed * (BattleFx.hold ? BattleFx.HOLD.mul : 1)); },
  wait: function (t) { return new Promise(function (ok) { setTimeout(ok, BattleFx.ms(t)); }); },

  root: function () { return document.getElementById("battle2"); },
  slot: function (uid) { return BattleFx.root().querySelector('.b2-slot[data-uid="' + uid + '"]'); },
  // el의 위치를 #battle2 기준으로
  rect: function (el) {
    const r = el.getBoundingClientRect(), b = BattleFx.root().getBoundingClientRect();
    return { x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height, cx: r.left - b.left + r.width / 2, cy: r.top - b.top + r.height / 2 };
  },
  // keep = 끝난 모양을 남긴다 (날아가 사라지는 카드, 쓰러진 유닛)
  anim: function (el, frames, t, easing, keep) {
    if (!el || !el.animate) return null;
    return el.animate(frames, { duration: BattleFx.ms(t), easing: easing || "ease-out", fill: keep ? "forwards" : "none" });
  },

  // 칸 안쪽에만 잔광을 남긴다. 대상 선택 테두리와 체력 막대는 가리지 않는다.
  focusUnit: function (el, kind) {
    const F = BattleFx, host = el.querySelector(".b2-figure");
    if (!host || F.instant || F.reduce) return;
    const glow = document.createElement("span");
    glow.className = "b2-focus cue-" + kind;
    host.querySelector(".b2-focus")?.remove();
    host.appendChild(glow);
    const a = F.anim(glow, [{opacity:0}, {opacity:1,offset:.16}, {opacity:0}], 460);
    if (a) a.onfinish = a.oncancel = () => glow.remove();
    else glow.remove();
  },

  // 이벤트 목록 재생. 끝나면 done() (보통 BattleView.render)
  play: function (events, done) {
    if (BattleFx.instant || !events.length) { done(); return; }
    BattleFx.busy = true;
    BattleFx.root().classList.add("b2-busy");
    const after = { draws: [], temps: [], gains: [], ap: null };
    if (BattleFx.hold) BattleFx.holdOn(true);
    let p = Promise.resolve();
    events.forEach(function (e, i) {
      const next = events[i + 1]; // 한 행동이 여럿을 맞히면 동시에 (마지막 대상에서만 기다린다)
      e.chain = e.type === "damage" && next && next.type === "damage" && next.src === e.src && next.unit !== e.unit;
      if (e.type === "move") e.chain = !!next && next.type === "move" && next.why === e.why && next.unit !== e.unit; // 자리 바꾸는 둘은 함께
      p = p.then(function () { return BattleFx.step(e, after); });
    });
    p.catch(function (err) { console.error(err); }).then(function () {
      BattleFx.busy = false;
      BattleFx.root().classList.remove("b2-busy");
      done();
      BattleFx.afterRender(after);
    });
  },

  // 이벤트 하나. 기다릴 것이 있으면 Promise를 돌려준다
  step: function (e, after) {
    GameAudio.battle(e);
    const st = BattleView.st, F = BattleFx;
    if (F.TRAIT_OF[e.type]) F.fired(e.unit, "trait", F.TRAIT_OF[e.type]);
    switch (e.type) {
      case "play": return F.playCard(e);
      case "damage": return F.damage(e, BattleState.unitById(st, e.unit));
      case "shield": return F.shield(e);
      case "heal": case "sacrifice": return F.hpChange(e, BattleState.unitById(st, e.unit));
      case "death": return F.death(e);
      case "move": return F.slide(e);
      case "discard_hand": return F.sweep();
      case "turn": F.actor = null; return F.banner(e.side === "enemy" ? TEXT.battle.bannerEnemy : TEXT.battle.bannerAlly(e.turn), e.side);
      case "court": return e.what === "dropSword" ? F.bubbleAt(e.unit, TEXT.court.dropped) : null;
      case "enemy_act": return F.enemyAct(e);
      case "draw": after.draws.push(e.card); return null;
      case "status": return F.status(e);
      case "guest_bond": return F.float(e.unit, TEXT.bond.label(e.key, e.value), "buff");
      case "trait_fx": return F.fired(e.unit, "trait", e.fx);
      case "gear_fx": return F.fired(e.unit, "gear", e.fx);
      case "relic": return F.relic(e.key);
      case "trigger": if (e.kind === "onDrawn") after.gains.push(e); return null;
      case "terrain": F.flash(F.root().querySelector(".b2-terrain")); return null;
      case "limit": F.flash(F.root().querySelector(".b2-limit")); F.dim("ash", 700); return F.wait(300);
      case "revive": return F.float(e.unit, TEXT.battle.revived, "buff");
      case "summon": return F.float(e.by, TEXT.battle.summoned, "buff");
      case "wake": return F.bubbleAt(e.unit, TEXT.battle.woke);
      case "undying": return F.bubbleAt(e.unit, TEXT.battle.undying);
      case "guard": return F.bubbleAt(e.unit, TEXT.battle.guard);
      case "balance": return F.bubbleAt(e.unit, TEXT.boss.balance); // 2막 보스
      case "verdict": return F.float(e.unit, TEXT.boss.gauge.verdict + " " + e.n, "buff"); // 판결의 정수
      case "finale": return F.bubbleAt(e.unit, GAME_CARDS.cdFinale.name);
      case "alone": return F.bossBanner(BattleState.unitById(BattleView.st, e.unit).name, TEXT.boss.alone);
      case "sin": return F.float(e.unit, TEXT.boss.sin, "debuff");
      case "sin_punish": return F.bubbleAt(e.target, TEXT.boss.sinPunish);
      case "gale": return F.bubbleAt(e.unit, TEXT.battle.gale); // 2막: 호위·몰수·수의 감기
      case "seize": return F.float(e.from, TEXT.battle.seize + " · " + GAME_STATUS[e.key].name, "debuff");
      case "max_hp": return F.float(e.unit, TEXT.battle.maxHpUp(e.amount), "buff");
      case "boss_intro": F.dim("boss", F.T.boss); return F.bossBanner(BattleState.unitById(st, e.unit).name, e.line);
      case "phase": return F.bossBanner(BattleState.unitById(st, e.unit).name + " · " + TEXT.boss.phase(e.phase), e.line);
      case "boss_down": return F.bossBanner(BattleState.unitById(st, e.unit).name, e.line); // 쓰러질 때 문구 (3막)
      case "reflect": return F.bubbleAt(e.unit, TEXT.boss.reflect); // 거울 호수의 여인
      case "reflect_back": return F.bubbleAt(e.target || e.unit, TEXT.boss.reflectBack);
      case "debt_pay": return F.bubbleAt(e.unit, TEXT.boss.pactPay); // 계약의 정수
      case "pact_pay": return F.bubbleAt(e.unit, TEXT.boss.pactPay); // 서리 계약자
      case "part": return e.value ? null : F.bubbleAt(e.unit, TEXT.boss.part[e.part] + " " + TEXT.boss.partBroken);
      case "possess":
      case "unpossess": {
        // 턴 전체를 다시 그리기 전, 깃듦 말풍선과 같은 순간에 바꾼다.
        const slot = F.slot(e.unit), art = slot && slot.querySelector(".b2-art");
        if (art) art.src = enemyFigureSrc(art.dataset.foe, e.type === "possess");
        return F.bubbleAt(e.unit, TEXT.host[e.type]);
      }
      case "crown": return F.bubbleAt(e.unit, TEXT.host.crown); // 4막 보스
      case "rite": return F.bubbleAt(e.unit, TEXT.host.rite);
      case "rite_stop": return F.bubbleAt(e.unit, TEXT.host.riteStop);
      case "rite_done": return F.bubbleAt(e.unit, TEXT.host.riteDone);
      case "vessel_hit": return F.bubbleAt(e.unit, TEXT.host.vesselHit);
      case "rejoin": return F.bubbleAt(e.unit, TEXT.host.rejoin);
      case "sewn": return F.float(e.unit, e.name, "buff");
      case "martyr": return F.bubbleAt(e.unit, TEXT.host.martyr);
      case "host": return e.why === "hollow" || e.why === "offer" ? F.float(e.unit, TEXT.boss.gauge.host + " " + e.value, "buff") : null;
      case "whisper_hit": return F.bubbleAt(e.unit, TEXT.host.whisperHit);
      case "siphon": return F.float(e.unit, TEXT.host.siphon + " " + e.amount, "debuff");
      case "transform": return F.bubbleAt(e.unit, TEXT.boss.opened);
      case "miss": return F.bubbleAt(e.unit, TEXT.boss.miss);
      case "gimmick": if (e.key === "toll" && BattleState.unitById(st, e.unit).side === "ally") return F.float(e.unit, TEXT.boss.gauge.toll + " " + e.value, "buff");
        if (e.key === "grave" && e.value) { const t = BattleState.unitAt(st, "ally", e.value); if (t) return F.bubbleAt(t.uid, TEXT.boss.grave); } return null;
      case "vow": return e.vows.length ? F.bubbleAt(e.unit, TEXT.boss.vow + " · " + BattleView.vowNames(BattleState.unitById(st, e.unit), e.vows)) : null;
      case "vow_break": return F.bubbleAt(e.unit, TEXT.boss.vowBreak);
      case "vow_kept": return F.bubbleAt(e.unit, TEXT.boss.vowKept);
      case "bone_break": return F.bubbleAt(e.unit, TEXT.battle.boneBreak);
      case "bone_attack": return F.float(e.target, GAME_STATUS.boneMinion.name, "debuff");
      case "bell_stop": return F.bubbleAt(e.unit, e.cancel ? TEXT.boss.knellCancel : TEXT.boss.bellStop);
      case "status_full": return F.bubbleAt(e.unit, GAME_STATUS[e.key].name + "!");
      case "status_resist": return F.float(e.unit, TEXT.battle.resist, "block");
      case "counter": F.float(e.unit, GAME_STATUS.counter.name, "buff"); return null;
      case "stunned": return F.bubbleAt(e.unit, TEXT.battle.stunned);
      case "make_temp": after.temps.push(e.card); return null;
      case "next_buff": return F.float(e.unit, TEXT.battle.nextBuff(e.kind, e.pct), "buff");
      case "discard": return F.flyToPile(e.card, "discard");
      case "to_exile": return e.temp ? F.fadeCard(e.card) : null;
      case "ap": after.ap = e; return null;
      case "shuffle": return F.shuffle(e);
      case "battle_end": return F.end(e);
      default: return null;
    }
  },

  // 카드 사용 (U24): 카드가 떠올라 첫 대상 쪽으로 날아가며 사라진다. 주인이 공격하면 적 쪽으로 튀어나온다 (U33)
  playCard: function (e) {
    const F = BattleFx, card = F.root().querySelector('.b2-card[data-uid="' + e.card + '"]');
    F.actor = e.owner;
    const tgt = e.targets.length ? F.slot(e.targets[0]) : F.slot(e.owner);
    F.root().querySelectorAll(".b2-preview, .b2-pick").forEach(function (x) { x.remove(); });
    F.root().querySelectorAll(".b2-slot.can, .b2-slot.picked, .b2-slot.owner").forEach(function (x) { x.classList.remove("can", "picked", "owner"); });
    if (card && e.exile) { // 일회용·임시 (U25): 그 자리에서 불타 재가 된다
      card.classList.remove("sel");
      card.style.zIndex = 20;
      F.anim(card, [{ transform: "translateY(-14px) scale(1.1)", filter: "brightness(1)", opacity: 1 },
        { transform: "translateY(-24px) scale(1.15)", filter: "sepia(1) saturate(4) brightness(1.3)", opacity: 0.9, offset: 0.5 },
        { transform: "translateY(-34px) scale(0.9)", filter: "grayscale(1) brightness(0.3)", opacity: 0 }], F.T.card * 1.6, "ease-out", true);
    } else if (card && tgt) {
      const a = F.rect(card), b = F.rect(tgt);
      card.classList.remove("sel");
      card.style.zIndex = 20;
      F.anim(card, [{ transform: "translate(0,-14px) scale(1.1)", opacity: 1 },
        { transform: "translate(" + (b.cx - a.cx) + "px," + (b.cy - a.cy) + "px) scale(0.4)", opacity: 0 }], F.T.card, "ease-in", true);
    }
    if (GAME_CARDS[e.id].type === "attack") F.lunge(F.slot(e.owner), -1);
    return F.wait(F.T.card);
  },
  // 앞으로 살짝 튀어나왔다 돌아오기. dir = -1 위로(아군), 1 아래로(적)
  lunge: function (el, dir) {
    BattleFx.anim(el, [{ transform: "translateY(0)" }, { transform: "translateY(" + (8 * dir) + "px)" }, { transform: "translateY(0)" }], 150);
  },

  // 피해 (U34·U35·U43): 체력 막대·숫자 고치기, 흔들림, 떠오르는 숫자 (물리 흰색, 마법 보라, 막힌 양 파랑)
  damage: function (e, u) {
    const F = BattleFx, el = F.slot(e.unit);
    if (!el || !u) return null;
    if (e.blocked && e.shield) F.impact(el, "guard");
    if (!e.blocked && e.hp && (e.kind === "phys" || e.kind === "mag")) F.impact(el, e.kind === "mag" ? "spell" : "cut");
    F.setHp(el, e.left, u.maxHp, e.shield);
    if (e.hp) F.float(e.unit, "-" + e.hp, ["mag", "burn", "poison", "freeze", "fracture"].indexOf(e.kind) >= 0 ? e.kind : "phys", e.hp >= u.maxHp * 0.2);
    if (e.blocked) F.float(e.unit, TEXT.battle.blocked + e.blocked, "block");
    if (e.blocked && !e.shield) F.shieldBreak(el);
    if (e.hp) {
      if (!F.reduce && Settings.get("shake")) F.anim(el, [{ transform: "translateX(0)", filter: "brightness(2.2)" }, { transform: "translateX(-5px)" }, { transform: "translateX(5px)" },
        { transform: "translateX(-3px)" }, { transform: "translateX(0)", filter: "brightness(1)" }], 260);
      if (e.hp >= u.maxHp * 0.2 && !F.reduce && Settings.get("shake")) F.anim(F.root(), [{ transform: "translate(0,0)" }, { transform: "translate(3px,-2px)" }, { transform: "translate(-3px,2px)" }, { transform: "translate(0,0)" }], 200);
    }
    return e.chain ? null : F.wait(F.T.hit);
  },
  setHp: function (el, hp, maxHp, shield) {
    const fill = el.querySelector(".b2-hpfill"), txt = el.querySelector(".b2-hp"), bar = el.querySelector(".b2-hpbar");
    if (fill) fill.style.width = Math.max(0, Math.round(100 * hp / maxHp)) + "%";
    if (txt) txt.textContent = hp + "/" + maxHp;
    if (bar && shield !== undefined) {
      BattleFx.shieldMark(el, shield > 0);
      let s = bar.querySelector(".b2-shield");
      if (shield > 0) { if (!s) { s = document.createElement("span"); s.className = "b2-shield"; bar.appendChild(s); } s.textContent = shield; }
      else if (s) s.remove();
    }
  },
  // 회복(초록 +N, U37) · 희생(-N): 체력만 바뀐다
  hpChange: function (e, u) {
    const F = BattleFx, el = F.slot(e.unit);
    if (!el || !u || !e.amount) return null;
    F.setHp(el, e.left, u.maxHp);
    F.float(e.unit, (e.type === "heal" ? "+" : "-") + e.amount, e.type === "heal" ? "heal" : "sac");
    if (e.type === "heal") {
      F.impact(el, "heal"); F.burst(el, "heal", 6, 700);
      F.anim(el, [{ boxShadow: "inset 0 0 0 0 rgba(143,220,122,0)" }, { boxShadow: "inset 0 -20px 18px -6px rgba(143,220,122,0.55)" }, { boxShadow: "inset 0 0 0 0 rgba(143,220,122,0)" }], 500);
    }
    return F.wait(F.T.hit);
  },
  // 방어막 얻기(+N 파랑) / 사라짐 / 파괴
  shield: function (e) {
    const F = BattleFx, el = F.slot(e.unit);
    if (!el) return null;
    const bar = el.querySelector(".b2-hpbar");
    let s = bar && bar.querySelector(".b2-shield");
    if (e.value > 0) {
      if (!s && bar) { s = document.createElement("span"); s.className = "b2-shield"; bar.appendChild(s); }
      if (s) { s.textContent = e.value; F.anim(s, [{ transform: "scale(1.6)" }, { transform: "scale(1)" }], 250); }
    } else if (s) s.remove();
    F.shieldMark(el, e.value > 0);
    if (e.broken) { F.shieldBreak(el); F.float(e.unit, TEXT.battle.broken, "block"); return F.wait(F.T.hit); }
    if (e.amount > 0) { F.impact(el, "guard"); F.float(e.unit, "+" + e.amount, "shield"); return F.wait(F.T.hit); }
    return null;
  },
  // 쓰러짐 (U38): 흑백으로 바래며 가라앉는다 (뒤 칸이 당겨지는 것은 15번)
  // 자리 이동 (U39): 칸 상자를 새 칸 자리로 미끄러뜨린다. 끝나면 render가 진짜 자리에 다시 그린다
  slide: function (e) {
    const F = BattleFx, el = F.slot(e.unit);
    const to = el && el.parentNode.querySelector('.b2-slot[data-pos="' + e.to + '"]');
    if (!to) return null;
    const dx = to.offsetLeft - el.offsetLeft, dy = to.offsetTop - el.offsetTop, was = el._mv || [0, 0];
    el._mv = [dx, dy];
    F.anim(el, [{ transform: "translate(" + was[0] + "px," + was[1] + "px)" }, { transform: "translate(" + dx + "px," + dy + "px)" }], F.T.move, "ease-in-out", true);
    return e.chain ? null : F.wait(F.T.move);
  },
  death: function (e) {
    const F = BattleFx, el = F.slot(e.unit);
    if (el) F.anim(el, [{ filter: "grayscale(0)", opacity: 1, transform: "translateY(0)" }, { filter: "grayscale(1)", opacity: 0.15, transform: "translateY(10px)" }], F.T.death, "ease-out", true);
    return F.wait(F.T.death);
  },
  // 떠오르는 숫자. cls = phys / mag / block / shield / heal, big = 큰 글씨
  float: function (uid, text, cls, big) {
    const F = BattleFx, el = F.slot(uid);
    if (!el) return null;
    const r = F.rect(el.querySelector(".b2-figure") || el);
    return F.label(uid, r.cx, r.cy - 11, text, "f-" + cls + (big ? " big" : ""), el);
  },
  // 효과로 버린 카드: 손패에서 더미로 날아간다
  flyToPile: function (uid, pileKey) {
    const F = BattleFx, c = F.root().querySelector('.b2-hand .b2-card[data-uid="' + uid + '"]'), pile = F.root().querySelector('.b2-pile[data-pile="' + pileKey + '"]');
    if (!c || !pile) return null;
    const a = F.rect(c), p = F.rect(pile);
    F.anim(c, [{ transform: "translate(0,0)", opacity: 1 }, { transform: "translate(" + (p.cx - a.cx) + "px," + (p.cy - a.cy) + "px) scale(0.3)", opacity: 0 }], F.T.sweep, "ease-in", true);
    return F.wait(F.T.sweep);
  },
  // 임시 카드가 사라짐 (연기처럼 흐려진다)
  fadeCard: function (uid) {
    const c = BattleFx.root().querySelector('.b2-hand .b2-card[data-uid="' + uid + '"]');
    if (c) BattleFx.anim(c, [{ opacity: 0.85, filter: "blur(0)" }, { opacity: 0, filter: "blur(4px)", transform: "translateY(-12px)" }], 300, "ease-out", true);
    return null;
  },
  // 턴 끝 (U26): 남은 손패가 버림 더미 쪽으로 쓸려 간다. 보존 카드는 남고 (U29), 임시 카드는 연기처럼 사라진다
  sweep: function () {
    const F = BattleFx, pile = F.root().querySelector('.b2-pile[data-pile="discard"]');
    F.root().querySelectorAll(".b2-hand .b2-card.temp:not(.keep)").forEach(function (c) { F.fadeCard(+c.dataset.uid); });
    const cards = F.root().querySelectorAll(".b2-hand .b2-card:not(.keep):not(.temp)");
    if (!pile || !cards.length) return null;
    const p = F.rect(pile);
    cards.forEach(function (c, i) {
      const a = F.rect(c);
      setTimeout(function () {
        F.anim(c, [{ transform: "translate(0,0)", opacity: 1 }, { transform: "translate(" + (p.cx - a.cx) + "px," + (p.cy - a.cy) + "px) scale(0.3)", opacity: 0 }], F.T.sweep, "ease-in", true);
      }, F.ms(30 * i));
    });
    return F.wait(F.T.sweep + 30 * cards.length);
  },
  // 턴 배너 (U42)
  banner: function (text, side, t) {
    const F = BattleFx, b = document.createElement("div");
    b.className = "b2-banner " + side;
    b.textContent = text;
    F.root().appendChild(b);
    const a = F.anim(b, [{ transform: "translate(-120%,-50%)", opacity: 0 }, { transform: "translate(-50%,-50%)", opacity: 1, offset: 0.25 },
      { transform: "translate(-50%,-50%)", opacity: 1, offset: 0.75 }, { transform: "translate(20%,-50%)", opacity: 0 }], t || F.T.banner, "linear");
    if (a) a.onfinish = function () { b.remove(); }; else b.remove();
    if (side === "enemy") F.root().querySelectorAll(".b2-row.enemy .b2-slot").forEach(function (s) { s.classList.add("enemy-phase"); });
    return F.wait(t || F.T.banner);
  },
  // 보스 등장·페이즈 전환 (bosses.md "연출"): 이름과 문구 한 줄
  bossBanner: function (title, line) {
    const F = BattleFx, b = document.createElement("div");
    b.className = "b2-banner boss";
    b.innerHTML = title + (line ? "<small>" + Explain.dialogue(line) + "</small>" : "");
    F.root().appendChild(b);
    const a = F.anim(b, [{ transform: "translate(-50%,-50%) scale(1.15)", opacity: 0 }, { transform: "translate(-50%,-50%) scale(1)", opacity: 1, offset: 0.15 },
      { transform: "translate(-50%,-50%) scale(1)", opacity: 1, offset: 0.85 }, { transform: "translate(-50%,-50%) scale(1)", opacity: 0 }], F.T.boss, "linear");
    if (a) a.onfinish = function () { b.remove(); }; else b.remove();
    return F.wait(F.T.boss);
  },
  // 적 한 명의 행동 (U41): 커지며 앞으로 나오고, 행동 이름 말풍선. 예고 아이콘은 지운다
  enemyAct: function (e) {
    const F = BattleFx, el = F.slot(e.unit);
    F.actor = e.unit;
    const log = F.root().querySelector(".b2-log"), u = BattleState.unitById(BattleView.st, e.unit);
    if (log && u) log.textContent = TEXT.battle.logEnemy(u.name, e.name);
    if (!el) return null;
    const intent = el.querySelector(".b2-intent");
    if (intent) intent.innerHTML = "";
    F.anim(el, [{ transform: "translateY(0) scale(1)" }, { transform: "translateY(" + (e.kind === "attack" ? 10 : 0) + "px) scale(1.08)", offset: 0.4 },
      { transform: "translateY(0) scale(1)" }], F.T.act);
    const r = F.rect(el), bub = document.createElement("div");
    bub.className = "b2-bubble";
    bub.textContent = e.name;
    bub.style.left = r.cx + "px";
    bub.style.top = (r.y + r.h + 2) + "px";
    F.root().appendChild(bub);
    setTimeout(function () { bub.remove(); }, F.ms(600));
    return F.wait(F.T.act);
  },

  // 칸 아래 말풍선 (기절 등)
  bubbleAt: function (uid, text) {
    const F = BattleFx, el = F.slot(uid);
    if (!el) return null;
    const r = F.rect(el), bub = document.createElement("div");
    bub.className = "b2-bubble";
    bub.textContent = text;
    bub.style.left = r.cx + "px";
    bub.style.top = (r.y + r.h + 2) + "px";
    F.root().appendChild(bub);
    setTimeout(function () { bub.remove(); }, F.ms(600));
    return F.wait(F.T.act);
  },

  // 다 그린 뒤: 새로 뽑은 카드가 덱 더미에서 날아오고 (U23), 행동력 "+40"이 게이지로 (U6)
  afterRender: function (after) {
    const F = BattleFx, root = F.root(), pile = root.querySelector('.b2-pile[data-pile="deck"]');
    if (pile && after.draws.length) {
      const p = F.rect(pile);
      after.draws.forEach(function (uid, i) {
        const c = root.querySelector('.b2-card[data-uid="' + uid + '"]');
        if (!c) return;
        const a = F.rect(c);
        c.style.opacity = 0;
        setTimeout(function () {
          c.style.opacity = "";
          F.anim(c, [{ transform: "translate(" + (p.cx - a.cx) + "px," + (p.cy - a.cy) + "px) scale(0.3)", opacity: 0.2 }, { transform: "translate(0,0) scale(1)", opacity: 1 }], 260);
        }, F.ms(F.T.draw * i));
      });
    }
    after.gains.forEach(function (t) { F.drawnGain(t, Math.max(0, after.draws.indexOf(t.card))); }); // 뽑힘 (U30)
    // 임시 카드가 생길 때 빛난다 (U28)
    after.temps.forEach(function (uid) {
      const c = root.querySelector('.b2-hand .b2-card[data-uid="' + uid + '"]');
      F.anim(c, [{ boxShadow: "0 0 0 0 rgba(255,220,140,0)", transform: "translateY(-10px) scale(0.6)", opacity: 0 },
        { boxShadow: "0 0 14px 4px rgba(255,220,140,0.9)", transform: "translateY(-6px) scale(1.05)", opacity: 1, offset: 0.5 },
        { boxShadow: "0 0 0 0 rgba(255,220,140,0)", transform: "translateY(0) scale(1)", opacity: 0.85 }], 500);
    });
    const ap = root.querySelector(".b2-ap");
    if (ap && after.ap && after.ap.to > after.ap.from) {
      const f = document.createElement("div");
      f.className = "b2-apgain";
      f.textContent = "+" + (after.ap.to - after.ap.from);
      ap.appendChild(f);
      const a = F.anim(f, [{ transform: "translateY(-30px)", opacity: 0 }, { transform: "translateY(-14px)", opacity: 1, offset: 0.4 }, { transform: "translateY(0)", opacity: 0 }], 700);
      if (a) a.onfinish = function () { f.remove(); }; else f.remove();
    }
  },
};
