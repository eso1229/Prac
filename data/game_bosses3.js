// 3막 보스 (3막 구현 3번~, content/bosses-act3.md). 형식은 data/game_bosses.js와 같고 규칙은 js/engine/boss3.js. 수치는 막 보정 전 값
//   outro: 쓰러질 때 문구 (3막부터)
// 거신의 팔 행동과 한기는 두 페이즈가 같이 쓴다
const COLOSSUS_ARMS = [
  { id: "slam", part: "left", name: "왼팔 내려찍기", w: 21, target: "ally", need: { part: "left" }, alt: "flail", fx: [{ op: "dmg", stat: "atk", k: 1.1 }] },
  { id: "grab", part: "left", name: "왼팔 움켜쥐기", w: 14, target: "ally", need: { part: "left" }, alt: "flail", fx: [{ op: "dmg", stat: "atk", k: 0.8 }, { op: "status", key: "freeze", n: 2 }] },
  { id: "sweep", part: "right", name: "오른팔 휩쓸기", w: 21, target: "allyAll", need: { part: "right" }, alt: "flail", fx: [{ op: "dmg", stat: "atk", k: 0.4 }] },
  { id: "pillar", part: "right", name: "오른팔 얼음 기둥", w: 14, target: "allyRear", need: { part: "right" }, alt: "flail", fx: [{ op: "dmg", stat: "atk", k: 0.7 }] },
];
const COLOSSUS_CHILL = { id: "chill", part: "heart", name: "한기", w: 15, target: "allyAll", kind: "debuff", need: { part: "heart" }, alt: "flail", fx: [{ op: "status", key: "freeze", n: 1 }, { op: "status", key: "frost", n: 1 }] };
const GAME_BOSSES3 = {
  // 얼어붙은 거신 — 무엇을 먼저 부술까 (큰 보스 1·2열). 기믹: 부위마다 얼음 껍질
  //   parts { max: 최대 겹, open: 심장이 깨지면 받는 피해 +% }
  //   행동의 part = 그 부위의 행동 (w는 부위 확률 × 부위 안의 확률). need { part }: 그 부위가 성해야. brokenCut = 깨진 부위 하나마다 주는 피해 -%
  frozenColossus: { name: "얼어붙은 거신", boss: true, size: 2, hp: 280, atk: 46, def: 8, mag: 0, gimmick: "parts", parts: { max: 3, open: 25 },
    intro: "얼음벽인 줄 알았던 것이 숨을 쉬었다.", outro: "거신이 무너진 자리에 얼음 한 덩이가 남았다. 안이 비어 있었다. 사람 하나가 누울 만한 자리였다.", companions: ["frostBreath"],
    boardNote: "얼음 조각에 눌린 종이. '벽에 손을 대지 마라. 따뜻하다.'", boardHint: "두 팔과 심장에 얼음 껍질을 두른다. 팔을 하나 깨면 한 턴에 한 번만 움직이고, 심장을 깨면 받는 피해가 늘어난다.",
    passiveName: "세 부위", passiveDesc: "왼팔, 오른팔, 심장에 얼음 껍질을 3겹씩 두른다. 때릴 부위를 고를 수 있다. 껍질이 남은 부위를 때리면 피해가 절반이 되고 1겹 깨진다. 화상을 걸면 1겹 더 깨진다. 대상을 고르지 않는 공격은 가장 얇은 부위에 맞는다. 깨진 부위의 행동은 사라지고, 두 팔이 모두 성할 때만 한 턴에 두 번 움직인다. 심장이 깨지면 공격으로 받는 피해가 25% 늘어난다",
    phases: [
      { below: 1, acts: [
        ...COLOSSUS_ARMS,
        { id: "pulse", part: "heart", name: "언 맥박", w: 15, target: "self", kind: "defense", need: { part: "heart" }, alt: "flail", fx: [{ op: "partsHeal", n: 1 }] },
        COLOSSUS_CHILL,
      ] },
      { below: 0.5, line: "거신이 두 손으로 천장을 짚는다. 심연이 함께 기운다.", enter: [{ op: "partsRefreeze", n: 3 }], acts: [
        ...COLOSSUS_ARMS,
        { id: "throb", part: "heart", name: "심장 박동", w: 15, target: "self", kind: "buff", need: { part: "heart" }, alt: "flail", fx: [{ op: "status", key: "rage", n: 1 }, { op: "partsHeal", n: 1 }] },
        COLOSSUS_CHILL,
      ] },
    ],
    extraActs: [
      { id: "flail", name: "몸부림", w: 0, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 0.6 }] },
      { id: "brace", name: "천장을 짚는다", w: 0, target: "none", kind: "charge", next: "ceiling", fx: [] },
      { id: "ceiling", name: "천장 무너뜨리기", w: 0, target: "allyAll", telegraph: true, kind: "attack", fx: [{ op: "dmg", stat: "atk", k: 1.0, brokenCut: 25 }] },
    ] },
};
Object.assign(GAME_ENEMIES, GAME_BOSSES3);
