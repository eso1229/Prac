// 이벤트 글 (2026-12-22, content/events.md "글 형식"): 조사, 대원 이름 넣기, 빠진 글이 없는지
'use strict';
const { load, test, eq, ok } = require('../lib');

test('조사: 받침에 따라 이/가·을/를·은/는·과/와·으로/로. ㄹ 받침은 "로", 태그와 괄호는 건너뛰고 숫자도 읽는다', () => {
  const ev = load();
  eq(ev('["아델", "마르타", "브란"].map(function (n) { return Josa.add(n, "이") + Josa.pick(n, "을") + Josa.pick(n, "은") + Josa.pick(n, "과") + Josa.pick(n, "으로"); })'),
    ['아델이을은과로', '마르타가를는와로', '브란이을은과으로']);
  eq(ev('[Josa.add("<b>정수</b>", "을"), Josa.add("거인의 정수+1", "을"), Josa.add("거인의 정수+2", "을"), Josa.add("대원 (갑)", "이")]'), ['<b>정수</b>를', '거인의 정수+1을', '거인의 정수+2를', '대원 (갑)이']);
});

test('이름 넣기: {앞} {고른} {걸린}이 대원 이름과 맞는 조사로 바뀐다. 파티가 없으면(도감) "대원"', () => {
  const ev = load();
  ev('Run.create(3); var M = run.party.members, plain = function (t) { return t.replace(/<[^>]*>/g, ""); }');
  eq(ev('plain(RunEvent.fill("{앞:이} 본다. {고른}.", { front: M[0], pick: M[1] })) === Josa.add(Party.fullName(M[0]), "이") + " 본다. " + Party.fullName(M[1]) + "."'), true);
  eq(ev('plain(RunEvent.fill("{걸린:은} 웃었다."))'), '대원은 웃었다.');
  ev('run.done = 1; run.food = 20; var n = Run.addRoom("event", true); n.event = { key: "brokenMirror", page: null }; Run.enter(n.id); n.event = { key: "brokenMirror", page: null }; var out = RunEvent.choose(0)');
  ok(ev('M.some(function (m) { return out.text.indexOf(Party.fullName(m)) >= 0 && out.lines.join().indexOf(Party.fullName(m)) >= 0; })'), '글의 이름과 피해를 받은 대원이 같다');
});

test('이벤트 글: 떠나는 것을 뺀 모든 선택지에 결과 글이 있고, {고른}은 대원을 고를 때(또는 앞 장면에서 골랐을 때)만, {걸린}은 무작위 대원이 걸릴 때만 쓴다', () => {
  const ev = load();
  const bad = ev(`(function () { var bad = [];
    Object.keys(GAME_EVENTS).forEach(function (k) { var d = GAME_EVENTS[k]; if (d.dev) return;
      var root = {}, todo = [null].concat((d.starts || []).map(function (s) { return s.page; })); // root = 대원을 고르지 않고도 닿는 장면
      while (todo.length) { var p = todo.pop(); if (root[p]) continue; root[p] = 1;
        (p ? d.pages[p] : d).choices.forEach(function (c) { if (c.pick !== "member") [c].concat(c.roll || []).forEach(function (x) { todo = todo.concat(x.go || []); }); }); }
      [null].concat(Object.keys(d.pages || {})).forEach(function (pg) { var s = pg ? d.pages[pg] : d, had = !root[pg];
        if (!s.text || (had ? /걸린/ : /고른|걸린/).test((s.text.match(/\\{[^}]*\\}/g) || []).join())) bad.push(k + " 장면");
        s.choices.forEach(function (c) { if (c.leave) return;
          (c.roll || [c]).forEach(function (x) { var t = x.text || "", tok = (t.match(/\\{[^}]*\\}/g) || []);
            if (!t) bad.push(k + " " + c.label + " 글 없음");
            if (tok.some(function (y) { return !/^\\{(앞|고른|걸린)(:(이|을|은|과|으로))?\\}$/.test(y); })) bad.push(k + " " + c.label + " 표시 " + tok);
            var mem = had || c.pick === "member" || (c.pick && c.pick.ess === "equipped");
            if (/\\{고른/.test(t) && !mem) bad.push(k + " " + c.label + " 고른 대원 없음");
            if (/\\{걸린/.test(t) && !(x.fx || []).some(function (f) { return f.who === "random"; })) bad.push(k + " " + c.label + " 걸린 대원 없음");
          }); }); }); });
    return bad; })()`);
  eq(bad, []);
});
