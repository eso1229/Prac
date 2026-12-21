// 화면 문구 (content/world.md 글 톤: 짧고 건조하게). 화면을 새로 만들 때마다 여기에 모은다.
const TEXT = {
  battle: {
    front: "앞",
    endTurn: "턴 종료",
    deck: "덱", discard: "버림", exile: "제외",
    turnLabel: function (n) { return n + "턴"; },
    win: "적이 모두 쓰러졌다.", lose: "원정대가 쓰러졌다.",
    winTitle: "승리", loseTitle: "패배",
    again: "다시", close: "닫기",
    pickTarget: "대상을 고른다",
    pileEmpty: "비어 있다",
    // 로그 한 줄
    logPlay: function (who, card) { return who + " · " + card; },
    logDamage: function (who, n, blocked) { return who + " 피해 " + n + (blocked ? " (막음 " + blocked + ")" : ""); },
    logShield: function (who, n) { return who + " 방어막 +" + n; },
    logDeath: function (who) { return who + " 쓰러짐"; },
    logTurn: function (n) { return "― " + n + "턴 ―"; },
  },
  cardType: { attack: "공격", defense: "방어", skill: "스킬" },
  fx: {
    dmg: function (n, kind) { return (kind === "mag" ? "마법 피해 " : "피해 ") + n; },
    shield: function (n) { return "방어막 " + n; },
  },
};
