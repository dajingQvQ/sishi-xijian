/**
 * Upgraded luxury artisan paper textures for 3d-card-master:
 * Deep tactile cotton/xuan paper grain, organic paper fibers, gold-leaf flecks,
 * gilded inside-page frames, interactive left-page diorama backdrop, and custom right-page letter slip.
 */

import {border,path} from "./cuts.js?v=49";
const TEX_W = 940;
const TEX_H = 1316;

export const PAPER_TINT = "#f3ede3";
export const INSIDE_TINT = "#fbf8f2";
export const STUDIO_BG_HEX = "#f4efe6";
// Reuse the fibres and gold leaf across all interior sheets. The colour
// wash and the printed artwork still belong to the individual card.
const fibreCache = new Map();

function printMotif(ctx,source,x,y,w,h) {
  ctx.save();
  if(typeof ImageBitmap!=='undefined' && source instanceof ImageBitmap) {
    ctx.translate(x,y+h);
    ctx.scale(1,-1);
    x=y=0;
  }
  ctx.drawImage(source,x,y,w,h);
  ctx.restore();
}

function addLuxuryPaperGrain(ctx, width, height, baseColor, accentColor = "#c8a052", goldFlecks = true) {
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, width, height);

  // Subtle warm depth vignette (artisan rag paper feel, never flat A4)
  const grad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.45,
    width * 0.08,
    width * 0.5,
    height * 0.5,
    width * 0.88,
  );
  grad.addColorStop(0, "rgba(255,252,244,0.22)");
  grad.addColorStop(0.7, "rgba(180,158,132,0.06)");
  grad.addColorStop(1, "rgba(92,72,52,0.20)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const target = ctx;
  const cacheKey = width+'x'+height+':'+goldFlecks;
  const cached = fibreCache.get(cacheKey);
  if (cached) {
    target.drawImage(cached,0,0);
    return;
  }
  const layer = document.createElement('canvas');
  layer.width=width;
  layer.height=height;
  ctx = layer.getContext('2d');
  if (!ctx) return;
  let seed = 7331;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Multi-scale cotton fibers & cold-press pulp pits
  const dots = Math.round((16500 * width * height) / (TEX_W * TEX_H));
  for (let i = 0; i < dots; i += 1) {
    const x = rand() * width;
    const y = rand() * height;
    const r = 0.55 + rand() * 1.55;
    ctx.fillStyle =
      rand() > 0.46 ? "rgba(255,252,246,0.18)" : "rgba(86,68,50,0.052)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Delicate curved linen/xuan silk fibers embedded in paper
  const fibers = Math.round((420 * width * height) / (TEX_W * TEX_H));
  ctx.lineWidth = 1.1;
  for (let i = 0; i < fibers; i += 1) {
    const x = rand() * width;
    const y = rand() * height;
    const len = 8 + rand() * 26;
    const ang = rand() * Math.PI * 2;
    ctx.strokeStyle = rand() > 0.5 ? "rgba(255,252,244,0.18)" : "rgba(110,88,66,0.09)";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + Math.cos(ang + 0.5) * len * 0.5,
      y + Math.sin(ang + 0.5) * len * 0.5,
      x + Math.cos(ang) * len,
      y + Math.sin(ang) * len,
    );
    ctx.stroke();
  }

  // Scattered antique gold-leaf flecks (洒金宣纸)
  if (goldFlecks) {
    const flecks = Math.round((160 * width * height) / (TEX_W * TEX_H));
    for (let i = 0; i < flecks; i += 1) {
      const x = rand() * width;
      const y = rand() * height;
      const w = 1.6 + rand() * 4.5;
      const h = 1.2 + rand() * 3.6;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rand() * Math.PI);
      ctx.fillStyle = rand() > 0.35 ? "rgba(214, 174, 92, 0.36)" : "rgba(242, 214, 138, 0.42)";
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.restore();
    }
  }
  fibreCache.set(cacheKey,layer);
  target.drawImage(layer,0,0);
}

