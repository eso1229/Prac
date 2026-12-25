// 전대 왕. 짝은 앞 네 막의 보스 키로 찾는다. 수치와 화면에서 읽는 설명은 한곳에 둔다.
const KING = {
  resist: 40, sinPct: 10, sinMax: 3, spare: 0.6, broken: 1, maxPlays: 5, maxKind: 1,
  forget: 2, lightForget: 1, bury: 1,
  first: {
    funeralBell: {
      sunStatue: ["정오의 종", "해는 물리, 달은 마법 피해를 40% 줄인다. 종을 치는 턴에는 방어가 풀리고 해는 물리, 달은 마법으로 전원을 친다.", "종이 울리기 직전에 힘을 쏟는다."],
      heresyJudge: ["판결의 종", "남긴 죄목마다 다음 종이 10% 세진다. 최대 30%까지 쌓이고 종이 울리면 사라진다.", "죄목을 지울지, 종을 견딜지 고른다."],
      choirMaster: ["장송곡", "종이 울린 뒤에 망각 2가 온다.", "종을 막고, 적은 손패로 한 턴을 버틴다."],
    },
    graveDigger: {
      sunStatue: ["그늘진 무덤", "해는 물리, 달은 마법 피해를 40% 줄인다. 묻힐 턴에 해가 뜨면 공격력, 달이 뜨면 마력이 가장 높은 대원을 묻는다.", "묻힐 대원을 미리 지킨다. 남은 대원의 공격은 잘 통한다."],
      heresyJudge: ["판결 뒤의 매장", "매장 직전 아군 턴에 죄목을 남기지 않으면 매장 피해가 40% 줄어든다.", "행동력 10을 남겨 죄목을 지운다."],
      choirMaster: ["땅속의 합창", "첫 걸음에 망각 1을 준다. 둘째 걸음에 가장 많이 카드를 쓴 대원을 다음에 묻는다.", "카드 수로 묻힐 대원을 정한다."],
    },
    ashBride: {
      sunStatue: ["해와 달의 맹세", "해는 물리, 달은 마법 피해를 40% 줄인다. 셋째 걸음에 그 종류의 피해 카드를 두 장 쓰면 서약을 어긴다.", "반대 종류의 피해 카드를 쓴다."],
      heresyJudge: ["고백", "셋째 걸음에 손패에 죄목을 남기면 서약을 어긴다.", "죄목을 먼저 지운다."],
      choirMaster: ["묵도", "첫 걸음에 망각 2가 온다. 셋째 걸음에 카드를 여섯 장 쓰면 서약을 어긴다.", "카드 다섯 장 안에 끝낸다."],
    },
  },
  finish: {
    funeralBell: { id:"kingBell", name:"종 울리기", target:"allyAll", stat:"mag", k:0.62 },
    graveDigger: { id:"kingGrave", name:"매장", target:"ally", stat:"atk", k:2.2 },
    ashBride: { id:"kingVow", name:"서약의 대가", target:"allyAll", stat:"mag", k:0.5 },
  },
};
BOSS_POOL[5] = ["lateKing"];
GAME_ENEMIES.lateKing = {
  name:"전대 왕", boss:true, hp:600, atk:24, def:10, mag:24, authority:4, gimmick:"king", sinCard:"sinCharge",
  intro:"옥좌에 앉은 것이 고개를 들었다. 오래 기다렸다는 얼굴이었다.",
  outro:"왕의 입이 움직였다. 이번에는 왕의 목소리였다. “…고맙네.”",
  passiveName:"빌린 힘", passiveDesc:"쓰러뜨린 보스 넷의 힘을 두 벌로 엮는다. 무릎을 꿇어도 순서는 흐른다.",
  phases:[
    { below:1, acts:[
      {id:"kingBind", name:"내려다보기", step:1, target:"allyAll", fx:[{op:"dmg",kind:"mag",stat:"mag",k:0.3}]},
      {id:"kingStrike", name:"홀 내려치기", step:2, target:"ally", fx:[{op:"dmg",stat:"atk",k:1.1},{op:"soot",n:1}]},
      {id:"kingFinish", name:"큰 한 방", step:3, target:"allyAll", fx:[{op:"note",text:"종, 매장, 서약 중 이번 원정의 첫 보스에 따라 정해진다"}]},
    ]},
    { below:0.65, line:"왕이 일어섰다. 옥좌가 따라 일어서려다 부서졌다.", acts:[
      {id:"kingSlash",name:"베기",target:"ally",fx:[{op:"dmg",stat:"atk",k:0.95}]},
    ]},
    { below:0.30, line:"왕의 목에 금이 갔다. 금 안쪽이 바깥보다 어두웠다.", acts:[
      {id:"kingEmpty",name:"텅 빈 칼",target:"ally",fx:[{op:"dmg",stat:"atk",k:0.8}]},
    ]},
  ],
};
