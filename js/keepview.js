const KeepView = {
  icon(a) { return '<img class="keep-icon" src="img/items/keep' + a + '.webp" alt="">'; },
  badge() { return run.keep ? Explain.tag("keepsakes", "all", TEXT.keep.count(run.keep.length), "keep-count") : ""; },
  list() {
    return {title: TEXT.keep.title, lines: [run.keep.length ? TEXT.keep.found(run.keep.length) : TEXT.keep.empty].concat(run.keep.map(a =>
      KeepView.icon(a) + " " + a + "막 · " + EVENT_CONFIG.keep.rooms[a].name))};
  },
  fight() {
    BattleView.open(RunKeep.setup(), Run.battleSeed(), onBattleEnd, settleBattle);
  },
  choose(i, index) {
    const a = run.act, out = RunKeep.choose(i, index);
    if (!out) return;
    saveRun();
    const box = roomPopup((out.battle ? "" : '<h3>' + KeepView.icon(a) + EVENT_CONFIG.keep.rooms[a].name + '</h3>') +
      eventText(out.text) + (out.line ? '<p class="epilogue">' + out.line + '</p>' : "") +
      (out.line && run.keep.length === 4 ? eventText(EVENT_CONFIG.keep.fourth) : "") +
      '<button class="punequip" id="keep-ok">' + (out.battle ? TEXT.keep.fight : TEXT.run.go) + '</button>');
    box.querySelector("#keep-ok").onclick = () => out.battle ? KeepView.fight() : roomDone(box);
  },
  pick(i, selected) {
    const a = run.act, T = TEXT.keep, k = EVENT_CONFIG.keep, opts = RunKeep.options(i);
    const cost = m => T.hp(m.maxHp, Math.max(1, m.maxHp - Math.floor(m.maxHp * (i ? k.one : k.all))));
    if (a === 2 && !i) opts[0].all = true;
    const box = roomPopup('<h3>' + k.rooms[a].choices[i] + '</h3>' +
      opts.map(({e, m, key, all}, j) => {
        if (all) return eventText(run.party.members.map(u => u.name + " · " + cost(u)).join("<br>"));
        const title = e ? essName(e.key) + (e.lv ? " +" + e.lv : "") :
          key ? itemArt("relic",key) + GAME_RELICS[key].name : Party.fullName(m);
        const btn = essBtn(selected === j ? "ev-on" : "", ' data-pay="' + j + '"', title,
          e ? (m ? Party.fullName(m) : T.bag) : key ? GAME_RELICS[key].desc : cost(m), false);
        return e ? essRow(btn,e,m && m.key) : btn;
      }).join("") +
      essBtn("ev-choice",' id="keep-pay"', a===4 ? T.burn : a===1 ? T.pay : TEXT.run.go, "", selected === undefined) +
      essBtn("rest-go",' id="keep-back"', TEXT.run.back));
    box.querySelectorAll("[data-pay]").forEach(b => b.onclick = () => {
      selected = +b.dataset.pay;
      box.querySelectorAll("[data-pay]").forEach(x => x.classList.toggle("ev-on",b===x));
      box.querySelector("#keep-pay").disabled = false;
    });
    box.querySelector("#keep-back").onclick = showKeep;
    box.querySelector("#keep-pay").onclick = () => KeepView.choose(i, selected);
  },
};

function showKeep() {
  const n = RunKeep.room();
  if (n.keepFight) return KeepView.fight();
  const a = n.act, d = EVENT_CONFIG.keep.rooms[a], T = TEXT.keep;
  const box = roomPopup(eventArt("trace" + a) + '<h3>' + d.name + '</h3>' + eventText(d.text) + (a === 3 ? eventFunds() : "") +
    d.choices.map((label,i) => essBtn("ev-choice", ' data-ev="' + i + '"', label, T.cost[a-1][i] +
      (a===3 && run.party.members.length>1 ? T.strong : ""), !RunKeep.options(i).length)).join("") +
    essBtn("rest-go", ' data-ev="leave"', T.leave, T.later));
  eventScroll(box);
  box.querySelectorAll("[data-ev]").forEach(b => b.onclick = () => {
    if (b.dataset.ev === "leave") { if (RunKeep.leave()) roomDone(box); return; }
    const i = +b.dataset.ev;
    if (a === 3 || (a===1 && i===1)) KeepView.choose(i,0);
    else KeepView.pick(i, a===2 && i===0 ? 0 : undefined);
  });
}
