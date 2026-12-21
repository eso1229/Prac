// 전투 보상 (구현 26번): 골드, 정수 후보 3개 중 1개·넘기기, 엘리트·보스 제거, 몬스터 정수 중복, 첫 전투 보장 (content/essences.md "전투 정수 보상")
'use strict';
const { load, test, eq, ok } = require('../lib');

// 새 런 + 지도에서 종류별 칸 하나 (없으면 아무 칸의 종류를 바꾼다)
function newRun(seed) {
  const ev = load();
  ev(`run = Run.create(${seed || 3});
      function nodeOf(type, act) { var ks = Object.keys(runIndex).filter(function (k) { return runIndex[k].act === (act || 1); });
        var id = ks.find(function (k) { return runIndex[k].type === type; }) || ks.find(function (k) { return runIndex[k].type === 'battle'; }); runIndex[id].type = type; return runIndex[id]; }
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
    const c = ev('winAt("battle", ["ghoul", "archer"]); run.pendingReward.choices');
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

test('공용 등급: 지금은 일반 등급만 있어서 어떤 등급이 나와도 가까운 등급(일반)에서 채운다', () => {
  const ev = newRun();
  const c = ev(`var all = []; for (var i = 0; i < 50; i++) all = all.concat(Run.rewardChoices({ enemies: [] }, 'elite', 2)); all`);
  ok(c.every(k => ev(`GAME_ESSENCES['${k}'].grade`) === 'common'));
  ev(`GAME_ESSENCES.testLegend = { name: '시험', grade: 'legend', trait: { name: 't' }, cards: [] }; ESSENCE_GROUPS.common.push('testLegend');
    ['rare', 'epic'].forEach(function (g) { GAME_ESSENCES['t' + g] = { name: g, grade: g, trait: { name: 't' }, cards: [] }; ESSENCE_GROUPS.common.push('t' + g); })`);
  const n = ev(`var n = 0; for (var i = 0; i < 2000; i++) if (Run.commonPick('boss', 1, []) === 'testLegend') n++; n / 2000`);
  ok(n > 0.12 && n < 0.18, '보스 1막 레전더리 15% ' + n);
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
