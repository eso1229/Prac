// 키워드 표시 (구현 16번, content/ui.md U14·U55): 글 속 키워드를 굵게 한다. 누르면 뜨는 설명은 js/explain.js. 화면 전용.
// 키워드 목록 = data/keywords.js + 상태 이상 이름(data/game_status.js)
const Kw = {
  _list: null,
  // [{ name, desc, type }] 긴 이름부터 ("방어막 파괴"가 "방어막"보다 먼저)
  list: function () {
    if (Kw._list) return Kw._list;
    const l = Object.keys(GAME_KEYWORDS).map(function (n) { return { name: n, desc: GAME_KEYWORDS[n], type: "kw" }; });
    Object.keys(GAME_STATUS).forEach(function (k) { const s = GAME_STATUS[k]; l.push({ name: s.name, desc: s.desc, type: s.type, statusKey: k }); });
    l.sort(function (a, b) { return b.name.length - a.name.length; });
    Kw._re = new RegExp(l.map(function (k) { return k.name; }).join("|"), "g");
    return (Kw._list = l);
  },
  get: function (name) { return Kw.list().find(function (k) { return k.name === name; }) || null; },
  // 퍼센트 기호 뒤에서 조사가 다음 줄 첫 글자로 떨어지는 것을 막는다.
  keepPercent: function (html) {
    return html.replace(/<[^>]*>|[+−-]?\d+(?:\.\d+)?%[가-힣]+/g, part =>
      part.startsWith("<") ? part : '<span class="fx-value">' + part + '</span>');
  },
  // 글(HTML)의 키워드를 <b class="kw"> 로 감싼다. 키워드는 한글이라 태그 속 영문 속성과 겹치지 않는다
  mark: function (html) {
    Kw.list();
    return Kw.keepPercent(html).replace(Kw._re, function (m) { return '<b class="kw" data-kw="' + m + '">' + m + "</b>"; });
  },
  // 글에 나오는 키워드 (나온 순서, 중복 없이)
  find: function (html) {
    Kw.list();
    const out = [];
    (html.replace(/<[^>]*>/g, " ").match(Kw._re) || []).forEach(function (m) { if (out.indexOf(m) < 0) out.push(m); });
    return out.map(Kw.get);
  },
  // 설명 한 줄
  line: function (k) { return '<b class="kw-' + k.type + '">' + signArt(k.statusKey) + k.name + "</b> · " + k.desc; },
  // 길게 누르기 (U14): ms 동안 누르고 있으면 onLong. 그 뒤 따라오는 click은 한 번 막는다
  longPress: function (el, onLong, ms) {
    let timer = null;
    const stop = function () { clearTimeout(timer); timer = null; };
    el.addEventListener("pointerdown", function () {
      el._long = false;
      stop();
      timer = setTimeout(function () { el._long = true; onLong(); }, ms || 450);
    });
    ["pointerup", "pointerleave", "pointercancel"].forEach(function (t) { el.addEventListener(t, stop); });
    el.addEventListener("contextmenu", function (ev) { ev.preventDefault(); });
    el.addEventListener("click", function (ev) { if (el._long) { el._long = false; ev.stopImmediatePropagation(); ev.preventDefault(); } }, true);
    return stop;
  },
};
