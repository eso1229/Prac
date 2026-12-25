// 장비 특수효과 규칙 (구현 37번 공용, 38번 1막 고유, content/equipment-common.md·equipment-act1.md). 화면을 모른다. 데이터는 data/game_equipment.js의 fx.
// 전투 유닛의 u.gfx = 착용한 장비의 특수효과를 합친 것 (state.js makeUnit, Gear.fxOf). 효과는 착용한 대원 하나에만 적용된다.
// 전투 규칙(combat.js·effects.js·status.js)이 정해진 때에 여기 함수를 부른다.
const GearFx = {
  get: function (u) { return (u && u.gfx) || {}; },
  fire: function (st, u, key) { Events.emit(st, "gear_fx", { unit: u.uid, fx: key }); }, // 장비 효과가 발동했다 (화면이 이름을 띄운다)
  allies: function (st) { return BattleState.living(st, "ally"); },
  // 옆 칸 유닛 1명: 뒤 칸 먼저, 없으면 앞 칸 (전류·불씨)
  beside: function (st, t) {
    return BattleState.unitAt(st, t.side, t.pos + (t.size || 1)) || BattleState.unitAt(st, t.side, t.pos - 1);
  },

  // ---- 계산 (Fx.pct) ----
  // 피해 %: 버티기·버팀목(받는 쪽), 넘치는 손·끝까지·고요·응수(주는 쪽), 고립(양쪽)
  dmgPct: function (src, t, f, card) {
    const s = GearFx.get(src), g = GearFx.get(t), d = card && GAME_CARDS[card.id], foe = src && t && src.side !== t.side;
    let p = 0;
    if (t && g.lowGuard && t.hp / t.maxHp <= g.lowGuard.below) p += g.lowGuard.dmgIn; // 누더기 망토
    if (t && g.braced && Status.has(t, "counter")) p += g.braced; // 맹세한 자의 장화
    if (t && g.alone && t.alone) p -= g.alone; // 순교자의 흉갑
    if (t && g.magGuard && f && f.kind === "mag") p += g.magGuard; // 종지기의 귀
    if (t && g.aoeGuard && src && src.aoeAct) p += g.aoeGuard; // 종탑의 사슬옷: 아군 전원을 노리는 적 행동
    if (!src || (t && !foe)) return p + GearFx2.dmgPct(src, t, f, card) + GearFx3.dmgPct(src, t, f, card) + GearFx4.dmgPct(src, t, f, card);
    if (s.execute && t && t.hp / t.maxHp <= s.execute.below) p += s.execute.pct; // 처형인의 도끼
    if (s.buriedAlive && t && Status.has(t, "stun")) p += s.buriedAlive; // 묘혈꾼의 삽
    if (s.veilPower && (src.status.veil || 0) >= s.veilPower.at) p += s.veilPower.pct; // 재의 면사포
    if (card && card.bell) p += card.bell; // 종추 철퇴: 타종 3에 쓴 공격 카드
    if (s.alone && src.alone) p += s.alone;
    if (s.fullHand && f && f.kind === "mag" && (src.handN || 0) >= s.fullHand.at) p += s.fullHand.pct; // 마녀의 지팡이
    if (s.lateTurn && (src.bTurn || 0) >= s.lateTurn.from) p += s.lateTurn.pct; // 해 뜨기 전의 칼
    if (src.stillPct && f && f.kind === "mag" && d && d.type === "attack" && !src.magUsed) p += src.stillPct; // 정적의 홀
    if (s.retort && f && f.counter) p += s.retort; // 맹세한 자의 장화: 반격
    return p + GearFx2.dmgPct(src, t, f, card) + GearFx3.dmgPct(src, t, f, card) + GearFx4.dmgPct(src, t, f, card); // 2막·3막 고유 장비
  },
  // 방어막 %: 뿌리 (재생 중이면 이 대원의 방어 카드)
  shieldPct: function (src, card) {
    const g = GearFx.get(src), d = card && GAME_CARDS[card.id];
    return (g.root && d && d.type === "defense" && Status.has(src, "regen") ? g.root : 0) + (g.gateFront && card && src.pos === 1 ? g.gateFront : 0) + GearFx2.shieldPct(src, card); // 뿌리, 문지기, 2막
  },
  // 고정값으로 더하는 피해: 가벼운 손 (원래 비용 cost 이하 공격 카드)
  flat: function (src, f, card) {
    const l = GearFx.get(src).lightHand, d = card && GAME_CARDS[card.id];
    return (l && f.op === "dmg" && d && d.type === "attack" && d.cost <= l.cost ? l.n : 0) + GearFx3.flat(src, f, d);
  },
  // 받는 회복 %: 약초 냄새
  healIn: function (u) { return GearFx.get(u).herbIn || 0; },
  // 받는 지속 피해 (화상·중독): 불길 막이면 절반 (버림)
  dotIn: function (u, n) { const k = GearFx.get(u).fireGuard; return k ? Math.floor(n * k) : n; },
  // 손패 수 (넘치는 손): 쓰는 카드도 센다. 피해 계산 직전과 화면이 적어 둔다
  noteHand: function (st, u) { if (u && GearFx.get(u).fullHand) u.handN = st.hand.length + (st.playing ? 1 : 0); },
  // 거는 상태의 지속 +n: 맹세한 자의 장화 3강 (반격)
  statusPlus: function (src, key) { return !src ? 0 : key === "counter" ? GearFx.get(src).counterPlus || 0 : key === "burn" ? GearFx.get(src).keepLit || 0 : 0; },
  // 걸리지 않는 상태: 굳은 발 (골절·탈진)
  immune: function (u, key) { const s = GearFx.get(u).sureFoot; return !!(s && s.indexOf(key) >= 0); },
  // 받는 기절·묻힘 지속 -n: 흙을 털고
  shakeOff: function (u, key) { return key === "stun" || key === "buried" ? GearFx.get(u).shakeOff || 0 : 0; },
  // 적의 밀기·당기기로 움직이지 않는가: 발 묶기
  rooted: function (owner, t) { return !!(GearFx.get(t).rooted && owner && owner.side !== t.side); },
  // 불굴 (무너진 문의 흉갑): 전투당 1번 버티면 방어막 계수, 아니면 0
  undying: function (t) { const k = GearFx.get(t).undying; if (!k || t.gearUndying) return 0; t.gearUndying = true; return k; },
  // 칸 위 수치: 종추 철퇴의 타종
  gauges: function (u) { const b = GearFx.get(u).bellToll; return b ? [{ key: "gToll", value: u.gToll || 0, max: b.max }] : []; },
  // 카드 비용 깎기: 새벽(전투 첫 턴 첫 공격 카드 0), 빈 방(적 전원 마법 카드 -n). 돌려주는 값: 비용 (깎을 게 없으면 cost 그대로)
  cost: function (st, owner, d, cost) {
    const g = GearFx.get(owner);
    if (g.dawnFree && st.turn === 1 && !owner.dawnUsed && d.type === "attack") return 0;
    if (g.emptyRoom && d.target === "enemyAll" && Trait.isMag(d)) cost = Math.max(0, cost - g.emptyRoom);
    return Math.max(0, cost - GearFx2.costCut(st, owner, d) - GearFx3.costCut(owner, d) - GearFx4.costCut(st, owner, d)); // 2막 고유 장비
  },

  // ---- 전투 흐름 ----
  // 전투 시작: 날 세우기 (격앙 1턴, 첫 턴 끝에 줄어든다), 고립 표시
  // 흙 파기 (맨 앞 적 n명 기절 1턴, 보스는 약화 2턴), 면사포, 하객의 축복 (재생 2턴, 첫 턴부터 센다)
  begin: function (st) {
    st.allies.forEach(function (u) {
      const g = GearFx.get(u);
      if (g.startRage) GearFx.fire(st, u, "startRage");
      if (g.startRage && Status.apply(st, u, "rage", g.startRage, u) && u.fresh) delete u.fresh.rage;
      if (g.guestRegen) GearFx.fire(st, u, "guestRegen");
      if (g.guestRegen && Status.apply(st, u, "regen", g.guestRegen, u) && u.fresh) delete u.fresh.regen;
      if (g.veilStart) { GearFx.fire(st, u, "veilStart"); Boss.addVeil(st, u, g.veilStart.n, g.veilStart.max); }
      if (g.digStun) BattleState.living(st, "enemy").slice(0, g.digStun).forEach(function (e) {
        Events.emit(st, "gear_fx", { unit: u.uid, fx: "digStun", target: e.uid });
        if (Mon.data(e).boss) Status.apply(st, e, "weak", 2, u); else Status.apply(st, e, "stun", 1, u);
      });
    });
    GearFx.refreshAlone(st);
    GearFx2.refresh(st); // 화음
    GearFx3.begin(st); // 언 자세
    GearFx4.begin(st); // 4막 고유 장비
  },
  // 고립 (순교자의 흉갑): 살아 있는 아군이 1명이면 그 대원에게 표시 (아군이 쓰러질 때마다 다시 센다)
  refreshAlone: function (st) {
    const A = GearFx.allies(st);
    st.allies.forEach(function (u) { u.alone = A.length === 1 && A[0] === u; });
  },
  // 아군 턴 시작 (행동력 받기 전): 턴 번호, 턴당 표시 지우기, 버틴 만큼(행동력), 끊어진 고리(손패). 돌려주는 값: 더 받을 행동력
  turnStart: function (st) {
    let ap = 0;
    st.handGear = 0;
    GearFx.allies(st).forEach(function (u) {
      const g = GearFx.get(u);
      u.bTurn = st.turn; u.movedAll = false; u.thornN = 0; u.killApN = 0; u.selfDrawN = 0; u.echoN = 0; u.dealt = 0;
      if (u.vowHand) { st.handGear += u.vowHand; u.vowHand = 0; } // 세 가지 맹세
      u.typesPlayed = {};
      if (g.endure && (u.lostEnemy || 0) >= g.endure.lost) { ap += g.endure.ap; Events.emit(st, "gear_fx", { unit: u.uid, fx: "endure" }); }
      u.lostEnemy = 0;
      if (u.ringHand) { st.handGear += u.ringHand; u.ringHand = 0; }
      u.ringUsed = false;
      const sp = g.sprout; // 생명나무 갑옷: 새싹
      if (sp && u.hp / u.maxHp <= sp.below && (u.sproutN || 0) < sp.max) {
        u.sproutN = (u.sproutN || 0) + 1;
        Events.emit(st, "gear_fx", { unit: u.uid, fx: "sprout" });
        Status.apply(st, u, "regen", sp.n, u);
      }
    });
    GearFx2.turnStart(st); // 2막 고유 장비
    ap += GearFx3.turnStart(st); // 선금
    GearFx4.turnStart(st); // 4막 고유 장비
    return ap;
  },
  // 아군 턴 시작 뽑기 뒤: 빈손 (성장으로 늘어난 기본 손패를 넘기지 않는다)
  afterDraw: function (st) {
    GearFx.allies(st).forEach(function (u) {
      const e = GearFx.get(u).emptyHand;
      if (e && st.hand.length < GAME_RULES.handSize + st.grow.hand) { Events.emit(st, "gear_fx", { unit: u.uid, fx: "emptyHand" }); Piles.draw(st, e.n); }
    });
    GearFx2.afterDraw(st); // 판결문 (재판장의 장부)
  },
  // 아군 턴 끝 (손패를 버리기 전): 남은 기도(방어막), 고요(남은 행동력)
  turnEnd: function (st) {
    GearFx.allies(st).forEach(function (u) {
      const g = GearFx.get(u);
      if (g.prayer) {
        const n = Math.min(g.prayer.max, st.hand.filter(function (c) { return c.owner === u.uid; }).length);
        if (n) { GearFx.fire(st, u, "prayer"); Combat.gainShield(st, u, Fx.calc(u, u, { op: "shield", stat: "def", k: g.prayer.k * n })); }
      }
      if (g.stillness) {
        const s = g.stillness;
        u.stillPct = Math.min(s.max, Math.floor(Math.max(0, st.ap) / s.per) * s.pct);
        if (u.stillPct) Events.emit(st, "gear_fx", { unit: u.uid, fx: "stillness", pct: u.stillPct });
      }
      if (g.bellReserve && (u.dealt || 0) >= g.bellReserve.at) { // 멈추지 않는 종
        GearFx.fire(st, u, "bellReserve");
        st.reserve = (st.reserve || 0) + g.bellReserve.n;
        Events.emit(st, "reserve", { gain: g.bellReserve.n, total: st.reserve, unit: u.uid });
      }
    });
    GearFx2.turnEnd(st); // 차오름·묵비권
    GearFx4.turnEnd(st); // 4막 고유 장비
    GearFx3.turnEnd(st); // 녹는 물
  },
  // 적 턴 시작: 버틴 만큼을 새로 센다
  enemyTurnStart: function (st) { st.allies.forEach(function (u) { u.lostEnemy = 0; }); },
  // 적 턴 끝 (지속 감소 전): 망루 (방어막이 남았으면 최대 체력 × k 회복)
  enemyTurnEnd: function (st) {
    GearFx3.clear(st);
    GearFx.allies(st).forEach(function (u) {
      const w = GearFx.get(u).watchtower;
      if (w && u.shield > 0 && u.hp < u.maxHp) { Events.emit(st, "gear_fx", { unit: u.uid, fx: "watchtower" }); Fx.heal(st, u, Math.floor(u.maxHp * w)); }
    });
  },
  // 카드를 쓸 때 (비용을 낸 뒤): 새벽을 썼다, 종추 철퇴 타종(3이면 이 공격 카드가 받고 0), 세 가지 맹세
  onPlay: function (st, owner, d, c) {
    const g = GearFx.get(owner);
    if (g.dawnFree && st.turn === 1 && d.type === "attack") owner.dawnUsed = true;
    if (g.bellToll) {
      if ((owner.gToll || 0) >= g.bellToll.max && d.type === "attack") { c.bell = g.bellToll.pct; owner.gToll = 0; Events.emit(st, "gear_fx", { unit: owner.uid, fx: "bellToll" }); }
      else owner.gToll = Math.min(g.bellToll.max, (owner.gToll || 0) + 1);
      Events.emit(st, "gimmick", { unit: owner.uid, key: "gToll", value: owner.gToll });
    }
    GearFx2.onPlay(st, owner, d, c); // 2막 고유 장비
    if (g.threeVows) {
      const tp = owner.typesPlayed = owner.typesPlayed || {};
      tp[d.type] = true;
      if (tp.attack && tp.defense && tp.skill && !tp.done) { tp.done = true; owner.vowHand = (owner.vowHand || 0) + g.threeVows; Events.emit(st, "gear_fx", { unit: owner.uid, fx: "threeVows" }); }
    }
  },
  // 카드를 다 쓴 뒤: 고요는 첫 마법 공격으로 끝, 타종 보너스 지우기
  afterCard: function (owner, d, c) {
    if (c) delete c.bell;
    GearFx2.afterCard(c);
    GearFx3.afterCard(c);
    if (owner && owner.stillPct && d.type === "attack" && Trait.isMag(d)) owner.stillPct = 0;
  },

  // ---- 피해 ----
  // 피해 한 번 직전 (Fx dmg 타격마다): 맞기 전 대상 모습 { shield, freeze, shock, behind }
  before: function (st, t) {
    return { shield: t.shield, freeze: Status.has(t, "freeze"), shock: Status.has(t, "shock"), hp: t.hp, shell: Status.has(t, "iceShell"), debuffs: Status.debuffs(t).length, behind: BattleState.unitAt(st, t.side, t.pos + (t.size || 1)) };
  },
  // 타격 하나 뒤: n = 계산한 피해, pre = before의 값, f = 피해 효과, lost = 줄어든 체력. 남은 힘·깨뜨림·전류·독가시·창끝 반격·생명 흡수·여운
  onHit: function (st, owner, t, n, pre, f, lost) {
    const s = GearFx.get(owner), g = GearFx.get(t), mag = f && f.kind === "mag";
    if (owner.side === t.side) return;
    GearFx3.onHit(st, owner, t, n, pre, f); // 3막 고유 장비
    GearFx4.onHit(st, owner, t); // 손짓
    if (g.spearCounter && pre.shield > 0 && owner.hp > 0 && t.hp > 0) { // 수문장의 장창
      Events.emit(st, "gear_fx", { unit: t.uid, fx: "spearCounter", target: owner.uid });
      Combat.damage(st, t, owner, Fx.calc(t, owner, { op: "dmg", kind: "phys", stat: "atk", k: g.spearCounter }), "phys");
    }
    if (s.drainLow && mag && lost > 0) { GearFx.fire(st, owner, "drainLow"); Fx.heal(st, Mon.lowest(GearFx.allies(st)), Math.floor(lost * s.drainLow)); } // 뼈 엮은 지팡이
    if (s.echo && mag && n > 0 && t.hp > 0 && (owner.echoN || 0) < s.echo.perTurn) { owner.echoN = (owner.echoN || 0) + 1; GearFx.fire(st, owner, "echo"); Status.apply(st, t, "resonance", s.echo.n, owner); } // 종지기의 두건
    if (g.thorns && owner.hp > 0 && (t.thornN || 0) < g.thorns.perTurn) { // 가시 갑옷: 맞은 대원이 공격자에게
      t.thornN = (t.thornN || 0) + 1;
      Events.emit(st, "gear_fx", { unit: t.uid, fx: "thorns" });
      Status.apply(st, owner, "poison", g.thorns.n, t);
    }
    if (s.shatter && pre.shield > 0 && t.shield === 0 && t.hp > 0) { GearFx.fire(st, owner, "shatter"); Status.apply(st, t, "weak", s.shatter, owner); } // 마녀의 지팡이
    if (s.arc && pre.shock && n > 0) { // 피뢰침 투구: 감전된 적에게 준 피해의 일부를 옆 칸 적에게
      const o = t.hp > 0 ? GearFx.beside(st, t) : pre.behind && pre.behind.hp > 0 ? pre.behind : null, m = Math.floor(n * s.arc);
      if (o && o !== t && m > 0) { Events.emit(st, "gear_fx", { unit: owner.uid, fx: "arc", target: o.uid }); GearFx.hit(st, owner, o, m); }
    }
    if (s.overkill && t.hp <= 0 && pre.hp > 0) { // 무거운 대검: 남은 피해
      const left = Math.floor((n - pre.shield - pre.hp) * s.overkill), o = pre.behind;
      if (left > 0 && o && o.hp > 0) { Events.emit(st, "gear_fx", { unit: owner.uid, fx: "overkill", target: o.uid }); GearFx.hit(st, owner, o, left); }
    }
  },
  // 한 대상의 타격이 모두 끝난 뒤: 짓누름 (비용 cost 이상 공격 카드 → 부패), 얼음 꽃 (빙결 걸린 적 → 빙결 +n)
  afterTarget: function (st, owner, t, card, pre) {
    const s = GearFx.get(owner), d = card && GAME_CARDS[card.id];
    GearFx3.afterTarget(st, owner, t, card, pre); // 끊는 손
    if (owner.side === t.side || t.hp <= 0) return;
    GearFx2.afterTarget(st, owner, t, card); // 2막 고유 장비
    if (s.crush && d && d.type === "attack" && d.cost >= s.crush.cost) { GearFx.fire(st, owner, "crush"); Status.apply(st, t, "rot", s.crush.n, owner); }
    if (s.frostBloom && pre.freeze) { GearFx.fire(st, owner, "frostBloom"); Status.apply(st, t, "freeze", s.frostBloom, owner); }
  },
  // 장비가 주는 추가 피해 (계산 없이 그 양 그대로, 방어막이 막는다)
  hit: function (st, owner, t, n) {
    Combat.damage(st, owner, t, n, "phys");
    if (t.hp <= 0) Trait.onKill(st, owner);
  },
  // Combat.damage 안: 끊어진 고리(적이 방어막을 모두 깸), 버틴 만큼(적 턴에 잃은 체력), 멈추지 않는 종(준 피해)
  onDamage: function (st, src, t, blocked, hpLoss) {
    const g = GearFx.get(t);
    if (src && src.side !== t.side && GearFx.get(src).bellReserve) src.dealt = (src.dealt || 0) + blocked + hpLoss;
    if (t.side !== "ally") return;
    if (g.brokenRing && src && src.side === "enemy" && blocked > 0 && t.shield === 0 && !t.ringUsed) {
      t.ringUsed = true; t.ringHand = (t.ringHand || 0) + g.brokenRing;
      Events.emit(st, "gear_fx", { unit: t.uid, fx: "brokenRing" });
    }
    if (g.endure && st.phase === "enemy") t.lostEnemy = (t.lostEnemy || 0) + hpLoss;
  },
  // 유닛이 쓰러질 때 (앞칸 채우기 전): 불씨 (화상 걸린 적 → 옆 칸 적에게 화상), 고립 다시 세기
  onDeath: function (st, t) {
    if (t.side === "ally") { GearFx.refreshAlone(st); GearFx2.onAllyDeath(st, t); return; }
    GearFx4.onDeath(st, t); // 덧댄 자리
    GearFx.allies(st).forEach(function (u) { const k = GearFx.get(u).deathHeal; if (k) { GearFx.fire(st, u, "deathHeal"); Fx.heal(st, u, Math.floor(u.maxHp * k)); } }); // 강령술사의 수의
    if (!Status.has(t, "burn")) return;
    GearFx.allies(st).forEach(function (u) {
      const n = GearFx.get(u).embers, o = n ? GearFx.beside(st, t) : null;
      if (o && o.hp > 0) { Events.emit(st, "gear_fx", { unit: u.uid, fx: "embers", target: o.uid }); Status.apply(st, o, "burn", n, u); }
    });
  },
  // 이 대원이 적을 쓰러뜨렸을 때 (Trait.onKill): 다음 목 (행동력, 턴당 n번)
  onKill: function (st, owner) {
    GearFx4.onKill(st, owner); // 뒷날
    const k = GearFx.get(owner).killAp;
    if (!k || (owner.killApN || 0) >= k.perTurn) return;
    owner.killApN = (owner.killApN || 0) + 1;
    Events.emit(st, "gear_fx", { unit: owner.uid, fx: "killAp" });
    Fx.addAp(st, k.n);
  },
  // 이 대원이 카드 효과로 자기 체력을 잃었을 때 (희생): 뼈를 깎는 (뽑기, 턴당 n번)
  onSacrifice: function (st, owner) {
    GearFx3.onSacrifice(st, owner);
    const s = GearFx.get(owner).selfDraw;
    if (!s || (owner.selfDrawN || 0) >= s.perTurn) return;
    owner.selfDrawN = (owner.selfDrawN || 0) + 1;
    GearFx.fire(st, owner, "selfDraw");
    Piles.draw(st, s.n);
  },
  // 이 대원의 카드로 적을 당겼을 때: 사슬 감기 (약화)
  onPull: function (st, owner, t) { const w = GearFx.get(owner).pullWeak; if (w && t.side !== owner.side && t.hp > 0) { GearFx.fire(st, owner, "pullWeak"); Status.apply(st, t, "weak", w, owner); } },
  // 상태를 건 뒤: 성벽 (이 대원이 도발을 걸면 이 대원에게 방어막)
  onApply: function (st, src, key) {
    const r = GearFx.get(src).rampart;
    if (key === "taunt" && r && src.hp > 0) { GearFx.fire(st, src, "rampart"); Combat.gainShield(st, src, Fx.calc(src, src, { op: "shield", stat: "def", k: r })); }
  },
};
