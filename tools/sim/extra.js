// 유물·고유 장비·각인(축복/저주) 효과. 전투 엔진(battle.js, fight.js)이 반응 지점에서 부른다.
// 게임 코드가 아니다. 내용은 content/relics.md, equipment-act1.md, equipment-act2.md, events.md 를 옮긴 것.
'use strict';
const { R } = require('./data');
let H = null; // battle.js 도우미 (init 으로 받는다)
function init(h) { H = h; }

// ───── 유물 (relics.md) ─────
const RELICS = {
  // 일반
  bellWeight: { n: '장례 종의 추', g: 0 }, shackle: { n: '녹슨 족쇄', g: 0 }, lamp: { n: '묘지기의 등잔', g: 0 },
  drum: { n: '녹슨 북', g: 0 }, frostBell: { n: '서리 낀 방울', g: 0 }, staff: { n: '여행자의 지팡이', g: 0 }, tongs: { n: '장의사의 집게', g: 0 },
  // 희귀
  bloodBowl: { n: '피 묻은 그릇', g: 1 }, scale: { n: '비뚤어진 저울', g: 1 }, bar: { n: '빗장 걸린 문짝', g: 1 },
  shroud: { n: '낡은 성의', g: 1 }, herbs: { n: '약초 주머니', g: 1 }, bandage: { n: '약사의 붕대', g: 1 }, censer: { n: '재 묻은 향로', g: 1 },
  // 에픽
  hourglass: { n: '종지기의 모래시계', g: 2 }, grail: { n: '검은 성배', g: 2 }, rope: { n: '처형대의 밧줄', g: 2 },
  clock: { n: '멈춘 시계', g: 2 }, oath: { n: '방패꾼의 맹세', g: 2 }, rings: { n: '맞물린 반지', g: 2 },
  // 레전더리
  archive: { n: '봉인된 기록함', g: 3 }, prayer: { n: '닳은 기도서', g: 3 },
};
const RELIC_GRADE = { elite: [55, 35, 10, 0], boss: [0, 40, 45, 15], chest: [45, 35, 15, 5] };

