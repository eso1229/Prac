// node tests/live-art.js — 기본판의 실제 분류와 렌더러로 원화·시트·전장 연결을 점검한다.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const game = require('./lib').load();
game(read('js/itemart.js'));
game(read('js/keepview.js'));
const used = new Set();
const css = Array.from(read('index.html').matchAll(/href="([\w-]+\.css)"/g), m => read(m[1])).join('\n');
const collect = html => {
  for (const m of html.matchAll(/img\/[\w-]+\/[\w-]+\.webp/g)) used.add(m[0]);
};
collect(css);
const groups = game(`(() => {
  const keyed = (keys, render) => keys.map(key => [key, render(key)]);
  const out = {};
  for (const tab of ['enemy','gear','relic','ess']) {
    out[tab] = keyed(Codex.groups(tab).flatMap(g=>g.keys), k=>itemArt(tab,k));
  }
  const cards=Object.keys(GAME_CARDS).filter(k=>!/^(dev|temp)/.test(k) && !GAME_CARDS[k].base);
  out.card=keyed(cards,k=>itemArt('card',k));
  out.party=keyed(NAMES.first,partyPortrait);
  out.sign=keyed(Object.keys(GAME_STATUS),k=>signArt(k)).concat(keyed(Object.keys(MARK_DATA),k=>signArt(k,true)));
  out.event=keyed(Array.from(EVENT_ART),eventArt);
  out.keep=keyed([1,2,3,4,5],KeepView.icon);
  const variants=CITY_HOSTS.map(key=>({key,demon:true})).concat([
    {key:'lateKing',king:true,phase:1},{key:'lateKing',king:true,phase:2},{key:'kingWearer',phase:1}
  ]);
  for(const v of variants) out.enemy.push([v.key+(v.phase||'Demon'),battleFigure({side:'enemy',...v})]);
  return out;
})()`);
const counts = {};
for (const [kind, rows] of Object.entries(groups)) {
  const seen = new Map();
  for (const [key, html] of rows) {
    assert.ok(html && !/NaN|undefined/.test(html), kind + ' 그림 없음 ' + key);
    collect(html);
    // 이름, 등급, 설명용 속성이 달라도 같은 칸에 그리면 겹친다.
    const id = html.replace(/ data-[\w-]+="[^"]*"/g, '').replace(/gem-\w+|faces-\w+/g, '');
    assert.ok(!seen.has(id), kind + ' 그림 중복 ' + key + ' / ' + seen.get(id));
    seen.set(id, key);
    const pos = html.match(/(?:background-position|--mark):([\d.-]+)% ([\d.-]+)%/);
    if (pos) assert.ok(pos.slice(1).every(n => +n >= 0 && +n <= 100), kind + ' 그림 범위 ' + key);
  }
  counts[kind] = rows.length;
}
const scenes = new Set(game('Array.from(ENEMY_ART, key=>battleScene([{key}]))'));
for (const scene of scenes) {
  // 재의 신부 성당은 #battle2의 기본 배경이다.
  const rule = scene === 'ashChapel' ? css.split('var(--scene,')[1] : css.split('[data-scene="' + scene + '"]')[1];
  assert.ok(rule && rule.split('}')[0].includes('img/scene/' + scene + '.webp'), '전장 ' + scene);
}
for (const key of ['board','camp','chest','opened','merchant','shop','smith','tavern','temple','kingGrave','daybreak']) {
  collect(game('placeArt("' + key + '")'));
}
const files = fs.readdirSync(path.join(root, 'img'), {recursive:true}).filter(x=>x.endsWith('.webp'))
  .map(x=>'img/' + x.split(path.sep).join('/'));
assert.deepEqual([...used].sort(), files.sort(), '그림 파일과 연결 목록 차이');
const content = new Map();
let bytes = 0;
for (const file of files) {
  const buf = fs.readFileSync(path.join(root, file));
  assert.equal(buf.toString('ascii',0,4),'RIFF',file);
  assert.equal(buf.toString('ascii',8,12),'WEBP',file);
  assert.equal(buf.readUInt32LE(4)+8,buf.length,file);
  const key = buf.toString('base64');
  assert.ok(!content.has(key), '파일 중복 ' + content.get(key) + ' / ' + file);
  content.set(key,file);
  bytes += buf.length;
}
console.log('기본판', counts, '전장', scenes.size, 'WebP', files.length, '파일', bytes, '바이트');
