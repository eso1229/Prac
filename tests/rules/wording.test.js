// 화면에 보이는 설명 글 (2026-12-23 사용자 요청): 설정집 기호와 줄임말을 쓰지 않는다. 말투 규칙은 content/world.md "설명 글 규칙"
'use strict';
const { load, test, eq, ok } = require('../lib');

test('설명 글: 특성·강화·상태·키워드·유물·환경·장비·적 특징·이벤트 선택지에 ATK× 같은 기호, "턴당"·"전투당"·"1종당"이 없다', () => {
  const ev = load();
  const all = ev(`(function () {
    var out = [], add = function (t) { if (typeof t === "string") out.push(t); };
    [GAME_STATUS, GAME_RELICS, GAME_TERRAIN, MARK_DATA].forEach(function (o) { Object.keys(o).forEach(function (k) { add(o[k].desc); }); });
    Object.keys(GAME_KEYWORDS).forEach(function (k) { add(GAME_KEYWORDS[k]); });
    Object.keys(GAME_ESSENCES).forEach(function (k) { add(GAME_ESSENCES[k].trait && GAME_ESSENCES[k].trait.desc); });
    Object.keys(ESSENCE_UP).forEach(function (k) { ESSENCE_UP[k].forEach(function (s) { add(s.d); }); });
    Object.keys(GAME_EQUIPMENT).forEach(function (k) { (GAME_EQUIPMENT[k].fxText || []).forEach(function (x) { add(x[1]); }); add(GAME_EQUIPMENT[k].up3Text); });
    Object.keys(GAME_ENEMIES).forEach(function (k) { add(GAME_ENEMIES[k].passiveDesc); });
    JSON.stringify(GAME_EVENTS, function (key, v) { if (key === "hint") add(v); return v; });
    return out;
  })()`);
  ok(all.length > 350, '글 수 ' + all.length);
  eq(all.filter(t => /ATK|MAG|DEF|턴당|전투당|1종당|스택형/.test(t)), []);
});

test('"감소"는 키워드가 아니다. 디버프를 줄이는 카드 글은 "N턴 줄이기"', () => {
  const ev = load();
  eq(ev('GAME_KEYWORDS["감소"] === undefined'), true);
  eq(ev('["weak", "poison", "freeze"].map(function (k) { return TEXT.fx.reduce(2, { key: k, n: 2 }); })'), ['약화 2턴 줄이기', '중독 2 줄이기', '빙결 2스택 줄이기']);
});
