// 적 행동 기본 (구현 7번): 확률 행동표, 예고 공개, 대상 확률, 턴 처리 순서, 방어막 소멸
'use strict';
const { load, test, eq, ok } = require('../lib');

// 시험용 적을 덧붙여 전투를 연다. enemies = 적 key 목록, n = 아군 수
function setup(enemies, n, seed) {
  const ev = load();
  ev(`GAME_ENEMIES.hitter = { name: '때리는 적', hp: 50, atk: 10, acts: [{ id: 'hit', name: '때리기', w: 1, target: 'ally', fx: [{ op: 'dmg', kind: 'phys', stat: 'atk', k: 1.0 }] }] };
      GAME_ENEMIES.guard = { name: '막는 적', hp: 50, def: 10, acts: [{ id: 'wall', name: '막기', w: 1, target: 'self', fx: [{ op: 'shield', stat: 'def', k: 1.0 }] }] };
      GAME_ENEMIES.mostly = { name: '고집쟁이', hp: 50, atk: 1, acts: [
        { id: 'same', name: '같은 것', w: 99, target: 'self', fx: [] }, { id: 'other', name: '다른 것', w: 1, target: 'self', fx: [] }] };
      var names = ['갑', '을', '병', '정'];
      var st = Combat.begin({ seed: ${seed || 3}, allies: names.slice(0, ${n || 2}).map(function (x) { return { key: x, name: x }; }),
        enemies: ${JSON.stringify(enemies)}.map(function (k) { return { key: k }; }), deck: [] });`);
  return ev;
}

test('전투 시작(첫 아군 턴)에 적마다 다음 행동을 고르고 공개한다', () => {
  const ev = setup(['dummy', 'straw', 'smasher']);
  eq(ev('st.enemies.every(function (u) { return u.intent && u.intent.act; })'), true);
  const kinds = ev(`Events.take(st).filter(function (e) { return e.type === 'intent'; }).length`);
  eq(kinds, 3);
});

test('적 데이터의 스탯을 쓴다 (적지 않은 스탯은 0)', () => {
  const ev = setup(['straw']);
  eq(ev('[st.enemies[0].name, st.enemies[0].maxHp, st.enemies[0].atk, st.enemies[0].def]'), ['짚단', 30, 5, 0]);
});

test('턴 종료하면 적이 예고한 대로 행동한다 (방어막이 먼저 막는다)', () => {
  const ev = setup(['hitter'], 1);
  ev('st.allies[0].shield = 4; Combat.endTurn(st)');
  eq(ev('st.allies[0].hp'), 94, '피해 10 중 4는 방어막');
  eq(ev('st.allies[0].shield'), 0);
  eq(ev('st.turn'), 2);
});

test('적 방어막은 그 적의 다음 턴 시작에 사라진다 (아군 턴 동안은 남는다)', () => {
  const ev = setup(['guard']);
  ev('Combat.endTurn(st)');
  eq(ev('st.enemies[0].shield'), 10, '적 턴에 얻은 방어막이 아군 턴에 남아 있다');
  ev('Combat.endTurn(st)');
  eq(ev('st.enemies[0].shield'), 10, '사라진 뒤 다시 막기로 10');
  const ev2 = setup(['hitter']);
  ev2('st.enemies[0].shield = 7; Combat.endTurn(st)');
  eq(ev2('st.enemies[0].shield'), 0);
});

test('적은 1번 칸부터 차례로 행동한다', () => {
  const ev = setup(['hitter', 'guard', 'hitter']);
  ev('Events.take(st); Combat.endTurn(st)');
  eq(ev(`Events.take(st).filter(function (e) { return e.type === 'enemy_act'; }).map(function (e) { return st.enemies.find(function (u) { return u.uid === e.unit; }).pos; })`), [1, 2, 3]);
});

