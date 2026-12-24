// 4막 적 (4막 구현 1번~, content/enemies-act4.md). 스탯은 막 보정 전 값 (보정은 data/encounters.js). 적는 법은 data/game_enemies.js
// 4막 장치 (규칙은 js/engine/host.js, 상태 글은 data/game_status.js):
//   host n  깃듦까지 남은 수. 적 턴이 끝날 때마다 1 줄고, 다 되면 악마로 변해 demonActs를 쓴다 (체력 30% 회복, 주는 피해 +30%, 받는 피해 +20%)
//   passive.dropGuard  변하는 순간 방어막과 도발이 사라진다   passive.haze  이번 턴에 카드를 쓰지 않은 대원에게 속삭임 1   passive.throne k  다른 적이 변할 때마다 방어막 방어력×k
//   passive.hollow { dmgIn, pass }  받는 피해 +%, 쓰러지면 깃듦이 가장 많이 남은 사람의 깃듦 -pass
//   효과의 hasten { n } 대상의 깃듦을 앞당긴다, mend { k } 대상이 제 최대 체력의 k만큼 회복   대상 enemyHost 깃듦이 가장 많이 남은 다른 사람, allyWhisper 속삭임이 가장 많은 아군   need.person 다른 사람이 있을 때만
Object.assign(GAME_ENEMIES, {
  kneeler: { name: "무릎 꿇은 백성", hp: 50, atk: 14, def: 0, mag: 0, host: 3,
    acts: [
      { id: "clutch", name: "소매 붙들기", w: 60, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 0.8 }, { op: "status", key: "weak", n: 1 }] },
      { id: "throwStone", name: "돌 던지기", w: 40, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.0 }] },
    ],
    demonActs: [
      { id: "devour", name: "뜯어먹기", w: 60, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 0.6, hits: 2 }] },
      { id: "leap", name: "튀어 오르기", w: 40, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.3 }] },
    ] },
  crestKnight: { name: "문장을 새긴 기사", hp: 88, atk: 15, def: 12, mag: 0, host: 4,
    passive: { dropGuard: true }, passiveName: "벗어 던진 방패", passiveDesc: "악마로 변하는 순간 방어막과 도발이 사라진다. 그 뒤로는 막지 않는다",
    acts: [
      { id: "showCrest", name: "문장 앞세우기", w: 40, target: "self", kind: "defense", fx: [{ op: "shield", stat: "def", k: 2.5 }, { op: "status", key: "taunt", n: 1 }] },
      { id: "flatBlade", name: "칼등 치기", w: 60, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 0.9 }] },
    ],
    demonActs: [
      { id: "twoCuts", name: "두 번 베기", w: 60, target: "none", kind: "attack", fx: [{ op: "dmg", stat: "atk", k: 0.7, randomHits: 2 }] },
      { id: "ripCrest", name: "문장 찢기", w: 40, target: "allyAll", fx: [{ op: "dmg", stat: "atk", k: 0.5 }] },
    ] },
  bloodBarber: { name: "피 빼는 이발사", hp: 46, atk: 15, def: 0, mag: 0, host: 4,
    passiveName: "받아 둔 피", passiveDesc: "사혈을 건 아군이 회복하면 그 절반을 이발사가 가로챈다. 이발사가 쓰러지면 사혈도 사라진다",
    acts: [
      { id: "bleedKnife", name: "피 빼는 칼", w: 50, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.0 }, { op: "status", key: "bled", n: 1 }] },
      { id: "rustyTongs", name: "녹슨 집게", w: 30, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 0.8 }, { op: "status", key: "fracture", n: 1 }] },
      { id: "bandage", name: "붕대 감기", w: 20, target: "enemyLow", kind: "buff", fx: [{ op: "mend", k: 0.12 }] },
    ],
    demonActs: [
      { id: "gulpBlood", name: "피 들이켜기", w: 55, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.0, drain: 0.4 }] },
      { id: "scatterKnives", name: "칼 흩뿌리기", w: 45, target: "none", kind: "attack", fx: [{ op: "dmg", stat: "atk", k: 0.35, randomHits: 4 }] },
    ] },
  barefootPilgrim: { name: "맨발의 순례자", hp: 44, atk: 0, def: 0, mag: 12, host: 5,
    acts: [
      { id: "offerFlesh", name: "살 베어 바치기", w: 45, target: "enemyHost", kind: "buff", need: { person: true }, alt: "bloodSteps", fx: [{ op: "sacrifice", k: 0.15 }, { op: "hasten", n: 2 }] },
      { id: "bloodSteps", name: "피 묻은 발자국", w: 35, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.9 }] },
      { id: "showWound", name: "상처 보이기", w: 20, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.4 }] },
    ],
    demonActs: [
      { id: "openWound", name: "벌어진 상처", w: 50, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.5 }] },
      { id: "clingBack", name: "등에 업히기", w: 50, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.1 }, { op: "status", key: "exhaust", n: 1 }] },
    ] },
  mutePreacher: { name: "혀 없는 설교자", hp: 46, atk: 0, def: 0, mag: 13, host: 5,
    acts: [
      { id: "silentWords", name: "소리 없는 말", w: 50, target: "allyWhisper", kind: "debuff", fx: [{ op: "status", key: "whisper", n: 2 }] },
      { id: "pointFinger", name: "손가락질", w: 30, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.9 }, { op: "status", key: "whisper", n: 1 }] },
      { id: "openArms", name: "두 팔 벌리기", w: 20, target: "enemyAll", fx: [{ op: "status", key: "rage", n: 1 }] },
    ],
    demonActs: [
      { id: "voiceBack", name: "되찾은 목소리", w: 45, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.5 }, { op: "status", key: "whisper", n: 1 }] },
      { id: "longTongue", name: "긴 혀", w: 55, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.1 }, { op: "status", key: "whisper", n: 1 }] },
    ] },
  censerBearer: { name: "향로지기", hp: 42, atk: 0, def: 0, mag: 13,
    passive: { haze: true }, passiveName: "향 연기", passiveDesc: "아군 턴이 끝날 때, 그 턴에 카드를 한 장도 쓰지 않은 아군마다 속삭임 1을 건다",
    acts: [
      { id: "swingCenser", name: "향로 흔들기", w: 45, target: "allyAll", kind: "debuff", fx: [{ op: "status", key: "whisper", n: 1 }] },
      { id: "spillEmbers", name: "불씨 쏟기", w: 30, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.4 }, { op: "status", key: "burn", n: 1 }] },
      { id: "censerBlow", name: "향로 휘두르기", w: 25, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.0 }] },
    ] },
  throneBearer: { name: "왕좌를 멘 가마꾼", hp: 105, atk: 14, def: 10, mag: 0,
    passive: { throne: 3 }, passiveName: "무거운 왕좌", passiveDesc: "다른 적이 악마로 변할 때마다 방어막 30을 얻는다",
    acts: [
      { id: "shoulder", name: "어깨로 밀기", w: 40, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.0 }] },
      { id: "clearWay", name: "길 트기", w: 30, target: "allyFront2", fx: [{ op: "dmg", stat: "atk", k: 0.7 }] },
      { id: "liftThrone", name: "왕좌 들어 올리기", w: 30, target: "none", kind: "charge", preAim: "bias", next: "slamThrone", fx: [] },
      { id: "slamThrone", name: "왕좌 내려찍기", w: 0, target: "ally", telegraph: true, fx: [{ op: "dmg", stat: "atk", k: 2.2 }] },
    ] },
  hollowBody: { name: "빈 몸", hp: 62, atk: 16, def: 0, mag: 0,
    passive: { hollow: { dmgIn: 20, pass: 2 } }, passiveName: "빈집", passiveDesc: "이미 악마가 되어 받는 피해가 20% 늘어난다. 쓰러지면 안에 있던 것이 깃듦이 가장 많이 남은 적에게 옮아가 깃듦을 2 앞당긴다",
    acts: [
      { id: "lurchClaw", name: "휘청이며 할퀴기", w: 45, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 0.6, hits: 2 }] },
      { id: "hurlBody", name: "몸 내던지기", w: 35, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.4 }, { op: "sacrifice", k: 0.1 }] },
      { id: "borrowedVoice", name: "빌린 목소리", w: 20, target: "allyAll", kind: "debuff", fx: [{ op: "status", key: "whisper", n: 1 }] },
    ] },
});
