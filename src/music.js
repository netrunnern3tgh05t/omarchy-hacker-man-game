// ---------------------------------------------------------------- music: procedural synthwave with arcade blips
// A minor, 100 BPM, Am-F-C-G. Layers follow the game: hidden = muffled pads and bass;
// spotted = filter opens and the arpeggio comes in; lockdown = double-time drums and a detuned
// alarm lead; during an EMP everything slows and drops in pitch. N toggles the music.
const MUSIC = (() => {
  let ctx = null, master, padF, bassF, arpBus, verbIn, nextT = 0, step = 0;
  let on = saved.get('music', true), mode = 'title', slow = 0;
  const SPB = 60 / 100 / 4;                                   // one 16th note
  const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
  const LEVELS = {
    title: { pad: 0.9, bass: 0.8, arp: 0.55, drums: 0.6, chip: 0.5, alarm: 0, cut: 1500 },
    cut: { pad: 0.8, bass: 0.35, arp: 0, drums: 0, chip: 0, alarm: 0, cut: 650 },
    hidden: { pad: 0.75, bass: 1, arp: 0, drums: 0.5, chip: 0.25, alarm: 0, cut: 700 },
    spotted: { pad: 1, bass: 1, arp: 1, drums: 1, chip: 0.5, alarm: 0, cut: 2600 },
    lockdown: { pad: 1, bass: 1, arp: 1, drums: 1.1, chip: 0.7, alarm: 1, cut: 4200 },
  };
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  function init() {
    ctx = _audio;
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    const verb = ctx.createConvolver(), len = Math.floor(ctx.sampleRate * 2.2), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    verb.buffer = ir;
    const vg = ctx.createGain(); vg.gain.value = 0.32;
    verb.connect(vg).connect(master);
    verbIn = verb;
    padF = ctx.createBiquadFilter(); padF.type = 'lowpass'; padF.frequency.value = 800; padF.Q.value = 3;
    padF.connect(master); padF.connect(verbIn);
    bassF = ctx.createBiquadFilter(); bassF.type = 'lowpass'; bassF.frequency.value = 500; bassF.Q.value = 6; bassF.connect(master);
    arpBus = ctx.createGain(); arpBus.connect(master);
    const delay = ctx.createDelay(1), fb = ctx.createGain(), wet = ctx.createGain();
    delay.delayTime.value = SPB * 3; fb.gain.value = 0.38; wet.gain.value = 0.45;
    arpBus.connect(delay); delay.connect(fb).connect(delay); delay.connect(wet).connect(master); wet.connect(verbIn);
  }
  function voice(type, freq, t, dur, vol, dest, { attack = 0.005, detune = 0 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq; o.detune.value = detune - slow * 500;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function noiseHit(t, dur, vol, type, freq, dest) {
    const n = Math.ceil(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(dest); s.start(t);
  }
  function play(st, t) {
    const L = LEVELS[mode], bar = Math.floor(st / 16), s = st % 16, chord = CHORDS[bar % 4], root = chord[0];
    const dur = SPB * (1 + slow * 0.35);
    if (s === 0 && L.pad) for (const m of [...chord, root - 12]) for (const dt of [-9, 9]) voice('sawtooth', hz(m), t, dur * 16, 0.05 * L.pad, padF, { attack: 0.35, detune: dt });
    if (s % 2 === 0 && L.bass) voice('sawtooth', hz(root - 24 + (s % 8 === 6 ? 12 : 0)), t, dur * 1.7, 0.22 * L.bass, bassF);
    if (L.arp) { const k = [0, 1, 2, 3, 2, 1, 0, 2][s % 8], m = chord[k % 3] + (k === 3 ? 12 : 0) + 12; voice('square', hz(m), t, dur * 0.9, 0.05 * L.arp, arpBus); }
    if (L.drums) {
      const four = mode === 'lockdown';
      if (s === 0 || s === 8 || (four && (s === 4 || s === 12)) || (s === 10 && bar % 2)) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
        g.gain.setValueAtTime(0.55 * L.drums, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        o.connect(g).connect(master); o.start(t); o.stop(t + 0.25);
      }
      if (s === 4 || s === 12) { noiseHit(t, 0.16, 0.22 * L.drums, 'bandpass', 1700, master); noiseHit(t, 0.16, 0.18 * L.drums, 'bandpass', 1700, verbIn); }
      if (four ? true : s % 2 === 0) noiseHit(t, 0.03, (s % 4 === 2 ? 0.08 : 0.05) * L.drums, 'highpass', 7500, master);
    }
    if (L.chip && bar % 2 === 1 && s >= 12) voice('square', hz(chord[(s - 12) % 3] + 24), t, dur * 0.6, 0.035 * L.chip, master);
    if (L.alarm && (s === 0 || s === 8)) for (const dt of [-25, 25]) voice('sawtooth', hz(s === 0 ? 76 : 74), t, dur * 7.5, 0.04, padF, { attack: 0.02, detune: dt });
  }
  function tick() {
    if (!_audio || _audio.state !== 'running') return;
    if (!ctx) { init(); nextT = ctx.currentTime + 0.1; }
    // what the game is doing now
    if (state === 'playing') {
      if (G.phase === 'cut') mode = 'cut';
      else if (G.lockdown) mode = 'lockdown';
      else if (G.seen || G.trace > 35) mode = 'spotted';
      else mode = 'hidden';
    } else if (state !== 'paused') mode = 'title';
    slow = state === 'playing' && G.empUntil > G.time ? 1 : 0;
    const audible = on && !_muted && state !== 'paused';
    const now = ctx.currentTime;
    master.gain.setTargetAtTime(audible ? 0.085 : 0, now, 0.15);
    padF.frequency.setTargetAtTime(LEVELS[mode].cut * (slow ? 0.5 : 1), now, 0.4);
    bassF.frequency.setTargetAtTime(mode === 'cut' ? 300 : 520, now, 0.3);
    if (nextT < now - 0.3) nextT = now + 0.05;
    while (nextT < now + 0.15) {
      if (audible) play(step, nextT);
      nextT += SPB * (slow ? 1.35 : 1);
      step++;
    }
  }
  function toggle() { on = !on; persist('music', on); }
  return { tick, toggle, get on() { return on; } };
})();

