// 시드 고정 난수. 같은 시드면 항상 같은 결과가 나온다 (테스트·저장·다시 보기용).
// 상태는 숫자 하나(r.s)라서 그대로 저장할 수 있다. 화면을 모른다.
const Rng = {
  // 새 난수 상태. seed가 없으면 지금 시각으로 만든다
  make: function (seed) {
    const s = (seed === undefined ? Date.now() : seed) >>> 0;
    return { seed: s, s: s };
  },
  // 0 이상 1 미만 (mulberry32)
  next: function (r) {
    r.s = (r.s + 0x6D2B79F5) >>> 0;
    let t = r.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  },
  // a 이상 b 이하 정수
  int: function (r, a, b) { return a + Math.floor(Rng.next(r) * (b - a + 1)); },
  // 목록에서 하나
  pick: function (r, list) { return list[Math.floor(Rng.next(r) * list.length)]; },
  // 가중치 뽑기: [[값, 가중치], ...]
  weighted: function (r, pairs) {
    let total = 0;
    pairs.forEach(function (p) { total += p[1]; });
    let x = Rng.next(r) * total;
    for (let i = 0; i < pairs.length; i++) { x -= pairs[i][1]; if (x < 0) return pairs[i][0]; }
    return pairs[pairs.length - 1][0];
  },
  // 목록을 제자리에서 섞고 돌려준다
  shuffle: function (r, list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Rng.next(r) * (i + 1));
      const t = list[i]; list[i] = list[j]; list[j] = t;
    }
    return list;
  },
};