// ───── 고유 장비 (equipment-act1.md / act2.md) ─────
// s: 스탯 { hp, atk, def, mag }, fx: 특수효과 이름 목록, slot: 칸
const GEAR = {
  // 1막 엘리트
  wHelm: { n: '수문장의 녹슨 투구', slot: 'head', g: 1, s: { def: 5, hp: 20 }, fx: [] },
  wSpear: { n: '수문장의 장창', slot: 'wpn', g: 1, s: { atk: 3, def: 2 }, fx: ['spearCounter'] },
  wPlate: { n: '무너진 문의 흉갑', slot: 'body', g: 2, s: { hp: 50, def: 3 }, fx: ['undying', 'gatekeeper'] },
  hAxe: { n: '처형인의 도끼', slot: 'wpn', g: 2, s: { atk: 6, hp: 10 }, fx: ['executioner', 'nextNeck'] },
  hHood: { n: '피 묻은 두건', slot: 'head', g: 1, s: { atk: 3, hp: 20 }, fx: ['pullWeak'] },
  nStaff: { n: '뼈 엮은 지팡이', slot: 'wpn', g: 2, s: { mag: 7, hp: 20 }, fx: ['magDrain'] },
  nShroud: { n: '강령술사의 수의', slot: 'body', g: 1, s: { hp: 30, mag: 2 }, fx: ['deathShare'] },
  nBoots: { n: '뼈 장화', slot: 'legs', g: 1, s: { hp: 30, atk: 2 }, fx: ['boneDraw'] },
  // 1막 보스
  bHood: { n: '종지기의 두건', slot: 'head', g: 2, s: { mag: 5, def: 2 }, fx: ['echo', 'bellEar'] },
  bMace: { n: '종추 철퇴', slot: 'wpn', g: 3, s: { atk: 9, hp: 30 }, fx: ['toll', 'ceaseless'] },
  bMail: { n: '종탑의 사슬옷', slot: 'body', g: 2, s: { hp: 60, def: 3 }, fx: ['allGuard'] },
  dShovel: { n: '묘혈꾼의 삽', slot: 'wpn', g: 3, s: { atk: 9, hp: 30 }, fx: ['buryStun', 'digOut'] },
  dBoots: { n: '흙투성이 장화', slot: 'legs', g: 2, s: { hp: 50, atk: 3 }, fx: ['mudBoots'] },
  rVeil: { n: '재의 면사포', slot: 'head', g: 3, s: { mag: 6, def: 4 }, fx: ['ashVeil'] },
  rDress: { n: '빛바랜 혼례복', slot: 'body', g: 2, s: { hp: 60, mag: 2 }, fx: ['threeVows', 'guestBless'] },
  // 2막 엘리트
  mHelm: { n: '기사단장의 투구', slot: 'head', g: 1, s: { def: 4, hp: 20 }, fx: ['duelEtiquette'] },
  mShield: { n: '결속의 방패', slot: 'wpn', g: 2, s: { def: 6, hp: 30 }, fx: ['bondShield', 'standTogether'] },
  rLance: { n: '기병의 창', slot: 'wpn', g: 2, s: { atk: 7, hp: 20 }, fx: ['pierce'] },
  rHooves: { n: '말발굽 장화', slot: 'legs', g: 1, s: { hp: 40, atk: 2 }, fx: ['hooves'] },
  aScepter: { n: '대주교의 홀', slot: 'wpn', g: 2, s: { mag: 7, hp: 20 }, fx: ['consecrate', 'offering'] },
  aVest: { n: '봉인된 제의', slot: 'body', g: 1, s: { hp: 50, mag: 1 }, fx: ['sealed'] },
  // 2막 보스
  sShard: { n: '해의 파편', slot: 'wpn', g: 2, s: { atk: 8, hp: 20 }, fx: ['noon'] },
  mShard: { n: '달의 파편', slot: 'head', g: 2, s: { mag: 7, def: 3 }, fx: ['waxing'] },
  ePlate: { n: '일식의 흉갑', slot: 'body', g: 3, s: { hp: 80, def: 6 }, fx: ['twoFaces', 'lastOne'] },
  jLedger: { n: '재판장의 장부', slot: 'wpn', g: 3, s: { mag: 11, hp: 30 }, fx: ['verdict', 'sentence'] },
  jRobe: { n: '심문관의 법의', slot: 'body', g: 2, s: { hp: 50, mag: 3 }, fx: ['heresy', 'sinWeight'] },
  jHood: { n: '판관의 두건', slot: 'head', g: 2, s: { mag: 6, def: 2 }, fx: ['accuse'] },
  cBaton: { n: '지휘봉', slot: 'wpn', g: 3, s: { mag: 11, atk: 3 }, fx: ['movement'] },
  cBoots: { n: '성가대의 장화', slot: 'legs', g: 2, s: { hp: 50, mag: 3 }, fx: ['chorus', 'backstage'] },
  cVest: { n: '성가대의 제의', slot: 'body', g: 2, s: { hp: 60, def: 3 }, fx: ['songEnd', 'harmony'] },
};
const GEAR_BY_MONSTER = {
  warden: ['wHelm', 'wSpear', 'wPlate'], headsman: ['hAxe', 'hHood'], necro: ['nStaff', 'nShroud', 'nBoots'],
  bell: ['bHood', 'bMace', 'bMail'], digger: ['dShovel', 'dBoots'], bride: ['rVeil', 'rDress'],
  marshal: ['mHelm', 'mShield'], rider: ['rLance', 'rHooves'], arch: ['aScepter', 'aVest'],
  twin: ['sShard', 'mShard', 'ePlate'], judge: ['jLedger', 'jRobe', 'jHood'], cond: ['cBaton', 'cBoots', 'cVest'],
};
// ───── 공용 장비 (equipment-common.md) ─────
// 일반 전투·상자·상점에서 나온다. card: 덱에 넣는 카드
const COMMON_GEAR = {
  // 일반
  cSword: { n: '녹슨 장검', slot: 'wpn', g: 0, s: { atk: 2, hp: 10 }, fx: [] },
  cOak: { n: '떡갈나무 지팡이', slot: 'wpn', g: 0, s: { mag: 2, hp: 10 }, fx: [] },
  cHelm: { n: '철 투구', slot: 'head', g: 0, s: { def: 2, hp: 10 }, fx: [] },
  cCowl: { n: '천 두건', slot: 'head', g: 0, s: { mag: 2, def: 1 }, fx: [] },
  cQuilt: { n: '누빈 갑옷', slot: 'body', g: 0, s: { hp: 20, def: 1 }, fx: [] },
  cVest: { n: '가죽 조끼', slot: 'body', g: 0, s: { hp: 15, atk: 1, def: 1 }, fx: [] },
  cPants: { n: '가죽 바지', slot: 'legs', g: 0, s: { hp: 20, atk: 1 }, fx: [] },
  cGreave: { n: '각반', slot: 'legs', g: 0, s: { def: 2, hp: 10 }, fx: [] },
  // 희귀
  cDagger: { n: '녹슨 단검', slot: 'wpn', g: 1, s: { atk: 3, hp: 10 }, fx: ['lightHand'] },
  cWhet: { n: '숫돌', slot: 'wpn', g: 1, s: { atk: 3, def: 1 }, fx: ['sharpen'] },
  cKnives: { n: '투척 단도 묶음', slot: 'wpn', g: 1, s: { atk: 2, hp: 20 }, fx: ['knives'], card: ['단도 투척', 'A', 0, 1, 'eany', { d: ['phys', 0.5] }] },
  cSinged: { n: '그을린 두건', slot: 'head', g: 1, s: { def: 3, hp: 20 }, fx: ['dotHalf'] },
  cBeads: { n: '수도사의 염주', slot: 'head', g: 1, s: { mag: 3, hp: 10 }, fx: ['handGuard'] },
  cRags: { n: '누더기 망토', slot: 'body', g: 1, s: { hp: 40 }, fx: ['lowGuard'] },
  cChain: { n: '사슬 셔츠', slot: 'body', g: 1, s: { def: 3, hp: 20 }, fx: ['brokenHand'] },
  cPilgrim: { n: '순례자의 신발', slot: 'legs', g: 1, s: { hp: 30, atk: 1 }, fx: ['noFrac'] },
  cHerb: { n: '약초 허리띠', slot: 'legs', g: 1, s: { hp: 30, def: 1 }, fx: ['healRecv'] },
  cGamble: { n: '도박꾼의 바지', slot: 'legs', g: 1, s: { hp: 30, mag: 1 }, fx: ['emptyHand'] },
  // 에픽
  cGreat: { n: '무거운 대검', slot: 'wpn', g: 2, s: { atk: 7, hp: 10 }, fx: ['heavyDecay', 'overkill'] },
  cWitch: { n: '마녀의 지팡이', slot: 'wpn', g: 2, s: { mag: 6, hp: 10 }, fx: ['breakWeak', 'fullHand'] },
  cFrost: { n: '서리 맺힌 관', slot: 'head', g: 2, s: { mag: 5, def: 3 }, fx: ['frostBloom'] },
  cRod: { n: '피뢰침 투구', slot: 'head', g: 2, s: { def: 4, mag: 4 }, fx: ['arc'] },
  cThorn: { n: '가시 갑옷', slot: 'body', g: 2, s: { hp: 50, def: 3 }, fx: ['thorn'] },
  cMartyr: { n: '순교자의 흉갑', slot: 'body', g: 2, s: { hp: 60, def: 2 }, fx: ['alone'] },
  cKnight: { n: '방랑기사의 각반', slot: 'legs', g: 2, s: { hp: 40, atk: 3 }, fx: ['painAp'] },
  cStoker: { n: '화부의 장화', slot: 'legs', g: 2, s: { hp: 40, mag: 3 }, fx: ['ember'] },
  // 레전더리
  cDawn: { n: '해 뜨기 전의 칼', slot: 'wpn', g: 3, s: { atk: 10, hp: 20 }, fx: ['lateBlade', 'dawn'] },
  cStill: { n: '정적의 홀', slot: 'wpn', g: 3, s: { mag: 10, def: 2 }, fx: ['stillness', 'wideCost'] },
  cKeep: { n: '성채의 투구', slot: 'head', g: 3, s: { def: 7, hp: 40 }, fx: ['watchtower', 'wallTaunt'] },
  cTree: { n: '생명나무 갑옷', slot: 'body', g: 3, s: { hp: 90, def: 3 }, fx: ['root', 'sprout'] },
  cOath: { n: '맹세한 자의 장화', slot: 'legs', g: 3, s: { hp: 60, atk: 5 }, fx: ['retort', 'braced'] },
};
// 시뮬레이터에 해당 카드·행동이 없어 발동하지 않는 효과 (보고용)
const NO_TRIGGER = { relic: ['shackle', 'frostBell'], gear: ['pullWeak', 'hooves', 'arc'] };

