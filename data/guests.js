// 약속을 맺은 대원은 그 막을 마친 직후 선술집에만 온다. 키는 사건·수식어·정수에 공통으로 쓴다.
// 이름은 일반 이름 표에, 수식어는 무작위 후보에, 정수는 드랍·상점 표에 넣지 않는다.
const TOWN_GUESTS = {
  brokenIron: { act: 1, name: "리브", hp: 104, atk: 12, def: 10, mag: 8, second: "wanderSoldier", growth: "atk" },
  lastFerry: { act: 2, name: "도겐", hp: 110, atk: 11, def: 12, mag: 8, second: "jailer", growth: "def" },
  snowThread: { act: 3, name: "에이라", hp: 95, atk: 8, def: 11, mag: 12, second: "herbalist", growth: "mag" },
  falseFace: { act: 4, name: "카시안", hp: 96, atk: 9, def: 10, mag: 12, second: "apprentice", growth: "mag" },
};
Object.assign(EPITHETS, {
  brokenIron: { name: "사슬을 끊은", type: "good", only: true, trait: { bareOut: 15 }, desc: "자신에게 방어막이 없으면 주는 피해가 15% 늘어난다", line: "목에 남은 쇳조각은 풀지 않았다." },
  lastFerry: { name: "검은 강의", type: "good", only: true, trait: { frontIn: -13 }, desc: "1열에서 받는 피해가 13% 줄어든다", line: "산 사람을 태운 건 그날이 처음이었다." },
  snowThread: { name: "흰 실의", type: "good", only: true, trait: { otherSupport: 16 }, desc: "다른 아군에게 주는 방어막과 회복이 16% 늘어난다", line: "붕대를 다 쓰고도 흰 실이 남았다." },
  falseFace: { name: "왕의 대역", type: "good", only: true, trait: { singleOut: 13 }, desc: "적 한 명만 맞히는 공격 카드의 피해가 13% 늘어난다", line: "왕이 잠든 밤에도 대신 눈을 떴다." },
});
Object.assign(GAME_CARDS, {
  livLash: { name: "끊긴 사슬", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.55 }, { op: "status", key: "weak", n: 1 }] },
  livBrace: { name: "쇠고리 받기", type: "defense", cost: 10, target: "ally", fx: [{ op: "shield", stat: "def", k: 1.35 }, { op: "draw", n: 1 }] },
  livSpike: { name: "빗장 쐐기", type: "attack", cost: 25, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 2.7 }] },
  dogHook: { name: "닻줄 감기", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.1 }, { op: "pull", n: 2 }] },
  dogOar: { name: "노 젓기", type: "attack", cost: 20, target: "enemyAny", fx: [{ op: "dmg", kind: "phys", stat: "atk", k: 1.6 }, { op: "push", n: 2 }] },
  dogKnot: { name: "계류 매듭", type: "defense", cost: 15, target: "ally", fx: [{ op: "shield", stat: "def", k: 1.9 }, { op: "status", key: "taunt", to: "self", n: 1 }] },
  eirStitch: { name: "눈밭의 봉합", type: "skill", cost: 20, target: "ally", fx: [{ op: "heal", stat: "mag", k: 1.6 }, { op: "cure", key: "longest" }] },
  eirLeaf: { name: "서리풀", type: "skill", cost: 25, target: "allyAll", fx: [{ op: "status", key: "regen", n: 2 }] },
  eirWeave: { name: "흰 실 엮기", type: "defense", cost: 15, target: "ally", fx: [{ op: "shield", stat: "mag", k: 1.6 }, { op: "status", key: "regen", n: 1 }] },
  casCrack: { name: "금 간 가면", type: "attack", cost: 15, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 1.4 }, { op: "status", key: "rot", n: 1 }] },
  casSeal: { name: "거짓 칙령", type: "skill", cost: 20, target: "enemyAll", fx: [{ op: "status", key: "weak", n: 1 }, { op: "draw", n: 1 }] },
  casAsh: { name: "검은 성화", type: "attack", cost: 30, target: "enemyAny", fx: [{ op: "dmg", kind: "mag", stat: "mag", k: 2.5 }, { op: "status", key: "burn", n: 6 }] },
});
ESSENCE_GROUPS.guests = Object.keys(TOWN_GUESTS);
Object.assign(GAME_ESSENCES, {
  brokenIron: { name: "탈옥수의 정수", grade: "epic",
    trait: { name: "연쇄 탈주", desc: "한 턴에 서로 다른 대원이 번갈아 공격 카드를 쓰면 행동력 10을 얻고 1장을 뽑는다. 턴마다 최대 2회", relayStrike: { limit: 2, ap: 10, draw: 1 } },
    cards: [{ id: "livLash", n: 2 }, { id: "livBrace", n: 1 }, { id: "livSpike", n: 1 }] },
  lastFerry: { name: "뱃사공의 정수", grade: "epic",
    trait: { name: "닻줄 결계", desc: "아군이 적을 밀거나 당기면 전원에게 도겐 방어력의 75%만큼 방어막을 준다. 이동이 막히면 대신 그 적에게 방어력의 200%만큼 물리 피해를 준다. 카드당 1회, 턴마다 최대 2회", moorLine: { limit: 2, shield: 0.75, hit: 2 } },
    cards: [{ id: "dogHook", n: 2 }, { id: "dogOar", n: 1 }, { id: "dogKnot", n: 1 }] },
  snowThread: { name: "봉합사의 정수", grade: "epic",
    trait: { name: "생명의 실", desc: "아군이 회복할 때 넘친 양을 포함해 절반을 실로 모은다. 한도는 에이라 마력의 2배다. 아군 방어막을 뚫은 적의 공격 피해를 실이 대신 받는다. 관통은 제외한다", whiteThread: { share: 0.5, cap: 2 } },
    cards: [{ id: "eirStitch", n: 1 }, { id: "eirLeaf", n: 1 }, { id: "eirWeave", n: 2 }] },
  falseFace: { name: "대역의 정수", grade: "epic",
    trait: { name: "대역의 선고", desc: "아군 카드의 효과가 끝날 때 대상에게 디버프가 3종 이상이면 적 전체에 카시안 마력의 150%만큼 마법 피해를 준다. 적이 하나면 300%다. 턴마다 1회", royalWrit: { limit: 1, need: 3, single: 3, all: 1.5 } },
    cards: [{ id: "casCrack", n: 2 }, { id: "casSeal", n: 1 }, { id: "casAsh", n: 1 }] },
});

