// 2막 보스 (bosses-act2.md): 해와 달의 성상, 이단 재판장, 성가대장. 게임 코드가 아니다.
'use strict';
const S = () => require('./battle');
const pl = B => B.p.filter(u => u.alive);
const en = B => B.e.filter(u => u.alive);
const TW = ['sun', 'moon'];
const st2 = B => B.b2 || (B.b2 = { verdict: 0, sinCost: 10, summons: 0, judgePh: 1, condPh: 1 });

const TABLE = {
  sun: [[['sunstrike', 40], ['noon', 35], ['sunshield', 25]], [['sunstrike2', 40], ['noon2', 35], ['sunshield', 25]]],
  moon: [[['moonlight', 40], ['shadow', 35], ['eclipse', 25]], [['moonlight2', 40], ['shadow2', 35], ['eclipse', 25]]],
  judge: [[['indict', 35], ['interrogate', 30], ['ledger', 15], ['condemn', 20]], [['interrogate', 35], ['indict', 25], ['condemn', 25], ['execute', 15]]],
};
function condTable(B, u) {
  const slot = S().positions(B, 'e').find(x => x[0] === u)[1];
  if (slot === 1) return [['baton', 40], ['march2', 35], ['retreat', 25]];
  if (slot === 2) return [['requiem2', 45], ['discord', 30], ['retreat', 25]];
  return [['callchoir', 30], ['lullaby', 35], ['highnote2', 35]];
}

// 행동 고르기. 처리하면 true
function intent(B, u) {
  const b = u.d.boss; if (!['sun', 'moon', 'judge', 'cond'].includes(b)) return false;
  const pickW = S().pickW, g = st2(B);
  let list, two = false;
  if (b === 'judge') list = TABLE.judge[g.judgePh - 1];
  else if (b === 'cond') { list = condTable(B, u); two = g.condPh === 2; if (g.summons >= 3 || en(B).filter(x => x.key === 'choir').length >= 2) list = list.filter(x => x[0] !== 'callchoir'); }
  else { list = TABLE[b][u.hp <= u.maxhp * 0.5 ? 1 : 0]; two = !!u.alone; }
  u.intent = { a: pickW(B, list) };
  if (two) { const r = list.filter(x => x[0] !== u.intent.a); if (r.length) u.intent.a2 = pickW(B, r); }
  return true;
}

// AI가 보는 예상 피해
function est(B, u, a, P, sm) {
  const A = u.atk, M = u.mag, ps = pl(B), last = ps[ps.length - 1];
  const calc = S().calc;
  switch (a) {
    case 'sunstrike': P('rand', sm(A * 1.3, 'phys')); break;
    case 'sunstrike2': P('rand', sm(A * 1.6, 'phys') + 2); break;
    case 'noon': for (const p of ps.slice(0, 2)) P(p, calc(B, u, p, A * 0.6, 'phys')); break;
    case 'noon2': for (const p of ps.slice(0, 2)) P(p, calc(B, u, p, A * 0.8, 'phys')); break;
    case 'moonlight': P('all', sm(M * 0.5, 'mag')); break;
    case 'moonlight2': P('all', sm(M * 0.7, 'mag')); break;
    case 'shadow': P(last, sm(M * 1.1, 'mag')); break;
    case 'shadow2': P(last, sm(M * 1.4, 'mag')); break;
    case 'interrogate': P('rand', sm(M, 'mag')); break;
    case 'pyre': P('all', sm(M * 0.8, 'mag') + st2(B).verdict * 2); break;
    case 'execute': P('rand', sm(M * 1.5, 'mag')); break;
    case 'baton': P('rand', sm(M * 1.4, 'mag')); break;
    case 'march2': P('rand', sm(M * 0.5, 'mag') * 2); break;
    case 'requiem2': P('all', sm(M * 0.6, 'mag')); break;
    case 'discord': P('all', sm(M * 0.4, 'mag')); break;
    case 'highnote2': P(last, sm(M, 'mag')); break;
  }
}

function addSin(B, n, toHand) {
  const ps = pl(B); if (!ps.length) return;
  for (let i = 0; i < n; i++) {
    const owner = ps[Math.floor(B.rng() * ps.length)];
    const c = { n: '죄목', t: 'S', c: st2(B).sinCost, tg: 'none', fx: { sin: true, once: true }, owner, lv: 0 };
    if (toHand && B.hand.length < 10) B.hand.push(c); else B.deck.push(c); // deck.pop()이 다음에 뽑힌다
  }
}