// ───── 공통 도우미 ─────
const has = (u, k) => !!(u && u.fx && u.fx.has(k));
const holders = (B, k) => H.pl(B).filter(p => has(p, k));
const R_ = (B, k) => B.rel && B.rel.has(k);
function cnt(B, key, max) { B.cnt = B.cnt || {}; const v = B.cnt[key] || 0; if (v >= max) return false; B.cnt[key] = v + 1; return true; }
function trig(B, key) { if (B.trig) B.trig[key] = (B.trig[key] || 0) + 1; }
const BUFFS = ['enrage', 'regen', 'taunt', 'counter', 'ward', 'oil', 'veil'];
const lv = (u, key) => (u.gearLv && u.gearLv[key]) || 0;
function mark(u, k) { return u && u.marks && u.marks.some(m => m.k === k); }

// ───── 피해 보정 (dmgMod 에서) ─────
function mod(B, src, tgt, type) {
  let m = 0;
  if (src && src.side === 'p') {
    if (mark(src, 'sharp')) m += 10;
    if (has(src, 'executioner') && tgt.hp <= tgt.maxhp * 0.3) m += 30;
    if (has(src, 'buryStun') && tgt.st.stun) m += 50;
    if (has(src, 'heresy') && BUFFS.some(k => tgt.st[k])) m += 20;
    if (has(src, 'ashVeil') && (src.st.veil || 0) >= 3) m += 15;
    if (has(src, 'sentence') && type === 'mag') m += Math.min(30, 3 * (B.exiledP || 0));
    if (src.tr) {
      const t = src.tr;
      if (t.backAtk && H.pl(B).indexOf(src) >= 2) m += t.backAtk;
      if (t.vsFrozen && (tgt.st.freeze || 0) >= 4) m += t.vsFrozen;
      if (t.vsStun && tgt.st.stun) m += t.vsStun;
      if (t.vsFull && tgt.hp >= tgt.maxhp) m += t.vsFull;
      if (t.perDeb) m += t.perDeb * Object.keys(tgt.st).filter(k => H.DEBUFF.has(k)).length;
      if (t.oneOnOne && src.duelT === tgt) m += t.oneOnOne * (src.duelN || 0);
      if (src.condense && type === 'mag') m += src.condense;
      if (t.vsNoShield && tgt.shield <= 0) m += t.vsNoShield;
      if (src.tr.verdictE) m += src.tr.verdictE * (B.verdict || 0);
      if (src.tr.grave && tgt === B.grave) m += src.tr.grave;
    }
    if (has(src, 'fullHand') && type === 'mag' && B.hand.length >= 7) m += 15;
    if (has(src, 'alone') && H.pl(B).length === 1) m += 20;
    if (has(src, 'lateBlade') && B.turn >= (lv(src, 'cDawn') >= 3 ? 3 : 4)) m += 20;
    if (has(src, 'stillness') && type === 'mag' && src.still) m += src.still;
    if (R_(B, 'rings') && B.phase === 'p' && B.hitBy && B.hitBy.has(tgt) && [...B.hitBy.get(tgt)].some(o => o !== src)) { m += 15; trig(B, 'rings'); }
  }
  if (tgt.side === 'p') {
    if (mark(tgt, 'steel')) m -= 10;
    if (tgt.tr && tgt.tr.allyDR) m -= tgt.tr.allyDR * Math.min(3, H.pl(B).length - 1);
    if (mark(tgt, 'grudge')) m += 10;
    if (has(tgt, 'lowGuard') && tgt.hp <= tgt.maxhp * 0.5) m -= 10;
    if (has(tgt, 'alone') && H.pl(B).length === 1) m -= 20;
    if (has(tgt, 'braced') && tgt.st.counter) m -= 10;
    if (tgt.st.taunt) m -= R.tauntDR + ((tgt.tr && tgt.tr.tauntDR) || 0); // 도발 중인 아군은 받는 피해 감소 (2차 점검)
    if (tgt.tr && tgt.tr.regenDR && tgt.st.regen) m -= tgt.tr.regenDR;
    if (tgt.smoke && !B.curAll) m -= 50;
    if (src && src.side === 'e' && Object.keys(src.st).filter(k => H.DEBUFF.has(k)).length >= 2) { const w = Math.max(0, ...H.pl(B).map(p => p.tr.weakAura || 0)); m -= w; }
    if (src && src.side === 'e') {
      if (has(tgt, 'bellEar') && type === 'mag') m -= 10;
      if (has(tgt, 'allGuard') && B.curAll) m -= 25;
      if (has(tgt, 'duelEtiquette') && (src.st.duel || src.st.taunt)) m -= 15;
      if (has(tgt, 'backstage') && H.pl(B).indexOf(tgt) >= 2) m -= 10;
      if (type === 'mag') { const ps = H.pl(B), i = ps.indexOf(tgt); if ([ps[i - 1], ps[i + 1]].some(x => has(x, 'harmony'))) m -= 10; }
    }
  }
  return m;
}
// 카드 한 장 피해 보정 (extraMod 에서, AI 평가에도 쓰인다)
function cardMod(B, c) {
  const o = c.owner; let m = 0;
  if (c.t === 'A' && has(o, 'toll') && (o.toll || 0) >= 3) m += o.gearLv && o.gearLv.bMace >= 3 ? 150 : 100;
  if (c.t === 'A' && has(o, 'twoFaces') && o.faceNext === 'A') m += 25;
  return m;
}
// 방어막 카드 보정
function shMod(B, c, x) {
  const o = c.owner; let k = 1;
  if (has(o, 'gatekeeper') && H.pl(B)[0] === o) k += 0.15;
  if (has(o, 'bondShield') && c.tg === 'allies') k += 0.15;
  if (has(o, 'twoFaces') && o.faceNext === 'D') k += 0.4;
  if (has(o, 'root') && o.st.regen && c.t === 'D') k += 0.2;
  if (o.tr.podium && x !== o && H.pl(B)[1] === o) k += o.tr.podium / 100;
  return k;
}

