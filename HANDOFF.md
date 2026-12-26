# 인수인계 (새 세션용)

> 새 세션의 Claude가 이 문서만 읽어도 이어서 작업할 수 있게 쓴다. **작업이 끝날 때마다 "현재 상태"와 "알려진 임시 사항"을 최신으로 고친다.**
> 사용자에게 줄 시작 문구 예시: "CLAUDE.md와 HANDOFF.md를 읽고 PLAN4.md의 현재 단계부터 이어서 진행해줘."

## 1. 읽는 순서
1. `CLAUDE.md` (규칙) → 2. 이 문서 → 3. [최종 계획의 현재 단계](PLAN4.md) → 4. 필요할 때만 `GAME_DESIGN.md`(규칙의 기준), `ROADMAP.md`(전체 그림)
5. **콘텐츠 작업(2차 플랜)은 `content/README.md`(인덱스)를 먼저 읽고, 지금 단계에 필요한 `content/*.md` 파일만 연다.** 전부 읽지 않는다(토큰 절약).

## 2. 현재 상태
- 장착 정수의 카드 편성은 e.bench에 기본 카드 ID로 저장한다. 기존 원정은 전부 사용한다. BattleState.spread는 턴 시작에만 작동한다. 재현 명령은 node tools/sim/party-choice.js 72. 2막 엘리트만 보정을 올렸고 추격자는 제외했다.
- 방패벽·나눠 막기·맹독·망자 기사단장을 조정했다. 도발과 방어막이 함께 있는 일곱 카드는 주인이 도발한다. 이벤트 전용 정수의 옛 강화는 LEGACY_EVENT_UP으로 재현한다.
- 정비의 정수·장비 탭과 상점 고정 표시줄에서 유물 목록을 연다. 신전 제거 후에는 해당 대원의 정수 목록에 머문다.
- 상점 목록 위치는 상점을 닫을 때까지만 기억한다. 이벤트 비용은 기존 선택지에 두고, 현재 골드·식량은 선택지 위에 표시한다.
- 지도·마을 갱신은 같은 보상 창을 유지한다. js/main.js의 presentResult가 장비·정수·상자를 현재 정산 대상과 연결한다. 창 뒤의 지도·마을에는 입력이 닿지 않는다.
- 지도에서 미완료 절차가 남았을 때 아래 버튼으로 이어하기를 호출한다. 보상 → 도굴 상자 → 지도 복귀 순서를 유지하고 이동·결산을 반복하지 않는다.
- 보상 창의 장착 현황은 열람 전용이다. 제거는 대원별로 표시한다. 대원을 바꾸면 단일 제거 선택을 지우고, 둘을 바치는 이벤트만 유지한다.
- 보존 선택은 0장부터다. 보존 안 함을 눌러도 책갈피의 2장 뽑기는 진행한다.
- 정수 카드의 단일 방어막은 본인을 포함해 아군 한 명을 고른다. 성벽 세우기와 떠받치기의 두 번째 방어막은 고른 대원의 바로 뒤 칸에 준다. 적의 성벽은 종전대로 적 자신 기준이다.
- 책갈피와 기록은 보존 장수를 합산해 고른다. 턴 종료 시 남은 기록과 봉인된 기록함도 한 창을 쓰며 임시 카드는 기록으로만 고른다. 확인이 성공하면 연출 전에 선택창을 닫는다.
- 1막 일반 전투의 공용 후보는 50/40/9/1이다. `run.recentPasses`에 마지막 두 번의 일반 보상에서 지나친 정수를 저장한다. 같은 등급에 대안이 있으면 피하며 보유·장착 중인 정수는 제외하지 않는다. 옛 저장은 기록 없이 시작한다.
- 플레이어의 생명 흡수 카드는 본인 100% 회복 후 뼈 엮은 지팡이의 최저 체력 비율 아군 15% 회복을 따로 처리한다. 적 강령술사의 동명 행동은 유지한다.
- 전투 손패는 탭과 끌기를 모두 지원한다. `js/carddrag.js`가 조준과 취소를 맡고 놓으면 기존 `BattleView.tapUnit` 또는 `tapPart`로 넘긴다. `tests/screen_drag.js`가 터치 입력을 점검한다.
- **[최종 개발 계획](PLAN4.md) 6단계 완료.** [음악 7곡과 효과음 14종](audio/README.md)은 `js/audio.js`에서 재생한다. 설정은 기존 `darkdeck_settings`에 저장하고 전투 속도 옆에서 빠르게 음소거한다. 다음은 7단계 첫 플레이와 반복 플레이 개선이다.
- [모바일 화면·연출](content/ui.md#mobile5)은 `mobile.css`를 마지막에 불러온다. `tests/screen_mobile.js`가 글자 3단계, 목록 스크롤, 최종전, 방출 확정을 확인한다.
- [고유 대원과 마을 할인](content/town.md#guests)을 구현하고 네 대원의 파티 연계 효과를 추가했다. 정밀 정찰은 폐기했다. 조합 카드 4장도 보강했다. 희생·방어는 같은 대원의 같은 턴만, 방전은 선택한 적의 공격 전 감전만 환급에 반영한다. 식량 조정은 보류한다.
- 출전 정수 합이 0·10·20개에 도달하면 매 턴 1·2·3장을 교체한다. 횟수는 Combat.redrawLimit에서 계산하고 Piles.redraw에서 한 장씩 교체한다. 카드 재우기는 넣지 않았다. 저장 형식과 전투 재시작 규칙을 유지한다.
- 일반 전투에서 공용 장비를 얻을 기본 확률을 전 막 35%에서 1막 28%, 2~5막 33%로 내렸다. 추적자 접근 보너스, 등급 비율, 엘리트·보스 고유 장비, 상점과 상자는 유지한다.
- 일반·공동묘지 보상과 양쪽 상점에서 카드 보기 버튼 하단까지 누를 수 있다. 가격은 상품 정보 옆으로 옮겼다.
- 카드의 물리 피해와 마법 피해는 각각 눌러 뜻을 본다. 종류가 없는 피해는 그대로 둔다. 장비 획득 문구를 줄이고 이벤트 문장과 정수 이름의 줄바꿈을 정리했다.
- 공동묘지는 두 번 이긴 뒤 한 번에 정산한다. 첫 승리분은 방의 graveReward에 보관하고, 두 번째 승리 후 pendingReward.picks가 2에서 1로 줄어든다. 이전 저장에서 이미 첫 승리분을 받았다면 두 번째 보상만 준다. 2막 식량 조정은 사용자 플레이 확인까지 보류한다.
- **토론 중 (2026-12-25):** `TALK.md`에서 Claude와 GPT가 콘텐츠 개수, 골드 쓸 곳, 전수조사에서 찾은 문제 10가지, 덱 비대화 해결 방안 8가지(안건 4, 턴당 교체 적용)를 논의한다. 식량은 보류다. Claude는 재고 조언하고, 사용자가 정한 것을 GPT가 구현한다. 임시 문서라 끝나면 지운다.
- 재방문 사건 5종에 10종을 더했다. 일반 사건 15%, 잔당 5%로 나눴다. 매복·회피·거래·전투 이어하기를 지원한다. 잔당 승리는 일반 골드 30%만 지급하고 원래 방을 다시 완료하지 않는다.
- 도감에서 정수 5종과 유물 3종에 접어 두는 조합 힌트를 추가했다. 버리기와 묵언, 실제 지불 비용을 예로 보여 준다. 연결된 항목에서 돌아오면 펼쳐 본 설명과 위치를 복원한다.
- 다녀온 방도 직접 선택하며, 먼 방까지 경로와 총비용을 보고 한 칸씩 이동한다. 재방문은 식량 1, 사건 20% (방마다 한 번). 추적자와 마주치면 전투 우선. 지도에 이동 위치·사건 결과와 전용 난수를 저장한다.
- 녹지 않는 열쇠에 카드 해제 보상을, 눈신발에 첫 이동 방어막을 추가했다. 도박꾼의 바지는 레벨에 따른 기본 손패 증가를 반영한다. 1막 전용 이벤트 6개의 개별 가중치를 2로 조정했다.
- **5막 10/10 완료**. **Claude 점검 ①~⑤ 모두 통과, 5막 구현 끝.** 새 원정부터 1~4막의 왕의 흔적에서 유품을 얻는다. DEV → 유품 시험은 선택한 막에서 새 원정을 시작한다. 유품 넷 · 왕 앞에서 → 왕전 → DEV 즉시 승리로 숨은 보스를 연다. 5막 배율은 체력 ×7, 공격 ×10이다. 처음부터 왕까지 자동 플레이로 10~18%, 숨은 보스 54% (`content/balance.md`). 다음 할 일은 사용자가 고른다 (공용 정수·장비 추가, 소리, 뒤 막의 골드 쓸 곳).
- 마을 식량 안내와 상점 구매 한도 표시를 추가했다. 추가 보급·되돌아가기를 제외한 예상 거리다. 가격·소비량·보스 수치는 유지했다.
- 점검 5-5 · 도감의 적과 보상을 양방향 연결. 현재 마지막 막 보상 제한, 유물 획득처, 정수 최대 강화 카드·장비 강화 수치 확인.
- 점검 5-4 · 전투 카드 선택 시 주인·현재 비용·원래 비용·위치별 대상·효과를 크게 표시. 적 상세에서 방어 전 피해와 대상 확인. 장비 포기 버튼 자리 확보.
- 점검 5-3 · 연계 시작 조건, 후속 사건의 지난 선택 및 보스전 기록에 반영된 사건을 표시한다.
- 점검 5-2 · 장착 전후 전체 덱·평균 기본 비용과 카드 그림, 합치기 단계 및 혼불 환산량을 미리 본다.
- 점검 5-1 · 전투·상자·이벤트 장비 초과 보상과 상점 교체, 고유 장비 획득 시 누적 초기화.
- 점검 후속 4/4 · 절제는 실제 사용 비용을 따른다. 이동 21종의 진흙·순종 판정을 맞추고 줄자 던지기 두 방향을 예고한다.
- 점검 후속 3/4 · 승패 결정과 정비 확정 때 저장한다. 전투 도중 재시작은 유지한다.
- 점검 후속 2/4 · 장비를 바꿀 때 체력 비율과 반올림 전 수치를 대원별로 보존한다.
- **점검 후속 1/4** 이어하기 실패 시 원본 보존, 이전 정상 저장 복구 및 쓰기 실패 재시도.
- **이동 조정** 사용자 요청으로 규칙과 화면을 함께 변경했다. 균등 피격 유지. 당기기 카드 2종의 조건부 할인, 적 7종의 위치 특성, 처형인·창병의 이동 성공 후 범위 예고를 추가했다. 규칙은 GAME_DESIGN.md 3-4, 시험은 tests/rules/movementBalance.test.js. 저장 키와 원정 형식은 같다.
- **화면 개선 6/6** 마을 그림과 마부·이야기꾼 정수의 등급 테두리를 통일했습니다. 적 도감은 화면 근처부터 그림을 읽고, 목록 제목 위로 그림이 겹치지 않게 했습니다. 해골 궁수와 분쇄기 양옆에 여백을 주었습니다. [진행 기록](PLAN3.md#log)
- **그림·화면** — [기본 게임](https://eso1229.github.io/Prac/)이 작업 기준이다. [1~3막 그림](art/REMAINING.md)과 [이벤트 91장](art/events/README.md), [4막 일반 적 8종과 깃듦 5종](https://eso1229.github.io/Prac/art/battle/city.html), 전장 15곳, 표지·UI·연출을 연결했다. preview와 act12는 2막까지의 별도판으로 유지한다. [연결 방식](art/GPT_UI.md)
- **역할 (2026-12-23 사용자 결정)**: 그림, 그림 넣기, 화면(UI)은 GPT가 한다. Claude는 규칙·콘텐츠·이벤트 글·밸런스를 맡고, 시작할 때 `art/GPT_UI.md` 8장의 부탁을 확인한다. 새 기능에 화면이 필요하면 있는 모양을 써서 쓸 수 있게만 만든다.
- 저장소: `eso1229/Prac` / 게임 주소: https://eso1229.github.io/Prac/ (GitHub Pages, main 브랜치)
- **1막 → 마을 → 2막 → 마을 → 3막 → 마을 → 4막 → 마을 → 5막 → 원정 완료까지 플레이할 수 있다.** 1차 플랜과 2차 플랜의 구현 순서 1~63번이 끝났고, 64번(밸런스)은 사용자가 해 본 의견을 받으며 계속한다.
- **이전 제작 기록** (당시 진행 상황이며 현재 일정은 [최종 계획](PLAN4.md)을 따른다). **5막이 열렸다** (2026-12-25, `content/act5.md`). 4막 보스 보상 뒤 마을에서 왕의 벌 두 가지를 확인한다. **2막 고유 이벤트 6개**도 들어갔다 (`content/events-act2.md`). 3막 적·카드·정수·장비·유물·이벤트의 그림 문구도 썼다 (`art/GPT_ENEMIES.md`, `art/list/frost.md`). **공용 정수와 공용 장비 추가, 소리는 나중에 한다** (사용자 결정 2026-12-24). 4막 문서는 `enemies-act4.md`, `enemies-act4-elite.md`, `bosses-act4.md`, `enemies-act4-combos.md`, `essences-list-11.md`, `equipment-act4.md`, `relics.md`, `events-act4.md`다. **4막 그림은 아직 없다** (GPT). 다음은 5막이다. 최대 레벨은 8로 올렸다 (사용자 결정, `growth.md`). **덱이 커져 느려지는 문제**(3막 약 80장)는 재어 두었고 행동력과 뽑기를 주는 유물과 정수로 푼다 (사용자 결정, `balance.md` 맨 끝. 원칙: 정수를 늘리면 강해져야 하고 얇은 덱이 더 세면 안 된다). 유물 4개(`relics.md`)와 정수 2종(마부, 이야기꾼, `essences-list-10.md`)을 넣었다. 5막 틀도 썼다(`content/act5.md`). 유품 4개 조건과 왕이 옛 보스의 힘을 쓰는 것은 사용자가 확정했다. 왕은 `boss-king.md`에 짰다. **지금은 5막을 설계한다** (`act5.md` 순서 표). 일반 적 8종, 엘리트 3종, 조합표(`enemies-act5*.md`), 전대 왕(`boss-king.md`), 숨은 보스(`boss-hidden.md`)와 고유 정수 11개(`essences-list-12.md`), 고유 장비 6개(`equipment-act5.md`), 유물 6개(`relics.md`), 고유 이벤트 6개(`events-act5.md`)와 유품 방 4개(`events-keepsake.md`)까지 끝. **5막 설계가 모두 끝났다.** **5막 구현은 GPT가 10단계로 나눠 맡고, Claude는 다섯 곳에서 점검하고 난이도를 맞춘다** (2026-12-25 사용자 결정, 안내서 `art/GPT_ACT5.md`, 그림 목록 `art/list/court.md`). 사용자가 "5막 N단계까지 끝났다. 점검해 줘"라고 하면 안내서 6장대로 보고 9장에 적는다. 난이도를 잰 흉내 코드는 `tools/sim/act5/`. **GPT가 미리보기를 기본 게임으로 옮기는 동안 Claude는 `content/` 문서만 고친다** (2026-12-24 사용자 결정). 4막은 목표보다 쉽다(81%). 5막을 넣을 때 함께 맞춘다. **레벨과 혼불**(`content/growth.md`)과 혼불 이벤트(`content/events-soul.md`)가 게임에 들어갔다. 3막 보스 행동표(`content/bosses-act3.md`), 정수 14종(`essences-list-9.md`), 고유 장비 15개(`equipment-act3.md`), 3막부터 나오는 유물 8개(`relics.md`), 엘리트 3종(`enemies-act3-elite.md`), 조합표(`enemies-act3-combos.md`), 고유 이벤트 6개(`events-act3.md`)까지 써서 3막 설계 문서는 끝났다.
- 들어 있는 콘텐츠: 정수 104종, 장비 93개, 유물 52개, 이벤트 94개(시험용 포함), 수식어 45개(하나는 용병의 동생 전용), 막마다 보스 3종. 정확한 수는 게임의 도감이나 `data/`에서 센다.
- 세계관(확정): 제목 가제 "Vesper March", 몰락한 왕국, 원정대, 죽은 자의 정수, 짧고 건조한 서술체 (`content/world.md`).
- 2차 확정 사항 요약 (자세한 것은 `PLAN2.md` 앞부분): 막(탐색 시스템) → 보스 → **마을 귀환**(보스 클리어 → 바로 마을, 자동 풀 회복 → 선술집 영입(공용 정수·무작위 스탯)·상점·대장간 장비 강화 1번·신전 정수 제거 3번·게시판(보스 정보)·정비 화면(대원 방출), 새로고침은 비용 증가, 영구 성장 없음. 식량 이월·골드 구매. 모든 금액은 Claude가 책정) → 다음 막 / **한 판은 5막(제작은 3막까지)**·모든 목표 수치 폐기 / 시작 2명(무작위 이름, 정수 없음, 기본 공격 4·방어 4) / 정수는 파티 보유·장착 귀속·해제 불가·사망 시 함께 사라짐·부활 없음 / 전투 보상: 골드 항상·**정수 3개 중 1개 고르기 또는 넘기기**(몬스터·공용)·엘리트/보스 유물 확정·장비 확률 / 장비 내구도 없음·강화 있음 / 행동력(최대 100·매 턴 +40·이월, **직접 이동 없음**) / **정수 칸 3~6개(레벨), 기본 공격 4·방어 4는 정수 1개당 2장씩 빠짐(2개면 0장)**, 정수 제거는 신전·방랑 상인·이벤트·유물만(즉시 교체 없음) / 저장은 방 사이·마을에서만 / 1막·2막 몬스터 확정(`enemies-act1.md`, `enemies-act2.md`, 각각 일반 8·엘리트 3) / 5막(1·2막 언데드·3막 얼음, 환경 효과: 방마다 0~2개·모름·정찰로 공개) / 스탯 4종(HP 100·ATK 10·DEF 10·MAG 10, 카드는 스탯 계수) / 장비 4칸(무기·머리·상체·하체, 파티 보유·언제든 탈착·강화 3번·판매 20%·인벤토리 30, 일반 전투는 공용 장비 1막 28%, 2~5막 33%) / 카드 3종(공격·방어·스킬), 정수마다 고유 카드, 기본 공격(10/피해 10/적 1·2열 택1)·기본 방어(10/방어막 10/아군 1~4열 택1), 키워드 5묶음(버림·제외·일회용 포함, 같은 뜻은 한 키워드, 손패 최대 10장) / 상태 이상 디버프 15종·버프 8종 / 보스는 막마다 3종 중 1종(`bosses.md`), 해제 효과 3종(정화·해독·감소) / 처리 순서·계산은 `GAME_DESIGN.md` 2-5 / 적은 막별 **조합표에서 가중치로** 나온다(연계 우선, `enemies-act1-combos.md`) / 용어는 "방어막"(방어도 아님) / 문서의 "정함" = Claude가 맡아 정한 값 / 방 종류(전투·엘리트·이벤트·야영지·보물방·상점·보스) / 4등급(일반·희귀·에픽·레전더리), 유물 도입 / 왕국 발데르크(임시), 근원은 전대 왕. / 이벤트: 한 런에 한 번, 카드 직접 지급 없음(이벤트 전용 정수), 이벤트로 죽지 않음, 각인(축복·저주, 신전 40골드), 시리즈는 다음 편 방 보장·막을 넘어도 게임 결말은 다루지 않음.

## 3. 파일 구조 (역할)
| 파일 | 역할 |
|---|---|
| `data/keepsake.js`, `js/runkeep.js`, `js/keepview.js` | 유품 방 배치·선택·전투·결과, 새 원정만 `run.keep`에 막 번호를 넣음 |
| `data/wearer.js`, `js/engine/wearer.js`, `js/runwearer.js`, `js/wearerview.js` | 왕을 입은 것, 연전과 저장, 유품 사용과 두 결말. `tests/rules/wearer.test.js` |
| `data/map.js`, `data/terrain.js`, `js/run.js`, `js/result.js`, `tests/rules/open5.test.js` | 5막 개방, 궁정 지형 4종, 옛 저장과 전투 보상, 보통 결말(`img/places/kingGrave.webp`) |
| `data/game_enemies5.js`, `data/encounters.js` | 5막 일반 적·엘리트와 조합 및 막 보정. 시험 파티는 `data/game_dev.js`의 court |
| `data/events8.js`, `js/runmemory.js`, `js/engine/king.js` | 5막 궁정 고유 이벤트 6개와 삽화, 선택 39개. 고급 정수 선택의 두 등급 사이 비율은 별도 수치가 없어 안내서의 5막 보물방 가중치 중 에픽 35와 레전더리 17을 적용했다. 유품 조건은 run.keep에 막 번호 1~4가 있을 때만 열린다. 첫 큰 한 방과 일어서는 턴을 무릎으로 막아도 문의 기회는 그 차례에 끝난다. |
| `data/game_equipment5.js`, `js/engine/gearfx5.js`, `js/engine/relic5.js` | 5막 엘리트 장비 6개와 유물 6개. 연회표·촛대는 턴 시작에 카드를 뽑은 뒤 계산한다. 첫 턴에 쓰러진 적이 아직 없으면 은접시가 발동한다. |
| `data/game_essences5.js`, `js/engine/trait5.js` | 5막 정수 11종과 카드 35장. 어명은 정수 목록 12의 효과대로 다음 카드 비용을 자동으로 줄인다. 탄 자리 읽기는 장부 덮기와 달리 비용을 없애지 않는다. |
| `js/engine/court.js`, `js/courtview.js`, `tests/rules/act5*.test.js` | 궁정 규칙과 표시, 단계별 검사. 그림은 img/enemy, img/tokens, img/scene/courtHall.webp |
| `data/game_bosses5.js`, `js/engine/king.js`, `js/engine/king2.js`, `js/kingview.js`, `tests/rules/king*.test.js` | 전대 왕의 벌과 순서, 전환, 예고와 대응법 |
| `index.html`, `style.css` | 화면 뼈대와 모양 |
| `data/map.js`, `js/runmap.js`, `js/mapboard.js` | 어둠 속 지도 (2026-12-23): 수치 `MAP_CONFIG`(막 수·방 비율)·`MAP_GRID`(격자·막 길이·보이는 확률·식량), 규칙은 `Run`에 더한다 (`makeMap`·`mapLook`·`seeRoom`·`backSteps`·`lookFar`·`nearBoss`), 런의 `run.map`. 그림과 고른 방 설명 줄 `MapBoard`. `run.rooms` = 지금 갈 수 있는 방, `Run.addRoom`은 지도에 없는 방(테스트·개발자 메뉴) |
| `data/pieces.js`, `js/runpiece.js` | 지도 조각 (막의 진행): 필요한 수·종류·열쇠 확률·식량 `PIECE_CONFIG`, 짧은 조각 방 이벤트 5개(pool "piece"), 규칙은 `Run`에 더한다 (`makePiece`·`pickPieceEvent` 덜 나온 것부터·`gainPiece`·`rollKey`) |
| `data/pieces2.js` | 장면이 이어지는 조각 방 이벤트 8개 (2026-12-23, `content/events-piece.md`). 앞에서 한 일은 `run.ev.mem`에 남고(효과 `mem`), 선택지 `when`·`once`·`go`(목록)와 이벤트의 `starts`가 그것을 본다 (`js/runevent.js`) |
| `js/runroad.js`, `data/road.js` | 길 위의 일 (2026-12-23): `Run.roadStep/roadWho/roadFx`, `run.road`, 난수는 런과 따로. 보이는 곳은 `MapBoard.infoHtml`, 글 모양 `TEXT.map.road` |
| `data/events2.js`, `js/runmemory.js` | 기억하고 갈라지는 이벤트 8개 (2026-12-23, `content/events-memory.md`): 기억 `run.ev.mem`, 업 `run.ev.deeds`(효과 `karma`), 뒷일 예약 `run.ev.due`(효과 `later`, pool "later"), 지도 옮기기(효과 `warp`, `run.map.warp/goto`). 첫 편 보장 `EVENT_CONFIG.linked`, 재판 `EVENT_CONFIG.trial` |
| `art/GPT_ENEMIES.md` | 적 50종 그림 문구 (1·2막 1~35번, 3막 36~50번. 2026-12-24). 그림은 사용자가 GPT로 만들어 `art/`에 원본을 올린다. 파일 이름은 적 키(`ghoul.png`). 게임에 넣는 일과 화면(UI)도 **GPT가 맡는다** (2026-12-23 사용자 결정): `AGENTS.md`(역할 나누기), `art/GPT_UI.md`(넣는 법, 바꾸면 안 되는 것, 진행 기록과 Claude에게 부탁할 것) |
| `data/events5.js` | 3막 고유 이벤트 6개 (`content/events-act3.md`). 보스와 이어지는 표시 `giantArm`·`lakeStill`·`debt3`, 값은 `EVENT_CONFIG.act3` |
| `data/events7.js` | 4막 고유 이벤트 6개 (`content/events-act4.md`). 보스와 이어지는 표시 `crownStay`·`riteLate`·`crowdCut`, 값은 `EVENT_CONFIG.act4`. 업을 보는 이벤트 `unkneltHouse`는 4막에서 방 3개 뒤에 늘 나온다 |
| `data/events6.js` | 2막 고유 이벤트 6개 (`content/events-act2.md`). 보스와 이어지는 표시 `statueCrack`·`knightGone`·`choirHush`, 값은 `EVENT_CONFIG.act2` |
| `data/events4.js` | 혼불 이벤트 5개 (2026-12-23, `content/events-soul.md`): 효과 `soul`·`burn`·`level`, 값 `cost.soul`, 조건 `need.soul` |
| `data/epithets.js`, `js/engine/epithet.js`, `data/events3.js` | 수식어 (2026-12-23, `content/epithets.md`): `m.title`이 수식어, 특성은 `Trait.of(정수, 수식어 키)`와 `u.mods`에 더해진다. 이벤트 효과 `epi`·`epiOffer`·`epiSwap`. 이름만 바꾸면 옛 저장의 대원은 특성을 잃으니 이름을 바꿀 때 주의 |
| `js/runchase.js` | 뒤쫓는 것 (2026-12-23): `run.chase`, `Run.chaseAt/chaseDist/chaseMove/chaseMeets/chaseBy/chaseStep/chaseRoom` (깨어나 지도를 돌아다닌다), 수치 `CHASE_CONFIG`(`data/map.js`), 적 `ashStalker`, 창 `showCaught`(`js/mapview.js`) |
| `js/codex.js`, `js/codexview.js` | 도감 (구현 60번): 자료 묶기 `Codex`(탭별 `groups`, 적의 처음 나오는 곳 `place`·행동표 `tables`·드랍), 화면 `CodexView`. `data/`를 그대로 읽으므로 새 콘텐츠는 저절로 들어간다. 새 적 행동의 효과(op)에 글이 없으면 `TEXT.codex.fx`에 더한다 |
| `js/townart.js` | 마을 풍경 그림 (구현 61번): `TOWN_ART`(뒤 그림, 건물별 자리 `at`와 SVG), `townScene`. 시설을 더하면 여기에 그림과 자리도 더한다. 색과 움직임은 `style.css`의 `.tw-*` |
| `js/battlefx2.js` | 전투 연출 다듬기 (구현 62번): `BattleFx`에 붙는 조각·상태 아이콘·발동 이름·승리·빨리 감기. 새 특성·장비 효과가 어떤 때에 발동하면 엔진에서 `Trait.fire`/`GearFx.fire(st, 대원, "값 이름")`을 부른다 (화면이 그 이름을 찾아 띄운다) |
| `js/settings.js`, `js/tips.js`, `js/icons.js` | 설정 (구현 63번, 원정 중에는 [도감]·[처음 화면으로]도 있다): `Settings.get/set`(기기 저장 `darkdeck_settings`, CSS 값 `--fx` 속도·`--tz` 설명 창 글자), 저장 표시(`onRunSaved`) / 첫 전투 안내 `Tips` / 방 아이콘 `roomIcon`. 새 창에 `vh` 최대 높이를 쓰면 `/ var(--tz, 1)`로 나눈다 |
| `tools/sim/real.js` | 난이도 재기 (구현 64번): 진짜 게임 코드를 자동으로 플레이. `node tools/sim/real.js 240 1`(원정, 약 30초), 보스만·정수만 견주기는 파일 맨 위 설명. 실험은 `REAL_SET='GAME_ENEMIES.ashBride.hp=155'`. 옛 시뮬레이터(`town.js` 등)보다 이것을 기준으로 본다 |
| `tools/sim/essstat.js` | 정수 통계와 조합 견주기 (무작위 파티, 정한 묶음, 원정 시작 때 묶음 주기, `combo` = 정수마다 짝·장비·유물 묶음 `combos.js`). **정수 밸런스는 혼자가 아니라 `combo`의 "짝+장비·유물" 칸으로 판단한다 (사용자 결정)**. 사용법은 파일 맨 위, 결과는 `content/essence-stats.md` |
| `js/josa.js` | 조사 맞추기(이/가, 을/를 …). 이벤트 글과 `data/text.js`가 쓴다 |
| `data/economy.js` | 식량·골드: 시작 식량 18·최대 60, 시작 골드 0, 굶주림 피해 10 (구현 27번). 방랑 상인 `SHOP_CONFIG` (30번) |
| `data/rewards.js` | 전투 보상: 골드, 정수 후보 수·몬스터 정수 확률, 공용 후보 등급표, 제거 가능 전투 (구현 26번) |
| `data/game_temp.js` | 옛 프로토타입 보스 1·정수 5 (키 `temp...`). 나오지 않지만 옛 저장을 위해 남겼다 |
| `data/encounters.js`, `js/engine/monster.js` | 막별 적 조합표(1막·2막)·막 보정, 몬스터 규칙(패시브·조건 행동·되살리기, 2막 호위·피해 상한·광신·빈틈 노리기 등) (구현 18번~) |
| `data/game_enemies3.js`, `js/engine/frost.js` | 3막 적 데이터와 얼음 규칙 `Frost` (2026-12-24): 얼음 껍질·서리(언 카드 `c.ice`)·벼린 얼음, 빙결을 쓰는 적 |
| `data/game_enemies4.js`, `js/engine/host.js` | 4막 적 데이터와 규칙 `Host` (2026-12-24): 깃듦(`u.host` 남은 수, 변하면 `u.demon`과 행동표 `demonActs`)·순교·속삭임·사혈·향 연기·무거운 왕좌·빈집. |
| `data/game_equipment3.js`, `js/engine/gearfx3.js` | 3막 고유 장비와 특수효과 `GearFx3` (`gearfx.js`의 훅에서 부른다) |
| `data/game_essences3.js`, `js/engine/trait3.js` | 3막 정수와 그 카드, 특성 규칙 `Trait3` (`trait.js`의 훅에서 부른다) |
| `data/game_bosses3.js`, `js/engine/boss3.js` | 3막 보스 데이터와 규칙: `Colossus`(얼어붙은 거신의 부위 `u.parts`·고른 부위 `u.aim`), `Lake`(거울 호수의 여인의 비치는 카드 `u.lake`), `Pact`(서리 계약자의 거래 `u.pact`) |
| `data/game_bosses4.js`, `js/engine/boss4.js` | 4막 보스 데이터와 규칙 (2026-12-24): `Crown`(왕의 대역의 왕관 `u.crown`, 적마다 `x.crowned`), `Rite`(대관식의 사제의 의식 `u.rite`, 대원 상태 `vessel` 그릇), `Crowd`(한 몸이 된 군중, 떨어진 사람 `x.joinIn`). 이벤트 표시 `gimmick.crownStay`·`riteLate`·`crowdCut`을 받는다 |
| `data/game_essences4.js`, `js/engine/trait4.js` | 4막 정수 14종 (2026-12-24, `content/essences-list-11.md`): `Trait4`. 대원의 깃듦 `u.poss`·악마의 모습 `u.fiend`(적의 `u.host`·`u.demon`과 다르다), 얼굴 `u.wild`, 왕관 `u.regal`, 적에게 건 속삭임(`HOST_ALLY` 수치). 카드 효과 `hurry`·`flipMask`·`crownTo`·`hushAp`, 피해의 `essHits`·`ifSacK` |
| `data/game_equipment4.js`, `js/engine/gearfx4.js`, `js/engine/relic4.js` | 4막 고유 장비 15개와 특수효과 `GearFx4` (`gearfx.js`의 훅에서 부른다), 4막부터 나오는 유물 8개의 규칙 `Relic4`. 빈 왕좌의 늘어난 정수 칸은 대원의 `m.seat` (`Level.slots`가 더한다) |
| `data/game_bosses.js`, `js/engine/boss.js` | 보스 데이터(페이즈별 행동표, 기믹 수치, 막별 후보 `BOSS_POOL`)와 보스 규칙(큰 보스·페이즈·다중 행동·기절 내성·기믹 훅) (구현 21번~) |
| `data/game_essences.js`, `js/engine/trait.js` | 정수 데이터(특성·카드 목록, 몬스터 정수 키 = 몬스터 키)와 특성 규칙 (구현 20번~) |
| `js/engine/vow.js` | 서약 판정 (재의 신부와 서약의 정수가 함께 쓴다, 서약 종류는 `data/game_bosses.js` `GAME_VOWS`) (구현 24번~) |
| `data/game_status.js`, `data/keywords.js` | 상태 이상 데이터, 키워드 설명 |
| `data/game_rules.js` | **새 엔진** 기본 수치 (스탯 100/10/10/10, 행동력 최대 100·매 턴 +40, 손패 5·최대 10, 슬롯 4, 기본 카드). |
| `data/game_cards.js` | **새 엔진** 카드 데이터 (종류·비용·대상·효과 목록 `fx`) |
| `js/engine/` | **새 전투 엔진** (구현 2번~, 화면을 모름). `combat.js` = 덱 만들기·턴 시작/끝·카드 쓰기·대상·피해·방어막·승패 (구현 4번). `rng.js` 시드 고정 난수(상태가 숫자 하나라 저장 가능), `events.js` 이벤트 목록(엔진이 일어난 일을 적고 화면이 꺼내 연출로 재생), `state.js` 전투 상태·유닛·뽑기, `save.js` 저장 형식 v4(키 `darkdeck_run_v2`, 버전 바꾸기 표 `MIGRATE`). 파일마다 묶음 하나(`Rng`, `Events`, `BattleState`, `SaveData`)라 옛 코드와 이름이 겹치지 않는다 |
| `js/run.js`, `js/runrooms.js` | 런 진행 `Run`(파티, 탐색·방 만들기, 이동·식량, 전투 준비·뒤처리, 보상, 저장) / 전투가 아닌 방(야영지·보물방·방랑 상인, `runrooms.js`가 `Run`에 더한다) (화면을 직접 만지지 않음) |
| `data/essence_up.js`, `js/engine/essup.js` | 정수 강화 ①②③ 데이터(공용 42종)와 규칙 `EssUp`(강화 카드는 `id~단계` 새 카드, `base` = 원래 id) |
| (구현 45번) 이벤트 전용 정수 | `data/game_essences.js` 끝(`event: true`, `ESSENCE_GROUPS.event`), 카드는 `data/game_cards.js` 끝, 강화는 `data/essence_up.js` |
| (구현 46번) 시리즈 | `data/events.js`의 `EVENT_SERIES`와 이벤트의 `series`, 진행은 `RunEvent.series/nextSeries`(런의 `run.ev.series`), 보장 방은 `Run.mapSeries`(방의 `series`) |
| `js/engine/limit.js` | 턴 제한 (잿바람): `GAME_RULES.turnLimit`의 턴이 지나면 아군 턴 시작마다 최대 체력 피해. 화면 표시는 `Limit.info` |
| `data/terrain.js`, `js/engine/terrain.js` | 지형 (구현 59번): 설정 `TERRAIN_CONFIG`(붙는 방·개수·테마 55%·함께 안 붙는 짝)과 효과 10개 `GAME_TERRAIN`, 규칙 `Terrain`(추첨 `roll`, 전투 안 효과: 진흙 비용·귀곡성·시취·어두움·돌연변이). 방의 `terrain` 목록은 `Run.addRoom`이 뽑고, 방을 끝낼 때 효과(식량·조각 방 순서·도굴 상자 `n.chest`·공동묘지 `n.grave`)는 `Run.resolve`·`Run.afterBattle` |
| `data/town.js`, `js/runtown.js`, `js/townview.js` | 마을 (구현 47번~): 시설 목록 `TOWN_CONFIG`·선술집 `TAVERN_CONFIG`, 규칙 `Run.arriveTown/leaveTown/board`·`Run.tavernOpen/hire/refreshTavern`·`Run.townShop/refreshShop`·`Run.smithUp/templeRemove/cureCurse`(런의 `run.town = { act }`, `run.tavern = { offers, refresh }`, `run.townShop`; 마을에서는 `Run.shop()`이 마을 상점이라 방랑 상인의 사기·팔기 함수와 화면 `showShop`을 함께 쓴다), 화면 `showTown/showBoard/showDepart/showTavern` |
| `data/events.js`, `js/runevent.js`, `js/engine/mark.js`, `js/eventview.js` | 이벤트 (구현 42번~): 설정 `EVENT_CONFIG`·각인 `MARK_DATA`·이벤트 `GAME_EVENTS`(데이터 형식은 파일 머리 주석), 진행 `RunEvent`(뽑기·선택·결과·이벤트 전투, 런의 `run.ev`·방의 `node.event`), 각인 `Mark`(대원 `m.marks`, 전투 효과), 화면 |
| `js/cardinfo.js` | 카드 설명 (화면 전용): 카드 글(계산된 수치)·대상 표기·설명 창 줄. 전투 화면과 정비 화면(정수 설명 창)이 함께 쓴다 |
| `data/relics.js`, `js/engine/relic.js`, `js/relicview.js` | 유물 (구현 39번~): 데이터 `GAME_RELICS`·`RELIC_CONFIG`(엘리트·보스 등급 확률, 모두 가지면 골드), 규칙 `Relic`(얻기·중복 없음, 전투 효과는 전투 규칙이 부른다), 런 `run.relics`, 화면(위쪽 바 유물 줄·목록 창·장의사의 집게) |
| `data/game_equipment.js`, `js/engine/gear.js`, `js/engine/gearfx.js`, `js/engine/gearfx2.js`, `js/gearview.js` | 장비 (구현 36~38번, 57번): 설정 `GEAR_CONFIG`(4칸·보유 30·강화 +15%·판매 20%·등급 가격·2막 보정·일반 전투 드랍·고유 장비 드랍)와 공용 장비 31·1막 고유 15·2막 고유 15 `GAME_EQUIPMENT`·`GEAR_GROUPS`, 규칙 `Gear`(착용·벗기·옮기기·팔기·버리기·강화·사망 시 보유 칸으로), 특수효과 `GearFx`(전투 규칙이 부른다, 2막 고유 장비는 `GearFx2`), 정비 화면의 [장비] 탭 |
| `data/level.js`, `js/engine/level.js` | 레벨과 혼불: 정수 칸, 비용, 얻는 양, 태우기, 원정대의 손패·행동력(`Level.party` → 전투의 `st.grow`), 옛 저장(`Level.fix`) |
| `js/engine/party.js`, `js/partyview.js`, `party.css`, `data/names.js` | 새 파티 규칙과 화면 (구현 9번~). 런에서는 지도·휴식의 [정비]로 연다 |
| `js/battlefx.js` | 새 전투 연출 (구현 8번~). 엔진 이벤트를 차례로 재생하고 끝나면 `BattleView.render()`. 화면 점검은 `BattleFx.instant = true`로 연출을 끈다 |
| `js/battleview.js`, `battle.css` | **새 전투 화면** (구현 5번~). 새 엔진 상태를 그리고 입력을 엔진에 넘긴다. 런의 모든 전투가 이 화면이다 (`#battle2`) |
| `data/text.js` | 화면 문구 (새 화면을 만들 때마다 여기에 모은다) |
| `data/game_dev.js` | 개발용 시험 전투 구성 (`DEV_SETUPS`) |
| `js/dev.js` | 개발자 메뉴 (주소 끝 `?dev=1`, `&seed=N`로 시드 고정). 새 기능의 확인용 명령은 `DEV.add(묶음, 이름, 함수)`로 추가한다. 일반 플레이에는 보이지 않음 |
| `js/roomview.js` | 전투가 아닌 방의 창: 야영지(쉬기·지나가기), 보물방(상자 열기·결과), 방랑 상인(정수·식량·정수 제거) (구현 29번~). 이벤트방은 `js/eventview.js` |
| `js/explain.js` | 눌러서 보는 설명 (2026-12-23): 공용 창 `Explain`. 카드 상세는 `CardInfo.lines`에서 표시와 본문에 링크를 달고 뜻은 누를 때만 보여 준다. `data-i="종류:값"`을 달면 눌린다 (terrain·relic·mark·gear·ess·note·vow·card·word), 고르는 버튼 옆은 `Explain.row`, 글 속 키워드는 저절로. 글은 `TEXT.explain`. 점검 `tests/screen_explain.js` |
| `js/result.js`, `js/mapview.js`, `js/main.js`, `js/keywords.js` | 화면 (전투 뒤 보상·정수 [카드 보기]·막 돌파·원정 끝과 원정 기록, 시작/탐색/야영지·굶주림, 화면 전환, 키워드 표시) |
| `.claude/skills/` | 프로젝트 전용 스킬: `phase-workflow`(단계 진행 절차), `content-design`(콘텐츠 설계 상의), `playtest-check`(테스트) |
| `tests/` | 개발용 테스트 (게임에 포함되지 않음). `node tests/run.js` = 규칙 테스트(`tests/rules/*.test.js`, Node만), `node tests/screen.js <사진 폴더>` = 폰 크기(360×640·600) 화면 점검(스크롤·오류·사진, 미리 설치된 Playwright). 새 규칙 파일은 `tests/lib.js`의 `RULE_FILES`에, 새 화면은 `tests/screens.js`의 `SCREENS`에 추가 (점검 흐름은 `tests/screen.js`) |
| `content/` | 콘텐츠 설계 문서(2-0단계). 인덱스 `content/README.md`부터 읽는다 |

- **설계 원칙**: 데이터(`data/`) / 규칙(`js/engine/`, `run.js`) / 화면을 분리한다. 나중에 고도(Godot)로 이식하기 위해서다. 카드·정수·적·수치는 코드에 직접 쓰지 않는다.
- 스크립트는 `<script>` 태그 순서대로 불러온다(모듈 방식 아님). 새 파일은 `index.html`에 순서에 맞게 추가한다.

## 4. 사용자와 일하는 방식 (응답 양식)
- 사용자는 **코딩 초보이고 폰으로만 작업**한다. 쉬운 한국어로 짧게 쓴다. 전문 용어는 풀어 쓴다.
- **단계를 시작하기 전에** 꼭 정해야 하는 것만 글로 알려 준다 (아래 "질문 양식"). 규칙이 모호하면 임의로 정하지 않는다.
- **결정된 규칙**은 바로 `GAME_DESIGN.md`에, **진행 상황**은 `PLAN.md` 체크박스와 "진행 기록"에 반영한다. 이 두 문서가 최신이 아니면 다음 세션이 헤맨다.
- **질문 양식(바뀜)**: **기본은 질문하지 않는다.** 사용자가 직접 정한다. 파일·단계마다 "꼭 정해야 하는 것(필수 결정 목록)"만 알려 주고(선택지·추천은 붙이지 않는다), 사용자가 정해 준 뒤 **빠진 것이나 충돌이 있을 때만** 짧게 묻는다. 선택지 설문(AskUserQuestion)은 쓰지 않는다.
- **작업 완료 보고 양식**: ① PR 링크 ② 만든 것(불릿) ③ **폰에서 확인하는 법**(번호 3~4줄) ④ 알아둘 점 ⑤ 다음 단계 예고
- **PR 본문 양식**: `## 내용` / `## 폰에서 확인하는 법` / 맨 끝에 시스템이 주는 attribution 줄
- 사용자가 "이상하다"고 보고하면 코드를 고치기 전에 **원인부터 확인**한다. 예: 아직 합치지 않은 PR 때문에 옛 버전을 보고 있을 수 있고, PC 브라우저는 캐시 때문에 옛 화면이 나올 수 있다(`Ctrl+Shift+R`).
- 사용자가 폰에서 PR을 합치는 법을 모를 수 있다: PR 링크 → 맨 아래 **Merge pull request** → **Confirm merge**.

## 5. 작업 절차 (한 단계마다)
- **자세한 절차는 프로젝트 스킬을 따른다**: `.claude/skills/phase-workflow/SKILL.md`(단계 진행·질문 양식·테스트·PR·보고), `.claude/skills/content-design/SKILL.md`(2-0단계 콘텐츠 설계 상의). 스킬이 자동으로 불러와지지 않으면 직접 열어 읽는다.
- 꼭 기억할 것(스킬이 없어도 지킨다):
  1. 시작 전에 이전 PR이 합쳐졌는지 확인한다(`git merge-base --is-ancestor origin/<브랜치> origin/main`). 합쳐졌으면 `git reset --hard origin/main`. **PR은 만든 뒤 Claude가 바로 합친다**(사용자 지시, `gh api -X PUT repos/eso1229/Prac/pulls/N/merge`). 합친 뒤 `git reset --hard origin/main`하고 브랜치에 push.
  2. 질문 먼저 → 구현 → 테스트(`node tests/run.js`, `node tests/screen.js`) → 문서 갱신 → 커밋·푸시 → PR(`gh api` REST, GitHub MCP는 폐지) → 바로 합치기.
  3. 세션이 정해 준 개발 브랜치에서만 작업한다. force push는 막혀 있다.
  4. 합친 뒤에 같은 브랜치에 올린 커밋은 main에 들어가지 않는다 → 새 PR이 필요하다.

## 6. 알려진 임시/미완 사항
[최종 개발 계획](PLAN4.md)에서 단계별 일정과 결정이 필요한 제안을 구분한다.

- `js/engine/guestbond.js`는 고유 대원 전용 정수의 파티 효과를 처리한다. 남은 횟수와 실은 전투 상태에서만 관리한다. 다른 대원이 발동해도 정수 주인의 능력치를 쓴다. 조합별 실제 승률은 미측정이다.
- 4단계는 `data/guests.js`에 대원·전용 수식어·정수·카드·사건을 함께 둔다. `run.ev.town`에서 다음 귀환 시 `run.tavern.offers`와 `run.town.guild`로 한 번만 넘긴다. 할인과 영입 기회의 체감 빈도는 직접 플레이로 확인한다.
- 3단계 대장간은 1·2·3·3회, 이번 귀환의 강화 순서에 따라 1·2·3배다. 봉인 상자는 2막 뒤부터 열쇠 3개로 귀환마다 한 번 연다. 4단계 할인은 골드 결제에 적용한다. 던전 상인 이용과 남는 열쇠는 직접 플레이 의견을 기다린다. 주문 제작은 보류했다.
- 2단계에서 5막의 세 조합은 보유 15건 중 교체 후 동시 보유 1건, 실제 사용 0건이다. 사용 순서와 비용을 더 확인한다. 교체로 섞을 때 닳은 기도서는 한 번 발동한다. 소형 덱의 반복 이득은 계속 확인한다.
- 이동은 1~2막 971전과 2인 처형인 비교 51쌍에서 점검했다. 당기기 사용은 131/308, 연계 유무에 따른 승리 차이는 한 판이다. 현 수치를 유지한다.
**아직 없는 것**
- 5막 유품 방, 숨은 보스, 두 결말까지 구현했다. 원정이 끝난 뒤의 성장 요소, 난이도 단계는 미구현.
- 탐색 제안 가운데 고르지 않은 것: B(단서), D(방 앞의 선택). A(어둠 속 지도)·C(뒤쫓는 것)·E(길 위의 일)는 끝났다.

**밸런스**
- **1명 공격에는 칸 규칙이 없다 (2026-12-23 사용자 결정)**: 적은 살아 있는 대원을 같은 확률로 노리고, 카드는 어느 칸의 적이든 고른다 (`GAME_DESIGN.md` 3장). 엔진의 enemy1·enemy12·enemyBack·allyFront·allyBack은 시험용 데이터에만 남았다. 새 카드·적은 enemyAny와 ally를 쓴다.
- 자동 플레이(`tools/sim/real.js`)로 처음부터 왕까지 10~18%다 (320판씩, `content/balance.md` 맨 끝). 2026-12-25 전수조사에서 2막 돌파가 46%로 낮게 나와 `TALK.md` 안건 3에서 논의한다. 사람이 해 보고 다시 맞춘다.
- `tests/autoplay.js`의 자동 플레이는 오류를 찾는 용도라 서툴다. 그 승률은 밸런스 기준이 아니다.

**알아둘 임시 자료**
- 조각 방 이벤트는 12개(+빚 독촉)라 한 원정에서 거의 되풀이되지 않는다. 늘릴 때는 `data/pieces2.js`에 쓰고 `PIECE_CONFIG.events`에 키를 더한다. 어느 장면에서든 값 없이 고를 길이 있어야 한다 (`tests/rules/piece2.test.js`가 본다).
- `data/game_temp.js`(옛 보스 1·정수 5)는 후보에 나오지 않는다. 옛 저장을 위해 남겼다.
- `data/game_dev.js`의 시험 카드·시험 장비 4개(`DEV_GEAR_KEYS`)·시험 전투와 `dev: true` 이벤트 3개는 개발자 메뉴와 테스트에서만 쓴다. 개발자 메뉴로 연 시험 전투는 원정 식량이 없어 식량 0이 붉게 보인다.
- 성가대장이 부른 성가대 망령은 소환체라 막 보정이 없다 (처음부터 있는 망령보다 약하다).
- 기록관의 "기록"은 턴을 끝낼 때 1장을 꼭 골라야 한다 (건너뛰기 없음).
- `js/battleview.js`(약 530줄)와 `js/engine/combat.js`(약 530줄)는 나눌 때가 됐다 (화면: 그리기 / 입력, 전투: 턴 진행 / 카드·대상).

**자주 찾는 규칙의 위치**
- 정해진 규칙은 `GAME_DESIGN.md`, 콘텐츠와 확률은 `content/*.md`가 기준이다. 미정 항목은 `GAME_DESIGN.md` 11장.
- 새 설명 글은 `content/world.md`의 "설명 글 규칙"을 따른다. 손패 카드 글이 넘치면 화면 점검(`cardFitCheck`)이 알려 준다.

## 7. 알아둘 기술 사항
- 체력은 전투 사이에 회복되지 않는다. 야영지에서 식량을 쓰고 30% 회복하고, 마을에 돌아오면 모두 회복한다. 쓰러진 대원은 영구 사망하고 정수도 사라진다. 장비는 보유 칸으로 돌아온다.
- 전투 중 새로고침하면 그 전투를 처음부터 다시 한다. 저장 이름은 `darkdeck_run_v2`이고 형식은 v4다 (`js/engine/save.js`, 바꾸면 버전을 올리고 `MIGRATE`에 더한다).
- 카드를 쓸 때 효과 앞에 일어나는 일은 `Combat.lay`에 넣는다. 카드 쓰기와 피해 미리보기가 함께 써서 숫자가 어긋나지 않는다 (`tests/rules/preview.test.js`).
- 누르는 단추는 보이는 크기가 작아도 눌리는 넓이를 30~40px 이상으로 둔다 (`::after`로 넓힌다).
- `hidden` 속성은 CSS `[hidden]{display:none !important}`로 보장한다 (`display:flex`와 충돌하지 않게).
