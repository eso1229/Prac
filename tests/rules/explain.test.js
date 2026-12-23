// 눌러서 보는 설명 (js/explain.js, 2026-12-23): 새 적·기믹·지형을 넣어도 설명 글이 빠지지 않게 데이터로 확인한다
const { load, test, eq, ok } = require('../lib');

test('설명: 적의 모든 행동 종류에 예고 설명이 있다', () => {
  const ev = load();
  eq(ev(`(function () {
    const miss = [];
    Object.keys(GAME_ENEMIES).forEach(function (k) { const d = GAME_ENEMIES[k];
      [d.acts || [], d.extraActs || []].concat(Object.values(d.posActs || {}), (d.phases || []).map(function (p) { return p.acts || []; })).forEach(function (l) {
        l.forEach(function (a) { const kd = Combat.actKind(a); if (!TEXT.explain.intent[kd] && miss.indexOf(kd) < 0) miss.push(kd); }); }); });
    return miss; })()`), []);
});

test('설명: 칸에 보이는 수치(타종·판결 등)마다 설명이 있다', () => {
  const ev = load();
  eq(ev('Object.keys(TEXT.boss.gauge).filter(function (k) { return !TEXT.explain.gauge[k]; })'), []);
});

test('설명: 지형·각인·유물·조각 방에 모두 설명 글이 있고, 숫자는 데이터에서 온다', () => {
  const ev = load();
  eq(ev('Object.keys(GAME_TERRAIN).filter(function (k) { return !GAME_TERRAIN[k].desc || !GAME_TERRAIN[k].line; })'), []);
  eq(ev('Object.keys(MARK_DATA).filter(function (k) { return !MARK_DATA[k].desc; })'), []);
  eq(ev('Object.keys(GAME_RELICS).filter(function (k) { return !GAME_RELICS[k].desc; })'), []);
  eq(ev('Object.keys(PIECE_CONFIG.kinds).filter(function (k) { return !TEXT.explain.note["piece_" + k]; })'), []);
  ev('Object.keys(TEXT.explain.note).map(function (k) { return [k, TEXT.explain.note[k].d()]; })').forEach(([k, l]) => ok(l.length && l.every(x => x && !/undefined|NaN/.test(x)), k));
  ok(ev('GAME_RULES.turnLimit.start = 40; TEXT.explain.note.limit.d()[0]').startsWith('40턴'), '잿바람 턴 수');
});
