// 전투 보상 (구현 26번): 골드, 정수 후보 3개 중 1개·넘기기, 엘리트·보스 제거, 몬스터 정수 중복, 첫 전투 보장 (content/essences.md "전투 정수 보상")
'use strict';
const { load, test, eq, ok } = require('../lib');

// 새 런 + 지도에서 종류별 칸 하나 (없으면 아무 칸의 종류를 바꾼다)
function newRun(seed) {
  const ev = load();
  ev(`run = Run.create(${seed || 3});
      function nodeOf(type, act) { run.act = act || 1; run.rooms = []; return Run.addRoom(type, true); }
      function winAt(type, enemies, act) { var n = nodeOf(type, act); run.inNode = n.id;
        var st = { over: 'win', gold: 0, food: 0, allies: run.party.members.map(function (m) { return { key: m.key, hp: m.hp }; }), enemies: enemies.map(function (k) { return { key: k }; }) };
        return Run.afterBattle(st); }
      function grade(k) { return GAME_ESSENCES[k].grade; }`);
  return ev;
}
const MONS = ['ghoul', 'archer', 'weeper'];

test('골드: 일반 45 / 엘리트 100 / 보스 250 (2막 300). 전투 중 얻은 금화도 함께', () => {
  const ev = newRun();
  eq(ev('[Run.battleGold("battle", 1), Run.battleGold("elite", 1), Run.battleGold("boss", 1), Run.battleGold("boss", 2), Run.battleGold("boss", 3)]'), [45, 100, 250, 300, 350]);
  ev('winAt("battle", ["ghoul"])');
  eq(ev('[run.gold, run.pendingReward.gold]'), [45, 45]);
  ev('Run.takeReward(null); winAt("elite", ["gatekeeper"])');
  eq(ev('run.gold'), 145);
});

test('후보 3개는 서로 다르고, 넘기면 아무것도 받지 않는다', () => {
  const ev = newRun();
  for (let i = 0; i < 20; i++) {
    const c = ev(`Run.rewardChoices({ enemies: [{ key: 'ghoul' }, { key: 'archer' }, { key: 'weeper' }] }, 'battle', 1)`);
    eq(c.length, 3); eq(new Set(c).size, 3, JSON.stringify(c));
  }
  ev('winAt("battle", ["ghoul"]); Run.takeReward(null)');
  eq(ev('[run.pendingReward, run.party.inv.length, run.party.members[0].essences.length]'), [null, 0, 0]);
});

test('일반 전투: 1번 자리 70%·2번 자리 30%(따로 굴림)가 몬스터 정수, 나머지는 공용 (첫 전투가 아닐 때)', () => {
  const ev = newRun();
  const r = ev(`run.wins = 1; var a = 0, b = 0, N = 2000;
    for (var i = 0; i < N; i++) { var c = Run.rewardChoices({ enemies: [{ key: 'ghoul' }, { key: 'archer' }] }, 'battle', 1);
      var m = c.filter(function (k) { return !!GAME_ENEMIES[k]; }).length; if (m >= 1) a++; if (m >= 2) b++;
      if (!c.every(function (k, j) { return j < m ? !!GAME_ENEMIES[k] : ESSENCE_GROUPS.common.indexOf(k) >= 0; })) throw new Error('자리 순서 ' + c); }
    [a / N, b / N]`);
  ok(r[0] > 0.75 && r[0] < 0.83, '몬스터 1개 이상: 0.7 + 0.3×0.3 ' + r[0]);
  ok(r[1] > 0.18 && r[1] < 0.24, '둘 다 몬스터 (0.7×0.3) ' + r[1]);
});

test('런의 첫 전투: 1번 자리가 반드시 그 전투의 몬스터 정수', () => {
  for (let s = 1; s <= 15; s++) {
    const ev = newRun(s);
    const c = ev('winAt("battle", ["ghoul", "archer"]); (Run.node(run.inNode)?.graveReward || run.pendingReward).choices');
    ok(c[0] === 'ghoul' || c[0] === 'archer', s + ' ' + JSON.stringify(c));
    eq(ev('run.wins'), 1);
  }
});

