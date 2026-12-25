// 개발자 메뉴: 주소 끝에 ?dev=1 을 붙이면 왼쪽 위에 [DEV] 버튼이 생긴다 (폰에서 확인용, 일반 플레이에는 보이지 않는다).
// ?dev=1&seed=123 처럼 시드를 주면 무작위 결과가 매번 같다. 시드를 안 주면 새로 만들어 메뉴에 보여 준다.
// 새 기능이 생기면 DEV.add(묶음, 이름, 함수)로 명령을 추가한다 (골드·장비는 그 시스템을 만드는 단계에서).
const DEV = {
  on: false, seed: null, commands: [],
  add: function (group, label, run) { DEV.commands.push({ group: group, label: label, run: run }); },
};

(function () {
  const params = new URLSearchParams(location.search);
  if (params.get("dev") !== "1") return;
  DEV.on = true;
  // 시드 고정: 런은 시드로 만들고(devEnsureRun), Math.random을 쓰는 곳(시험 전투 [다시] 등)도 시드 난수로 바꾼다 (개발자 메뉴에서만)
  DEV.seed = params.has("seed") ? (parseInt(params.get("seed"), 10) >>> 0) : Math.floor(Math.random() * 1000000);
  const r = Rng.make(DEV.seed);
  Math.random = function () { return Rng.next(r); };
})();

// ---- 명령 목록 ----
function devEnsureRun() { if (!run) startNewRun(DEV.seed); }
function devInBattle() { return !document.getElementById("battle2").hidden && BattleView.st && !BattleView.st.over; }

