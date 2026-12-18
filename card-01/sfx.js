/**
 * Tactile paper-cut & festival sound effects for 3d-card-master.
 * Pure Web Audio API synthesis — zero external files, no background music.
 */

const swimDuration = 2.75;

// Render a short stereo clip once. A single source can then seek to the
// visible part of the glide when the first tap unlocks the audio device.
function makeWakes(audioCtx) {
  const rate = 24000;
  const buffer = audioCtx.createBuffer(2, rate * swimDuration, rate);
  const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
  const wake = new Float32Array(left.length);
  let seed = 1241;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

  // Air bubbles ring very briefly, rising in pitch as they reach the surface.
  function bubble(time, hz, level, decay) {
    const first = Math.round(time * rate);
    const length = Math.min(wake.length - first, Math.ceil(decay * rate * 6));
    const step = 2 * Math.PI * hz / rate;
    const damping = Math.exp(-1 / (decay * rate));
    let phase = 0, amp = 1;
    for (let k = 0; k < length; k++) {
      phase += step * (1 + .15 * (1 - amp));
      wake[first + k] += Math.sin(phase) * level * amp * Math.min(1, k / 28);
      amp *= damping;
    }
  }

  // Match the two staggered entrances and easing in heart.js.
  for (const start of [0, .115]) {
    wake.fill(0);
    for (let t = start; t < 2.25; t += .0008 + random() * .0045) {
      const size = random();
      const surge = .6 + .34 * Math.sin(17 * (t - start) + 4 * start);
      bubble(t, 475 + 3500 * (1 - size) ** 1.5, .112 * surge * random() ** 2, .0014 + size * .0038);
    }
    let low = 0, mid = 0, high = 0, body = 0;
    for (let i = Math.ceil(start * rate); i < wake.length; i++) {
      const t = i / rate - start;
      const glide = Math.max(0, 1 - t / (2.4 - start));
      const white = random() * 2 - 1;
      low += .046 * (white - low);
      mid += .22 * (white - mid);
      high += .54 * (white - high);
      body += .21 * (mid - low - body);
      const stroke = .73 + .19 * Math.sin(11 * t - t * t) + .08 * Math.sin(23 * t);
      const wash = body * .22 + (high - mid) * .029 + wake[i];
      const level = Math.min(1, t / .22, (swimDuration - i / rate) / .59);
      const sample = wash * level * stroke * (.54 + .7 * glide);
      const pan = (start ? 1 : -1) * (.12 + .55 * glide * glide);
      left[i] += sample * (.75 - pan * .5);
      right[i] += sample * (.75 + pan * .5);
    }
  }
  // One small drop at the meeting point, also used for the opening gesture.
  wake.fill(0);
  bubble(2.4, 595, .059, .011);
  for (let i = 2.4 * rate; i < wake.length; i++) {
    left[i] += wake[i];
    right[i] += wake[i];
  }
  return buffer;
}

