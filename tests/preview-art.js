// node tests/preview-art.js — 기본 게임과 별도의 공개 미리보기 파일을 점검한다.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'preview/index.html'), 'utf8');
const sprites = JSON.parse(html.match(/const embeddedSprites=(\{[^<]+\});<\/script>/)[1]);
const foes = ['graveKeeper', 'ghoul', 'ashBride', 'crusher', 'archer', 'corpsePriest', 'graveWitch'];
const sources = { ...sprites };
for (const [key, selector] of [['ashChapel', '#battle2'], ['party', '.b2-portrait'], ['cards', '.b2-etch::before']]) {
  const rule = html.split(selector + ' {').slice(1).map(s => s.split('}')[0]).find(s => s.includes('data:image/webp'));
  assert.ok(rule, key);
  sources[key] = rule.match(/url\("(data:image\/webp;base64,[^"]+)"\)/)?.[1];
}
for (const key of [...foes, 'ashChapel', 'party', 'cards']) {
  assert.ok(fs.statSync(path.join(root, 'art/battle', key + '.png')).size > 0, key);
  assert.ok(sources[key]?.startsWith('data:image/webp;base64,'), key);
  const buf = Buffer.from(sources[key].split(',')[1], 'base64');
  assert.equal(buf.toString('ascii', 8, 12), 'WEBP', key);
  assert.equal(buf.readUInt32LE(4) + 8, buf.length, key);
}
console.log('달빛 성당 원화와 미리보기 내장 그림 10개 확인');