// 마을이 남은 막의 일반 이벤트 방에서만 추첨한다. 약속과 당장 챙기는 물자 중 하나를 고른다.
Object.assign(GAME_EVENTS, {
  brokenIron: { name: "묘비에 묶인 사람", tone: "zero", pool: "town", w: 8,
    text: '누군가 묘비 뒤에서 돌로 쇠를 치고 있었다.<br>붉은 머리 여자의 목에서 묘비까지 사슬이 이어졌다.<br>“리브라고 해. 한 번만 더 내려치면 돼.”',
    choices: [
      { label: "돌을 받아 사슬을 끊는다", fx: [{ op: "hurt", who: "front", k: 0.08 }, { op: "town", key: "guest", n: "brokenIron" }], hint: "맨 앞 대원 최대 체력의 8% 소모<br>다음 마을에서 리브 영입 가능", text: "쇳조각이 손등을 스쳤다.<br>리브는 끊어진 사슬을 팔에 감았다.<br>“먼저 가 있을게. 선술집에서 봐.”" },
      { label: "발치의 동전만 챙긴다", fx: [{ op: "gold", n: 35 }], text: "등 뒤에서 다시 돌로 쇠를 치는 소리가 났다." },
    ] },
  lastFerry: { name: "빈 배의 삯", tone: "zero", pool: "town", w: 8,
    text: '물가에 묶인 배가 돌계단에 부딪혔다.<br>늙은 뱃사공 도겐이 밧줄을 내밀었다.<br>“강 건너에 아직 산 사람이 있더군. 배를 댈 동안 이걸 좀 잡아 주겠나.”',
    choices: [
      { label: "밧줄을 잡아 준다", fx: [{ op: "town", key: "guest", n: "lastFerry" }], hint: "다음 마을에서 도겐 영입 가능", text: "배가 돌아올 때는 물에 잠길 만큼 무거웠다.<br>마지막 사람을 내린 도겐이 노를 둘러멨다.<br>“배는 여기 두고 가세. 선술집에서 기다리지.”" },
      { label: "빈 부두의 열쇠를 챙긴다", fx: [{ op: "key" }], text: "녹슨 열쇠를 주머니에 넣었다.<br>강물에 등불이 하나씩 멀어졌다." },
    ] },
  snowThread: { name: "눈밭의 흰 실", tone: "zero", pool: "town", w: 8,
    text: '눈밭에 누운 부상자의 팔을 여자가 꿰매고 있었다.<br>흰 실은 여자의 머리에서 이어졌다.<br>“에이라예요. 불을 좀 빌릴 수 있을까요.”',
    choices: [
      { label: "등불을 들어 준다", fx: [{ op: "town", key: "guest", n: "snowThread" }], hint: "다음 마을에서 에이라 영입 가능", text: "마지막 매듭을 짓고 나서야 에이라는 불에 손을 녹였다.<br>“이 사람을 내려다주고 선술집으로 갈게요.”" },
      { label: "남은 약초를 받는다", fx: [{ op: "heal", who: "all", k: 0.15 }], text: "서리 덮인 잎을 씹자 혀끝이 뜨거워졌다." },
    ] },
  falseFace: { name: "왕의 두 번째 얼굴", tone: "zero", pool: "town", w: 8,
    text: '궁문에서 왕이 걸어 나왔다.<br>가면을 벗자 한쪽 뺨에 밀랍이 들러붙어 있었다.<br>“내 이름은 카시안이오. 내 사형 집행서에 증인이 한 명 필요하오.”',
    choices: [
      { label: "대역의 죽음을 증언한다", fx: [{ op: "town", key: "guest", n: "falseFace" }], hint: "다음 마을에서 카시안 영입 가능", text: "서명 아래로 밀랍 한 방울이 떨어졌다.<br>“이제 내 얼굴로 술을 마셔도 되겠군. 마을에서 보세.”" },
      { label: "침묵의 대가를 받는다", fx: [{ op: "gold", n: 70 }], text: "가면이 다시 얼굴을 덮었다.<br>금화를 세는 동안 궁문이 닫혔다." },
    ] },
  guildSeal: { name: "불탄 외상 장부", tone: "good", pool: "town", w: 5,
    text: "뒤집힌 수레 아래서 장부 한 권을 꺼냈다.<br>타다 남은 장마다 마을 상인들의 이름이 적혀 있었다.<br>상단의 인장을 든 노인이 손을 내밀었다.",
    choices: [
      { label: "장부를 돌려준다", fx: [{ op: "town", key: "guild" }], hint: "다음 마을에서 골드 비용 20% 할인", text: "노인이 손목에 인장을 찍었다.<br>“마을 어귀를 떠날 때까진 어디서든 이걸 보이게.”" },
      { label: "지금 사례금을 받는다", fx: [{ op: "gold", n: 65 }], text: "노인은 동전을 한 닢씩 세어 주고 장부를 품에 넣었다." },
    ] },
});
