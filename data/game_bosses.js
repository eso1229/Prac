// 보스 데이터 (구현 21번~, content/bosses.md, bosses-act1.md). 규칙은 js/engine/boss.js. 수치는 막 보정 전 값 (data/encounters.js ENEMY_SCALE)
// 보스도 GAME_ENEMIES에 들어간다. 행동 형식은 data/game_enemies.js와 같고, 페이즈마다 행동표가 따로 있다 (행동 id는 보스 안에서 겹치지 않게).
const GAME_BOSSES = {
  // 장송의 종 — 순간 화력 (큰 보스 1·2열). 기믹: 타종 카운트다운 → 장송, 종 멈추기
  funeralBell: { name: "장송의 종", boss: true, size: 2, hp: 210, atk: 14, def: 10, mag: 14, gimmick: "bell",
    intro: "종이 울린다. 묘역의 모든 것이 고개를 든다.", companions: ["archer"],
    passiveName: "타종", passiveDesc: "적 턴이 끝날 때마다 타종 +1. 문턱이 되면 장송을 예고한다. 한 아군 턴에 종의 체력을 문턱 이상 깎으면 타종 -1, 장송 예고 중이면 장송이 취소된다",
    phases: [
      { below: 1, tollMax: 4, stopNeed: 30, acts: [
        { id: "strike", name: "종 내려치기", w: 35, target: "ally", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.2 }] },
        { id: "ring", name: "울림", w: 30, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.5 }, { op: "status", key: "resonance", n: 1 }] },
        { id: "echo", name: "깨진 메아리", w: 20, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.5 }, { op: "status", key: "resonance", n: 2 }, { op: "status", key: "weak", n: 1 }] },
        { id: "pull", name: "줄 당기기", w: 15, target: "self", fx: [{ op: "gimmick", key: "toll", add: 1 }, { op: "shield", stat: "def", k: 1.0 }] },
      ] },
      { below: 0.5, line: "종에 금이 간다. 소리가 더 날카로워진다.", tollMax: 3, stopNeed: 25,
        enter: [{ op: "summon", key: "risenBone" }, { op: "summon", key: "risenBone" }, { op: "gimmick", key: "toll", add: 1 }], acts: [
        { id: "strike2", name: "종 내려치기", w: 30, target: "ally", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.5 }] },
        { id: "ring2", name: "울림", w: 35, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.7 }, { op: "status", key: "resonance", n: 1 }] },
        { id: "pull2", name: "줄 당기기", w: 15, target: "self", fx: [{ op: "gimmick", key: "toll", add: 1 }, { op: "shield", stat: "def", k: 1.5 }] },
        { id: "call", name: "종소리 부르기", w: 20, target: "self", kind: "summon", need: { slot: true }, alt: "ring2", fx: [{ op: "summon", key: "risenBone" }] },
      ] },
    ],
    extraActs: [
      // 장송: 대상의 공명 스택 × 3 추가 피해, 그 뒤 공명과 타종이 0
      { id: "knell", name: "장송", w: 0, target: "allyAll", telegraph: true, kind: "attack",
        fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.3, plusStatus: "resonance", plusMul: 3 }, { op: "cure", key: "resonance" }, { op: "gimmick", key: "toll", set: 0 }] },
      { id: "stagger", name: "비틀거림", w: 0, target: "self", kind: "charge", fx: [] },
    ] },
};
Object.assign(GAME_ENEMIES, GAME_BOSSES);
// 막마다 나올 수 있는 보스 (각 같은 확률, 막이 시작될 때 정한다). 1막의 왕의 묘혈꾼·재의 신부는 22·23번, 2막 보스는 2막 단계에서 넣는다
const BOSS_POOL = { 1: ["funeralBell"], 2: ["tempBoss"] };