// 런 전투를 바로 연다: 지금 갈 수 있는 첫 방을 그 종류로 바꿔 들어간다
function devBattle(kind) {
  devEnsureRun();
  run.pendingReward = null;
  const id = run.inNode || Run.explore()[0];
  Run.node(id).type = kind; // 그 종류의 방에 들어간 것으로 (보스를 이기면 다음 막)
  Run.enter(id);
  BattleView.open(Run.battleSetup(id, kind), Run.battleSeed(), onBattleEnd, settleBattle);
}
DEV.add("전투", "일반 전투", function () { devBattle("battle"); });
DEV.add("전투", "엘리트", function () { devBattle("elite"); });
DEV.add("전투", "보스", function () { devBattle("boss"); });
DEV.add("전투", "즉시 승리", function () {
  if (!devInBattle() || BattleFx.busy) return "전투 중(아군 차례)에만 됩니다";
  const st = BattleView.st;
  st.enemies.forEach(function (e) { if (e.hp > 0) Combat.damage(st, null, e, e.hp, "phys", true); });
  Combat.result(st);
  BattleView.refresh();
});
DEV.add("전투", DEV_SETUPS.movement.title, function () { BattleView.open(DEV_SETUPS.movement, DEV.seed); });
// 막 조합을 골라 바로 싸운다 (그 막의 일반 전투 보정, 지금 원정대로). 결과는 런에 반영하지 않는다
DEV.add(TEXT.king.group, TEXT.king.fight, function () {
  const bosses = Array.from(document.querySelectorAll("#dev-panel .king-past"), e => e.value);
  BattleView.open({ ...DEV_SETUPS.court, title:GAME_ENEMIES.lateKing.name, bosses,
    kingDoor: run ? EVENT_CONFIG.act5.doors.find(RunEvent.flag) : null,
    scale:Run.scale(5,"boss"), enemies:[Run.scaled("lateKing",5,"boss")] }, DEV.seed);
});
DEV.add(TEXT.king.group, TEXT.king.next, function () {
  const st=BattleView.st, u=st && King.get(st);
  if (!u || st.over || st.pending || st.phase!=="player" || BattleFx.busy || u.phase===2) return;
  const threshold=Boss.phaseData({...u,phase:u.phase+1}).below;
  Combat.damage(st,null,u,u.hp-Math.floor(u.maxHp*threshold),"phys",true);
  BattleView.cancel();
  BattleView.refresh();
});
DEV.add("5막 시험", DEV_SETUPS.courtEss.title, function () {
  BattleView.open({ ...DEV_SETUPS.courtEss, scale: Run.scale(5, "elite"),
    enemies: ["throneSword", "hornedServant", "ashMaid"].map(k => Run.scaled(k, 5, "elite")) }, DEV.seed);
});
function devCombo(c, act, kind = "battle") {
  if (act === 5) {
    const setup = DEV_SETUPS.court;
    return BattleView.open({ title: c.name, allies: setup.allies, grow: setup.grow, scale: Run.scale(act, kind),
      enemies: c.enemies.map(k => Run.scaled(k, act, kind)) }, DEV.seed);
  }
  devEnsureRun();
  BattleView.open({ title: c.name, allies: Party.battleAllies(run.party), enemies: c.enemies.map(function (k) { return Run.scaled(k, act || 1, "battle"); }) }, DEV.seed);
}
[1, 2, 4, 5].forEach(function (act) { // 막 엘리트 (2막은 구현 53번)
  GAME_ENCOUNTERS[act].elite.forEach(function (e) {
    ["base", "strong"].forEach(function (v) {
      DEV.add(act + "막 엘리트", e.name + (v === "strong" ? " (강화)" : ""), function () {
        if (act === 5) return devCombo({ name: e.name, enemies: e[v] }, act, "elite");
        devEnsureRun();
        BattleView.open({ title: e.name, allies: Party.battleAllies(run.party), enemies: e[v].map(function (k) { return Run.scaled(k, act, "elite"); }) }, DEV.seed);
      });
    });
  });
});
["first", "two", "three"].forEach(function (pool) {
  GAME_ENCOUNTERS[1][pool].forEach(function (c) { DEV.add("1막 조합", c.name, function () { devCombo(c); }); });
});
Object.keys(BOSS_POOL).map(Number).filter(a => a >= 2).forEach(function (act) { BOSS_POOL[act].forEach(function (k) { // 2막 이후 보스: 보스 보정으로 바로 싸운다 (런에 반영하지 않는다)
  DEV.add(act + "막 보스", GAME_ENEMIES[k].title || GAME_ENEMIES[k].name, function () {
    devEnsureRun();
    const d = GAME_ENEMIES[k], keys = d.lineup ? d.lineup : [k].concat(d.companions || []);
    BattleView.open({ title: d.title || d.name, allies: Party.battleAllies(run.party), scale: Run.scale(act, "boss"),
      ...(k === "lateKing" ? Run.kingSetup() : {}),
      enemies: keys.map(function (x) { return Run.scaled(x, act, "boss"); }) }, DEV.seed);
  });
}); });
["first", "two", "three"].forEach(function (pool) { // 2막 (구현 52번)
  [2, 4, 5].forEach(function (act) { GAME_ENCOUNTERS[act][pool].forEach(function (c) { DEV.add(act + "막 조합", c.name, function () { devCombo(c, act); }); }); });
});
DEV.add("새 전투 (개발 중)", "2명 대 3명", function () { BattleView.open(DEV_SETUPS.small, DEV.seed); });
DEV.add("새 전투 (개발 중)", "4명 대 4명", function () { BattleView.open(DEV_SETUPS.full, DEV.seed); });
DEV.add("새 전투 (개발 중)", "효과 시험", function () { BattleView.open(DEV_SETUPS.fx, DEV.seed); });
DEV.add("새 전투 (개발 중)", "카드 더미 시험", function () { BattleView.open(DEV_SETUPS.piles, DEV.seed); });
DEV.add("새 전투 (개발 중)", "상태 시험", function () { BattleView.open(DEV_SETUPS.status, DEV.seed); });
DEV.add("새 전투 (개발 중)", "상태 시험 2", function () { BattleView.open(DEV_SETUPS.status2, DEV.seed); });
DEV.add("새 전투 (개발 중)", "위치 시험", function () { BattleView.open(DEV_SETUPS.pos, DEV.seed); });
DEV.add("새 전투 (개발 중)", "1막 정수 시험", function () { BattleView.open(DEV_SETUPS.ess1, DEV.seed); });
DEV.add("새 전투 (개발 중)", "2막 정수 시험", function () { BattleView.open(DEV_SETUPS.ess2a, DEV.seed); }); // 구현 54번
DEV.add("새 전투 (개발 중)", "2막 엘리트 정수 시험", function () { BattleView.open(DEV_SETUPS.ess2b, DEV.seed); }); // 구현 56번
DEV.add("새 전투 (개발 중)", "3막 일반 정수 시험", function () { BattleView.open(DEV_SETUPS.ess3a, DEV.seed); });
DEV.add("새 전투 (개발 중)", "3막 엘리트·보스 정수 시험", function () { BattleView.open(DEV_SETUPS.ess3b, DEV.seed); });
DEV.add("새 전투 (개발 중)", "2막 보스 정수 시험", function () { BattleView.open(DEV_SETUPS.ess2c, DEV.seed); }); // 구현 56번
DEV.add("새 전투 (개발 중)", "1막 엘리트·보스 정수 시험", function () { BattleView.open(DEV_SETUPS.ess2, DEV.seed); });
DEV.add("새 전투 (개발 중)", "공용 일반 정수 시험", function () { BattleView.open(DEV_SETUPS.common1, DEV.seed); });
DEV.add("새 전투 (개발 중)", "공용 희귀 정수 시험 (상태 이상)", function () { BattleView.open(DEV_SETUPS.rare1, DEV.seed); });
DEV.add("새 전투 (개발 중)", "공용 희귀 정수 시험 (방어·버프·유틸)", function () { BattleView.open(DEV_SETUPS.rare2, DEV.seed); });
DEV.add("새 전투 (개발 중)", "공용 에픽 정수 시험", function () { BattleView.open(DEV_SETUPS.epic1, DEV.seed); });
DEV.add("새 전투 (개발 중)", "공용 레전더리 정수 시험", function () { BattleView.open(DEV_SETUPS.legend1, DEV.seed); });
DEV.add("새 전투 (개발 중)", "공용 장비 시험", function () { BattleView.open(DEV_SETUPS.gear1, DEV.seed); });
DEV.add("새 전투 (개발 중)", "1막 고유 장비 시험", function () { BattleView.open(DEV_SETUPS.gear2, DEV.seed); });
DEV.add("새 전투 (개발 중)", "2막 고유 장비 시험", function () { BattleView.open(DEV_SETUPS.gear3, DEV.seed); }); // 구현 57번
DEV.add("새 전투 (개발 중)", "이벤트 정수 시험 (6종)", function () { BattleView.open(DEV_SETUPS.event1, DEV.seed); });
DEV.add("새 전투 (개발 중)", "유물 시험 (32개 모두)", function () { BattleView.open(DEV_SETUPS.relic1, DEV.seed); });
DEV.add("새 전투 (개발 중)", "대상 시험", function () { BattleView.open(DEV_SETUPS.targets, DEV.seed); });
DEV.add("새 파티 (개발 중)", "새 파티 (2명)", function () { PartyView.open(Party.create(DEV.seed)); });
DEV.add("새 파티 (개발 중)", "대원 영입", function () {
  if (!PartyView.party) PartyView.party = Party.create(DEV.seed);
  const m = Party.recruit(PartyView.party);
  PartyView.open(PartyView.party);
  return m ? Party.fullName(m) + " 합류" : "4명이 가득 찼습니다";
});
DEV.add("새 파티 (개발 중)", "맨 앞 대원 체력 5", function () {
  const p = PartyView.party;
  if (!p || !p.members.length) return "파티가 없습니다";
  p.members[0].hp = 5;
  PartyView.open(p);
});
Object.keys(DEV_ESSENCES).forEach(function (k) {
  DEV.add("정수 받기 (새)", DEV_ESSENCES[k].name, function () {
    if (!PartyView.party) PartyView.party = Party.create(DEV.seed);
    const ok = Party.gain(PartyView.party, k);
    PartyView.open(PartyView.party);
    return ok ? DEV_ESSENCES[k].name + " 받음" : TEXT.party.invFull;
  });
});
DEV.add("새 파티 (개발 중)", "파티 보기", function () { PartyView.open(PartyView.party || Party.create(DEV.seed)); });
DEV.add("런", "전원 회복", function () { devEnsureRun(); run.party.members.forEach(function (m) { m.hp = m.maxHp; }); saveRun(); return "원정대 체력 가득"; });
DEV.add("런", "대원 영입", function () { devEnsureRun(); const m = Party.recruit(run.party); saveRun(); if (!document.getElementById("map").hidden) showMap(); return m ? Party.fullName(m) + " 합류" : "4명이 가득 찼습니다"; });
ESSENCE_GROUPS.act1.concat(ESSENCE_GROUPS.act2, ESSENCE_GROUPS.act2Elite, ESSENCE_GROUPS.act2Boss, ESSENCE_GROUPS.act3 || [], ESSENCE_GROUPS.act3Elite || [], ESSENCE_GROUPS.act3Boss || [], ESSENCE_GROUPS.act4 || [], ESSENCE_GROUPS.act4Elite || [], ESSENCE_GROUPS.act4Boss || [], ESSENCE_GROUPS.act5, ESSENCE_GROUPS.act5Elite, ESSENCE_GROUPS.common1, ESSENCE_GROUPS.rare1, ESSENCE_GROUPS.rare2, ESSENCE_GROUPS.epic1, ESSENCE_GROUPS.legend1, TEMP_ESSENCE_KEYS).forEach(function (k) {
  DEV.add("정수 받기 (런)", GAME_ESSENCES[k].name, function () { devEnsureRun(); const ok = Party.gain(run.party, k); saveRun(); return ok ? GAME_ESSENCES[k].name + " 받음 (정비에서 장착)" : TEXT.party.invFull; });
});
["common", "rare", "epic", "legend"].forEach(function (g) { // 공용 장비 (37번): 등급마다 모두
  DEV.add("장비 받기 (런)", "공용 " + TEXT.grade[g] + " 모두", function () {
    devEnsureRun();
    const l = GEAR_GROUPS.common.filter(function (k) { return GAME_EQUIPMENT[k].grade === g; }), got = l.filter(function (k) { return Gear.gain(run.party, k); });
    saveRun(); return got.length + "개 받음 (정비 → 장비)" + (got.length < l.length ? " · " + TEXT.gear.full : "");
  });
});
DEV.add("장비 받기 (런)", "1막 고유 15 모두", function () { // 1막 고유 장비 (38번)
  devEnsureRun(); const got = GEAR_GROUPS.act1.filter(function (k) { return Gear.gain(run.party, k); });
  saveRun(); return got.length + "개 받음 (정비 → 장비)" + (got.length < GEAR_GROUPS.act1.length ? " · " + TEXT.gear.full : "");
});
DEV.add("장비 받기 (런)", "2막 고유 모두", function () { // 2막 고유 장비 (57번)
  devEnsureRun(); const got = GEAR_GROUPS.act2.filter(function (k) { return Gear.gain(run.party, k); });
  saveRun(); return got.length + "개 받음 (정비 → 장비)" + (got.length < GEAR_GROUPS.act2.length ? " · " + TEXT.gear.full : "");
});
DEV.add("장비 받기 (런)", "3막 고유 모두", function () { // 3막 구현 5번
  devEnsureRun(); const got = GEAR_GROUPS.act3.filter(function (k) { return Gear.gain(run.party, k); });
  saveRun(); return got.length + "개 받음 (정비 → 장비)" + (got.length < GEAR_GROUPS.act3.length ? " · " + TEXT.gear.full : "");
});
DEV.add("5막 시험", "궁정 장비와 유물", function () {
  const gear = [["throneBlade", "hollowGreaves"], ["courtRing", "longSleeves"], ["eternalQuill", "burntCover"], []];
  const allies = DEV_SETUPS.courtEss.allies.map((u, i) => ({ ...u, gear: gear[i] }));
  BattleView.open({ ...DEV_SETUPS.courtEss, title: "궁정 장비와 유물", allies, relics: COURT_RELICS,
    scale: Run.scale(5, "elite"), enemies: ["redChancellor", "redGuard", "laughingJester"].map(k => Run.scaled(k, 5, "elite")) }, DEV.seed);
});
DEV.add("장비 받기 (런)", "5막 고유 모두", function () {
  devEnsureRun();
  const got = GEAR_GROUPS.act5.filter(k => Gear.gain(run.party, k));
  saveRun();
  return got.length + "개 받음 (정비 → 장비)" + (got.length < GEAR_GROUPS.act5.length ? " · " + TEXT.gear.full : "");
});
DEV.add("장비 받기 (런)", "4막 고유 모두", function () { // 4막 구현 5번
  devEnsureRun(); const got = GEAR_GROUPS.act4.filter(function (k) { return Gear.gain(run.party, k); });
  saveRun(); return got.length + "개 받음 (정비 → 장비)" + (got.length < GEAR_GROUPS.act4.length ? " · " + TEXT.gear.full : "");
});
RELIC_GROUPS.all.forEach(function (k) { // 유물 (39번~)
  DEV.add("유물 받기 (런)", GAME_RELICS[k].name, function () {
    devEnsureRun(); if (run.relics.indexOf(k) >= 0) return "이미 가졌다";
    run.relics.push(k); if (GAME_RELICS[k].fx.tongs) run.tongs = true;
    saveRun(); if (!document.getElementById("map").hidden) showMap(); return GAME_RELICS[k].name + " 받음";
  });
});
DEV.add("장비 받기 (런)", "보유 첫 장비 강화 +1", function () {
  devEnsureRun(); const it = Gear.fix(run.party).gear[0];
  if (!it) return "보유 장비가 없다";
  const ok = Gear.upgrade(it); saveRun(); return ok ? Gear.data(it.key).name + " +" + it.lv : "강화 최대";
});
DEV.add("런", "식량 0", function () { devEnsureRun(); run.food = 0; saveRun(); if (!document.getElementById("map").hidden) showMap(); return "식량 0 (다음 방에서 굶주림)"; });
DEV.add("런", "식량 +10", function () { devEnsureRun(); run.food = Math.min(ECONOMY.maxFood, run.food + 10); saveRun(); if (!document.getElementById("map").hidden) showMap(); return "식량 " + run.food; });
DEV.add("런", "골드 +100", function () { devEnsureRun(); run.gold += 100; saveRun(); if (!document.getElementById("map").hidden) showMap(); if (!document.getElementById("town").hidden) showTown(); return "골드 " + run.gold; });
DEV.add("런", "혼불 +20", function () { devEnsureRun(); run.party.soul = (run.party.soul || 0) + 20; saveRun(); if (!document.getElementById("map").hidden) showMap(); return "혼불 " + run.party.soul; });
DEV.add("런", "뒤쫓는 것과 마주치기", function () {
  devEnsureRun();
  if (run.inNode || run.pendingReward) return "방을 끝낸 뒤에 됩니다";
  Run.chaseNow(); saveRun(); showMap(); return "마주쳤다";
});
DEV.add("런", "길 위의 일 보기", function () {
  devEnsureRun();
  if (run.inNode || run.pendingReward) return "방을 끝낸 뒤에 됩니다";
  Run.roadStep(); run.done = Math.max(1, run.done);
  for (let i = 0; i < 40 && (i === 0 || !run.road.line); i++) { run.road.at = -1; Run.roadStep(); }
  MapBoard.sel = null; saveRun(); showMap(); return "아래 설명 줄을 보세요";
});
DEV.add("런", "보스 앞으로", function () {
  devEnsureRun();
  if (run.inNode || run.pendingReward) return "방을 끝낸 뒤에 됩니다";
  Run.nearBoss(); saveRun(); if (!document.getElementById("map").hidden) showMap();
  return "지도 완성 · 보스방 바로 앞";
});
// 이벤트 (구현 42번~): 그 이벤트의 방으로 바로 들어간다 (지금 갈 수 있는 첫 방을 이벤트방으로)
function devEvent(key) {
  devEnsureRun();
  if (run.pendingReward) return "보상을 먼저 끝내세요";
  const id = run.inNode || Run.explore()[0], n = Run.node(id);
  const start = key && GAME_EVENTS[key].pool === 5 && (GAME_EVENTS[key].starts || []).find(s => RunEvent.whenOk(s.when));
  n.type = "event"; n.event = key ? { key: key, page: start ? start.page : null } : null;
  startNode(id);
}
Object.keys(GAME_EVENTS).forEach(function (k) { DEV.add("이벤트", GAME_EVENTS[k].name, function () { return devEvent(k); }); });
DEV.add("이벤트", "빈 방 (풀이 빌 때)", function () { return devEvent(null); });
Object.keys(MARK_DATA).forEach(function (k) {
  DEV.add("각인 (첫 대원)", MARK_DATA[k].name + " 3전투", function () {
    devEnsureRun(); const m = run.party.members[0]; const ok = Mark.add(m, k, 3); saveRun();
    if (!document.getElementById("map").hidden) showMap(); return ok ? Party.fullName(m) + " · " + MARK_DATA[k].name : "붙지 않았다 (4개 한도)";
  });
});
DEV.add("유품 시험", "유품 넷 · 왕 앞에서", () => {
  startNewRun(DEV.seed);
  run.act=5; run.keep=[1,2,3,4];
  while (run.party.members.length < GAME_RULES.partyMax) Party.recruit(run.party);
  Run.nearBoss(); saveRun(); showMap();
});
[1,2,3,4].forEach(a => DEV.add("유품 시험", a + "막 · " + EVENT_CONFIG.keep.rooms[a].name, () => {
  startNewRun(DEV.seed);
  run.act = a;
  run.keep = [1,2,3,4].filter(n => n < a);
  if (a === 1) Run.gainRelic("funeralWeight");
  if (a === 2) Party.recruit(run.party);
  if (a === 4) Party.gain(run.party, "crownPriest");
  Run.makeMap(Run.need());
  const r = run.map.cells.find(c => c.goal === "keepsake");
  r.known = true; run.rooms = [r];
  startNode(r.id);
}));
DEV.add("런", "새 판", function () { startNewRun(); });
[1, 4].forEach(act => DEV.add("런", "마을 (" + act + "막 돌파 뒤)", function () {
  startNewRun(DEV.seed); run.act = act + 1; Run.arriveTown(act); saveRun(); showTown();
}));
DEV.add("런", "저장 지우기", function () { clearSave(); return "저장을 지웠습니다"; });
DEV.add("시드", "같은 시드로 다시 시작", function () { location.search = "?dev=1&seed=" + DEV.seed; });
DEV.add("시드", "새 시드로 다시 시작", function () { location.search = "?dev=1"; });