export function createSfx(theme = 'wedding', toggleButton) {
  let ctx = null;
  let muted = false;
  let master;
  const key = 'wedding-cards:muted';
  try { muted = sessionStorage.getItem(key) === 'true'; } catch { /* storage optional */ }
  let lastWhoosh = 0;

  function ensureCtx(resume = true) {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        ctx = new AudioCtx({sampleRate:48000,latencyHint:'interactive'});
        master = ctx.createGain();
        master.connect(ctx.destination);
      } catch {
        ctx = null;
        return null;
      }
    }
    if (resume && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  let wakes, swim, request = 0;
  function stopSwim() {
    request++;
    if (!swim) return;
    const now = ctx.currentTime;
    swim.gain.gain.setTargetAtTime(0, now, .022);
    swim.source.stop(now + .12);
    swim = null;
  }

  function startSwim(elapsedSeconds = 0, dropOnly = false) {
    if (muted || elapsedSeconds >= swimDuration) return false;
    // Don't create a blocked context on load. Retry in the pointer/click
    // handler, using the current animation time rather than queuing sound.
    const nav = window.navigator;
    if (ctx?.state !== 'running' && nav?.userActivation?.hasBeenActive === false &&
        nav.getAutoplayPolicy?.('audiocontext') !== 'allowed') return false;
    const begun = performance.now();
    const audioCtx = ensureCtx(false);
    if (!audioCtx) return false;
    stopSwim();
    const id = request;
    function play() {
      if (id !== request || muted || audioCtx.state !== 'running') return false;
      const offset = Math.max(0, elapsedSeconds) + (performance.now() - begun) / 1000;
      if (offset >= swimDuration) return false;
      wakes ??= makeWakes(audioCtx);
      const source = audioCtx.createBufferSource(), gain = audioCtx.createGain();
      source.buffer = wakes;
      source.connect(gain);
      gain.connect(master);
      const now = audioCtx.currentTime;
      gain.gain.setValueAtTime(0, now);
      gain.gain.setTargetAtTime(1, now, .009);
      source.onended = () => {
        gain.disconnect();
        if (swim?.source === source) swim = null;
      };
      // Keep the tap's transient intact even on a slow device unlock.
      source.start(now, dropOnly ? elapsedSeconds : offset);
      swim = {source, gain};
      return true;
    }
    if (audioCtx.state === 'running') return play();
    audioCtx.resume().then(play, () => {});
    return true;
  }

  function makeNoiseBuffer(audioCtx, durationSec) {
    const length = Math.max(1, Math.floor(audioCtx.sampleRate * durationSec));
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Soft pink-ish paper texture noise
      last = (last + 0.08 * white) / 1.08;
      data[i] = last * 2.4 + white * 0.25;
    }
    return buffer;
  }

  function playNoiseBurst(audioCtx, { delay = 0, duration = 0.28, freq = 1400, q = 1.4, gainPeak = 0.14, sweepTo = null }) {
    const now = audioCtx.currentTime + delay;
    const src = audioCtx.createBufferSource();
    src.buffer = makeNoiseBuffer(audioCtx, duration);
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, now);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, now + duration);
    filter.Q.setValueAtTime(q, now);

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + duration * 0.18);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  function playTone(audioCtx, { delay = 0, freq = 880, endFreq = null, type = 'sine', duration = 0.7, gainPeak = 0.09 }) {
    const now = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  function playFestivalAccent(audioCtx) {
    switch (theme) {
      case 'wedding':
        // Warm golden chime shimmer
        playTone(audioCtx, { delay: 0.12, freq: 1174.66, type: 'sine', duration: 0.9, gainPeak: 0.07 });
        playTone(audioCtx, { delay: 0.20, freq: 1479.98, type: 'sine', duration: 1.0, gainPeak: 0.065 });
        playTone(audioCtx, { delay: 0.29, freq: 1760.0, type: 'triangle', duration: 1.1, gainPeak: 0.05 });
        break;
      case 'spring_wind':
        // Porcelain wind chime in spring breeze
        playTone(audioCtx, { delay: 0.11, freq: 1568, type: 'sine', duration: 0.75, gainPeak: 0.06 });
        playTone(audioCtx, { delay: 0.22, freq: 2093, type: 'sine', duration: 0.85, gainPeak: 0.05 });
        playTone(audioCtx, { delay: 0.34, freq: 1760, type: 'sine', duration: 0.9, gainPeak: 0.045 });
        break;
      case 'rain_eaves':
        // Clear raindrops pattering on eaves
        playTone(audioCtx, { delay: 0.13, freq: 1320, endFreq: 780, type: 'sine', duration: 0.14, gainPeak: 0.08 });
        playTone(audioCtx, { delay: 0.29, freq: 1680, endFreq: 960, type: 'sine', duration: 0.12, gainPeak: 0.065 });
        playTone(audioCtx, { delay: 0.43, freq: 1140, endFreq: 690, type: 'sine', duration: 0.15, gainPeak: 0.055 });
        break;
      case 'tea_bamboo':
        // Delicate porcelain teacup clink + bamboo breeze
        playNoiseBurst(audioCtx, { delay: 0.10, duration: 0.32, freq: 2400, sweepTo: 1200, q: 2.0, gainPeak: 0.06 });
        playTone(audioCtx, { delay: 0.18, freq: 2340, type: 'sine', duration: 0.45, gainPeak: 0.055 });
        playTone(audioCtx, { delay: 0.25, freq: 2960, type: 'sine', duration: 0.4, gainPeak: 0.035 });
        break;
      case 'dragon_boat':
        // Warm distant festival drum tap + water shimmer
        playTone(audioCtx, { delay: 0.12, freq: 148, endFreq: 74, type: 'sine', duration: 0.26, gainPeak: 0.14 });
        playTone(audioCtx, { delay: 0.28, freq: 132, endFreq: 68, type: 'sine', duration: 0.24, gainPeak: 0.10 });
        playNoiseBurst(audioCtx, { delay: 0.20, duration: 0.35, freq: 1100, sweepTo: 550, q: 1.5, gainPeak: 0.06 });
        break;
      case 'lotus_pond':
        // Water drop plop on lotus leaf
        playTone(audioCtx, { delay: 0.14, freq: 520, endFreq: 1240, type: 'sine', duration: 0.16, gainPeak: 0.09 });
        playTone(audioCtx, { delay: 0.31, freq: 660, endFreq: 1480, type: 'sine', duration: 0.14, gainPeak: 0.06 });
        break;
      case 'qixi_star':
        // Starlight crystalline sparkle
        [1760, 2217, 2637, 3136].forEach((f, idx) => {
          playTone(audioCtx, { delay: 0.10 + idx * 0.075, freq: f, type: 'sine', duration: 0.7, gainPeak: 0.045 });
        });
        break;
      case 'mid_autumn':
        // Resonant jade chime (玉磬)
        playTone(audioCtx, { delay: 0.12, freq: 987.77, type: 'sine', duration: 1.35, gainPeak: 0.075 });
        playTone(audioCtx, { delay: 0.125, freq: 1975.5, type: 'sine', duration: 0.85, gainPeak: 0.025 });
        break;
      case 'autumn_leaf':
        // Crisp dry autumn leaf rustle + soft bronze bell
        playNoiseBurst(audioCtx, { delay: 0.08, duration: 0.36, freq: 3100, sweepTo: 1500, q: 1.2, gainPeak: 0.085 });
        playTone(audioCtx, { delay: 0.20, freq: 880, type: 'triangle', duration: 0.95, gainPeak: 0.055 });
        break;
      case 'hearth_snow':
        // Cozy fireplace crackle pops
        playNoiseBurst(audioCtx, { delay: 0.10, duration: 0.06, freq: 3400, q: 3.0, gainPeak: 0.10 });
        playNoiseBurst(audioCtx, { delay: 0.21, duration: 0.05, freq: 2700, q: 2.5, gainPeak: 0.09 });
        playNoiseBurst(audioCtx, { delay: 0.31, duration: 0.07, freq: 3800, q: 3.2, gainPeak: 0.08 });
        playNoiseBurst(audioCtx, { delay: 0.15, duration: 0.35, freq: 420, q: 1.0, gainPeak: 0.07 });
        break;
      case 'winter_lantern':
        // Soft snow crunch + delicate lantern bell
        playNoiseBurst(audioCtx, { delay: 0.09, duration: 0.24, freq: 1900, sweepTo: 900, q: 1.6, gainPeak: 0.08 });
        playTone(audioCtx, { delay: 0.19, freq: 1318.5, type: 'sine', duration: 0.85, gainPeak: 0.06 });
        break;
      case 'christmas':
        // Crisp sleigh jingle-bell double shimmer
        [2637, 3136, 3520].forEach((f, idx) => {
          playTone(audioCtx, { delay: 0.11 + idx * 0.02, freq: f, type: 'triangle', duration: 0.32, gainPeak: 0.045 });
          playTone(audioCtx, { delay: 0.27 + idx * 0.02, freq: f * 1.04, type: 'triangle', duration: 0.38, gainPeak: 0.04 });
        });
        break;
      case 'spring_festival':
        // Joyful soft festive sparkle pops + celebratory chime
        playNoiseBurst(audioCtx, { delay: 0.11, duration: 0.08, freq: 1800, q: 1.1, gainPeak: 0.11 });
        playNoiseBurst(audioCtx, { delay: 0.20, duration: 0.08, freq: 2300, q: 1.2, gainPeak: 0.10 });
        playNoiseBurst(audioCtx, { delay: 0.28, duration: 0.10, freq: 1500, q: 1.0, gainPeak: 0.11 });
        playTone(audioCtx, { delay: 0.32, freq: 1046.5, type: 'sine', duration: 0.8, gainPeak: 0.065 });
        break;
      case 'lantern_festival':
        // Soft firework bloom whoosh + glowing sparkle
        playNoiseBurst(audioCtx, { delay: 0.08, duration: 0.25, freq: 650, sweepTo: 2400, q: 2.0, gainPeak: 0.08 });
        playNoiseBurst(audioCtx, { delay: 0.30, duration: 0.38, freq: 2200, sweepTo: 700, q: 1.1, gainPeak: 0.10 });
        playTone(audioCtx, { delay: 0.33, freq: 1568, type: 'sine', duration: 0.75, gainPeak: 0.05 });
        break;
      default:
        playTone(audioCtx, { delay: 0.14, freq: 1318.5, type: 'sine', duration: 0.8, gainPeak: 0.06 });
        break;
    }
  }

  function syncToggle() {
    if (!toggleButton) return;
    toggleButton.hidden = false;
    toggleButton.setAttribute('aria-pressed', String(muted));
    toggleButton.setAttribute('aria-label', muted ? '开启音效' : '静音音效');
    toggleButton.setAttribute('title', muted ? '开启音效' : '静音音效');
  }

  function setMuted(value) {
    muted = Boolean(value);
    if (muted) stopSwim();
    try { sessionStorage.setItem(key, String(muted)); } catch { /* private browsing */ }
    if (master) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, .012);
    syncToggle();
  }

  if (toggleButton) {
    syncToggle();
    toggleButton.addEventListener('click', () => {
      setMuted(!muted);
      if (!muted) {
        const audioCtx = ensureCtx();
        if (audioCtx) playTone(audioCtx, { freq: 1318.5, duration: 0.28, gainPeak: 0.05 });
      }
    });
  }

  return {
    isMuted: () => muted,
    setMuted, startSwim, stopSwim,
    playWaterDrop: () => startSwim(2.25, true),
    setTheme(value) { theme = value || 'wedding'; },
    turnPage() {
      // Open the audio device only for an explicit card interaction.
      if (ctx) this.playWhoosh(.48);
    },
    playOpen() {
      const audioCtx = ensureCtx();
      if (!audioCtx) return;
      // Thick cold-press cotton paper unfolding sound
      playNoiseBurst(audioCtx, { delay: 0, duration: 0.28, freq: 1150, sweepTo: 2400, q: 1.2, gainPeak: 0.14 });
      playNoiseBurst(audioCtx, { delay: 0.07, duration: 0.20, freq: 2800, sweepTo: 1600, q: 1.8, gainPeak: 0.07 });
      playFestivalAccent(audioCtx);
    },
    playSurprise() {
      const audioCtx = ensureCtx();
      if (!audioCtx) return;
      // Pure festival interactive accent when tapping the inside-left 3D pop-up ornament!
      playFestivalAccent(audioCtx);
    },
    playClose() {
      const audioCtx = ensureCtx();
      if (!audioCtx) return;
      // Soft cotton cardstock closing brush + muted paper tap
      playNoiseBurst(audioCtx, { delay: 0, duration: 0.22, freq: 1900, sweepTo: 750, q: 1.3, gainPeak: 0.12 });
      playTone(audioCtx, { delay: 0.14, freq: 155, endFreq: 85, type: 'sine', duration: 0.12, gainPeak: 0.08 });
    },
    playFinale() {
      const audioCtx = ensureCtx();
      if (!audioCtx) return;
      // Warm ascending pentatonic jade & golden lantern chord
      [1046.5, 1174.66, 1318.51, 1567.98, 1760.0].forEach((f, idx) => {
        playTone(audioCtx, { delay: 0.05 + idx * 0.085, freq: f, type: 'sine', duration: 1.25, gainPeak: 0.048 });
      });
      playNoiseBurst(audioCtx, { delay: 0.04, duration: 0.34, freq: 950, sweepTo: 2100, q: 1.8, gainPeak: 0.05 });
    },
    playWhoosh(speed = 1) {
      const nowMs = performance.now();
      if (nowMs - lastWhoosh < 420) return;
      const audioCtx = ensureCtx();
      if (!audioCtx) return;
      lastWhoosh = nowMs;
      const intensity = Math.min(1, Math.max(0.25, speed));
      playNoiseBurst(audioCtx, {
        delay: 0,
        duration: 0.16,
        freq: 900 + intensity * 700,
        sweepTo: 500,
        q: 1.8,
        gainPeak: 0.045 * intensity,
      });
    },
  };
}
