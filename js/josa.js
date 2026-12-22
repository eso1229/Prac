// 조사 맞추기: 앞말의 받침에 따라 이/가, 을/를, 은/는, 과/와, 으로/로를 고른다. 문장은 data/text.js와 이벤트 글(data/events.js)에 있다
const Josa = {
  PAIR: { "이": ["이", "가"], "을": ["을", "를"], "은": ["은", "는"], "과": ["과", "와"], "으로": ["으로", "로"] },
  // 받침 번호 (0 = 없음, 8 = ㄹ). 태그와 괄호·기호는 건너뛰고 마지막 한글·숫자를 본다
  last: function (word) {
    const s = String(word).replace(/<[^>]*>/g, "").replace(/[^가-힣0-9]/g, ""), c = s.charCodeAt(s.length - 1);
    if (!s) return 0;
    return c >= 0xac00 ? (c - 0xac00) % 28 : [21, 8, 0, 16, 0, 0, 1, 8, 8, 0][c - 48]; // 영일이삼사오육칠팔구
  },
  pick: function (word, kind) { const n = Josa.last(word), p = Josa.PAIR[kind]; return p[n && !(kind === "으로" && n === 8) ? 0 : 1]; },
  add: function (word, kind) { return word + Josa.pick(word, kind); },
};
