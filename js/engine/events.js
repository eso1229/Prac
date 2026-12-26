// 이벤트 목록: 엔진에서 일어난 일을 순서대로 적는다. 화면은 이 목록을 꺼내 연출로 재생한다.
// 엔진은 연출을 기다리지 않는다. (content/ui.md 메모)
//
// 이벤트 종류 (자라날 목록):
//   battle_start {}                    전투 시작
//   shuffle {count}                    버림 더미를 섞어 덱으로
//   redraw {out, id, card, left}      손패 한 장 교체 (전후 카드 종류, 새 카드 번호, 남은 횟수)
//   draw {card, start}                 카드 1장 뽑음 (start = 턴 시작 뽑기)
//   trait_fx, gear_fx {unit, fx}       특성·장비 효과가 발동함 (fx = 데이터의 값 이름. 화면이 이름을 띄운다)
//   (4번 이후) turn, ap, play, damage, shield, heal, status, move, death, intent ...
const Events = {
  // 이벤트 하나를 기록한다. data의 내용이 이벤트에 그대로 붙는다
  emit: function (state, type, data) {
    const e = { type: type, seq: state.eventSeq++ };
    if (data) Object.keys(data).forEach(function (k) { e[k] = data[k]; });
    state.events.push(e);
    return e;
  },
  // 쌓인 이벤트를 꺼내고 비운다 (화면이 부른다)
  take: function (state) {
    const list = state.events;
    state.events = [];
    return list;
  },
};
