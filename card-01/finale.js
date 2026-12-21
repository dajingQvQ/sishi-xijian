// Independent Finale Chapter: 14 glowing watercolor Kongming sky lanterns
// carrying the 14 seasonal seals, rising through warm porcelain-starlight air.

const { min, max, sin, cos, PI, exp, hypot } = Math;
const TAU = PI * 2;
const clamp = x => min(1, max(0, x));

const SEALS = [
  ['囍', '新婚大喜 · 佳偶天成'],
  ['春', '立春 · 桃之夭夭'],
  ['花', '花朝 · 灼灼其华'],
  ['檐', '清明 · 细雨屋檐'],
  ['茶', '立夏 · 绿荫清茶'],
  ['安', '端午 · 艾香安康'],
  ['莲', '盛夏 · 荷风十里'],
  ['星', '七夕 · 鹊桥星河'],
  ['月', '中秋 · 婵娟静好'],
  ['秋', '秋分 · 丹桂飘香'],
  ['暖', '小雪 · 围炉暖粥'],
  ['灯', '冬至 · 岁寒灯火'],
  ['福', '春节 · 爆竹新禧'],
  ['圆', '元宵 · 满城灯火'],
];

export function createFinale(root, reduced, { onBack, onRestart, onSelect, sfx, ids }) {
  if (!root) return { open() {}, close() {}, isOpen: () => false, setOpened() {}, dispose() {} };
  const cardIds = ids?.length === SEALS.length
    ? ids
    : SEALS.map((_, i) => 'card-' + String(i + 1).padStart(2, '0'));
  const sky = document.createElement('canvas');
  sky.className = 'finale-sky';
  sky.setAttribute('aria-hidden', 'true');
  const ctx = sky.getContext?.('2d', { alpha: true });
  const sealsBox = root.querySelector('#finale-seals');
  const progressEl = root.querySelector('#finale-progress');
  const completeEl = root.querySelector('#finale-complete');
  const backBtn = root.querySelector('#finale-back');
  const restartBtn = root.querySelector('#finale-restart');
  const sealButtons = [];
  const openedSet = new Set();

  if (sealsBox && !sealsBox.children.length) {
    SEALS.forEach(([ch, title], idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'seal-gem';
      btn.dataset.index = String(idx);
      btn.dataset.card = cardIds[idx];
      btn.title = title;
      btn.setAttribute('aria-label', '前往 ' + title);
      btn.textContent = ch;
      btn.addEventListener('click', () => {
        sfx?.playJade?.(idx, true);
        close();
        onSelect?.(idx);
      });
      sealButtons.push(btn);
      sealsBox.append(btn);
    });
  }

  function setOpened(cards) {
    openedSet.clear();
    if (cards) {
      for (const id of cards) if (cardIds.includes(id)) openedSet.add(id);
    }
    const count = openedSet.size;
    const allDone = count >= SEALS.length;
    sealButtons.forEach((btn, idx) => {
      const lit = openedSet.has(cardIds[idx]);
      btn.classList.toggle('opened', lit);
      const [, title] = SEALS[idx];
      btn.setAttribute('aria-label', (lit ? '已启封 · ' : '前往 ') + title);
    });
    root.classList.toggle('all-opened', allDone);
    if (progressEl) {
      progressEl.textContent = allDone
        ? '拾肆时节 · 悉数启封'
        : `已启封 ${count} / ${SEALS.length} 笺 · 轻触吉印可直达对应时节`;
    }
    if (completeEl) completeEl.hidden = !allDone;
  }

  let active = false, raf = 0, last = -1, elapsed = 0, width = 1, height = 1, dpr = 1;
  const pointer = { x: -999, y: -999, vx: 0, vy: 0, active: false };

  const lanterns = SEALS.map(([ch], i) => {
    const lane = (i + 0.5) / SEALS.length;
    const depth = i % 3 === 0 ? 1.0 : i % 3 === 1 ? 0.76 : 0.56;
    return {
      ch,
      xBase: 0.07 + lane * 0.86,
      y: ((i * 0.6180339) % 1),
      depth,
      speed: (0.022 + (i % 5) * 0.0045) * (0.7 + 0.45 * depth),
      phase: i * 1.93,
      swayAmp: 14 + (i % 4) * 6,
      pushX: 0,
      pushY: 0,
    };
  });

  const motes = Array.from({ length: 56 }, (_, i) => ({
    x: ((i * 0.381966) % 1),
    y: ((i * 0.7311) % 1),
    r: 1.1 + (i % 5) * 0.65,
    speed: 0.015 + (i % 7) * 0.004,
    phase: i * 2.39996,
    star: i % 4 === 0,
  }));

  function resize() {
    if (!ctx || !active) return;
    width = max(1, root.clientWidth || 800);
    height = max(1, root.clientHeight || 600);
    dpr = min(window.devicePixelRatio || 1, 2.2);
    sky.width = Math.round(width * dpr);
    sky.height = Math.round(height * dpr);
  }

  function drawStar(x, y, r, alpha) {
    if (alpha < 0.02) return;
    ctx.save();
    ctx.globalAlpha = clamp(alpha);
    ctx.fillStyle = '#fff9de';
    ctx.strokeStyle = '#d99c48';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(x, y - r * 1.25);
    ctx.quadraticCurveTo(x + r * 0.1, y - r * 0.1, x + r, y);
    ctx.quadraticCurveTo(x + r * 0.1, y + r * 0.1, x, y + r * 1.25);
    ctx.quadraticCurveTo(x - r * 0.1, y + r * 0.1, x - r, y);
    ctx.quadraticCurveTo(x - r * 0.1, y - r * 0.1, x, y - r * 1.25);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawLantern(item, t, idx) {
    const lit = openedSet.has(cardIds[idx]);
    const ClearZoneX = Math.abs(item.xBase - 0.5) < 0.24;
    const scale = (width < 640 ? 0.78 : 1.06) * item.depth * (ClearZoneX ? 0.84 : 1.08);
    const w = 44 * scale;
    const h = 58 * scale;
    const sway = sin(t * 1.15 + item.phase) * item.swayAmp * item.depth;
    const x = item.xBase * width + sway + item.pushX;
    const y = item.y * (height + 140) - 70 + item.pushY;
    const edgeFade = clamp(min((y + 65) / 95, (height + 65 - y) / 95));
    const centerDim = ClearZoneX && y > height * 0.18 && y < height * 0.82 ? 0.42 : 0.88;
    const alpha = edgeFade * centerDim * (0.58 + 0.38 * item.depth);
    if (alpha < 0.03) return;

    const flicker = (lit ? 0.94 : 0.86) + 0.12 * sin(t * 4.6 + item.phase * 1.7);
    const tilt = sin(t * 1.15 + item.phase + 0.5) * 0.075 + clamp(item.pushX * 0.0025 - 0.0001, -0.18, 0.18);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);

    // Outer warm candle aura (extra luminous when its chapter has been unsealed)
    const auraBoost = lit ? 1.24 : 0.92;
    const aura = ctx.createRadialGradient(0, h * 0.08, 2, 0, h * 0.04, h * (lit ? 1.48 : 1.32));
    aura.addColorStop(0, `rgba(255, 232, 168, ${min(0.62, 0.42 * alpha * flicker * auraBoost).toFixed(3)})`);
    aura.addColorStop(0.45, `rgba(246, 172, 108, ${min(0.32, 0.18 * alpha * auraBoost).toFixed(3)})`);
    aura.addColorStop(1, 'rgba(246, 172, 108, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, h * 0.04, h * 1.35, 0, TAU);
    ctx.fill();

    // Watercolor Kongming lantern silhouette
    ctx.globalAlpha = alpha;
    const bodyGrad = ctx.createLinearGradient(0, -h * 0.52, 0, h * 0.48);
    bodyGrad.addColorStop(0, '#f4956e');
    bodyGrad.addColorStop(0.42, '#f9be84');
    bodyGrad.addColorStop(0.82, '#ffe6ad');
    bodyGrad.addColorStop(1, '#f3a469');

    ctx.beginPath();
    ctx.moveTo(0, -h * 0.52);
    ctx.bezierCurveTo(w * 0.44, -h * 0.50, w * 0.58, -h * 0.24, w * 0.48, h * 0.14);
    ctx.quadraticCurveTo(w * 0.38, h * 0.42, w * 0.25, h * 0.46);
    ctx.quadraticCurveTo(0, h * 0.51, -w * 0.25, h * 0.46);
    ctx.quadraticCurveTo(-w * 0.38, h * 0.42, -w * 0.48, h * 0.14);
    ctx.bezierCurveTo(-w * 0.58, -h * 0.24, -w * 0.44, -h * 0.50, 0, -h * 0.52);
    ctx.closePath();
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    // Inner candle core glow
    const core = ctx.createRadialGradient(0, h * 0.26, 1, 0, h * 0.10, w * 0.52);
    core.addColorStop(0, `rgba(255, 252, 232, ${(0.95 * flicker).toFixed(3)})`);
    core.addColorStop(0.5, `rgba(255, 224, 152, ${(0.52 * flicker).toFixed(3)})`);
    core.addColorStop(1, 'rgba(255, 186, 110, 0)');
    ctx.fillStyle = core;
    ctx.fill();

    // Spun-gold ribs & rim
    ctx.strokeStyle = 'rgba(212, 152, 74, 0.72)';
    ctx.lineWidth = max(0.8, 1.15 * scale);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-w * 0.20, -h * 0.48);
    ctx.quadraticCurveTo(-w * 0.26, 0, -w * 0.15, h * 0.46);
    ctx.moveTo(w * 0.20, -h * 0.48);
    ctx.quadraticCurveTo(w * 0.26, 0, w * 0.15, h * 0.46);
    ctx.strokeStyle = 'rgba(255, 240, 196, 0.52)';
    ctx.lineWidth = max(0.6, 0.85 * scale);
    ctx.stroke();

    // Glowing bottom rim & tiny flame droplet
    ctx.beginPath();
    ctx.ellipse(0, h * 0.45, w * 0.24, h * 0.045, 0, 0, TAU);
    ctx.strokeStyle = '#d69240';
    ctx.lineWidth = max(0.8, 1.1 * scale);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, h * 0.39, max(1.8, 2.8 * scale * flicker), 0, TAU);
    ctx.fillStyle = '#fffdf0';
    ctx.fill();

    // Delicate vermilion-gold seal glyph on lantern face
    ctx.fillStyle = 'rgba(154, 42, 34, 0.76)';
    ctx.font = `600 ${Math.round(max(11, 15 * scale))}px "Songti SC", "Noto Serif SC", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.ch, 0, -h * 0.03);

    ctx.restore();
  }

  function render(now) {
    raf = 0;
    if (!active || !ctx) return;
    const dt = last < 0 ? 0.016 : min(0.05, max(0, (now - last) * 0.001));
    last = now;
    const still = reduced.matches;
    if (!still) elapsed += dt;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // Drifting golden stardust & embers
    for (const m of motes) {
      if (!still) {
        m.y -= m.speed * dt;
        if (m.y < -0.04) m.y = 1.04;
      }
      const mx = m.x * width + sin(elapsed * 0.9 + m.phase) * 16;
      const my = m.y * height;
      const pulse = 0.32 + 0.58 * (0.5 + 0.5 * sin(elapsed * 2.1 + m.phase));
      if (m.star) drawStar(mx, my, m.r * 2.1, pulse * 0.85);
      else {
        ctx.globalAlpha = pulse * 0.72;
        ctx.fillStyle = '#dfa34e';
        ctx.beginPath();
        ctx.arc(mx, my, m.r, 0, TAU);
        ctx.fill();
      }
    }

    // Update & paint the 14 seasonal lanterns back-to-front
    for (let idx = 0; idx < lanterns.length; idx++) {
      const item = lanterns[idx];
      if (!still) {
        item.y -= item.speed * dt;
        if (item.y < -0.12) item.y = 1.12;
        if (pointer.active) {
          const lx = item.xBase * width + item.pushX;
          const ly = item.y * (height + 140) - 70 + item.pushY;
          const dist = hypot(lx - pointer.x, ly - pointer.y);
          if (dist < 170) {
            const force = (1 - dist / 170) * dt * 0.45;
            item.pushX = clamp(item.pushX + pointer.vx * force, -48, 48);
            item.pushY = clamp(item.pushY + pointer.vy * force * 0.5, -24, 24);
          }
        }
        item.pushX *= exp(-dt * 2.2);
        item.pushY *= exp(-dt * 2.2);
      }
      drawLantern(item, elapsed, idx);
    }
    ctx.globalAlpha = 1;
    if (!still && !document.hidden) raf = requestAnimationFrame(render);
  }

  function movePointer(e) {
    if (!active || reduced.matches) return;
    const rect = root.getBoundingClientRect();
    const nx = e.clientX - rect.left;
    const ny = e.clientY - rect.top;
    if (pointer.active) {
      pointer.vx = clamp((nx - pointer.x) * 14, -420, 420);
      pointer.vy = clamp((ny - pointer.y) * 14, -320, 320);
    }
    pointer.x = nx;
    pointer.y = ny;
    pointer.active = true;
  }

  function clearPointer() {
    pointer.active = false;
    pointer.vx = pointer.vy = 0;
  }

  function onVisibility() {
    if (!active) return;
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else if (!raf) {
      last = -1;
      raf = requestAnimationFrame(render);
    }
  }

  function open() {
    if (active) return;
    active = true;
    root.hidden = false;
    if (ctx && !sky.parentElement) root.prepend(sky);
    last = -1;
    resize();
    sfx?.playFinale?.();
    if (ctx) {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(render);
    }
    restartBtn?.focus?.({ preventScroll: true });
  }

  function close() {
    if (!active) return;
    active = false;
    cancelAnimationFrame(raf);
    raf = 0;
    clearPointer();
    root.hidden = true;
  }

  backBtn?.addEventListener('click', () => {
    close();
    onBack?.();
  });
  restartBtn?.addEventListener('click', () => {
    close();
    onRestart?.();
  });
  root.addEventListener('pointermove', movePointer, { passive: true });
  root.addEventListener('pointerleave', clearPointer);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', onVisibility);

  return {
    open,
    close,
    setOpened,
    isOpen: () => active,
    dispose() {
      close();
      root.removeEventListener('pointermove', movePointer);
      root.removeEventListener('pointerleave', clearPointer);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      sky.width = sky.height = 1;
      sky.remove?.();
    },
  };
}
