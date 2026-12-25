# 5막 흉내 전투 (개발용, 게임에 들어가지 않는다)

5막을 설계할 때 난이도를 잰 도구다. 지금 게임의 전투 코드 위에 5막의 규칙을 짧게 덧씌워 자동으로 싸운다. **규칙의 기준은 `content/` 문서다.** 이 코드와 다르면 문서가 맞다. 게임 코드로 옮기지 않는다.

```
node tools/sim/act5/run.js king 40      # 전대 왕. 81판이면 81가지를 한 번씩 (약 2분)
node tools/sim/act5/run.js hidden 60    # 왕을 입은 것 (왕을 막 이긴 원정대로 이어 싸운다)
node tools/sim/act5/run.js battle 84    # 일반·엘리트 조합 21개
```

**게임에 들어간 진짜 5막 전투**는 이것으로 잰다 (흉내 코드를 쓰지 않는다).
```
node tools/sim/act5/game.js 84          # 조합 21개를 돌아가며
ADD=redChancellor node tools/sim/act5/game.js 60 어려운   # 정수·장비·유물 하나를 넣고 어려운 전투 10가지. ADD를 빼면 견줄 값
node tools/sim/act5/game.js 162 왕       # 전대 왕 81가지를 두 번씩 (약 4분)
node tools/sim/act5/game.js 60 강화      # 이름에 "강화"가 든 조합만. 흉내 쪽은 ONLY=강화 node tools/sim/act5/run.js battle 60
```

| 파일 | 내용 |
|---|---|
| `game.js` | 진짜 5막 전투 재기 (`data/encounters.js`의 5막 조합표를 읽는다) |
| `enemies.js` | 위세, 그을음, 일반 8종, 엘리트 3종 |
| `king.js` | 왕의 세 페이즈와 벌 18개. 값은 `T5` |
| `hidden.js` | 숨은 보스와 유품 넷. 값은 `H5` |
| `combos.json` | 5막 조합표 |
| `parties.json.gz` | 4막 보스 문 앞까지 간 원정대 98개, 왕을 이긴 뒤의 체력 126개 |

- 값을 바꿔 보기: `TUNE='{"grow":0.06}' node tools/sim/act5/run.js king 40`
- 2026-12-25에 옮긴 뒤 다시 잰 값: 왕 81판 67%, 숨은 보스 60판 58%, 조합 42판 100%. 설계할 때의 값(71%, 55%)과 재는 오차 안에서 같다.
- 광대의 거짓 예고는 흉내 내지 않았다. 빼앗은 카드가 누구를 때릴지 자동 플레이는 모르고 싸운다.
- 5막이 게임에 들어가면 `tools/sim/real.js`로 재고 이 폴더는 지운다.
