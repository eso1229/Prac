// PLAN4 1단계. 실제 게임의 전투 직전 상태를 모아 같은 적·지형·시드로 비교한다.
// node tools/sim/phase1.js collect 0 80 > /tmp/runs.jsonl  (0부터 80 미만)
// node tools/sim/phase1.js early /tmp/runs.jsonl   또는 compare (1막) / act2 (같은 저장에서 2막)
// node tools/sim/phase1.js act2 입력파일 --through5  (2단계 비교용, 5막까지 수집)
// node tools/sim/phase1.js late 0 21   (5막, --ratio는 적 배율 비교, --draw는 방어 후 뽑기)
// 각 줄이 원정 또는 비교 한 건이다. 입력은 위 명령으로 만든 파일만 사용한다.
'use strict';
const fs = require('fs');
const path = require('path');
const { ROOT, RULE_FILES } = require('../../tests/lib');
const { AI } = require('./real');

// 실제로 손에 들어온 카드만 턴마다 한 번씩 센다. AI가 검토만 한 행동은 제외한다.
function observe() {
  const oldTrial = trial, oldGrow = Level.grow, oldBattle = doBattle, oldWalk = Run.walk, oldAction = Run.returnAction;
  const oldTown = doTown, oldFight = fight;
  let out, result, seen, history, active, current;
  const emit = Events.emit;
  Events.emit = function (st, type, data) {
    if (st === active) {
      if (type === 'enemy_act') result.acts.push(data.act);
      if (type === 'move' && current && ['push','pull'].includes(data.why)) result.moves.push(current);
    }
    return emit(st, type, data);
  };
  const hp = () => run.party.members.reduce((n, m) => n + Math.max(0, m.hp), 0);
  const sum = (us, key) => us.reduce((n, m) => n + Math.max(0, m[key]), 0);
  // 보상·장비 선택에서 복제한 원정의 시험 레벨업은 버린다.
  trial = function (choose) {
    const saved = history;
    history = {};
    try { return oldTrial(choose); } finally { history = saved; }
  };
  Level.grow = function (m, stat) {
    oldGrow(m, stat);
    (history[m.key] ||= []).push(stat);
  };
  Run.walk = function (id) {
    const h = hp(), a = run.act, step = oldWalk(id);
    out.steps.push([a, step?.revisit ? 'back' : 'next', h - hp()]);
    return step;
  };
  Run.returnAction = function (action) {
    const h = hp(), a = run.act, ok = oldAction(action);
    out.steps.push([a, action, h - hp()]);
    return ok;
  };
  doTown = function (log) {
    oldTown(log);
    if (run.act === 2) out.enter = Run.write();
  };
  function hand(st) {
    active = st;
    for (const card of st.hand) {
      const key = st.turn + ':' + card.uid;
      if (seen.has(key)) continue;
      seen.add(key);
      result.draw.push(card.id);
    }
  }
  function play(st, card, picks) {
    current = card.id;
    const ok = playP(st, card.uid, picks);
    if (ok) result.used.push(current);
    return ok;
  }
  function endPlay() { current = null; }
  fight = function (setup) {
    active = current = null;
    result = {draw: [], used: [], acts: [], moves: []};
    seen = new Set();
    const st = oldFight(setup);
    active = null;
    result.turn = st.turn;
    result.win = st.over === 'win';
    result.lost = sum(setup.allies, 'hp') - sum(st.allies, 'hp');
    result.max = sum(setup.allies, 'maxHp');
    result.dead = st.allies.filter(m => m.hp <= 0).length;
    return st;
  };
  doBattle = function (setup, kind, log) {
    if (!setup.seed) setup.seed = Run.battleSeed();
    const row = {act:run.act, kind, setup, roomNo:run.roomNo, seed:run.seed,
      party:run.party, growth:history};
    const snap = JSON.parse(JSON.stringify(row));
    const r = oldBattle(setup, kind, log);
    out.fights.push({...snap, result});
    return r;
  };
  function collect(seed, save) {
    history = {};
    out = {seed, steps:[], fights:[]};
    const r = JSON.parse(realRun(seed, save));
    out.end = r.end;
    out.act = r.act;
    out.where = r.where;
    return out;
  }
  function late(save, index, ratio, draw) {
    if (draw) {
      for (const id of ['faVow','mlShield','thLend','cpLay','rgRed','wsCast']) {
        const card = GAME_CARDS[id];
        card.cost = 20;
        card.fx = [card.fx[0], {op:'drawIf',max:3,n:1}];
      }
    }
    Run.read(save);
    if (Run.inTown()) Run.leaveTown();
    run.act = 5;
    run.roomNo = index;
    for (const m of run.party.members) m.hp = Math.round(m.maxHp * 0.9);
    const table = GAME_ENCOUNTERS[5], list = [...table.first, ...table.two, ...table.three];
    for (const e of table.elite) for (const enemies of [e.base, e.strong]) list.push({enemies, elite:true});
    const item = list[index % list.length], kind = item.elite ? 'elite' : 'battle';
    const scale = ENEMY_SCALE.act[5];
    const original = {hp:scale.hp, atk:scale.atk};
    if (ratio) Object.assign(scale, {hp:10, atk:7});
    const setup = {allies:Party.battleAllies(run.party), grow:Level.party(run.party), relics:run.relics,
      gold:run.gold, food:run.food, terrain:[], scale:Run.scale(5,kind),
      enemies:item.enemies.map(key => Run.scaled(key, 5, kind)), seed:index * 7919 + 1};
    fight(setup);
    Object.assign(scale,original);
    const count = list => list.filter(id => GAME_CARDS[id].type === 'defense').length;
    return {...result, defense:[count(result.used),count(result.draw)]};
  }
  function replay(row, change) {
    const {party, setup, growth, roomNo, seed} = JSON.parse(JSON.stringify(row));
    run = {party, roomNo, seed};
    if (change === 'essence') {
      for (const m of party.members) {
        const hpRate = m.hp / m.maxHp;
        while (m.essences.length) Party.removeEssence(party, m.key, 0);
        m.hp = Math.max(1, Math.round(hpRate * m.maxHp));
      }
    } else if (change === 'gear') {
      for (const m of party.members) {
        for (const item of Gear.worn(m)) Gear.hpChange(m,item,-1);
        m.gear = {};
      }
    } else if (change === 'level') {
      for (const m of party.members) {
        const hpRate = m.hp / m.maxHp;
        const ups = growth[m.key] || [];
        if (ups.length !== Level.of(m)-1) throw new Error('레벨 기록 불일치 ' + seed);
        for (const stat of ups.slice().reverse()) {
          const g = Level.gives(m.lv--);
          m.maxHp -= g.hp;
          m[stat] -= g.stat;
        }
        m.hp = Math.max(1, Math.round(hpRate * m.maxHp));
      }
      party.ups = 0;
      setup.grow = Level.party(party);
    } else if (change === 'plain') {
      // 돌연변이는 조우 시 이미 적 수치에 들어간다. 여기서는 다른 지형만 제거한다.
      setup.terrain = [];
    } else if (change === 'solo') {
      setup.enemies = setup.enemies.slice(0,1);
    } else if (change === 'executioner' || change === 'noSweep') {
      setup.enemies = ['executioner','weeper'].map(k => Run.scaled(k,1,'elite'));
      setup.scale = Run.scale(1,'elite');
      setup.terrain = [];
    }
    setup.allies = Party.battleAllies(party);
    const chain = GAME_ENEMIES.executioner.acts.find(a => a.id === 'chain');
    const next = chain.next;
    if (change === 'noSweep') chain.next = null;
    try { fight(setup); } finally { chain.next = next; }
    return result;
  }
  return {hand, play, endPlay, collect, late, replay};
}

