// node tests/preview-art.js — 기본 게임과 별도의 공개 미리보기 파일을 점검한다.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'preview/index.html'), 'utf8');
const sprites = JSON.parse(html.match(/const embeddedSprites=(\{[^<]+\});<\/script>/)[1]);
const foes = ['graveKeeper', 'ghoul', 'ashBride', 'crusher', 'archer', 'corpsePriest', 'graveWitch', 'bloated', 'weeper',
  'gatekeeper', 'executioner', 'necromancer', 'risenBone',
  'ashStalker', 'cryptKnight', 'bonePile', 'skelSpear', 'bloodZealot',
  'choirWraith', 'cursedXbow', 'embalmer', 'inquisitor', 'deathCommander',
  'wraithRider', 'archbishop', 'reliquary', 'lostHost', 'surveyorGhost',
  'funeralBell', 'graveDigger', 'coffin', 'sunStatue', 'moonStatue',
  'heresyJudge', 'choirMaster'];
const act1 = JSON.parse(html.match(/const ESSENCE_GROUPS\s*=\s*\{\s*act1:\s*(\[[^\]]+\])/)[1]);
const elites = JSON.parse(html.match(/\bact1Elite:\s*(\[[^\]]+\])/)[1]);
const drawn = Array.from(html.matchAll(/const (?:EXTRA_)?ENEMY_ART = new Set\((\[[^\]]+\])\)/g), m => JSON.parse(m[1])).flat();
assert.deepEqual(drawn.sort(), foes.slice().sort(), '전투에 연결된 적 그림');
assert.deepEqual(Object.keys(sprites).sort(), drawn, '내장한 적 그림');
assert.equal(new Set(Object.values(sprites)).size, foes.length, '적 그림 중복');
for (const key of act1) assert.ok(drawn.includes(key), '1막 일반 적 그림 누락 ' + key);
for (const key of elites) assert.ok(drawn.includes(key), '1막 엘리트 그림 누락 ' + key);
const groupsText = html.split('const ESSENCE_GROUPS = {')[1].split('};')[0];
for (const group of groupsText.matchAll(/act[12](?:Elite|Boss)?: (\[[^\]]+\])/g)) {
  for (const key of JSON.parse(group[1])) assert.ok(drawn.includes(key), '일반·엘리트·보스 누락 ' + key);
}
const sources = { ...sprites };
const sheets = [['party', '.b2-portrait'], ['party2', '.sheet-2'], ['party3', '.sheet-3'], ['party4', '.sheet-4']];
const scenes = ['ashCemetery', 'graveRoad', 'bellTower', 'openGrave', 'ossuary',
  'cryptPassage', 'twinHall', 'court', 'choir'];
const assets = [['ashChapel', '#battle2'], ...scenes.map(key => [key, '#battle2[data-scene="' + key + '"]']),
  ...sheets, ['cards', '.b2-etch::before'], ['cards2', '.b2-etch.cards-2::before'],
  ['cards3', '.b2-etch.cards-3::before'], ['cards4', '.b2-etch.cards-4::before'],
  ['cards5', '.b2-etch.cards-5::before'],
  ['cards6', '.b2-etch.cards-6::before'],
  ['cards7', '.b2-etch.cards-7::before'],
  ['cards8', '.b2-etch.cards-8::before'],
  ['cards9', '.b2-etch.cards-9::before'],
  ['cards10', '.b2-etch.cards-10::before'],
  ['cards11', '.b2-etch.cards-11::before'],
  ['cards12', '.b2-etch.cards-12::before'],
  ['cards13', '.b2-etch.cards-13::before'],
  ['cards14', '.b2-etch.cards-14::before'],
  ['cards15-sheet', '.b2-etch.cards-15::before']];
