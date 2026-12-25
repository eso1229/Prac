// 시뮬레이터용 데이터 (content/*.md 를 옮긴 것). 게임 코드가 아니다.
// 수치를 바꿔 실험할 때는 여기서 고친다. 결과가 좋으면 content/*.md 에 반영한다.
'use strict';

const R = {
  // 기본 규칙
  hp: 100, atk: 10, def: 10, mag: 10,
  apStart: 0, apGain: 40, tauntDR: 20, healVal: 1.2, apMax: 100, hand: 5, handMax: 10,
  baseAtk: 4, baseDef: 4, basePer: 2, slots: 4, essInvMax: 20, monLv: 2.5, pitPull: 10, // 기본 카드: 정수 1개당 공격·방어 2장씩 빠짐, 직접 이동 없음(묘혈꾼 전투 전용 끌어내기만)
  bias: { 1: [100], 2: [60, 40], 3: [50, 30, 20], 4: [40, 30, 20, 10] },
  // 경제
  foodStart: 18, campFood: 3, campHeal: 0.30, starve: 10, foodPrice: 7,
  goldBattle: 45, goldElite: 100, goldBoss: 250,
  // 전투 정수 보상 (2026-12-20 개편 2단계): 후보 3개 중 1개 고르기 또는 넘기기. mon1/mon2 = 일반 전투에서 1·2번 자리가 이 전투 몬스터 정수일 확률
  essReward: { mon1: 0.7, mon2: 0.3, monVal: 1.1,
    grade: { battle: { 1: [60, 30, 9, 1], 2: [50, 34, 13, 3] }, elite: { 1: [35, 40, 20, 5], 2: [25, 42, 26, 7] }, boss: { 1: [15, 40, 30, 15], 2: [10, 35, 35, 20] } } },
  removeMerchant: [35, 65, 100, 155], // 방랑 상인 정수 제거 (들를 때마다 1번)
  equipElite: 0.50, equipBoss: 0.80, equipBattle: { 1: 0.28, 2: 0.33 }, equipBattleG: { 1: [60, 30, 9, 1], 2: [45, 35, 16, 4] }, // 일반 전투: 공용 장비 확률·등급 (일반/희귀/에픽/레전더리)
  kindMul: { battle: { hp: 1.25, atk: 1.65 }, elite: { hp: 1.15, atk: 1.6 } }, // 개편 5단계: 일반·엘리트만 더 어렵게 (보스 전투는 그대로)
  eHp: { 1: 1.12, 2: 1.36 }, eAtk: { 1: 1.4, 2: 1.55 }, // 막별 적 보정 (체력, 공격·마법)
  // 탐색
  // 지도 조각 (data/pieces.js와 같다): 막마다 need개, 마지막 조각 뒤 방 수에 따른 확률, 종류 가중치, 열쇠 확률
  piece: { need: 4, deep: 2, chance: [0, 0.2, 0.4, 0.7, 1], kinds: [['toll', 40], ['lock', 30], ['guard', 30]], key: { battle: 0.2, elite: 0.4, event: 0.25 } },
  pieceCost: { all: 0.15, gate: 0.18, one: 0.35, lock: 0.2, gold: 70, food: 6, door: 110 }, // 조각 방의 대가
  pieceFood: 3, // 조각을 얻으면 식량
  revealP: 0.60,
  soloFights: 3, // 원정의 첫 일반 전투 n번은 적 1마리 (COMBOS.solo)
  ash: { start: 25, startBoss: 30, step: 3, k: 0.1 }, // 턴 제한: 이 턴이 지나면 아군 턴 시작마다 최대 체력 10%, 3턴마다 +10%p
  foodWin: 3, // 전투에서 이기면 식량 (막이 길어진 만큼)
  candN: [[2, 35], [3, 45], [4, 20]],
  rooms: [['battle', 34], ['elite', 8], ['event', 18], ['camp', 12], ['chest', 18], ['shop', 10]],
  chest: [['equip', 45], ['essence', 30], ['relic', 15], ['trap', 10]], trapDmg: 20,
  essGrade: { chest: [50, 32, 14, 4], shop: [30, 40, 24, 6] },
  essPrice: [50, 90, 150, 250],
  equipStat: [2, 4, 7, 11],
};

