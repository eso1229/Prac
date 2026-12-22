// 이벤트방 (content/events*.md 를 옮긴 것). 선택은 간단한 규칙으로 고른다. 게임 코드가 아니다.
// 이벤트 전용 정수는 시뮬레이터에 없어 같은 등급의 공용 정수로 대신한다.
// 시리즈의 특별 적(등불 잃은 혼주, 측량사의 망령)은 그 막의 3마리 조합 전투로 대신한다.
'use strict';
const { R, COMMON_BY_GRADE, ESS_BY_MONSTER, ESS } = require('./data');
const RUN = require('./run');
const { gainEss, gainEquip, addMark, dropMark, CURSES, battle, retrait, pickW, equipItem, upgradeItem, tryRemove, pickEss } = RUN;

const alive = S => S.party.filter(m => m.alive);
const pick = (S, l) => l[Math.floor(S.rng() * l.length)];
const avgHp = S => { const a = alive(S); return a.reduce((s, m) => s + m.hp / m.maxhp, 0) / a.length; };
const dmg = (m, n) => { m.hp = Math.max(1, m.hp - Math.floor(n)); };
const healAll = (S, k) => { for (const m of alive(S)) m.hp = Math.min(m.maxhp, m.hp + Math.floor(m.maxhp * k)); };
const foodNeed = S => alive(S).length * 4; // 남겨 둘 식량 기준
function commonOf(S, g) { const l = COMMON_BY_GRADE[Math.min(3, g)]; gainEss(S, pick(S, l)); }
function monsterEss(S) { // 이번 막 몬스터 고유 정수
  if (S.act === 1) gainEss(S, pick(S, ['gravekeeper', 'rotflesh', 'hunger', 'crusher', 'firearrow', 'grudge', 'scripture', 'cursedsoil']));
  else gainEss(S, pick(S, ['escortE', 'heapE', 'spearE', 'zealotE', 'choirE', 'xbowE', 'embalmE', 'inquisE']));
}
function allEss(S) { const out = []; for (const m of alive(S)) for (const e of m.ess) out.push([m, e]); return out; }
function essUp(S, m, sure) { // 장착 정수 1개 강화 (60%, 실패의 30%는 저주 2전투)
  const l = (m ? [m] : alive(S)).flatMap(x => x.ess.filter(e => !e.mon && e.lv < 3).map(e => [x, e])); if (!l.length) return false; // 몬스터 정수는 강화하지 않는다
  const [x, e] = pick(S, l);
  if (sure || S.rng() < 0.6) { e.lv++; S.log.evUp = (S.log.evUp || 0) + 1; } else if (S.rng() < 0.3) addMark(x, 'dryWound', 2);
  return true;
}
function gearUp(S) {
  const l = alive(S).flatMap(m => Object.values(m.gear).filter(it => it.lv < 3).map(it => [m, it])).sort((a, b) => b[1].g - a[1].g); if (!l.length) return false;
  const [m, it] = l[0]; if (S.rng() < 0.6) upgradeItem(m, it); else if (S.rng() < 0.3) addMark(m, 'dryWound', 2); return true;
}
function loseEss(S) { // 무작위 정수 1개를 잃는다 (신전 제거와 같다). 잃은 등급을 돌려준다
  const l = allEss(S); if (!l.length) return -1; const [m, e] = pick(S, l);
  m.ess.splice(m.ess.indexOf(e), 1); const t = ESS[e.key].trait; if (t.hp || t.hpPct) { m.maxhp -= t.hp || m.hpPctV || 0; m.hp = Math.max(1, Math.min(m.hp, m.maxhp)); }
  retrait(m); return ESS[e.key].g;
}
function curses(m) { return m.marks.filter(x => CURSES.has(x.k)); }
function fightEv(S, keys, three) { return battle(S, 'battle', keys || null) ; }

