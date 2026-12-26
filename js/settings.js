// 설정 (구현 63번, content/ui.md U69·U73): 기기에 저장한다 (원정 저장과 따로). 시작 화면·탐색·마을의 [설정]에서 연다
// U10(턴 종료 확인)·U44(진동)는 넣지 않기로 해서 설정에도 없다
const Settings = {
  KEY: "darkdeck_settings",
  // speed 연출 속도, shake 화면 흔들림, text 설명 창 글자 크기, tips 첫 전투 안내를 봤나
  data: { speed: 1, shake: true, text: 1, tips: false, music: 35, effects: 55, muted: false },
  // 화면에 나오는 순서와 고를 값
  ROWS: [["speed", [1, 2, 3]], ["shake", [true, false]], ["text", [1, 1.15, 1.3]]],

  load: function () {
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) Settings.data.speed = 2; // 모션 줄이기 기기는 처음부터 빠르게 (U73). 직접 고른 값이 있으면 그 값
    try {
      const old = localStorage.getItem("darkdeck_fx_speed"), d = JSON.parse(localStorage.getItem(Settings.KEY) || "{}"); // old: 63번 전의 속도 저장
      if (old) Settings.data.speed = old === "2" ? 2 : 1;
      Object.keys(Settings.data).forEach(function (k) { if (typeof d[k] === typeof Settings.data[k]) Settings.data[k] = d[k]; });
    } catch (e) { /* 저장소를 못 쓰거나 깨졌으면 기본값 */ }
    Settings.apply();
  },
  get: function (k) { return Settings.data[k]; },
  set: function (k, v) {
    Settings.data[k] = v;
    try { localStorage.setItem(Settings.KEY, JSON.stringify(Settings.data)); localStorage.removeItem("darkdeck_fx_speed"); } catch (e) { /* 이번에만 적용 */ }
    Settings.apply();
    if (["music", "effects", "muted"].includes(k)) {
      GameAudio.unlock();
      GameAudio.apply();
      if (k === "effects" && v) GameAudio.fx("card");
    }
  },
  // CSS가 쓰는 값: --fx = 연출 속도, --tz = 설명 창 글자 크기
  apply: function () {
    const s = document.documentElement.style;
    s.setProperty("--fx", Settings.data.speed);
    s.setProperty("--tz", Settings.data.text);
  },

  soundButton() {
    const T = TEXT.settings, muted = Settings.get("muted");
    return '<button class="volume-btn" aria-label="' + (muted ? T.muted : T.mute) + '">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 9h4l6-5v16l-6-5H2Z" fill="currentColor"/>' +
      '<path fill="none" stroke="currentColor" stroke-width="2" d="' +
      (muted ? "M15 9l6 6m0-6-6 6" : "M15 8q4 4 0 8M18 5q7 7 0 14") + '"/></svg></button>';
  },
  toggleMute() {
    Settings.set("muted", !Settings.get("muted"));
  },
  audioRows() {
    const T = TEXT.settings;
    return '<div class="volume-panel"><div>' + ["music", "effects"].map(k => {
      const n = Math.round(GameAudio.level(k)*100);
      return '<label><b>' + T[k] + '</b><input type="range" min="0" max="100" step="5" value="' + n +
        '" data-volume="' + k + '"><output>' + n + '%</output></label>';
    }).join("") + '</div>' + Settings.soundButton() + '</div>';
  },
  open: function () {
    const T = TEXT.settings, old = document.getElementById("settings-pop"), pop = old || document.createElement("div");
    const inRun = document.getElementById("title").hidden; // 탐색·마을에서 열었다: 도감과 처음 화면으로 가는 버튼 (원정은 저장되어 [이어하기]로 돌아온다)
    pop.id = "settings-pop";
    pop.innerHTML = '<div class="popup set-box"><h3>' + T.title + "</h3>" + Settings.audioRows() + Settings.ROWS.map(function (r) {
      return '<div class="set-row"><div><b>' + T[r[0]] + "</b>" + (T.note[r[0]] ? "<small>" + T.note[r[0]] + "</small>" : "") + '</div><div class="set-opts">' + r[1].map(function (v, i) {
        return '<button class="set-opt' + (Settings.get(r[0]) === v ? " on" : "") + '" data-k="' + r[0] + '" data-i="' + i + '">' + T.opts[r[0]][i] + "</button>";
      }).join("") + "</div></div>";
    }).join("") +
      '<div class="set-row"><div><b>' + T.tips + "</b><small>" + T.note.tips + '</small></div><div class="set-opts"><button class="set-opt" id="set-tips"' + (Settings.get("tips") ? "" : " disabled") + ">" + (Settings.get("tips") ? T.tipsAgain : T.tipsOn) + "</button></div></div>" +
      (inRun ? '<div class="set-opts set-go"><button class="set-opt" id="set-codex">' + TEXT.codex.title + '</button><button class="set-opt" id="set-title">' + T.toTitle + "</button></div>" : "") +
      '<button class="punequip" id="set-close">' + T.close + "</button></div>";
    if (!old) document.body.appendChild(pop);
    pop.querySelector(".volume-btn").onclick = () => { Settings.toggleMute(); Settings.open(); };
    pop.querySelectorAll("[data-volume]").forEach(input => {
      input.oninput = () => {
        input.nextElementSibling.textContent = input.value + "%";
        Settings.set(input.dataset.volume, +input.value);
      };
    });
    pop.onclick = function (ev) { if (ev.target === pop) pop.remove(); };
    pop.querySelectorAll(".set-opt[data-k]").forEach(function (b) {
      b.onclick = function () { const r = Settings.ROWS.find(function (x) { return x[0] === b.dataset.k; }); Settings.set(r[0], r[1][+b.dataset.i]); Settings.open(); };
    });
    document.getElementById("set-tips").onclick = function () { Settings.set("tips", false); Settings.open(); };
    document.getElementById("set-close").onclick = function () { pop.remove(); };
    if (inRun) {
      document.getElementById("set-codex").onclick = function () { pop.remove(); CodexView.open(); };
      document.getElementById("set-title").onclick = function () { pop.remove(); if (saveRun()) showTitle(); };
    }
  },
  // 탐색·마을 제목 옆의 작은 [설정] 버튼
  btnHtml: function () { return '<button class="set-btn">' + TEXT.settings.title + "</button>"; },
  bind: function (root) { const b = root.querySelector(".set-btn"); if (b) b.onclick = Settings.open; },
};
Settings.load();