// ───────── 적 ─────────
// act 함수는 battle.js 의 도우미(H)를 받아 실행한다. est 는 AI가 보는 예상 피해.
const E = {
  skel: { n: '무덤지기 해골', hp: 55, atk: 7, def: 10, mag: 0, keepShield: 0.5,
    acts: [['shield', 40], ['bash', 35], ['shout', 25]] },
  bloat: { n: '부푼 시체', hp: 75, atk: 6, def: 0, mag: 10, noShield: true, deathPoison: 2,
    acts: [['crush', 45], ['breath', 35], ['swell', 20]] },
  ghoul: { n: '굶주린 구울', hp: 42, atk: 9, def: 0, mag: 0, lowest: true,
    acts: [['claw', 50], ['bite', 30], ['frenzy', 20]] },
  breaker: { n: '뼈 부수는 자', hp: 50, atk: 12, def: 5, mag: 0,
    acts: [['pound', 60], ['charge', 40]] },
  archer: { n: '해골 궁수', hp: 30, atk: 8, def: 0, mag: 0, shy: true,
    acts: [['shoot', 50], ['firearrow', 30], ['volley', 20]] },
  wraith: { n: '흐느끼는 원혼', hp: 24, atk: 0, def: 0, mag: 10, physRes: 0.5,
    acts: [['chill', 50], ['sob', 30], ['scream', 20]] },
  priest: { n: '시체 사제', hp: 34, atk: 4, def: 0, mag: 10,
    acts: [['bless', 40], ['prayer', 30], ['revive', 30]] },
  witch: { n: '무덤 마녀', hp: 32, atk: 3, def: 0, mag: 10,
    acts: [['wither', 40], ['decay', 35], ['transfer', 25]] },
  warden: { n: '녹슨 수문장', hp: 85, atk: 10, def: 15, mag: 0, elite: true, undying: true,
    acts: [['wall', 35], ['spear', 40], ['stance', 25]] },
  headsman: { n: '목 없는 처형인', hp: 80, atk: 14, def: 5, mag: 0, elite: true, execute: 0.5,
    acts: [['axe', 45], ['chain', 30], ['sentence', 25]] },
  necro: { n: '뼈를 엮는 강령술사', hp: 70, atk: 4, def: 5, mag: 12, elite: true, necro: true,
    acts: [['raise', 40], ['drain', 35], ['blast', 25]] },
  bone: { n: '되살아난 뼈', hp: 15, atk: 6, def: 0, mag: 0, summon: true, acts: [['scratch', 100]] },
  coffin: { n: '빈 관', hp: 20, atk: 0, def: 0, mag: 0, summon: true, coffin: true, acts: [['wait', 100]] },
  // ── 2막 ──
  oknight: { n: '납골당 기사', hp: 80, atk: 12, def: 12, mag: 0, guard: true, acts: [['rampart', 40], ['cleave', 40], ['march', 20]] },
  heap: { n: '뼈 무더기', hp: 75, atk: 10, def: 0, mag: 0, cap: 12, acts: [['press', 45], ['shards', 35], ['restack', 20]] },
  spear: { n: '해골 창병', hp: 55, atk: 13, def: 5, mag: 0, pierce: true, acts: [['thrust', 50], ['javelin', 30], ['trip', 20]] },
  zealot: { n: '피 굳은 광신도', hp: 60, atk: 12, def: 0, mag: 0, zeal: true, acts: [['frenzy3', 45], ['selfwhip', 25], ['bloodstrike', 30]] },
  choir: { n: '성가대 망령', hp: 32, atk: 0, def: 0, mag: 13, acts: [['requiem', 40], ['oblivion', 35], ['highnote', 25]] },
  xbow: { n: '저주받은 석궁수', hp: 34, atk: 12, def: 0, mag: 0, gap: true, acts: [['bolt', 50], ['apbolt', 30], ['mark', 20]] },
  embalm: { n: '시체 방부사', hp: 38, atk: 4, def: 0, mag: 12, acts: [['embalm', 35], ['shroud', 40], ['oil', 25]] },
  inquis: { n: '이단 심문관', hp: 36, atk: 6, def: 0, mag: 12, buffSeek: true, acts: [['seize', 30], ['accuse', 35], ['confess', 35]] },
  marshal: { n: '망자 기사단장', hp: 135, atk: 17, def: 14, mag: 0, elite: true, bond: true, acts: [['charge2', 35], ['oath', 30], ['duel', 35]] },
  rider: { n: '망령 기병', hp: 85, atk: 15, def: 5, mag: 0, elite: true, dodge: true, acts: [['lance', 50], ['trample', 30], ['wheel', 20]] },
  arch: { n: '납골당 대주교', hp: 70, atk: 4, def: 5, mag: 14, elite: true, lich: true, acts: [['reliq', 30], ['excomm', 35], ['offer', 35]] },
  sun: { n: '해의 성상', hp: 140, atk: 17, def: 12, mag: 0, boss: 'sun', acts: [] },
  moon: { n: '달의 성상', hp: 140, atk: 0, def: 8, mag: 17, boss: 'moon', acts: [] },
  judge: { n: '이단 재판장', hp: 160, atk: 6, def: 6, mag: 15, boss: 'judge', acts: [] },
  cond: { n: '성가대장', hp: 200, atk: 0, def: 6, mag: 18, boss: 'cond', acts: [] },
  reliq: { n: '성물함', hp: 20, atk: 0, def: 0, mag: 0, summon: true, acts: [['wait', 100]] },
  // 보스
  bell: { n: '장송의 종', hp: 210, atk: 14, def: 10, mag: 14, boss: 'bell', size: 2, noMove: true, acts: [] },
  digger: { n: '왕의 묘혈꾼', hp: 210, atk: 15, def: 8, mag: 0, boss: 'digger', acts: [] },
  bride: { n: '재의 신부', hp: 180, atk: 6, def: 5, mag: 14, boss: 'bride', acts: [] },
};

const COMBOS = {
  solo: [[['skel'], 1], [['ghoul'], 1], [['breaker'], 1], [['archer'], 1], [['priest'], 1], [['witch'], 1]],
  first: [[['skel', 'archer'], 40], [['ghoul', 'breaker'], 35], [['bloat', 'archer'], 25]],
  two: [[['bloat', 'priest'], 22], [['breaker', 'witch'], 22], [['ghoul', 'witch'], 20], [['skel', 'wraith'], 18], [['archer', 'priest'], 18]],
  three: [[['breaker', 'witch', 'priest'], 16], [['bloat', 'witch', 'priest'], 15], [['skel', 'wraith', 'archer'], 15],
    [['ghoul', 'witch', 'wraith'], 14], [['skel', 'archer', 'priest'], 14], [['skel', 'breaker', 'witch'], 13], [['bloat', 'ghoul', 'priest'], 13]],
  elite: {
    warden: [['warden', 'archer'], ['warden', 'archer', 'witch']],
    headsman: [['headsman', 'wraith'], ['headsman', 'wraith', 'witch']],
    necro: [['skel', 'necro'], ['ghoul', 'necro', 'priest']],
  },
  first2: [[['oknight', 'spear'], 40], [['heap', 'zealot'], 35], [['oknight', 'xbow'], 25]],
  two2: [[['oknight', 'choir'], 22], [['zealot', 'embalm'], 20], [['spear', 'xbow'], 20], [['heap', 'embalm'], 18], [['oknight', 'inquis'], 20]],
  three2: [[['oknight', 'choir', 'xbow'], 16], [['zealot', 'inquis', 'embalm'], 15], [['oknight', 'spear', 'choir'], 15], [['heap', 'embalm', 'xbow'], 14],
    [['heap', 'inquis', 'choir'], 14], [['zealot', 'spear', 'embalm'], 13], [['spear', 'inquis', 'xbow'], 13]],
  elite2: { marshal: [['marshal', 'xbow'], ['marshal', 'choir', 'xbow']], rider: [['rider', 'zealot'], ['rider', 'spear', 'inquis']], arch: [['heap', 'arch'], ['oknight', 'xbow', 'arch']] },
  boss2: { twin: ['sun', 'moon'], judge: ['oknight', 'judge', 'inquis'], cond: ['oknight', 'choir', 'cond'] },
  boss: { bell: ['bell', 'archer'], digger: ['coffin', 'coffin', 'digger'], bride: ['skel', 'bride', 'priest'] },
};