// ───── 공통 12 (events-common.md) ─────
const COMMON = {
  forge(S) { if (!essUp(S)) gearUp(S); return true; },
  // 정수 제거 이벤트 3종 (2026-12-20 개편 2단계)
  pyre(S) { // 식지 않은 화장로: 정수 1개 태우기(+그 대원 회복 20%), [골드 40] 2개
    const m = tryRemove(S, 0); if (m) { m.hp = Math.min(m.maxhp, m.hp + Math.floor(m.maxhp * 0.2)); if (S.gold >= 100) { const m2 = tryRemove(S, () => 40); } } return true;
  },
  well(S) { S.food += 3; return true; }, // 망각의 우물: 대원 1명의 정수를 모두 버리는 선택은 AI가 쓰지 않는다 → 물을 긷는다
  hunter(S) { // 이종족 정수 사냥꾼: 보유 정수 팔기 / [골드 90] 이번 막 몬스터 정수 3개 중 1개 사기
    const inv = S.essInv || [];
    if (inv.length) { const k = inv.sort((a, b) => ESS[a].g - ESS[b].g).shift(); S.gold += [20, 36, 60, 100][ESS[k].g]; return true; }
    if (S.gold >= 150) {
      const l = (S.act === 1 ? ['gravekeeper', 'rotflesh', 'hunger', 'crusher', 'firearrow', 'grudge', 'scripture', 'cursedsoil'] : ['escortE', 'heapE', 'spearE', 'zealotE', 'choirE', 'xbowE', 'embalmE', 'inquisE']).filter(k => RUN.canGet(S, k));
      const c = []; for (let i = 0; i < 20 && c.length < 3 && l.length; i++) { const k = pick(S, l); if (!c.includes(k)) c.push(k); }
      if (c.length) { S.gold -= 90; pickEss(S, c); }
    }
    return true;
  },
  altar(S) {
    const m = alive(S).filter(x => x.ess.some(e => !e.mon && e.lv < 3) && x.maxhp > 80).sort((a, b) => b.hp - a.hp)[0];
    if (m) { m.maxhp -= 10; m.hp = Math.min(m.hp, m.maxhp); essUp(S, m, true); addMark(m, 'sharp', 3); }
    else if (S.gold >= 120) { S.gold -= 60; addMark(pick(S, alive(S)), 'steel', 3); }
    return true;
  },
  trader(S) {
    if (allEss(S).length < 3) return true;
    const g = loseEss(S); if (g < 0) return true; commonOf(S, Math.min(3, g + 1)); S.gold += g === 3 ? 120 : 40; return true;
  },
  arena(S) {
    if (avgHp(S) < 0.7) return true;
    if (!fightEv(S)) return false;
    if (avgHp(S) < 0.55) { S.gold += 40; return true; }
    const prev = S.allThree; S.allThree = true; const ok = fightEv(S); S.allThree = prev; if (!ok) return false;
    monsterEss(S); S.gold += 60; if (alive(S).every(m => m.hp >= m.maxhp * 0.5)) commonOf(S, 1); return true;
  },
  chapel(S) {
    if (avgHp(S) < 0.7) { healAll(S, 0.15); return true; }
    const m = pick(S, alive(S)); const r = S.rng();
    if (r < 0.5) gainEquip(S, pickW(S.rng, [[0, 50], [1, 32], [2, 14], [3, 4]])); else if (r < 0.8) S.gold += 60; else { dmg(m, m.maxhp * 0.2); addMark(m, 'plague', 3); }
    return true;
  },
  pilgrims(S) {
    if (S.food >= foodNeed(S) + 3) { S.food -= 3; addMark(pick(S, alive(S)), 'clear', 'act'); S.town = { ...(S.town || {}), hireDisc: 0.3 }; }
    else addMark(pick(S, alive(S)), 'hunger', 3);
    return true;
  },
  armory(S) {
    const n = S.food >= foodNeed(S) + 2 ? 3 : 1; if (n === 3) S.food -= 2;
    for (let i = 0; i < n; i++) gainEquip(S, pickW(S.rng, [[0, 50], [1, 32], [2, 14], [3, 4]]));
    return true;
  },
  mirror(S) {
    const m = pick(S, alive(S));
    if (m.hp > m.maxhp * 0.4) { dmg(m, m.maxhp * 0.2); addMark(m, 'blur', 2); } else { addMark(m, 'frail', 'act'); addMark(m, 'sharp', 'act'); }
    return true;
  },
  echo(S) { return true; }, // 보유(미장착) 정수가 시뮬레이터에 없다 → 떠난다
  relics(S) {
    if (alive(S).length < 3 && S.act >= 1) S.town = { ...(S.town || {}), brother: true };
    else { S.gold += 50; commonOf(S, S.rng() < 0.6 ? 0 : 1); }
    return true;
  },
  pit(S) {
    if (S.food >= foodNeed(S) + 3) S.food -= 3;
    else if (alive(S).length >= 2) { const m = alive(S).sort((a, b) => b.maxhp - a.maxhp)[0]; addMark(m, 'plague', 'act'); m.maxhp -= 5; m.hp = Math.min(m.hp, m.maxhp); }
    else for (const m of alive(S)) addMark(m, 'plague', 3);
    return true;
  },
  gambler(S) { if (S.gold >= 100) { S.gold -= 50; if (S.rng() < 0.5) S.gold += 200; } return true; },
  // 2차 점검 (2026-12-20): 강화 2 · 제거 1 · 식량 손실 3
  jeweler(S) { // 떠돌이 세공사: [골드 50] 강화 확정 / 무료 60% (실패해도 저주 없음)
    if (S.gold >= 110) { if (essUp(S, null, true)) S.gold -= 50; return true; }
    const l = alive(S).flatMap(x => x.ess.filter(e => !e.mon && e.lv < 3)); if (l.length && S.rng() < 0.6) { pick(S, l).lv++; S.log.evUp = (S.log.evUp || 0) + 1; } return true;
  },
  vigil(S) { // 밤샘 수련: [식량 3] 강화 확정 / 몰아친다: 대원 1명 피해 HP×0.25 → 그 대원 정수 2개 강화 시도
    const can = alive(S).filter(x => x.ess.some(e => !e.mon && e.lv < 3)); if (!can.length) return true;
    if (S.food >= foodNeed(S) + 3) { S.food -= 3; essUp(S, null, true); return true; }
    const m = can.sort((a, b) => b.hp / b.maxhp - a.hp / a.maxhp)[0]; if (m.hp < m.maxhp * 0.6) return true;
    dmg(m, m.maxhp * 0.25); essUp(S, m); essUp(S, m); return true;
  },
  penance(S) { // 참회의 채찍: 대원 1명 피해 HP×0.15 → 그 대원 정수 1개 제거 + 강철 피부 3전투
    const m = tryRemove(S, 0); if (m) { dmg(m, m.maxhp * 0.15); addMark(m, 'steel', 3); } return true;
  },
  rats(S) { // 쥐 떼 (함정형): 쫓는다 = 식량 -2 + 무작위 대원 피해 HP×0.1 / 내버려 둔다 = 식량 -4
    if (avgHp(S) > 0.5 || S.food < 4) { S.food = Math.max(0, S.food - 2); const m = pick(S, alive(S)); dmg(m, m.maxhp * 0.1); } else S.food -= 4;
    return true;
  },
  rot(S) { // 썩은 식량 (함정형): 버린다 = 식량 30% (최소 2) / 먹는다 = 전원 역병 2전투
    const loss = Math.max(2, Math.floor(S.food * 0.3));
    if (S.food - loss >= foodNeed(S) || avgHp(S) < 0.5) S.food = Math.max(0, S.food - loss); else for (const m of alive(S)) addMark(m, 'plague', 2);
    return true;
  },
  dogs(S) { // 굶주린 들개 떼 (함정형): 던져 준다 = 식량 -4 / 쫓아낸다 = 전원 피해 HP×0.1 + 식량 -1
    if (S.food >= foodNeed(S) + 4 && avgHp(S) < 0.8) S.food -= 4; else { S.food = Math.max(0, S.food - 1); for (const m of alive(S)) dmg(m, m.maxhp * 0.1); }
    return true;
  },
};
// 반복 이벤트 (2차 점검): 한 런에 여러 번 나온다. 바로 앞 이벤트와 같은 이벤트는 나오지 않는다
const REPEAT = { forge: 3, altar: 3, jeweler: 3, vigil: 3, pyre: 3, hunter: 3, penance: 3, trader: 2, echo: 2, well: 2 };
// ───── 1막 고유 6 (events-act1.md) ─────
const ACT1 = {
  bellRope(S) {
    if (avgHp(S) > 0.7) { S.allThree = true; for (const m of alive(S)) addMark(m, 'sharp', 'act'); }
    else { if (S.boss === 'bell') S.bossOpt = { ...(S.bossOpt || {}), bell: -2 }; else S.gold += 30; addMark(pick(S, alive(S)), 'blur', 2); }
    return true;
  },
  grave(S) {
    const m = alive(S).sort((a, b) => b.hp - a.hp)[0];
    if (m.hp > 50) { dmg(m, m.maxhp * 0.15); if (S.rng() < 0.5) monsterEss(S); else gainEquip(S, pickW(S.rng, [[0, 50], [1, 32], [2, 14], [3, 4]])); }
    else if (S.boss === 'digger') S.bossOpt = { ...(S.bossOpt || {}), coffin: true }; else for (const x of alive(S)) addMark(x, 'company', 2);
    return true;
  },
  robber(S) { S.gold += 80; gainEquip(S, pickW(S.rng, [[0, 50], [1, 32], [2, 14], [3, 4]])); for (const m of alive(S)) addMark(m, 'grudge', 3); return true; },
  hut(S) {
    if (avgHp(S) < 0.75) { healAll(S, 0.25); S.food += alive(S).length; }
    else { const it = { key: 'hutShield', g: 1, slot: 'body', s: { hp: 30, def: 3 }, fx: [], lv: 0 }; S.log.equip++; equipItem(S, it); }
    return true;
  },
  confess(S) {
    const cursed = alive(S).filter(m => curses(m).length);
    if (cursed.length >= 2 && S.gold >= 60) { S.gold -= 30; for (const m of cursed) for (const x of curses(m)) dropMark(m, x); }
    else if (cursed.length) { const m = cursed[0]; dropMark(m, curses(m)[0]); }
    else if (avgHp(S) > 0.6) { if (!battle(S, 'battle', ['priest', 'bloat'])) return false; gainEss(S, ESS_BY_MONSTER.priest); }
    return true;
  },
  ashRain(S) {
    if (S.food >= foodNeed(S) + 6) S.ashRain = true;
    else if (alive(S).length >= 2) addMark(alive(S).sort((a, b) => b.maxhp - a.maxhp)[0], 'frail', 'act');
    else for (const m of alive(S)) dmg(m, m.maxhp * 0.15);
    return true;
  },
};
const ACT_EVENTS = { 1: ACT1, 2: {} }; // 2막 고유 이벤트는 아직 없다