test('엘리트: 1번 자리 그 엘리트 정수, 나머지 공용. 보스: 1번 보스 정수, 2번 이번 막 엘리트 정수, 3번 공용', () => {
  const ev = newRun();
  for (let i = 0; i < 10; i++) {
    const e = ev(`Run.rewardChoices({ enemies: [{ key: 'ghoul' }, { key: 'executioner' }] }, 'elite', 1)`);
    eq(e[0], 'executioner'); ok(e.slice(1).every(k => ev(`ESSENCE_GROUPS.common.indexOf('${k}') >= 0`)), JSON.stringify(e));
    const b = ev(`Run.rewardChoices({ enemies: [{ key: 'graveKeeper' }, { key: 'ashBride' }, { key: 'corpsePriest' }] }, 'boss', 1)`);
    eq(b[0], 'ashBride'); ok(ev(`ESSENCE_GROUPS.act1Elite.indexOf('${b[1]}') >= 0`), JSON.stringify(b)); ok(ev(`ESSENCE_GROUPS.common.indexOf('${b[2]}') >= 0`));
  }
});

test('공용 등급: 4등급이 모두 있고 등급표 확률대로 나온다 (보스 1막 15/40/30/15). 그 등급이 다 떨어지면 가까운 아래 등급에서 채운다', () => {
  const ev = newRun();
  const c = ev(`var all = []; for (var i = 0; i < 50; i++) all = all.concat(Run.rewardChoices({ enemies: [] }, 'elite', 2)); all`);
  ok(c.every(k => ['common', 'rare', 'epic', 'legend'].indexOf(ev(`GAME_ESSENCES['${k}'].grade`)) >= 0));
  const r = ev(`var n = { common: 0, rare: 0, epic: 0, legend: 0 }; for (var i = 0; i < 4000; i++) n[GAME_ESSENCES[Run.commonPick(REWARD_CONFIG.grades.boss[1], [])].grade]++; n`);
  [['common', 0.15], ['rare', 0.40], ['epic', 0.30], ['legend', 0.15]].forEach(([g, p]) => ok(Math.abs(r[g] / 4000 - p) < 0.03, g + ' ' + r[g] / 4000));
  const fb = ev(`var taken = ESSENCE_GROUPS.legend1.slice(), n = 0; for (var i = 0; i < 500; i++) if (GAME_ESSENCES[Run.commonPick([0, 0, 0, 100], taken)].grade === 'epic') n++; n`);
  eq(fb, 500, '레전더리가 모두 빠지면 에픽');
});

test('몬스터 정수 중복: 살아 있는 대원이 모두 가지면 후보에서 빠지고, 한 명이라도 없으면 나온다', () => {
  const ev = newRun();
  ev('run.wins = 0; run.party.members.forEach(function (m) { m.essences.push({ key: "ghoul", lv: 0 }); })');
  for (let i = 0; i < 10; i++) eq(ev(`Run.rewardChoices({ enemies: [{ key: 'ghoul' }] }, 'battle', 1).indexOf('ghoul')`), -1);
  ev('run.party.members[1].essences = []');
  eq(ev(`Run.rewardChoices({ enemies: [{ key: 'ghoul' }] }, 'battle', 1)[0]`), 'ghoul');
});

test('고르기: 대원에게 바로 장착(미리보기와 같은 기본 카드 변화), 같은 정수가 있는 대원·슬롯이 찬 대원은 안 된다, 보유 칸으로도 갈 수 있다', () => {
  const ev = newRun();
  ev('winAt("battle", ["ghoul", "archer"]); var k = run.pendingReward.choices[0], M = run.party.members');
  ok(ev('Run.takeReward(k, M[0].key)'));
  eq(ev('[M[0].essences.length, M[0].essences[0].key === k, run.pendingReward]'), [1, true, null]);
  ev('Run.resolve; run.pendingReward = { gold: 0, loot: 0, choices: [k, "hunter", "cook"], remove: false }');
  ok(!ev('Run.takeReward(k, M[0].key)'), '같은 정수는 한 대원에 1개');
  eq(ev('Party.blockFor(M[0], k)'), ev('TEXT.party.sameEssence'));
  ev('M[1].essences = [{ key: "a", lv: 0 }, { key: "b", lv: 0 }, { key: "c", lv: 0 }, { key: "d", lv: 0 }]');
  eq(ev('Party.blockFor(M[1], "hunter")'), ev('TEXT.party.slotsFull'));
  ok(ev('Run.takeReward("hunter", "inv")'));
  eq(ev('[run.party.inv.length, run.party.inv[0].key]'), [1, 'hunter']);
});

