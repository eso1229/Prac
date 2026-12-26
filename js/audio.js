// U77. 브라우저가 허용하는 첫 조작에 한 번만 연다. 게임 진행은 음원 로딩을 기다리지 않는다.
const GameAudio = {
  local: location.protocol === "file:",
  ctx: null, track: "hearth", playing: null, pending: null, bank: null,
  voices: new Set(), last: new Map(), away: false,
  // cues.mp3에서 각 효과의 시작 시각(초). 한 칸은 잔향까지 1초다.
  cue: {card:0, cut:1, spell:2, guard:3, hit:4, fall:5, status:6, heal:7, equip:8, gain:9, coin:10, turn:11, button:12, cashier:13},

  level(key) {
    const n = Settings.get(key);
    return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) / 100 : 0;
  },
  unlock() {
    const a = GameAudio, Context = window.AudioContext || window.webkitAudioContext;
    if (document.hidden || a.away || Settings.get("muted")) return;
    if (a.local) {
      a.started = true;
      a.localMusic();
      return;
    }
    if (!Context) return;
    try {
      if (!a.ctx) {
        const c = new Context();
        const limiter = c.createDynamicsCompressor();
        limiter.threshold.value = -9;
        limiter.ratio.value = 12;
        limiter.knee.value = 6;
        limiter.connect(c.destination);
        a.music = c.createGain();
        a.effects = c.createGain();
        a.music.connect(limiter);
        a.effects.connect(limiter);
        a.ctx = c;
        a.apply();
      }
      if (a.ctx.state !== "running") a.ctx.resume().catch(() => {});
    } catch (_) { /* 소리를 지원하지 않아도 전투와 저장은 그대로 진행 */ }
  },
  // index.html을 파일로 직접 열면 fetch로 옆 파일을 읽지 못한다. 이때만 기본 재생기를 쓴다.
  localMusic() {
    const a = GameAudio;
    if (!a.started) return;
    if (a.playing && a.playing.name !== a.track) {
      a.playing.src.pause();
      a.playing = null;
    }
    if (Settings.get("muted") || a.away || document.hidden || !a.level("music")) {
      a.playing?.src.pause();
      return;
    }
    if (!a.playing) a.playing = {name:a.track, src:new Audio("audio/" + a.track + ".mp3")};
    const src = a.playing.src;
    src.loop = true;
    src.volume = a.level("music") * .6;
    if (src.paused) src.play().catch(() => {});
  },
  localStop() {
    for (const v of GameAudio.voices) v.src.pause();
    GameAudio.voices.clear();
  },
  async load(name, signal) {
    const url = name === "cues" ? "audio/cues.mp3?v=2" : "audio/" + name + ".mp3";
    const res = await fetch(url, {signal});
    if (!res.ok) throw new Error(name);
    return GameAudio.ctx.decodeAudioData(await res.arrayBuffer());
  },
  apply() {
    const a = GameAudio, c = a.ctx;
    if (a.local) {
      a.localMusic();
      if (Settings.get("muted") || !a.level("effects")) a.localStop();
      return;
    }
    if (!c) return;
    const mute = Settings.get("muted");
    a.music.gain.setTargetAtTime(mute ? 0 : a.level("music") * .67, c.currentTime, .025);
    a.effects.gain.setTargetAtTime(mute ? 0 : a.level("effects") * .78, c.currentTime, .012);
    if (!mute && a.level("effects") && !a.bank && !a.loading) {
      a.loading = a.load("cues").then(buffer => { a.bank = buffer; }).catch(() => {}).finally(() => { a.loading = false; });
    }
    a.sync();
  },
  scene(screen) {
    const a = GameAudio;
    if (screen === "party2" || screen === "codex") return;
    const boss = screen === "battle2" && BattleView.st.enemies.some(u => Mon.data(u).boss);
    a.track = boss ? "boss" : screen === "town" || screen === "title" ? "hearth" : "act" + (run?.act || 1);
    a.sync();
  },
  async sync() {
    const a = GameAudio, c = a.ctx, name = a.track;
    if (a.local) return a.localMusic();
    if (!c) return;
    // 해독이 늦은 이전 막의 곡이 새 곡을 덮지 않게 한다.
    if (a.pending && a.pending.name !== name) {
      a.pending.request.abort();
      a.pending = null;
    }
    if (a.playing && a.playing.name !== name) {
      const old = a.playing;
      old.gain.gain.setTargetAtTime(0, c.currentTime, .15);
      old.src.stop(c.currentTime + .85);
      a.playing = null;
    }
    if (a.playing || a.pending || Settings.get("muted") || !a.level("music")) return;
    const job = a.pending = {name, request:new AbortController()};
    try {
      const buffer = await a.load(name, job.request.signal);
      if (a.pending !== job || Settings.get("muted") || !a.level("music")) return;
      const src = c.createBufferSource(), gain = c.createGain();
      src.buffer = buffer;
      src.loop = true;
      src.connect(gain);
      gain.connect(a.music);
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(1, c.currentTime, .38);
      src.start();
      a.playing = {name, src, gain};
    } catch (_) { /* 로딩이 취소되거나 실패하면 다음 화면에서 다시 시도한다. */ }
    finally { if (a.pending === job) a.pending = null; }
  },
  // 버튼 안의 그림을 눌러도 한 번만. 같은 입력에서 장착·구매 등이 성공하면 그 소리가 우선이다.
  button(e) {
    const a = GameAudio, btn = e.target.closest?.("button, [role=button]");
    if (!e.isTrusted || !btn || btn.matches(":disabled, [aria-disabled=true], .volume-btn")) return;
    const time = performance.now();
    const play = () => {
      if (a.pendingClick !== e) return;
      a.pendingClick = null;
      if (!e.defaultPrevented && performance.now() - time < 200) a.fx("button");
    };
    a.pendingClick = e;
    // 화면을 바꾸거나 전파를 멈추는 버튼도 처리한 뒤 확인한다. 첫 입력만 음원 해독을 기다린다.
    setTimeout(() => a.loading ? a.loading.then(play) : play(), 0);
  },
  fx(key) {
    GameAudio.pendingClick = null;
    const a = GameAudio, c = a.ctx;
    if (document.hidden || a.away || Settings.get("muted") || !a.level("effects")) return;
    if (a.local ? !a.started : !a.bank || c.state !== "running") return;
    const now = a.local ? performance.now() / 1000 : c.currentTime;
    // 동시 광역 피해는 한 번만. 연타와 잔향도 세 겹까지만 허용한다.
    if (now - (a.last.get(key) ?? -1) < .12) return;
    // 짧은 버튼음은 뒤의 무음 구간까지 자리를 차지하지 않는다.
    const duration = key === "button" ? .11 : key === "equip" ? .52 : .96;
    if (a.local) {
      if (a.voices.size >= 3) return;
      const offset = a.cue[key], voice = {src:new Audio("audio/cues.mp3")}, src = voice.src;
      const stop = () => { src.pause(); a.voices.delete(voice); };
      src.volume = a.level("effects") * .6 / Math.sqrt(a.voices.size + 1);
      src.currentTime = offset;
      src.onplaying = () => setTimeout(stop, duration * 1000);
      src.onended = stop;
      a.voices.add(voice);
      a.last.set(key, now);
      src.play().catch(stop);
      return;
    }
    if (a.voices.size >= 3) {
      const oldest = a.voices.values().next().value;
      oldest.gain.gain.setTargetAtTime(0, now, .008);
      oldest.src.stop(now + .04);
      a.voices.delete(oldest);
    }
    const src = c.createBufferSource(), gain = c.createGain(), voice = {src, gain};
    src.buffer = a.bank;
    src.connect(gain);
    gain.connect(a.effects);
    gain.gain.value = 1 / Math.sqrt(a.voices.size + 1);
    src.onended = () => a.voices.delete(voice);
    src.start(now, a.cue[key], duration);
    a.last.set(key, now);
    a.voices.add(voice);
  },
  battle(e) {
    const fx = GameAudio.fx;
    switch (e.type) {
      case "play": return fx("card");
      case "damage":
        if (!e.hp && e.blocked) return fx("guard");
        if (e.hp) fx(e.kind === "mag" ? "spell" : e.kind === "phys" ? "cut" : "hit");
        if (e.hp && BattleState.unitById(BattleView.st, e.unit)?.side === "ally") fx("hit");
        break;
      case "shield": case "guard": return fx("guard");
      case "death": return fx("fall");
      case "heal": case "revive": return fx("heal");
      case "status": if (!e.tick && e.value > (e.from || 0)) fx("status"); break;
      case "turn": if (e.side === "enemy") fx("turn"); break;
    }
  },
  visibility() {
    const a = GameAudio;
    a.pendingClick = null;
    if (a.local) {
      if (document.hidden || a.away) a.localStop();
      return a.localMusic();
    }
    if (!a.ctx) return;
    if (document.hidden || a.away) {
      for (const v of a.voices) v.src.stop();
      a.voices.clear();
      a.last.clear();
      a.ctx.suspend().catch(() => {});
    } else a.unlock();
  }
};
for (const type of ["pointerup", "keydown", "click"]) window.addEventListener(type, GameAudio.unlock, true);
document.addEventListener("click", GameAudio.button, true);
document.addEventListener("visibilitychange", GameAudio.visibility);
window.addEventListener("pagehide", () => { GameAudio.away = true; GameAudio.visibility(); });
window.addEventListener("pageshow", () => { GameAudio.away = false; GameAudio.visibility(); });
