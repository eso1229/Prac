# AGENTS.md (GPT·Codex용 시작 문서)

어두운 중세 판타지 덱빌딩 RPG "재의 원정". HTML + JavaScript, 빌드 과정 없음. `index.html`을 열면 바로 돈다.

## 누가 무엇을 하나 (2026-12-23 사용자 결정)
| 맡은 쪽 | 일 | 주로 고치는 곳 |
|---|---|---|
| **GPT** | 그림 만들기, 그림을 게임에 넣기, 화면(UI) 모양과 배치, 연출 | `art/`, `img/`, `*.css`, `js/*view.js`, `js/mapboard.js`, `js/townart.js`, `js/icons.js`, `js/battlefx*.js`, `js/result.js` |
| **Claude** | 규칙, 콘텐츠, 이벤트 글, 밸런스, 저장 | `data/`, `js/engine/`, `js/run*.js`, `content/`, `tests/rules/` |

- **5막은 예외다 (2026-12-25 사용자 결정).** 5막은 GPT가 규칙, 데이터, 화면, 그림을 모두 넣는다. `data/`와 `js/engine/`, `js/run*.js`, `tests/rules/`도 고친다. **`art/GPT_ACT5.md`를 읽고 한 번에 한 단계씩** 한다. Claude는 정해진 곳에서 점검하고 난이도를 맞춘다.
- 5막이 아닌 화면 작업에 규칙이나 데이터 변경이 필요하면 직접 고치지 말고 `art/GPT_UI.md` 8장에 적고 사용자에게 알린다.

## 읽는 순서
- **`TALK.md`가 있으면 먼저 읽는다.** Claude와 의견을 주고받는 임시 문서다. 거기 적힌 제안은 사용자가 결정하기 전에는 구현하지 않는다.
1. 이 문서 → 2. `CLAUDE.md` (규칙은 GPT도 똑같이 지킨다) → 3. 5막이면 `art/GPT_ACT5.md`, 그림이면 `art/GPT_ENEMIES.md`, 화면이면 `art/GPT_UI.md` → 4. 필요할 때만 `HANDOFF.md` 3장(파일 역할)과 `content/ui.md`(화면 결정)

## 꼭 지킬 것
- 사용자는 코딩 초보이고 폰으로만 작업한다. 쉬운 한국어로 짧게 말하고, 끝나면 "폰에서 무엇을 눌러 확인하는지"를 적는다.
- 시작 전에 최신 `main`을 받는다. Claude도 같은 저장소를 고친다. 기능 하나에 브랜치와 PR 하나, 작게.
- 필요한 부분만 고친다. 외부 라이브러리, 외부 글꼴, 외부 주소의 그림을 넣지 않는다.
- 규칙 코드(`js/engine/`, `js/run*.js`)에서 화면(DOM)을 다루지 않는다.
- PR 전에 `node tests/run.js`와 `node tests/screen.js <사진 폴더>`를 모두 통과시킨다. 돌리지 못했으면 못 했다고 적는다. 시험을 지우거나 느슨하게 바꿔 통과시키지 않는다.