// 저장 표시 (U68): 원정을 기기에 저장하면 탐색·마을 화면 구석에 잠깐 뜬다 (js/run.js의 saveRun이 부른다)
onRunSaveError = function () {
  const mark = document.getElementById("save-mark");
  if (mark) mark.remove();
  let b = document.getElementById("save-error");
  if (!b) {
    b = document.createElement("button");
    b.id = "save-error";
    b.setAttribute("role", "alert");
    document.body.appendChild(b);
  }
  b.textContent = run && !run.over ? TEXT.run.notSaved : TEXT.run.clearFailed;
  b.onclick = function () { saveRun(); };
};
onRunSaved = function (cleared) {
  const error = document.getElementById("save-error");
  if (error) error.remove();
  if (cleared) return;
  setTimeout(function () { // 저장 뒤에 화면이 바뀌므로, 바뀐 화면을 보고 정한다
    if (document.getElementById("save-error")) return;
    if (document.getElementById("map").hidden && document.getElementById("town").hidden) return;
    const old = document.getElementById("save-mark"), m = document.createElement("div");
    if (old) old.remove();
    m.id = "save-mark";
    m.textContent = TEXT.settings.saved;
    m.addEventListener("animationend", function () { m.remove(); });
    document.body.appendChild(m);
  }, 0);
};
