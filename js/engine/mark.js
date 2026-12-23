// 각인 (축복·저주) 규칙 (구현 42번, content/events.md "각인"). 화면을 모른다. 데이터는 data/events.js의 MARK_DATA
// 대원: m.marks = [{ key, left: 남은 전투 수 | 'act' | 'perm', hp?: 붙일 때 바꾼 최대 체력 }] (최대 4개, 같은 각인은 더 긴 지속만)
// 전투: Party.battleAllies가 marks를 넘기고, 유닛은 u.mods(받는·주는 피해, 받는 회복 %)와 u.mfx(합친 효과)를 갖는다
const Mark = {
  data: function (key) { return MARK_DATA[key] || null; },
  list: function (m) { return (m && m.marks) || []; },
  // 지속 비교용 값: 영구 > 막 끝까지 > 전투 수
  rank: function (left) { return left === "perm" ? 1e9 : left === "act" ? 1e6 : left; },
  // 붙이기. 한도(4)가 차면 붙지 않는다. 붙거나 길어지면 true
  add: function (m, key, left) {
    const d = Mark.data(key);
    if (!d || !m) return false;
    m.marks = m.marks || [];
    const old = m.marks.find(function (x) { return x.key === key; });
    if (old) { if (Mark.rank(left) <= Mark.rank(old.left)) return false; old.left = left; return true; }
    if (m.marks.length >= MARK_CONFIG.max) return false;
    const it = { key: key, left: left };
    if (d.fx.maxHp) { // 최대 체력: 붙일 때의 최대 체력 × k (버림)만큼 바꾸고, 사라질 때 되돌린다
      it.hp = Math.trunc(m.maxHp * d.fx.maxHp);
      m.maxHp = Math.max(1, m.maxHp + it.hp);
      m.hp = Math.max(1, Math.min(m.maxHp, m.hp + Math.max(0, it.hp)));
    }
    m.marks.push(it);
    return true;
  },
  remove: function (m, i) {
    const it = m.marks[i];
    if (!it) return null;
    if (it.hp) { m.maxHp = Math.max(1, m.maxHp - it.hp); m.hp = Math.max(1, Math.min(m.maxHp, m.hp)); }
    m.marks.splice(i, 1);
    return it;
  },
  // 전투를 마칠 때마다 전투 수 각인 -1 (0이면 사라진다)
  afterBattle: function (p) {
    p.members.forEach(function (m) {
      for (let i = Mark.list(m).length - 1; i >= 0; i--) {
        const it = m.marks[i];
        if (typeof it.left === "number") { it.left--; if (it.left <= 0) Mark.remove(m, i); }
      }
    });
  },
  // 막이 끝나면 '막 끝까지' 각인이 사라진다
  actEnd: function (p) {
    p.members.forEach(function (m) { for (let i = Mark.list(m).length - 1; i >= 0; i--) if (m.marks[i].left === "act") Mark.remove(m, i); });
  },
  // 합친 효과 { 효과: 합 }
  fxOf: function (marks) {
    const t = {};
    (marks || []).forEach(function (it) { const d = Mark.data(it.key); if (d) Object.keys(d.fx).forEach(function (k) { t[k] = (t[k] || 0) + d.fx[k]; }); });
    return t;
  },
  // 전투 유닛의 % 증감 (Fx.pct의 u.mods)
  mods: function (marks) { const f = Mark.fxOf(marks); return { dmgIn: f.dmgIn || 0, dmgOut: f.dmgOut || 0, healIn: f.healIn || 0 }; },
  // 살아 있는 대원의 효과 합 (두 칸 앞이 보일 확률·식량)
  partySum: function (p, key) { return p.members.reduce(function (n, m) { return n + (Mark.fxOf(m.marks)[key] || 0); }, 0); },
  // 전투 시작 (Combat.begin, 첫 턴 손패를 뽑기 전): 첫 턴 손패 ±
  beforeDraw: function (st) {
    st.handBonus = (st.handBonus || 0) + BattleState.living(st, "ally").reduce(function (n, u) { return n + ((u.mfx && u.mfx.hand1) || 0); }, 0);
  },
  // 전투 시작 (첫 턴이 열린 뒤): 동행 방어막, 역병 중독
  begin: function (st) {
    BattleState.living(st, "ally").forEach(function (u) {
      const f = u.mfx || {};
      if (f.startShield) Combat.gainShield(st, u, Math.floor(u.def * f.startShield));
      if (f.startPoison) Status.apply(st, u, "poison", Math.max(1, Math.floor(u.maxHp * f.startPoison)));
    });
  },
};
