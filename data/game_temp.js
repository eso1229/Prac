// 임시 콘텐츠 (구현 17번): 새 전투로 한 판을 돌려 보기 위한 옛 프로토타입 적·정수의 새 형식판.
// 진짜 1막 적(18·19번), 보스(21~23번), 정수(20·24·25번)가 들어오면 이 파일과 data/map.js의 ENCOUNTERS를 바꾼다.
// 키가 temp로 시작한다. 보상 후보는 이 파일의 정수만 쓴다 (TEMP_ESSENCE_KEYS).
const TEMP_ENEMIES = {
  tempSoldier: { name: "해골 병사", hp: 50, atk: 8, def: 8, acts: [
    { id: "slash", name: "베기", w: 55, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.0 }] },
    { id: "guard", name: "방패", w: 45, target: "self", fx: [{ op: "shield", stat: "def", k: 1.5 }] },
  ] },
  tempArcher: { name: "해골 궁수", hp: 30, atk: 8, acts: [
    { id: "shoot", name: "사격", w: 70, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.0 }] },
    { id: "fire", name: "불화살", w: 30, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 0.6 }, { op: "status", key: "burn", n: 2 }] },
  ] },
  tempCultist: { name: "광신도", hp: 34, atk: 6, mag: 10, acts: [
    { id: "curse", name: "저주", w: 40, target: "ally", kind: "debuff", fx: [{ op: "status", key: "weak", n: 2 }] },
    { id: "slash", name: "베기", w: 60, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.0 }] },
  ] },
  tempKnight: { name: "해골 기사", hp: 90, atk: 12, def: 12, acts: [
    { id: "slash", name: "베기", w: 40, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.0 }] },
    { id: "guard", name: "방패", w: 30, target: "self", fx: [{ op: "shield", stat: "def", k: 1.5 }] },
    { id: "raise", name: "검 치켜들기", w: 30, target: "self", kind: "charge", next: "smash", fx: [] },
    { id: "smash", name: "강타", w: 0, target: "ally", telegraph: true, fx: [{ op: "dmg", stat: "atk", k: 2.0 }] },
  ] },
  tempBoss: { name: "타락한 기사단장", hp: 200, atk: 12, def: 12, mag: 10, acts: [
    { id: "slam", name: "내려찍기", w: 35, target: "allyAll", fx: [{ op: "dmg", stat: "atk", k: 0.6 }] },
    { id: "guard", name: "방어", w: 25, target: "self", fx: [{ op: "shield", stat: "def", k: 2.0 }] },
    { id: "charge", name: "돌진", w: 40, target: "allyFront", fx: [{ op: "dmg", stat: "atk", k: 1.4 }, { op: "push", n: 1 }] },
  ] },
};
Object.assign(GAME_ENEMIES, TEMP_ENEMIES);

const TEMP_CARDS = {
  tempSlash: { name: "베기", type: "attack", cost: 10, target: "enemy12", fx: [{ op: "dmg", stat: "atk", k: 1.4 }] },
  tempBrace: { name: "방패 올리기", type: "defense", cost: 10, target: "self", fx: [{ op: "shield", stat: "def", k: 1.6 }] },
  tempAim: { name: "조준 사격", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", stat: "atk", k: 1.3 }] },
  tempRetreat: { name: "후퇴", type: "skill", cost: 0, target: "self", fx: [{ op: "shield", stat: "def", k: 0.8 }, { op: "push", n: 1 }] },
  tempWall: { name: "방패벽", type: "defense", cost: 20, target: "allyAll", fx: [{ op: "shield", stat: "def", k: 0.8 }, { op: "shield", stat: "def", k: 0.5, ownerPos: [1] }] },
  tempShove: { name: "밀치기", type: "attack", cost: 10, target: "enemy1", fx: [{ op: "dmg", stat: "atk", k: 1.0 }, { op: "push", n: 1 }] },
  tempEmber: { name: "불씨", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.8 }, { op: "status", key: "burn", n: 2 }] },
  tempBlaze: { name: "화염 폭발", type: "attack", cost: 40, target: "enemyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.0 }] },
  tempHeal: { name: "치유", type: "skill", cost: 20, target: "ally", fx: [{ op: "heal", stat: "mag", k: 1.5 }] },
  tempBless: { name: "축복", type: "skill", cost: 20, target: "ally", fx: [{ op: "status", key: "regen", n: 2 }, { op: "cleanse" }] },
  tempWard: { name: "보호막", type: "defense", cost: 15, target: "ally", fx: [{ op: "shield", stat: "mag", k: 1.4 }] },
};
Object.assign(GAME_CARDS, TEMP_CARDS);

// 특성은 아직 없다 (정수 콘텐츠 단계에서)
const TEMP_ESSENCES = {
  tempSteel: { name: "강철의 정수", grade: "common", cards: [{ id: "tempSlash", n: 2 }, { id: "tempBrace", n: 2 }] },
  tempFalcon: { name: "매의 정수", grade: "common", cards: [{ id: "tempAim", n: 3 }, { id: "tempRetreat", n: 1 }] },
  tempWall: { name: "철벽의 정수", grade: "rare", cards: [{ id: "tempWall", n: 2 }, { id: "tempShove", n: 2 }] },
  tempEmber: { name: "잿불의 정수", grade: "rare", cards: [{ id: "tempEmber", n: 3 }, { id: "tempBlaze", n: 1 }] },
  tempHoly: { name: "성수의 정수", grade: "common", cards: [{ id: "tempHeal", n: 2 }, { id: "tempBless", n: 1 }, { id: "tempWard", n: 1 }] },
};
Object.assign(GAME_ESSENCES, TEMP_ESSENCES);
const TEMP_ESSENCE_KEYS = Object.keys(TEMP_ESSENCES);