// ───── 시리즈 (events-series.md) ─────
const SERIES = {
  procession: { act: 1, steps: [
    S => { if (S.food >= foodNeed(S) + 2) { S.food -= 2; addMark(pick(S, alive(S)), 'company', 'act'); return 'with'; } S.gold += 40; S.revealNext = true; return 'rob'; },
    (S, p) => {
      if (p === 'with') { if (avgHp(S) > 0.65) { if (!battle(S, 'battle', ['skel', 'skel', 'priest'])) return null; S.gold += 50; return 'repent'; } addMark(pick(S, alive(S)), 'clear', 'act'); return 'comfort'; }
      if (S.gold >= 40) { S.gold -= 40; return 'forgive'; } if (S.food >= foodNeed(S) + 3) { S.food -= 3; return 'forgive'; } return 'dead';
    },
    (S, p) => {
      if (p === 'comfort' || p === 'forgive') { commonOf(S, 2); if (p === 'comfort' && S.boss === 'bride') S.bossOpt = { ...(S.bossOpt || {}), veil: 1 }; }
      else if (p === 'repent') { commonOf(S, 2); if (S.boss === 'bride') S.bossOpt = { ...(S.bossOpt || {}), veil: 0, noVow: 2 }; }
      else { S.allThree = true; const ok = battle(S, 'battle'); S.allThree = false; if (!ok) return null; commonOf(S, 1); if (S.boss === 'bride') S.bossOpt = { ...(S.bossOpt || {}), veil: 4 }; }
      return 'end';
    }] },
  surveyor: { act: 0, crossAct: true, steps: [
    S => { if (S.food >= foodNeed(S) + 3) { S.food -= 3; addMark(pick(S, alive(S)), 'guide', 'act'); return 'friend'; } if (S.gold >= 90) { S.gold -= 50; S.mapPlus = true; return 'trade'; } S.revealBonus = true; return 'thief'; },
    (S, p) => {
      if (p === 'friend') { const m = alive(S).sort((a, b) => b.hp - a.hp)[0]; if (m.hp > m.maxhp * 0.6) { addMark(m, 'dryWound', 3); S.need = R.need[S.act] - 15; } else S.food += 2; return 'friend'; }
      if (p === 'trade') { if (S.gold >= 140) { S.gold -= 80; S.need = R.need[S.act] - 20; } return 'trade'; }
      return 'thief';
    },
    (S, p) => { // 3편은 3막에서 나온다 (시뮬레이터는 2막까지)
      if (p === 'friend') { commonOf(S, 2); S.revealAll = true; }
      else if (p === 'trade') { S.log.equip++; equipItem(S, { key: 'tape', g: 2, slot: 'legs', s: { hp: 40, atk: 3 }, fx: ['tape'], lv: 0 }); }
      else { const ok = battle(S, 'battle'); if (!ok) return null; commonOf(S, 1); }
      return 'end';
    }] },
};

