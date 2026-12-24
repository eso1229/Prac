// node tests/event-art.js — 제목이 같은 분기도 있으므로 이벤트 키로 확인한다.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const game = require('./lib').load();
game(read('js/itemart.js'));
const gallery = read('preview/gallery/index.html');
const groups = JSON.parse(gallery.match(/const eventScenes=(\[[\s\S]*?\n\]);/)[1]);
const scenes = groups.flatMap(([, entries]) => entries);
const images = JSON.parse(read('preview/index.html').match(/const EVENT_ART = (\{.*\});/)[1]);
const list = read('art/list/events.md');
const rows = Array.from(list.matchAll(/^\| (양쪽 적용|기본 게임|화랑 원화) \| [^|]+?`(\w+)` \|/gm));
const live = rows.filter(m => m[1] !== '화랑 원화').map(m => m[2]);
const preview = rows.filter(m => m[1] === '양쪽 적용').map(m => m[2]);
assert.equal(preview.length, 68);
assert.equal(live.length, 85);
assert.equal(scenes.length, 91);
assert.deepEqual(scenes.map(([id]) => id), rows.map(m => m[2]));
assert.deepEqual(JSON.parse(game('JSON.stringify(Codex.events().sort())')), live.slice().sort());
assert.deepEqual(JSON.parse(game('JSON.stringify(Array.from(EVENT_ART))')), live);
assert.deepEqual(Object.keys(images), preview);
assert.equal(game('eventArt("unknown")'), '');
const files = new Set();
for (const [id, name] of scenes) {
  const file = 'img/events/' + id + '.webp';
  const buf = fs.readFileSync(path.join(__dirname, '..', file));
  assert.equal(buf.toString('ascii', 8, 12), 'WEBP', id);
  assert.equal(buf.readUInt32LE(4) + 8, buf.length, id);
  const url = 'data:image/webp;base64,' + buf.toString('base64');
  files.add(url);
  if (preview.includes(id)) assert.equal(images[id], url, id);
  if (live.includes(id)) {
    assert.equal(game('GAME_EVENTS.' + id + '.name'), name);
    assert.ok(game('eventArt("' + id + '")').includes(file));
  } else {
    assert.ok(read('content/events-act4.md').includes(name), name);
    assert.equal(game('eventArt("' + id + '")'), '');
  }
}
assert.equal(files.size, scenes.length);
console.log('이벤트 그림 확인 · 화랑 91장, 기본 게임 85장, 미리보기 68장');
