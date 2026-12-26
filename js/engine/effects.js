// 카드·적 행동의 효과 실행과 계산 규칙 (구현 11번~, content/cards.md "키워드", GAME_DESIGN.md 2-5). 화면을 모른다.
// 효과(fx) 하나: { op, ... }. 한 카드의 효과는 적힌 순서대로, 대상마다 실행한다.
//   dmg        { kind: 'phys'|'mag', stat, k, hits: 연타 N, drain: 흡수 비율(0.5 = 50%) }
//              plusShield 0.5 = 쓰는 사람 방어막의 50%를, plusStatus 'poison' = 대상의 중독 X(× plusMul)를 % 증감 뒤에 더한다
//   insert { key, at } 끼워 넣기 소환 (관 놓기)   openCoffins {} 관 모두 열기   toFront {} 쓰는 유닛이 맨 앞으로 끼어든다   markGrave {} 묘혈 파기
//   to: 'sides' = 대상(첫 번째) 양옆 칸의 유닛
//   drawIf { max, n } 손패가 max장 이하면 n장 뽑기   handDebt { n } 다음 턴 손패 -n   swapOwner {} 쓰는 대원과 대상의 자리 교환   stealBuff {} 대상의 버프 1종(가장 긴 것) 지우기
//   food { n } 식량 ±n (모자라면 카드를 못 쓴다)   draw의 apPerSkill n = 뽑은 스킬 1장당 행동력 +n   cure의 keys [...] = 그중 가장 오래 남은 1종   to: 'randomFoe' = 무작위 상대 1명
//   toll { add | set } 쓰는 대원의 타종   moveGrave {} 묘혈을 대상의 칸으로   breakBone {} 뼈 하수인 1개 부수기 (없으면 카드를 못 쓴다)   extraVow {} 서약 1개 더
//   dmg·shield의 perToll k = 타종 1당 계수 +k, perStatus { key, k } = 대상의 그 상태 1당 계수 +k, ifStatus { key, dmgOut } = 쓰는 사람에게 그 상태가 있으면 +%
//   veil { n, max } 면사포 +n (재의 신부, 3페이즈 뒤에는 생기지 않는다)   reviveAll { k } 쓰러진 자기편 모두 되살리기   endVows {} 서약 끝 (면사포 모두 사라짐)
//   gimmick { key, add | set }  보스 기믹 값 바꾸기 (js/engine/boss.js, 예: 장송의 종 타종)
//   breakShield 방어막 파괴: 대상의 방어막을 모두 없앤다 (피해보다 앞에 적는다)
//   shield     { stat, k }          방어막
//   heal       { stat, k }          회복 (최대 체력을 넘지 않는다, 쓰러진 유닛은 안 된다)
//   sacrifice  { k }                희생: 쓰는 사람이 최대 체력 × k를 잃는다 (피해가 아니다)
//   ap         { n }                행동력 +n (최대 100)
//   onKill     { fx: [...] }        처치: 이 카드(행동)로 상대를 쓰러뜨렸으면 안의 효과를 실행
//   draw       { n }                뽑기 (뽑힌 카드의 "뽑힘:" 발동)
//   discard    { n, random }        버리기: 손패에서 고른다(random이면 무작위). "버림:" 발동
//   search     { filter: { type, id } }  찾기: 덱에서 조건에 맞는 1장을 골라 손패로, 덱을 섞는다. "뽑힘:" 발동
//   makeTemp   { id, n }            임시 카드 n장을 손패에 만든다 (주인 = 쓰는 사람)
//   reserve    { n }                비축: 다음 아군 턴 시작에 행동력 +n
//   retainHand {}                   보존: 지금 손패를 모두 이번 턴 끝에 남긴다
//   status     { key, n } 또는 { key, stat, k }   상태 이상·버프 걸기 (data/game_status.js). n = 턴(중독은 X, 스택형은 스택)
//   cleanse    {}                   정화: 디버프 모두 지움     cure { key } 해독: 디버프 1종 지움(key 'longest' = 가장 오래 남은 것)     reduce { key, n } 감소: 1종을 n만큼
//   multStatus { key, mul } 대상의 그 상태 값 ×mul   costCut { id, n } 이번 턴 이 대원의 그 카드 비용 -n   dmg의 ifTarget { key, at, dmgOut } 대상의 그 상태가 at 이상이면 +%
//   makeTempRandom { ids } 임시 카드 1장(무작위)   nextBuff { type, pct } 이번 턴 대상이 다음에 쓰는 그 종류 카드 +%   endTurn {} 아군 턴을 바로 끝낸다   gold { n } 골드 ±n
//   discard의 apHalf max = 버린 카드 비용 절반만큼 행동력   dmg의 fromShield max = 쓰는 사람 방어막만큼 (최대 DEF×max)   plus { stat, k } = 다른 스탯 × k를 더한다
//   killDraw { n } 허기: 이번 턴 쓰는 대원이 적을 쓰러뜨리면(이미 쓰러뜨렸으면 바로) n장 뽑기   lock {} 숨 고르기: 이번 턴 쓰는 대원의 카드를 더 못 쓴다
//   transferDebuff {} 저주 옮기기: 대상 [아군, 적]. 아군의 디버프를 모두 지우고 1종(고른다)을 같은 값으로 적에게 (플레이어 전용 디버프는 지우기만)
//   push { n } 밀기: 뒤로 1칸씩 n번(뒤 유닛과 자리 교환)   pull { n } 당기기: 앞으로   swap {} 자리 교환: 대상 둘(allyN n:2)의 자리를 바꾼다
//   summon { key } 소환(맨 뒤 빈 칸)   explodeSummon {} 소환체 1마리 터뜨리기   killSummons {} 내 소환체 모두 쓰러짐
//   dmg의 drainTo: 'lowest' = 깎은 체력만큼 자기편에서 체력 비율이 가장 낮은 유닛 회복 (생명 흡수)
//   revive { k } 되살리기: 쓰러진 자기편(소환체 제외)을 최대 체력 k로 맨 뒤 칸에   transferCurse {} 저주 옮기기 (js/engine/monster.js)
//   ownerPos: [칸...]  칸 조건: 쓰는 유닛이 이 칸에 있을 때만 이 효과가 들어간다 (어느 효과에나 붙일 수 있다)
//   to: 'self'(쓰는 사람) | 'allies'(쓰는 쪽 전원) | 'foes'(상대 전원). 없으면 카드의 대상
//   nextCut { n } 이번 턴 다음에 쓰는 카드(원래 비용 0 제외) 비용 -n   pickFree {} 대상 대원의 손패 1장(고름) 이번 턴 비용 0   retainPick { n } 손패 n장(고름) 보존
//   copyCard {} 손패 1장(고름)과 같은 임시 카드 (주인은 원래 카드 주인)   copyDebuffs {} 첫 대상의 디버프를 같은 값으로 둘째 대상에게   duel {} 일대일 +1 (결투사)
//   duelDraw { n } 대상과 일대일 중이면 뽑기   noDefense {} 이번 턴 이 대원은 방어 카드를 못 쓴다   starNow {} 별의 주기를 지금 받고, 다음 주기를 이번 턴부터 센다
//   dmg의 perRetain k = 보존 중인 손패 1장당 계수 +k, perDebuffK k = 대상의 디버프 1종당 계수 +k   onKill의 duelMax = 일대일이 가득 찬 적을 쓰러뜨렸을 때만
//   apFill {} 행동력을 최대로   foresee { n } 덱 위 n장 중 1장(고름)을 손패로, 나머지는 덱 맨 아래로   reroll {} 대상 적의 공개된 행동을 다시 뽑는다 (예고·연계·확률 0 행동 제외)
//   fromDiscard { n, thisTurn } 버림 더미에서 n장(고름)을 손패로 (thisTurn = 이번 턴에 쓴 카드만)   takeDebuffs {} 대상의 디버프를 모두 쓰는 대원에게 같은 값으로
//   dmg의 perPlayed k = 이번 턴에 이미 쓴 카드 1장당 계수 +k (지금 쓰는 카드는 빼고)
//   stat에는 atk·def·mag·maxHp, lostHp(잃은 체력)를 쓸 수 있다
//   (2막 적, 구현 52번) dmg의 behind k = 대상 바로 뒤 칸에도 k만큼(관통), ignoreShield = 방어막 무시(철갑 볼트)   to: 'behind' = 쓰는 유닛 바로 뒤 칸
//   (2막 엘리트, 구현 53번) dmg의 byPos [k...] = 대상의 칸마다 계수(짓밟기)   tpos [칸...] = 대상 중 그 칸에 있는 유닛만   toBack {} 쓰는 유닛이 맨 뒤로
//   (2막 보스, 구현 55번) sins { n, where: deck|hand } 죄목 카드   alone {} 짝 성상이 홀로 남는다   gimmick의 max = 최대값   dmg의 plusGimmick { key, mul } = 기믹 값 × mul을 더한다
//   to: 'twin' = 짝 성상 (없으면 자신)   stepBack {} 쓰는 유닛이 뒤 칸과 자리를 바꾼다   summon의 countAs = 그 행동 id의 사용 횟수에 넣는다
//   (3막 적, js/engine/frost.js) status의 ifHas { key, n } = 대상에게 그 상태가 n 이상일 때만, plusHas 키 = 이미 걸려 있으면 +1   dmg의 shieldMul = 방어막을 그 배로 깎는다   inhale { key, n, heal }
//   maxHp { n } 이번 전투 최대 체력 +n   seizeBuffs {} 대상의 버프를 모두 빼앗는다
//   (4막 적, js/engine/host.js) hasten { n } 대상의 깃듦을 앞당긴다   mend { k } 대상이 제 최대 체력의 k만큼 회복   hush 모든 대원의 속삭임 지움
//   (4막 보스, js/engine/boss4.js) dmg의 perHand 남은 체력에 따른 횟수   callIn { key, max } 빈 칸마다 부른다   riteStop 의식이 끊긴다   clench { k } 공격력 +k, 떨어진 사람이 남는다
//   (4막 정수, js/engine/trait4.js) hurry { n, rage }   flipMask   crownTo   hushAp { per, max }   dmg의 ifSacK · essHits (data/game_essences4.js 위쪽 설명)
const Fx = {
  // ---- 계산 (2-5): 스탯 × 계수 → % 증감을 모두 더해 곱한다(합계가 -100% 아래면 0) → 소수점 버림 ----
  // % 증감 합계. 상태 이상(13번)·정수 특성(20번)·장비가 여기에 더한다. u.mods = { dmgOut, dmgIn, shield, heal } (%)
  // card = 쓰는 카드 (힘 모으기처럼 카드에 따라 달라지는 특성용, 없어도 된다)
  pct: function (src, t, kind, f, card) {
    let p = 0;
    if (kind === "dmg") {
      if (src) p += (src.ashPower || 0) + (src.stepPower || 0) + (f && f.wingPct || 0);
      if (t && t.hungry) p += WEARER.open * 100;
      p += Mon.dmgPct(src, t, f); // 몬스터 패시브: 비물질·처형자·강령
      p += Trait.dmgPct(src, t, f, card); // 정수 특성: 실체 없음·힘 모으기
      p += Epithet.dmgPct(src, t, f, card); // 수식어
      if (src && src.mods) p += src.mods.dmgOut || 0;
      if (t && t.mods) p += t.mods.dmgIn || 0;
      p += Status.mod(src, "dmgOut") + Status.mod(t, "dmgIn");
      if (f && f.kind === "mag") p += Status.mod(t, "magIn"); // 공명
      p += Status.duelPct(src, t); // 결투: 건 유닛에게서 받는 피해
      if (f && f.ifStatus && Status.has(src, f.ifStatus.key)) p += f.ifStatus.dmgOut; // 부케 던지기 (면사포가 있으면)
      if (f && f.ifTarget && t && (t.status[f.ifTarget.key] || 0) >= f.ifTarget.at) p += f.ifTarget.dmgOut; // 깨뜨리기 (빙결 4 이상)
      p += Trait.cardBoost(src, card, kind); // 날 갈기
      p += GearFx5.pct(src, t, card);
      p += (src && src.feastPct || 0) + (src && src.chairPct || 0) - (t && t.chairPct || 0) + (card && card.platePct || 0);
      p += GearFx.dmgPct(src, t, f, card); // 장비 특수효과
      p += Relic.ringPct(src, t) + Relic.outPct(src, t); // 맞물린 반지, 부검의의 장갑·성벽의 파편 (유물)
    } else {
      if (src && src.mods) p += src.mods[kind] || 0;
      p += Trait.supportPct(src, t); // 망자의 축복
      p += GearFx4.supportPct(src, t, card); // 손을 얹는 띠
      if (kind === "heal") p += Trait.healPct(src); // 약초 지식
      if (kind === "shield") p += GearFx3.shieldPct(src, t) + Trait4.shieldPct(src, t, card) + Trait.podiumShield(src, t) + Epithet.shieldPct(src, t); // 지휘대 (2열), 말없는
      if (kind === "shield") p += Status.mod(t, "shield") + Trait.cardBoost(src, card, kind) + GearFx.shieldPct(src, card); // 부패: 얻는 방어막 감소, 갑옷 손질, 뿌리
    }
    return p;
  },
  base: function (u, f) {
    if (f.fromShield) return Math.min(u.shield || 0, (u.def || 0) * f.fromShield); // 방패 돌진: 내 방어막만큼 (최대 DEF×n)
    const k = f.k + (f.perToll ? f.perToll * (u.toll || 0) : 0) + (f.perDebt ? f.perDebt * Pact.count(u) : 0) + (f.perOwnDebuff ? f.perOwnDebuff * Status.debuffs(u).length : 0) + (f.perKills ? f.perKills * (u.killsBattle || 0) : 0); // 타종 1당, 늦은 배웅(내 디버프 1종당), 관중의 환호(처치 1명당)
    const vd = f.perVerdictK ? f.perVerdictK * (u.verdictN || 0) : 0; // 심문·화형 (판결의 정수): 판결 1당
    const ally = vd + (f.perAllyK ? f.perAllyK * (u.allyN || 0) : 0) + (f.ifMovedK && u.moved ? f.ifMovedK : 0) + (f.ifSacK && u.sacTurn ? f.ifSacK : 0); // 지휘 검: 다른 아군 1명당, 창 돌격: 자리를 옮겼으면
    const lp = f.perLostPct && u.maxHp ? Math.min(f.perLostPct.max, Math.floor((1 - u.hp / u.maxHp) / f.perLostPct.per + 1e-9) * f.perLostPct.k) : 0; // 순교의 일격
    const sac = f.plusSac ? Math.min((u.sacTotal || 0) * f.plusSac.k, Fx.stat(u, f.stat) * f.plusSac.max) : 0; // 늦은 참회: 이번 전투 희생한 체력의 k (최대 스탯 × max)
    return Fx.stat(u, f.stat) * (Math.round((k + lp + ally) * 1000) / 1000) + (f.plus ? (u[f.plus.stat] || 0) * f.plus.k : 0) + sac; // 다른 스탯 더하기(몸으로 막기)
  },
  stat: function (u, s) { return s === "lostHp" ? Math.max(0, u.maxHp - u.hp) : u[s] || 0; }, // 붉은 갑주: 잃은 체력
  // 그때그때 계수가 바뀌는 피해: 보존 중인 손패 1장당(무거운 책), 대상의 디버프 1종당(저주 터뜨리기). t가 없으면 대상 몫은 뺀다
  adjust: function (st, f, t) {
    if (f.byPos && t) return Object.assign({}, f, { k: f.byPos[Math.min(t.pos, f.byPos.length) - 1] }); // 짓밟기: 대상의 칸마다 계수
    if (f.ifDebuffK) return t && Status.debuffs(t).length ? Object.assign({}, f, { k: f.k + f.ifDebuffK, ifDebuffK: 0 }) : f; // 수의 감기: 대상에게 디버프가 있으면
    if (f.ifIcedK) return st && st.icedTurn === st.turn ? Object.assign({}, f, { k: f.k + f.ifIcedK, ifIcedK: 0 }) : f; // 숨 막기 (3막 정수): 이번 턴에 언 카드를 썼으면
    if (!f.perRetain && !f.perDebuffK && !f.perPlayed) return f;
    const keep = f.perRetain && st ? st.hand.filter(function (c) { return c.retain || GAME_CARDS[c.id].retain; }).length : 0;
    const played = f.perPlayed && st ? Math.max(0, (st.turnPlays || 0) - (st.playing ? 1 : 0)) : 0; // 시간의 칼날
    return Object.assign({}, f, { k: f.k + (f.perRetain || 0) * keep + (f.perPlayed || 0) * played + (f.perDebuffK && t ? f.perDebuffK * Status.debuffs(t).length : 0) });
  },
  // 대상의 상태 1당 더하는 계수 (장송: 공명)
  perStatus: function (u, t, f) { return f.perStatus && t ? (u[f.stat] || 0) * f.perStatus.k * (t.status[f.perStatus.key] || 0) : 0; },
  // 최종 수치. t가 없으면 받는 쪽 증감과 더하는 피해(plusShield·plusStatus)는 빼고 계산한다 (카드에 보여 줄 값)
  calc: function (src, t, f, card) {
    if (card && card.falseRate && f.op === "dmg") {
      return Math.floor(Fx.calc(src, t, f, Object.assign({}, card, { falseRate: 0 })) * card.falseRate);
    }
    const kind = f.op === "dmg" ? "dmg" : f.op;
    if (f.echo) return Math.floor(Fx.calc(src, t, Object.assign({}, f, { echo: 0 }), card) * f.echo); // 비침 (거울의 정수): 절반의 힘
    return Math.floor((Fx.base(src, f) + Fx.perStatus(src, t, f)) * Math.max(0, 1 + Fx.pct(src, t, kind, f, card) / 100)) + (t ? Fx.flat(src, t, f) : 0) + GearFx.flat(src, f, card); // 가벼운 손
  },
  // 그대로 더하는 피해: 방패 밀치기(내 방어막의 일부), 터뜨리기(대상의 중독 X)
  flat: function (src, t, f) {
    return (f.plusGimmick ? Boss.get(src, f.plusGimmick.key) * f.plusGimmick.mul : 0) + (f.plusShield ? Math.floor(src.shield * f.plusShield) : 0) + (f.plusStatus ? (t.status[f.plusStatus] || 0) * (f.plusMul || 1) : 0);
  },
  sacrificeAmount: function (u, f) { return Math.floor(u.maxHp * f.k); },
  // 거는 상태의 양 (저주 손길이면 지속 +n)
  statusAmount: function (u, f) { return (f.stat ? Math.floor((u[f.stat] || 0) * f.k) : f.n) + Trait.statusPlus(u, f.key); },

  // 효과가 맞힐 유닛
  targetsOf: function (st, ctx, f) {
    const side = ctx.owner.side, other = side === "ally" ? "enemy" : "ally";
    if (f.tpos) return Fx.targetsOf(st, ctx, Object.assign({}, f, { tpos: null })).filter(function (u) { return f.tpos.indexOf(u.pos) >= 0; }); // 대상 칸 조건 (돌격: 1열만 밀기)
    if (f.to === "self") return [ctx.owner];
    if (f.to === "allies") return BattleState.living(st, side);
    if (f.to === "foes") return BattleState.living(st, other);
    if (f.to === "foe12") return BattleState.living(st, other).filter(function (u) { return u.pos <= 2; }); // 지휘봉 (1열): 적 1·2열
    if (f.to === "others") return BattleState.living(st, side).filter(function (u) { return u !== ctx.owner; }); // 재가 되다: 다른 아군 전원
    if (f.to === "randomFoe") { const l = other === "ally" ? Combat.aimable(st) : BattleState.living(st, other); return l.length ? [Rng.pick(st.rng, l)] : []; } // 적이 고르면 묻힘은 빠진다
    if (f.to === "twin") { const p = Boss.partner(st, ctx.owner); return [p && p.hp > 0 ? p : ctx.owner]; } // 월식: 짝 성상 (홀로 남으면 자신)
    if (f.to === "behind" || f.to === "behindTarget") {
      const front = f.to === "behind" ? ctx.owner : ctx.targets[0];
      const b = front && BattleState.unitAt(st, front.side, front.pos + (front.size || 1));
      return b && b.hp > 0 ? [b] : [];
    }
    if (f.to === "sides") {
      const t = ctx.targets[0];
      return t ? [t.pos - 1, t.pos + 1].map(function (p) { return BattleState.unitAt(st, t.side, p); }).filter(function (x) { return x && x !== t; }) : [];
    }
    return ctx.targets;
  },

  // 효과 목록 실행. ctx = { owner: 쓰는 유닛, targets: [유닛], kills: 쓰러뜨린 수, noWait: 고르기 없이, card: 쓰는 카드 }
  // 고르는 효과에서 멈추면 false (st.pending에 남은 효과를 담는다). 끝까지 가면 true
  run: function (st, ctx, list) {
    ctx.queue = list.slice();
    return Fx.resume(st, ctx);
  },
  resume: function (st, ctx) {
    while (ctx.queue.length) {
      const f = ctx.queue.shift();
      if (st.over && f.op !== "ap") continue;
      if (!Pos.ok(ctx.owner, f)) continue; // 칸 조건
      if (Fx.one(st, ctx, f) === "wait") {
        st.pending.ctx = Fx.pack(ctx);
        st.phase = "choose";
        Events.emit(st, "choose", { kind: st.pending.kind, n: st.pending.n, options: st.pending.options });
        return false;
      }
    }
    if (ctx.card) GuestBond.after(st, ctx);
    return true;
  },
  // 멈춘 효과를 상태에 담기 (유닛 대신 uid로)
  pack: function (ctx) { return { owner: ctx.owner.uid, targets: ctx.targets.map(function (u) { return u.uid; }), kills: ctx.kills, moored: ctx.moored, queue: ctx.queue, card: !!ctx.card, single: !!ctx.single }; },
  unpack: function (st, p) {
    return { owner: BattleState.unitById(st, p.owner), targets: p.targets.map(function (id) { return BattleState.unitById(st, id); }), kills: p.kills, moored: p.moored, queue: p.queue,
      card: p.card ? st.playing : null, single: p.single };
  },
  one: function (st, ctx, f) {
    const owner = ctx.owner, tl = Fx.targetsOf(st, ctx, f);
    if (ctx.card && st.playing === ctx.card && !f.randomHits) Court.touch(st, tl);
    switch (f.op) {
      case "dmg":
        f = Trait4.fx(owner, Crowd.fx(owner, f)); // 쏟아지는 손 (4막 보스와 그 정수)
        if (f.randomHits) { // 채찍 광란: 타격마다 무작위 적
          for (let i = 0; i < f.randomHits; i++) Fx.one(st, ctx, Object.assign({}, f, { randomHits: 0, to: "randomFoe" }));
          if (GearFx3.extraHit(owner, f, ctx.card)) Fx.one(st, ctx, Object.assign({}, f, { randomHits: 0, to: "randomFoe", echo: GearFx3.extraHit(owner, f, ctx.card) })); // 한 발 더
          break;
        }
        st.byAim = !!ctx.card && !f.to && Combat.needsTarget(st, ctx.card); // 거신: 대상을 고른 공격은 고른 부위에 맞는다
        ctx.duelFull = Trait.duelFull(owner, tl[0]); // 결판: 일대일이 가득 찬 적이었나 (처치 조건)
        Trait.aura(st, owner); // 쇠약 (저주 직조사)
        Trait4.recount(st); // 모인 비밀 (4막 정수)
        GearFx4.recount(st); // 도금한 왕관
        GearFx.noteHand(st, owner); // 넘치는 손 (마녀의 지팡이)
        tl.forEach(function (t) {
          const had = Status.has(t, "shock"), pre0 = GearFx.before(st, t); // 도체: 맞기 전에 감전이 있었나, 장비: 맞기 전 모습
          Relic.ringNote(st, owner, t); // 맞물린 반지
          const more = GearFx3.extraHit(owner, f, ctx.card), hits = (f.hits || 1) + (more ? 1 : 0); // 한 발 더 (눈보라 활)
          for (let h = 0; h < hits; h++) { // 연타: 타격마다 따로 계산
            if (t.hp <= 0) break;
            const pre = h ? GearFx.before(st, t) : pre0;
            const wing = Trait5.wing(st, owner, t), hit = Fx.adjust(st, f, t);
            let n = Fx.calc(owner, t, wing ? Object.assign({}, hit, { wingPct: wing }) : hit, ctx.card);
            if (more && h === hits - 1) n = Math.floor(n * more);
            n = GearFx4.layer(ctx, owner, t, n); // 겹친 소매 (4막 고유 장비)
            if (h === 0) n += Trait3.body(ctx, owner, t, f) + Trait4.shedHit(ctx, owner, t, f); // 거신의 몸, 벗어 던진 방패
            if (h === 0 && ctx.single && !f.to && t.side !== owner.side) n = Status.boneGuard(st, t, n); // 뼈 하수인이 대신 맞는다
            if (h === 0 && ctx.single && !f.to && t.side !== owner.side && n > 0) n = Mon.gale(st, t, n); // 질풍 (망령 기병)
            if (ctx.single && !f.to && t.side !== owner.side && Status.mod(t, "singleIn")) n = Math.floor(n * Math.max(0, 1 + Status.mod(t, "singleIn") / 100)); // 연막
            if (ctx.card && owner.side === "ally") n = Court.share(st, t, n, f);
            const g = ctx.single && !f.to && t.side !== owner.side && n > 0 ? Mon.guardOf(st, t) : null; // 호위 (납골당 기사): 피해 일부를 대신 받는다
            if (g) { const part = Math.floor(n * Mon.guardRate(g)); n -= part; Events.emit(st, "guard", { unit: g.uid, target: t.uid, amount: part }); Combat.damage(st, owner, g, part, f.kind); }
            const bk = f.behind || (ctx.single && !f.to && t.side !== owner.side ? (Trait.get(owner).pierce || 0) + GearFx2.pierce(owner) : 0); // 관통 (창병·창병의 정수·기병의 창)
            const back = bk ? BattleState.unitAt(st, t.side, t.pos + (t.size || 1)) : null; // 관통: 맞기 전 바로 뒤 칸
            const low = t.hp <= t.maxHp / 2; // 피 냄새 (4막 정수)
            if (st.wearer && ctx.card && owner.side==="ally") n = Wearer.share(st,t,n);
            const lost = n > 0 ? Combat.damage(st, owner, t, n, f.kind, !!f.ignoreShield, f.shieldMul) : 0; // 철갑 볼트: 방어막 무시
            if (back && back.hp > 0 && back !== t) Combat.damage(st, owner, back, Math.floor(Fx.calc(owner, back, f, ctx.card) * bk), f.kind);
            if (t.hp <= 0 && t.side !== owner.side) { ctx.kills++; Trait.onKill(st, owner); } // 포식·허기
            Trait4.scent(st, ctx, lost, low);
            if (f.drain && lost > 0) Fx.heal(st, owner, Math.floor(lost * f.drain));
            if (f.drainTo === "lowest" && lost > 0) Fx.heal(st, Mon.lowest(BattleState.living(st, owner.side)), Math.floor(lost * (f.drainToK || 1))); // 생명 흡수
            if (n > 0) Relic.onCardHit(st, ctx, owner, t); // 사냥개의 목줄
            GearFx5.hit(st, ctx, t);
            GearFx.onHit(st, owner, t, n, pre, f, lost); // 남은 힘·깨뜨림·전류·독가시
            Status.counter(st, owner, t); // 반격 (타격마다)
          }
          Trait.afterHit(st, owner, t, f, had); // 대전·도체
          GearFx.afterTarget(st, owner, t, ctx.card, pre0); // 짓누름·얼음 꽃
        });
        Trait.duelStep(owner, tl); // 일대일 (결투사)
        st.byAim = false;
        break;
      case "maxHp": // 수의 감기: 이번 전투 최대 체력 +n (체력도 n)
        tl.forEach(function (t) { if (t.hp > 0) { t.maxHp += f.n; t.hp += f.n; Events.emit(st, "max_hp", { unit: t.uid, amount: f.n, left: t.hp }); } });
        break;
      case "seizeBuffs": // 몰수: 대상의 버프를 모두 빼앗아 쓰는 유닛이 갖는다 (남은 턴 그대로, 기절 내성 제외)
        tl.forEach(function (t) {
          Status.list(t).filter(function (s) { return s.data.type === "buff" && s.key !== "stunGuard"; }).forEach(function (s) {
            Status.remove(st, t, s.key);
            Events.emit(st, "seize", { unit: owner.uid, from: t.uid, key: s.key, value: s.value });
            Status.apply(st, owner, s.key, s.value);
          });
        });
        break;
      case "breakShield":
        tl.forEach(function (t) {
          if (t.hp > 0 && t.shield > 0) { Events.emit(st, "shield", { unit: t.uid, amount: -t.shield, value: 0, broken: true }); t.shield = 0; }
        });
        break;
      case "shield":
        tl.forEach(function (t) {
          if (t.hp <= 0) return;
          const n = Fx.calc(owner, t, Fx.adjust(st, f, t), ctx.card), share = Trait.get(owner).shareShield; // 나눠 막기 (방패 기사): 다른 아군에게 주면 자신도 절반
          Combat.gainShield(st, t, n);
          Trait5.wax(st, ctx, tl, n);
          if (share && ctx.card && GAME_CARDS[ctx.card.id].target === "ally" && !f.to && t !== owner && t.side === owner.side && owner.hp > 0) Combat.gainShield(st, owner, Math.floor(n * share));
        });
        break;
      case "heal":
        tl.forEach(function (t) {
          if (t.hp <= 0) return;
          const n = Fx.healIn(t, Fx.calc(owner, t, f, ctx.card)), got = Fx.heal(st, t, n, true), lost = st.siphoned || 0; // lost = 사혈로 빼앗긴 양
          GearFx2.onHeal(st, owner, t); // 대주교의 홀: 축성
          Relic.onHealCard(st, owner, t, got); // 수혈 바늘 (유물)
          const o = Trait.get(owner).overflow && n - lost > got ? Mon.lowest(BattleState.living(st, owner.side).filter(function (u) { return u !== t; })) : null; // 넘치는 은혜
          if (o) { Events.emit(st, "overflow", { unit: owner.uid, target: o.uid }); Fx.heal(st, o, n - lost - got); }
        });
        break;
      case "sacrifice": {
        const n = Math.max(0, Math.min(owner.hp - (owner.side === "enemy" ? 1 : 0), Fx.sacrificeAmount(owner, f))); // 몬스터의 희생은 체력 1을 남긴다 (자기 채찍)
        owner.hp -= n;
        Events.emit(st, "sacrifice", { unit: owner.uid, amount: n, left: owner.hp });
        Trait.afterSacrifice(st, owner, n); // 늦은 참회의 누적, 대가 (늦은 혼서)
        if (n > 0) { GearFx.onSacrifice(st, owner); Relic.onSacrifice(st, owner, n); } // 뼈를 깎는 (장비), 피 묻은 그릇 (유물)
        break;
      }
      case "ap": Fx.addAp(st, f.n); break;
      case "onKill": if (ctx.kills > 0 && (!f.duelMax || ctx.duelFull)) ctx.queue = f.fx.concat(ctx.queue); break;
      case "draw": {
        const got = Piles.draw(st, f.n);
        const sk = f.apPerSkill ? got.filter(function (c) { return GAME_CARDS[c.id].type === "skill"; }).length : 0; // 급보: 뽑은 스킬 1장당 행동력
        if (sk) Fx.one(st, ctx, { op: "ap", n: sk * f.apPerSkill });
        break;
      }
      case "drawIf": if (st.hand.length <= f.max) Piles.draw(st, f.n); break;
      case "handDebt": st.handDebt = (st.handDebt || 0) + f.n; Events.emit(st, "hand_debt", { n: st.handDebt }); break;
      case "swapOwner": if (tl[0] && tl[0] !== owner) Pos.swap(st, owner, tl[0]); break;
      case "stealBuff": tl.forEach(function (t) { const b = Status.list(t).filter(function (s) { return s.data.type === "buff"; }).sort(function (a, b) { return b.value - a.value; })[0]; if (b) Status.remove(st, t, b.key); }); break;
      case "food": {
        const before = st.food || 0;
        st.food = Math.max(0, before + f.n);
        Events.emit(st, "food", { from: before, to: st.food });
        break;
      }
      case "discard": {
        const n = Math.min(f.n, st.hand.length);
        if (!n) break;
        if (f.random || ctx.noWait) {
          const out = [];
          for (let i = 0; i < n; i++) { const c = Rng.pick(st.rng, st.hand); out.push(c); Piles.discardCard(st, c); }
          if (f.apHalf) Fx.distill(st, out, f.apHalf, true);
          break;
        }
        st.pending = { kind: "discard", n: n, options: st.hand.map(function (c) { return c.uid; }), apHalf: f.apHalf || 0 };
        return "wait";
      }
      case "search": {
        const opts = st.deck.filter(function (c) { return Piles.match(c, f.filter); });
        if (!opts.length || st.hand.length >= GAME_RULES.handMax || ctx.noWait) break;
        st.pending = { kind: "search", n: 1, options: opts.map(function (c) { return c.uid; }) };
        return "wait";
      }
      case "makeTemp": Piles.makeTemp(st, owner, f.id, f.n || 1); break;
      case "nextCut": st.nextCut = (st.nextCut || 0) + f.n; Events.emit(st, "next_cut", { unit: owner.uid, n: st.nextCut }); break; // 기회 포착
      case "pickFree": { // 명령: 대상 대원의 손패 1장을 이번 턴 비용 0으로
        const t = tl[0], opts = t ? st.hand.filter(function (c) { return c.owner === t.uid && !c.free && Combat.cost(st, c) > 0; }) : [];
        if (!opts.length || ctx.noWait) break;
        st.pending = { kind: "free", n: 1, options: opts.map(function (c) { return c.uid; }) };
        return "wait";
      }
      case "retainPick": case "copyCard": { // 책갈피: 보존할 카드, 필사: 베낄 카드 (손패에서 고른다)
        const opts = st.hand.filter(function (c) { return f.op === "copyCard" || !(c.retain || GAME_CARDS[c.id].retain); });
        if (!opts.length || ctx.noWait || (f.op === "copyCard" && st.hand.length >= GAME_RULES.handMax)) break;
        const n = f.n || 1;
        st.pending = { kind: f.op === "copyCard" ? "copy" : "retain", n, options: opts.map(c => c.uid) };
        if (f.op === "retainPick") {
          const extra = Math.min(Trait.keepLeft(st), Math.max(0, opts.length - n));
          st.pending.upTo = true;
          st.pending.record = extra;
          st.pending.n += extra;
        }
        return "wait";
      }
      case "copyDebuffs": { // 고통 잇기: 첫 적의 디버프를 같은 값으로 둘째 적에게
        const from = tl[0], to = tl[1];
        if (from && to) Status.movable(from).forEach(function (k) { Status.apply(st, to, k, from.status[k], owner); });
        break;
      }
      case "duel": if (tl[0]) Trait.duelMark(st, owner, tl[0]); break; // 겨누기
      case "duelDraw": if (tl[0] && owner.duelT === tl[0].uid) Piles.draw(st, f.n); break; // 찌르고 빠지기
      case "noDefense": owner.noDefense = true; Events.emit(st, "no_defense", { unit: owner.uid }); break; // 응축
      case "starNow": Trait.starNow(st, owner); break; // 별자리 읽기
      case "apFill": if (st.ap < st.apMax) Fx.addAp(st, st.apMax - st.ap); break; // 마지막 명령
      case "foresee": { // 예지: 덱 위 n장 (덱이 비었으면 버림 더미를 섞어 덱으로)
        if (!st.deck.length && st.discard.length) { st.deck = Rng.shuffle(st.rng, st.discard); st.discard = []; Events.emit(st, "shuffle", { count: st.deck.length }); Relic.onShuffle(st); }
        const opts = st.deck.slice(-f.n).reverse();
        if (!opts.length || ctx.noWait || st.hand.length >= GAME_RULES.handMax) break;
        st.pending = { kind: "foresee", n: 1, options: opts.map(function (c) { return c.uid; }) };
        return "wait";
      }
      case "reroll": if (tl[0]) Combat.reroll(st, tl[0]); break; // 운명 비틀기
      case "fromDiscard": { // 되감기·모래 뒤집기
        const turn = st.turnUids || [], opts = st.discard.filter(function (c) { return !f.thisTurn || turn.indexOf(c.uid) >= 0; });
        const n = Math.min(f.n, GAME_RULES.handMax - st.hand.length);
        if (!opts.length || n <= 0 || ctx.noWait) break;
        st.pending = { kind: "back", n: n, options: opts.map(function (c) { return c.uid; }) };
        return "wait";
      }
      case "takeDebuffs": tl.forEach(function (t) { if (t !== owner) { if (f.n === 1) Status.moveOne(st, t, owner); else Status.moveAll(st, t, owner); } }); break; // 짐을 지다, 가마 메기 (1종)
      case "burnDebuffs": { // 혼서 태우기: 내 디버프를 모두 지우고 1종당 행동력
        const n = Status.movable(owner).length;
        Status.movable(owner).forEach(function (k) { Status.remove(st, owner, k); });
        if (n) Fx.addAp(st, n * f.ap);
        break;
      }
      case "apTurns": Fx.addAp(st, Math.min(f.max, Math.max(0, st.turn - 1) * f.per)); break; // 마지막 눈금: 지난 아군 턴 수 × per
      case "searchTop": { // 지도 그리기: 덱에서 비용이 가장 높은 카드 (같으면 덱 위쪽)
        if (!st.deck.length || st.hand.length >= GAME_RULES.handMax) break;
        const c = st.deck.reduce(function (b, x) { return GAME_CARDS[x.id].cost > GAME_CARDS[b.id].cost ? x : b; }, st.deck[st.deck.length - 1]);
        c.cut = { n: f.cut, turn: st.turn };
        Piles.toHand(st, st.deck, c.uid);
        break;
      }
      case "pushPull": { // 줄자 던지기: 밀기·당기기 중 고른다 (고르기 없이 쓰면 밀기)
        const t = tl.find(function (u) { return u.hp > 0; });
        if (!t) break;
        if (ctx.preview) break; // 방향을 고르기 전에는 공통 피해만 예고
        if (ctx.noWait) { Fx.one(st, ctx, { op: "push", n: f.n }); break; }
        st.pending = { kind: "dir", n: 1, dirN: f.n, options: ["push", "pull"], to: t.uid };
        return "wait";
      }
      case "makeTempRandom": Piles.makeTemp(st, owner, Rng.pick(st.rng, f.ids), 1); break; // 물약 조제
      case "makeTempPick": { // 물약 조제 (강화 ①): n장을 만들어 보여 주고 1장만 남긴다
        const before = st.hand.length, ids = Rng.shuffle(st.rng, f.ids.slice()).slice(0, f.n || 2);
        ids.forEach(function (id) { Piles.makeTemp(st, owner, id, 1); });
        const made = st.hand.slice(before);
        if (made.length < 2 || ctx.noWait) { made.slice(1).forEach(function (c) { st.hand.splice(st.hand.indexOf(c), 1); }); break; }
        st.pending = { kind: "brew", n: 1, options: made.map(function (c) { return c.uid; }) };
        return "wait";
      }
      case "nextBuff": tl.forEach(function (t) { Trait.nextBuff(st, owner, t, f.type, f.pct); }); break; // 날 갈기·갑옷 손질
      case "endTurn": st.endAfter = true; break; // 명상: 카드가 끝나면 아군 턴을 끝낸다 (Piles.finishPlay)
      case "gold": st.gold = (st.gold || 0) + f.n; Events.emit(st, "gold", { unit: owner.uid, gain: f.n, total: st.gold }); break; // 금화 뿌리기·동전 주머니
      case "reserve":
        st.reserve = (st.reserve || 0) + f.n;
        Events.emit(st, "reserve", { gain: f.n, total: st.reserve });
        break;
      case "status": tl.forEach(function (t) {
        if (f.ifHas && (t.status[f.ifHas.key] || 0) < f.ifHas.n) return; // 덮치기 (3막): 대상에게 그 상태가 n 이상일 때만
        if (f.max && (t.status[f.key] || 0) >= f.max) return; // 얼음 인장 (3막): 여기까지만
        const got = Status.apply(st, t, f.key, f.max ? Math.min(f.n, f.max - (t.status[f.key] || 0)) : Fx.statusAmount(owner, f) + (f.plusHas && Status.has(t, f.plusHas) ? 1 : 0), owner); // 한파 (3막): 이미 걸려 있으면 +1
        if (got && f.key === "bled") t.bledBy = owner.uid; // 사혈 (4막): 건 적이 가로챈다
      }); break;
      case "lakeTwice": owner.lake = Object.assign({ hist: [], nums: [], got: [], played: 0 }, owner.lake, { twice: true }); break; // 깊은 비침 (거울 호수의 여인)
      case "lakeTwo": break; // 2페이즈: 숫자 두 개 (글만, 값은 페이즈의 twoNums)
      case "breakShell": tl.forEach(function (t) { if (t.hp > 0 && Status.has(t, "iceShell")) Status.remove(st, t, "iceShell"); }); break; // 내려찍기 (거신의 정수)
      case "nextAtkCut": st.nextAtkCut = (st.nextAtkCut || 0) + f.n; Events.emit(st, "next_cut", { unit: owner.uid, n: st.nextAtkCut, attack: true }); break; // 흰 발자국
      case "echoMark": if (f.relic) Relic.emit(st, f.relic); else Trait.fire(st, owner, "thirdEcho"); break; // 비침
      case "echoNext": owner.echoNext = true; break;
      case "debt": Trait3.addDebt(st, owner, f); break; // 계약의 정수
      case "settle": {
        const l = (st.debts || []).map(function (x) { return x.id; });
        if (l.length <= 1 || ctx.noWait) { if (l.length) Trait3.settle(st, l[0]); break; }
        st.pending = { kind: "debt", n: 1, options: l };
        return "wait";
      }
      case "drainFreeze": Trait3.drainFreeze(st, owner, tl, f); break; // 얼음 삼키기 (삼킨 얼음의 정수)
      case "pactHurry": Pact.hurry(st, owner); break; // 작은 글씨 (서리 계약자)
      case "pactRaise": break; // 2페이즈: 새 거래 1.5배 (글만, 값은 페이즈의 dealMul)
      case "partsHeal": Colossus.heal(st, owner, f.n); break; // 거신 (3막 보스)
      case "partsRefreeze": Colossus.refreeze(st, owner, f.n); break;
      case "courtOrder": CourtElite.order(st, owner); break;
      case "soot": Court.addSoot(st, f.n); break;
      case "courtTax": st.courtTax = Math.max(st.courtTax || 0, f.n); Court.note(st, owner, "tax", f.n); break;
      case "hasten": tl.forEach(function (t) { Host.hasten(st, t, f.n, "offer"); }); break; // 살 베어 바치기 (4막)
      case "callIn": Crown.callIn(st, owner, f.key, f.max); break; // 왕의 대역 (4막 보스)
      case "riteStop": Rite.stop(st, owner); break; // 대관식의 사제
      case "clench": Crowd.clench(st, owner, f.k); break; // 한 몸이 된 군중
      case "hurry": tl.forEach(function (t) { Trait4.hurry(st, t, f.n, f.rage); }); break; // 대원의 깃듦 (4막 정수)
      case "flipMask": if (owner.wild !== undefined) owner.wild = !owner.wild; break; // 얼굴 뒤집기
      case "crownTo": if (tl[0]) Trait4.crown(st, tl[0], owner); break; // 왕관 씌우기
      case "hushAp": Trait4.hushAp(st, f); break; // 비밀 낭독 (비밀의 정수)
      case "hush": BattleState.living(st, "ally").forEach(function (t) { Status.remove(st, t, "whisper"); }); break; // 비밀 낭독 (4막): 속삭임이 모두 사라진다
      case "mend": tl.forEach(function (t) { Fx.heal(st, t, Math.floor(t.maxHp * f.k)); }); break; // 붕대 감기 (4막): 대상 최대 체력의 k
      case "inhale": Frost.inhale(st, owner, tl, f); break; // 들이마시기 (3막)
      case "cleanse":
      case "cure":
        tl.forEach(function (t) {
          const before = Trait.debuffSum(t), frozen = Status.has(t, "freeze");
          if (f.op === "cleanse") Status.cleanse(st, t);
          else Status.cure(st, t, f.keys ? Fx.longestOf(t, f.keys) : f.key === "longest" ? Status.longest(t) : f.key);
          if (ctx.card && owner.side === "ally") Relic.onCure(st, t, before, frozen);
          Trait.embalm(st, owner, t, before);
        });
        break;
      case "killDraw":
        if (owner.killsTurn > 0) Piles.draw(st, f.n);
        else owner.killDraw = (owner.killDraw || 0) + f.n;
        break;
      case "lock": owner.locked = true; Events.emit(st, "lock", { unit: owner.uid }); break;
      case "transferDebuff": {
        const from = tl[0], to = tl[1];
        if (!from || !to) break;
        const opts = Status.movable(from);
        if (opts.length <= 1 || ctx.noWait) { Status.transfer(st, from, to, opts[0] || null); break; }
        st.pending = { kind: "status", n: 1, options: opts, from: from.uid, to: to.uid };
        return "wait";
      }
      case "multStatus": tl.forEach(function (t) { const v = t.status[f.key] || 0; if (v > 0 && t.hp > 0) Status.apply(st, t, f.key, Math.min(v * (f.mul - 1), f.cap ?? Infinity), owner); }); break; // 맹독·낙뢰
      case "costCut": owner.costCut = Object.assign({}, owner.costCut); owner.costCut[f.id] = (owner.costCut[f.id] || 0) + f.n; Events.emit(st, "cost_cut", { unit: owner.uid, id: f.id, n: owner.costCut[f.id] }); break; // 흔들기
      case "reduce": tl.forEach(function (t) { const b = Trait.debuffSum(t); Status.reduce(st, t, f.key, f.n); Trait.embalm(st, owner, t, b); }); break;
      case "push":
      case "pull": tl.forEach(function (t) {
        const pull = f.op === "pull", extra = pull && t.side !== owner.side ? GearFx.get(owner).pullPlus || 0 : 0;
        const moved = !GearFx.rooted(owner, t) && Pos.shift(st, t, pull ? -1 : 1, (f.n || 1) + extra);
        if (t.hp > 0) GuestBond.move(st, ctx, t, moved);
        if (!moved) return;
        ctx.shifted = true;
        Fx.pushHit(st, owner, t);
        if (pull) GearFx.onPull(st, owner, t);
        Relic.onMove(st, owner, t);
      }); break;
      case "swap": Pos.swap(st, tl[0], tl[1]); break;
      case "revive": Mon.revive(st, owner, f.k); break;
      case "gimmick": Boss.set(st, owner, f.key, Math.min(f.max || Infinity, f.set !== undefined ? f.set : Boss.get(owner, f.key) + (f.add || 0))); break;
      case "sins": Boss.sins(st, owner, f.n, f.where); break; // 죄목 (이단 재판장)
      case "alone": Boss.alone(st, owner); break; // 홀로 남음 (해와 달의 성상)
      case "transferCurse": Mon.transferCurse(st, owner, tl[0]); break;
      case "summon": if (Mon.summon(st, owner, f.key) && f.countAs) { owner.used = owner.used || {}; owner.used[f.countAs] = (owner.used[f.countAs] || 0) + 1; } break; // countAs: 그 행동의 횟수에 넣는다 (마지막 악장의 성가대)
      case "stepBack": Pos.shift(st, owner, 1, 1); break; // 물러서기: 뒤 칸과 자리 교환
      case "insert": Mon.insert(st, owner, f.key, f.at); break;
      case "openCoffins": Mon.openAll(st, owner); break;
      case "toFront": Pos.toFront(st, owner); break;
      case "toBack": Mon.toBack(st, owner); break; // 선회
      case "drawIfIn": if (tl.indexOf(owner) >= 0) Piles.draw(st, f.n); break; // 박자 바꾸기
      case "finale": owner.finale = true; Events.emit(st, "finale", { unit: owner.uid }); break; // 마지막 악장
      case "courtBreak":
        for (const t of tl) Court.reduce(st, owner, t, f.n);
        break;
      case "burnPick":
      case "exilePick": { // 죄목 기록: 손패 n장을 골라 제외
        if (!st.hand.length || ctx.noWait) break;
        st.pending = { kind: f.op === "burnPick" ? "burn" : "exile", by: owner.uid, n: f.n, options: st.hand.map(function (c) { return c.uid; }) };
        return "wait";
      }
      case "fromExile": { // 장부 덮기: 제외 더미의 카드 1장(일회용 제외)을 손패로, 이번 턴 비용 0
        const opts = st.exile.filter(function (c) { return !GAME_CARDS[c.id].once && BattleState.unitById(st, c.owner) && BattleState.unitById(st, c.owner).hp > 0; });
        if (!opts.length || ctx.noWait || st.hand.length >= GAME_RULES.handMax) break;
        st.pending = { kind: "unexile", normalCost: f.normalCost, n: 1, options: opts.map(function (c) { return c.uid; }) };
        return "wait";
      }
      case "wheel": { const L = BattleState.living(st, owner.side); if (L[L.length - 1] === owner) Pos.toFront(st, owner); else Mon.toBack(st, owner); break; } // 선회 (질풍의 정수)
      case "relicHold": owner.relicHold = true; Events.emit(st, "relic_hold", { unit: owner.uid }); break; // 성물함 세우기 (성물함의 정수)
      case "markGrave": Boss.markGrave(st, owner); break;
      case "veil": Boss.addVeil(st, owner, f.n, f.max); break;
      case "extraVow": Vow.extra(st, owner); break;
      case "toll": Trait.setToll(st, owner, f.set !== undefined ? f.set : (owner.toll || 0) + (f.add || 0)); break;
      case "moveGrave": if (tl[0]) Trait.markGrave(st, owner, tl[0].pos); break;
      case "breakBone": Status.breakBone(st, owner, 0); break;
      case "reviveAll": while (Mon.revive(st, owner, f.k)); break;
      case "endVows": Boss.endVows(st, owner); break;
      case "explodeSummon": Mon.explode(st, owner); break;
      case "killSummons": Mon.killSummons(st, owner); break;
      case "retainHand": st.hand.forEach(function (c) { c.retain = true; }); Events.emit(st, "retain", { count: st.hand.length }); break;
    }
    return null;
  },
  // 쇠사슬 (쇠사슬 간수의 정수): 이 대원이 적을 밀거나 당기면 그 적에게 물리 ATK×k
  pushHit: function (st, owner, t) {
    const k = Trait.get(owner).pushHit;
    if (!k || t.side === owner.side || t.hp <= 0) return;
    Combat.damage(st, owner, t, Fx.calc(owner, t, { op: "dmg", kind: "phys", stat: "atk", k: k }), "phys");
    if (t.hp <= 0) Trait.onKill(st, owner);
  },
  // 행동력 +n (최대 100)
  addAp: function (st, n) {
    const before = st.ap;
    st.ap = Math.min(st.apMax, st.ap + n);
    Events.emit(st, "ap", { from: before, to: st.ap, gain: n, fx: true });
  },
  // 증류: 버린 카드 비용의 절반만큼 행동력 (최대 max). costs = 버리기 전에 잰 비용이면 numbers, 카드면 다시 잰다
  distill: function (st, cards, max, measured) {
    const sum = cards.reduce(function (n, c) { return n + (typeof c === "number" ? c : Combat.cost(st, c)); }, 0);
    const n = Math.min(max, Math.floor(sum / 2));
    if (n > 0) Fx.addAp(st, n);
  },
  // 적힌 디버프 중 가장 오래 남은 것 (나눠 먹기)
  longestOf: function (t, keys) {
    return keys.filter(function (k) { return Status.has(t, k); }).sort(function (a, b) { return t.status[b] - t.status[a]; })[0] || null;
  },
  // 받는 회복 % (피의 갈망: 체력이 낮으면 +%)
  healIn: function (u, n) { const p = Trait.healIn(u) + GearFx.healIn(u) + ((u.mods && u.mods.healIn) || 0); return p ? Math.floor(n * Math.max(0, 1 + p / 100)) : n; }, // 마른 상처 (각인)
  // 회복: 최대 체력까지. 쓰러진 유닛은 회복하지 않는다. scaled = 받는 회복 %를 이미 넣은 양
  heal: function (st, u, n, scaled) {
    if (!u || u.hp <= 0 || n <= 0) return 0;
    if (!scaled) n = Fx.healIn(u, n);
    st.siphoned = Host.siphon(st, u, n); // 사혈 (4막): 절반을 빼앗긴다
    n -= st.siphoned;
    const got = Math.min(n, u.maxHp - u.hp);
    u.hp += got;
    Lake.note(st, u, "guard", got);
    Events.emit(st, "heal", { unit: u.uid, amount: got, left: u.hp });
    GuestBond.weave(st, u, n);
    if (n > got) Relic.onOverheal(st, u, n - got); // 묘지기의 등잔
    return got;
  },
  // 카드를 쓸 수 없게 하는 효과 (희생: 남은 체력이 희생량 이하)
  blocker: function (owner, list, st) {
    for (let i = 0; i < list.length; i++) {
      if (list[i].op === "sacrifice" && owner.hp <= Fx.sacrificeAmount(owner, list[i])) return TEXT.battle.noHp;
      if (list[i].op === "breakBone" && !Status.has(owner, "boneMinion")) return TEXT.battle.noBone;
      if (list[i].op === "status" && list[i].key === "frost" && st && Status.partyHas(st, "frost")) return TEXT.battle.noFrost; // 입김 뺏기 (3막 정수)
      if (list[i].op === "food" && list[i].n < 0 && st && (st.food || 0) < -list[i].n) return TEXT.battle.noFood; // 푸짐한 스튜
      if (list[i].op === "gold" && list[i].n < 0 && st && (st.purse || 0) + (st.gold || 0) < -list[i].n) return TEXT.battle.noGold; // 금화 뿌리기 (런 골드 + 이 전투에서 얻은 골드)
    }
    return null;
  },
};
