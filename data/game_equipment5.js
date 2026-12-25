// 궁정 엘리트 장비. 수치는 막 보정 ×2를 적용한 최종값이다.
Object.assign(GAME_EQUIPMENT, {
  courtRing: { name: "붉은 인장 반지", slot: "weapon", grade: "epic", from: "redChancellor", price: 285, stats: { atk: 7, mag: 7, hp: 10 },
    fx: { stampName: 15, orderCut: 5 }, fxText: [["찍힌 이름", "턴마다 이 대원이 처음 공격한 적은 그 턴 동안 다른 아군에게 받는 피해 +15%."], ["대신 내린 명", "턴마다 이 대원이 처음으로 다른 아군에게 스킬이나 방어 카드를 쓰면, 그 아군의 이번 턴 다음 카드 비용 -5"]], desc: "붉은 재상의 장비" },
  longSleeves: { name: "재상의 긴 소매", slot: "body", grade: "rare", from: "redChancellor", price: 160, stats: { hp: 70, def: 3 },
    fx: { sleeveGuard: { limit: 1, pct: -15 } }, fxText: [["소매 속의 손", "이 대원이 한 턴에 카드를 한 장 이하로 썼으면 다음 아군 턴까지 받는 피해 -15%"]], desc: "붉은 재상의 장비" },
  eternalQuill: { name: "꺼지지 않는 깃펜", slot: "weapon", grade: "epic", from: "burningScribe", price: 280, stats: { mag: 13, hp: 20 },
    fx: { secondInk: 30, ashInk: { k: 0.8, limit: 2 } }, fxText: [["덧쓰기", "턴마다 이 대원의 두 번째 공격 카드 피해 +30%."], ["재로 쓴 글", "아군의 카드가 제외될 때마다 무작위 적에게 마력의 80%만큼 마법 피해를 준다 (한 턴에 2번까지)"]], desc: "불타는 서기관의 장비" },
  burntCover: { name: "그을린 장부 덮개", slot: "head", grade: "rare", from: "burningScribe", price: 155, stats: { hp: 40, mag: 6 },
    fx: { lastPage: { k: 0.4, max: 3 } }, fxText: [["마지막 쪽", "턴이 끝날 때 손에 남은 이 대원의 카드 1장마다 방어력의 40%만큼 방어막을 얻는다 (최대 3장)"]], desc: "불타는 서기관의 장비" },
  throneBlade: { name: "옥좌 앞의 대검", slot: "weapon", grade: "epic", from: "throneSword", price: 285, stats: { atk: 14, hp: 10 },
    fx: { thirdEdge: { every: 3, pct: 50 }, bowDown: 1 }, fxText: [["세 걸음째", "이 대원이 쓰는 공격 카드를 전투 내내 세어, 세 번째마다 피해 +50% (턴이 바뀌어도 이어서 센다)."], ["꿇어라", "턴마다 이 대원이 처음 쓰는 공격 카드는 위세를 하나 더 깎는다. 위세가 없는 적에게는 대신 약화 1턴"]], desc: "옥좌의 검이 남긴 장비" },
  hollowGreaves: { name: "빈 갑옷의 각반", slot: "legs", grade: "rare", from: "throneSword", price: 160, stats: { hp: 70, def: 3 },
    fx: { saveOther: { below: 0.3, k: 2 } }, fxText: [["지킬 사람", "다른 아군의 체력이 30% 아래로 떨어지면 그 아군에게 방어력의 2배만큼 방어막을 준다 (전투에 1번)"]], desc: "옥좌의 검이 남긴 장비" },
});
GEAR_GROUPS.act5 = ["courtRing", "longSleeves", "eternalQuill", "burntCover", "throneBlade", "hollowGreaves"];
