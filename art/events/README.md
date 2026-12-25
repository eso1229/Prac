# 재의 원정 · 기존 화랑의 이벤트 그림 91장

[기본판 목록](../list/events.md)에는 5막 궁정 6장이 추가되어 도감 97장이다. 유품 방 전용 4장은 별도로 표시한다.

[화랑에서 한 장씩 보기](https://eso1229.github.io/Prac/preview/gallery/#events) · [미리보기](https://eso1229.github.io/Prac/preview/) · [이벤트 제작표](../list/events.md)

게임 첫 화면에서 **도감 → 이벤트 → 정수의 메아리**를 누르면 원정을 시작하지 않고도 장면을 볼 수 있다. 화랑의 **묶음으로 이동**을 누르면 11개 분류를 선택할 수 있다.

[기본 게임](https://eso1229.github.io/Prac/)의 91장 가운데 기존 미리보기에도 있는 68장은 미리보기에서, 나머지 23장은 기본 게임에서 390×844 크기로 캡처했다.

![문 앞에서](../../img/events/bridal3a.webp)
![줄자의 끝](../../img/events/survey2b.webp)
![소리 없는 호수](../../img/events/silentLake.webp)

## 다음 이벤트에도 유지할 화풍

- 거친 목판화처럼 굵은 먹선과 넓은 명암 덩어리로 그린다. 먹색, 청회색, 바랜 뼈색을 기본으로 하고 불씨나 핏자국처럼 중요한 한 곳에만 색을 더한다.
- 가로 320픽셀로 줄여도 중심 소재 하나가 먼저 보여야 한다. 내민 손, 가면의 눈구멍, 들개의 갈비뼈처럼 장면을 읽는 데 필요한 부분에만 밝은 면을 남긴다.
- 가장자리는 불규칙하게 깎는다. 잔털과 금속 반사, 촘촘한 빗금, 빛 번짐을 줄이고 얼굴과 옷은 몇 개의 면으로 나눈다.
- 선택 직전의 장면을 그린다. 보상, 분기 결과, 글자와 버튼은 그림에서 제외한다. 같은 장소가 다시 나오면 시점과 소품을 맞춘다.

## 게임 적용과 확인

원화는 위에서 아래로 읽는다. 두 열인 경우 한 줄씩 왼쪽부터 읽는다. 거울에서 나온 것과 덫 놓는 사냥꾼, 소리 없는 호수는 인원과 소품을 다시 맞춘 `echoes.png`를 쓴다. 게임용 그림은 816×268 WebP다. 기본 게임과 화랑은 파일을 읽고 단일 파일 미리보기에는 같은 그림을 내장한다. 원정에서는 제목 위에 그림을 두고 본문과 선택지를 가리지 않는다.

- 360×600과 360×640에서 설명 버튼과 마지막 선택지가 닿는 위치를 확인한다. 글자 크기 130%에서는 창 안을 밀어 맨 아래까지 누를 수 있어야 한다.
- `node tests/event-art.js`로 제작표와 게임 이름, 화랑 순서, 양쪽 게임의 그림 파일을 대조한다.

### 여정의 사건 · 20장

| 게임 화면 캡처 | 게임용 그림 | 원화 묶음 |
|---|---|---|
| [망각의 우물](screens/lethe.webp) | [`lethe`](../../img/events/lethe.webp) | [pilgrims](pilgrims.png) |
| [굶주린 순례자들](screens/starvingPilgrims.webp) | [`starvingPilgrims`](../../img/events/starvingPilgrims.webp) | [pilgrims](pilgrims.png) |
| [물에 잠긴 기도실](screens/floodedChapel.webp) | [`floodedChapel`](../../img/events/floodedChapel.webp) | [pilgrims](pilgrims.png) |
| [깨진 거울](screens/brokenMirror.webp) | [`brokenMirror`](../../img/events/brokenMirror.webp) | [relics](relics.png) |
| [피의 제단](screens/bloodAltar.webp) | [`bloodAltar`](../../img/events/bloodAltar.webp) | [relics](relics.png) |
| [잊힌 무기고](screens/armory.webp) | [`armory`](../../img/events/armory.webp) | [relics](relics.png) |
| [망자의 거래상](screens/deadTrader.webp) | [`deadTrader`](../../img/events/deadTrader.webp) | [wagers](wagers.png) |
| [사슬의 투기장](screens/chainArena.webp) | [`chainArena`](../../img/events/chainArena.webp) | [wagers](wagers.png) |
| [꺼지지 않은 화덕](screens/forge.webp) | [`forge`](../../img/events/forge.webp) | [wagers](wagers.png) |
| [해골 도박사](screens/skullGambler.webp) | [`skullGambler`](../../img/events/skullGambler.webp) | [wagers](wagers.png) |
| [정수의 메아리](screens/essEcho.webp) | [`essEcho`](../../img/events/essEcho.webp) | [echo](echo.png) |
| [쓰러진 용병의 유품](screens/mercenaryRelic.webp) | [`mercenaryRelic`](../../img/events/mercenaryRelic.webp) | [echo](echo.png) |
| [식지 않은 화장로](screens/pyre.webp) | [`pyre`](../../img/events/pyre.webp) | [echo](echo.png) |
| [이종족 정수 사냥꾼](screens/essHunter.webp) | [`essHunter`](../../img/events/essHunter.webp) | [wanderers](wanderers.png) |
| [떠돌이 세공사](screens/wanderJeweler.webp) | [`wanderJeweler`](../../img/events/wanderJeweler.webp) | [wanderers](wanderers.png) |
| [밤샘 수련](screens/nightVigil.webp) | [`nightVigil`](../../img/events/nightVigil.webp) | [wanderers](wanderers.png) |
| [참회의 채찍](screens/penanceWhip.webp) | [`penanceWhip`](../../img/events/penanceWhip.webp) | [hunger](hunger.png) |
| [쥐 떼](screens/rats.webp) | [`rats`](../../img/events/rats.webp) | [hunger](hunger.png) |
| [썩은 식량](screens/rottenFood.webp) | [`rottenFood`](../../img/events/rottenFood.webp) | [hunger](hunger.png) |
| [굶주린 들개 떼](screens/wildDogs.webp) | [`wildDogs`](../../img/events/wildDogs.webp) | [hunger](hunger.png) |

### 묘역과 역병 · 7장

| 게임 화면 캡처 | 게임용 그림 | 원화 묶음 |
|---|---|---|
| [끊어지지 않는 종줄](screens/bellRope.webp) | [`bellRope`](../../img/events/bellRope.webp) | [tombs](tombs.png) |
| [파다 만 무덤](screens/halfGrave.webp) | [`halfGrave`](../../img/events/halfGrave.webp) | [tombs](tombs.png) |
| [도굴꾼](screens/graveRobber.webp) | [`graveRobber`](../../img/events/graveRobber.webp) | [tombs](tombs.png) |
| [무덤지기의 오두막](screens/keeperHut.webp) | [`keeperHut`](../../img/events/keeperHut.webp) | [ashes](ashes.png) |
| [시체 사제의 고해소](screens/confessional.webp) | [`confessional`](../../img/events/confessional.webp) | [ashes](ashes.png) |
| [재의 비](screens/ashRain.webp) | [`ashRain`](../../img/events/ashRain.webp) | [ashes](ashes.png) |
| [역병 구덩이](screens/plaguePit.webp) | [`plaguePit`](../../img/events/plaguePit.webp) | [wedding](wedding.png) |

### 혼주의 행렬 · 7장

| 게임 화면 캡처 | 게임용 그림 | 원화 묶음 |
|---|---|---|
| [빈 가마](screens/bridal1.webp) | [`bridal1`](../../img/events/bridal1.webp) | [wedding](wedding.png) |
| [하객들의 식탁](screens/bridal2a.webp) | [`bridal2a`](../../img/events/bridal2a.webp) | [wedding](wedding.png) |
| [등불 없는 밤](screens/bridal2b.webp) | [`bridal2b`](../../img/events/bridal2b.webp) | [wedding](wedding.png) |
| [문 앞에서](screens/bridal3a.webp) | [`bridal3a`](../../img/events/bridal3a.webp) | [wedding](wedding.png) |
| [문 앞에서](screens/bridal3b.webp) | [`bridal3b`](../../img/events/bridal3b.webp) | [wedding](wedding.png) |
| [혼례에 가는 아버지](screens/bridal3c.webp) | [`bridal3c`](../../img/events/bridal3c.webp) | [wedding](wedding.png) |
| [바퀴 하나 없는 가마](screens/bridal3d.webp) | [`bridal3d`](../../img/events/bridal3d.webp) | [wedding](wedding.png) |

### 측량사의 줄자 · 7장

| 게임 화면 캡처 | 게임용 그림 | 원화 묶음 |
|---|---|---|
| [길 잃은 측량사](screens/survey1.webp) | [`survey1`](../../img/events/survey1.webp) | [survey](survey.png) |
| [줄자의 끝](screens/survey2a.webp) | [`survey2a`](../../img/events/survey2a.webp) | [survey](survey.png) |
| [줄자의 끝](screens/survey2b.webp) | [`survey2b`](../../img/events/survey2b.webp) | [survey](survey.png) |
| [줄자의 끝](screens/survey2c.webp) | [`survey2c`](../../img/events/survey2c.webp) | [survey](survey.png) |
| [여백의 이름](screens/survey3a.webp) | [`survey3a`](../../img/events/survey3a.webp) | [survey](survey.png) |
| [값을 치른 이별](screens/survey3b.webp) | [`survey3b`](../../img/events/survey3b.webp) | [survey](survey.png) |
| [측량사의 망령](screens/survey3c.webp) | [`survey3c`](../../img/events/survey3c.webp) | [survey](survey.png) |

### 지도 조각 · 13장

| 게임 화면 캡처 | 게임용 그림 | 원화 묶음 |
|---|---|---|
| [피로 그린 지도](screens/pieceBlood.webp) | [`pieceBlood`](../../img/events/pieceBlood.webp) | [survey](survey.png) |
| [통행세](screens/pieceGate.webp) | [`pieceGate`](../../img/events/pieceGate.webp) | [fragments](fragments.png) |
| [기억을 먹는 벽](screens/pieceWall.webp) | [`pieceWall`](../../img/events/pieceWall.webp) | [fragments](fragments.png) |
| [잠긴 궤짝](screens/pieceChest.webp) | [`pieceChest`](../../img/events/pieceChest.webp) | [fragments](fragments.png) |
| [봉인된 문](screens/pieceDoor.webp) | [`pieceDoor`](../../img/events/pieceDoor.webp) | [fragments](fragments.png) |
| [기울어진 저울](screens/pieceScale.webp) | [`pieceScale`](../../img/events/pieceScale.webp) | [fragments](fragments.png) |
| [외상 장부](screens/pieceClerk.webp) | [`pieceClerk`](../../img/events/pieceClerk.webp) | [fragments](fragments.png) |
| [빚 독촉](screens/pieceDebt.webp) | [`pieceDebt`](../../img/events/pieceDebt.webp) | [fragments](fragments.png) |
| [가라앉은 서고](screens/pieceLibrary.webp) | [`pieceLibrary`](../../img/events/pieceLibrary.webp) | [fragments](fragments.png) |
| [탈영병](screens/pieceSoldier.webp) | [`pieceSoldier`](../../img/events/pieceSoldier.webp) | [passages](passages.png) |
| [세 개의 손잡이](screens/pieceLevers.webp) | [`pieceLevers`](../../img/events/pieceLevers.webp) | [passages](passages.png) |
| [잠든 문지기](screens/pieceSleeper.webp) | [`pieceSleeper`](../../img/events/pieceSleeper.webp) | [passages](passages.png) |
| [안에서 잠긴 방](screens/pieceInside.webp) | [`pieceInside`](../../img/events/pieceInside.webp) | [passages](passages.png) |

### 다시 만난 인연 · 8장

| 게임 화면 캡처 | 게임용 그림 | 원화 묶음 |
|---|---|---|
| [재 묻은 승강기](screens/lift.webp) | [`lift`](../../img/events/lift.webp) | [passages](passages.png) |
| [물결치는 거울](screens/mirrorDoor.webp) | [`mirrorDoor`](../../img/events/mirrorDoor.webp) | [passages](passages.png) |
| [거울에서 나온 것](screens/mirrorBack.webp) | [`mirrorBack`](../../img/events/mirrorBack.webp) | [echoes](echoes.png) |
| [덫 놓는 사냥꾼](screens/trapper.webp) | [`trapper`](../../img/events/trapper.webp) | [echoes](echoes.png) |
| [사냥꾼의 모닥불](screens/trapperEnd.webp) | [`trapperEnd`](../../img/events/trapperEnd.webp) | [memories](memories.png) |
| [순례길의 끝](screens/pilgrimEnd.webp) | [`pilgrimEnd`](../../img/events/pilgrimEnd.webp) | [memories](memories.png) |
| [도굴꾼의 구멍](screens/robberHole.webp) | [`robberHole`](../../img/events/robberHole.webp) | [memories](memories.png) |
| [발자국의 재판](screens/footTrial.webp) | [`footTrial`](../../img/events/footTrial.webp) | [memories](memories.png) |

### 이름과 소문 · 6장

| 게임 화면 캡처 | 게임용 그림 | 원화 묶음 |
|---|---|---|
| [비석 깎는 석공](screens/nameMason.webp) | [`nameMason`](../../img/events/nameMason.webp) | [memories](memories.png) |
| [소문을 파는 까마귀](screens/rumorCrow.webp) | [`rumorCrow`](../../img/events/rumorCrow.webp) | [memories](memories.png) |
| [이름이 섞이는 우물](screens/namesWell.webp) | [`namesWell`](../../img/events/namesWell.webp) | [memories](memories.png) |
| [오명을 아는 자들](screens/washTrial.webp) | [`washTrial`](../../img/events/washTrial.webp) | [memories](memories.png) |
| [제 이름이 적힌 묘비](screens/nameStone.webp) | [`nameStone`](../../img/events/nameStone.webp) | [lanterns](lanterns.png) |
| [다시 찾은 묘비](screens/stoneAgain.webp) | [`stoneAgain`](../../img/events/stoneAgain.webp) | [lanterns](lanterns.png) |

### 혼불과 스승 · 5장

| 게임 화면 캡처 | 게임용 그림 | 원화 묶음 |
|---|---|---|
| [혼불을 담는 등지기](screens/lampKeeper.webp) | [`lampKeeper`](../../img/events/lampKeeper.webp) | [lanterns](lanterns.png) |
| [마지막 등잔](screens/lampAgain.webp) | [`lampAgain`](../../img/events/lampAgain.webp) | [lanterns](lanterns.png) |
| [떠나지 못한 혼들](screens/lastWords.webp) | [`lastWords`](../../img/events/lastWords.webp) | [lanterns](lanterns.png) |
| [혼을 먹는 제단](screens/soulAltar.webp) | [`soulAltar`](../../img/events/soulAltar.webp) | [lanterns](lanterns.png) |
| [죽은 스승의 연무장](screens/masterHall.webp) | [`masterHall`](../../img/events/masterHall.webp) | [lanterns](lanterns.png) |

### 2막 · 잠들지 않는 납골당 · 6장

| 게임 화면 캡처 | 게임용 그림 | 원화 묶음 |
|---|---|---|
| [해의 문, 달의 문](screens/sunMoonGate.webp) | [`sunMoonGate`](../../img/events/sunMoonGate.webp) | [lanterns](lanterns.png) |
| [비어 있는 피고석](screens/emptyDock.webp) | [`emptyDock`](../../img/events/emptyDock.webp) | [court](court.png) |
| [끝나지 않는 연습](screens/lastRehearsal.webp) | [`lastRehearsal`](../../img/events/lastRehearsal.webp) | [court](court.png) |
| [방부실의 선반](screens/embalmRoom.webp) | [`embalmRoom`](../../img/events/embalmRoom.webp) | [court](court.png) |
| [쓰러뜨린 것의 장례](screens/bossFuneral.webp) | [`bossFuneral`](../../img/events/bossFuneral.webp) | [court](court.png) |
| [졸음을 부르는 향](screens/sleepIncense.webp) | [`sleepIncense`](../../img/events/sleepIncense.webp) | [court](court.png) |

### 3막 · 서리 내린 심연 · 6장

| 게임 화면 캡처 | 게임용 그림 | 원화 묶음 |
|---|---|---|
| [거인의 손가락](screens/giantFinger.webp) | [`giantFinger`](../../img/events/giantFinger.webp) | [court](court.png) |
| [눈보라](screens/whiteout.webp) | [`whiteout`](../../img/events/whiteout.webp) | [court](court.png) |
| [소리 없는 호수](screens/silentLake.webp) | [`silentLake`](../../img/events/silentLake.webp) | [echoes](echoes.png) |
| [얼어붙은 행렬](screens/frozenMarch.webp) | [`frozenMarch`](../../img/events/frozenMarch.webp) | [icevault](icevault.png) |
| [이름을 맡기는 책상](screens/nameDesk.webp) | [`nameDesk`](../../img/events/nameDesk.webp) | [icevault](icevault.png) |
| [얼음 창고](screens/iceStore.webp) | [`iceStore`](../../img/events/iceStore.webp) | [icevault](icevault.png) |

### 4막 · 무릎 꿇은 도시 · 6장

| 게임 화면 캡처 | 게임용 그림 | 원화 묶음 |
|---|---|---|
| [무릎 꿇지 않은 집](screens/unkneltHouse.webp) | [`unkneltHouse`](../../img/events/unkneltHouse.webp) | [obedience](obedience.png) |
| [절하는 시간](screens/kneelHour.webp) | [`kneelHour`](../../img/events/kneelHour.webp) | [obedience](obedience.png) |
| [다음 대역들의 방](screens/nextKings.webp) | [`nextKings`](../../img/events/nextKings.webp) | [obedience](obedience.png) |
| [머리를 재는 방](screens/headRoom.webp) | [`headRoom`](../../img/events/headRoom.webp) | [scribe](scribe.png) |
| [놓지 못하는 손](screens/claspedRing.webp) | [`claspedRing`](../../img/events/claspedRing.webp) | [scribe](scribe.png) |
| [말씀을 받아 적는 방](screens/scribeRoom.webp) | [`scribeRoom`](../../img/events/scribeRoom.webp) | [scribe](scribe.png) |