// ---- 화면 ----
function devToast(text) {
  const t = document.getElementById("dev-toast");
  t.textContent = text;
  t.hidden = false;
  clearTimeout(devToast.timer);
  devToast.timer = setTimeout(function () { t.hidden = true; }, 1500);
}

function devOpen() {
  const panel = document.getElementById("dev-panel");
  const groups = [];
  DEV.commands.forEach(function (c) { if (groups.indexOf(c.group) < 0) groups.push(c.group); });
  panel.innerHTML = '<div class="dev-box"><div class="dev-head">개발자 메뉴 · 시드 ' + DEV.seed +
    '<button class="dev-close">×</button></div>' +
    groups.map(function (g) {
      return '<div class="dev-group">' + g + "</div>" + (g === TEXT.king.group ? KingView.picker() : "") + DEV.commands.map(function (c, i) {
        return c.group === g ? '<button class="dev-cmd" data-i="' + i + '">' + c.label + "</button>" : "";
      }).join("");
    }).join("") + "</div>";
  panel.querySelector(".dev-close").onclick = function () { panel.hidden = true; };
  panel.onclick = function (ev) { if (ev.target === panel) panel.hidden = true; };
  panel.querySelectorAll(".dev-cmd").forEach(function (b) {
    b.onclick = function () {
      const msg = DEV.commands[+b.dataset.i].run();
      panel.hidden = true;
      devToast(msg || b.textContent);
    };
  });
  const picker = panel.querySelector(".king-picker");
  if (picker) {
    const update = () => {
      const past = Array.from(picker.querySelectorAll("select"), s=>s.value);
      panel.querySelector(".king-preview").innerHTML = KingView.board(past);
    };
    const st = BattleView.st, u = st && King.get(st);
    const next = Array.from(panel.querySelectorAll(".dev-cmd")).find(b=>b.textContent===TEXT.king.next);
    next.hidden = !u || st.over || u.phase===2 || document.getElementById("battle2").hidden;
    if (u) picker.querySelectorAll("select").forEach((s,i)=>{s.value=u.king.past[i];});
    picker.onchange = update;
    update();
  }
  panel.hidden = false;
}

(function () {
  if (!DEV.on) return;
  const btn = document.createElement("button");
  btn.id = "dev-btn";
  btn.textContent = "DEV";
  btn.onclick = devOpen;
  const panel = document.createElement("div");
  panel.id = "dev-panel";
  panel.hidden = true;
  const toast = document.createElement("div");
  toast.id = "dev-toast";
  toast.hidden = true;
  document.body.appendChild(btn);
  document.body.appendChild(panel);
  document.body.appendChild(toast);
})();