// ───── 상태 이상 ─────
function stIn(B, u, name, val, src) {
  if (u.side === 'p' && name === 'exh' && H.pl(B).some(p => p.tr.porter)) { val -= 1; if (val <= 0) trig(B, 'porter'); }
  if (u.side === 'p' && has(u, 'noFrac') && (name === 'frac' || name === 'exh')) { trig(B, 'noFrac'); return 0; }
  if (u.side === 'p' && name === 'counter' && has(u, 'retort') && lv(u, 'cOath') >= 3) val += 1;
  if (u.side === 'p' && has(u, 'mudBoots') && (name === 'stun' || name === 'buried')) val -= 1;
  if (u.side === 'e' && src && src.side === 'p' && R_(B, 'grail') && H.DEBUFF.has(name)) { val += 1; trig(B, 'grail'); }
  if (u.side === 'p' && name === 'regen' && R_(B, 'bandage')) { val += 1; trig(B, 'bandage'); }
  return val;
}
function stAfter(B, u, name) {
  if (u.side === 'e' && name === 'stun' && R_(B, 'clock') && B.phase === 'p' && cnt(B, 'clock', 2)) { B.ap = Math.min(B.apMax, B.ap + 10); H.draw(B, 1); trig(B, 'clock'); }
  if (u.side === 'e' && name === 'freeze' && (u.st.freeze || 0) >= 4 && R_(B, 'frostBell') && cnt(B, 'frostBell', 2)) { H.draw(B, 1); trig(B, 'frostBell'); }
}