for (const [key, selector] of assets) {
  const rule = html.split(selector + ' {').slice(1).map(s => s.split('}')[0]).find(s => s.includes('data:image/webp'));
  assert.ok(rule, key);
  sources[key] = rule.match(/url\("(data:image\/webp;base64,[^"]+)"\)/)?.[1];
}
for (const key of [...foes, ...assets.map(([id]) => id)]) {
  assert.ok(fs.statSync(path.join(root, 'art/battle', key + '.png')).size > 0, key);
  assert.ok(sources[key]?.startsWith('data:image/webp;base64,'), key);
  const buf = Buffer.from(sources[key].split(',')[1], 'base64');
  assert.equal(buf.toString('ascii', 8, 12), 'WEBP', key);
  assert.equal(buf.readUInt32LE(4) + 8, buf.length, key);
}
// 화랑에는 3막 원화도 포함한다. 플레이 가능한 막의 적과 배경은 전투와 같은 파일을 쓴다.
const gallery = fs.readFileSync(path.join(root, 'preview/gallery/index.html'), 'utf8');
const pictures = JSON.parse(gallery.match(/const pictures=(\{.*\});/)[1]);
const sections = JSON.parse(gallery.match(/const groups=(\[.*\]);/)[1]);
const frost = ['frostWarden', 'iceGorger', 'snowHound', 'glacierButcher', 'icicleThrower',
  'frostBreath', 'iceCarver', 'breathThief', 'frozenCaptain', 'blizzardHunter',
  'frostMidwife', 'frostChild', 'frozenColossus', 'mirrorLady', 'frostBroker',
  'frostAbyss', 'iceBearer', 'mirrorLake', 'brokerRoom'];
