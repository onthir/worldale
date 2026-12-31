// Original music and sound effects, made live with the Web Audio API. There are no audio files.
{
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  const BEAT = 60 / 108, BAR = BEAT * 4;
  // One entry per bar: the bass note, the chord, and the tune in eighth notes (0 is a rest).
  const F = [41, [65, 69, 72]], C = [36, [64, 67, 72]], Dm = [38, [65, 69, 74]], Bb = [34, [65, 70, 74]], Gm = [43, [67, 70, 74]], Am = [45, [64, 69, 72]];
  const SONG = [
    [F, [77, 0, 81, 0, 84, 0, 81, 79]], [Am, [76, 0, 79, 81, 0, 79, 76, 0]], [Bb, [74, 0, 77, 0, 82, 81, 77, 0]], [C, [79, 0, 0, 76, 79, 0, 0, 0]],
    [F, [81, 0, 84, 0, 86, 84, 0, 81]], [Dm, [77, 0, 81, 0, 79, 77, 74, 0]], [Gm, [70, 74, 77, 0, 79, 0, 77, 74]], [C, [76, 0, 79, 0, 72, 0, 0, 0]],
    [Bb, [0, 77, 0, 82, 0, 81, 79, 0]], [C, [0, 76, 0, 79, 0, 84, 82, 0]], [Am, [81, 0, 0, 79, 76, 0, 72, 0]], [Dm, [74, 0, 77, 81, 0, 0, 77, 0]],
    [Gm, [79, 0, 82, 0, 81, 0, 79, 77]], [C, [76, 77, 79, 0, 82, 0, 79, 0]], [F, [81, 0, 77, 0, 72, 0, 77, 0]], [C, [0, 0, 0, 0, 72, 74, 76, 0]],
  ];
  const noises = new WeakMap();
  function noise(ctx) {
    if (!noises.has(ctx)) {
      const b = ctx.createBuffer(1, ctx.sampleRate / 5, ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      noises.set(ctx, b);
    }
    return noises.get(ctx);
  }
  function tone(ctx, out, { type = 'sine', f, to, t, d, v, attack = 0.005 }) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + d + 0.02);
  }
  function mallet(ctx, out, m, t, v) {
    tone(ctx, out, { f: hz(m), t, d: 0.7, v });
    tone(ctx, out, { f: hz(m) * 4, t, d: 0.12, v: v * 0.35 });
  }
  function shaker(ctx, out, t, v) {
    const s = ctx.createBufferSource(), h = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise(ctx);
    h.type = 'highpass'; h.frequency.value = 6500;
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    s.connect(h).connect(g).connect(out);
    s.start(t); s.stop(t + 0.1);
  }
  // Full band on the home page. During a game the tune comes and goes, so it is easier to think.
  function bar(ctx, out, n, t, full) {
    const [[bass, chord], tune] = SONG[n % SONG.length], round = Math.floor(n / SONG.length), sings = full || Math.floor(n / 8) % 3 === 1;
    for (const [b, d] of [[0, 1.3], [1.5, 0.4], [2, 1.3]]) tone(ctx, out, { type: 'triangle', f: hz(bass + (b === 1.5 ? 12 : 0)), t: t + b * BEAT, d: d * BEAT, v: 0.3, attack: 0.012 });
    for (const b of full ? [0.5, 1.5, 2.5, 3, 3.5] : [0.5, 1.5, 2.5, 3.5]) chord.forEach((m, i) => tone(ctx, out, { type: 'triangle', f: hz(m), t: t + b * BEAT + i * 0.012, d: 0.26, v: 0.055 }));
    if (sings) tune.forEach((m, i) => { if (m) mallet(ctx, out, m, t + i * BEAT / 2, i % 2 ? 0.13 : 0.17); });
    if (sings && round % 2) tune.forEach((m, i) => { if (m && i % 4 === 0) mallet(ctx, out, m - 5 - (m - 5 - chord[0]) % 12, t + i * BEAT / 2, 0.06); });
    if (full) {
      for (let i = 0; i < 8; i++) shaker(ctx, out, t + i * BEAT / 2, i % 2 ? 0.05 : 0.025);
      for (const b of [0, 2]) tone(ctx, out, { f: 120, to: 45, t: t + b * BEAT, d: 0.16, v: 0.35 });
    }
  }
  const EFFECTS = {
    good: (c, o, t) => [77, 81, 84].forEach((m, i) => mallet(c, o, m, t + i * 0.07, 0.3)),
    bad: (c, o, t) => [[220, 165, 0], [175, 123, 0.13]].forEach(([f, to, w]) => tone(c, o, { type: 'triangle', f, to, t: t + w, d: 0.18, v: 0.32 })),
    tap: (c, o, t) => tone(c, o, { f: 620, to: 880, t, d: 0.07, v: 0.16 }),
    start: (c, o, t) => [65, 69, 72, 77].forEach((m, i) => mallet(c, o, m, t + i * 0.09, 0.28)),
    win: (c, o, t) => [[72, 0], [77, 0.13], [81, 0.26], [84, 0.39], [81, 0.55], [84, 0.68], [89, 0.81]].forEach(([m, w]) => { mallet(c, o, m, t + w, 0.3); tone(c, o, { type: 'triangle', f: hz(m - 12), t: t + w, d: 0.4, v: 0.12 }); }),
  };

  let ctx, music, effects, timer, next = 0, at = 0, full = true;
  function wake() {
    if (!ctx) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      ctx = new Audio();
      const limit = ctx.createDynamicsCompressor();
      limit.connect(ctx.destination);
      music = ctx.createGain(); effects = ctx.createGain();
      music.connect(limit); effects.connect(limit);
    }
    if (ctx.state === 'suspended' && !document.hidden) ctx.resume().catch(() => {});
    levels(); run();
  }
  const levels = () => {
    if (!ctx) return;
    music.gain.setTargetAtTime(Settings.get('music') ? (Settings.get('musicVolume') / 100) ** 2 * 1.4 : 0, ctx.currentTime, 0.08);
    effects.gain.setTargetAtTime(Settings.get('sounds') ? (Settings.get('soundVolume') / 100) ** 2 * 1.4 : 0, ctx.currentTime, 0.02);
  };
  function run() {
    clearInterval(timer);
    timer = 0;
    if (!ctx || !Settings.get('music') || document.hidden) return;
    at = Math.max(at, ctx.currentTime + 0.1);
    const plan = () => {
      if (ctx.state !== 'running') return;
      if (at < ctx.currentTime) at = ctx.currentTime + 0.05;
      while (at < ctx.currentTime + 1.2) { bar(ctx, music, next++, at, full); at += BAR; }
    };
    plan();
    timer = setInterval(plan, 300);
  }
  // Browsers only allow sound after the first tap or key press.
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, wake, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) { run(); ctx.suspend().catch(() => {}); } else ctx.resume().then(run).catch(() => {});
  });
  Settings.on(k => { if (k === 'music') run(); levels(); });
  window.Sound = {
    play(name) { if (ctx && ctx.state === 'running' && Settings.get('sounds')) EFFECTS[name](ctx, effects, ctx.currentTime + 0.01); },
    home(on) { full = on; },
    get playing() { return !!timer && ctx.state === 'running'; },
    bar, BAR, bars: SONG.length, // also used to test the music without a speaker
  };
}