// ───── 피격 ─────
function beforeShield(B, src, tgt, n, o) {
  // 관통: 단일 대상 공격의 20%는 방어막을 무시한다
  if (o.single && src && has(src, 'pierce') && tgt.shield > 0) return Math.floor(n * 0.2);
  return 0;
}
function afterHit(B, src, tgt, o, hadShield) {
  if (!src || !src.alive || !tgt.alive && tgt.side !== 'p') return;
  if (src.side === 'p' && tgt.side === 'e' && tgt.alive) {
    if (has(src, 'breakWeak') && hadShield && tgt.shield <= 0) { H.addSt(B, tgt, 'weak', 1, src); trig(B, 'breakWeak'); }
    if (has(src, 'frostBloom') && tgt.st.freeze) { H.addSt(B, tgt, 'freeze', 1, src); trig(B, 'frostBloom'); }
  }
  if (tgt.side === 'p' && src.side === 'e') {
    if (has(tgt, 'brokenHand') && hadShield && tgt.shield <= 0 && !tgt.brokenNext) { tgt.brokenNext = true; trig(B, 'brokenHand'); }
    if (has(tgt, 'thorn') && cnt(B, 'thorn' + H.pl(B).indexOf(tgt), 1)) { H.addSt(B, src, 'poison', 1, tgt); trig(B, 'thorn'); }
    if (has(tgt, 'spearCounter') && hadShield && tgt.alive) { H.hit(B, tgt, src, tgt.atk * 0.3, 'phys', { noCounter: true }); trig(B, 'spearCounter'); }
    if (R_(B, 'oath') && tgt.st.taunt && cnt(B, 'oath', 2)) { H.addSt(B, src, 'weak', 1, tgt); trig(B, 'oath'); }
  }
}

// ───── 회복 ─────
function healIn(B, u, n) { if (has(u, 'healRecv')) n *= 1.2; return mark(u, 'dryWound') ? n * 0.5 : n; }
function healAfter(B, u, n, h) {
  if (u.side === 'p' && R_(B, 'lamp') && n - h > 0) { H.gainShield(B, u, Math.min(n - h, u.maxhp * 0.1)); trig(B, 'lamp'); }
}

// ───── 죽음 ─────
function playerSave(B, u) {
  const sv = H.pl(B).find(p => p !== u && p.tr.redeem && (p.redeemN || 0) < 2 && p.hp > Math.floor(p.maxhp * p.tr.redeem));
  if (sv) { sv.redeemN = (sv.redeemN || 0) + 1; sv.hp -= Math.floor(sv.maxhp * sv.tr.redeem); u.hp = 1; trig(B, 'redeem'); return true; }
  if (u.essUndying) { u.essUndying = false; u.hp = 1; trig(B, 'essUndying'); return true; }
  if (has(u, 'undying') && !u.usedUndyingGear) { u.usedUndyingGear = true; u.hp = 1; u.shield += Math.floor(u.def * 1.5); trig(B, 'undying'); return true; }
  return false;
}
function onDeath(B, u, src) {
  if (u.side === 'e') {
    const em = holders(B, 'ember')[0];
    if (em && u.st.burn) { const i = B.e.indexOf(u); const nb = [B.e[i + 1], B.e[i - 1]].find(x => x && x.alive); if (nb) { H.addSt(B, nb, 'burn', 2, em); trig(B, 'ember'); } }
    for (const p of holders(B, 'deathShare')) H.heal(B, p, p.maxhp * 0.03);
    if (src && src.side === 'p' && B.phase === 'p') {
      if (R_(B, 'rope') && cnt(B, 'rope', 2)) { B.ap = Math.min(B.apMax, B.ap + 10); H.draw(B, 1); trig(B, 'rope'); }
      if (has(src, 'nextNeck') && cnt(B, 'neck', 2)) { B.ap = Math.min(B.apMax, B.ap + 10); trig(B, 'nextNeck'); }
    }
  } else {
    for (const p of holders(B, 'lastOne')) { H.addSt(B, p, 'enrage', 2, p); H.heal(B, p, p.maxhp * 0.2); trig(B, 'lastOne'); }
  }
}
function onReshuffle(B) {
  if (R_(B, 'prayer') && B.phase === 'p') { B.ap = Math.min(B.apMax, B.ap + 20); for (const p of H.pl(B)) H.heal(B, p, p.maxhp * 0.05); trig(B, 'prayer'); }
}

