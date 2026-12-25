// 전대 왕. 짝은 앞 네 막의 보스 키로 찾는다. 수치와 화면에서 읽는 설명은 한곳에 둔다.
const KING = {
  resist: 40, sinPct: 10, sinMax: 3, spare: 0.6, broken: 1, maxPlays: 5, maxKind: 1,
  forget: 2, lightForget: 1, bury: 1,
  keepsake:0.04, growth:12, shell:3, sharedShell:1, crownHp:0.11, crownCut:50, crownTurns:1,
  servantHp:0.06, servantAtk:0.09, servants:2, rite:0.08, vesselHit:0.40, mirroredRite:2,
  mirror:[2,3,3,4], cap:0.40, broker:1.15, debtShield:0.10, debtAp:20,
  deals:{
    standIn:{delay:2, gain:"왕관을 거둔다", price:"왕에게 최대 체력 10%의 방어막"},
    crownPriest:{delay:3, gain:"의식을 끊는다", price:"행동력 −20"},
    mergedCrowd:{delay:2, gain:"신하 하나를 돌려보낸다", price:"신하 하나가 돌아온다"},
  },
  second:{
    frozenColossus:{
      standIn:["얼음 왕관","왕관만 얼음 껍질 세 겹을 두른다.","싼 공격으로 왕관부터 깬다."],
      crownPriest:["언 그릇","왕의 얼음 껍질 세 겹을 모두 깨야 의식이 끊긴다.","여러 번 때리는 카드를 모아 둔다."],
      mergedCrowd:["얼음 속의 신하","왕과 신하가 얼음 껍질 한 겹씩을 두른다. 신하가 쓰러지면 왕의 껍질도 깨진다.","신하를 치우거나 전체 공격을 쓴다."],
    },
    mirrorLady:{
      standIn:["비친 왕관","왕관에 준 피해는 돌아오지 않는다.","비치는 순서에 왕관을 친다."],
      crownPriest:["거울 속의 그릇","비친 카드로 왕이 잃은 체력은 의식을 끊는 데 두 배로 센다.","돌려받을 피해를 방어막으로 막고 의식을 끊는다."],
      mergedCrowd:["늘어선 얼굴","신하가 서 있을 때만 카드가 비친다.","신하를 모두 치워 비침을 멈춘다."],
    },
    frostBroker:{
      standIn:["저당 잡힌 왕관","왕관을 거두면 2턴 뒤 왕이 최대 체력의 10%만큼 방어막을 얻는다.","공격을 몰아칠 턴에 거래한다."],
      crownPriest:["몸을 담보로","의식을 끊으면 3턴 뒤 행동력 20을 잃는다.","힘이 모자란 턴에 거래한다."],
      mergedCrowd:["삯꾼","신하 하나를 돌려보내면 2턴 뒤 한 명이 돌아온다.","급한 턴을 넘긴다."],
    },
  },
  last:["금이 간 그릇","빌린 힘을 모두 버렸다. 매 턴 전원에게 마법 피해를 주고 한 명을 벤다. 첫 턴부터 피해가 12%씩 늘어난다.","위세를 무너뜨려 두 행동을 함께 끊는다."],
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
  boardNote:"벽보에는 이번 원정에서 쓰러뜨린 자들의 이름이 겹쳐 적혀 있다.",
  phases:[
    { below:1, acts:[
      {id:"kingBind", name:"내려다보기", step:1, target:"allyAll", fx:[{op:"dmg",kind:"mag",stat:"mag",k:0.3}]},
      {id:"kingStrike", name:"홀 내려치기", step:2, target:"ally", fx:[{op:"dmg",stat:"atk",k:1.1},{op:"soot",n:1}]},
      {id:"kingFinish", name:"큰 한 방", step:3, target:"allyAll", fx:[{op:"note",text:"종, 매장, 서약 중 이번 원정의 첫 보스에 따라 정해진다"}]},
    ]},
    { below:0.65, line:"왕이 일어섰다. 옥좌가 따라 일어서려다 부서졌다.", actions:2, acts:[
      {id:"kingSweep",name:"쓸어 베기",target:"allyAll",fx:[{op:"dmg",stat:"atk",k:0.35}]},
      {id:"kingSide",name:"곁의 힘",step:1,target:"self",kind:"buff",fx:[]},
      {id:"kingSoot",name:"그을음",step:2,target:"allyAll",kind:"debuff",fx:[{op:"soot",n:1}]},
      {id:"kingStab",name:"찌르기",step:3,target:"ally",fx:[{op:"dmg",stat:"atk",k:0.6}]},
      {id:"kingSlash",name:"베기",target:"ally",fx:[{op:"dmg",stat:"atk",k:0.95}]},
    ]},
    { below:0.30, line:"왕의 목에 금이 갔다. 금 안쪽이 바깥보다 어두웠다.", actions:2, acts:[
      {id:"kingLeak",name:"새어 나오는 것",target:"allyAll",fx:[{op:"dmg",kind:"mag",stat:"mag",k:0.4}]},
      {id:"kingEmpty",name:"텅 빈 칼",target:"ally",fx:[{op:"dmg",stat:"atk",k:0.8}]},
    ]},
  ],
};

GAME_ENEMIES.kingCrown = {name:"벗어 던진 왕관", summon:true, hp:1, acts:[],
  passiveName:"왕의 보호", passiveDesc:"왕 최대 체력의 11%. 다음 적 턴 끝까지 왕이 받는 피해를 50% 줄인다."};
GAME_ENEMIES.courtServant = {name:"불려 온 신하", summon:true, hp:1,
  passiveName:"부름", passiveDesc:"체력은 왕 최대 체력의 6%, 공격은 왕 공격력의 9%.",
  acts:[{id:"servantHit",name:"받들기",w:100,target:"ally",fx:[{op:"dmg",stat:"atk",k:1}]}]};
