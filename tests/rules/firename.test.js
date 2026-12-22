// 발동 표시 (구현 62번, U50): 엔진이 알리는 특성·장비 이름이 데이터에 있어야 화면이 이름을 띄운다
const fs = require('fs'), path = require('path');
const { load, test, eq, ok, ROOT } = require('../lib');

test('특성·장비 발동 이벤트의 이름이 모두 데이터에 있다', () => {
  const ev = load(), dir = path.join(ROOT, 'js/engine'), all = fs.readdirSync(dir).map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
  const pick = re => [...new Set([...all.matchAll(re)].map(m => m[1]))];
  const gear = pick(/GearFx\.fire\(st, \w+, "(\w+)"/g).concat(pick(/"gear_fx", \{ unit: [\w.]+, fx: "(\w+)"/g)), trait = pick(/Trait\.fire\(st, \w+, "(\w+)"/g);
  ok(gear.length > 30 && trait.length > 8, '발동 이름을 찾았다');
  const G = ev('Object.values(GAME_EQUIPMENT).reduce(function (l, d) { return l.concat(Object.keys(d.fx || {}), Object.keys(d.up3 || {})); }, [])');
  const T = ev('Object.values(GAME_ESSENCES).reduce(function (l, d) { return l.concat(Object.keys(d.trait || {})); }, [])');
  eq(gear.filter(k => !G.includes(k)), []);
  eq(trait.filter(k => !T.includes(k)), []);
});