// ───── 전투 시작 / 턴 ─────
function start(B) {
  B.cnt = {}; B.exiledP = 0; B.trig = B.trig || {}; B.verdict = 0; B.vExile = 0; B.grave = null;
  if (R_(B, 'hourglass')) B.apMax = Math.max(B.apMax, 130);
  let hand = 0;
  for (const p of H.pl(B)) {
    p.toll = 0; p.faceNext = null; p.usedUndyingGear = false; p.tollE = 0; p.essUndying = false;
    p.redeemN = 0; p.regenK = 0; p.duelT = null; p.duelN = 0;
    p.brokenNext = false; p.painNext = false; p.still = 0; p.dawnUsed = false; p.sproutN = 0;
    if (has(p, 'sharpen')) H.addSt(B, p, 'enrage', 1, p);
    if (R_(B, 'shroud')) H.addSt(B, p, 'ward', 1, p);
    if (has(p, 'guestBless')) H.addSt(B, p, 'regen', 2, p);
    if (has(p, 'ashVeil')) p.st.veil = 1;
    if (has(p, 'digOut')) for (const e of H.en(B).slice(0, lv(p, 'dShovel') >= 3 ? 2 : 1)) { if (e.d.boss) H.addSt(B, e, 'weak', 2, p); else H.addSt(B, e, 'stun', 1, p); trig(B, 'digOut'); } // 흙 파기: 맨 앞 적 기절 1턴 (보스는 약화 2턴)
    if (mark(p, 'company')) H.gainShield(B, p, p.def * 1.5);
    if (mark(p, 'plague')) H.addSt(B, p, 'poison', Math.floor(p.maxhp * 0.03));
    if (mark(p, 'clear')) hand++;
    if (mark(p, 'blur')) hand--;
  }
  return hand;
}
function keepShield(B, p) { const k = Math.max(p.tr.keepShield || 0, R_(B, 'bar') ? 0.3 : 0); return Math.floor(p.shield * k); }
function turnStart(B) {
  B.cnt = {}; B.hitBy = new Map(); B.owners = new Set(); B.first0 = false;
  let extra = 0;
  for (const p of H.pl(B)) {
    p.cardTypes = new Set(); p.atkThisTurn = false; p.dealtTurn = 0; p.halfUsed = false;
    if (has(p, 'standTogether') && H.pl(B).length >= 3) H.gainShield(B, p, p.def * 0.5);
    if (has(p, 'ashVeil')) { const r = B.rng(); const cap = p.gearLv && p.gearLv.rVeil >= 3 ? 4 : 3; if (r < 0.55) p.st.veil = Math.min(cap, (p.st.veil || 0) + 1); else if (r < 0.8) p.st.veil = Math.max(0, (p.st.veil || 0) - 1); }
    if (has(p, 'verdict')) extra++; // 판결문(비용 0, 손패 1장 제외 + 1장 뽑기)을 순환 1장으로 대신
    if (p.vowHand) { extra++; p.vowHand = false; }
    if (p.brokenNext) { extra++; p.brokenNext = false; }
    if (p.painNext) { B.ap = Math.min(B.apMax, B.ap + 10); p.painNext = false; trig(B, 'painAp'); }
    if (has(p, 'sprout') && p.hp <= p.maxhp * 0.3 && p.sproutN < (lv(p, 'cTree') >= 3 ? 2 : 1)) { p.sproutN++; H.addSt(B, p, 'regen', 2, p); trig(B, 'sprout'); }
  }
  if (B.keptN) { extra += B.keptN; B.keptN = 0; }
  if (H.pl(B).some(p => p.tr.grave)) { const e = H.en(B); B.grave = e.length ? e[Math.floor(B.rng() * e.length)] : null; }
  if (R_(B, 'herbs')) for (const p of H.pl(B)) { const k = ['exh', 'frac'].find(x => p.st[x]); if (k) { delete p.st[k]; trig(B, 'herbs'); break; } }
  if (R_(B, 'herbs') && B.frustrate) { B.frustrate = false; trig(B, 'herbs'); }
  if (holders(B, 'songEnd').length && B.forget) B.forget = Math.max(0, B.forget - 1);
  return extra;
}
// 카드가 제외될 때 (일회용·죄목·판결 제외): 판결 +1, 성물함 뽑기
function exiled(B) {
  B.exiledP = (B.exiledP || 0) + 1;
  if (H.pl(B).some(p => p.tr.verdictE)) B.verdict = Math.min(5, (B.verdict || 0) + 1);
  for (const p of H.pl(B)) if (p.tr.onceDraw) { H.draw(B, 1); B.ap = Math.min(B.apMax, B.ap + 5); H.gainShield(B, p, p.def * 0.8); trig(B, 'onceDraw'); }
}
// 아군 턴 끝, 손패를 버리기 전 (판결: 손패 1장 제외, 서약 판정)
function preEnd(B) {
  for (const p of H.pl(B)) {
    if (has(p, 'handGuard')) { const k = Math.min(2, B.hand.filter(c => c.owner === p).length); if (k) { H.gainShield(B, p, p.def * 0.3 * k); trig(B, 'handGuard'); } }
    if (has(p, 'stillness')) p.still = Math.min(lv(p, 'cStill') >= 3 ? 60 : 40, Math.floor(B.ap / 10) * 10);
    p.hpSnap = p.hp;
  }
  if (H.pl(B).some(p => p.tr.verdictE) && B.vExile < 3 && B.hand.length) {
    const h = B.hand.slice().sort((a, b) => (b.fx.sin ? 1 : 0) - (a.fx.sin ? 1 : 0) || a.c - b.c)[0];
    if (h.fx.sin || B.hand.length >= 3) { B.hand.splice(B.hand.indexOf(h), 1); B.exile.push(h); B.vExile++; exiled(B); trig(B, 'verdictExile'); }
  }
  for (const p of H.pl(B)) if (p.tr.vow) {
    if (B.rng() < 0.6) { B.reserve = (B.reserve || 0) + 20; p.st.veil = Math.min(3, (p.st.veil || 0) + 1); trig(B, 'vowKept'); }
    else H.lose(B, p, Math.floor(p.maxhp * 0.05), null);
  }
}
function pEnd(B) {
  const ps = H.pl(B);
  for (const p of holders(B, 'waxing')) {
    const r = ps.map(x => x.hp / x.maxhp); const lo = ps[r.indexOf(Math.min(...r))];
    if (Math.max(...r) - Math.min(...r) >= 0.3) { H.heal(B, lo, p.mag * 0.8); trig(B, 'waxing'); }
  }
  for (const p of ps) if (has(p, 'threeVows') && p.cardTypes && p.cardTypes.size >= 3) { p.vowHand = true; trig(B, 'threeVows'); }
  for (const p of ps) if (has(p, 'ceaseless') && p.dealtTurn >= 40) { B.reserve = (B.reserve || 0) + 10; trig(B, 'ceaseless'); }
  B.keptLast = 0;
  // 기록관: 손패 1장(+책갈피)을 보존한다. 임시 카드도 된다
  const keepA = ps.some(p => p.tr.keep) ? 1 + (B.keepAdd || 0) : 0;
  if (!R_(B, 'archive') && !keepA) return null;
  // 봉인된 기록함: 턴 끝에 손패를 3장까지 남기고(죄목 제외, 비싼 카드부터), 다음 턴에 평소대로 5장을 더 뽑는다. ARCHIVE_KEEP=0 은 옛 규칙(모두 남김)
  const K = (R_(B, 'archive') ? (process.env.ARCHIVE_KEEP !== undefined ? +process.env.ARCHIVE_KEEP : 3) : 0) + keepA;
  if (R_(B, 'archive') && K === keepA) return B.hand.slice();
  const keep = B.hand.filter(c => !c.fx.sin).sort((a, b) => b.c - a.c).slice(0, K); B.keptN = keep.length; if (keep.length) trig(B, R_(B, 'archive') ? 'archive' : 'keep');
  B.keptLast = keep.length;
  return keep;
}