// 합쳐서 한 번만 컴파일한다. 브라우저 저장소에는 접근하지 않는다.
const rules = RULE_FILES.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n;\n');
// 자동 플레이의 실제 선택 지점만 관찰한다. 원본이 달라졌을 때 빈 통계로 넘어가지 않는다.
let ai = AI;
for (const [before, after] of [
  ['if (Run.inTown() && realStop)', process.argv.includes('--through5') ? 'if (Run.inTown() && run.act > 5)' : 'if (Run.inTown() && run.act > 2)'],
  ['tryDeal(st); var b = bestPlay(st);', 'obs.hand(st); tryDeal(st); var b = bestPlay(st);'],
  ['if (!playP(st, b.c.uid, b.p))', 'if (!obs.play(st, b.c, b.p))'],
  ['plays++; choosePending(st);', 'plays++; choosePending(st); obs.endPlay();']
]) {
  if (ai.split(before).length !== 2) throw new Error('real.js 측정 위치 확인 필요 ' + before);
  ai = ai.replace(before, after);
}
const make = new Function('localStorage', rules + '\n;' + ai + '\nconst obs = (' + observe + ')();return obs;');
const app = make({getItem(){return null;}, setItem(){}, removeItem(){}});
const [mode, first, last] = process.argv.slice(2);
if (mode === 'collect') {
  for (let i = Number(first); i < Number(last); i++) console.log(JSON.stringify(app.collect(1 + i * 7919)));
}
if (mode === 'act2') {
  for (const line of fs.readFileSync(first,'utf8').trim().split('\n')) {
    const {seed,enter} = JSON.parse(line);
    if (enter) console.log(JSON.stringify(app.collect(seed, enter)));
  }
}
if (mode === 'late') {
  const file = path.join(__dirname, 'act5', 'parties.json.gz');
  const saves = JSON.parse(require('zlib').gunzipSync(fs.readFileSync(file))).parties;
  for (let i = Number(first); i < Number(last); i++) {
    const save = saves[(i * 37) % saves.length];
    console.log(JSON.stringify([i,app.late(save,i,false,process.argv.includes('--draw')),...(process.argv.includes("--ratio") ? [app.late(save,i,true)] : [])]));
  }
}
if (mode === 'compare' || mode === 'early') {
  const runs = fs.readFileSync(first, 'utf8').trim().split('\n').map(line => JSON.parse(line));
  for (const r of runs) {
    // 판마다 2~3번째 또는 4번째 이후 일반 전투 하나. 이벤트 전투는 제외한다.
    const group = mode === 'early' ? r.fights.slice(1,3) : r.fights.slice(3);
    const x = group.find(f => f.act === 1 && f.kind === 'battle' && Array.isArray(f.setup.terrain) && f.setup.allies.length === 2);
    if (!x) continue;
    const list = ['same','essence','gear','level'];
    if (mode === 'compare') list.push('executioner','noSweep');
    if (x.setup.terrain.length) list.push('plain');
    if (x.setup.enemies.length > 1) list.push('solo');
    const results = Object.fromEntries(list.map(key => [key, app.replay(x,key)]));
    if (JSON.stringify(results.same) !== JSON.stringify(x.result)) throw new Error('원본 재현 실패 ' + r.seed);
    console.log(JSON.stringify({seed:r.seed,results}));
  }
}
