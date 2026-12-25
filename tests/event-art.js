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
const rows = Array.from(list.matchAll(/^\| (양쪽 적용|기본 게임) \| [^|]+?`(\w+)` \|/gm));
const original = rows.map(m => m[2]);
const added = Array.from(list.matchAll(/^\| (궁정|유품) \| ([^|]+?) `(\w+)` \| (\d)막 \|/gm));
const court = added.filter(m => m[1] === '궁정');
const keepsakes = added.filter(m => m[1] === '유품');
const live = original.concat(court.map(m => m[3]));
const preview = rows.filter(m => m[1] === '양쪽 적용').map(m => m[2]);
assert.equal(preview.length, 68);
assert.equal(original.length, 91);
assert.equal(court.length, 6);
assert.equal(keepsakes.length, 4);
assert.equal(live.length, 97);
assert.equal(scenes.length, 91);
assert.deepEqual(scenes.map(([id]) => id), rows.map(m => m[2]));
assert.deepEqual(JSON.parse(game('JSON.stringify(Codex.events().sort())')), live.slice().sort());
const art = JSON.parse(game('JSON.stringify(Array.from(EVENT_ART))'));
assert.deepEqual(art.filter(k => original.includes(k)), original);
assert.deepEqual(art.slice().sort(), live.concat(keepsakes.map(m => m[3])).sort());
for (const [, group, name, id, act] of added) {
  if (group === '유품') {
    assert.equal(id, 'trace' + act);
    assert.equal(game(`EVENT_CONFIG.keep.rooms[${act}].name`), name);
  } else {
    assert.equal(game(`GAME_EVENTS.${id}.pool`), Number(act));
    assert.equal(game(`GAME_EVENTS.${id}.name`), name);
  }
}
assert.deepEqual(Object.keys(images), preview);
assert.equal(game('eventArt("unknown")'), '');
const files = new Set();
for (const [id, name] of scenes.concat(added.map(m => [m[3], m[2]]))) {
  const file = 'img/events/' + id + '.webp';
  const buf = fs.readFileSync(path.join(__dirname, '..', file));
  assert.equal(buf.toString('ascii', 8, 12), 'WEBP', id);
  assert.equal(buf.readUInt32LE(4) + 8, buf.length, id);
  const url = 'data:image/webp;base64,' + buf.toString('base64');
  files.add(url);
  if (preview.includes(id)) assert.equal(images[id], url, id);
  if (original.includes(id)) assert.equal(game('GAME_EVENTS.' + id + '.name'), name);
  assert.ok(game('eventArt("' + id + '")').includes(file));
}
assert.equal(files.size, scenes.length + added.length);
console.log('이벤트 그림 확인 · 기본 게임 97장과 유품 방 4장, 화랑 91장, 미리보기 68장');
