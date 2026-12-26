// 테스트 도우미 (개발용, 게임에 포함되지 않는다). 외부 라이브러리 없이 Node만 쓴다.
// 브라우저용 스크립트(data/*.js, js/*.js)를 Node의 vm 안에서 읽어 규칙만 시험한다.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');

// 규칙 테스트에서 읽는 파일 (화면 코드 main.js·mapview.js 등은 읽지 않는다)
const RULE_FILES = ['data/game_rules.js', 'data/game_cards.js', 'data/level.js', 'data/names.js', 'data/epithets.js', 'data/game_enemies.js', 'data/game_enemies3.js', 'data/game_enemies4.js', 'data/game_enemies5.js', 'data/game_essences.js', 'data/game_essences3.js', 'data/game_essences4.js', 'data/game_essences5.js', 'data/essence_up.js', 'data/game_equipment.js', 'data/game_equipment3.js', 'data/game_equipment4.js', 'data/game_equipment5.js', 'data/relics.js', 'data/events.js', 'data/pieces.js', 'data/pieces2.js', 'data/events2.js', 'data/events3.js', 'data/events4.js', 'data/events5.js', 'data/events6.js', 'data/events7.js', 'data/events8.js', 'data/keepsake.js', 'data/game_status.js', 'data/keywords.js', 'data/game_temp.js', 'data/game_bosses.js', 'data/game_bosses3.js', 'data/game_bosses4.js', 'data/game_bosses5.js', 'data/wearer.js', 'data/encounters.js', 'data/map.js', 'data/road.js', 'data/rewards.js', 'data/economy.js', 'data/town.js', 'data/guests.js', 'data/terrain.js', 'data/game_dev.js', 'data/text.js',
  'js/engine/rng.js', 'js/engine/events.js', 'js/engine/state.js', 'js/engine/save.js', 'js/engine/status.js', 'js/engine/position.js', 'js/engine/monster.js', 'js/engine/frost.js', 'js/engine/host.js', 'js/engine/court.js', 'js/engine/trait.js', 'js/engine/trait3.js', 'js/engine/trait4.js', 'js/engine/trait5.js', 'js/engine/guestbond.js', 'js/engine/epithet.js', 'js/engine/boss.js', 'js/engine/boss3.js', 'js/engine/boss4.js', 'js/engine/king.js', 'js/engine/king2.js', 'js/engine/wearer.js', 'js/engine/vow.js', 'js/engine/effects.js', 'js/engine/piles.js', 'js/engine/combat.js', 'js/engine/level.js', 'js/engine/party.js', 'js/engine/essup.js', 'js/engine/gear.js', 'js/engine/gearfx.js', 'js/engine/gearfx2.js', 'js/engine/gearfx3.js', 'js/engine/gearfx4.js', 'js/engine/gearfx5.js', 'js/engine/relic.js', 'js/engine/relic4.js', 'js/engine/relic5.js', 'js/engine/mark.js', 'js/engine/terrain.js', 'js/engine/limit.js', 'js/run.js', 'js/runrooms.js', 'js/runpiece.js', 'js/runkeep.js', 'js/runwearer.js', 'js/runmap.js', 'js/runchase.js', 'js/runroad.js', 'js/josa.js', 'js/runevent.js', 'js/runmemory.js', 'js/runtown.js', 'js/codex.js'];

// 파일들을 새 공간에 읽고, 그 안에서 식을 계산하는 함수 ev("battle.hand.length")를 돌려준다
function load(files) {
  const store = {};
  const ctx = vm.createContext({
    console,
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
  });
  for (const f of files || RULE_FILES) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  return src => vm.runInContext(src, ctx);
}

// 아주 작은 테스트 등록기
const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function eq(a, b, msg) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((msg ? msg + ': ' : '') + `기대 ${JSON.stringify(b)}, 실제 ${JSON.stringify(a)}`); }
function ok(v, msg) { if (!v) throw new Error(msg || '참이어야 한다'); }

module.exports = { load, test, tests, eq, ok, ROOT, RULE_FILES };
