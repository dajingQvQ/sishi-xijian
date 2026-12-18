/**
 * Festival-specific 3D floating cover & inside-page particles.
 * 14 bespoke canvas-drawn particle atlases matched to each season & festival.
 */
import * as THREE from "./vendor/three.module.min.js";

const ATLAS_CELLS = 4;
const CELL_PX = 96;
const WIND_CARRY_X = 0.22;
const WIND_CARRY_Y = 0.09;

function makeAtlasCanvas(drawCell) {
  const canvas = document.createElement("canvas");
  canvas.width = CELL_PX * ATLAS_CELLS;
  canvas.height = CELL_PX;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    for (let c = 0; c < ATLAS_CELLS; c += 1) {
      ctx.save();
      ctx.translate(CELL_PX * (c + 0.5), CELL_PX / 2);
      drawCell(ctx, c, CELL_PX * 0.42);
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawStar(ctx, r, points, color0, color1) {
  const inner = r * 0.24;
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, r);
  g.addColorStop(0, color0);
  g.addColorStop(0.6, color1);
  g.addColorStop(1, "rgba(255,220,140,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const rad = i % 2 === 0 ? r : inner;
    const a = (i * Math.PI) / points - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
}

function drawSnowflake(ctx, r, variant) {
  ctx.strokeStyle = "rgba(255,255,255,0.95)";
  ctx.fillStyle = "#ffffff";
  ctx.lineCap = "round";
  ctx.shadowColor = "rgba(220,240,255,0.85)";
  ctx.shadowBlur = 3;
  ctx.lineWidth = variant % 2 === 0 ? 3.2 : 2.6;
  for (let k = 0; k < 6; k += 1) {
    ctx.save();
    ctx.rotate((k * Math.PI) / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    if (variant < 3) {
      const b = r * 0.34;
      ctx.moveTo(0, -r * 0.58);
      ctx.lineTo(b * 0.72, -r * 0.58 - b * 0.52);
      ctx.moveTo(0, -r * 0.58);
      ctx.lineTo(-b * 0.72, -r * 0.58 - b * 0.52);
    }
    ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawHeart(ctx, r, fill, stroke) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, r * 0.72);
  ctx.bezierCurveTo(-r * 0.95, r * 0.1, -r * 0.85, -r * 0.85, 0, -r * 0.28);
  ctx.bezierCurveTo(r * 0.85, -r * 0.85, r * 0.95, r * 0.1, 0, r * 0.72);
  ctx.closePath();
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawPetal(ctx, r, c0, c1, notch = false) {
  const g = ctx.createRadialGradient(-r * 0.15, -r * 0.15, 2, 0, 0, r);
  g.addColorStop(0, c0);
  g.addColorStop(1, c1);
  ctx.fillStyle = g;
  ctx.beginPath();
  if (notch) {
    ctx.moveTo(0, r * 0.75);
    ctx.bezierCurveTo(-r * 0.78, r * 0.25, -r * 0.72, -r * 0.75, -r * 0.15, -r * 0.82);
    ctx.lineTo(0, -r * 0.58);
    ctx.lineTo(r * 0.15, -r * 0.82);
    ctx.bezierCurveTo(r * 0.72, -r * 0.75, r * 0.78, r * 0.25, 0, r * 0.75);
  } else {
    ctx.moveTo(0, -r * 0.88);
    ctx.bezierCurveTo(r * 0.72, -r * 0.42, r * 0.65, r * 0.55, 0, r * 0.86);
    ctx.bezierCurveTo(-r * 0.65, r * 0.55, -r * 0.72, -r * 0.42, 0, -r * 0.88);
  }
  ctx.closePath();
  ctx.fill();
}

function drawButterfly(ctx, r, fill, rim) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = rim;
  ctx.lineWidth = 2;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * r * 0.42, -r * 0.2, r * 0.48, r * 0.34, s * -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(s * r * 0.32, r * 0.32, r * 0.32, r * 0.26, s * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = rim;
  ctx.fillRect(-2, -r * 0.45, 4, r * 0.9);
}

function drawGinkgo(ctx, r, c0, c1) {
  const g = ctx.createLinearGradient(0, r * 0.8, 0, -r * 0.8);
  g.addColorStop(0, c1);
  g.addColorStop(1, c0);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, r * 0.75);
  ctx.lineTo(-r * 0.88, -r * 0.12);
  ctx.quadraticCurveTo(-r * 0.45, -r * 0.92, -r * 0.08, -r * 0.55);
  ctx.lineTo(0, -r * 0.32);
  ctx.lineTo(r * 0.08, -r * 0.55);
  ctx.quadraticCurveTo(r * 0.45, -r * 0.92, r * 0.88, -r * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(182, 128, 36, 0.75)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, r * 0.72);
  ctx.lineTo(0, r * 0.95);
  ctx.stroke();
}

function drawLeaf(ctx, r, fill, vein) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.95);
  ctx.quadraticCurveTo(r * 0.46, 0, 0, r * 0.95);
  ctx.quadraticCurveTo(-r * 0.46, 0, 0, -r * 0.95);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = vein;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.8);
  ctx.lineTo(0, r * 0.85);
  ctx.stroke();
}

