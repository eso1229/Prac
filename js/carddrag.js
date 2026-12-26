// 손패에서만 시작한다. 놓기 전에는 손패나 전투 상태, 기존 선택을 바꾸지 않는다.
const CardDrag = {
  active: null,
  bind(button) {
    const uid = +button.dataset.uid;
    const stopLong = Kw.longPress(button, () => BattleView.showCard(uid));
    button.ondragstart = () => false;
    button.addEventListener("pointerdown", down => {
      const st = BattleView.st, root = button.closest("#battle2"), card = Combat.card(st, uid);
      if (!card || !down.isPrimary || down.button !== 0 || CardDrag.active || !CardDrag.available(root, st)) return;
      const events = new AbortController(), id = down.pointerId;
      const drag = { root, st, card, button, uid };
      CardDrag.active = drag;
      const listen = (type, fn) => window.addEventListener(type, fn, {capture:true, signal:events.signal});
      const cancel = () => finish(null);
      const finish = up => {
        events.abort();
        CardDrag.active = null;
        stopLong();
        // 터치로 길게 누르면 합성 클릭이 손패 대신 방금 열린 설명창으로 갈 수 있다.
        if (!drag.layer) {
          if (up && button._long) CardDrag.eatClick();
          return;
        }
        // pointerup 뒤 따라오는 click이 아래 버튼을 누르거나 다음 대상 선택을 취소하면 안 된다.
        CardDrag.eatClick();
        const valid = up && button.isConnected && CardDrag.available(root, st) && Combat.card(st, uid) === card;
        const hit = valid && CardDrag.hit(drag, up);
        CardDrag.clear(drag);
        if (valid && drag.blocked) BattleView.toast(drag.blocked);
        if (!hit || Combat.cannotPlay(st, card)) return;
        if (BattleView.sel !== uid) {
          BattleView.cancel();
          BattleView.sel = uid;
        }
        // 부위 선택, 복수 대상의 다음 선택, 비용 지불과 후속 선택 창은 기존 탭 동작에 맡긴다.
        if (hit.part) BattleView.tapPart(hit.uid, hit.part);
        else BattleView.tapUnit(hit.uid);
      };
      listen("pointermove", e => {
        if (e.pointerId !== id) return;
        if (button._long) return;
        if (!button.isConnected || !CardDrag.available(root, st)) return cancel();
        if (!drag.layer) {
          if (Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 10) return;
          stopLong();
          if (button.hasPointerCapture(id) === false && e.buttons) button.setPointerCapture(id);
          CardDrag.begin(drag);
        }
        CardDrag.move(drag, e);
      });
      listen("pointerup", e => { if (e.pointerId === id) finish(e); });
      listen("pointercancel", e => { if (e.pointerId === id) cancel(); });
      listen("lostpointercapture", e => { if (e.pointerId === id && e.target === button) cancel(); });
      listen("pointerdown", e => { if (e.pointerId !== id) cancel(); });
      listen("keydown", e => { if (e.key === "Escape") cancel(); });
      listen("blur", e => { if (e.target === window) cancel(); });
      listen("resize", cancel);
    });
  },

  available(root, st) {
    return !root.hidden && BattleView.st === st && !BattleFx.busy && !st.over && !st.pending &&
      st.phase === "player" && !document.querySelector("#tips, #battle2 .b2-pop:not([hidden])");
  },
  eatClick() {
    const once = new AbortController(), opts = {capture:true, signal:once.signal};
    window.addEventListener("click", e => {
      if (!e.detail) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      once.abort();
    }, opts);
    window.addEventListener("pointerdown", () => once.abort(), opts);
    setTimeout(() => once.abort(), 500);
  },

  begin(d) {
    const {root, st, card, button} = d, type = Combat.spec(st, card).type;
    d.blocked = Combat.cannotPlay(st, card);
    d.picks = BattleView.sel === card.uid ? BattleView.picks.slice() : [];
    d.manual = Combat.needsTarget(st, card);
    d.spots = d.manual ? Combat.targets(st, card, d.picks).filter(id => !d.picks.includes(id)) : BattleView.useSpots(card);
    d.side = type === "allyAll" ? "ally" : ["enemyAll","enemyRandom","enemy12All"].includes(type) ? "enemy" : null;
    d.any = type === "none" || type === "self";
    d.slots = [...root.querySelectorAll(".b2-slot[data-uid]")];
    d.box = root.getBoundingClientRect();
    d.hand = button.parentElement.getBoundingClientRect();
    d.row = d.side && root.querySelector(".b2-row." + d.side);
    const r = button.getBoundingClientRect();
    d.x = r.left + r.width / 2 - d.box.left;
    d.y = r.top - d.box.top;
    const layer = d.layer = document.createElement("div");
    layer.className = "drag-layer";
    layer.innerHTML = '<svg width="100%" height="100%"><path class="drag-shadow"/><path class="drag-thread"/><path class="drag-arrow" d="M24 0L-3 -10L2 0L-3 10Z"/></svg><div class="drag-hint"></div>';
    root.appendChild(layer);
    d.paths = layer.querySelectorAll(".drag-shadow, .drag-thread");
    d.tip = layer.querySelector(".drag-arrow");
    d.hint = layer.querySelector(".drag-hint");
    d.hint.style.top = root.querySelector(".b2-log").offsetTop + "px";
    root.classList.add("dragging");
    button.classList.add("drag-source");
    if (d.blocked) return;
    if (d.row) d.row.classList.add("drag-zone");
    for (const slot of d.slots) {
      if (d.spots.includes(+slot.dataset.uid)) slot.classList.add("drag-possible");
    }
  },

  hit(d, e) {
    const x = e.clientX, y = e.clientY, box = d.box;
    if (d.blocked || x < box.left || x >= box.right || y < box.top || y >= box.bottom ||
        (y >= d.hand.top && y <= d.hand.bottom)) return null;
    if (d.any) return {uid:d.spots[0]};
    // 한 명뿐인 전투에서는 인물 양쪽 빈 곳도 같은 진영이다.
    if (d.row) {
      const row = d.row.getBoundingClientRect();
      return y >= row.top && y <= row.bottom ? {uid:d.spots[0]} : null;
    }
    const under = document.elementFromPoint(x, y), slot = under?.closest(".b2-slot");
    if (!slot || !d.slots.includes(slot) || !d.spots.includes(+slot.dataset.uid)) return null;
    const part = d.manual ? under.closest(".b2-part")?.dataset.part : undefined;
    return {uid:+slot.dataset.uid, slot, part};
  },

  move(d, e) {
    const x = e.clientX - d.box.left, y = e.clientY - d.box.top;
    const hit = CardDrag.hit(d, e);
    // 손끝보다 앞서 그리되, 옆 칸을 가리키거나 화면 밖으로 나가지 않는다.
    const bounds = hit?.slot || (hit && d.row);
    const area = bounds ? bounds.getBoundingClientRect() : d.box;
    const lead = e.pointerType === "touch" ? 24 : 0;
    const angle = Math.atan2((y - d.y) * .48, x - d.x);
    const tx = Math.max(area.left + 4, Math.min(area.right - 4, e.clientX + Math.cos(angle) * lead)) - d.box.left;
    const ty = Math.max(area.top + 4, Math.min(area.bottom - 4, e.clientY + Math.sin(angle) * lead)) - d.box.top;
    const bx = tx - Math.cos(angle) * 24, by = ty - Math.sin(angle) * 24;
    const path = `M${d.x} ${d.y} Q${d.x} ${(by + d.y) / 2} ${bx} ${by}`;
    for (const line of d.paths) line.setAttribute("d", path);
    d.tip.setAttribute("transform", `translate(${bx} ${by}) rotate(${angle * 180 / Math.PI})`);
    const hand = e.clientY >= d.hand.top && e.clientY <= d.hand.bottom;
    if (hand === d.overHand && hit?.uid === d.hit?.uid && hit?.part === d.hit?.part) return;
    d.overHand = hand;
    d.hit = hit;
    const T = TEXT.battle.drag, {st, card} = d;
    const label = d.any ? T.any : d.side ? T[d.side] : T.one;
    const next = d.manual && d.picks.length + 1 < Combat.pickCount(st, card);
    const name = hit && !d.any && !d.row ? BattleState.unitById(st, hit.uid).name + " · " : "";
    d.hint.textContent = d.blocked || Combat.data(card).name + " · " + name +
      (hit ? (next ? T.pick : T.play) : (hand ? T.cancel : label));
    d.layer.classList.toggle("ready", !!hit);
    if (d.row) d.row.classList.toggle("drag-over", !!hit);
    const preview = hit ? Combat.preview(st, card.uid, d.picks.concat(hit.uid)) : {};
    for (const slot of d.slots) {
      const id = +slot.dataset.uid;
      slot.classList.toggle("drag-over", !!hit && (d.row ? d.spots.includes(id) : id === hit.uid));
      slot.querySelector(".drag-preview")?.remove();
      const html = BattleView.previewHtml(preview[id]);
      if (html) slot.insertAdjacentHTML("beforeend", html.replace('class="b2-preview"', 'class="b2-preview drag-preview"'));
    }
  },
  clear(d) {
    d.layer.remove();
    d.root.classList.remove("dragging");
    d.button.classList.remove("drag-source");
    if (d.row) d.row.classList.remove("drag-zone", "drag-over");
    for (const slot of d.slots) {
      slot.classList.remove("drag-possible", "drag-over");
      slot.querySelector(".drag-preview")?.remove();
    }
  },
};
