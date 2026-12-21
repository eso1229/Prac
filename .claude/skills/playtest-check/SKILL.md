---
name: playtest-check
description: 이 저장소(덱빌딩 RPG "재의 원정")의 코드를 고친 뒤 규칙 테스트(tests/run.js)와 폰 크기 화면 점검(tests/screen.js)을 돌리고, 새 규칙·화면에 맞는 테스트를 추가할 때 쓴다. PR을 만들기 전에 반드시 쓴다.
---

# 테스트 절차 (playtest-check)

## 1. 규칙 테스트 (Node만, 외부 라이브러리 없음)
- 실행: `node tests/run.js` (파일 하나만: `node tests/run.js battle`)
- 테스트 파일: `tests/rules/*.test.js`. 형식:
  ```js
  const { load, test, eq, ok } = require('../lib');
  test('설명', () => { const ev = load(); ev('newRun()'); eq(ev('battle.hand.length'), 5); });
  ```
- `load()`는 `tests/lib.js`의 `RULE_FILES`(data와 규칙 js)를 Node의 vm 안에서 읽고, 그 안에서 식을 계산하는 `ev("...")`를 돌려준다. 화면 코드(main.js, mapview.js, battleview.js, partyview.js, result.js)는 읽지 않는다 → **규칙 코드는 DOM을 쓰면 안 된다.**
- 새 규칙 파일(예: `js/engine/*.js`, 새 `data/*.js`)을 만들면 `RULE_FILES`에 추가한다.
- 규칙을 새로 만들거나 바꾸면 그 규칙의 테스트를 같은 PR에 넣는다. 옛 규칙의 테스트는 지우거나 고친다.

## 2. 폰 크기 화면 점검 (Playwright, 미리 설치됨)
- 실행: `node tests/screen.js <사진 폴더>` (사진 폴더는 scratchpad를 쓴다. 생략하면 `tests/out/`, git에 올리지 않음)
- 360×640과 360×600에서 화면마다 ① 스크롤 없이 한 화면 ② `pageerror` 없음을 확인하고 사진을 찍는다.
- 새 화면을 만들면 `tests/screens.js`의 `SCREENS`에 [이름, 여는 코드]를 추가한다.
- 사진은 Read로 열어 눈으로도 확인한다 (글자 겹침, 잘림, 버튼 크기).

## 3. PR 전에
- 두 테스트가 모두 통과해야 한다. 실패하면 고치고 다시 돌린다. 실패한 채로 올리지 않는다.
- 보고에는 "규칙 테스트 N개 통과, 화면 점검 통과"를 한 줄로 적는다.