test('제거: 엘리트·보스 보상만. 후보 대신 장착 정수 1개를 없애고, 부푼 몸이면 늘었던 최대 체력도 빠진다', () => {
  const ev = newRun();
  ev('winAt("battle", ["ghoul"])');
  eq(ev('[run.pendingReward.remove, Run.removeReward("x", 0)]'), [false, null]);
  ev('Run.takeReward(null); var M = run.party.members; M[0].essences.push({ key: "ghoul", lv: 0 }); Party.equipNew(run.party, M[0].key, "bloated"); winAt("elite", ["gatekeeper"])');
  eq(ev('[run.pendingReward.remove, M[0].maxHp]'), [true, 135]);
  eq(ev('Run.removeReward(M[0].key, 1).key'), 'bloated');
  eq(ev('[M[0].essences.map(function (e) { return e.key; }), M[0].maxHp, M[0].hp <= M[0].maxHp, run.pendingReward]'), [['ghoul'], 100, true, null]);
});

test('저장: 보상 대기 중 저장·불러오기, 26번 전 저장(후보 목록만)도 읽는다', () => {
  const ev = newRun();
  ev('winAt("elite", ["gatekeeper"]); var t = Run.write(); var keep = JSON.stringify(run.pendingReward); Run.read(t)');
  eq(ev('JSON.stringify(run.pendingReward) === keep'), true);
  ev('var o = JSON.parse(Run.write()); o.run.pendingReward = ["ghoul", "hunter", "cook"]; delete o.run.gold; delete o.run.wins; Run.read(JSON.stringify(o))');
  eq(ev('[run.pendingReward.choices.length, run.pendingReward.remove, run.gold, run.wins]'), [3, false, 0, 0]);
});

test('1막 일반 보상: 최근 두 번 지나친 공용 후보만 피한다. 선택 실패·저장·넘기기와 기한 만료', () => {
  const ev = newRun();
  eq(ev('REWARD_CONFIG.grades.battle[1]'), [50, 40, 9, 1]);
  ev('REWARD_CONFIG.grades.battle[1]=[100,0,0,0]; winAt("battle",["ghoul"]); var first=run.pendingReward.choices.slice(1)');
  ok(!ev('Run.takeReward(first[0],"missing")'));
  ok(ev('!run.recentPasses && Run.read(Run.write()) && Run.takeReward(first[0],"inv")'));
  eq(ev('run.recentPasses'), [[ev('first[1]')]]);
  ev('winAt("battle",[]); var second=run.pendingReward.choices.slice(); Run.takeReward(null)');
  ok(ev('!second.includes(first[1]) && Run.read(Run.write())'));
  eq(ev('run.recentPasses'), ev('[[first[1]],second]'));
  ev('winAt("battle",[]); var third=run.pendingReward.choices.slice(); Run.takeReward(null)');
  ok(ev('third.every(k=>k!==first[1] && !second.includes(k))'));
  eq(ev('run.recentPasses'), ev('[second,third]'));
  ok(ev('Run.create(8); !run.recentPasses'));
});

test('1막 공용 후보: 보유·장착한 정수는 다시 나오고 같은 등급 대안이 없으면 지나친 후보도 허용한다', () => {
  const ev = newRun();
  ev(`var legends=ESSENCE_GROUPS.common.filter(k=>grade(k)==="legend");
    run.recentPasses=[legends.slice(0,3)]; Party.gain(run.party,legends[0]);
    Party.equipNew(run.party,run.party.members[0].key,legends[1]);
    REWARD_CONFIG.grades.battle[1]=[0,0,0,100]`);
  eq(ev('Run.rewardChoices({enemies:[]},"battle",1).sort()'), ev('[legends[0],legends[1],legends[3]].sort()'));
  const choices = ev('Run.rewardChoices({enemies:[]},"battle",1,[legends[3]])');
  eq(choices.sort(), ev('legends.slice(0,3).sort()'));
});

test('1막 일반 전투 기록은 엘리트·보스·2막 전투·상자와 별개이며 일반 전투에서만 쌓인다', () => {
  const ev = newRun();
  ev(`var history=[ESSENCE_GROUPS.common.slice(0,3)], state=run.rng.s;
    function sample() {
      run.rng.s=state;
      return Array.from({length:30},()=>["elite","boss","battle"].map(t=>Run.rewardChoices({enemies:[]},t,t==="battle"?2:1)));
    }
    var baseline=sample(); run.recentPasses=history`);
  eq(ev('sample()'), ev('baseline'));
  ev('run.pendingReward={src:"chest",choices:history[0]}; Run.takeReward(null); winAt("elite",["gatekeeper"]); Run.takeReward(null); winAt("battle",[],2); Run.takeReward(null)');
  eq(ev('run.recentPasses'), ev('history'));
});
