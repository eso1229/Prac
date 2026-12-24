// 4막 보스 (4막 구현 3번, content/bosses-act4.md). 형식은 data/game_bosses.js와 같고 규칙은 js/engine/boss4.js. 수치는 막 보정 전 값
const GAME_BOSSES4 = {
  // 왕의 대역 — 때를 기다려 힘을 모으기. 기믹: 옮겨 다니는 왕관
  //   crown { out: 쓴 적이 주는 피해 +%, guard: 쓰지 않은 적이 받는 피해 % }   phases의 crownTurns = 왕관이 머무는 적 턴 수
  standIn: { name: "왕의 대역", boss: true, hp: 175, atk: 30, def: 8, mag: 0, gimmick: "crown", crown: { out: 25, guard: -50 }, lineup: ["crestKnight", "standIn"],
    intro: "왕좌에 앉은 사람이 손을 들었다. 손이 떨렸다. 아무도 못 본 척했다.", outro: "대역이 왕관을 벗어 무릎에 놓았다. “그분은 말씀하신 적이 없소. 그분 안에서 다른 것이 말했지.”",
    boardNote: "금박이 벗겨진 초대장. '오늘은 누가 쓰는지 먼저 보시오.'", boardHint: "왕관이 적들 사이를 옮겨 다닌다. 왕관을 쓰지 않은 적은 피해를 절반만 받는다.",
    passiveName: "옮겨 다니는 왕관", passiveDesc: "적 하나가 왕관을 쓴다. 왕관을 쓴 적은 주는 피해가 25% 늘어나고, 쓰지 않은 적은 받는 피해가 50% 줄어든다. 왕관은 적 턴 두 번마다 다른 적에게 옮겨 가고, 대역에게는 한 번 걸러 돌아온다. 왕관을 쓴 적이 쓰러지면 바로 대역에게 돌아간다. 대역이 혼자 남으면 왕관을 벗지 못하고 한 턴에 두 번 움직인다",
    phases: [
      { below: 1, crownTurns: 2, acts: [
        { id: "shakyHand", name: "떨리는 손짓", w: 40, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.0 }] },
        { id: "silverCup", name: "은잔 던지기", w: 25, target: "allyAll", fx: [{ op: "dmg", stat: "atk", k: 0.4 }] },
        { id: "decree", name: "어명", w: 20, target: "enemyCrown", kind: "buff", fx: [{ op: "status", key: "rage", n: 2 }] },
        { id: "mockBlessing", name: "왕의 축복 흉내", w: 15, target: "enemyAll", kind: "defense", fx: [{ op: "shield", stat: "def", k: 4.0 }] },
      ] },
      { below: 0.5, crownTurns: 1, line: "“그 자리에 앉을 사람은 얼마든지 있소.” 대역이 문을 열었다.", enter: [{ op: "callIn", key: "kneeler", max: 1 }], acts: [
        { id: "shakyHand2", name: "떨리는 손짓", w: 35, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.1 }] },
        { id: "scepter", name: "왕홀 내려치기", w: 25, target: "none", kind: "attack", fx: [{ op: "dmg", stat: "atk", k: 0.7, randomHits: 2 }] },
        { id: "silverCup2", name: "은잔 던지기", w: 25, target: "allyAll", fx: [{ op: "dmg", stat: "atk", k: 0.45 }] },
        { id: "decree2", name: "어명", w: 15, target: "enemyCrown", kind: "buff", fx: [{ op: "status", key: "rage", n: 2 }] },
      ] },
    ] },
  // 대관식의 사제 — 동료를 지켜 내기. 기믹: 의식과 그릇
  //   rite { wait: 다음 의식까지 적 턴, turns: 그릇으로 있는 턴, hit: 동료가 잃는 최대 체력 비율, soloOut: 대원이 한 명일 때 주는 피해 +% }   phases의 riteTurns 의식이 끝날 때까지, riteBreak 끊는 데 필요한 체력 비율
  crownPriest: { name: "대관식의 사제", boss: true, hp: 270, atk: 0, def: 6, mag: 34, gimmick: "rite", rite: { wait: 2, turns: 2, hit: 0.25, soloOut: 25 }, lineup: ["censerBearer", "crownPriest", "barefootPilgrim"],
    intro: "사제가 빈 관을 들고 원정대를 차례로 보았다. 머리의 크기를 재는 눈이었다.", outro: "사제는 웃고 있었다. “그래도 한 분에게는 성공했지.”",
    boardNote: "밀랍으로 봉한 의식 순서지. 맨 끝줄은 '몸을 비운다'였다.", boardHint: "대원 한 명을 그릇으로 고르고 의식을 치른다. 끝나기 전에 사제를 세게 때리면 의식이 끊긴다.",
    passiveName: "의식", passiveDesc: "아군 한 명을 그릇으로 고르고 의식을 시작한다. 3턴 안에 사제가 최대 체력의 20%를 잃지 않으면 의식이 끝나고, 그 아군은 2턴 동안 그릇이 된다. 의식을 끊으면 사제는 그 턴에 움직이지 못한다. 체력이 50% 이하가 되면 의식은 2턴이면 끝나고, 끊는 데는 14%가 필요하다. 아군이 한 명만 남으면 의식을 하지 않고, 주는 피해가 25% 늘어난다",
    phases: [
      { below: 1, riteTurns: 3, riteBreak: 0.2, acts: [
        { id: "hotOil", name: "뜨거운 기름", w: 35, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.9 }, { op: "status", key: "burn", n: 2 }] },
        { id: "crownSong", name: "대관식의 노래", w: 35, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.45 }] },
        { id: "touchBrow", name: "이마 짚기", w: 30, target: "vessel", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.7 }, { op: "status", key: "whisper", n: 2 }] },
      ] },
      { below: 0.5, riteTurns: 2, riteBreak: 0.14, line: "사제가 관을 하나 더 꺼냈다. “자리는 충분하네.”", enter: [{ op: "riteStop" }], acts: [
        { id: "hotOil2", name: "뜨거운 기름", w: 35, target: "ally", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.0 }, { op: "status", key: "burn", n: 2 }] },
        { id: "crownSong2", name: "대관식의 노래", w: 40, target: "allyAll", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 0.5 }] },
        { id: "setCrown", name: "관 내려놓기", w: 25, target: "vessel", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.3 }] },
      ] },
    ],
    extraActs: [{ id: "riteStagger", name: "끊긴 의식", w: 0, target: "none", kind: "charge", fx: [] }] },
  // 한 몸이 된 군중 — 여럿을 함께 상대하기 (큰 보스 1·2열). 기믹: 많은 손, 떨어져 나온 사람
  //   crowd { per: 때리는 횟수 하나당 남은 체력, split: 한 턴에 이만큼 잃으면 떨어진다, max: 동시에, join: 다시 붙을 때까지 적 턴, heal: 붙으면 회복, lose: 쓰러뜨리면 군중이 잃는 체력 }
  mergedCrowd: { name: "한 몸이 된 군중", boss: true, size: 2, hp: 300, atk: 56, def: 0, mag: 0, gimmick: "crowd", crowd: { key: "fallenPerson", per: 0.2, split: 0.08, max: 2, join: 2, heal: 0.06, lose: 0.04 },
    intro: "광장이 일어섰다. 팔이 너무 많았고, 모두 기도하는 손이었다.", outro: "마지막까지 남은 입이 왕의 목소리로 말했다. 왕은 거기 없었다.",
    boardNote: "손바닥 자국이 겹겹이 찍힌 종이. 글씨는 가운데에만 있었다. '밀지 마시오.'", boardHint: "남은 체력이 많을수록 여러 번 때린다. 세게 맞으면 사람이 떨어져 나오고, 내버려 두면 다시 붙어 회복한다.",
    passiveName: "많은 손", passiveDesc: "남은 체력 20%마다 한 번씩 때린다. 아군 턴 한 번에 최대 체력의 8%를 잃으면 사람 하나가 떨어져 나온다 (동시에 2명까지). 적 턴이 두 번 지나도 살아 있으면 다시 붙어 군중이 최대 체력의 6%를 회복하고, 그 전에 쓰러뜨리면 군중이 최대 체력의 4%를 잃는다. 체력이 40% 이하가 되면 새로 떨어지지도, 다시 붙지도 않는다",
    phases: [
      { below: 1, acts: [
        { id: "pouringHands", name: "쏟아지는 손", w: 50, target: "none", kind: "attack", fx: [{ op: "dmg", stat: "atk", k: 0.28, perHand: true }] },
        { id: "embrace", name: "끌어안기", w: 30, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 0.8 }, { op: "status", key: "exhaust", n: 1 }] },
        { id: "sharedPrayer", name: "함께 외는 기도", w: 20, target: "allyAll", fx: [{ op: "dmg", stat: "atk", k: 0.3 }, { op: "status", key: "whisper", n: 1 }] },
      ] },
      { below: 0.4, line: "남은 사람들이 서로를 꽉 붙들었다. 더는 아무도 놓아주지 않았다.", enter: [{ op: "clench", k: 0.3 }], acts: [
        { id: "crushWeight", name: "짓누르는 무게", w: 45, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.1 }] },
        { id: "fallingSquare", name: "무너지는 광장", w: 30, target: "allyAll", fx: [{ op: "dmg", stat: "atk", k: 0.5 }] },
        { id: "pouringHands2", name: "쏟아지는 손", w: 25, target: "none", kind: "attack", fx: [{ op: "dmg", stat: "atk", k: 0.28, perHand: true }] },
      ] },
    ] },
  // 떨어져 나온 사람: 소환체라 막 보정이 걸리지 않는다 (실제 값)
  fallenPerson: { name: "떨어져 나온 사람", summon: true, hp: 90, atk: 60, def: 0, mag: 0,
    acts: [{ id: "reachBack", name: "돌아가려는 손", w: 100, target: "ally", fx: [{ op: "dmg", stat: "atk", k: 1.0 }] }] },
};
Object.assign(GAME_ENEMIES, GAME_BOSSES4);
