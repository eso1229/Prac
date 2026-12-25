// 왕을 입은 것. 5막 보스 배율을 적용한 뒤 인원 보정을 곱한다.
const WEARER = {
  hp: [.42,.58,.75,1], power: [.42,.66,.82,1], cap: .75, phase: .60, growth: .06,
  rise: .30, minimum: .50, resist: 3, stay: [2,1], share: .30, shareCap: .30,
  hunger: .05, open: .30, alone: .04, shoes: 2, letter: .20,
  ash: .40, soot: 1, claw: .50, hits: 2,
  borrow: { costStep: 10, attack: [.9,1.2,1.5,1.8], all: [.45,.6,.75,.9], shield: [.03,.06,.09,.12],
    defense: .5, skill: .45, soot: 2 },
  phaseLine: "얼굴이 없는 것이 입을 벌렸다. 배가 고프다는 소리였다.",
  lastLine: "그것은 마지막으로 원정대의 얼굴을 하나씩 보았다. 들어갈 곳이 없었다.",
};
GAME_ENEMIES.kingWearer = {
  name:"왕을 입은 것", boss:true, hp:1400, atk:65, def:10, mag:65, acts:[],
  intro:"그것은 왕을 벗었다. 옷을 벗듯이.",
  passiveName:"새 그릇", passiveDesc:"노려진 대원이 다음 턴에 카드 3장을 쓰지 못하면 몸을 빼앗긴다. 빼앗긴 대원은 카드를 쓰지 못하고, 동료가 카드로 준 피해의 30%를 나눠 받는다. 한 턴에 최대 체력의 30%까지다."
};
