/**
 * Tactile paper-cut & festival sound effects for 3d-card-master.
 * Pure Web Audio API synthesis — zero external files, no background music.
 */

const swimDuration = 2.75;

// Render a short stereo clip once. A single source can then seek to the
// visible part of the glide when the first tap unlocks the audio device.
let cachedWakesPcm = null;
function buildWakesPcm() {
  if (cachedWakesPcm) return cachedWakesPcm;
  const rate = 24000;
  const len = Math.round(rate * swimDuration);
  const left = new Float32Array(len), right = new Float32Array(len);
  const wake = new Float32Array(len);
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

  // Fast harmonic phasor guzheng pluck + jade overtone (<2ms total synthesis, zero mobile frame hitch).
  function pluck(time, hz, level, decay, pan = 0, bellMix = 0.22) {
    const first = Math.max(0, Math.round(time * rate));
    const length = Math.min(left.length - first, Math.ceil(decay * rate * 5.0));
    if (length <= 0) return;
    const lGain = .74 - pan * .46, rGain = .74 + pan * .46;
    const invAttack = 1 / Math.max(18, Math.round(.0032 * rate));
    const step = 2 * Math.PI * hz / rate;
    const cStep = Math.cos(step), sStep = Math.sin(step);
    const d1 = Math.exp(-1 / (decay * rate));
    const d2 = Math.exp(-1 / (decay * .48 * rate));
    const d3 = Math.exp(-1 / (decay * .26 * rate));
    const d4 = Math.exp(-1 / (decay * .12 * rate));
    const dBell = Math.exp(-1 / (decay * .38 * rate));
    let sn = 0, cs = 1;
    let e1 = 1, e2 = .46, e3 = .22, e4 = .14, eB = bellMix;
    for (let k = 0; k < length; k++) {
      const att = k * invAttack < 1 ? k * invAttack : 1;
      const sin2 = 2 * sn * cs;
      const cos2 = cs * cs - sn * sn;
      const sin3 = sin2 * cs + cos2 * sn;
      const sin4 = 2 * sin2 * cos2;
      const s = (sn * e1 + sin2 * (e2 + eB) + sin3 * e3 + sin4 * e4) * level * att;
      left[first + k] += s * lGain;
      right[first + k] += s * rGain;
      const nextSn = sn * cStep + cs * sStep;
      cs = cs * cStep - sn * sStep;
      sn = nextSn;
      e1 *= d1;
      e2 *= d1 * d2;
      e3 *= d1 * d3;
      e4 *= d1 * d4;
      eB *= d1 * dBell;
    }
  }

  // Gentle spring-water shimmer underneath the playful courtship duet.
  for (const start of [0, .125]) {
    wake.fill(0);
    for (let t = start; t < 2.22; t += .0016 + random() * .0065) {
      const size = random();
      const surge = .55 + .35 * Math.sin(15 * (t - start) + 4 * start);
      bubble(t, 520 + 3200 * (1 - size) ** 1.5, .058 * surge * random() ** 2, .0014 + size * .0035);
    }
    let low = 0, mid = 0, high = 0, body = 0;
    for (let i = Math.ceil(start * rate); i < wake.length; i++) {
      const t = i / rate - start;
      const glide = Math.max(0, 1 - t / (2.35 - start));
      const white = random() * 2 - 1;
      low += .046 * (white - low);
      mid += .22 * (white - mid);
      high += .54 * (white - high);
      body += .21 * (mid - low - body);
      const stroke = .72 + .20 * Math.sin(11 * t - t * t) + .08 * Math.sin(23 * t);
      const wash = body * .105 + (high - mid) * .014 + wake[i];
      const level = Math.min(1, t / .18, (swimDuration - i / rate) / .55);
      const sample = wash * level * stroke * (.48 + .62 * glide);
      const pan = (start ? 1 : -1) * (.16 + .56 * glide * glide);
      left[i] += sample * (.75 - pan * .5);
      right[i] += sample * (.75 + pan * .5);
    }
  }

  // Joyful D-major pentatonic guzheng & jade-bell wedding courtship melody:
  // 1) Left swan playful call (0.014s..0.28s, panned left)
  pluck(.014, 440.00, .036, .16, -.74, .18);
  pluck(.052, 587.33, .042, .20, -.64, .24);
  pluck(.165, 659.25, .036, .19, -.48, .22);
  pluck(.285, 739.99, .038, .22, -.34, .26);
  // 2) Right swan coy answer (0.43s..0.72s, panned right)
  pluck(.430, 739.99, .036, .19, .62, .24);
  pluck(.555, 880.00, .040, .21, .48, .28);
  pluck(.685, 987.77, .042, .24, .34, .34);
  // 3) Lively syncopated water-chase & swallow crossover duet (0.90s..1.56s)
  pluck(.900, 880.00, .035, .18, -.42, .25);
  pluck(1.035, 987.77, .037, .18, .42, .28);
  pluck(1.165, 1174.66, .041, .22, -.28, .36);
  pluck(1.310, 1318.51, .036, .20, .28, .36);
  pluck(1.435, 987.77, .033, .17, -.18, .25);
  pluck(1.545, 880.00, .035, .19, .18, .26);
  // 4) Ascending guzheng glissando (拂弦牵红线, 1.68s..2.08s)
  const gliss = [587.33, 659.25, 739.99, 880.00, 987.77, 1174.66, 1318.51];
  gliss.forEach((hz, idx) => {
    const p = idx / (gliss.length - 1);
    pluck(1.68 + idx * .056, hz, .028 + .012 * p, .19, (.5 - p) * .42, .30);
  });
  // 5) Auspicious heart-kiss drop & warm wedding bell chord (2.26s..2.64s, also used by playWaterDrop at 2.25s)
  wake.fill(0);
  bubble(2.265, 620, .046, .011);
  for (let i = Math.round(2.26 * rate); i < wake.length; i++) {
    left[i] += wake[i];
    right[i] += wake[i];
  }
  pluck(2.265, 587.33, .032, .16, -.12, .22);
  pluck(2.280, 880.00, .034, .16, .12, .28);
  pluck(2.300, 1174.66, .038, .15, 0, .42);
  pluck(2.325, 1479.98, .030, .14, 0, .48);

  // Clean raised-cosine tail fade before 2.70s and gentle RMS calibration.
  const fadeStart = Math.round(2.58 * rate), fadeEnd = Math.round(2.695 * rate);
  for (let i = fadeStart; i < left.length; i++) {
    const f = i >= fadeEnd ? 0 : .5 * (1 + Math.cos(Math.PI * (i - fadeStart) / (fadeEnd - fadeStart)));
    left[i] *= f;
    right[i] *= f;
  }
  let sumSq = 0;
  for (let i = 0; i < left.length; i++) sumSq += left[i] * left[i] + right[i] * right[i];
  const rms = Math.sqrt(sumSq / (2 * left.length));
  const scale = rms > 0 ? .0215 / rms : 1;
  for (let i = 0; i < left.length; i++) {
    left[i] = Math.tanh((left[i] * scale) / .175) * .175;
    right[i] = Math.tanh((right[i] * scale) / .175) * .175;
  }
  cachedWakesPcm = { rate, left, right };
  return cachedWakesPcm;
}

