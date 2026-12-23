// 수식어 이벤트 (2026-12-23 사용자 요청, content/epithets.md): 대원의 수식어는 여기와 망각의 우물에서만 바뀐다. 모양은 data/events.js, 규칙은 js/engine/epithet.js
Object.assign(GAME_EVENTS, {
  nameMason: { name: "비석 깎는 석공", tone: "good", pool: "common", w: 1.5,
    text: "정 소리가 났다. 탁, 탁, 탁. 등이 굽은 석공이 빈 비석 앞에 앉아 글자를 새기고 있었다.<br>\"부르는 말이 사람을 만들지.\" 석공은 돌아보지 않았다. \"겁쟁이라 불리면 겁쟁이로 죽고, 굳센 놈이라 불리면 한 번은 더 버티거든.\"<br>정이 멈췄다. \"그래서, 뭐라고 새겨 줄까?\"",
    choices: [
      { label: "새 이름을 새긴다", cost: { gold: 70 }, pick: "member", fx: [{ op: "epiOffer", type: "good" }], text: "석공이 {고른}의 얼굴을 오래 들여다보았다. 그러고는 비석에 분필로 세 가지 말을 적었다.<br>\"골라. 새기고 나면 못 고쳐.\"" },
      { label: "이름을 깎아 낸다", pick: "member", fx: [{ op: "epi", who: "pick", key: "nameless" }, { op: "cure", who: "pick", all: true }], text: "정 끝이 글자를 하나씩 지웠다. 부르던 말이 사라지자, 그 말에 매달려 있던 것들도 함께 떨어져 나갔다.<br>석공이 돌가루를 불어 냈다. \"가벼워졌지?\"" },
      { label: "버려진 비석에서 주워 간다", pick: "member", fx: [{ op: "gear", n: 1 }, { op: "epi", who: "pick" }], hint: "장비 1개를 얻는다. 고른 대원의 수식어가 무작위로 바뀐다", text: "구석에 깨진 비석이 쌓여 있었다. 부장품 하나를 집어 들자, 비석에 남아 있던 말이 손목을 타고 올라왔다.<br>\"그거 임자 있는 말인데.\" 석공이 중얼거렸다. 이미 늦었다." },
    ] },
  rumorCrow: { name: "소문을 파는 까마귀", tone: "zero", pool: "common", w: 1.5,
    text: "부러진 첨탑에 까마귀가 빼곡히 앉아 있었다. 원정대가 지나가자 한 마리가 입을 열었다. 사람의 말이었다.<br>\"너희 이야기, 벌써 퍼졌어.\" 다른 한 마리가 받았다. \"퍼뜨린 건 우리지만.\"<br>수백 개의 까만 눈이 한꺼번에 {앞:을} 향했다. \"어떻게 불리고 싶어? 값은 받아.\"",
    choices: [
      { label: "좋은 소문을 산다", cost: { gold: 40 }, pick: "member", fx: [{ op: "epi", who: "pick", type: "good" }], text: "까마귀들이 금화를 물고 날아올랐다. 하늘도 없는 곳에서 날갯짓 소리가 멀어졌다.<br>한참 뒤 어둠 저편에서 누군가 {고른:을} 불렀다. 전에는 없던 말을 앞에 붙여서." },
      { label: "나쁜 소문을 판다", pick: "member", pickNeed: "notBad", fx: [{ op: "epi", who: "pick", type: "bad" }, { op: "gold", n: 70 }, { op: "gear", n: 1 }], text: "\"그런 이야기가 제일 비싸지.\" 까마귀들이 앞다투어 반짝이는 것을 떨어뜨렸다.<br>돌아서는 등 뒤로 낄낄거리는 소리가 따라왔다. {고른:은} 그날 밤 자꾸 제 손을 내려다보았다." },
      { label: "이상한 소문을 고른다", cost: { food: 3 }, pick: "member", fx: [{ op: "epiOffer", type: "zero" }], text: "빵 부스러기에 까마귀들이 몰려들었다. 서로 쪼아 대며 저마다 지어낸 이야기를 떠들었다.<br>그럴듯한 것이 셋 있었다." },
      { label: "돌을 던진다", fx: [{ op: "hurt", who: "random", k: 0.12 }, { op: "reveal" }], text: "까마귀 떼가 한꺼번에 날아올랐다. 부리가 {걸린}의 이마를 찢고 지나갔다.<br>놈들이 달아난 쪽마다 길이 있었다. 까마귀는 막다른 곳으로 날지 않는다." },
    ] },
  namesWell: { name: "이름이 섞이는 우물", tone: "zero", pool: "common", w: 1.5, need: { members: 2 },
    text: "우물이 말을 되돌려 주고 있었다. {앞:이} 제 이름을 말하자, 우물은 다른 사람의 이름으로 대답했다.<br>물 위에 얼굴들이 비쳤다. 얼굴은 그대로인데, 그 아래 적힌 말이 서로 자리를 바꾸고 있었다.<br>손을 담그면 멈출 것 같았다. 어디서 멈출지는 고를 수 있을 것도 같았다.",
    choices: [
      { label: "맨 앞 대원과 맞바꾼다", pick: "member", pickNeed: "notFront", fx: [{ op: "epiSwap" }, { op: "heal", who: "all", k: 0.15 }], text: "두 손이 동시에 물에 잠겼다. 차가운 것이 한쪽 팔로 들어와 다른 쪽 팔로 나갔다.<br>둘은 서로를 보고 잠깐 웃었다. 남의 옷을 입은 사람들처럼." },
      { label: "모두의 이름을 던진다", fx: [{ op: "epi", who: "all" }, { op: "relic" }], hint: "모든 대원의 수식어가 무작위로 바뀐다. 유물 1개를 얻는다", text: "첨벙. 첨벙. 부르던 말들이 하나씩 가라앉았다. 우물이 배부른 소리를 냈다.<br>두레박이 저절로 올라왔다. 처음 보는 말 몇 개와, 누군가 먼저 던져 넣은 물건이 담겨 있었다." },
      { label: "물만 마신다", fx: [{ op: "heal", who: "all", k: 0.2 }, { op: "mark", who: "random", key: "dimEyes", dur: 2 }], text: "물은 달았다. 다만 {걸린:은} 마시고 나서 한동안 동료들의 이름을 틀리게 불렀다." },
    ] },
  washTrial: { name: "오명을 아는 자들", tone: "zero", pool: "common", w: 3, need: { epi: "bad" },
    text: "모닥불 둘레에 죽은 병사들이 앉아 있었다. 공격해 오지는 않았다. 대신 한 사람을 보고 수군거렸다.<br>\"저 사람이야. 그렇게 불리던.\" \"아직 살아 있었네.\"<br>한 병사가 일어나 빈자리를 가리켰다. 앉으라는 것인지, 나와서 붙어 보자는 것인지는 알 수 없었다.",
    choices: [
      { label: "그 이름을 걸고 싸운다", pick: "member", pickNeed: { epi: "bad" }, fx: [{ op: "battle", pool: "two", fx: [{ op: "epi", who: "pick", turn: true }] }], hint: "싸운다. 이기면 고른 대원의 오명이 그에 맞는 긍정 수식어로 뒤집힌다", text: "{고른:이} 앞으로 나섰다. 수군거림이 뚝 그쳤다.<br>\"그럼 보여 줘.\" 병사들이 녹슨 칼을 뽑았다. \"우리가 틀렸다는 걸.\"" },
      { label: "곁에 앉아 듣는다", pick: "member", pickNeed: { epi: "bad" }, fx: [{ op: "maxHp", who: "pick", k: 0.12 }, { op: "heal", who: "pick", k: 0.3 }], text: "{고른:은} 불가에 앉아 제 이야기를 끝까지 들었다. 틀린 말은 별로 없었다.<br>다 듣고 나자 이상하게 등이 펴졌다. 더 나쁜 말은 이제 없을 것이었다." },
      { label: "모르는 사람인 척 지나간다", fx: [{ op: "mark", who: "all", key: "company", dur: 2 }], text: "나머지가 그 사람을 가운데 세우고 어깨를 붙였다. 수군거림이 등 뒤로 멀어졌다.<br>아무도 그 이야기를 꺼내지 않았다. 다만 한동안 서로 가까이 붙어 걸었다." },
    ] },
  // ---- 이어지는 이벤트: 제 이름이 적힌 묘비 → 다시 찾은 묘비 ----
  nameStone: { name: "제 이름이 적힌 묘비", tone: "zero", pool: "common", w: 2,
    text: "갓 세운 묘비였다. 흙은 아직 축축했고, 새겨진 글자의 모서리는 날카로웠다.<br>{앞:이} 횃불을 가까이 댔다. 묘비에는 {앞:이}라고 적혀 있었다. 날짜 자리만 비어 있었다.<br>\"아직은 아니라는 거겠지.\" 누군가 말했다. 아무도 웃지 않았다.",
    choices: [
      { label: "이름을 긁어낸다", pick: "member", fx: [{ op: "epi", who: "pick", key: "nameless" }, { op: "gold", n: 40 }, { op: "mem", key: "stone", v: "erased" }, { op: "later", key: "stoneAgain", in: 4 }], text: "칼끝으로 글자를 긁자 돌이 피를 흘렸다. 끝까지 긁었다. 부르던 말이 먼저 지워지고, 묘비는 빈 돌이 되었다.<br>무너진 흙 사이에 노잣돈이 묻혀 있었다. 쓸 사람이 없어진 돈이었다." },
      { label: "묘비 앞에 빵을 놓는다", cost: { food: 2 }, fx: [{ op: "karma", n: 1, t: "제 이름이 적힌 묘비에 빵을 올린 일" }, { op: "mark", who: "all", key: "steelSkin", dur: 2 }, { op: "mem", key: "stone", v: "bread" }, { op: "later", key: "stoneAgain", in: 4 }], text: "제 무덤에 제가 올리는 빵이었다. 우스운 일이었지만 다들 모자를 벗었다.<br>돌아서는데 누군가 등을 가볍게 두드린 것 같았다. 아직은 아니라고." },
      { label: "묘비를 넘어뜨린다", pick: "member", fx: [{ op: "essPick", n: 3, group: "monster" }, { op: "epi", who: "pick", key: "cursed" }, { op: "karma", n: -1, t: "제 이름이 적힌 묘비를 넘어뜨린 일" }, { op: "mem", key: "stone", v: "broke" }, { op: "later", key: "stoneAgain", in: 4 }], hint: "몬스터 정수 3개 중 1개를 고른다. 고른 대원의 수식어가 '저주받은'으로 바뀐다", text: "묘비가 쓰러지며 두 동강이 났다. 그 밑의 관에는 시신 대신 정수가 담겨 있었다. 누군가 미리 넣어 둔 것이었다.<br>까마귀 한 마리가 날아와 {고른}의 어깨에 앉았다. 쫓아도 가지 않았다." },
    ] },
  stoneAgain: { name: "다시 찾은 묘비", tone: "zero", pool: "later",
    starts: [{ when: { mem: "stone", v: "erased" }, page: "erased" }, { when: { mem: "stone", v: "bread" }, page: "bread" }],
    text: "두 동강 난 묘비가 다시 서 있었다. 금 간 자리를 검은 것이 이어 붙이고 있었다. 이번에는 날짜까지 적혀 있었다. 오늘이었다.<br>흙이 솟아올랐다. 관을 비워 놓은 자가 무엇을 기다렸는지 알 것 같았다.<br>까마귀가 처음으로 울었다.",
    choices: [
      { label: "날짜를 지우러 간다", pick: "member", fx: [{ op: "battle", pool: "three", fx: [{ op: "epi", who: "pick", type: "good" }, { op: "gold", n: 50 }] }], hint: "적 3마리와 싸운다. 이기면 고른 대원이 무작위 긍정 수식어를 얻고 골드 +50", text: "\"오늘은 아니야.\" {고른:이} 칼을 뽑아 들고 솟아오른 흙으로 뛰어들었다.<br>무덤에서 나온 것들은 저마다 남의 이름을 외치고 있었다." },
      { label: "다른 이름을 적어 준다", cost: { gold: 60 }, pick: "member", fx: [{ op: "epi", who: "pick", type: "zero" }], text: "금화를 녹여 글자를 메우고, 그 위에 다른 말을 새겼다. 묘비는 한참을 망설이다 도로 가라앉았다.<br>까마귀도 날아갔다. 이제 {고른:은} 그 묘비의 주인이 아니었다." },
      { label: "등을 돌리고 달린다", fx: [{ op: "hurt", who: "all", k: 0.15 }, { op: "chase", n: 2 }], text: "흙 묻은 손들이 발목을 할퀴었다. 넘어지고, 일어나고, 또 달렸다.<br>자정이 지났다. 살아 있었다. 다만 소란을 들은 것이 하나 더 있었다." },
    ],
    pages: {
      erased: { text: "빈 묘비 앞에 누군가 서 있었다. 얼굴이 없었다. 다만 {앞:과} 똑같이 서 있었다.<br>\"버린 거, 내가 주웠어.\" 얼굴 없는 것이 두 손을 내밀었다. 긁어낸 글자들이 손바닥 위에서 꿈틀거렸다.<br>\"새로 짜 맞춰 봤는데. 입어 볼래?\"",
        choices: [
          { label: "새로 짠 이름을 입는다", pick: "member", fx: [{ op: "epiOffer", type: "good" }], text: "글자들이 세 줄로 늘어섰다. 어느 것도 전에 불리던 말은 아니었다." },
          { label: "네가 가지라고 한다", fx: [{ op: "karma", n: 1, t: "얼굴 없는 것에게 이름을 내준 일" }, { op: "essPick", n: 3, group: "monster" }], text: "얼굴 없는 것이 글자를 제 얼굴에 꾹꾹 눌러 붙였다. 눈이 생기고, 입이 생겼다.<br>\"고마워.\" 처음 말해 보는 사람처럼 서툴게 웃었다. 그러고는 품에 있던 것을 모두 꺼내 놓았다." },
        ] },
      bread: { text: "묘비 앞에 꽃이 피어 있었다. 이 땅에서 꽃을 본 것은 처음이었다.<br>빵이 놓였던 자리에 접힌 천이 있었다. 천에는 서툰 글씨가 적혀 있었다. 「먼저 가 있던 사람들이. 잘 먹었다.」<br>묘비의 이름은 지워지고, 그 자리에 다른 말 몇 개가 흐리게 떠올라 있었다.",
        choices: [
          { label: "떠오른 말을 하나 읽는다", pick: "member", fx: [{ op: "epiOffer", type: "good" }], text: "{고른:이} 글자 위에 손을 얹었다. 먼저 간 사람들이 불리고 싶었던 말들이었다." },
          { label: "꽃밭에서 쉬어 간다", fx: [{ op: "heal", who: "all", k: 0.45 }, { op: "cure", who: "all", all: true }], text: "꽃 사이에 누웠다. 땅은 따뜻했고, 이번에는 아무도 불침번을 서지 않았다.<br>깨어났을 때 꽃은 모두 져 있었다. 대신 몸에 붙어 있던 것도 함께 져 있었다." },
          { label: "천을 풀어 본다", fx: [{ op: "relic" }], text: "천 안에 물건 하나가 들어 있었다. 빵 두 덩이의 값으로는 지나친 것이었다.<br>다시 싸서 품에 넣었다. 돌려줄 방법은 천천히 생각하기로 했다." },
        ] },
    } },
});