function drawSkyLanternMini(ctx, r) {
  const glow = ctx.createRadialGradient(0, r * 0.15, 2, 0, 0, r * 1.05);
  glow.addColorStop(0, "rgba(255, 245, 195, 0.98)");
  glow.addColorStop(0.55, "rgba(255, 168, 72, 0.75)");
  glow.addColorStop(1, "rgba(235, 92, 38, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(255, 192, 102, 0.95)";
  ctx.strokeStyle = "#f7d582";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r * 0.44, -r * 0.62);
  ctx.quadraticCurveTo(0, -r * 0.85, r * 0.44, -r * 0.62);
  ctx.lineTo(r * 0.30, r * 0.46);
  ctx.lineTo(-r * 0.30, r * 0.46);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#fff9dc";
  ctx.beginPath();
  ctx.arc(0, r * 0.25, r * 0.14, 0, Math.PI * 2);
  ctx.fill();
}

export function createFestivalAtlas(kind) {
  switch (kind) {
    case "wedding_confetti":
      return makeAtlasCanvas((ctx, c, r) => {
        if (c === 0) drawHeart(ctx, r * 0.72, "rgba(218, 48, 62, 0.92)", "#f2d282");
        else if (c === 1) drawStar(ctx, r * 0.92, 4, "#fff8dc", "#e8b954");
        else if (c === 2) {
          ctx.rotate(0.45);
          ctx.fillStyle = "rgba(238, 196, 102, 0.92)";
          ctx.fillRect(-r * 0.45, -r * 0.45, r * 0.9, r * 0.9);
        } else drawPetal(ctx, r * 0.82, "#ffe0e4", "#e87e8e", true);
      });

    case "peach_blossoms":
      return makeAtlasCanvas((ctx, c, r) => {
        if (c < 3) {
          ctx.rotate(c * 0.6);
          const tints = [
            ["#ffeef0", "#f4a6b2"],
            ["#ffe4e8", "#ee8fa0"],
            ["#fff5f2", "#f6b8be"],
          ][c];
          drawPetal(ctx, r * 0.88, tints[0], tints[1], true);
        } else {
          // Tiny 5-petal peach flower
          for (let k = 0; k < 5; k += 1) {
            ctx.save();
            ctx.rotate((k * Math.PI * 2) / 5);
            ctx.fillStyle = "#f9bfc8";
            ctx.beginPath();
            ctx.ellipse(0, -r * 0.4, r * 0.26, r * 0.38, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          ctx.fillStyle = "#e2ad4c";
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
          ctx.fill();
        }
      });

    case "butterflies_petals":
      return makeAtlasCanvas((ctx, c, r) => {
        if (c === 0 || c === 2) {
          drawButterfly(ctx, r * 0.86, c === 0 ? "rgba(255,232,196,0.92)" : "rgba(255,212,216,0.9)", "#cfa44e");
        } else {
          drawPetal(ctx, r * 0.82, "#fff8ee", c === 1 ? "#f2b8b4" : "#e6cb88", false);
        }
      });

    case "spring_rain":
      return makeAtlasCanvas((ctx, c, r) => {
        if (c < 3) {
          // Slanted delicate silver-jade raindrop
          ctx.rotate(0.24);
          const g = ctx.createLinearGradient(0, -r, 0, r);
          g.addColorStop(0, "rgba(180, 218, 214, 0.05)");
          g.addColorStop(0.7, "rgba(195, 228, 224, 0.85)");
          g.addColorStop(1, "rgba(245, 255, 252, 0.95)");
          ctx.strokeStyle = g;
          ctx.lineWidth = c === 0 ? 3.5 : 2.6;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(0, -r * 0.88);
          ctx.lineTo(0, r * 0.88);
          ctx.stroke();
        } else {
          // Floating willow catkin fluff
          const g = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 0.65);
          g.addColorStop(0, "rgba(250, 252, 242, 0.95)");
          g.addColorStop(0.6, "rgba(210, 228, 206, 0.55)");
          g.addColorStop(1, "rgba(210, 228, 206, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
      });

    case "tea_bamboo":
      return makeAtlasCanvas((ctx, c, r) => {
        if (c < 2) {
          ctx.rotate(c === 0 ? -0.35 : 0.45);
          drawLeaf(ctx, r * 0.85, c === 0 ? "rgba(118, 166, 118, 0.9)" : "rgba(148, 188, 134, 0.86)", "#e8d69a");
        } else {
          // Rising soft translucent warm tea steam orb
          const g = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 0.88);
          g.addColorStop(0, "rgba(255, 250, 236, 0.72)");
          g.addColorStop(0.55, "rgba(245, 236, 212, 0.32)");
          g.addColorStop(1, "rgba(245, 236, 212, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
          ctx.fill();
        }
      });

    case "dragon_herbs":
      return makeAtlasCanvas((ctx, c, r) => {
        if (c === 0) drawLeaf(ctx, r * 0.85, "rgba(74, 154, 112, 0.92)", "#e8c86e");
        else if (c === 1) drawStar(ctx, r * 0.82, 4, "#fff6d6", "#e6b84c");
        else if (c === 2) {
          // Auspicious crimson-gold silk knot mote
          drawStar(ctx, r * 0.78, 4, "#ffe2cc", "#e05848");
        } else {
          drawLeaf(ctx, r * 0.75, "rgba(104, 178, 146, 0.88)", "#f5df9c");
        }
      });

    case "lotus_dewdrops":
      return makeAtlasCanvas((ctx, c, r) => {
        if (c < 2) {
          drawPetal(ctx, r * 0.82, "#fff5f4", c === 0 ? "#f2a8b4" : "#f7c9ce", false);
        } else if (c === 2) {
          // Pearl crystal dewdrop
          const g = ctx.createRadialGradient(-r * 0.22, -r * 0.22, 2, 0, 0, r * 0.62);
          g.addColorStop(0, "rgba(255, 255, 255, 0.98)");
          g.addColorStop(0.55, "rgba(196, 236, 234, 0.72)");
          g.addColorStop(1, "rgba(150, 212, 208, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Summer pond firefly glow
          const g = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 0.78);
          g.addColorStop(0, "rgba(255, 252, 204, 0.98)");
          g.addColorStop(0.45, "rgba(218, 240, 126, 0.58)");
          g.addColorStop(1, "rgba(190, 224, 96, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
          ctx.fill();
        }
      });

    case "qixi_stars":
      return makeAtlasCanvas((ctx, c, r) => {
        if (c === 0) drawStar(ctx, r * 0.95, 4, "#fffbe8", "#f6d47c");
        else if (c === 1) drawStar(ctx, r * 0.88, 8, "#ffffff", "#b8d4ff");
        else if (c === 2) {
          // Tiny golden crescent sparkle
          ctx.fillStyle = "#fae090";
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalCompositeOperation = "destination-out";
          ctx.beginPath();
          ctx.arc(r * 0.24, -r * 0.14, r * 0.48, 0, Math.PI * 2);
          ctx.fill();
        } else drawHeart(ctx, r * 0.55, "rgba(255, 168, 196, 0.9)", "#ffe6b0");
      });

    case "osmanthus_moon":
      return makeAtlasCanvas((ctx, c, r) => {
        if (c < 3) {
          // Tiny 4-petal golden osmanthus flower!
          ctx.rotate(c * 0.5);
          const col = c === 0 ? "#f7c24e" : c === 1 ? "#ffd778" : "#e89e34";
          for (let k = 0; k < 4; k += 1) {
            ctx.save();
            ctx.rotate((k * Math.PI) / 2);
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.ellipse(0, -r * 0.34, r * 0.24, r * 0.34, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          ctx.fillStyle = "#fff4cc";
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.14, 0, Math.PI * 2);
          ctx.fill();
        } else {
          drawStar(ctx, r * 0.86, 4, "#fff7d6", "#f2c664");
        }
      });

    case "autumn_ginkgo":
      return makeAtlasCanvas((ctx, c, r) => {
        if (c < 2) {
          ctx.rotate(c === 0 ? -0.25 : 0.35);
          drawGinkgo(ctx, r * 0.86, c === 0 ? "#f7d46c" : "#f2b84e", c === 0 ? "#d9922c" : "#c87824");
        } else if (c === 2) {
          // Tiny osmanthus flower
          for (let k = 0; k < 4; k += 1) {
            ctx.save();
            ctx.rotate((k * Math.PI) / 2);
            ctx.fillStyle = "#f4be48";
            ctx.beginPath();
            ctx.ellipse(0, -r * 0.3, r * 0.22, r * 0.3, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        } else {
          drawPetal(ctx, r * 0.72, "#ffe296", "#df8c34", false);
        }
      });

    case "hearth_embers":
      return makeAtlasCanvas((ctx, c, r) => {
        if (c < 2) {
          // Warm orange-gold hearth ember
          const g = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 0.75);
          g.addColorStop(0, "rgba(255, 246, 200, 1)");
          g.addColorStop(0.45, c === 0 ? "rgba(255, 148, 52, 0.85)" : "rgba(255, 190, 82, 0.8)");
          g.addColorStop(1, "rgba(230, 82, 24, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.75, 0, Math.PI * 2);
          ctx.fill();
        } else {
          drawSnowflake(ctx, r * 0.78, c);
        }
      });

    case "winter_snow_plum":
      return makeAtlasCanvas((ctx, c, r) => {
        if (c < 2) drawSnowflake(ctx, r * 0.86, c);
        else if (c === 2) drawPetal(ctx, r * 0.78, "#f05862", "#b82430", true);
        else drawStar(ctx, r * 0.76, 4, "#fff7d6", "#f0c86e");
      });

    case "newyear_fireworks":
      return makeAtlasCanvas((ctx, c, r) => {
        if (c === 0) drawStar(ctx, r * 0.95, 8, "#fff8d6", "#ffbe44");
        else if (c === 1) {
          // Crimson-gold diamond foil confetti
          ctx.rotate(0.4);
          ctx.fillStyle = "#d92b32";
          ctx.strokeStyle = "#f5d072";
          ctx.lineWidth = 3;
          ctx.fillRect(-r * 0.42, -r * 0.42, r * 0.84, r * 0.84);
          ctx.strokeRect(-r * 0.42, -r * 0.42, r * 0.84, r * 0.84);
        } else if (c === 2) drawStar(ctx, r * 0.84, 4, "#fffbe4", "#f0b440");
        else {
          const g = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 0.78);
          g.addColorStop(0, "rgba(255, 242, 186, 0.98)");
          g.addColorStop(0.5, "rgba(255, 108, 72, 0.78)");
          g.addColorStop(1, "rgba(255, 68, 48, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
          ctx.fill();
        }
      });

    case "lantern_sparks":
      return makeAtlasCanvas((ctx, c, r) => {
        if (c === 0 || c === 2) drawSkyLanternMini(ctx, r * 0.88);
        else if (c === 1) drawStar(ctx, r * 0.9, 8, "#fff8d8", "#ff9e52");
        else drawStar(ctx, r * 0.82, 4, "#ffeef4", "#ff7c9c");
      });

    default:
      return makeAtlasCanvas((ctx, c, r) => {
        if (kind === "petals") drawPetal(ctx, r * 0.85, "#ffeef0", "#f2a6b2", true);
        else if (kind === "gold") drawStar(ctx, r * 0.88, 4, "#fff8dc", "#ecc162");
        else drawSnowflake(ctx, r * 0.86, c);
      });
  }
}

export function createSparkleTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, "rgba(255, 252, 236, 1)");
    g.addColorStop(0.35, "rgba(248, 210, 118, 0.85)");
    g.addColorStop(1, "rgba(230, 175, 70, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Crisp 4-point star glint sprite used for individual ornament random sparkles. */
export function createGlintTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.translate(64, 64);
    const halo = ctx.createRadialGradient(0, 0, 1, 0, 0, 52);
    halo.addColorStop(0, "rgba(255, 253, 240, 1)");
    halo.addColorStop(0.22, "rgba(255, 224, 146, 0.82)");
    halo.addColorStop(0.6, "rgba(242, 186, 86, 0.18)");
    halo.addColorStop(1, "rgba(242, 186, 86, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.fill();

    // Sharp vertical + horizontal star rays
    ctx.fillStyle = "rgba(255, 253, 244, 0.96)";
    for (let i = 0; i < 4; i += 1) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2);
      ctx.beginPath();
      ctx.moveTo(0, -58);
      ctx.quadraticCurveTo(3.5, -6, 5.5, 0);
      ctx.lineTo(-5.5, 0);
      ctx.quadraticCurveTo(-3.5, -6, 0, -58);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Delicate diagonal micro-rays
    ctx.fillStyle = "rgba(255, 240, 198, 0.72)";
    for (let i = 0; i < 4; i += 1) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2 + Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.lineTo(2.4, 0);
      ctx.lineTo(-2.4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function particleMaterial(atlas, size, color, opacity, additive) {
  const mat = new THREE.PointsMaterial({
    size,
    color: color ?? 0xffffff,
    map: atlas,
    transparent: true,
    depthWrite: false,
    opacity: opacity ?? 0.92,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float aSize;\nattribute float aRot;\nattribute float aCell;\nvarying float vRot;\nvarying float vCell;",
      )
      .replace(
        "gl_PointSize = size;",
        "gl_PointSize = size * aSize;\n\tvRot = aRot;\n\tvCell = aCell;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vRot;\nvarying float vCell;")
      .replace(
        "#include <map_particle_fragment>",
        `vec2 pc = gl_PointCoord - 0.5;
float cr = cos( vRot ), sr = sin( vRot );
pc = mat2( cr, -sr, sr, cr ) * pc + 0.5;
if ( pc.x < 0.0 || pc.x > 1.0 || pc.y < 0.0 || pc.y > 1.0 ) discard;
diffuseColor *= texture2D( map, vec2( ( pc.x + vCell ) / ${ATLAS_CELLS.toFixed(1)}, 1.0 - pc.y ) );`,
      );
  };
  mat.customProgramCacheKey = () => `card-particles-v2-${additive ? "add" : "norm"}`;
  return mat;
}

const RISING_KINDS = new Set([
  "gold",
  "tea_bamboo",
  "qixi_stars",
  "hearth_embers",
  "newyear_fireworks",
  "lantern_sparks",
  "butterflies_petals",
]);

const ADDITIVE_KINDS = new Set([
  "gold",
  "qixi_stars",
  "hearth_embers",
  "newyear_fireworks",
  "lantern_sparks",
]);

export function createCardParticles(opts) {
  const kind = opts.kind || "snow";
  const count = opts.count ?? 38;
  const size = opts.size ?? 0.16;
  const z = opts.z;
  const rise = RISING_KINDS.has(kind);
  const isRain = kind === "spring_rain";
  const isButterfly = kind === "butterflies_petals";
  const additive = ADDITIVE_KINDS.has(kind);

  const pos = new Float32Array(count * 3);
  const aSize = new Float32Array(count);
  const aRot = new Float32Array(count);
  const aCell = new Float32Array(count);
  const speed = new Float32Array(count);
  const phase = new Float32Array(count);
  const spin = new Float32Array(count);

  const b = opts.bounds || { xMin: 0.25, xMax: 2.35, yMin: -1.1, yMax: 1.3 };
  const spanX = Math.max(0.05, b.xMax - b.xMin);
  const spanY = Math.max(0.05, b.yMax - b.yMin);

  for (let i = 0; i < count; i += 1) {
    pos[i * 3] = b.xMin + Math.random() * spanX;
    pos[i * 3 + 1] = b.yMin + Math.random() * spanY;
    pos[i * 3 + 2] = z + Math.random() * 0.08;
    const s = Math.random();
    aSize[i] = 0.58 + s * 0.88;
    if (isRain) {
      speed[i] = 0.72 + s * 0.52;
      aRot[i] = 0;
      spin[i] = 0;
    } else if (kind === "lantern_sparks") {
      speed[i] = 0.09 + s * 0.14;
      aRot[i] = 0;
      spin[i] = (Math.random() - 0.5) * 0.2;
    } else {
      speed[i] = (rise ? 0.08 + s * 0.13 : 0.13 + s * 0.20) * (0.85 + Math.random() * 0.3);
      aRot[i] = Math.random() * Math.PI * 2;
      spin[i] = (Math.random() - 0.5) * (isButterfly ? 0.45 : 1.15);
    }
    aCell[i] = Math.floor(Math.random() * ATLAS_CELLS);
    phase[i] = Math.random() * Math.PI * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const sizeAttr = new THREE.BufferAttribute(aSize, 1);
  geo.setAttribute("aSize",sizeAttr);
  // Preserve festive drift at the edges while keeping the portrait area clear.
  // Use the initial size every frame so a mote reappears as it leaves the mask.
  const originals = opts.portrait ? aSize.slice() : null;
  function protectPortrait() {
    if (!originals) return;
    for (let i = 0; i < count; i++) {
      const x = pos[i*3], y = pos[i*3+1];
      const edge = Math.max(Math.abs(x-1.3)-.885, Math.abs(y-.76)-.62);
      const u = Math.min(1,Math.max(0,edge/.18));
      aSize[i] = originals[i] * u*u*(3-2*u);
    }
    sizeAttr.needsUpdate = true;
  }
  protectPortrait();
  const rotAttr = new THREE.BufferAttribute(aRot, 1);
  geo.setAttribute("aRot", rotAttr);
  geo.setAttribute("aCell", new THREE.BufferAttribute(aCell, 1));

  const atlas = opts.atlas || createFestivalAtlas(kind);
  const mat = particleMaterial(
    atlas,
    size,
    opts.color,
    opts.opacity ?? (additive ? 0.90 : 0.94),
    additive,
  );
  const points = new THREE.Points(geo, mat);
  const posAttr = geo.getAttribute("position");

  return {
    points,
    update(dt, elapsed, bounds, wind, motion) {
      if (motion <= 0) return;
      const w = bounds.xMax - bounds.xMin;
      const h = bounds.yMax - bounds.yMin;
      if (w <= 0 || h <= 0) return;
      for (let i = 0; i < count; i += 1) {
        let x = posAttr.getX(i);
        let y = posAttr.getY(i);
        let driftX;
        if (isRain) {
          driftX = -0.18;
        } else if (isButterfly) {
          driftX = Math.sin(elapsed * 2.1 + phase[i]) * 0.22;
        } else if (kind === "autumn_ginkgo" || kind === "peach_blossoms") {
          driftX = Math.sin(elapsed * 1.15 + phase[i]) * 0.16 + 0.04;
        } else {
          driftX = Math.sin(elapsed * 0.85 + phase[i]) * 0.09;
        }
        x += (driftX + wind.x * WIND_CARRY_X) * dt * motion;
        y += ((rise ? speed[i] : -speed[i]) + wind.y * WIND_CARRY_Y) * dt * motion;
        if (x < bounds.xMin) x += w;
        else if (x > bounds.xMax) x -= w;
        if (y < bounds.yMin) {
          y = bounds.yMax;
          x = bounds.xMin + Math.random() * w;
        } else if (y > bounds.yMax) {
          y = bounds.yMin;
          x = bounds.xMin + Math.random() * w;
        }
        posAttr.setXY(i, x, y);
        if (isButterfly) {
          aRot[i] = Math.sin(elapsed * 4.5 + phase[i]) * 0.28;
        } else if (!isRain) {
          aRot[i] += spin[i] * dt * motion;
        }
      }
      posAttr.needsUpdate = true;
      rotAttr.needsUpdate = true;
      protectPortrait();
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      if (!opts.atlas) atlas.dispose();
    },
  };
}
