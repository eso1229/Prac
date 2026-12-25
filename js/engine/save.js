// 저장 형식 v4 (v3 탐색도 → v4 지도 조각): 런 상태를 글자(JSON)로 바꾸고 되돌린다. 실제로 기기에 쓰는 일(localStorage)은 화면 쪽이 한다.
// 저장은 방 사이와 마을에서만 한다 (GAME_DESIGN.md). 전투 중 상태는 저장하지 않는다.
const SaveData = {
  VERSION: 4,
  KEY: 'darkdeck_run_v2', // 기기 저장 이름 (옛 v1은 darkdeck_run_v1)
  BACKUP: 'darkdeck_run_v2_backup',
  // 옛 버전 → 새 버전 바꾸기. 키 = 바꾸기 전 버전. 형식이 바뀔 때마다 하나씩 추가한다
  MIGRATE: {
    // v2 갈래 지도 → v3 탐색: 지금 막과 막별 보스만 남기고 탐색도 0에서 다시 (들어가 있던 칸은 버린다, 보상 대기는 그대로)
    2: function (r) {
      const acts = (r.map && r.map.acts) || [], cur = r.current ? /^a(\d+)(boss)?/.exec(r.current) : null;
      const act = cur ? Math.min(Number(cur[1]) + (cur[2] ? 1 : 0), acts.length || 1) : 1;
      const out = Object.assign({}, r, { act: act, progress: 0, rooms: [], room: null, done: cur && !cur[2] ? 1 : 0, roomNo: 1, inNode: null,
        bosses: acts.map(function (a) { return a.boss && a.boss.key; }) });
      delete out.map; delete out.current; delete out.visited;
      return out;
    },
    // v3 탐색도 → v4 지도 조각: 지나온 만큼을 조각 4개로 옮긴다 (막 길이 240 기준)
    3: function (r) {
      const out = Object.assign({}, r, { pieces: Math.min(4, Math.floor((r.progress || 0) / 60)), pieceLast: null, keys: 0 });
      delete out.progress;
      return out;
    },
  },
  // 런 상태 → 글자
  write: function (run) {
    return JSON.stringify({ v: SaveData.VERSION, run: run });
  },
  // 글자 → 런 상태. 읽을 수 없거나 모르는 버전이면 null
  read: function (text) {
    let data;
    try { data = JSON.parse(text); } catch (e) { return null; }
    if (!data || typeof data.v !== 'number' || !data.run) return null;
    while (data.v < SaveData.VERSION) {
      const f = SaveData.MIGRATE[data.v];
      if (!f) return null; // 바꿀 방법이 없는 옛 저장 (v1 = 1차 프로토타입)
      data = { v: data.v + 1, run: f(data.run) };
    }
    if (data.v !== SaveData.VERSION) return null;
    return data.run;
  },
};