// 행동 실행. 처리하면 true
function act(B, u, a) {
  const X = S(), A = u.atk, M = u.mag, g = st2(B);
  const one = m => X.singleTarget(B, u, m);
  const atk1 = (t, base, type) => t && X.hit(B, u, t, base, type, { single: true });
  const all = (base, type) => { for (const p of pl(B)) X.hit(B, u, p, base, type); };
  const ps = pl(B), last = ps[ps.length - 1];
  const forget = () => { B.forget = Math.min(2, (B.forget || 0) + 1); };
  const twins = () => en(B).filter(x => TW.includes(x.d.boss));
  switch (a) {
    case 'sunstrike': atk1(one(), A * 1.3, 'phys'); break;
    case 'sunstrike2': { const t = one(); atk1(t, A * 1.6, 'phys'); if (t) X.addSt(B, t, 'burn', 2); break; }
    case 'noon': for (const p of ps.slice(0, 2)) X.hit(B, u, p, A * 0.6, 'phys'); break;
    case 'noon2': for (const p of ps.slice(0, 2)) X.hit(B, u, p, A * 0.8, 'phys'); break;
    case 'sunshield': for (const x of twins()) X.gainShield(B, x, u.def * 1.0); break;
    case 'moonlight': all(M * 0.5, 'mag'); break;
    case 'moonlight2': all(M * 0.7, 'mag'); break;
    case 'shadow': atk1(last, M * 1.1, 'mag'); break;
    case 'shadow2': atk1(last, M * 1.4, 'mag'); break;
    case 'eclipse': forget(); for (const x of twins()) if (x !== u) X.gainShield(B, x, M * 0.8); if (twins().length === 1) X.gainShield(B, u, M * 0.8); break;
    case 'indict': addSin(B, 2, false); break;
    case 'interrogate': atk1(one(), M, 'mag'); addSin(B, 1, true); break;
    case 'ledger': X.gainShield(B, u, M); g.verdict = Math.min(5, g.verdict + 1); break;
    case 'condemn': u.forced = { a: 'pyre' }; break;
    case 'pyre': for (const p of pl(B)) X.hit(B, u, p, M * 0.8 + g.verdict * 2, 'mag'); break;
    case 'execute': atk1(one(), M * 1.5, 'mag'); break;
    case 'baton': atk1(one(), M * 1.4, 'mag'); break;
    case 'march2': atk1(one(), M * 0.5, 'mag'); atk1(one(), M * 0.5, 'mag'); break;
    case 'retreat': X.swapNeighbor(B, u, 1); X.gainShield(B, u, M * 0.8); break;
    case 'requiem2': all(M * 0.6, 'mag'); break;
    case 'discord': all(M * 0.4, 'mag'); { const t = one(); if (t) X.addSt(B, t, 'weak', 1); } break;
    case 'callchoir': if (X.enemySpace(B) >= 1) { g.summons++; B.e.push(X.makeEnemy('choir')); } else act(B, u, 'lullaby'); break;
    case 'lullaby': forget(); for (const x of en(B)) X.heal(B, x, M * 0.5); break;
    case 'highnote2': atk1(last, M, 'mag'); break;
    default: return false;
  }
  return true;
}

// 피해 보정 (%): 판결, 지휘대 앞
function mod(B, src, tgt) {
  let m = 0;
  if (src && src.d && src.d.boss === 'judge') m += 10 * st2(B).verdict;
  if (tgt.d && tgt.d.boss === 'cond' && en(B)[0] === tgt) m += 20;
  return m;
}

// 페이즈와 승리
function phase(B) {
  const X = S(), g = st2(B);
  for (const u of en(B)) {
    if (u.d.boss === 'judge' && g.judgePh === 1 && u.hp <= u.maxhp * 0.5) { g.judgePh = 2; g.verdict = Math.min(5, g.verdict + 1); }
    if (u.d.boss === 'cond' && g.condPh === 1 && u.hp <= u.maxhp * 0.5) { g.condPh = 2; if (X.enemySpace(B) >= 1) { g.summons++; B.e.push(X.makeEnemy('choir')); } }
  }
  const tw = B.e.filter(x => TW.includes(x.d.boss));
  if (tw.length === 2) { const al = tw.filter(x => x.alive); if (al.length === 1 && !al[0].alone) { al[0].alone = true; X.addSt(B, al[0], 'enrage', 2); } }
  const main = B.e.find(x => x.d.boss === 'judge' || x.d.boss === 'cond');
  if (main && !main.alive) for (const x of en(B)) { x.alive = false; x.hp = 0; }
}

// 아군 턴 시작 (카드 뽑기 전)
function pStart(B) { }

// 아군 턴 끝 (손패를 버리기 전): 죄목 처벌, 성상 균형
function pEnd(B) {
  const X = S(), g = st2(B);
  const judge = en(B).find(x => x.d.boss === 'judge');
  if (judge) for (const c of B.hand.filter(c => c.fx.sin)) {
    if (c.owner.alive) X.lose(B, c.owner, Math.floor(judge.mag * (g.judgePh === 2 ? 1.0 : 0.6)), null);
    g.verdict = Math.min(5, g.verdict + 1);
  }
  const tw = en(B).filter(x => TW.includes(x.d.boss));
  if (tw.length === 2) {
    const [a, b] = tw.sort((x, y) => x.hp / x.maxhp - y.hp / y.maxhp);
    const gap = b.hp / b.maxhp - a.hp / a.maxhp;
    if (gap > 0.2) { const h = Math.floor((b.hp / b.maxhp - 0.2) * a.maxhp) - a.hp; if (h > 0) { a.hp += h; g.balHeal = (g.balHeal || 0) + h; } }
  }
}

// AI 평가 보정: 균형으로 되돌아올 피해를 뺀다, 죄목 가치
function evalAdj(B, x, hpD) {
  if (!TW.includes(x.d.boss)) return hpD;
  const o = en(B).find(y => y !== x && TW.includes(y.d.boss)); if (!o) return hpD;
  const r = (x.hp - hpD) / x.maxhp, ro = o.hp / o.maxhp;
  const back = Math.max(0, (ro - 0.2 - r) * x.maxhp);
  return Math.max(0, hpD - back);
}
function sinValue(B, c) { const j = en(B).find(x => x.d.boss === 'judge'); return j ? Math.floor(j.mag * 0.6) + 12 : 0; }

module.exports = { intent, est, act, mod, phase, pStart, pEnd, evalAdj, sinValue };