// ───────── 정수 ─────────
// 카드: [이름, 종류 A/D/S, 비용, 장수, 대상, 효과]
// 대상: e12 적1·2열, e1 적1열, eany 적 아무나, eall 적 전원, self 자신, ally 아군1, allies 아군 전원, none
// 효과: d:[phys|mag, 계수, 연타], sh:[스탯, 계수], heal:[스탯,계수], st:[상태, 값](대상에게), sst:[상태,값](자신),
//       draw, ap, ls(흡수 비율), pull, push, sac(HP계수), 그 밖의 특수 키
const ESS = {
  // 1막 몬스터 정수
  gravekeeper: { n: '무덤지기', g: 1, trait: { keepShield: 0.7 }, cards: [
    ['방패 세우기', 'D', 15, 2, 'self', { sh: ['def', 2.0] }],
    ['묘지기의 외침', 'S', 20, 1, 'self', { sst: ['taunt', 2], sh: ['def', 1.0] }],
    ['방패 밀치기', 'A', 20, 1, 'e1', { d: ['phys', 0.5], shieldBash: 0.5, push: 1 }]] },
  rotflesh: { n: '부패한 살', g: 0, trait: { hp: 35 }, cards: [
    ['썩은 숨', 'S', 15, 1, 'eany', { st: ['poison', 5] }],
    ['터뜨리기', 'A', 30, 1, 'e12', { d: ['phys', 1.0], detonate: true }],
    ['부풀기', 'S', 20, 1, 'self', { sst: ['regen', 3] }]] },
  hunger: { n: '굶주림', g: 0, trait: { killHeal: 8 }, cards: [
    ['할퀴기', 'A', 10, 1, 'e12', { d: ['phys', 0.6, 2] }],
    ['허기', 'S', 0, 1, 'none', { draw: 1 }],
    ['물어뜯기', 'A', 20, 1, 'e1', { d: ['phys', 1.4], ls: 0.5 }]] },
  crusher: { n: '분쇄', g: 1, trait: { bigHit: 0.3 }, cards: [
    ['숨 고르기', 'S', 0, 1, 'none', { reserve: 15, lockOwner: true }],
    ['뼈 깨기', 'A', 20, 1, 'e1', { d: ['phys', 1.5], st: ['decay', 2] }],
    ['분쇄', 'A', 45, 2, 'e12', { d: ['phys', 4.5], breakShield: true }]] },
  firearrow: { n: '불화살', g: 0, trait: { burnBonus: 5 }, cards: [
    ['불화살', 'A', 15, 2, 'eany', { d: ['phys', 0.8], st: ['burn', 3] }],
    ['화살비', 'A', 40, 1, 'eall', { d: ['phys', 1.0], st: ['burn', 2] }]] },
  grudge: { n: '원한', g: 1, trait: { physTaken: -0.35 }, cards: [
    ['흐느낌', 'A', 15, 2, 'eany', { d: ['mag', 1.4] }],
    ['원한의 울음', 'S', 30, 1, 'eall', { st: ['weak', 2] }],
    ['저승의 손', 'A', 30, 1, 'eany', { d: ['mag', 2.0], st: ['freeze', 2] }]] },
  scripture: { n: '검은 경전', g: 1, trait: { supportOther: 0.4 }, cards: [
    ['축복', 'D', 15, 2, 'ally', { sh: ['mag', 1.2], st: ['regen', 2] }],
    ['검은 기도', 'S', 30, 1, 'allies', { st: ['enrage', 2], draw: 1 }],
    ['장례 기도', 'S', 45, 1, 'allies', { heal: ['mag', 2.0], cleanse1: true }]] },
  cursedsoil: { n: '저주받은 흙', g: 0, trait: { curseTurns: 2 }, cards: [
    ['시드는 손길', 'A', 10, 1, 'eany', { d: ['mag', 0.8], st: ['weak', 1] }],
    ['부패의 저주', 'S', 20, 1, 'eall', { d: ['mag', 0.4], st: ['decay', 1] }],
    ['저주 옮기기', 'S', 10, 1, 'none', { cleanseTransfer: true }]] },
  // 1막 엘리트 정수
  wardenE: { n: '수문장', g: 1, trait: { counterX2: true }, cards: [
    ['방패벽', 'D', 30, 2, 'allies', { sh: ['def', 1.5] }],
    ['반격 태세', 'S', 20, 1, 'self', { sst: ['taunt', 2], sst2: ['counter', 2], sh: ['def', 1.0] }],
    ['창 찌르기', 'A', 20, 1, 'e1', { d: ['phys', 1.6], push: 1 }]] },
  headsmanE: { n: '처형인', g: 2, trait: { execute: 0.5 }, cards: [
    ['도끼질', 'A', 20, 2, 'e12', { d: ['phys', 1.8] }],
    ['사슬 끌기', 'A', 20, 1, 'eany', { d: ['phys', 0.8], pull: 2 }],
    ['처형 선고', 'S', 10, 1, 'eany', { st: ['brand', 2] }],
    ['참수', 'A', 60, 1, 'e12', { d: ['phys', 5.0], killAp: 30 }]] },
  necroE: { n: '강령', g: 2, trait: { minionDraw: true }, cards: [
    ['뼈 일으키기', 'S', 20, 2, 'self', { minion: 1 }],
    ['생명 흡수', 'A', 20, 1, 'eany', { d: ['mag', 1.4], ls: 1.0 }],
    ['뼈 폭발', 'A', 0, 1, 'eall', { boneBlast: true, d: ['mag', 1.0], st: ['decay', 2] }],
    ['피의 대가', 'S', 0, 1, 'none', { sac: 0.08, ap: 20 }]] },
  // 1막 보스 정수 (essences-list-2.md)
  bellE: { n: '조종', g: 2, trait: { tollE: true }, cards: [
    ['울림', 'A', 15, 2, 'eall', { d: ['mag', 0.6], st: ['res', 1] }],
    ['줄 당기기', 'S', 10, 1, 'self', { tollAdd: 2, draw: 1 }],
    ['메아리', 'D', 20, 1, 'self', { sh: ['def', 1.0], shPerToll: 0.3 }],
    ['장송', 'A', 40, 1, 'eall', { d: ['mag', 1.5], perToll: 0.5, perRes: 0.4, tollReset: true }]] },
  diggerE: { n: '묘혈', g: 2, trait: { grave: 50 }, cards: [
    ['삽 휘두르기', 'A', 20, 2, 'e12', { d: ['phys', 1.5], push: 1 }],
    ['묘혈 옮기기', 'S', 0, 1, 'none', { moveGrave: true }],
    ['매장', 'A', 40, 1, 'grave', { d: ['phys', 2.5], st: ['stun', 1] }],
    ['흙 덮기', 'D', 20, 1, 'self', { sh: ['def', 1.5], sst: ['regen', 2] }]] },
  brideE: { n: '서약', g: 3, trait: { vow: true }, cards: [
    ['재의 입맞춤', 'A', 20, 2, 'eany', { d: ['mag', 1.4], st: ['burn', 3] }],
    ['부케 던지기', 'A', 30, 1, 'eall', { d: ['mag', 1.0], veilBonus: 0.5 }],
    ['면사포 고르기', 'D', 10, 1, 'self', { sh: ['mag', 0.8], sst: ['veil', 1] }],
    ['혼례', 'S', 0, 1, 'none', { reserve: 10 }]] },
  // 공용 정수 3차: 행동력·식량 (essences-list-8.md, 2026-12-20 개편 4단계)
  torch: { n: '횃불지기', g: 0, trait: { ember: 1 }, cards: [
    ['기름 붓기', 'S', 0, 1, 'none', { ap: 15, once: true, drawnAp: 10 }],
    ['횃불 휘두르기', 'A', 15, 1, 'e12', { d: ['phys', 1.1], st: ['burn', 1] }],
    ['불씨 나누기', 'S', 0, 1, 'none', { draw: 1, once: true }]] },
  cook: { n: '요리사', g: 0, trait: { cook: 1 }, cards: [
    ['보존식 만들기', 'S', 10, 1, 'none', { food: 2, once: true }],
    ['푸짐한 스튜', 'S', 0, 1, 'allies', { heal: ['mag', 0.8], ap: 20, foodCost: 2, once: true }],
    ['식칼', 'A', 10, 1, 'e12', { d: ['phys', 1.3] }]] },
  silent: { n: '묵언 수도자', g: 1, trait: { few: 1 }, cards: [
    ['명상', 'S', 0, 1, 'none', { reserve: 10, endTurn: true }],
    ['묵직한 일격', 'A', 40, 1, 'e12', { d: ['phys', 3.2] }],
    ['침묵의 맹세', 'D', 20, 1, 'self', { sh: ['def', 2.0], sst: ['ward', 1] }]] },
  changer: { n: '환전상', g: 1, trait: { winGold: 8 }, cards: [
    ['금화 뿌리기', 'S', 0, 2, 'none', { ap: 20, goldCost: 12, drawnAp: 5 }],
    ['동전 주머니', 'A', 15, 1, 'e12', { d: ['phys', 1.4], goldGain: 3 }],
    ['장부 방패', 'D', 15, 1, 'self', { sh: ['def', 1.6] }]] },
  astro: { n: '점성술사', g: 2, trait: { star: 1 }, cards: [
    ['별자리 읽기', 'S', 0, 1, 'none', { starNow: true, once: true, drawnAp: 10 }],
    ['유성', 'A', 30, 1, 'eall', { d: ['mag', 1.2] }],
    ['별빛 방패', 'D', 15, 1, 'ally', { sh: ['mag', 1.5], draw: 1 }]] },
  // 2막 몬스터 정수 (essences-list-5.md)
  escortE: { n: '호위 기사', g: 1, trait: { guardBack: 0.45 }, cards: [
    ['성벽 세우기', 'D', 20, 2, 'self', { sh: ['def', 1.4], backSh: 1.2 }],
    ['내리베기', 'A', 15, 1, 'e12', { d: ['phys', 1.9] }],
    ['진군', 'A', 20, 1, 'e1', { d: ['phys', 1.2], sst: ['enrage', 1], selfSh: ['def', 0.8] }]] },
  heapE: { n: '뼈 무더기', g: 0, trait: { hitCap: 0.15 }, cards: [
    ['뼈 갑옷', 'D', 15, 1, 'self', { sh: ['def', 1.8] }],
    ['뼈 파편', 'A', 20, 1, 'eall', { d: ['phys', 1.0] }],
    ['다시 쌓기', 'S', 20, 1, 'self', { heal: ['def', 1.0] }]] },
  spearE: { n: '창병', g: 0, trait: { pierceBack: 0.5 }, cards: [
    ['찌르기', 'A', 10, 2, 'e12', { d: ['phys', 1.0] }],
    ['창 던지기', 'A', 20, 1, 'eany', { d: ['phys', 1.8] }],
    ['걸어 넘기기', 'A', 15, 1, 'e1', { d: ['phys', 1.0], push: 1 }]] },
  zealotE: { n: '광신', g: 1, trait: { sacEnrage: 2 }, cards: [
    ['채찍 광란', 'A', 20, 2, 'eany', { d: ['phys', 0.9, 3] }],
    ['자기 채찍', 'S', 0, 1, 'none', { sac: 0.08, draw: 1 }],
    ['순교의 일격', 'A', 30, 1, 'e12', { d: ['phys', 2.8], martyr: 0.2 }]] },
  choirE: { n: '진혼곡', g: 1, trait: { allDraw: true }, cards: [
    ['진혼가', 'A', 25, 2, 'eall', { d: ['mag', 0.9] }],
    ['잊힌 가사', 'S', 20, 1, 'eall', { st: ['weak', 1] }],
    ['높은 음', 'A', 15, 1, 'eany', { d: ['mag', 1.8] }]] },
  xbowE: { n: '석궁', g: 0, trait: { vsNoShield: 35 }, cards: [
    ['볼트', 'A', 10, 2, 'eany', { d: ['phys', 1.1] }],
    ['철갑 볼트', 'A', 20, 1, 'eany', { d: ['phys', 1.4], breakShield: true }],
    ['표식', 'S', 10, 1, 'eany', { st: ['brand', 1], reserve: 5 }]] },
  embalmE: { n: '방부', g: 1, trait: { cleanseWard: true }, cards: [
    ['방부 처리', 'S', 20, 1, 'ally', { cleanse1: true, heal: ['mag', 1.0] }],
    ['수의 감기', 'D', 15, 2, 'ally', { sh: ['def', 1.6] }],
    ['성유 바르기', 'S', 30, 1, 'allies', { st: ['oil', 2] }]] },
  inquisE: { n: '심문', g: 1, trait: { stealBuff: true }, cards: [
    ['고발', 'A', 15, 2, 'eany', { d: ['mag', 1.0], st: ['brand', 1] }],
    ['자백 강요', 'S', 20, 1, 'eany', { d: ['mag', 0.8], st: ['weak', 2] }],
    ['화형대', 'A', 30, 1, 'eany', { d: ['mag', 3.5], perDebuff: 0.5 }]] },
  // 2막 엘리트·보스 정수 (essences-list-6.md)
  marshalE: { n: '결속', g: 2, trait: { allyDR: 10 }, cards: [
    ['결투 신청', 'S', 15, 1, 'self', { sst: ['taunt', 2] }],
    ['기사단 돌격', 'A', 30, 1, 'e12all', { d: ['phys', 1.9] }],
    ['맹세', 'D', 30, 1, 'allies', { sh: ['def', 1.3] }],
    ['지휘 검', 'A', 20, 2, 'e12', { d: ['phys', 1.8], perAlly: 0.3 }]] },
  riderE: { n: '질풍', g: 1, trait: { firstHalf: true }, cards: [
    ['창 돌격', 'A', 20, 2, 'e12', { d: ['phys', 1.6] }],
    ['짓밟기', 'A', 40, 1, 'eall', { d: ['phys', 1.0], byPos: [2.4, 1.8, 1.2, 0.6] }],
    ['선회', 'S', 0, 1, 'self', { sst: ['enrage', 1] }]] },
  archE: { n: '성물함', g: 2, trait: { onceDraw: true }, cards: [
    ['성물함 세우기', 'S', 20, 1, 'self', { selfUndying: true, once: true }],
    ['파문', 'A', 25, 2, 'eany', { d: ['mag', 2.2], st: ['weak', 1] }],
    ['봉헌', 'S', 30, 1, 'allies', { heal: ['mag', 0.6], st: ['oil', 1] }],
    ['유골 꺼내기', 'S', 10, 1, 'none', { draw: 2, once: true }]] },
  twinE: { n: '일월', g: 2, trait: { multi: 25 }, cards: [
    ['해와 달', 'A', 20, 2, 'e12all', { d: ['phys', 1.2] }],
    ['정오', 'A', 30, 1, 'e12all', { d: ['phys', 1.6], st: ['burn', 2] }],
    ['월식', 'S', 20, 1, 'e12all', { st: ['brand', 1], selfSh: ['def', 1.0] }],
    ['빛의 방패', 'D', 20, 1, 'allies', { sh: ['def', 1.0] }]] },
  judgeE: { n: '판결', g: 3, trait: { verdictE: 10 }, cards: [
    ['죄목 기록', 'S', 0, 1, 'none', { exileDraw: 2 }],
    ['심문', 'A', 20, 2, 'eany', { d: ['mag', 1.6], perVerdict: 0.2 }],
    ['화형', 'A', 60, 1, 'eall', { d: ['mag', 2.4], perVerdict: 0.4 }],
    ['장부 덮기', 'S', 10, 1, 'none', { draw: 1, once: true }]] },
  condE: { n: '지휘', g: 2, trait: { podium: 25 }, cards: [
    ['지휘봉', 'A', 20, 2, 'baton', { d: ['mag', 1.4], baton: [2.4, 1.0, 1.4] }],
    ['박자 바꾸기', 'S', 10, 1, 'none', { draw: 1 }],
    ['합창', 'S', 30, 1, 'allies', { st: ['enrage', 1], sh: ['def', 0.6] }],
    ['마지막 악장', 'S', 20, 1, 'none', { draw: 1, once: true }]] },
  // 공용 정수 (상점·상자에서 나오는 것 일부)
  soldier: { n: '떠돌이 병사', g: 0, trait: { firstAtk: 0.15 }, cards: [
    ['베기', 'A', 10, 2, 'e12', { d: ['phys', 1.2] }],
    ['방패 올리기', 'D', 10, 1, 'self', { sh: ['def', 1.3] }]] },
  herbalist: { n: '약초꾼', g: 0, trait: { healUp: 0.2, postHeal: 0.06 }, cards: [
    ['약초 찜질', 'S', 15, 2, 'ally', { heal: ['mag', 1.6] }],
    ['해독제', 'S', 10, 1, 'ally', { cleanse1: true, draw: 1 }]] },
  herald: { n: '전령', g: 0, trait: { startDraw: 1 }, cards: [
    ['급보', 'S', 0, 1, 'none', { draw: 2, skillAp: 5 }],
    ['질주', 'S', 5, 1, 'none', { draw: 1 }],
    ['단검 던지기', 'A', 10, 1, 'eany', { d: ['phys', 1.2] }]] },
  viper: { n: '독사 조련사', g: 1, trait: { poisonUp: 2 }, cards: [
    ['독 묻은 칼', 'A', 15, 2, 'e12', { d: ['phys', 0.8], st: ['poison', 3] }],
    ['독안개', 'S', 30, 1, 'eall', { st: ['poison', 3] }],
    ['맹독', 'S', 20, 1, 'eany', { doublePoison: true }]] },
  flamemonk: { n: '불꽃 수도사', g: 1, trait: { vsBurn: 0.2 }, cards: [
    ['불꽃 주먹', 'A', 15, 2, 'e1', { d: ['phys', 1.2], st: ['burn', 2] }],
    ['화염 고리', 'A', 30, 1, 'e12all', { d: ['mag', 1.2], st: ['burn', 2] }],
    ['내면의 불', 'S', 10, 1, 'self', { sst: ['enrage', 2], sst2: ['burn', 2] }]] },
  shieldknight: { n: '방패 기사', g: 1, trait: { shareShield: 0.5 }, cards: [
    ['막아서기', 'D', 15, 2, 'ally', { sh: ['def', 1.5] }],
    ['방패 돌진', 'A', 20, 1, 'e1', { shieldDmg: 3.0 }],
    ['굳건함', 'S', 20, 1, 'self', { sst: ['counter', 2], sst2: ['ward', 2] }]] },
  bloodknight: { n: '피의 기사', g: 2, trait: { lowHp: 0.3 }, cards: [
    ['피의 일격', 'A', 20, 2, 'e12', { sac: 0.05, d: ['phys', 2.2] }],
    ['피의 서약', 'S', 0, 1, 'none', { sac: 0.1, ap: 30 }],
    ['갈증', 'A', 30, 1, 'e1', { d: ['phys', 2.0], ls: 1.0 }],
    ['붉은 갑주', 'D', 20, 1, 'self', { lostShield: 0.3 }]] },
  commander: { n: '옛 기사단장', g: 3, trait: { apTurn: 10 }, cards: [
    ['진격 명령', 'S', 30, 1, 'allies', { st: ['enrage', 2] }],
    ['군기', 'D', 30, 1, 'allies', { sh: ['def', 1.5] }],
    ['기사단의 검', 'A', 20, 2, 'e12', { d: ['phys', 2.0] }],
    ['마지막 명령', 'S', 0, 1, 'none', { apFill: true, once: true }]] },
  // ───── 공용 정수 나머지 (essences-list-3.md, essences-list-7.md) ─────
  hunter: { n: '사냥꾼', g: 0, trait: { backAtk: 20 }, cards: [
    ['조준 사격', 'A', 15, 2, 'eany', { d: ['phys', 1.3] }],
    ['후퇴', 'S', 0, 1, 'self', { retreat: true, selfSh: ['def', 0.5] }]] },
  jailer: { n: '쇠사슬 간수', g: 0, trait: { moveDmg: 0.5 }, cards: [
    ['갈고리', 'A', 15, 2, 'eany', { d: ['phys', 1.1], pull: 1 }],
    ['걷어차기', 'A', 15, 1, 'e1', { d: ['phys', 1.3], push: 1 }]] },
  pilgrim: { n: '순례자', g: 0, trait: { lowAp: 15 }, cards: [
    ['순례길', 'S', 0, 1, 'none', { draw: 2, handDebt: 1 }],
    ['지팡이 짚기', 'A', 10, 1, 'e1', { d: ['phys', 1.3], emptyDraw: 2 }],
    ['기도문 외기', 'D', 15, 1, 'self', { sh: ['def', 1.6], lowHandDraw: 1 }]] },
  apprentice: { n: '마도 견습생', g: 0, trait: { firstMag: 15 }, cards: [
    ['마력 화살', 'A', 10, 2, 'eany', { d: ['mag', 1.2] }],
    ['마력 방벽', 'D', 10, 1, 'self', { sh: ['mag', 1.3] }]] },
  sentinel: { n: '파수꾼', g: 0, trait: { tauntDR: 15 }, cards: [
    ['외침', 'S', 10, 1, 'self', { sst: ['taunt', 2], sh: ['def', 1.0] }],
    ['방패 내밀기', 'D', 15, 1, 'self', { sh: ['def', 1.8] }],
    ['버티기', 'D', 20, 1, 'self', { sh: ['def', 1.4], sst: ['counter', 2] }]] },
  wpriest: { n: '떠돌이 사제', g: 0, trait: { regenK: 0.07, postHeal: 0.06 }, cards: [
    ['축복의 물', 'S', 15, 1, 'ally', { st: ['regen', 3] }],
    ['짧은 기도', 'S', 10, 1, 'ally', { heal: ['mag', 1.4] }],
    ['함께 견디기', 'S', 30, 1, 'allies', { st: ['regen', 2] }]] },
  thief: { n: '도둑', g: 0, trait: { vsFull: 30, killGold: 5 }, cards: [
    ['기습 단검', 'A', 15, 1, 'eany', { d: ['phys', 1.4] }],
    ['소매치기', 'S', 15, 1, 'eany', { strip: 1, draw: 1 }],
    ['연막', 'S', 10, 1, 'self', { smoke: true, draw: 1 }]] },
  porter: { n: '짐꾼', g: 0, trait: { porter: 1 }, cards: [
    ['짐 내려놓기', 'S', 0, 1, 'none', { discard: 1, reserve: 15, draw: 1 }],
    ['어깨 빌려주기', 'D', 15, 1, 'ally', { sh: ['def', 1.2] }],
    ['나눠 먹기', 'S', 20, 1, 'ally', { heal: ['mag', 1.0], cleanse1: true }]] },
  storm: { n: '폭풍 술사', g: 1, trait: { magShock: 1 }, cards: [
    ['번개', 'A', 15, 2, 'eany', { d: ['mag', 1.4] }],
    ['연쇄 번개', 'A', 40, 1, 'eall', { d: ['mag', 1.2] }],
    ['방전', 'A', 20, 1, 'eany', { d: ['mag', 0], discharge: 1.2 }]] },
  frostH: { n: '서리 사냥꾼', g: 1, trait: { vsFrozen: 40 }, cards: [
    ['서리 화살', 'A', 10, 2, 'eany', { d: ['phys', 1.2], st: ['freeze', 1] }],
    ['얼음 감옥', 'S', 20, 1, 'eany', { st: ['freeze', 3] }],
    ['깨뜨리기', 'A', 30, 1, 'e12', { d: ['phys', 1.8], shatter: true }]] },
  alchemist: { n: '연금술사', g: 1, trait: { tmpFree: 1 }, cards: [
    ['물약 조제', 'S', 10, 2, 'none', { brew: true }],
    ['산성 플라스크', 'A', 20, 1, 'eany', { d: ['mag', 1.2], st: ['decay', 2] }],
    ['증류', 'S', 0, 1, 'none', { distill: 35 }]] },
  frostM: { n: '서리 술사', g: 1, trait: { freezeHold: 1 }, cards: [
    ['냉기 화살', 'A', 20, 2, 'eany', { d: ['mag', 1.8], st: ['freeze', 1] }],
    ['눈보라', 'A', 30, 1, 'eall', { d: ['mag', 0.9], st: ['freeze', 1] }],
    ['얼음 방패', 'D', 15, 1, 'ally', { sh: ['mag', 1.8] }]] },
  hammer: { n: '망치 수도사', g: 1, trait: { vsStun: 30 }, cards: [
    ['흔들기', 'A', 15, 2, 'e1', { d: ['phys', 1.4], cheapen: ['정수리 치기', 10] }],
    ['정수리 치기', 'A', 30, 1, 'e1', { d: ['phys', 2.0], st: ['stun', 1] }],
    ['수행', 'D', 20, 1, 'self', { sh: ['def', 1.8], sst: ['ward', 1] }]] },
  giant: { n: '거한', g: 1, trait: { hpPct: 0.15, regenDR: 10 }, cards: [
    ['버티는 몸', 'S', 20, 1, 'self', { sst: ['regen', 3], sst2: ['taunt', 1] }],
    ['몸으로 막기', 'D', 15, 2, 'ally', { sh: ['def', 1.0], shHp: 0.05 }],
    ['육탄 돌진', 'A', 30, 1, 'e1', { d: ['phys', 0], hpDmg: 0.25, push: 1 }]] },
  smith: { n: '종군 대장장이', g: 1, trait: { smithDraw: 1 }, cards: [
    ['날 갈기', 'S', 0, 2, 'ally', { hone: 50 }],
    ['갑옷 손질', 'S', 5, 1, 'ally', { armor: 50 }],
    ['급조 망치', 'A', 15, 1, 'e1', { d: ['phys', 1.8] }]] },
  tknight: { n: '벼락 기사', g: 1, trait: { conductor: 2 }, cards: [
    ['전류 창', 'A', 15, 2, 'e12', { d: ['phys', 1.3], st: ['shock', 1] }],
    ['낙뢰', 'A', 40, 1, 'eany', { d: ['phys', 3.5], shockX2: true }],
    ['도체 갑옷', 'D', 20, 1, 'self', { sh: ['def', 1.6], sst: ['counter', 1] }]] },
  drummer: { n: '군악대 고수', g: 1, trait: { buffDur: 1 }, cards: [
    ['진군 북', 'S', 10, 1, 'allies', { st: ['enrage', 1] }],
    ['박자', 'S', 5, 1, 'ally', { st: ['counter', 1], sh: ['def', 0.6] }],
    ['쉼표', 'S', 15, 1, 'allies', { st: ['regen', 1] }],
    ['결전의 북', 'S', 20, 1, 'ally', { st: ['enrage', 2], st2: ['ward', 2] }]] },
  tactician: { n: '전술가', g: 2, trait: { apHand: 20 }, cards: [
    ['작전 회의', 'S', 0, 1, 'none', { draw: 2 }],
    ['기회 포착', 'S', 0, 2, 'none', { nextDisc: 10 }],
    ['명령', 'S', 20, 1, 'none', { freeCard: true }],
    ['진형 정비', 'S', 10, 1, 'ally', { sh: ['def', 0.8], selfSh: ['def', 0.8], notSelf: true }]] },
  wraithH: { n: '망령 사냥꾼', g: 2, trait: { perDeb: 10 }, cards: [
    ['은 화살', 'A', 20, 2, 'eany', { d: ['phys', 1.8] }],
    ['성수', 'S', 20, 1, 'eany', { st: ['brand', 2], strip: 1 }],
    ['정화의 빛', 'S', 40, 1, 'allies', { cleanseAll: true }],
    ['심판', 'A', 40, 1, 'eany', { d: ['phys', 3.5] }]] },
  archivist: { n: '기록관', g: 2, trait: { keep: 1 }, cards: [
    ['책갈피', 'S', 0, 1, 'none', { keepAdd: 1, draw: 2 }],
    ['색인', 'S', 0, 2, 'none', { tutor: true }],
    ['무거운 책', 'A', 15, 1, 'e1', { d: ['phys', 1.5], perKept: 0.5 }],
    ['필사', 'S', 5, 1, 'none', { copy: true }]] },
  saint: { n: '자비의 성녀', g: 2, trait: { overflow: 1, postHeal: 0.12 }, cards: [
    ['치유의 손', 'S', 15, 2, 'ally', { heal: ['mag', 2.0] }],
    ['성역', 'S', 40, 1, 'allies', { heal: ['mag', 1.3], st: ['ward', 1] }],
    ['정화의 기도', 'S', 20, 1, 'ally', { cleanseAll: true, once: true }],
    ['대신 아파하기', 'S', 0, 1, 'ally', { sac: 0.1, heal: ['mhp', 0.2], notSelf: true }]] },
  weaver: { n: '저주 직조사', g: 2, trait: { weakAura: 25 }, cards: [
    ['저주 엮기', 'S', 15, 2, 'eany', { d: ['mag', 1.0], sts: [['weak', 1], ['decay', 1], ['brand', 1]] }],
    ['고통 잇기', 'S', 20, 1, 'eany', { spread: true }],
    ['쇠약의 노래', 'S', 20, 1, 'eall', { sts: [['weak', 1], ['decay', 1]] }],
    ['저주 터뜨리기', 'A', 30, 1, 'eany', { d: ['mag', 1.5], perDebuff: 1.2, clearDebuff: true }]] },
  duelist: { n: '결투사', g: 2, trait: { oneOnOne: 15 }, cards: [
    ['겨누기', 'S', 10, 1, 'eany', { st: ['brand', 1], aim: true }],
    ['찌르고 빠지기', 'A', 20, 2, 'eany', { d: ['phys', 1.9], duelDraw: 1 }],
    ['받아치기', 'S', 15, 1, 'self', { sst: ['counter', 2], selfSh: ['def', 0.8] }],
    ['결판', 'A', 50, 1, 'eany', { d: ['phys', 4.5], duelKillAp: 30 }]] },
  ashMage: { n: '재의 마도사', g: 2, trait: { aftermath: 10 }, cards: [
    ['마력탄', 'A', 10, 2, 'eany', { d: ['mag', 1.3] }],
    ['응축', 'S', 0, 1, 'self', { condense: 50 }],
    ['재 폭풍', 'A', 50, 1, 'eall', { d: ['mag', 2.4] }],
    ['마력 장막', 'D', 20, 1, 'ally', { sh: ['mag', 2.2] }]] },
  prophet: { n: '재의 예언자', g: 3, trait: { handPlus: 1 }, cards: [
    ['예지', 'S', 0, 2, 'none', { foresee: 3 }],
    ['운명 비틀기', 'S', 10, 1, 'eany', { reroll: true }],
    ['재의 비', 'A', 40, 1, 'eall', { d: ['mag', 2.4], st: ['weak', 1] }],
    ['되감기', 'S', 0, 1, 'none', { rewind: 2, once: true }]] },
  timeThief: { n: '시간 도둑', g: 3, trait: { debt: 30 }, cards: [
    ['훔친 숨', 'S', 0, 1, 'none', { ap: 20, handDebt: 1 }],
    ['모래 뒤집기', 'S', 20, 1, 'none', { recall: true }],
    ['멈춘 순간', 'S', 20, 1, 'eany', { st: ['stun', 1], once: true }],
    ['시간의 칼날', 'A', 30, 1, 'e12', { d: ['phys', 2.5], perCard: 0.4 }],
    ['되돌림', 'S', 10, 1, 'ally', { cleanse1: true, draw: 1 }]] },
  redeemer: { n: '대속의 성인', g: 3, trait: { redeem: 0.15, postHeal: 0.12 }, cards: [
    ['손을 얹다', 'S', 20, 1, 'ally', { heal: ['mag', 1.8], st: ['regen', 2] }],
    ['수호의 빛', 'S', 30, 1, 'allies', { st: ['ward', 2], sh: ['def', 0.6] }],
    ['짐을 지다', 'S', 0, 1, 'ally', { bear: true, notSelf: true }],
    ['성인의 행진', 'S', 40, 1, 'allies', { st: ['enrage', 2], st2: ['regen', 2] }],
    ['마지막 기적', 'S', 0, 1, 'allies', { heal: ['mag', 2.0], once: true }]] },
};
const ESS_BY_MONSTER = { skel: 'gravekeeper', bloat: 'rotflesh', ghoul: 'hunger', breaker: 'crusher', archer: 'firearrow',
  wraith: 'grudge', priest: 'scripture', witch: 'cursedsoil', warden: 'wardenE', headsman: 'headsmanE', necro: 'necroE',
  oknight: 'escortE', heap: 'heapE', spear: 'spearE', zealot: 'zealotE', choir: 'choirE', xbow: 'xbowE', embalm: 'embalmE', inquis: 'inquisE',
  marshal: 'marshalE', rider: 'riderE', arch: 'archE' };
