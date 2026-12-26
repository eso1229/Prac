// 전투 연출 다듬기 (구현 62번, content/ui.md): js/battlefx.js의 BattleFx에 붙인다. 화면만 고친다
// U27 섞기, U30 뽑힘, U36 방어막 깨짐, U37 회복 빛, U40 상태 아이콘, U45 보스 등장 어두워짐, U47 길게 눌러 빨리 감기, U48 승리, U50 무엇이 발동했나
Object.assign(BattleFx, {
  hold: false,   // 화면을 길게 누르는 중 (U47): 3배 더 빨리
  actor: null,   // 지금 행동하는 유닛 uid (상태 아이콘이 여기서 날아간다)
  HOLD: { after: 250, mul: 3 },

  // ---- 조각·빛·재: 작은 네모 n개가 el 가운데에서 흩어지거나(shard) 위로 오른다(heal, ash) ----
  burst: function (el, cls, n, t) {
    const F = BattleFx;
    if (!el || F.reduce) return;
    const r = F.rect(el), up = cls !== "shard";
    for (let i = 0; i < n; i++) {
      const p = document.createElement("i"), a = Math.PI * 2 * i / n + Math.random() * 0.6, far = r.w * (0.45 + Math.random() * 0.35);
      p.className = "b2-bit " + cls;
      p.style.left = (up ? r.x + r.w * (0.1 + 0.8 * Math.random()) : r.cx) + "px";
      p.style.top = (up ? r.y + r.h * (0.45 + 0.5 * Math.random()) : r.cy) + "px";
      F.root().appendChild(p);
      const dx = up ? (Math.random() - 0.5) * 24 : Math.cos(a) * far, dy = up ? -30 - Math.random() * 40 : Math.sin(a) * far;
      const an = F.anim(p, [{ transform: "translate(0,0) rotate(0deg)", opacity: 1 }, { transform: "translate(" + dx + "px," + dy + "px) rotate(" + (up ? 40 : 200) + "deg)", opacity: 0 }], t * (0.75 + Math.random() * 0.5), "ease-out", true);
      if (an) an.onfinish = function () { p.remove(); }; else p.remove();
    }
  },
  // 화면 전체를 잠깐 덮는다 (보스 등장, 잿바람)
  dim: function (cls, t) {
    const F = BattleFx, d = document.createElement("div");
    d.className = "b2-dim " + cls;
    F.root().appendChild(d);
    const a = F.anim(d, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], t, "linear", true);
    if (a) a.onfinish = function () { d.remove(); }; else d.remove();
  },
  flash: function (el) {
    BattleFx.anim(el, [{ filter: "brightness(1)" }, { filter: "brightness(2.2)" }, { filter: "brightness(1)" }], 500);
  },
  // 떠오르는 작은 글. 같은 자리(key)에 거의 동시에 뜨면 아래로 한 줄씩 비켜 놓고, 화면 옆으로 넘치지 않게 민다
  label: function (key, x, y, text, cls, slot) {
    const F = BattleFx, root = F.root(), f = document.createElement("div");
    f.className = "b2-float " + cls;
    f.textContent = text;
    f._k = key;
    if (slot) {
      // 한 대상의 피해·방어·상태 수치가 같은 곳에 찍히지 않게 세 줄을 순환한다.
      const active = Array.from(root.querySelectorAll(".b2-float")).filter(o => o._k === key);
      const lane = active.length ? (active[active.length - 1]._lane + 1) % 3 : 0;
      active.filter(o => o._lane === lane).forEach(o => o.remove());
      f._lane = lane;
      const r = F.rect(slot);
      f.style.maxWidth = Math.max(48, r.w - 2) + "px";
      f.classList.add("unit-result");
      const bottom = F.rect(slot.querySelector(".b2-name")).y;
      const mid = Math.min(y, bottom - 24);
      const gap = Math.min(25, Math.max(18, (bottom - r.y - 20) / 3));
      y = Math.max(r.y + 1, Math.min(bottom - 22, mid + [0, -gap, gap][lane]));
    }
    root.appendChild(f);
    if (slot && f.scrollWidth > f.clientWidth) f.classList.add("wordy");
    const half = f.offsetWidth / 2 + 2;
    f.style.left = Math.max(half, Math.min(root.clientWidth - half, x)) + "px";
    f.style.top = y + "px";
    const lift = F.reduce ? 0 : slot ? -9 : -22;
    const a = F.anim(f, [
      {transform:"translate(-50%,0)",opacity:1},
      {transform:"translate(-50%,0)",opacity:1,offset:.52},
      {transform:"translate(-50%," + lift + "px)",opacity:0}
    ], 840);
    if (a) a.onfinish = a.oncancel = () => f.remove();
    else setTimeout(() => f.remove(), F.ms(840));
    return null;
  },

  // ---- 방어막 (U36): 칸 둘레 파란 테두리, 다 깨지면 조각이 흩어진다 ----
  shieldMark: function (el, on) { el.classList.toggle("shielded", !!on); },
  shieldBreak: function (el) { BattleFx.shieldMark(el, false); BattleFx.impact(el, "break"); BattleFx.burst(el, "shard", 9, 420); },

  // ---- 상태 (U40): 건 쪽에서 아이콘이 날아와 붙는다. 줄어들면 숫자가 깜빡, 없어지면 흐려진다 ----
  status: function (e) {
    const F = BattleFx, el = F.slot(e.unit), d = GAME_STATUS[e.key];
    if (!el || !d) return null;
    const row = el.querySelector(".b2-status"), up = !e.tick && e.value > (e.from || 0);
    let chip = row && row.querySelector('.b2-st[data-k="' + e.key + '"]');
    if (!(e.value > 0)) { if (chip) F.anim(chip, [{ opacity: 1 }, { opacity: 0 }], 250, "ease-out", true); return null; }
    if (chip) {
      chip.querySelector("small").textContent = e.value;
      F.anim(chip, up ? [{ transform: "scale(1.5)" }, { transform: "scale(1)" }] : [{ opacity: 1 }, { opacity: 0.2 }, { opacity: 1 }, { opacity: 0.2 }, { opacity: 1 }], up ? 260 : 420);
    } else if (row && up && row.children.length < 3) {
      chip = document.createElement("span");
      chip.className = "b2-st " + d.type;
      chip.dataset.k = e.key;
      chip.innerHTML = BattleView.statusContent(e.key, e.value);
      row.appendChild(chip);
      F.anim(chip, [{ opacity: 0, transform: "scale(0.4)" }, { opacity: 0, transform: "scale(0.4)", offset: 0.5 }, { opacity: 1, transform: "scale(1.4)", offset: 0.7 }, { opacity: 1, transform: "scale(1)" }], 480);
    }
    if (!up) return null;
    F.focusUnit(el, d.type);
    const from = F.actor && F.actor !== e.unit ? F.slot(F.actor) : null;
    if (from && !F.reduce) {
      const a = F.rect(from), b = F.rect(row || el), fly = document.createElement("span");
      fly.className = "b2-st b2-fly " + d.type;
      fly.innerHTML = signArt(e.key) || d.mark;
      fly.style.left = a.cx + "px"; fly.style.top = a.cy + "px";
      F.root().appendChild(fly);
      const an = F.anim(fly, [{ transform: "translate(-50%,-50%) scale(1.6)", opacity: 1 }, { transform: "translate(" + (b.cx - a.cx) + "px," + (b.cy - a.cy) + "px) translate(-50%,-50%) scale(1)", opacity: 1 }], 260, "ease-in", true);
      if (an) an.onfinish = function () { fly.remove(); }; else fly.remove();
    }
    return F.float(e.unit, d.name + " " + e.value, d.type);
  },

  // ---- 무엇이 발동했나 (U50): 유닛 그림이 금빛으로 반짝이고 특성·장비 이름이 작게 뜬다. 유물은 위쪽 유물 칸이 반짝인다 ----
  // 엔진이 이미 다른 이름으로 알리는 특성: 이벤트 종류 → 특성 값 이름
  TRAIT_OF: { star: "starCycle", atone: "atone", ember: "lastEmber", low_ap: "lowAp", sealed: "sealedName", kill_ap: "killAp", lantern: "lantern", debt: "debt" },
  traitName: function (u, key) {
    const k = (u.ess || []).find(function (x) { const e = GAME_ESSENCES[x]; return e && e.trait && e.trait[key] !== undefined; });
    const e = Epithet.trait(u.epi);
    return k ? GAME_ESSENCES[k].trait.name : e && e[key] !== undefined ? EPITHETS[u.epi].name : ""; // 수식어의 특성이면 수식어
  },
  gearName: function (u, key) {
    const g = (u.gear || []).find(function (x) { const d = Gear.data(x.key); return d && ((d.fx && d.fx[key] !== undefined) || (d.up3 && d.up3[key] !== undefined)); });
    return g ? Gear.data(g.key).name : "";
  },
  fired: function (uid, kind, key) {
    const F = BattleFx, u = uid && BattleState.unitById(BattleView.st, uid), el = u && F.slot(uid);
    const name = !el ? "" : kind === "gear" ? F.gearName(u, key) : F.traitName(u, key);
    if (!name) return null;
    const r = F.rect(el);
    F.anim(el.querySelector(".b2-figure"), [{ filter: "none" }, { filter: "brightness(1.8) drop-shadow(0 0 5px #d9b45a)" }, { filter: "none" }], 600);
    return F.label("fire" + uid, r.cx, r.y + 2, name, "f-fire");
  },
  relic: function (key) {
    const F = BattleFx, d = GAME_RELICS[key], i = (BattleView.st.relics || []).indexOf(key), bar = F.root().querySelector(".rb-relics");
    if (!d || !bar) return null;
    const el = bar.querySelectorAll(".rb-relic")[i] || bar.querySelector(".rb-more") || bar, r = F.rect(el);
    F.anim(el, [{ transform: "scale(1)", filter: "brightness(1)" }, { transform: "scale(1.6)", filter: "brightness(2)" }, { transform: "scale(1)", filter: "brightness(1)" }], 600);
    return F.label("relic", r.cx, r.y + r.h + 16, d.name, "f-fire");
  },

  // ---- 카드 (U27·U30) ----
  // 버림 더미가 덱 더미로 넘어간다: 카드 뒷면 몇 장이 차례로 날아간다
  shuffle: function (e) {
    const F = BattleFx, root = F.root(), deck = root.querySelector('.b2-pile[data-pile="deck"]'), dis = root.querySelector('.b2-pile[data-pile="discard"]');
    const pulse = function () { F.anim(deck, [{ transform: "rotate(0)" }, { transform: "rotate(-4deg) scale(1.12)" }, { transform: "rotate(4deg) scale(1.12)" }, { transform: "rotate(0)" }], 300); };
    if (!deck || !dis || e.search || F.reduce) { pulse(); return null; }
    const a = F.rect(dis), b = F.rect(deck), n = Math.min(5, e.count || 0);
    for (let i = 0; i < n; i++) {
      const c = document.createElement("i");
      c.className = "b2-back";
      c.style.left = (a.x + a.w - 20) + "px"; c.style.top = a.cy + "px";
      root.appendChild(c);
      const an = F.anim(c, [{ transform: "translate(0,-50%)", opacity: 0 }, { transform: "translate(34px," + ((b.cy - a.cy) / 2) + "px) translate(0,-50%) rotate(25deg)", opacity: 1, offset: 0.4 + 0.05 * i },
        { transform: "translate(0," + (b.cy - a.cy) + "px) translate(0,-50%)", opacity: 0 }], 260 + 50 * i, "ease-in-out", true);
      if (an) an.onfinish = function () { c.remove(); }; else c.remove();
    }
    setTimeout(pulse, F.ms(240));
    return F.wait(420);
  },
  // 뽑힘이 발동한 카드에서 "+10"이 튀어나와 행동력 게이지로 날아간다 (다 그린 뒤, i = 몇 번째로 들어온 카드인지)
  drawnGain: function (t, i) {
    const F = BattleFx, root = F.root(), c = root.querySelector('.b2-hand .b2-card[data-uid="' + t.card + '"]'), ap = root.querySelector(".b2-ap");
    const f = (GAME_CARDS[t.id][t.kind] || []).find(function (x) { return x.op === "ap"; });
    if (!c || !ap || !f) return;
    setTimeout(function () {
      if (!c.isConnected) return;
      const a = F.rect(c), b = F.rect(ap), g = document.createElement("div");
      g.className = "b2-float f-fire b2-gain";
      g.textContent = "+" + f.n;
      g.style.left = a.cx + "px"; g.style.top = (a.y + 4) + "px";
      root.appendChild(g);
      const an = F.anim(g, [{ transform: "translate(-50%,0) scale(0.6)", opacity: 0 }, { transform: "translate(-50%,-22px) scale(1.3)", opacity: 1, offset: 0.35 },
        { transform: "translate(" + (b.cx - a.cx) + "px," + (b.cy - a.y - 14) + "px) translate(-50%,0) scale(0.9)", opacity: 0.4 }], 700, "ease-in-out", true);
      if (an) an.onfinish = function () { g.remove(); F.flash(ap); }; else g.remove();
    }, F.ms(F.T.draw * i + 200));
  },

  // ---- 승리 (U48): 적 칸이 재처럼 흩어지고 "승리" ----
  end: function (e) {
    const F = BattleFx;
    if (e.result !== "win") return F.wait(300);
    F.root().querySelectorAll(".b2-row.enemy .b2-slot[data-uid]").forEach(function (s) { F.burst(s, "ash", 12, 800); });
    F.dim("win", 900);
    return F.banner(TEXT.battle.winTitle, "win", 900);
  },

  // ---- 빨리 감기 (U47): 연출 중에 화면을 길게 누르는 동안 ----
  holdOn: function (on) {
    const F = BattleFx, root = F.root(), tag = root.querySelector(".b2-ff");
    F.hold = on;
    if (on && !tag) { const t = document.createElement("div"); t.className = "b2-ff"; t.textContent = TEXT.battle.fast; root.appendChild(t); }
    if (!on && tag) tag.remove();
  },
  bindHold: function () {
    const F = BattleFx, root = F.root();
    if (F.holdBound) return;
    F.holdBound = true;
    let timer = null, held = false;
    const off = function () { clearTimeout(timer); if (F.hold) F.holdOn(false); };
    root.addEventListener("pointerdown", function () {
      held = false; clearTimeout(timer);
      if (F.busy) timer = setTimeout(function () { if (F.busy) { held = true; F.holdOn(true); } }, F.HOLD.after);
    });
    ["pointerup", "pointercancel"].forEach(function (n) { window.addEventListener(n, off); });
    root.addEventListener("click", function (ev) { if (held) { held = false; ev.stopPropagation(); ev.preventDefault(); } }, true); // 길게 누른 뒤 손을 떼도 아무것도 눌리지 않게
    root.addEventListener("contextmenu", function (ev) { if (F.busy || held) ev.preventDefault(); });
  },
});
