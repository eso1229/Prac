# 재의 원정 · 공통 이벤트 20장

[화랑에서 한 장씩 보기](https://eso1229.github.io/Prac/preview/gallery/#events) · [미리보기](https://eso1229.github.io/Prac/preview/) · [이벤트 제작표](../list/events.md)

게임 첫 화면에서 **도감 → 이벤트 → 정수의 메아리**를 누르면 원정을 시작하지 않고도 장면을 볼 수 있다. 아래 캡처는 미리보기의 원정 이벤트 창을 390×844 화면에서 찍었다.

![굶주린 순례자들](../../img/events/starvingPilgrims.webp)
![이종족 정수 사냥꾼](../../img/events/essHunter.webp)
![굶주린 들개 떼](../../img/events/wildDogs.webp)

## 다음 이벤트에도 유지할 화풍

- 거친 목판화처럼 굵은 먹선과 넓은 명암 덩어리로 그린다. 먹색, 청회색, 바랜 뼈색을 기본으로 하고 불씨나 핏자국처럼 중요한 한 곳에만 색을 더한다.
- 가로 320픽셀로 줄여도 중심 소재 하나가 먼저 보여야 한다. 내민 손, 가면의 눈구멍, 들개의 갈비뼈처럼 장면을 읽는 데 필요한 부분에만 밝은 면을 남긴다.
- 가장자리는 불규칙하게 깎는다. 잔털과 금속 반사, 촘촘한 빗금, 빛 번짐을 줄이고 얼굴과 옷은 몇 개의 면으로 나눈다.
- 선택 직전의 장면을 그린다. 보상, 분기 결과, 글자와 버튼은 그림에서 제외한다. 같은 장소가 다시 나오면 시점과 소품을 맞춘다.

## 게임 적용과 확인

원화 한 파일에 위부터 표 순서대로 3~4장씩 담았다. 게임용 그림은 816×268 WebP다. 기본 게임과 화랑은 파일을 읽고 단일 파일 미리보기에는 같은 그림을 내장한다. 원정에서는 제목 위에 그림을 두고 본문과 선택지를 가리지 않는다.

- 360×600과 360×640에서 설명 버튼과 마지막 선택지가 닿는 위치를 확인한다. 글자 크기 130%에서는 창 안을 밀어 맨 아래까지 누를 수 있어야 한다.
- `node tests/preview-art.js`로 제작표와 게임 이름, 화랑 순서, 양쪽 게임의 그림 파일을 대조한다.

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