const ESS_BY_BOSS = { bell: 'bellE', digger: 'diggerE', bride: 'brideE', twin: 'twinE', judge: 'judgeE', cond: 'condE' };
const COMMON_BY_GRADE = [ // 공용 정수 40종 (등급별, 3차 5종 포함)
  ['soldier', 'herbalist', 'herald', 'hunter', 'jailer', 'pilgrim', 'apprentice', 'sentinel', 'wpriest', 'thief', 'porter', 'torch', 'cook'],
  ['viper', 'flamemonk', 'shieldknight', 'storm', 'frostH', 'alchemist', 'frostM', 'hammer', 'giant', 'smith', 'tknight', 'drummer', 'silent', 'changer'],
  ['bloodknight', 'tactician', 'wraithH', 'archivist', 'saint', 'weaver', 'duelist', 'ashMage', 'astro'],
  ['commander', 'prophet', 'timeThief', 'redeemer']];

if (process.env.SIM_R) Object.assign(R, JSON.parse(process.env.SIM_R));
if (process.env.SIM_R) Object.assign(R, JSON.parse(process.env.SIM_R)); // 실험용: SIM_R='{"need":{"1":120,"2":120}}'
module.exports = { R, E, COMBOS, ESS, ESS_BY_MONSTER, ESS_BY_BOSS, COMMON_BY_GRADE };
