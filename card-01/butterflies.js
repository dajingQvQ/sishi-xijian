// Interactive paper-cut butterflies: silky free flight, tactile grab & drag
// with excited wing-flutter + iridescent fairy-dust trail, resuming smoothly
// right from the released coordinates with zero interference to the 3D stage.

const { sin, cos, exp, min, max, hypot, PI } = Math;
const clamp = (x, lo, hi) => min(hi, max(lo, x));

const DUST_COLORS = ['#f7c654', '#f2879f', '#5ed4be', '#79b8f8', '#be92ee', '#ffe89c'];

export function interactiveButterflies(flight, reduced, sfx) {
  if (!flight || typeof flight.querySelectorAll !== 'function') {
    return { pause() {}, dispose() {} };
  }
  const nodes = Array.from(flight.querySelectorAll('.butterfly'));
  if (!nodes.length) return { pause() {}, dispose() {} };

  const presets = [
    { rx: 0.13, ry: 0.37, phase: 0.5, scale: 1.0, freqX: 0.54, freqY: 0.46, ampX: 52, ampY: 46 },
    { rx: 0.85, ry: 0.33, phase: 2.6, scale: 0.88, freqX: 0.45, freqY: 0.52, ampX: 48, ampY: 44 },
    { rx: 0.80, ry: 0.58, phase: 4.7, scale: 0.72, freqX: 0.61, freqY: 0.49, ampX: 42, ampY: 38 },
  ];

  let W = max(320, window.innerWidth || 1280);
  let H = max(320, window.innerHeight || 800);
  let paused = true, disposed = false, raf = 0, last = -1, elapsed = 0;
  let dustCount = 0;
  const cursor = { x: -999, y: -999, active: false };
  const cleanups = [];

  function safeBounds() {
    const padX = W < 680 ? 28 : 48;
    const topSafe = W < 680 ? 84 : 112;
    const bottomSafe = max(topSafe + 120, H - (W < 680 ? 116 : 138));
    return { padX, topSafe, bottomSafe };
  }

  const flock = nodes.map((el, i) => {
    const p = presets[i % presets.length];
    const compact = W < 680;
    const x = (compact ? [0.11, 0.89, 0.87][i % 3] : p.rx) * W;
    const y = (compact ? [0.18, 0.21, 0.76][i % 3] : p.ry) * H;
    return {
      el,
      preset: p,
      x,
      y,
      homeX: x,
      homeY: y,
      vx: 0,
      vy: 0,
      rot: i === 0 ? 16 : -18,
      scale: 1,
      caught: null,
      releaseTimer: 0,
      dustClock: 0,
    };
  });

  function spawnDust(x, y, count = 1, burst = false) {
    if (reduced.matches || disposed || dustCount > 48) return;
    for (let i = 0; i < count; i++) {
      if (dustCount > 48) break;
      const mote = document.createElement('span');
      const isStar = burst ? i % 2 === 0 : Math.random() < 0.62;
      mote.className = isStar ? 'wing-dust star' : 'wing-dust';
      const angle = burst ? (i / max(1, count)) * PI * 2 + (Math.random() - 0.5) * 0.45 : Math.random() * PI * 2;
      const dist = burst ? 30 + Math.random() * 42 : 12 + Math.random() * 28;
      const dx = cos(angle) * dist;
      const dy = sin(angle) * dist + (burst ? -8 : 12);
      const size = isStar ? 8 + Math.random() * 6 : 4.5 + Math.random() * 4;
      mote.style.left = x + 'px';
      mote.style.top = y + 'px';
      mote.style.width = size + 'px';
      mote.style.height = size + 'px';
      mote.style.background = DUST_COLORS[(Math.random() * DUST_COLORS.length) | 0];
      flight.append(mote);
      dustCount++;
      const duration = burst ? 760 + Math.random() * 280 : 680 + Math.random() * 280;
      const anim = mote.animate?.(
        [
          { opacity: 0.95, transform: 'translate(-50%,-50%) scale(0.45) rotate(0deg)' },
          { opacity: 0.85, transform: `translate(calc(-50% + ${dx * 0.55}px),calc(-50% + ${dy * 0.55}px)) scale(1.12) rotate(90deg)`, offset: 0.45 },
          { opacity: 0, transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(0.2) rotate(170deg)` },
        ],
        { duration, easing: 'cubic-bezier(.16,.68,.24,1)', fill: 'forwards' }
      );
      const done = () => {
        mote.remove();
        dustCount = max(0, dustCount - 1);
      };
      if (anim) anim.onfinish = done;
      else setTimeout(done, duration);
    }
  }

  function applyTransform(b, jx = 0, jy = 0) {
    const tx = b.x + jx;
    const ty = b.y + jy;
    b.el.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) translate(-50%, -50%) rotate(${b.rot.toFixed(2)}deg) scale(${b.scale.toFixed(3)})`;
  }

  function release(b, e) {
    if (!b.caught || (e && e.pointerId !== b.caught.id)) return;
    const c = b.caught;
    b.caught = null;
    b.el.classList.remove('caught');
    b.el.classList.add('releasing');
    clearTimeout(b.releaseTimer);
    b.releaseTimer = setTimeout(() => b.el.classList.remove('releasing'), 680);

    const { padX, topSafe, bottomSafe } = safeBounds();
    // Anchor the butterfly's resumed meandering right where it was released!
    b.homeX = clamp(b.x, padX, W - padX);
    b.homeY = clamp(b.y, topSafe, bottomSafe);

    const stale = performance.now() - c.lastT > 95;
    b.vx = stale ? (Math.random() - 0.5) * 44 : clamp(c.throwVx * 0.24, -220, 220);
    b.vy = (stale ? -26 : clamp(c.throwVy * 0.24, -190, 190)) - 34;

    spawnDust(b.x, b.y, 9, true);
    sfx?.playButterflyRelease?.();
    wake();
  }

  for (const b of flock) {
    const onDown = e => {
      if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0) || paused || disposed) return;
      e.preventDefault();
      e.stopPropagation();
      try { b.el.setPointerCapture?.(e.pointerId); } catch {}
      clearTimeout(b.releaseTimer);
      b.el.classList.remove('releasing');
      b.el.classList.add('caught');
      const now = performance.now();
      b.caught = {
        id: e.pointerId,
        targetX: e.clientX,
        targetY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        lastT: now,
        throwVx: 0,
        throwVy: 0,
      };
      b.dustClock = 0;
      spawnDust(b.x, b.y, 7, true);
      sfx?.playButterflyCatch?.();
      wake();
    };
    const onMove = e => {
      if (!b.caught || e.pointerId !== b.caught.id) return;
      e.stopPropagation();
      const now = performance.now();
      const dt = max(0.004, (now - b.caught.lastT) / 1000);
      if (dt < 0.14) {
        b.caught.throwVx = 0.45 * b.caught.throwVx + 0.55 * ((e.clientX - b.caught.lastX) / dt);
        b.caught.throwVy = 0.45 * b.caught.throwVy + 0.55 * ((e.clientY - b.caught.lastY) / dt);
      } else {
        b.caught.throwVx = b.caught.throwVy = 0;
      }
      b.caught.targetX = clamp(e.clientX, 16, W - 16);
      b.caught.targetY = clamp(e.clientY, 16, H - 16);
      b.caught.lastX = e.clientX;
      b.caught.lastY = e.clientY;
      b.caught.lastT = now;
      if (reduced.matches) {
        b.x = b.caught.targetX;
        b.y = b.caught.targetY;
        applyTransform(b);
      }
    };
    const onEnd = e => release(b, e);
    b.el.addEventListener('pointerdown', onDown);
    b.el.addEventListener('pointermove', onMove);
    b.el.addEventListener('pointerup', onEnd);
    b.el.addEventListener('pointercancel', onEnd);
    b.el.addEventListener('lostpointercapture', onEnd);
    cleanups.push(() => {
      clearTimeout(b.releaseTimer);
      b.el.removeEventListener('pointerdown', onDown);
      b.el.removeEventListener('pointermove', onMove);
      b.el.removeEventListener('pointerup', onEnd);
      b.el.removeEventListener('pointercancel', onEnd);
      b.el.removeEventListener('lostpointercapture', onEnd);
    });
  }

  function onCursor(e) {
    if (paused || e.pointerType !== 'mouse') return;
    cursor.x = e.clientX;
    cursor.y = e.clientY;
    cursor.active = true;
  }
  function onLeave() { cursor.active = false; }
  function onResize() {
    const prevW = W, prevH = H;
    W = max(320, window.innerWidth || 1280);
    H = max(320, window.innerHeight || 800);
    const sx = W / prevW, sy = H / prevH;
    const { padX, topSafe, bottomSafe } = safeBounds();
    for (const b of flock) {
      b.x = clamp(b.x * sx, padX, W - padX);
      b.y = clamp(b.y * sy, topSafe, bottomSafe);
      b.homeX = clamp(b.homeX * sx, padX, W - padX);
      b.homeY = clamp(b.homeY * sy, topSafe, bottomSafe);
      applyTransform(b);
    }
  }

  function step(now) {
    raf = 0;
    if (disposed || paused || document.hidden) return;
    const dt = last < 0 ? 0.016 : min(0.05, max(0.001, (now - last) / 1000));
    last = now;
    elapsed += dt;
    const { padX, topSafe, bottomSafe } = safeBounds();
    const still = reduced.matches;
    let anyActive = !still;

    for (const b of flock) {
      const p = b.preset;
      if (b.caught) {
        anyActive = true;
        const follow = still ? 1 : 1 - exp(-dt * 28);
        const prevX = b.x, prevY = b.y;
        b.x += (b.caught.targetX - b.x) * follow;
        b.y += (b.caught.targetY - b.y) * follow;
        const moveDist = hypot(b.x - prevX, b.y - prevY);
        b.scale += (1.18 - b.scale) * (1 - exp(-dt * 14));
        const targetRot = clamp(b.caught.throwVx * 0.048, -34, 34) + sin(elapsed * 26 + p.phase) * 5.5;
        b.rot += (targetRot - b.rot) * (1 - exp(-dt * 18));
        // Subtle live wing-tremble while held + continuous iridescent fairy dust trail
        const jx = still ? 0 : sin(elapsed * 42 + p.phase) * 1.45;
        const jy = still ? 0 : cos(elapsed * 37 + p.phase) * 1.35;
        applyTransform(b, jx, jy);
        b.dustClock += dt * (1.2 + min(4.5, moveDist * 0.45));
        if (b.dustClock >= 0.052) {
          b.dustClock = 0;
          spawnDust(b.x, b.y, moveDist > 4 ? 2 : 1, false);
        }
        continue;
      }

      if (still) {
        b.scale = 1;
        applyTransform(b);
        continue;
      }

      // Organic airy wandering anchored smoothly around homeX/homeY (the last release spot!)
      const narrow = W < 680 ? 0.34 : 1;
      const targetX = clamp(
        b.homeX + sin(elapsed * p.freqX + p.phase) * p.ampX * narrow + cos(elapsed * 0.31 + p.phase * 1.6) * 22 * narrow,
        padX,
        W - padX
      );
      const targetY = clamp(
        b.homeY + cos(elapsed * p.freqY + p.phase * 1.2) * p.ampY * narrow + sin(elapsed * 0.72 + p.phase) * 16 * narrow,
        topSafe,
        bottomSafe
      );

      let ax = (targetX - b.x) * 1.65;
      let ay = (targetY - b.y) * 1.65;

      // Gentle air shimmer when desktop cursor passes nearby (light enough not to hinder catching)
      if (cursor.active) {
        const dx = b.x - cursor.x, dy = b.y - cursor.y;
        const d = hypot(dx, dy);
        if (d > 26 && d < 120) {
          const breeze = (1 - d / 120) * 14;
          ax += (dx / d) * breeze;
          ay += (dy / d) * breeze;
        }
      }

      const damp = exp(-dt * 2.15);
      b.vx = (b.vx + ax * dt) * damp;
      b.vy = (b.vy + ay * dt) * damp;
      const speed = hypot(b.vx, b.vy);
      if (speed > 260) {
        b.vx = (b.vx / speed) * 260;
        b.vy = (b.vy / speed) * 260;
      }
      b.x = clamp(b.x + b.vx * dt, 18, W - 18);
      b.y = clamp(b.y + b.vy * dt, 18, H - 18);

      b.scale += (1 - b.scale) * (1 - exp(-dt * 8));
      const targetRot = clamp(b.vx * 0.30, -32, 32) + sin(elapsed * 1.85 + p.phase) * 7.5;
      b.rot += (targetRot - b.rot) * (1 - exp(-dt * 6.5));
      applyTransform(b);
    }

    if (anyActive) raf = requestAnimationFrame(step);
  }

  function wake() {
    if (!raf && !disposed && !paused && !document.hidden) {
      last = -1;
      raf = requestAnimationFrame(step);
    }
  }

  function onVisibility() {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else wake();
  }

  document.addEventListener('pointermove', onCursor, { passive: true });
  document.addEventListener('pointerleave', onLeave);
  window.addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', onVisibility);

  // Place butterflies immediately so first paint after splash has exact coordinates.
  for (const b of flock) applyTransform(b);

  return {
    pause(state) {
      paused = Boolean(state);
      if (paused) {
        cancelAnimationFrame(raf);
        raf = 0;
        for (const b of flock) {
          if (b.caught) release(b);
        }
      } else {
        wake();
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      paused = true;
      cancelAnimationFrame(raf);
      raf = 0;
      for (const fn of cleanups) fn();
      document.removeEventListener('pointermove', onCursor);
      document.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
    },
  };
}