// ───── 카드를 쓴 뒤 ─────
// info: { tl: 대상 목록, dmg: Map(대상→깎인 체력), healed: [[대상, 양]], cost }
function afterPlay(B, c, info) {
  const o = c.owner, f = c.fx;
  o.cardTypes && o.cardTypes.add(c.t);
  if (B.owners) { B.owners.add(o); if (B.owners.size >= 3 && holders(B, 'movement').length && cnt(B, 'movement', 1)) { B.ap = Math.min(B.apMax, B.ap + 15); trig(B, 'movement'); } }
  let dealt = 0; for (const v of info.dmg.values()) dealt += v; o.dealtTurn = (o.dealtTurn || 0) + dealt;
  if (info.dmg.size) for (const x of info.dmg.keys()) { const s = B.hitBy.get(x) || new Set(); s.add(o); B.hitBy.set(x, s); }
  // 유물
  if (f.discard && R_(B, 'bellWeight') && cnt(B, 'bellWeight', 3)) { B.ap = Math.min(B.apMax, B.ap + 5); trig(B, 'bellWeight'); }
  if (info.cost === 0 && R_(B, 'scale') && !B.first0) { B.first0 = true; H.draw(B, 1); trig(B, 'scale'); }
  if (R_(B, 'drum') && f.st && BUFFS.includes(f.st[0])) for (const x of info.tl) if (x.side === 'p' && x !== o && x.alive && cnt(B, 'drum', 3)) { H.gainShield(B, x, 5); trig(B, 'drum'); }
  if (f.sac && R_(B, 'bloodBowl')) { H.gainShield(B, o, o.maxhp * f.sac * 0.5); trig(B, 'bloodBowl'); }
  // 공용 장비
  if (c.t === 'A' && info.cost >= 30 && has(o, 'heavyDecay')) for (const x of info.dmg.keys()) if (x.alive) { H.addSt(B, x, 'decay', 1, o); trig(B, 'heavyDecay'); }
  if (has(o, 'stillness') && f.d && f.d[0] === 'mag' && o.still) { o.still = 0; trig(B, 'stillness'); }
  if (has(o, 'dawn') && c.t === 'A' && B.turn === 1 && !o.dawnUsed) { o.dawnUsed = true; B.ap = Math.min(B.apMax, B.ap + info.cost); if (info.cost) trig(B, 'dawn'); }
  if (has(o, 'wallTaunt') && (f.st && f.st[0] === 'taunt' || f.sst && f.sst[0] === 'taunt' || f.sst2 && f.sst2[0] === 'taunt')) { H.gainShield(B, o, o.def); trig(B, 'wallTaunt'); }
  // 장비
  if ((f.sac || o.st.frac) && has(o, 'boneDraw') && cnt(B, 'boneDraw', 2)) { H.draw(B, 1); trig(B, 'boneDraw'); }
  if (f.once && has(o, 'sealed') && cnt(B, 'sealed', 2)) { H.gainShield(B, o, o.def * 0.8); trig(B, 'sealed'); }
  if (has(o, 'noon') && info.dmg.size >= 2) { for (const x of info.dmg.keys()) if (x.alive) H.addSt(B, x, 'burn', 1, o); trig(B, 'noon'); }
  if (has(o, 'consecrate')) for (const [x] of info.healed) if (x !== o && cnt(B, 'consecrate', 2)) { H.addSt(B, x, 'oil', 1, o); trig(B, 'consecrate'); }
  if (has(o, 'chorus') && c.tg === 'allies' && cnt(B, 'chorus', 1)) { H.draw(B, 1); trig(B, 'chorus'); }
  if (has(o, 'toll')) { if (c.t === 'A' && (o.toll || 0) >= 3) { o.toll = 0; trig(B, 'toll'); } else o.toll = Math.min(3, (o.toll || 0) + 1); }
  if (has(o, 'twoFaces')) { if (c.t === 'A') o.faceNext = 'D'; else if (c.t === 'D') o.faceNext = 'A'; }
  if (c.t === 'A' && info.dmg.size) {
    const first = [...info.dmg.keys()][0];
    if (has(o, 'accuse') && !o.atkThisTurn && first.alive) { H.addSt(B, first, 'brand', 1, o); trig(B, 'accuse'); }
    if (has(o, 'sinWeight')) for (const x of info.dmg.keys()) if (x.alive && x.st.brand && cnt(B, 'sinW', 1)) { H.addSt(B, x, 'weak', 1, o); trig(B, 'sinWeight'); }
    if (has(o, 'echo') && f.d && f.d[0] === 'mag') for (const x of info.dmg.keys()) if (x.alive && cnt(B, 'echo', 2)) H.addSt(B, x, 'res', 1, o);
    if (has(o, 'magDrain') && f.d && f.d[0] === 'mag' && dealt > 0) { const lo = H.pl(B).sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0]; H.heal(B, lo, dealt * 0.15); trig(B, 'magDrain'); }
    o.atkThisTurn = true;
  }
}
// 덱을 만들 때 카드 비용 보정
function cardCost(o, c) {
  let v = has(o, 'offering') && c[5].once ? Math.max(0, c[2] - 10) : c[2];
  if (has(o, 'wideCost') && c[4] === 'eall' && c[5].d && c[5].d[0] === 'mag') v = Math.max(0, v - 10);
  return v;
}
// 피해 기본값 보정 (고정값)
function baseAdd(c) { return has(c.owner, 'lightHand') && c.t === 'A' && c.c <= 10 ? 3 : 0; }
// 아군 턴 시작 뽑기 뒤
function afterDraw(B) { for (const p of holders(B, 'emptyHand')) if (B.hand.length <= 4) { H.draw(B, 1); trig(B, 'emptyHand'); } }
// 적 턴이 끝날 때
function eEnd(B) {
  for (const p of H.pl(B)) {
    if (has(p, 'watchtower') && p.shield > 0) { H.heal(B, p, p.maxhp * (lv(p, 'cKeep') >= 3 ? 0.06 : 0.04)); trig(B, 'watchtower'); }
    if (has(p, 'painAp') && (p.hpSnap || 0) - p.hp >= 20) p.painNext = true;
  }
}
// 화상·중독 피해 보정
function dotMul(u) { return has(u, 'dotHalf') ? 0.5 : 1; }
// 적을 쓰러뜨리고 남은 피해 (남은 힘)
function overkill(B, src, tgt, idx, left, type) {
  if (!src || src.side !== 'p' || tgt.side !== 'e' || tgt.alive || left <= 0 || !has(src, 'overkill')) return;
  const nx = H.en(B)[idx]; if (nx) { H.hit(B, src, nx, Math.floor(left * 0.5), type, { raw: true, noCounter: true, noOver: true }); trig(B, 'overkill'); }
}
// 반격 피해 배수
function counterMul(u) { return has(u, 'retort') ? 1.5 : 1; }

module.exports = { COMMON_GEAR, baseAdd, afterDraw, eEnd, dotMul, overkill, counterMul, exiled, preEnd, init, RELICS, RELIC_GRADE, GEAR, GEAR_BY_MONSTER, NO_TRIGGER, mod, cardMod, shMod, stIn, stAfter, beforeShield, afterHit,
  healIn, healAfter, playerSave, onDeath, onReshuffle, start, keepShield, turnStart, pEnd, afterPlay, cardCost };