function event(S, isSeries) {
  S.seenEv = S.seenEv || new Set(); S.log.ev = S.log.ev || {};
  if (isSeries && S.series) { // 시리즈 다음 편
    const sr = S.series, d = SERIES[sr.id]; const r = d.steps[sr.step](S, sr.path);
    if (r === null) return false;
    S.log.ev[sr.id + (sr.step + 1)] = (S.log.ev[sr.id + (sr.step + 1)] || 0) + 1;
    sr.step++; sr.path = r;
    if (r === 'end' || sr.step >= d.steps.length) S.series = null;
    else if (d.crossAct) { sr.wait = 1e9; sr.nextAct = S.act + 1; } else sr.wait = 1;
    return alive(S).length > 0;
  }
  const pool = [];
  S.evN = S.evN || {};
  for (const k of Object.keys(COMMON)) if (REPEAT[k] ? (S.evN[k] || 0) < REPEAT[k] && S.lastEv !== k : !S.seenEv.has(k)) pool.push([['c', k], REPEAT[k] === 3 ? 1.5 : 1]); // 강화·제거 이벤트는 가중치 1.5
  for (const k of Object.keys(ACT_EVENTS[S.act] || {})) if (!S.seenEv.has(k)) pool.push([['a', k], 1.5]);
  for (const [k, d] of Object.entries(SERIES)) if (!S.seenEv.has(k) && !S.series && (d.act === 0 || d.act === S.act)) pool.push([['s', k], 1.5]);
  if (!pool.length) { S.food += 1; return true; }
  const [kind, k] = pickW(S.rng, pool); S.seenEv.add(k); S.evN[k] = (S.evN[k] || 0) + 1; S.lastEv = k; S.log.ev[k] = (S.log.ev[k] || 0) + 1;
  if (kind === 's') { const d = SERIES[k]; const path = d.steps[0](S); S.series = { id: k, step: 1, path, wait: d.crossAct ? 1e9 : 1, nextAct: S.act + 1, actOnly: !d.crossAct }; return true; }
  return (kind === 'c' ? COMMON : ACT_EVENTS[S.act])[k](S) && alive(S).length > 0;
}
// 막을 넘는 시리즈: 다음 막이 시작되면 다음 편 방을 보장한다
function newAct(S) { if (S.series && S.series.nextAct === S.act) S.series.wait = 1; if (S.revealBonus) S.revealBonus = false; }

module.exports = { event, newAct, SERIES };