test('적의 1명 공격은 칸과 상관없이 모두 같은 확률이다 (2명 50%씩, 4명 25%씩)', () => {
  const ev = setup(['hitter'], 2, 99);
  const c2 = ev(`var n = [0, 0]; for (var i = 0; i < 4000; i++) n[Combat.aimAlly(st, st.enemies[0]).pos - 1]++; n`);
  c2.forEach((c, i) => ok(Math.abs(c / 4000 - 0.5) < 0.03, `2명 ${i + 1}칸 ${c / 40}%`));
  const ev4 = setup(['hitter'], 4, 99);
  const c4 = ev4(`var n = [0, 0, 0, 0]; for (var i = 0; i < 8000; i++) n[Combat.aimAlly(st, st.enemies[0]).pos - 1]++; n`);
  c4.forEach((c, i) => ok(Math.abs(c / 8000 - 0.25) < 0.03, `4명 ${i + 1}칸 ${c / 80}%`));
});

test('쓰러진 대원은 빼고 남은 대원이 같은 확률이다', () => {
  const ev = setup(['hitter'], 3, 5);
  const c = ev(`st.allies[0].hp = 0; var n = {}; for (var i = 0; i < 4000; i++) { var u = Combat.aimAlly(st, st.enemies[0]); n[u.name] = (n[u.name] || 0) + 1; } n`);
  eq(c['갑'], undefined);
  ok(Math.abs(c['을'] / 4000 - 0.5) < 0.03, `을 ${c['을'] / 40}%`);
});

test('1명 공격에는 칸 제한이 없다: 카드는 적 아무나, 적의 행동은 아군 아무나 (시험용 데이터 제외)', () => {
  const ev = load();
  eq(ev(`Object.keys(GAME_CARDS).filter(function (k) { return k.indexOf('dev') !== 0 && ['enemy1', 'enemy12', 'enemyBack'].indexOf(GAME_CARDS[k].target) >= 0; })`), []);
  const src = ['game_enemies', 'game_bosses', 'game_temp'].map((n) => require('fs').readFileSync(require('path').join(__dirname, '../../data', n + '.js'), 'utf8')).join('');
  ok(!/target: "ally(Front|Back)"/.test(src), '맨 앞·맨 뒤만 노리는 적 행동이 없다');
});

test('도발한 아군이 있으면 그 아군을 노린다', () => {
  const ev = setup(['hitter'], 3);
  ev('st.allies[2].status.taunt = 2; Combat.endTurn(st)');
  eq(ev('st.allies.map(function (u) { return u.hp; })'), [100, 100, 92], '도발 중인 아군은 받는 피해 -20%');
});

test('예고: 힘 모으기 다음 턴에 분쇄를 고정하고, 대상을 미리 공개한다', () => {
  const ev = setup(['smasher'], 3);
  ev(`st.enemies[0].intent = { act: 'gather', target: null }; Combat.endTurn(st)`);
  eq(ev('st.enemies[0].intent.act'), 'smash');
  const t = ev('st.enemies[0].intent.target');
  ok(t, '분쇄는 대상을 미리 정한다');
  ev('Combat.endTurn(st)');
  eq(ev(`st.allies.find(function (u) { return u.uid === ${t}; }).hp`), 84, '예고한 대상이 ATK×2 = 16을 맞는다');
});

test('예고한 대상이 쓰러졌으면 다시 고른다', () => {
  const ev = setup(['smasher'], 2);
  ev(`st.enemies[0].intent = { act: 'smash', target: st.allies[0].uid }; st.allies[0].hp = 0; Combat.endTurn(st)`);
  eq(ev('st.allies[1].hp'), 84);
});

test('같은 행동은 3번 연속 나오지 않는다 (연계는 예외)', () => {
  const ev = setup(['mostly']);
  ev('GAME_RULES.turnLimit.start = 999'); // 60턴을 돌려 보려고 턴 제한을 끈다
  const seq = ev(`var s = []; for (var i = 0; i < 60; i++) { s.push(st.enemies[0].intent.act); Combat.endTurn(st); } s`);
  for (let i = 2; i < seq.length; i++) ok(!(seq[i] === seq[i - 1] && seq[i] === seq[i - 2]), `${i}번째에 3연속`);
  ok(seq.filter(x => x === 'same').length > 30, '가중치가 큰 행동이 대부분');
});

test('아군이 모두 쓰러지면 패배', () => {
  const ev = setup(['hitter'], 1);
  ev('st.allies[0].hp = 5; Combat.endTurn(st)');
  eq(ev('st.over'), 'lose');
  eq(ev('st.turn'), 1, '패배하면 다음 턴이 오지 않는다');
});