const all = [...foes, 'ashChapel', ...scenes, ...frost];
assert.deepEqual(Object.keys(pictures).sort(), all.sort());
assert.deepEqual(sections.flat().flatMap(([, keys]) => keys).sort(), all);
assert.equal(new Set(all.map(k => pictures[k].src)).size, 64);
for (const key of all) {
  const { place, src } = pictures[key];
  if (place) assert.ok(pictures[place] && !pictures[place].place, key);
  if (sources[key]) assert.equal(sources[key], src, key);
  assert.ok(fs.statSync(path.join(root, 'art/battle', key + '.png')).size > 0, key);
  const buf = Buffer.from(src.split(',')[1], 'base64');
  assert.equal(buf.toString('ascii', 8, 12), 'WEBP', key);
  assert.equal(buf.readUInt32LE(4) + 8, buf.length, key);
}
// 드랍 출처가 있는 장비만 원화 순서대로 연결한다. 3막은 기본 게임 자료에만 있다.
const gear = JSON.parse(html.match(/const GEAR_ART\s*=\s*(\[[^;]+\]);/)[1]);
const drops = Array.from(html.matchAll(/^  (\w+): \{ name: "[^"]+", slot: "\w+", grade: "\w+", from: "/gm), m => m[1]);
assert.deepEqual(gear.map(row => row.length), [15, 15]);
assert.deepEqual(gear.flat(), drops, '전용 드랍 장비 목록과 원화 순서');
const gearSheets = gear.map((_, i) => {
  const rule = html.split('.gear-art.unique-' + (i + 1) + ' {')[1].split('}')[0];
  const buf = Buffer.from(rule.match(/url\("data:image\/webp;base64,([^"]+)"\)/)[1], 'base64');
  assert.equal(buf.toString('ascii', 8, 12), 'WEBP');
  assert.equal(buf.readUInt32LE(4) + 8, buf.length);
  assert.equal(buf.readUIntLE(24, 3) + 1, 750);
  assert.equal(buf.readUIntLE(27, 3) + 1, 450);
  return buf;
});
assert.ok(!gearSheets[0].equals(gearSheets[1]));
for (const act of [1, 2, 3]) assert.ok(fs.statSync(path.join(root, 'art/gear/unique' + act + '.png')).size > 0);
// 유물 그림은 등급이 아닌 원화의 칸 순서로 찾는다.
const relics = JSON.parse(html.match(/const RELIC_ART\s*=\s*(\[[^;]+\]);/)[1]);
const relicData = html.split('const GAME_RELICS = {')[1].split('};')[0];
const relicKeys = Array.from(relicData.matchAll(/^  (\w+): \{ name:/gm), m => m[1]);
assert.deepEqual(relics.map(row => row.length), [16, 16]);
assert.deepEqual(relics.flat(), relicKeys, '유물 종류와 원화 순서');
assert.equal(new Set(relics.flat()).size, 32);
const relicSheets = relics.map((_, i) => {
  const rule = html.split('.relic-art.relic-' + (i + 1) + ' {')[1].split('}')[0];
  const buf = Buffer.from(rule.match(/url\("data:image\/webp;base64,([^"]+)"\)/)[1], 'base64');
  assert.equal(buf.toString('ascii', 8, 12), 'WEBP');
  assert.equal(buf.readUInt32LE(4) + 8, buf.length);
  assert.equal(buf.readUIntLE(24, 3) + 1, 600);
  assert.equal(buf.readUIntLE(27, 3) + 1, 600);
  return buf;
});
assert.ok(!relicSheets[0].equals(relicSheets[1]));
for (const id of [1, 2, 3]) assert.ok(fs.statSync(path.join(root, 'art/relic/relic' + id + '.png')).size > 0);
// 정수 문양은 등급이나 도감 정렬 순서가 바뀌어도 같은 키를 사용한다.
const essArt = JSON.parse(html.match(/const ESSENCE_ART = (\[[^;]+\]);/)[1]);
const essenceData = html.split('const GAME_ESSENCES = {')[1].split('};')[0];
const essenceKeys = Array.from(essenceData.matchAll(/^  (\w+): \{ name:/gm), m => m[1]);
const inventory = fs.readFileSync(path.join(root, 'art/list/essences.md'), 'utf8');
const applied = Array.from(inventory.matchAll(/^\| 미리보기 적용 \| [^|]+?`(\w+)` \|/gm), m => m[1]);
assert.equal(essArt.length, 74);
assert.deepEqual(essArt, applied, '정수 문양 시트 순서');
assert.deepEqual(essArt.slice().sort(), essenceKeys.sort(), '정수 문양 누락 또는 중복');
for (const name of ['crystal', ...Array.from({length: 7}, (_, i) => 'sigils' + (i + 1))]) {
  assert.ok(fs.statSync(path.join(root, 'art/essence', name + '.png')).size > 0, name);
}
for (const [part, w, h] of [['before', 128, 128], ['after', 1000, 800]]) {
  const rule = html.split('.ess-art::' + part + ' {').find(line => /^ [^}]*url\("data:image\/webp/.test(line));
  const buf = Buffer.from(rule.match(/url\("data:image\/webp;base64,([^"]+)"\)/)[1], 'base64');
  assert.equal(buf.toString('ascii', 8, 12), 'WEBP');
  assert.equal(buf.readUInt32LE(4) + 8, buf.length);
  assert.equal(buf.readUIntLE(24, 3) + 1, w);
  assert.equal(buf.readUIntLE(27, 3) + 1, h);
}
// 전투 상태와 각인은 이름이 겹쳐도 각자 키로 연결한다. 한 장에 상태 26칸, 각인 11칸 순이다.
const statusArt = JSON.parse(html.match(/const STATUS_ART = (\[[^;]+\]);/)[1]);
const markArt = JSON.parse(html.match(/const MARK_ART = (\[[^;]+\]);/)[1]);
const signList = fs.readFileSync(path.join(root, 'art/list/signs.md'), 'utf8');
const appliedSigns = Array.from(signList.matchAll(/^\| 미리보기 적용 \| [^|]+?`(\w+)` \|/gm), m => m[1]);
assert.deepEqual([...statusArt, ...markArt], appliedSigns, '상태·각인 문양 순서');
const signKeys = name => Array.from(html.split('const ' + name + ' = {')[1].split('};')[0]
  .matchAll(/^  (\w+): \{ name:/gm), m => m[1]);
const effects = signKeys('GAME_STATUS').concat(Array.from(html.matchAll(/^GAME_STATUS\.(\w+) = \{ name:/gm), m => m[1]));
assert.equal(statusArt.length, 26);
assert.equal(markArt.length, 11);
assert.deepEqual(statusArt.slice().sort(), effects.sort(), '전투 상태 누락');
assert.deepEqual(markArt.slice().sort(), signKeys('MARK_DATA').sort(), '각인 누락');
for (const sheet of ['first', 'status', 'late', 'marks']) {
  assert.ok(fs.statSync(path.join(root, 'art/signs', sheet + '.png')).size > 0, sheet);
}
const signs = Buffer.from(html.split('.sign-art {')[1].match(/url\("data:image\/webp;base64,([^"]+)"\)/)[1], 'base64');
assert.equal(signs.toString('ascii', 8, 12), 'WEBP');
assert.equal(signs.readUInt32LE(4) + 8, signs.length);
assert.equal(signs.readUIntLE(24, 3) + 1, 640);
assert.equal(signs.readUIntLE(27, 3) + 1, 400);
// 실제 대원은 전원 고유한 원화 한 칸을 배정받고, 마지막 칸은 이름 없는 인물용으로 남긴다.
const roster = JSON.parse(html.match(/const PARTY_ART\s*=\s*(\[[^;]+\]);/)[1]);
const names = JSON.parse(html.match(/const NAMES\s*=\s*\{\s*first:\s*(\[[^\]]+\])/)[1]);
assert.deepEqual(roster.map(row => row.length), [4, 9, 9, 8]);
assert.deepEqual(roster.flat().sort(), names.slice().sort());
assert.equal(new Set(roster.flat()).size, 30);
assert.equal(new Set(sheets.map(([id]) => sources[id])).size, sheets.length);
// 세부 그림은 공용 책(8번)을 건너뛰고, 손패와 설명 창에서 같은 표를 읽는다.
const cards = JSON.parse(html.match(/const CARD_ART\s*=\s*(\{[^;]+\});/)[1]);
// 미리보기의 카드 정의와 전용 그림을 양방향으로 대조한다. 개발·임시 데이터는 별도 스크립트다.
const catalog = html.split('<script>').map(part => part.split('</script>')[0]).find(src => src.includes('const GAME_CARDS ='));
assert.ok(catalog, '미리보기 카드 데이터');
const ids = Array.from(catalog.matchAll(/^(?:\s*(\w+):|GAME_CARDS\.(\w+)\s*=)\s*\{\s*name:/gm), m => m[1] || m[2]);
assert.deepEqual(Object.keys(cards).sort(), ids.sort(), '카드와 전용 그림 목록이 다름');
const order = ['bite', 'shieldUp', 'boneBreak', 'burst', 'crush', 'basicAttack', 'basicDefense', 'fireArrow',
  null, 'shieldBash', 'blessing', 'bpArmor', 'breathe', 'keeperCry', 'rotBreath', 'blackPrayer', null, null,
  'claw', 'hunger', 'arrowRain', 'funeralPrayer', 'witherTouch', 'rotCurse', 'curseShift', 'swell',
  'sob', 'grudgeWail', 'netherHand', null,
  'shieldWall', 'counterStance', 'spearThrust', null, 'axeChop', 'chainPull', 'sentence', 'behead',
  'raiseBone', 'lifeDrain', 'boneBurst', 'bloodPrice',
  'tollRing', 'pullRope', 'echo', 'knellCard',
  'digSwing', 'moveGrave', 'buryCard', 'dirtCover',
  'ashKiss', 'bouquetToss', 'veilMend', 'wedding',
  'slash', 'raiseShield', 'aimShot', 'fallBack', 'herbPack', 'antidote',
  'chainHook', 'kick', 'dispatch', 'dash', 'throwDagger', 'pilgrimage',
  'staffStrike', 'recitePrayer', 'manaBolt', 'manaWard', 'sentinelShout', 'shieldPush',
  'holdFast', 'holyWater', 'shortPrayer', 'endureTogether', 'ambush', 'pickpocket',
  'smokeBomb', 'dropLoad', 'lendShoulder', 'shareMeal', 'pourOil', 'torchSwing',
  'shareEmber', 'preserveFood', 'heartyStew', 'kitchenKnife', 'poisonBlade', 'poisonFog',
  'venom', 'flameFist', 'fireRing', 'innerFire', 'lightning', 'chainLightning',
  'discharge', 'frostArrow', 'iceJail', 'shatter', 'coldBolt', 'blizzard',
  'iceShield', 'rattle', 'crownStrike', 'discipline', 'shockSpear', 'thunderbolt',
  'conductArmor', 'stepIn', 'shieldCharge', 'steadfast', 'brewPotion', 'acidFlask',
  'distill', 'endureBody', 'bodyBlock', 'bodySlam', 'honeBlade', 'mendArmor',
  'makeshiftHammer', 'marchDrum', 'beat', null, 'warDrum', 'meditate',
  'heavyBlow', 'silentVow', 'scatterCoins', 'coinPurse', 'ledgerShield', 'bloodStrike',
  'bloodOath', 'thirst', 'crimsonArmor', 'warCouncil', 'seizeChance', 'command',
  'formation', 'silverArrow', 'blessedWater', 'purifyingLight', 'judgment', 'bookmark',
  'indexCard', 'heavyTome', 'transcribe', 'healingHand', 'sanctuary', 'purifyPrayer',
  'sufferFor', 'weaveCurse', 'linkPain', 'witherSong', 'curseBurst', 'takeAim',
  'thrustRetreat', 'parry', 'showdown', 'manaShot', 'condense', 'ashStorm',
  'manaVeil', 'readStars', 'meteor', 'starShield', 'advanceOrder', 'warBanner',
  'knightSword', 'lastOrder', 'foresight', 'fateTwist', 'ashRain', 'rewind',
  'stolenBreath', 'sandFlip', 'stoppedMoment', 'timeBlade', 'turnBack',
  'layHands', 'guardLight', 'bearBurden', 'saintsMarch', 'lastMiracle',
  'potionVital', 'potionVitalUp', 'potionAwaken', 'potionCatalyst', 'restBeat',
  'kgRampart', 'kgCleave', 'kgMarch', null, 'bpShards', 'bpRestack',
  'spThrust', 'spJavelin', 'spTrip', 'zlFrenzy', 'zlLash', 'zlMartyr',
  'rqRequiem', 'rqLyric', 'rqHigh', 'xbBolt', 'xbApBolt', 'xbMark',
  'emEmbalm', 'emShroud', 'emOil', 'iqAccuse', 'iqConfess', 'iqStake',
  'cmChallenge', 'cmCharge', 'cmOath', 'cmSword', 'rdLance', 'rdTrample',
  'rdWheel', 'abRelic', 'abExcom', 'abConsecrate', 'abRelics', 'smSunMoon',
  'smNoon', 'smEclipse', 'smShield', 'jdRecord', 'jdInterrogate', 'jdPyre',
  'jdClose', 'cdBaton', 'cdTempo', 'cdChorus', 'cdFinale', null,
  'gladiator', 'throwNet', 'crowdCheer', 'gearKnife',
  'reachOut', 'wail', 'emptyPalanquin', 'sinCharge',
  'chainWhip', 'frozenHand', 'shortcut', 'freeStep',
  'carryPalanquin', 'raiseLantern', 'lateFarewell', 'burnLetter', 'ledgerWrit',
  'signLetter', 'fatherHand', 'latePenance', 'becomeAsh', 'ledgerWrit2',
  'tapeThrow', 'drawMap', 'marginName', 'lastMark'];
order.forEach((key, index) => { if (key) assert.equal(cards[key], index, key); });
assert.equal(new Set(assets.filter(([key]) => key.startsWith('cards')).map(([key]) => sources[key])).size, 15);
assert.equal(Object.keys(cards).length, order.filter(Boolean).length);
assert.equal(new Set(Object.values(cards)).size, Object.keys(cards).length);
console.log(`미리보기 내장 그림 ${foes.length + assets.length + gear.length + relics.length + 3}개, 전투 상태 26종과 각인 11종, 정수 문양 74종, 유물 ${relicKeys.length}종, 고유 장비 ${drops.length}종, 적 ${foes.length}종, 전장 10곳, 화랑 64점, 대원 30명과 카드 255종 확인`);
// 기본 게임과 화랑에서 키별로 읽는 장비, 유물, 정수, 카드와 장소 그림.
const game = require('./lib').load();
game(fs.readFileSync(path.join(root, 'js/itemart.js'), 'utf8'));
const catalogArt = JSON.parse(game('JSON.stringify(Object.fromEntries(Object.entries(ITEM_ART).map(([k,set]) => [k,[...set]])))'));
const extra = JSON.parse(gallery.split('const collections=')[1].split(';')[0]);
const keys = page => page.flatMap(([, rows]) => rows.map(([id]) => id));
assert.deepEqual(extra.map(page => keys(page).length), [45, 46, 9]);
assert.deepEqual(keys(extra[1]), catalogArt.card.slice(6));
assert.deepEqual([...keys(extra[0]), ...keys(extra[1])].sort(), Object.values(catalogArt).flat().sort());
const common = JSON.parse(html.match(/const COMMON_GEAR_ART = (\{.*\});/)[1]);
const places = JSON.parse(html.match(/const PLACE_ART = (\{.*\});/)[1]);
assert.deepEqual(Object.keys(common), catalogArt.gear);
assert.deepEqual(Object.keys(places), keys(extra[2]));
const games = { gear: 'GAME_EQUIPMENT', relic: 'GAME_RELICS', ess: 'GAME_ESSENCES', card: 'GAME_CARDS' };
const namesByKey = Object.fromEntries(extra.flat().flatMap(([, rows]) => rows));
for (const [kind, list] of Object.entries(catalogArt)) {
  for (const id of list) {
    assert.equal(game(games[kind] + '.' + id + '.name'), namesByKey[id], id);
    assert.ok(game('itemArt("' + kind + '", "' + id + '")').includes('img/tokens/' + id + '.webp'));
  }
}
const newArt = new Set();
for (const page of extra) {
  for (const id of keys(page)) {
    const folder = page === extra[2] ? 'places' : 'tokens';
    const buf = fs.readFileSync(path.join(root, 'img', folder, id + '.webp'));
    assert.equal(buf.toString('ascii', 8, 12), 'WEBP', id);
    assert.equal(buf.readUInt32LE(4) + 8, buf.length, id);
    const url = 'data:image/webp;base64,' + buf.toString('base64');
    if (common[id] || places[id]) assert.equal(common[id] || places[id], url, id);
    newArt.add(url);
  }
}
assert.equal(newArt.size, 100);
const liveCards = JSON.parse(game('JSON.stringify(Object.keys(GAME_CARDS).filter(k => !/^(dev|temp)/.test(k) && !GAME_CARDS[k].base))'));
assert.deepEqual([...Object.keys(cards), ...catalogArt.card].sort(), liveCards.sort(), '기본 카드 그림 누락');
console.log('기본 게임과 화랑 추가 그림 100점, 미리보기 장비 33종과 장소 9장 확인');

// 이벤트 제목이 같은 분기도 있으므로 식별자로 연결을 확인한다.
const eventGallery = JSON.parse(gallery.match(/const eventScenes=(\[.*\]);/)[1]);
const eventImages = JSON.parse(html.match(/const EVENT_ART = (\{.*\});/)[1]);
const eventKeys = eventGallery.map(([key]) => key);
const eventList = fs.readFileSync(path.join(root, 'art/list/events.md'), 'utf8');
const appliedEvents = Array.from(eventList.matchAll(/^\| 양쪽 적용 \| [^|]+?`(\w+)` \|/gm), m => m[1]);
assert.equal(eventKeys.length, 20);
assert.deepEqual(eventKeys, appliedEvents);
assert.deepEqual(Object.keys(eventImages), eventKeys);
assert.deepEqual(JSON.parse(game('JSON.stringify(Array.from(EVENT_ART))')), eventKeys);
assert.equal(new Set(Object.values(eventImages)).size, eventKeys.length);
assert.equal(game('eventArt("unknown")'), '');
for (const [id, name] of eventGallery) {
  assert.equal(game('GAME_EVENTS.' + id + '.name'), name);
  assert.ok(game('eventArt("' + id + '")').includes('img/events/' + id + '.webp'));
  const buf = fs.readFileSync(path.join(root, 'img/events', id + '.webp'));
  assert.equal(buf.toString('ascii', 8, 12), 'WEBP', id);
  assert.equal(buf.readUInt32LE(4) + 8, buf.length, id);
  assert.equal(eventImages[id], 'data:image/webp;base64,' + buf.toString('base64'), id);
}
console.log('공통 이벤트 20종의 제작표, 화랑, 기본 게임과 미리보기 일치');
