// 수식어 (2026-12-23 사용자 요청, content/epithets.md): 이름 앞에 붙는 말. 대원마다 하나이고, 고유 특성을 하나 준다. 바뀌는 것은 이벤트에서만
// { 키: { name(화면에 붙는 말, 저장에는 이 말이 남는다), type: good 긍정 | zero 중립 | bad 부정, trait: 효과, desc: 특성 설명, line: 한 줄 묘사, turn?: 오명을 씻으면 되는 수식어, only?: 뽑히지 않는다 } }
// 긍정 = 작은 이득 / 중립 = 이득과 손해를 맞바꾼다 / 부정 = 손해가 있지만, 맞는 정수·장비·저주를 만나면 이득이 되는 고리가 하나 있다
// trait의 이름: 정수 특성과 같은 것(data/game_essences.js 맨 위: physIn firstAttack firstMag otherSupport healOut gapHit fullHp killHeal killGold winGold startDraw buffPlus perDebuff regenGuard
//   sunMoon keepShield lashRage lastEmber statusPlus vs scout …)은 정수 특성에 더해진다. 나머지는 js/engine/epithet.js가 다룬다:
//   mods { dmgOut dmgIn shield heal healIn } 늘 붙는 %   physOut·magOut 물리·마법 피해 %   magIn 받는 마법 피해 %   restAttack 그 턴 두 번째 공격 카드부터 %   bigOut·cheapOut 비용 40 이상·10 이하 공격 카드 %
//   frontOut·backOut 1열·3·4열에 있으면 주는 피해 %   frontIn 1열이면 받는 피해 %   hale 체력이 가득하면 %   lastStand·lowGuard 체력 절반 이하면 주는·받는 피해 %   shieldedOut·bareOut 방어막이 있으면·없으면 %
//   selfDebuffOut 내 디버프 1종마다 % (최대 4종)   curseOut 내 저주 하나마다 % (최대 3개)   lonely 살아 있는 다른 아군이 2명보다 적으면 1명마다 +%, 3명이면 -%   allyIn 다른 아군 1명마다 받는 피해 %
//   emptyOut·emptyIn 빈 정수 칸 하나마다 주는·받는 피해 %   singleOut 적 한 명만 맞히는 공격 카드 %   shieldFoe 방어막이 있는 적에게 %   selfShield 자신에게 주는 방어막 %
//   startStatus { 상태: 턴 } 전투 시작에 걸린다   startPoison·startLoss 전투 시작에 최대 체력 비율만큼 중독·체력 잃기   hunger 방에 들어갈 때 식량 +n
const EPITHET_CONFIG = {
  price: { good: 15, zero: 0, bad: -15 }, // 선술집 영입가에 더하는 골드
  offer: 3,                               // 이벤트에서 고를 때 보여 주는 수
};
const EPITHETS = {
  // ---- 긍정 ----
  sturdy: { name: "단단한", type: "good", trait: { mods: { dmgIn: -8 } }, desc: "받는 피해가 8% 줄어든다", line: "넘어뜨린 사람의 손이 먼저 부러졌다." },
  swift: { name: "날랜", type: "good", trait: { firstAttack: 18 }, desc: "턴마다 처음 쓰는 공격 카드의 피해가 18% 늘어난다", line: "부르기 전에 이미 돌아와 있었다." },
  stargazer: { name: "별을 보는", type: "good", trait: { firstMag: 18 }, desc: "턴마다 처음 쓰는 마법 공격 카드의 피해가 18% 늘어난다", line: "천장뿐인 곳에서도 위를 올려다본다." },
  merciful: { name: "자비로운", type: "good", trait: { otherSupport: 20 }, desc: "다른 아군에게 주는 방어막과 회복이 20% 늘어난다", line: "제 몫의 물을 마시는 것을 본 사람이 없다." },
  tenacious: { name: "끈질긴", type: "good", trait: { lowGuard: -20 }, desc: "체력이 절반 이하이면 받는 피해가 20% 줄어든다", line: "세 번 묻혔고, 세 번 걸어 나왔다." },
  blessed: { name: "축복받은", type: "good", trait: { startStatus: { ward: 2 } }, desc: "전투를 시작할 때 2턴 동안 수호를 얻는다", line: "무엇의 축복인지는 아무도 말해 주지 않았다." },
  steadfast: { name: "굳센", type: "good", trait: { shieldedOut: 14 }, desc: "방어막이 있는 동안 주는 피해가 14% 늘어난다", line: "물러서라는 말을 끝내 알아듣지 못했다." },
  keen: { name: "매서운", type: "good", trait: { gapHit: 16 }, desc: "방어막이 없는 적을 공격하면 피해가 16% 늘어난다", line: "눈이 마주치면 먼저 상처부터 찾는다." },
  deft: { name: "손 빠른", type: "good", trait: { startDraw: 1 }, desc: "전투를 시작할 때 카드를 1장 더 뽑는다", line: "언제 뽑았는지 본 사람은 없다." },
  singing: { name: "노래하는", type: "good", trait: { buffPlus: 1 }, desc: "아군에게 거는 버프가 1턴 더 오래간다", line: "가사는 잊었지만 가락은 아직 남아 있다." },
  brave: { name: "용감한", type: "good", trait: { frontOut: 14 }, desc: "1열에 서 있으면 주는 피해가 14% 늘어난다", line: "늘 맨 앞에서 등을 보이고 걷는다." },
  embered: { name: "잿불 품은", type: "good", trait: { statusPlus: { burn: 1 } }, desc: "이 대원이 거는 화상이 1턴 더 오래간다", line: "손을 잡으면 데일 것처럼 뜨겁다." },
  herbal: { name: "약초 캐던", type: "good", trait: { healOut: 20 }, desc: "이 대원이 주는 회복이 20% 늘어난다", line: "재 속에서도 풀이 나는 자리를 안다." },
  lucky: { name: "복 많은", type: "good", trait: { winGold: 6 }, desc: "살아 있으면 전투에서 이길 때마다 골드를 6 더 얻는다", line: "넘어진 자리에는 늘 동전이 있었다." },
  farsighted: { name: "눈 밝은", type: "good", trait: { scout: 15 }, desc: "두 칸 앞 방이 보일 확률이 15%p 늘어난다", line: "어둠이 비켜서는 것처럼 보일 때가 있다." },
  // ---- 중립 ----
  gray: { name: "회색", type: "zero", trait: { mods: { dmgIn: -12, dmgOut: -8 } }, desc: "받는 피해가 12%, 주는 피해가 8% 줄어든다", line: "벽에 기대서면 어디까지가 벽인지 알 수 없다." },
  silent: { name: "말없는", type: "zero", trait: { selfShield: 25, otherSupport: -20 }, desc: "자신에게 주는 방어막은 25% 늘어나고, 다른 아군에게 주는 방어막과 회복은 20% 줄어든다", line: "대답 대신 고개를 끄덕인다. 가끔은 그것도 하지 않는다." },
  ashen: { name: "재투성이", type: "zero", trait: { lastEmber: 15, mods: { dmgIn: 5 } }, desc: "전투마다 처음 행동력이 0이 되면 행동력을 15 얻는다. 받는 피해가 5% 늘어난다", line: "털어도 털어도 재가 떨어진다." },
  pale: { name: "창백한", type: "zero", trait: { magIn: -20, mods: { healIn: -20 } }, desc: "받는 마법 피해와 받는 회복이 20% 줄어든다", line: "피가 도는지 가끔 확인해 봐야 한다." },
  oneEyed: { name: "외눈", type: "zero", trait: { gapHit: 25, shieldFoe: -10 }, desc: "방어막이 없는 적에게는 피해가 25% 늘어나고, 방어막이 있는 적에게는 10% 줄어든다", line: "남은 하나로 두 배를 본다고 우긴다." },
  barefoot: { name: "맨발의", type: "zero", trait: { firstAttack: 28, physIn: 10 }, desc: "턴마다 처음 쓰는 공격 카드의 피해가 28% 늘어난다. 받는 물리 피해가 10% 늘어난다", line: "신발은 첫날에 버렸다고 한다." },
  black: { name: "검은", type: "zero", trait: { magOut: 14, physOut: -14 }, desc: "마법 피해는 14% 늘어나고, 물리 피해는 14% 줄어든다", line: "그림자가 제 주인보다 조금 늦게 움직인다." },
  aged: { name: "늙은", type: "zero", trait: { startDraw: 1, mods: { healIn: -25 } }, desc: "전투를 시작할 때 카드를 1장 더 뽑는다. 받는 회복이 25% 줄어든다", line: "이 싸움을 전에도 본 적이 있다고 한다." },
  wanderer: { name: "떠돌이", type: "zero", trait: { scout: 25, mods: { shield: -10 } }, desc: "두 칸 앞 방이 보일 확률이 25%p 늘어난다. 이 대원이 주는 방어막이 10% 줄어든다", line: "한곳에서 두 밤을 자 본 적이 없다." },
  scorched: { name: "그을린", type: "zero", trait: { startStatus: { burn: 2 }, vs: { burn: { at: 1, dmgOut: 22 } } }, desc: "화상에 걸린 적에게 주는 피해가 22% 늘어난다. 전투를 시작할 때 자신도 2턴 동안 화상에 걸린다", line: "불길 속에서 무언가를 꺼내 왔고, 무엇이었는지는 말하지 않는다." },
  nameless: { name: "이름 없는", type: "zero", trait: { emptyOut: 4, emptyIn: -4 }, desc: "비어 있는 정수 칸 하나마다 주는 피해가 4% 늘어나고 받는 피해가 4% 줄어든다", line: "부르면 돌아보기는 한다." },
  last: { name: "마지막", type: "zero", trait: { lonely: 10 }, desc: "살아 있는 다른 아군이 2명보다 적으면 모자란 한 명마다 주는 피해가 10% 늘어난다. 3명이면 10% 줄어든다", line: "함께 온 사람이 몇이었는지 이제는 세지 않는다." },
  drenched: { name: "젖은", type: "zero", trait: { statusPlus: { freeze: 1 }, magIn: 12 }, desc: "이 대원이 거는 빙결이 1스택 더 쌓인다. 받는 마법 피해가 12% 늘어난다", line: "발자국마다 물이 고인다. 비는 온 적이 없다." },
  scarred: { name: "채찍 자국의", type: "zero", trait: { lashRage: 1, mods: { dmgIn: 6 } }, desc: "희생할 때마다 1턴 동안 격앙 상태가 된다. 받는 피해가 6% 늘어난다", line: "아픈 것과 잘못한 것을 아직 구별하지 못한다." },
  heavy: { name: "무거운", type: "zero", trait: { bigOut: 18, cheapOut: -12 }, desc: "비용이 40 이상인 공격 카드의 피해는 18% 늘어나고, 10 이하인 공격 카드의 피해는 12% 줄어든다", line: "한 번 휘두르는 데 오래 걸린다. 두 번은 필요 없다." },
  brother: { name: "용병의 동생", type: "zero", only: true, trait: { killGold: 4 }, desc: "공격으로 적을 쓰러뜨리면 골드를 4 얻는다", line: "형의 편지를 아직 다 읽지 못했다고 한다." },
  // ---- 부정 ----
  limping: { name: "절름발이", type: "bad", turn: "steadfast", trait: { frontIn: 18, backOut: 10 }, desc: "1열에 서 있으면 받는 피해가 18% 늘어난다. 3·4열에서는 주는 피해가 10% 늘어난다", line: "늦게 도착하지만, 늘 도착한다." },
  blind: { name: "눈먼", type: "bad", turn: "farsighted", trait: { singleOut: -14, sunMoon: 16 }, desc: "적 한 명만 맞히는 공격 카드의 피해가 14% 줄어든다. 카드 한 장으로 적 둘 이상을 맞히면 16% 늘어난다", line: "소리가 나는 쪽을 전부 벤다." },
  gaunt: { name: "수척한", type: "bad", turn: "sturdy", trait: { mods: { dmgIn: 16 }, regenGuard: -30 }, desc: "받는 피해가 16% 늘어난다. 재생이 걸려 있으면 받는 피해가 30% 줄어든다", line: "갑옷 안에 사람보다 바람이 더 많다." },
  starving: { name: "굶주린", type: "bad", turn: "lucky", trait: { hunger: 1, killHeal: 0.05 }, desc: "방에 들어갈 때 식량이 1개 더 든다. 공격으로 적을 쓰러뜨리면 최대 체력의 5%를 회복한다", line: "무엇을 먹고 있는지는 묻지 않는 편이 좋다." },
  broken: { name: "부러진", type: "bad", turn: "keen", trait: { mods: { shield: -25 }, bareOut: 14 }, desc: "이 대원이 주는 방어막이 25% 줄어든다. 방어막이 없는 동안 주는 피해가 14% 늘어난다", line: "잘못 붙은 뼈가 비 오는 날을 알려 준다." },
  hoarse: { name: "쉰 목소리", type: "bad", turn: "singing", trait: { otherSupport: -30, perDebuff: 5 }, desc: "다른 아군에게 주는 방어막과 회복이 30% 줄어든다. 적에게 걸린 디버프 하나마다 주는 피해가 5% 늘어난다", line: "너무 오래 소리를 질렀다. 아무도 오지 않았다." },
  worn: { name: "낡은", type: "bad", turn: "tenacious", trait: { startStatus: { weak: 3 }, keepShield: 0.15 }, desc: "전투를 시작할 때 3턴 동안 약화에 걸린다. 턴이 시작될 때 방어막이 15% 남는다", line: "녹이 갑옷을 붙들고 있다." },
  scared: { name: "겁먹은", type: "bad", turn: "brave", trait: { lastStand: -25, hale: 12 }, desc: "체력이 절반 이하이면 주는 피해가 25% 줄어든다. 체력이 가득하면 12% 늘어난다", line: "문을 열 때마다 뒤를 한 번 돌아본다." },
  cursed: { name: "저주받은", type: "bad", turn: "blessed", trait: { mods: { healIn: -20 }, curseOut: 12 }, desc: "받는 회복이 20% 줄어든다. 걸려 있는 저주 하나마다 주는 피해가 12% 늘어난다 (최대 36%)", line: "까마귀가 이 사람만 따라온다." },
  feverish: { name: "열에 들뜬", type: "bad", turn: "embered", trait: { startPoison: 0.03, startStatus: { rage: 2 } }, desc: "전투를 시작할 때 최대 체력의 3%만큼 중독된다. 대신 2턴 동안 격앙 상태가 된다", line: "밤마다 없는 사람과 이야기한다." },
  bleeding: { name: "피 흘리는", type: "bad", turn: "merciful", trait: { startLoss: 0.08, lastStand: 25 }, desc: "전투를 시작할 때 최대 체력의 8%를 잃는다. 체력이 절반 이하이면 주는 피해가 25% 늘어난다", line: "지나온 길을 잃을 걱정은 없다." },
  forsaken: { name: "버림받은", type: "bad", turn: "herbal", trait: { allyIn: 5, startStatus: { counter: 3 } }, desc: "살아 있는 다른 아군 하나마다 받는 피해가 5% 늘어난다. 전투를 시작할 때 3턴 동안 반격 상태가 된다", line: "누가 등 뒤에 서면 손이 먼저 칼로 간다." },
  trembling: { name: "떨리는", type: "bad", turn: "swift", trait: { firstAttack: -22, restAttack: 12 }, desc: "턴마다 처음 쓰는 공격 카드의 피해가 22% 줄어든다. 두 번째부터는 12% 늘어난다", line: "첫 칼은 늘 빗나간다. 두 번째는 그렇지 않다." },
  crushed: { name: "짓눌린", type: "bad", turn: "deft", trait: { startStatus: { rot: 3 }, selfDebuffOut: 7 }, desc: "전투를 시작할 때 3턴 동안 부패에 걸린다. 자신에게 걸린 디버프 하나마다 주는 피해가 7% 늘어난다 (최대 28%)", line: "등에 아무것도 없는데 늘 허리를 굽히고 걷는다." },
};
NAMES.title = Object.keys(EPITHETS).filter(function (k) { return !EPITHETS[k].only; }).map(function (k) { return EPITHETS[k].name; });