function makeWakes(audioCtx) {
  const { rate, left, right } = buildWakesPcm();
  const buffer = audioCtx.createBuffer(2, left.length, rate);
  buffer.getChannelData(0).set(left);
  buffer.getChannelData(1).set(right);
  return buffer;
}

let cachedSwimWavUrl = null;
function getSwimWavUrl() {
  if (cachedSwimWavUrl) return cachedSwimWavUrl;
  if (typeof Blob === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) return null;
  const { rate, left, right } = buildWakesPcm();
  const frames = left.length;
  const bytes = 44 + frames * 4;
  const buf = new ArrayBuffer(bytes);
  const view = new DataView(buf);
  const str = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); view.setUint32(4, bytes - 8, true); str(8, 'WAVE');
  str(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 2, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 4, true); view.setUint16(32, 4, true); view.setUint16(34, 16, true);
  str(36, 'data'); view.setUint32(40, frames * 4, true);
  let pos = 44;
  for (let i = 0; i < frames; i++) {
    const l = Math.max(-1, Math.min(1, left[i])) * 32767 | 0;
    const r = Math.max(-1, Math.min(1, right[i])) * 32767 | 0;
    view.setInt16(pos, l, true); view.setInt16(pos + 2, r, true);
    pos += 4;
  }
  cachedSwimWavUrl = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
  return cachedSwimWavUrl;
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

  let wakes, swim, swimEl = null, request = 0;

  function ensureSwimEl() {
    if (swimEl || typeof Audio === 'undefined') return swimEl;
    const url = getSwimWavUrl();
    if (!url) return null;
    try {
      const el = new Audio(url);
      el.preload = 'auto';
      el.playsInline = true;
      el.setAttribute?.('playsinline', '');
      el.setAttribute?.('webkit-playsinline', '');
      swimEl = el;
    } catch { swimEl = null; }
    return swimEl;
  }

  function stopSwim() {
    request++;
    if (swimEl) {
      try { swimEl.pause(); } catch {}
    }
    if (!swim) return;
    const now = ctx.currentTime;
    swim.gain.gain.setTargetAtTime(0, now, .022);
    swim.source.stop(now + .12);
    swim = null;
  }

  function startSwim(elapsedSeconds = 0, dropOnly = false, bypassGate = false) {
    if (muted || elapsedSeconds >= swimDuration) return false;
    // Don't create a blocked context on load. Retry in the pointer/click
    // handler, using the current animation time rather than queuing sound.
    const nav = window.navigator;
    if (!bypassGate && ctx?.state !== 'running' && nav?.userActivation?.hasBeenActive === false &&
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

  function startAutoplaySwim(elapsedSeconds = 0, onPlaying) {
    if (muted || elapsedSeconds >= swimDuration) return false;
    if (startSwim(elapsedSeconds)) return true;
    const begun = performance.now();
    let started = false;
    const markStarted = () => {
      if (started || muted) return;
      started = true;
      onPlaying?.();
    };
    const audioCtx = ensureCtx(false);
    const tryMediaAndCtx = () => {
      if (muted || started) return;
      const elapsed = Math.max(0, elapsedSeconds) + (performance.now() - begun) / 1000;
      if (elapsed >= swimDuration) return;
      // 1) Try native <audio> WAV Blob (WeChat 8.0.76+ Android XWeb & iOS WKWebView reliably auto-play <audio> inside WeixinJSBridge!)
      const el = ensureSwimEl();
      if (el && typeof el.play === 'function') {
        try {
          el.muted = false;
          el.volume = 1;
          if (Math.abs((el.currentTime || 0) - elapsed) > 0.08) el.currentTime = elapsed;
          const p = el.play();
          if (p && typeof p.then === 'function') {
            p.then(() => {
              if (muted) { try { el.pause(); } catch {} return; }
              markStarted();
            }, () => {});
          } else {
            markStarted();
          }
        } catch {}
      }
      // 2) Simultaneously unlock Web AudioContext for SFX & fallback playback if <audio> isn't available
      if (audioCtx) {
        audioCtx.resume?.().then(() => {
          if (muted || audioCtx.state !== 'running') return;
          if (!started && (!el || el.paused)) {
            const nowElapsed = Math.max(0, elapsedSeconds) + (performance.now() - begun) / 1000;
            if (nowElapsed < swimDuration && startSwim(nowElapsed, false, true)) markStarted();
          }
        }, () => {});
      }
    };
    tryMediaAndCtx();
    // WeChat 8.0.76+ (Android XWeb & iOS WKWebView) privileged media autoplay unlock
    if (typeof document !== 'undefined') {
      const wxUnlock = () => {
        if (window.WeixinJSBridge?.invoke) {
          window.WeixinJSBridge.invoke('getNetworkType', {}, tryMediaAndCtx);
        } else {
          tryMediaAndCtx();
        }
      };
      if (window.WeixinJSBridge) wxUnlock();
      else document.addEventListener?.('WeixinJSBridgeReady', wxUnlock, { once: true });
    }
    return false;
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
    setMuted, startSwim, startAutoplaySwim, stopSwim,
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
    playSeal() {
      const audioCtx = ensureCtx();
      if (!audioCtx) return;
      // Soft low-frequency vermilion stamp kiss on warm cotton paper
      playTone(audioCtx, { delay: 0, freq: 136, endFreq: 72, type: 'sine', duration: 0.14, gainPeak: 0.085 });
      playNoiseBurst(audioCtx, { delay: 0.008, duration: 0.075, freq: 620, sweepTo: 320, q: 1.4, gainPeak: 0.055 });
    },
    playJade(pitchOffset = 0, unlock = false) {
      if (muted || (!unlock && !ctx)) return;
      const audioCtx = ensureCtx();
      if (!audioCtx) return;
      // Restrained pentatonic jade-bead chime on thumbnail/seal step
      const notes = [1046.5, 1174.66, 1318.51, 1567.98, 1760.0];
      const base = notes[((pitchOffset % 5) + 5) % 5];
      playTone(audioCtx, { delay: 0, freq: base, type: 'sine', duration: 0.25, gainPeak: 0.032 });
      playTone(audioCtx, { delay: 0.006, freq: base * 2, type: 'sine', duration: 0.13, gainPeak: 0.011 });
    },
    playSplashTap(step = 0) {
      if (muted) return;
      const audioCtx = ensureCtx();
      if (!audioCtx?.createOscillator) return;
      // Joyful climbing pentatonic silk-pluck + silver bell when tapping the lake
      const scale = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66, 1318.51, 1479.98];
      const f = scale[((step % scale.length) + scale.length) % scale.length];
      playTone(audioCtx, { delay: 0, freq: f, type: 'triangle', duration: 0.42, gainPeak: 0.058 });
      playTone(audioCtx, { delay: 0.012, freq: f * 2, type: 'sine', duration: 0.30, gainPeak: 0.028 });
    },
    playHeartBloom() {
      if (muted || !ctx || ctx.state !== 'running') return;
      if (!ctx.createOscillator) return;
      // One gentle, serene lingering resonance when the heart forms — then peaceful silence (no nagging loop!)
      [587.33, 880.0, 1174.66, 1479.98].forEach((f, idx) => {
        playTone(ctx, { delay: idx * 0.065, freq: f, type: idx % 2 ? 'sine' : 'triangle', duration: 1.45, gainPeak: 0.036 });
      });
    },
    playWeddingOpen() {
      if (muted) return;
      const audioCtx = ensureCtx();
      if (!audioCtx?.createOscillator) return;
      // Celebratory Chinese wedding silk-harp & twin-jade cascade upon opening the album
      const cascade = [587.33, 739.99, 880.0, 987.77, 1174.66, 1479.98, 1760.0];
      cascade.forEach((f, idx) => {
        playTone(audioCtx, { delay: idx * 0.048, freq: f, type: 'triangle', duration: 0.78, gainPeak: 0.048 });
        if (idx >= 3) {
          playTone(audioCtx, { delay: idx * 0.048 + 0.015, freq: f * 2, type: 'sine', duration: 0.45, gainPeak: 0.020 });
        }
      });
      if (audioCtx.createBiquadFilter) {
        playNoiseBurst(audioCtx, { delay: 0.02, duration: 0.32, freq: 1250, sweepTo: 2600, q: 1.6, gainPeak: 0.055 });
      }
    },
    playButterflyCatch() {
      if (muted) return;
      const audioCtx = ensureCtx();
      if (!audioCtx?.createOscillator) return;
      // Feathery flutter + sparkling high jade shimmer when catching a butterfly
      playTone(audioCtx, { delay: 0, freq: 1318.51, endFreq: 1760.0, type: 'sine', duration: 0.20, gainPeak: 0.036 });
      playTone(audioCtx, { delay: 0.045, freq: 1975.53, type: 'sine', duration: 0.28, gainPeak: 0.024 });
      if (audioCtx.createBiquadFilter) {
        playNoiseBurst(audioCtx, { delay: 0, duration: 0.11, freq: 2400, sweepTo: 3600, q: 2.2, gainPeak: 0.028 });
      }
    },
    playButterflyRelease() {
      if (muted) return;
      const audioCtx = ensureCtx();
      if (!audioCtx?.createOscillator) return;
      // Light ascending airy chime when releasing a butterfly back into flight
      playTone(audioCtx, { delay: 0, freq: 1479.98, type: 'sine', duration: 0.24, gainPeak: 0.028 });
      playTone(audioCtx, { delay: 0.055, freq: 1760.0, type: 'sine', duration: 0.30, gainPeak: 0.022 });
      if (audioCtx.createBiquadFilter) {
        playNoiseBurst(audioCtx, { delay: 0, duration: 0.14, freq: 1900, sweepTo: 2900, q: 2.0, gainPeak: 0.026 });
      }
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
