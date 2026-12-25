// 도감 자료 (구현 60번): 게임에 나오는 것이 빠짐없이, 한 번씩, 개발용 없이 들어간다
const { load, test, eq, ok } = require('../lib');
const keys = (ev, tab) => ev(`[].concat.apply([], Codex.groups("${tab}").map(function (g) { return g.keys; }))`);

test('도감: 탭 6개에 겹치는 것이 없고, 개발용·임시 자료가 없다', () => {
  const ev = load();
  ev('Codex.TABS').forEach(t => { const l = keys(ev, t); ok(l.length > 20, t); eq(new Set(l).size, l.length, t + ' 겹침'); ok(!l.some(k => /^(dev|temp)/.test(k)), t + ' 개발용'); });
});

test('도감: 정수·유물·장비·이벤트가 빠짐없이 들어간다', () => {
  const ev = load(), miss = (tab, data) => ev(`Object.keys(${data})`).filter(k => !/^(dev|temp)/.test(k) && keys(ev, tab).indexOf(k) < 0);
  eq([miss('ess', 'GAME_ESSENCES'), miss('relic', 'GAME_RELICS'), miss('gear', 'GAME_EQUIPMENT'), miss('event', 'GAME_EVENTS')], [[], [], [], []]);
  eq(ev('Object.keys(GAME_ENEMIES).filter(function (k) { return !DEV_ENEMIES[k] && !TEMP_ENEMIES[k]; })').filter(k => keys(ev, 'enemy').indexOf(k) < 0), [], '적');
});

test('도감 적: 스탯은 처음 만나는 막의 보정이 들어간 값, 보스는 페이즈·칸마다 행동표, 드랍은 정수와 고유 장비', () => {
  const ev = load();
  eq(ev('["graveKeeper", "gatekeeper", "funeralBell", "cryptKnight", "moonStatue"].map(function (k) { var p = Codex.place(k); return p.act + p.type; })'), ['1battle', '1elite', '1boss', '2battle', '2boss']);
  eq(ev('[Codex.unit("graveKeeper").maxHp, Codex.unit("graveKeeper").atk]'), ev('[Run.scaled("graveKeeper", 1, "battle").hp, Run.scaled("graveKeeper", 1, "battle").atk]'));
  eq(ev('Codex.unit("risenBone").maxHp === GAME_ENEMIES.risenBone.hp'), true, '소환체는 보정이 없다');
  eq(ev('[Codex.tables("ashBride").length, Codex.tables("choirMaster").map(function (t) { return t.kind + t.n; }).join()]'), [3, 'pos3,pos2,pos1,phase2']);
  eq(ev('[Codex.dropEss("moonStatue"), Codex.dropGear("moonStatue").length, Codex.dropEss("risenBone"), Codex.dropEss("lostHost")]'), ['sunStatue', 3, null, null]);
});

test('화면 코드가 쓰는 글(TEXT.묶음.이름)이 data/text.js에 모두 있다', () => {
  const fs = require('fs'), path = require('path'), { ROOT } = require('../lib'), ev = load(), bad = [];
  ['js', 'js/engine'].forEach(d => fs.readdirSync(path.join(ROOT, d)).filter(f => /\.js$/.test(f)).forEach(f => {
    const s = fs.readFileSync(path.join(ROOT, d, f), 'utf8');
    (s.match(/TEXT\.[a-z]\w*\.[a-zA-Z]\w*/g) || []).forEach(x => { if (ev(`(function () { try { return ${x} === undefined; } catch (e) { return true; } })()`)) bad.push(f + ' ' + x); });
  }));
  eq(bad, []);
});

test('도감에서 마지막 막 보상은 다음 막이 열린 뒤에만 등장한다', () => {
  const ev = load();
  eq(ev('BOSS_POOL[MAP_CONFIG.acts].every(Codex.finalDrop)'), true);
  eq(ev('Codex.finalDrop("graveKeeper") || Codex.finalDrop("moonStatue")'), false);
  eq(ev('const last = MAP_CONFIG.acts; MAP_CONFIG.acts++; BOSS_POOL[last].some(Codex.finalDrop)'), false);
});
test('도감 유물에 등장 막과 등급에 맞는 획득처가 있다', () => {
  const ev = load();
  eq(ev('RELIC_GROUPS.all.every(k => Codex.relicSources(k).includes(TEXT.codex.fromAct(GAME_RELICS[k].from || 1)))'), true);
});

test('도감 조합 힌트의 링크와 예시 카드는 실제 정수와 유물에 연결된다', () => {
  const ev = load();
  eq(ev(`(function () {
    const broken = [], combos = TEXT.codex.combos;
    for (const tab of Object.keys(combos)) {
      for (const [key, h] of Object.entries(combos[tab])) {
        for (const [type, id, card] of [[tab, key], ...h.links]) {
          const d = type === 'ess' ? GAME_ESSENCES[id] : GAME_RELICS[id];
          if (!d || !Codex.groups(type).some(g => g.keys.includes(id)) ||
              (card && (!GAME_CARDS[card] || !d.cards.some(c => c.id === card)))) broken.push([key, id, card]);
        }
      }
    }
    return broken;
  })()`), []);
  ok(ev('GAME_CARDS.heavyBlow.cost >= GAME_RELICS.doffedCrown.fx.bigCut.cost && GAME_CARDS.heavyBlow.cost >= GAME_RELICS.ramHead.fx.bigDraw.cost && GAME_CARDS.heavyBlow.cost - GAME_RELICS.doffedCrown.fx.bigCut.n < GAME_RELICS.ramHead.fx.bigDraw.cost'));
});