function drawInnerCornerOrnaments(ctx, w, h, pad, strokeColor) {
  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2;
  ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
  ctx.lineWidth = 1;
  ctx.strokeRect(pad + 10, pad + 10, w - (pad + 10) * 2, h - (pad + 10) * 2);

  const arm = 36;
  const corners = [
    [pad + 16, pad + 16, 1, 1],
    [w - pad - 16, pad + 16, -1, 1],
    [pad + 16, h - pad - 16, 1, -1],
    [w - pad - 16, h - pad - 16, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + sy * arm);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + sx * arm, cy);
    ctx.stroke();
    ctx.fillStyle = strokeColor;
    ctx.beginPath();
    ctx.arc(cx + sx * 10, cy + sy * 10, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function giltRosette(ctx,x,y,r,ink) {
  ctx.save();
  ctx.translate(x,y);
  for(let i=0;i<5;i++) {
    ctx.fillStyle=ink;
    ctx.beginPath();
    ctx.ellipse(0,-r*.54,r*.32,r*.52,0,0,Math.PI*2);
    ctx.fill();
    ctx.rotate(Math.PI*.4);
  }
  ctx.fillStyle='#d59c47';
  ctx.beginPath();
  ctx.arc(0,0,r*.20,0,Math.PI*2);ctx.fill();
  ctx.restore();
}

// A continuous marriage knot and two fine silk tails. Kept in the print,
// so the gold line follows the curl of the left page.
function tiedRings(ctx,cx,y,span) {
  ctx.save();
  ctx.translate(cx,y);
  const gold=ctx.createLinearGradient(-50,-24,32,22);
  gold.addColorStop(0,'#a65522');
  gold.addColorStop(.58,'#eaba5d');
  gold.addColorStop(1,'#955522');
  ctx.lineWidth=4.8;
  ctx.strokeStyle=gold;
  for (const x of [-16,16]) {
    ctx.beginPath();ctx.arc(x,0,25,0,2*Math.PI);ctx.stroke();
  }
  for (const flip of [-1,1]) {
    ctx.save();ctx.translate(35*flip*(1-span),0);ctx.scale(flip*span,1);
    ctx.strokeStyle='rgba(169,48,36,.58)';
    ctx.lineWidth=2.4;
    ctx.beginPath();ctx.moveTo(35,14);
    ctx.bezierCurveTo(75,38,89,-27,157,-2);
    ctx.bezierCurveTo(207,18,222,13,254,-11);
    ctx.stroke();
    ctx.strokeStyle='#cd9a5c9e';ctx.lineWidth=1.45;
    ctx.beginPath();ctx.moveTo(42,10);
    ctx.bezierCurveTo(82,24,111,-17,151,8);
    ctx.bezierCurveTo(168,18,196,18,202,16);ctx.stroke();
    giltRosette(ctx,111,-9,12,'#b53329b0');
    giltRosette(ctx,227,4,7,'#be713f9c');
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Rich artisan Inside-Left Page:
 * Textured seasonal paper stock, debossed gilded frame, soft radial medallion pedestal
 * (where our REAL 3D interactive pop-up ornament floats above!), plus poetic festival caption.
 */
export function createInsideLeftCanvas(coverImg, motif, theme = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const baseColor = theme.insidePaper || "#f2eadc";
  const borderCol = theme.insideBorder || "rgba(184, 146, 82, 0.55)";
  const accentText = theme.insideInk || "rgba(116, 92, 68, 0.78)";

  addLuxuryPaperGrain(ctx, TEX_W, TEX_H, baseColor, borderCol, true);
  border(ctx,theme.cutId,borderCol,30);

  // Subtle decorative circular halo & compass lines behind the 3D pop-up left-page centerpiece
  const cx = TEX_W * 0.5;
  const cy = TEX_H * 0.45;
  const halo = ctx.createRadialGradient(cx, cy, 30, cx, cy, 310);
  halo.addColorStop(0, theme.insideHalo || "rgba(232, 194, 114, 0.24)");
  halo.addColorStop(0.6, "rgba(214, 174, 96, 0.08)");
  halo.addColorStop(1, "rgba(214, 174, 96, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, 310, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.arc(cx, cy, 255, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, 272, 0, Math.PI * 2);
  ctx.stroke();
  for(let i=0;i<16;i++) {
    const angle=i*Math.PI/8;
    const x=cx+272*Math.cos(angle),y=cy+272*Math.sin(angle);
    if(i%4===0) giltRosette(ctx,x,y,13,'#c28646a6');
    else {
      ctx.fillStyle='#c28b499e';ctx.beginPath();
      ctx.arc(x,y,i%2?3:5,0,2*Math.PI);ctx.fill();
    }
  }
  ctx.restore();

  // Faint debossed watermark ghost of motif underneath the 3D pop-up
  if (coverImg && motif && motif.crop) {
    const dw = Math.min(TEX_W * .38, 480 * motif.crop.width / motif.crop.height);
    const dh = (motif.crop.height / motif.crop.width) * dw;
    ctx.save();
    ctx.globalAlpha = 0.045;
    ctx.translate(cx, cy);
    printMotif(ctx,motif.crop, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
  }

  // Keep decorative marks as paths so this texture has no symbol-font dependency.
  const serif = '"Songti SC", "Noto Serif SC", "STSong", SimSun, serif';
  const diamond = (x, y, radius) => {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(Math.PI*.25);
    ctx.fillStyle = borderCol;
    ctx.fillRect(-radius,-radius,2*radius,2*radius);
    ctx.restore();
  };
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = accentText;
  if (theme.seasonTag) {
    ctx.font = '600 42px ' + serif;
    ctx.fillText(theme.seasonTag, cx, 202, 640);
    for (const sign of [-1,1]) {
      diamond(cx + sign*241, 199, 6);
      ctx.fillStyle = borderCol;
      ctx.fillRect(cx + sign*260,198,sign*38,2);
      ctx.fillStyle = accentText;
    }
  }
  if (theme.insidePoem) {
    // Stick to whole weight steps. Some Canvas implementations parse a
    // nonstandard step as the pixel size and draw 550 px fallback boxes.
    ctx.font = '500 45px ' + serif;
    String(theme.insidePoem).split("\n").forEach((line, idx) => {
      ctx.fillText(line, cx, 975 + idx*70, 755);
    });
  }
  const pointed=theme.cutId==='card-06';
  tiedRings(ctx,cx,pointed?1145:1155,pointed?.52:.78);

  // Deep realistic spine crease shadow
  const spine = ctx.createLinearGradient(TEX_W - 64, 0, TEX_W, 0);
  spine.addColorStop(0, "rgba(0,0,0,0)");
  spine.addColorStop(1, "rgba(62,46,32,0.24)");
  ctx.fillStyle = spine;
  ctx.fillRect(TEX_W - 64, 0, 64, TEX_H);

  return canvas;
}

export function createInsideRightBaseCanvas(theme = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const baseColor = theme.insidePaper || "#f2eadc";
  const borderCol = theme.insideBorder || "rgba(184, 146, 82, 0.55)";
  addLuxuryPaperGrain(ctx, TEX_W, TEX_H, baseColor, borderCol, true);
  const spine = ctx.createLinearGradient(0, 0, 64, 0);
  spine.addColorStop(0, "rgba(62,46,32,0.24)");
  spine.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = spine;
  ctx.fillRect(0, 0, 64, TEX_H);
  return canvas;
}

/** Tactile handmade xuan-paper insert sheet with delicate gold silk lines & vermilion seal. */
export function createBlankSheetCanvas(theme = {}) {
  const w = 1170;
  const h = 1695;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const sheetColor = theme.sheetPaper || "#faf4e6";
  const lineCol = theme.sheetBorder || "rgba(186, 148, 86, 0.42)";
  addLuxuryPaperGrain(ctx, w, h, sheetColor, lineCol, true);
  border(ctx,theme.cutId,lineCol,22,true);

  // The writing module rules each line using the measured font and actual line breaks.

  // A central seal also clears the sloping edges of the shaped insert.
  const sealText = theme.sealChar || "囍";
  const sx = w / 2;
  const sy = h * .885;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.fillStyle=lineCol;
  for(const side of [-1,1]){
    ctx.fillRect(side*96,-1,side*94,2);
    ctx.save();ctx.translate(side*80,0);ctx.rotate(Math.PI*.25);
    ctx.fillRect(-5,-5,10,10);ctx.restore();
  }
  ctx.rotate(-0.05);
  ctx.fillStyle = "rgba(182, 42, 46, 0.85)";
  ctx.beginPath();
  ctx.roundRect(-49, -49, 98, 98, 8);
  ctx.fill();
  ctx.strokeStyle = "rgba(250, 240, 224, 0.78)";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-41, -41, 82, 82);
  ctx.fillStyle = "#faf2e4";
  ctx.font = '700 56px "Songti SC", "Noto Serif SC", "STSong", SimSun, serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(sealText, 0, 3);
  ctx.restore();

  return canvas;
}

export function createBackCanvas(coverImg, motif, backLine = "Warm Wishes", theme = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const baseColor = theme.insidePaper || "#f2eadc";
  const borderCol = theme.insideBorder || "rgba(184, 146, 82, 0.55)";
  const inkCol = theme.insideInk || "rgba(110, 90, 72, 0.78)";
  const serif = '"Songti SC", "Noto Serif SC", "STSong", SimSun, Georgia, serif';
  addLuxuryPaperGrain(ctx, TEX_W, TEX_H, baseColor, borderCol, true);
  border(ctx,theme.cutId,borderCol,30);

  const cx = TEX_W * 0.5;
  const cy = TEX_H * 0.45;
  const aura = ctx.createRadialGradient(cx, cy, 18, cx, cy, 240);
  aura.addColorStop(0, theme.insideHalo || "rgba(232, 194, 114, 0.22)");
  aura.addColorStop(0.65, "rgba(214, 174, 96, 0.06)");
  aura.addColorStop(1, "rgba(214, 174, 96, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(cx, cy, 240, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, 178, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([5, 7]);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, 162, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const rx = cx + 178 * Math.cos(a), ry = cy + 178 * Math.sin(a);
    if (i % 2 === 0) giltRosette(ctx, rx, ry, 10, "#c2864699");
    else {
      ctx.fillStyle = borderCol;
      ctx.beginPath();
      ctx.arc(rx, ry, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  if (coverImg && motif && motif.crop) {
    const dw = TEX_W * Math.max(0.20, motif.width || 0.18);
    const dh = (motif.crop.height / motif.crop.width) * dw;
    ctx.save();
    ctx.globalAlpha = 0.92;
    printMotif(ctx, motif.crop, cx - dw / 2, cy - dh / 2, dw, dh);
    ctx.restore();
  }

  ctx.save();
  ctx.fillStyle = inkCol;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "600 34px " + serif;
  ctx.fillText("四 时 喜 笺", cx, 224);
  ctx.font = "500 24px " + serif;
  ctx.globalAlpha = 0.78;
  ctx.fillText("张 浩 伦  ·  刘 秋 慧", cx, 856);
  ctx.restore();

  const sealText = theme.sealChar || "囍";
  ctx.save();
  ctx.translate(cx, 948);
  ctx.rotate(-0.04);
  ctx.fillStyle = "rgba(182, 42, 46, 0.84)";
  ctx.beginPath();
  ctx.roundRect(-30, -30, 60, 60, 6);
  ctx.fill();
  ctx.strokeStyle = "rgba(250, 240, 224, 0.80)";
  ctx.lineWidth = 1.8;
  ctx.strokeRect(-24, -24, 48, 48);
  ctx.fillStyle = "#faf2e4";
  ctx.font = "700 34px " + serif;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(sealText, 0, 2);
  ctx.restore();

  tiedRings(ctx, cx, 1056, 0.48);

  if (backLine) {
    ctx.fillStyle = inkCol;
    ctx.globalAlpha = 0.76;
    ctx.font = "500 24px " + serif;
    ctx.textAlign = "center";
    ctx.fillText(backLine, cx, TEX_H - 122);
    ctx.globalAlpha = 1;
  }
  return canvas;
}

export function createSnowfallCanvas(w = 470, h = 658) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

export function createSnowMaskCanvas() {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 4;
  return canvas;
}

export const CARD_SHADOW_PAD_X = 1.5;
export const CARD_SHADOW_PAD_Y = 1.35;
export const CARD_SHADOW_OFFSET = { x: 0.035, y: -0.05, z: -0.12 };

export function createCardShadowTexture(id) {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const rw = size / CARD_SHADOW_PAD_X;
    const rh = size / CARD_SHADOW_PAD_Y;
    const rx = (size - rw) / 2;
    const ry = (size - rh) / 2;
    ctx.fillStyle = "rgba(38, 26, 18, 1)";
    ctx.filter = "blur(17px)";
    ctx.globalAlpha = 0.29;
    ctx.translate(rx+2,ry+5);ctx.scale(rw/940,rh/1316);
    path(ctx,id);ctx.fill();
    ctx.filter = "blur(5px)";
    ctx.globalAlpha = 0.42;
    ctx.fill();
  }
  return canvas;
}

export function buildPaperNormalTile(size = 512, bumps = 28) {
  const cell = size / bumps;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      height[y * size + x] = coldPress(x, y, cell, bumps);
    }
  }
  return heightToNormal(height, size, size, 2.35, true);
}

function hash2(ix, iy) {
  const s = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function valueNoise(x, y, period) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const x0 = ((ix % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y0 = ((iy % period) + period) % period;
  const y1 = (y0 + 1) % period;
  const a = hash2(x0, y0);
  const b = hash2(x1, y0);
  const c = hash2(x0, y1);
  const d = hash2(x1, y1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function coldPress(x, y, cell, bumps) {
  const big = valueNoise(x / cell, y / cell, bumps);
  const small = valueNoise(x / (cell * 0.5) + 19.7, y / (cell * 0.5) + 7.3, bumps * 2);
  const micro = valueNoise(x / (cell * 0.25) + 5.1, y / (cell * 0.25) + 13.9, bumps * 4);
  const h = big * 0.55 + small * 0.30 + micro * 0.15;
  const t = Math.min(1, Math.max(0, (h - 0.15) / 0.72));
  return t * t * (3 - 2 * t);
}

function heightToNormal(height, w, h, strength, tile) {
  const out = new Uint8ClampedArray(w * h * 4);
  const at = (x, y) => {
    const cx = tile ? ((x % w) + w) % w : Math.min(w - 1, Math.max(0, x));
    const cy = tile ? ((y % h) + h) % h : Math.min(h - 1, Math.max(0, y));
    return height[cy * w + cx];
  };
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      let nx = -dx;
      let ny = dy;
      let nz = 1;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv;
      ny *= inv;
      nz *= inv;
      const i = (y * w + x) * 4;
      out[i] = Math.round((nx * 0.5 + 0.5) * 255);
      out[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      out[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      out[i + 3] = 255;
    }
  }
  return out;
}
