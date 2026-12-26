// node tools/sim/phase2.js 파일.jsonl ...   (phase1.js collect와 act2 --through5 결과)
// 각 전투의 출발 상태와 난수를 고정해 교체 없음, 매 턴 1회, 정수 비례를 비교한다.
'use strict';
const fs = require('fs'), path = require('path');
const { ROOT, RULE_FILES } = require('../../tests/lib');
const { AI } = require('./real');
const rules = RULE_FILES.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n;\n');

function measure(row, limit, selective) {
  run = { seed:row.seed, roomNo:row.roomNo, party:row.party, act:row.act };
  const setup = row.setup;
  const deck = Combat.buildDeck(setup.allies);
  const pairs = [['stepIn','shieldCharge'], ['lightning','discharge'], ['bloodOath','crimsonArmor']];
  const id = c => c.id.split('~')[0];
  const options = [];
  for (const u of setup.allies) {
    const has = deck.filter(c => c.owner === u.key).map(id);
    for (const [a,b] of pairs) if (has.includes(a) && has.includes(b))
      options.push({ key:u.key, a, b, held:false, used:false });
  }
  const seen = new Set(), swaps = [], played = [];
  let turn = 0, shuffles = 0, prayer = 0;
  function observe(st) {
    for (const c of st.hand) if (!c.temp && !c.sin) seen.add(c.uid);
    for (const pair of options) {
      const owner = st.allies.find(u => u.key === pair.key);
      const cards = st.hand.filter(c => c.owner === owner.uid).map(id);
      if (cards.includes(pair.a) && cards.includes(pair.b)) pair.held = true;
    }
  }
  function check(st) {
    observe(st);
    if (turn === st.turn) return;
    turn = st.turn;
    played.length = 0;
    // 덱 순서를 보지 않고 턴 첫 선택 때만 교체. 사용 불가, 중복, 기본 카드 순으로 우선한다.
    const score = c => (Combat.cannotPlay(st, c) ? 100 : 0)
      + (st.hand.some(x => x !== c && x.id === c.id) ? 25 : 0)
      + (id(c).startsWith('basic') ? 12 : 0)
      - (options.some(p => (p.a === id(c) || p.b === id(c)) && st.allies.find(u => u.key === p.key).uid === c.owner) ? 10 : 0)
      - Combat.cost(st, c) / 100;
    const fresh = new Set();
    for (let i = 0; i < limit; i++) {
      const c = st.hand.filter(c => !fresh.has(c.uid) && Piles.canRedraw(st,c)).sort((a,b) => score(b)-score(a))[0];
      if (!c || (selective && score(c) <= 0)) break;
      const pos = st.hand.indexOf(c), shuffle = !st.deck.length;
      if (!Piles.redraw(st,c.uid)) throw Error('교체 실패');
      if (shuffle) { shuffles++; if (Relic.fx(st).prayer) prayer++; }
      fresh.add(st.hand[pos].uid);
      swaps.push(id(c));
      observe(st);
    }
  }
  function record(st,c) {
    const owner = BattleState.unitById(st,c.owner);
    for (const pair of options) if (owner.key === pair.key && id(c) === pair.b && played.includes(c.owner+'/'+pair.a)) pair.used = true;
    played.push(c.owner+'/'+id(c));
  }
  const st = fight(setup, check, record);
  if (!st.over) throw Error('전투 미종료');
  const sum = (us,k) => us.reduce((v,u)=>v+Math.max(u[k],0),0);
  return { n:deck.length, seen:seen.size, win:st.over==='win', turn:st.turn, dead:st.allies.filter(u=>u.hp<=0).length,
    loss:100*(sum(setup.allies,'hp')-sum(st.allies,'hp'))/sum(setup.allies,'maxHp'), options,
    swaps:swaps.length, shuffles, prayer, max:st.redrawMax };
}

// 점수 계산용 복사본의 가상 행동은 세지 않는다.
let ai = AI;
for (const [from,to] of [
  ['function fight(setup) {','function fight(setup,check,record) {'],
  ['tryDeal(st); var b = bestPlay(st);','check(st); tryDeal(st); var b = bestPlay(st);'],
  ['plays++; choosePending(st);','record(st,b.c); plays++; choosePending(st);']
]) {
  if (ai.split(from).length !== 2) throw Error('real.js 확인 필요 '+from);
  ai = ai.replace(from,to);
}
const play = new Function('localStorage', rules+'\n;'+ai+'\n;return ('+measure+')')({});
const counts = {};
let index = 0;
for (const file of process.argv.slice(2)) {
  for (const line of fs.readFileSync(file,'utf8').trim().split('\n')) {
    const r = JSON.parse(line);
    for (const [i,f] of r.fights.entries()) {
      if ((r.fights[0].act===1 ? f.act>2 : f.act<3) || !['battle','elite','boss'].includes(f.kind) || !Array.isArray(f.setup.terrain)) continue;
      const group = f.kind==='battle' && f.act===1 ? (i===0?'first':i<3?'early':'later') : f.kind;
      const key = f.act+group;
      counts[key] = (counts[key]||0)+1;
      if (counts[key] > (group==='battle'?10:group==='elite'||group==='boss'?5:10)) continue;
      if (index++ % Number(process.env.PARTS || 1) !== Number(process.env.PART || 0)) continue;
      // SELECTIVE=1이면 사용 불가·중복·기본 카드가 없을 때 교체를 멈추는 대안만 실행한다.
      const selective = process.env.SELECTIVE === '1';
      const samples = (selective ? [Infinity] : [0,1,Infinity]).map(limit => play(structuredClone(f),limit,selective));
      if (!selective && (samples[0].turn !== f.result.turn || samples[0].win !== f.result.win ||
          Math.abs(samples[0].loss - 100*f.result.lost/f.result.max) > 1e-6)) throw Error('원본 재현 실패 '+f.setup.seed);
      console.log(JSON.stringify({act:f.act,group,seed:f.seed,battleSeed:f.setup.seed,room:f.roomNo,party:f.setup.allies.length,samples}));
    }
  }
}
