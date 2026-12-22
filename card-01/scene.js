/**
 * Standalone Three.js greeting-card scene (the "3d-card-master" template).
 *
 * Ports the project's full living-card studio engine into a self-contained,
 * zero-CDN ES module:
 *   - Layered paper-cut cover with real thickness backings and cast shadows
 *   - Baked cold-press cotton relief + metallic gold foil (./art/baked/)
 *   - Pointer Lamp + LampGate shader (glints on foil/ink/pieces, never washes paper)
 *   - Living movers UV-warp shader (sway, flicker, breathe, twitch, pointer wind,
 *     landing greet, and interactive hotspot taps with spring physics)
 *   - Generalized glow (flickering candle/window light that flares on tap) and
 *     ambient particles (snowflakes, gold motes, or petals carried by pointer wind)
 *   - Golden sparkle bursts on card open and hotspot taps
 *   - Free drag-to-orbit with inertia coasting + lifted-piece release impulse
 *   - Real left-hinged opening with paper bowing and mobile-safe framing
 *
 * All imports are relative (same-origin). No remote requests, no repo paths.
 */
import { localAssets } from "./assets.js?v=52";
import { trim, angleFor } from "./cuts.js?v=52";
import { rigCutout } from "./ornaments.js?v=52";
import { raisedPaper } from "./relief.js?v=52";
import { passage } from "./passage.js?v=52";
import * as THREE from "./vendor/three.module.min.js";
import {
  CARD_W,
  CARD_H,
  CARD_THICKNESS,
  SHEET_W,
  SHEET_H,
  SHEET_THICKNESS,
  BEND_SEGMENTS,
  OPEN_MAX,
  LAYER_BACKING_DEPTH,
  layerZ,
  layerFrame,
} from "./layout.js";
import { captureBendBuffers, applyBow } from "./bend.js";
import {
  stepHinge,
  stepSpring,
  LAYOUT_SPRING,
  LAYOUT_BEND_AMP,
  HINGE_SPRING_REDUCED,
} from "./motion.js";
import {
  createInsideLeftCanvas,
  createInsideRightBaseCanvas,
  createBlankSheetCanvas,
  createBackCanvas,
  createSnowfallCanvas,
  createSnowMaskCanvas,
  createCardShadowTexture,
  buildPaperNormalTile,
  CARD_SHADOW_PAD_X,
  CARD_SHADOW_PAD_Y,
  CARD_SHADOW_OFFSET,
} from "./surfaces.js?v=52";
import { createLampGate } from "./lampGate.js";
import {
  DEFAULT_WINTER_LIVE,
  createLiveRuntime,
  kickMovers,
  stepLive,
  packMoverUniforms,
  resolveLiveTap,
  coverLocalToPx,
  coverPxToLocal,
  installMoverShader,
} from "./live.js";
import { createFestivalAtlas, createCardParticles, createSparkleTexture, createGlintTexture } from "./particles.js?v=52";
import { fitStage, nearLimit } from "./framing.js?v=52";
import { drawCardSlotsOnSheet } from "./slotText.js?v=52";

/* ── Constants mirrored from the engine ── */

const CAMERA_FOV = 30;
const LAYER_BACKING_TONE = new THREE.Color(0.74, 0.7, 0.64);
const BOW_AMP = LAYOUT_BEND_AMP;

const ORBIT_LIMIT = { yaw: 1.15, pitch: 0.6 };
const ORBIT_PER_PX = { yaw: 0.0065, pitch: 0.005 };
const COAST_DAMPING = 5;

/** Default winter-moonlight atmosphere when layout omits glow/particles/live. */
const DEFAULT_WINTER = {
  snowArea: [218, 140, 504, 655],
  glow: { at: [418, 640], color: "#ffd27a", size: 0.5, intensity: 0.68, flicker: true },
  particles: { kind: "snow", area: [218, 140, 504, 655], count: 40, size: 0.15 },
};

/* ── Asset loading (same-origin, relative) ── */

function makeTexture(source, anisotropy, isColor = true) {
  const tex = new THREE.Texture(source);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function surfaceTextures(normalImg, surfaceImg, anisotropy) {
  return {
    normal: makeTexture(normalImg, anisotropy, false),
    surface: makeTexture(surfaceImg, anisotropy, false),
  };
}

function putSurface(mat, s) {
  mat.normalMap = s.normal;
  mat.normalScale.set(1, 1);
  mat.roughnessMap = s.surface;
  mat.metalnessMap = s.surface;
  mat.roughness = 1;
  mat.metalness = 1;
}

function parseColor(value, fallback) {
  if (typeof value === "number") return value;
  if (typeof value === "string") return new THREE.Color(value).getHex();
  return fallback;
}

/* ── The scene ── */

export function createStudio(canvas) {
  if (!canvas || typeof canvas.getContext !== "function") {
    throw new Error("createScene: a canvas element is required");
  }

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  // Set the drawing buffer only after the stage has been measured.
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = .945;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  renderer.setClearAlpha(0);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = createRoomEnvironment();
  const envRT = pmrem.fromScene(environment, 0.04);
  // The environment is fixed. Release the conversion buffers immediately.
  pmrem.dispose();
  const retired=new Set();
  environment.traverse(node=>{
    if (node.geometry) retired.add(node.geometry);
    if (node.material) retired.add(node.material);
  });
  retired.forEach(resource=>resource.dispose());
  const turns = passage(renderer,canvas);
  const glintTex = createGlintTexture();
  const glowTex = makeTexture(makeGlowCanvas(), maxAnisotropy);
  const sparkleTex = createSparkleTexture();
  const filigreeTex = makeTexture(makeFiligreeCanvas(), maxAnisotropy);
  const paperNormalTex = makeTexture(
    pixelsToCanvas(buildPaperNormalTile(512, 24)),
    maxAnisotropy,
    false,
  );
  paperNormalTex.wrapS = THREE.RepeatWrapping;
  paperNormalTex.wrapT = THREE.RepeatWrapping;
  paperNormalTex.repeat.set(3.5, 3.5 * (CARD_H / CARD_W));

  let lastW=0, lastH=0, lastDpr=0;
  let scale=1;
  return {
    renderer,envRT,paperNormalTex,glintTex,glowTex,sparkleTex,filigreeTex,maxAnisotropy,turns,
    fit(w,h) {
      // Clamp very large and high-DPI surfaces, preserving higher density
      // for readable type on small phone displays without exceeding mobile VRAM.
      const dpr=Math.min(Math.max(w<=680?1.65:1.38,window.devicePixelRatio||1),w<=680?1.85:2.0, Math.sqrt(1600000/(w*h))) * scale;
      if(w===lastW && h===lastH && dpr===lastDpr) return;
      lastW=w; lastH=h; lastDpr=dpr;
      if (renderer.setDrawingBufferSize) renderer.setDrawingBufferSize(w,h,dpr);
      else {renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);}
    },
    tune(multiplier) {
      const next=Math.max(.69,Math.min(1,scale*multiplier));
      if(next===scale) return false;
      scale=next; return true;
    },
    dispose() {
      turns.dispose();
      for(const resource of [paperNormalTex,glintTex,glowTex,sparkleTex,filigreeTex,envRT,renderer]) resource.dispose();
    }
  };
}

export async function createScene(canvas, card, options = {}) {
  const shared = options.studio;
  const studio = shared || createStudio(canvas);
  const {renderer,envRT,paperNormalTex,glintTex,glowTex,sparkleTex,filigreeTex,maxAnisotropy}=studio;
  const assets = options.assets || await localAssets();
  const shadowTex=makeTexture(createCardShadowTexture(assets.id),maxAnisotropy);
  const tilt=angleFor(assets.id);
  const {layout,baseImg,coverReliefImgs,itemImages,motifImg,backMotifImg}=assets;
  const scene = new THREE.Scene();
  scene.background = null;
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.25;

  scene.add(new THREE.AmbientLight(0xfff6ec, 0.88));
  scene.add(new THREE.HemisphereLight(0xfffaf2, 0xd4c2b2, 0.46));
  const key = new THREE.DirectionalLight(0xfff6e6, 1.78);
  key.position.set(6.2, 4.5, 2.45);
  key.castShadow = true;
  const shadowSize=canvas.clientWidth>680?768:512;
  key.shadow.mapSize.set(shadowSize,shadowSize);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 20;
  key.shadow.camera.left = -4;
  key.shadow.camera.right = 4;
  key.shadow.camera.top = 4;
  key.shadow.camera.bottom = -4;
  key.shadow.bias = -0.0006;
  scene.add(key);
  const keyTarget = new THREE.Object3D();
  scene.add(keyTarget);
  key.target = keyTarget;
  const rim = new THREE.DirectionalLight(0xdce8ff, 0.65);
  rim.position.set(-5.5, -2.0, 2.8);
  scene.add(rim);

  /* Card body: three bendable boxes + pointer lamp + LampGate. */
  const outer = new THREE.Group();
  const center = new THREE.Group();
  outer.add(center);
  scene.add(outer);

  const lampGate = createLampGate();
  // Pointer lamp moves across the card face so foil & relief glint sharply.
  const hoverLamp = new THREE.PointLight(0xfff6e5, 0, 1.9, 1.4);
  hoverLamp.position.set(CARD_W / 2, 0, 0.55);
  center.add(hoverLamp);

  const edge = new THREE.MeshPhysicalMaterial({
    color: 0xd8bd86,
    roughness: 0.48,
    metalness: 0.45,
    normalMap: paperNormalTex,
    normalScale: new THREE.Vector2(0.9, 0.9),
  });
  const cover = new THREE.MeshStandardMaterial({
    roughness: 0.62,
    metalness: 0.55,
    normalMap: paperNormalTex,
    normalScale: new THREE.Vector2(0.35, 0.35),
  });
  const insideLeft = new THREE.MeshPhysicalMaterial({
    roughness: 0.88,
    metalness: 0.04,
    normalMap: paperNormalTex,
    normalScale: new THREE.Vector2(0.42, 0.42),
  });
  insideLeft.color = new THREE.Color(0xffffff);
  const insideRightBase = new THREE.MeshPhysicalMaterial({
    roughness: 0.88,
    metalness: 0.04,
    normalMap: paperNormalTex,
    normalScale: new THREE.Vector2(0.40, 0.40),
  });
  const insideRightSheet = new THREE.MeshPhysicalMaterial({
    roughness: 0.84,
    metalness: 0.03,
    normalMap: paperNormalTex,
    normalScale: new THREE.Vector2(0.23, 0.23),
  });
  const back = new THREE.MeshStandardMaterial({
    roughness: 0.88,
    metalness: 0.04,
    normalMap: paperNormalTex,
    normalScale: new THREE.Vector2(0.42, 0.42),
  });

  // Order matters: moverShader replaces onBeforeCompile; lampGate chains onto it.
  const moverShader = installMoverShader(cover, 940, 1316);
  const inkUniform = { value: 1 };
  const sheetBaseUniform = { value: new THREE.Color(card?.insideTheme?.sheetPaper || "#faf4e6") };
  insideRightSheet.onBeforeCompile = (shader) => {
    shader.uniforms.uInkReveal = inkUniform;
    shader.uniforms.uSheetBase = sheetBaseUniform;
    shader.fragmentShader = "uniform float uInkReveal;\nuniform vec3 uSheetBase;\n" + shader.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
      #ifdef USE_MAP
      if (uInkReveal < 0.999) {
        vec3 warmSheet = mix(uSheetBase, diffuseColor.rgb, 0.22);
        float inkMask = smoothstep(0.055, 0.175, length(diffuseColor.rgb - uSheetBase))
          * step(0.075, vMapUv.x) * step(vMapUv.x, 0.925)
          * step(0.075, vMapUv.y) * step(vMapUv.y, 0.925);
        bool sealZone = vMapUv.y < 0.165 && abs(vMapUv.x - 0.5) < 0.105;
        float revealLine = sealZone
          ? smoothstep(0.72, 0.95, uInkReveal)
          : smoothstep(0.0, 0.22, uInkReveal * 1.18 - (0.91 - vMapUv.y));
        diffuseColor.rgb = mix(diffuseColor.rgb, warmSheet, inkMask * (1.0 - revealLine));
      }
      #endif`
    );
  };
  insideRightSheet.customProgramCacheKey = () => "ink-reveal-sheet";
  for (const m of [edge, cover, insideLeft, insideRightBase, insideRightSheet, back]) {
    lampGate.install(m);
  }
  const winParallax = installWindowParallax(cover, assets.id);

  const rightGeo = trim(new THREE.BoxGeometry(CARD_W, CARD_H, CARD_THICKNESS, 80, 1, 1),assets.id,false);
  const rightMesh = new THREE.Mesh(rightGeo, [edge, edge, edge, edge, insideRightBase, back]);
  rightMesh.position.set(CARD_W / 2, 0, 0);
  rightMesh.castShadow = true;
  rightMesh.receiveShadow = true;
  center.add(rightMesh);

  const sheetGeo = trim(new THREE.BoxGeometry(SHEET_W, SHEET_H, SHEET_THICKNESS, 80, 1, 1),assets.id,true);
  const sheetMesh = new THREE.Mesh(sheetGeo, [edge, edge, edge, edge, insideRightSheet, edge]);
  sheetMesh.position.set(CARD_W / 2, 0, CARD_THICKNESS * 0.5 + 0.005);
  sheetMesh.castShadow = true;
  sheetMesh.receiveShadow = true;
  center.add(sheetMesh);

  const frontPivot = new THREE.Group();
  frontPivot.position.set(0, 0, CARD_THICKNESS * 0.5 + 0.026);
  center.add(frontPivot);

  const frontGeo = trim(new THREE.BoxGeometry(CARD_W, CARD_H, CARD_THICKNESS, 80, 1, 1),assets.id,false);
  const coverMesh = new THREE.Mesh(frontGeo, [edge, edge, edge, edge, cover, insideLeft]);
  coverMesh.position.set(CARD_W / 2, 0, CARD_THICKNESS * 0.5);
  coverMesh.castShadow = true;
  coverMesh.receiveShadow = true;
  frontPivot.add(coverMesh);
  // Draw opaque surfaces front to back. Let early depth testing skip the
  // expensive foil and paper shaders under the cover and the insert.
  coverMesh.renderOrder=-2;
  sheetMesh.renderOrder=-1;

  /* Contact shadow on the studio sweep. */
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.85,
  });
  const shadowBuffer = new THREE.Vector2(1, 1);
  shadowMat.onBeforeCompile = shader => {
    shader.uniforms.uShadowBuffer = { value: shadowBuffer };
    shader.fragmentShader = "uniform vec2 uShadowBuffer;\n" + shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `vec2 shadowMargin = min(gl_FragCoord.xy, uShadowBuffer - gl_FragCoord.xy);
       float feather = clamp(min(uShadowBuffer.x, uShadowBuffer.y) * .045, 5., 58.);
       diffuseColor.a *= smoothstep(0., feather, min(shadowMargin.x, shadowMargin.y));
       #include <opaque_fragment>`,
    );
  };
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(CARD_W * CARD_SHADOW_PAD_X, CARD_H * CARD_SHADOW_PAD_Y),
    shadowMat,
  );
  shadowPlane.position.set(CARD_SHADOW_OFFSET.x, CARD_SHADOW_OFFSET.y, CARD_SHADOW_OFFSET.z);
  // Each leaf casts the shadow of its own cut, leaving the valley at
  // the hinge open to the background, even on deeply scalloped cards.
  const flapShadow=new THREE.Mesh(shadowPlane.geometry,shadowMat);
  flapShadow.position.copy(shadowPlane.position);
  flapShadow.visible=false;
  outer.add(shadowPlane,flapShadow);

  /* Load layout.json + art + optional baked relief maps. */
  const coverW=layout.size[0],coverH=layout.size[1];
  moverShader.setSize(coverW,coverH);
  const winterEffects=false;
  let coverReliefOwned = [];
  cover.map = makeTexture(baseImg, maxAnisotropy);
  if (coverReliefImgs) {
    const s = surfaceTextures(coverReliefImgs.normal, coverReliefImgs.surface, maxAnisotropy);
    putSurface(cover, s);
    cover.normalScale.set(0.58, 0.58);
    // Foil on the cover reflects the studio softbox rather than dim dark bronze
    // (mirrors src/lib/card/elementMeshes.ts FOIL_ENV_INTENSITY).
    cover.envMap = envRT.texture;
    cover.envMapIntensity = 0.80;
    coverReliefOwned = [s.normal, s.surface];
  } else {
    cover.metalness = 0.02;
    cover.roughness = 0.84;
  }
  cover.needsUpdate = true;

  if (options.breathe) await options.breathe();
  /* Inside pages + back motif. */
  const backLine =
    layout.backLine !== undefined
      ? layout.backLine
      : winterEffects
        ? "Warm Wishes · Christmas Card"
        : (card && card.title) || "Warm Wishes";
  const insideTheme = {...card.insideTheme,cutId:assets.id};
  if (assets.prints) {
    const [left,right,letter,reverse]=assets.prints;
    insideLeft.map=makeTexture(left,maxAnisotropy);
    insideRightBase.map=makeTexture(right,maxAnisotropy);
    insideRightSheet.map=makeTexture(letter,maxAnisotropy);
    back.map=makeTexture(reverse,maxAnisotropy);
  } else {
    if (motifImg) {
      const first = layout.motifs[0];
      insideLeft.map = makeTexture(
        createInsideLeftCanvas(baseImg, {
          at: first.at || [0.5, 0.44],
          width: first.width ?? 0.52,
          turn: first.turn,
          crop: motifImg,
        }, insideTheme),
        maxAnisotropy,
      );
      if (options.breathe) await options.breathe();
      const backMotif = layout.motifs[1] || first;
      back.map = makeTexture(
        createBackCanvas(
          baseImg,
          {
            at: backMotif.at || [0.5, 0.72],
            width: backMotif.width ?? 0.16,
            turn: backMotif.turn,
            crop: backMotifImg,
          },
          backLine,
          insideTheme,
        ),
        maxAnisotropy,
      );
    } else {
      insideLeft.map = makeTexture(createInsideRightBaseCanvas(insideTheme), maxAnisotropy);
      back.map = makeTexture(createBackCanvas(null, null, backLine, insideTheme), maxAnisotropy);
    }
    insideLeft.needsUpdate = true;
    insideRightBase.map = makeTexture(createInsideRightBaseCanvas(insideTheme), maxAnisotropy);
    insideRightBase.needsUpdate = true;
    back.needsUpdate = true;
    if (options.breathe) await options.breathe();
    const sheetCanvas = createBlankSheetCanvas(insideTheme);
    await drawCardSlotsOnSheet(sheetCanvas, card);
    insideRightSheet.map = makeTexture(sheetCanvas, maxAnisotropy);
    insideRightSheet.needsUpdate = true;

  }

  if (options.breathe) await options.breathe();
  /* ── Inside-Left Interactive 3D Pop-Up Stage ── */
  const insideStage = new THREE.Group();
  insideStage.position.set(0, 0, -CARD_THICKNESS * 0.5 - 0.004);
  insideStage.rotation.y = Math.PI;
  coverMesh.add(insideStage);

  const insidePopMeshes = [];
  let primaryRig, accentRig, primaryDepth, accentDepth;
  function popRig(index,w,h) {
    const item=itemImages.find(it=>it.spec.src===layout.motifs[index].src);
    return item ? rigCutout(item,{cx:0,cy:0,w,h},index,true) : null;
  }
  let insidePrimaryMesh = null;
  let insideAccentMesh = null;
  let insideGlowLight = null;
  let insideGlowSprite = null;
  let insideFiligreeMesh = null;
  let insideReaction = 0;
  let insideReactionType = insideTheme.reaction || "spin";
  let insideGlowColorHex = parseColor(insideTheme.glowColor || "#ffd27a", 0xffd27a);

  if (motifImg) {
    const aspect1 = motifImg.height / Math.max(1, motifImg.width);
    const popW = Math.min(1.22, 1.44 / aspect1, 1.06 / Math.sqrt(aspect1));
    const popH = popW * aspect1;
    const popMap = makeTexture(motifImg, maxAnisotropy);
    const popMat = new THREE.MeshStandardMaterial({
      map: popMap,
      emissive: new THREE.Color(insideGlowColorHex),
      emissiveMap: popMap,
      emissiveIntensity: 0.08,
      roughness: 0.56,
      metalness: 0.25,
      envMap: envRT.texture,
      envMapIntensity: 0.85,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
    });
    primaryRig=popRig(0,popW,popH);
    const popGeo=primaryRig?.geo || new THREE.PlaneGeometry(popW,popH);
    insidePrimaryMesh = new THREE.Mesh(popGeo, popMat);
    insidePrimaryMesh.position.set(0, 0.14, 0.02);
    insidePrimaryMesh.castShadow = false;

    // Backing thickness layer for crisp 3D depth on the inside pop-up!
    const popBackMat = new THREE.MeshStandardMaterial({
      map: popMap,
      color: LAYER_BACKING_TONE,
      roughness: 0.9,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
    });
    const popBack = new THREE.Mesh(popGeo, popBackMat);
    popBack.position.z = -0.016;
    insidePrimaryMesh.add(popBack);

    // Independent star glint on the inside centerpiece
    const popGlintMat = new THREE.SpriteMaterial({
      map: glintTex,
      color: 0xfff5d6,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const popGlint = new THREE.Sprite(popGlintMat);
    popGlint.position.set(popW * 0.22, popH * 0.2, 0.035);
    popGlint.scale.set(0.26, 0.26, 1);
    insidePrimaryMesh.add(popGlint);
    insidePrimaryMesh.userData.glint = popGlint;

    insideStage.add(insidePrimaryMesh);
    primaryDepth=raisedPaper(insideStage,insidePrimaryMesh,popBack,motifImg,.038);
    insideFiligreeMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.44, 1.44),
      new THREE.MeshBasicMaterial({
        map: filigreeTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    insideFiligreeMesh.position.set(0, 0.14, 0.018);
    insideStage.add(insideFiligreeMesh);
    insidePopMeshes.push(insidePrimaryMesh);

    if (backMotifImg && backMotifImg !== motifImg) {
      const aspect2 = backMotifImg.height / Math.max(1, backMotifImg.width);
      const accW = Math.min(0.62, 0.52 / Math.sqrt(aspect2));
      const accH = accW * aspect2;
      const accMap = makeTexture(backMotifImg, maxAnisotropy);
      const accMat = new THREE.MeshStandardMaterial({
        map: accMap,
        emissive: new THREE.Color(insideGlowColorHex),
        emissiveMap: accMap,
        emissiveIntensity: 0.06,
        roughness: 0.6,
        metalness: 0.22,
        envMap: envRT.texture,
        envMapIntensity: 0.8,
        alphaTest: 0.45,
        side: THREE.DoubleSide,
      });
      accentRig=popRig(1,accW,accH);
      insideAccentMesh=new THREE.Mesh(accentRig?.geo || new THREE.PlaneGeometry(accW,accH),accMat);
      insideAccentMesh.position.set(0.58, -0.34, 0.04);
      insideStage.add(insideAccentMesh);
      const accBack=new THREE.Mesh(insideAccentMesh.geometry,new THREE.MeshStandardMaterial({
        map:accMap,color:LAYER_BACKING_TONE,roughness:.88,alphaTest:.45,side:THREE.DoubleSide
      }));
      insideAccentMesh.add(accBack);
      accentDepth=raisedPaper(insideStage,insideAccentMesh,accBack,backMotifImg,.024);
      insidePopMeshes.push(insideAccentMesh);
    }

    // Warm interactive inside light & soft halo plane (parallel to page so it NEVER clips!)
    const inGlowMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      color: insideGlowColorHex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    insideGlowSprite = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 1.48), inGlowMat);
    insideGlowSprite.position.set(0, 0.14, 0.028);
    insideStage.add(insideGlowSprite);

    insideGlowLight = new THREE.PointLight(insideGlowColorHex, 0, 2.8);
    // Keep the light count constant during a flip to avoid a shader recompile.
    insideGlowLight.position.set(0, .14, -.55 - CARD_THICKNESS * .5);
    coverMesh.add(insideGlowLight);
  }

  if (options.breathe) await options.breathe();
  /* Raised paper-cut pieces: each with its own relief, foil, and LampGate floor=1. */
  const lifted = itemImages.map((item, idx) => {
    const f = layerFrame(item.spec.box, item.img.width, item.img.height);
    const rig = rigCutout(item,f,idx);
    const geo = rig.geo;
    const map = makeTexture(item.img, maxAnisotropy);
    let mat;
    const owned = [];
    if (item.reliefImgs) {
      const relief = surfaceTextures(item.reliefImgs.normal, item.reliefImgs.surface, maxAnisotropy);
      mat = new THREE.MeshStandardMaterial({
        map,
        normalMap: relief.normal,
        metalnessMap: relief.surface,
        roughnessMap: relief.surface,
        normalScale: new THREE.Vector2(0.56, 0.56),
        emissive: new THREE.Color(0xffe1a0),
        emissiveMap: map,
        emissiveIntensity: 0.0,
        metalness: 1,
        roughness: 1,
        envMap: envRT.texture,
        envMapIntensity: .82,
        alphaTest: 0.5,
      });
      owned.push(relief.normal, relief.surface);
    } else {
      mat = new THREE.MeshStandardMaterial({
        map,
        roughness: 0.8,
        metalness: 0,
        alphaTest: 0.5,
      });
    }
    const inscribed = item.spec.id.startsWith("ribbon-");
    if (inscribed) {
      mat.normalScale.set(.105, .105);
      mat.metalness = .24;
      mat.roughnessMap = null;
      mat.roughness = .72;
      mat.envMapIntensity = .6;
    }
    lampGate.install(mat, inscribed ? .14 : 1);
    const backingMat = new THREE.MeshStandardMaterial({
      map,
      color: LAYER_BACKING_TONE,
      roughness: 0.9,
      alphaTest: 0.5,
    });
    owned.push(backingMat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const backing = new THREE.Mesh(geo, backingMat);
    backing.position.z = -LAYER_BACKING_DEPTH;
    backing.castShadow = false;
    mesh.add(backing);

    // Individual irregular star-glint sprite for each ornament
    const glintMat = new THREE.SpriteMaterial({
      map: glintTex,
      color: 0xfff5d8,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const glintSprite = new THREE.Sprite(glintMat);
    const randGlintOffset = () => rig.pin(glintSprite,inscribed);
    glintSprite.visible = false;
    randGlintOffset();
    glintSprite.scale.set(0.18, 0.18, 1);
    mesh.add(glintSprite);
    owned.push(glintMat);

    coverMesh.add(mesh);
    return {
      mesh,
      rig,
      baseZ: item.spec.lift,
      bob: item.spec.bob || 0,
      phase: idx * 1.7 + Math.random() * 4.0,
      impulse: 0,
      geometry: geo,
      material: mat,
      texture: map,
      owned,
      bend: captureBendBuffers(geo),
      glintSprite,
      inscribed,
      randGlintOffset,
      glintWait: idx === 0 ? .08 : .32 + idx*.38 + Math.random() * .3,
      glintDur: 0.55 + Math.random() * 0.85,
      glintTimer: 0,
      glintPeak: 0.65 + Math.random() * 0.35,
    };
  });

  /* Living-card spec: explicit layout.live, or bundled winter-moonlight default. */
  const liveSpec =
    layout.live !== undefined ? layout.live : winterEffects ? DEFAULT_WINTER_LIVE : null;
  const liveRt = liveSpec ? createLiveRuntime(liveSpec) : null;
  if (liveSpec) {
    moverShader.setMovers(packMoverUniforms(liveSpec, liveRt));
  }

  if (options.breathe) await options.breathe();
  /* Ambient particles: explicit layout.particles, or winter snow default. */
  const particleSpec =
    layout.particles !== undefined
      ? layout.particles
      : winterEffects
        ? DEFAULT_WINTER.particles
        : null;
  let snowfallTex = null;
  let snowfallMat = null;
  let snowfallMesh = null;
  let cardParticles = null, festivalAtlas = null;
  let particleBounds = { xMin: 0.45, xMax: 2.15, yMin: -0.9, yMax: 1.2 };

  if (particleSpec) {
    const area = particleSpec.area || [160, 120, coverW - 320, coverH - 360];
    particleBounds = {
      xMin: (area[0] / coverW) * CARD_W,
      xMax: ((area[0] + area[2]) / coverW) * CARD_W,
      yMax: (0.5 - area[1] / coverH) * CARD_H,
      yMin: (0.5 - (area[1] + area[3]) / coverH) * CARD_H,
    };
    festivalAtlas=createFestivalAtlas(particleSpec.kind);
    cardParticles = createCardParticles({
      atlas:festivalAtlas,
      kind: particleSpec.kind || "snow",
      count: particleSpec.count,
      size: particleSpec.size,
      color: particleSpec.color !== undefined ? parseColor(particleSpec.color, 0xffffff) : undefined,
      opacity: particleSpec.opacity,
      z: CARD_THICKNESS + 0.04,
      bounds: particleBounds,
      portrait: true,
    });
    frontPivot.add(cardParticles.points);

    // Continuous living inside-spread festival particles when opened!
    var insideParticleBounds = { xMin: -1.14, xMax: 1.14, yMin: -.87, yMax: 1.13 };
    var insideParticles = createCardParticles({
      atlas:festivalAtlas,
      kind: particleSpec.kind || "gold",
      count: Math.max(18, Math.round((particleSpec.count || 34) * 0.62)),
      size: (particleSpec.size || 0.16) * 0.92,
      color: particleSpec.color !== undefined ? parseColor(particleSpec.color, 0xffffff) : undefined,
      opacity: 0.78,
      z: 0.09,
      bounds: insideParticleBounds,
    });
    insideStage.add(insideParticles.points);

  }

  /* Warm glow (candle flame / cottage window / lantern): explicit or winter default. */
  const glowSpec =
    layout.glow !== undefined ? layout.glow : winterEffects ? DEFAULT_WINTER.glow : null;
  let glowSprite = null;
  let glowSpriteMat = null;
  let glowLight = null;
  let glowBaseIntensity = 0.65;
  let glowFlicker = true;
  if (glowSpec && Array.isArray(glowSpec.at)) {
    const glowHex = parseColor(glowSpec.color, 0xffd27a);
    glowBaseIntensity = (glowSpec.intensity ?? 0.68) * .35;
    glowFlicker = glowSpec.flicker !== false;
    glowSpriteMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: glowHex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    glowSprite = new THREE.Sprite(glowSpriteMat);
    const gx = (glowSpec.at[0] / coverW) * CARD_W;
    const gy = (0.5 - glowSpec.at[1] / coverH) * CARD_H;
    glowSprite.position.set(gx, gy, CARD_THICKNESS + 0.045);
    const gs = (glowSpec.size ?? 0.5) * 1.05;
    glowSprite.scale.set(gs, gs, 1);
    frontPivot.add(glowSprite);
    glowLight = new THREE.PointLight(glowHex, glowBaseIntensity, .95);
    glowLight.position.set(gx, gy, CARD_THICKNESS + 0.35);
    frontPivot.add(glowLight);
  }

  /* Golden sparkle burst (fires on card open and live hotspot taps). */
  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const motion = reducedMotion ? 0 : 1;
  const hingeParams=reducedMotion ? HINGE_SPRING_REDUCED : {stiffness:143,damping:18.6};
  const pageSpring={stiffness:LAYOUT_SPRING.stiffness*2.04,damping:LAYOUT_SPRING.damping*1.45};

  const burstCount = reducedMotion ? 0 : 84;
  let visibleFlecks=0, burstLife=0;
  const burstPositions = new Float32Array(burstCount * 3);
  const burstVelocities = new Float32Array(burstCount * 3);
  const burstGeo = new THREE.BufferGeometry();
  burstGeo.setAttribute("position", new THREE.BufferAttribute(burstPositions, 3));
  const burstMat = new THREE.PointsMaterial({
    size: 0.17,
    color: 0xe6ac3c,
    map: sparkleTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const burstParticles = new THREE.Points(burstGeo, burstMat);
  burstParticles.frustumCulled=false;
  scene.add(burstParticles);

  let burstTimer = 0;
  function triggerBurst(origin) {
    if (reducedMotion) return;
    const accent=!!origin;
    burstTimer=burstLife=accent?.86:1.34;
    visibleFlecks=accent ? 26 : burstCount;
    burstGeo.setDrawRange(0,visibleFlecks);
    burstMat.size=accent?.105:.155;
    const posAttr=burstGeo.getAttribute("position");
    const offset=Math.random()*Math.PI*2;
    for(let i=0;i<visibleFlecks;i++) {
      const angle=offset+i*2.39996+(Math.random()-.5)*.24;
      const x=Math.cos(angle), y=Math.sin(angle);
      const r=.068+Math.random()*.115;
      posAttr.setXYZ(i, accent ? origin.x+r*x : (Math.random()-.5)*.5,
          accent ? origin.y+r*y : (Math.random()-.5)*2.15,
          accent ? origin.z+.055+Math.random()*.04 : .32+Math.random()*.28);
      const speed=accent ? .32+Math.random()*.85 : .86+Math.random()*1.88;
      burstVelocities[i*3]=x*speed;
      burstVelocities[i*3+1]=y*speed*.86+(accent?.22:.42);
      burstVelocities[i*3+2]=.05+Math.random()*(accent?.52:1.05);
    }
    posAttr.needsUpdate = true;
  }

  /* Camera + framing. */
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 100);
  let stage = fitStage(CARD_W, CARD_H, CAMERA_FOV, 1, 1);
  const raycaster = new THREE.Raycaster();
  const rayNdc = new THREE.Vector2();

  /* Bend buffers for the panels. */
  const bends = {
    cover: captureBendBuffers(frontGeo),
    right: captureBendBuffers(rightGeo),
    sheet: captureBendBuffers(sheetGeo),
  };

  /* Interaction & animation state. */
  let openTarget = 0;
  let hinge = { x: 0, v: 0 };
  let layoutSpring = { x: 0, v: 0 };
  let tiltX = 0;
  let tiltY = 0;
  let orbitX = 0;
  let orbitY = 0;
  let orbitVX = 0;
  let orbitVY = 0;
  let dragging = false;
  let hoverX = 0;
  let hoverY = 0;
  let pointerOver = false;
  let lampWanted = 0;
  let wind = 0;
  const sweepWind = { x: 0, y: 0 };
  let glowFlare = 0;
  let releasedImpulse = 0;
  let greeted = false;
  let disposed = false;
  let rafId = 0;
  let elapsed = 0;
  let lastT = performance.now();
  let lastAngle = Number.NaN;
  let lastBend = Number.NaN;

  function applyTilt(x, y) {
    const nx = Math.min(1, Math.max(-1, Number.isFinite(x) ? x : 0));
    const ny = Math.min(1, Math.max(-1, Number.isFinite(y) ? y : 0));
    tiltX = ny * 0.6;
    tiltY = nx * 0.9;
  }

  function pickSpread(clientX, clientY) {
    if (!openTarget || hinge.x < OPEN_MAX * .72) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    rayNdc.set(((clientX - rect.left) / rect.width) * 2 - 1, 1 - 2 * (clientY - rect.top) / rect.height);
    raycaster.setFromCamera(rayNdc, camera);
    return raycaster.intersectObjects([coverMesh, ...insidePopMeshes, sheetMesh, rightMesh], false)[0];
  }

  function raycastCard(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    rayNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -(2 * ((clientY - rect.top) / rect.height)) + 1,
    );
    raycaster.setFromCamera(rayNdc, camera);
    return raycaster.intersectObjects([coverMesh, sheetMesh, rightMesh], false).length > 0;
  }

  function raycastCover(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    rayNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -(2 * ((clientY - rect.top) / rect.height)) + 1,
    );
    raycaster.setFromCamera(rayNdc, camera);
    const hits = raycaster.intersectObject(coverMesh, false);
    const hit = hits.find((h) => h.face);
    if (!hit) return null;
    return {
      point: hit.point,
      local: coverMesh.worldToLocal(hit.point.clone()),
    };
  }

  const projected = [rightMesh, coverMesh, sheetMesh];
  const cutouts = lifted.map(layer => layer.mesh);
  const rigByMesh = new Map(lifted.map(layer => [layer.mesh,layer]));
  let hoverSpot = null;
  let lastPick = -1;
  let lastPickName = "";
  const corner = new THREE.Vector3();
  function cameraFloor(inset) {
    // Only these three meshes affect framing. The normal render traversal
    // will update the decorations after their poses have been applied.
    outer.updateWorldMatrix(true,false);
    center.updateWorldMatrix(false,false);
    frontPivot.updateWorldMatrix(false,false);
    for(const mesh of projected) mesh.updateWorldMatrix(false,false);
    return nearLimit(stage, inset, projected, corner);
  }

  function resize() {
    const parent = canvas.parentElement;
    const w = Math.max(1, parent.clientWidth);
    const h = Math.max(1, parent.clientHeight);
    stage = fitStage(CARD_W, CARD_H, CAMERA_FOV, w, h);
    parent.dataset.stacked = String(stage.reading > 0);
    parent.style.setProperty("--read-h", stage.reading + "px");
    parent.querySelector(".writing").tabIndex = stage.reading > 0 ? 0 : -1;
    studio.fit(w,h);
    shadowBuffer.set(canvas.width || w, canvas.height || h);
    camera.clearViewOffset();
    camera.aspect = w / h;
    camera.far = Math.max(100, stage.openZ * 2 + 10);
    camera.updateProjectionMatrix();
  }

  function layoutCard(dt) {
    const wasStill = hinge.v === 0 && layoutSpring.v === 0;
    if (reducedMotion) {
      hinge = { x: openTarget * OPEN_MAX, v: 0 };
      layoutSpring = { x: openTarget, v: 0 };
    } else {
      // Bounded integration steps keep the ease consistent on variable
      // refresh displays, including the last few frames after a reversal.
      const steps=Math.max(1,Math.ceil(dt*120)), slice=dt/steps;
      for(let i=0;i<steps;i++) {
        hinge=stepHinge(hinge,openTarget*OPEN_MAX,slice,hingeParams);
        layoutSpring=stepSpring(layoutSpring,openTarget,pageSpring,slice);
      }
      if (Math.abs(hinge.x - openTarget * OPEN_MAX) + Math.abs(hinge.v) < .0002) hinge = {x: openTarget * OPEN_MAX, v: 0};
      if (Math.abs(layoutSpring.x - openTarget) + Math.abs(layoutSpring.v) < .0002) layoutSpring = {x: openTarget, v: 0};
    }
    const angle = hinge.x;
    const progress = THREE.MathUtils.clamp(angle / OPEN_MAX, 0, 1);

    const bowMix = progress === 1 ? 0 : Math.sin(progress * Math.PI);
    const bend = BOW_AMP * bowMix;
    if (wasStill && bend === 0 && lastBend === 0 && angle === lastAngle) return progress;
    lastBend = bend;
    lastAngle = angle;

    frontPivot.rotation.y = -angle;
    applyBow(frontGeo, CARD_W, bend, bends.cover);

    applyBow(rightGeo, CARD_W, bend * 0.35, bends.right);
    // Both layers share the spine and bend radius. Using the narrower
    // insert width here would pull its centre through the backing mid-turn.
    applyBow(sheetGeo, CARD_W, bend * 0.35, bends.sheet);

    const shade = 1 - 0.45 * bowMix;
    insideLeft.color.setRGB(1, 1, 1).multiplyScalar(shade);
    insideRightBase.color.setRGB(1, 1, 1).multiplyScalar(1 - 0.28 * (1 - shade));

    center.position.x = (-CARD_W / 2) * (1 - layoutSpring.x);

    const hingeX=center.position.x+CARD_SHADOW_OFFSET.x;
    shadowPlane.position.x=hingeX+CARD_W*.5;
    const extent=Math.max(0,-Math.cos(angle));
    flapShadow.visible=extent>.002;
    flapShadow.position.x=hingeX-CARD_W*.5*extent;
    flapShadow.scale.x=extent;
    return progress;
  }

  let outgoing = 0, entryWave = 0, sealSparkled = true, focusTarget = 0, focusPos = 0;
  const yawLimit = () => (openTarget > 0.5 ? 1.22 : Math.PI);
  function frame(now, arrival = 0) {
    if (disposed) return;
    const dt = Math.max(0,Math.min(0.05, (now - lastT) / 1000));
    lastT = now;
    elapsed += dt * motion;

    // Gentle landing greeting once the cover is on screen.
    if (!greeted && !reducedMotion && elapsed > 0.45 && liveSpec && liveRt) {
      greeted = true;
      if (liveSpec.greet && liveSpec.greet.length) {
        kickMovers(liveRt, liveSpec.greet, 0.75);
      }
    }

    const progress = layoutCard(dt);
    const openFade = 1 - Math.min(1, progress * 1.4);

    // Inertia coasting after a drag release.
    if (!dragging && (orbitVX !== 0 || orbitVY !== 0)) {
      const decay = Math.exp(-COAST_DAMPING * dt);
      const step = (1 - decay) / COAST_DAMPING;
      orbitY = THREE.MathUtils.clamp(
        orbitY + orbitVX * ORBIT_PER_PX.yaw * step,
        -yawLimit(),
        yawLimit(),
      );
      orbitX = THREE.MathUtils.clamp(
        orbitX + orbitVY * ORBIT_PER_PX.pitch * step,
        -ORBIT_LIMIT.pitch,
        ORBIT_LIMIT.pitch,
      );
      orbitVX *= decay;
      orbitVY *= decay;
      if (Math.hypot(orbitVX, orbitVY) < 5) {
        orbitVX = 0;
        orbitVY = 0;
      }
    }

    // Wind & flare decay smoothly.
    const windDecay = Math.exp(-dt * 4.5);
    wind *= windDecay;
    sweepWind.x *= windDecay;
    sweepWind.y *= windDecay;
    glowFlare = Math.max(0, glowFlare - dt * 1.25);

    // Subtle floating breath while closed; rock-steady while open for reading.
    const floatFactor = openFade * motion;
    if (entryWave > 0) entryWave = Math.max(0, entryWave - dt * .92);
    const entryArc = Math.sin(entryWave * Math.PI), entryEase = entryWave * entryWave * (3 - 2 * entryWave);
    if (openTarget > .5 && progress > .34 && inkUniform.value < 1) {
      inkUniform.value = Math.min(1, inkUniform.value + dt * .94);
      if (!sealSparkled && inkUniform.value >= .82) {
        sealSparkled = true;
        triggerBurst(center.localToWorld(new THREE.Vector3(CARD_W * .5, -SHEET_H * .38, .05)));
        options.onSealStamp?.();
      }
    }
    const openArc = progress > .005 && progress < .995 ? Math.sin(progress * Math.PI) : 0;
    const heroYaw = (openTarget > .5 ? -.225 : -.075) * openArc * motion;
    const heroPitch = (openTarget > .5 ? -.055 : 0) * openArc * motion;
    const openLive = (1 - openFade) * motion;
    const floatY = (Math.sin(elapsed * 1.84) * .033 + Math.sin(elapsed*.83)*.011) * floatFactor - .13 * entryEase;
    const floatRotZ = (tilt*.022+Math.sin(elapsed * 1.25)*.009)*floatFactor;
    const baseRotX = 0.012 * openFade;
    const baseRotY = (tilt*.056 + .045 * motion * Math.sin(elapsed * 1.07)) * openFade;

    const targetRotX = baseRotX + heroPitch + .13 * entryEase + tiltX * (.42 + .58 * openFade) + orbitX + hoverY * (.06 * openFade + .048 * openLive) + .007 * Math.cos(elapsed * .95) * openLive;
    const targetRotY = baseRotY + heroYaw - .34 * entryEase + tiltY * (.42 + .58 * openFade) + orbitY + hoverX * (.08 * openFade + .082 * openLive) + .014 * Math.sin(elapsed * .82) * openLive;
    const ease = reducedMotion ? 1 : 1 - Math.exp(-dt * (dragging?26:10));
    outer.position.y += (floatY - outer.position.y) * ease;
    outer.rotation.x += (targetRotX - outer.rotation.x) * ease;
    outer.rotation.y -= outgoing;
    outer.rotation.y += (targetRotY - outer.rotation.y) * ease;
    outgoing = arrival * .58;
    outer.rotation.y += outgoing;
    outer.position.x = arrival * 1.72;
    outer.position.z = -Math.abs(arrival) * .34;
    outer.scale.setScalar((1 - .09 * Math.abs(arrival)) * (1 - .08 * entryEase));
    outer.rotation.z += (floatRotZ - outer.rotation.z) * ease;

    // Key light target drifts slightly with pointer so paper relief shimmers.
    keyTarget.position.x = THREE.MathUtils.lerp(
      keyTarget.position.x,
      (hoverX + orbitY * 0.4) * 1.2,
      1 - Math.exp(-dt * 4),
    );
    keyTarget.position.y = THREE.MathUtils.lerp(
      keyTarget.position.y,
      (-hoverY - orbitX * 0.4) * 0.9,
      1 - Math.exp(-dt * 4),
    );

    // Pointer lamp eases in/out and updates its view-space gate uniform.
    let targetLamp = pointerOver ? lampWanted * (progress < .4 ? 1 : .74) : 0;
    if (entryArc > .01 || (openTarget > .5 && openArc > .05)) {
      const sweep = entryArc > .01 ? 1 - entryWave : progress;
      hoverLamp.position.set(CARD_W * (1.12 - 1.44 * sweep), .52 - 1.04 * sweep, .58);
      targetLamp = Math.max(targetLamp, Math.max(entryArc * 1.26, openArc * .90));
    }
    hoverLamp.intensity = THREE.MathUtils.lerp(
      hoverLamp.intensity,
      targetLamp,
      1 - Math.exp(-dt * 8),
    );

    // Move the projection, not the paper. Picking uses the same shifted lens.
    const slide = THREE.MathUtils.clamp(layoutSpring.x, 0, 1);
    const inset = stage.reading * slide;
    const zTarget = THREE.MathUtils.lerp(stage.closedZ, stage.openZ, slide);
    const zEase = reducedMotion ? 1 : 1 - Math.exp(-dt * 11);
    const dolly = THREE.MathUtils.lerp(camera.position.z, zTarget, zEase);
    focusPos += ((openTarget > .5 ? focusTarget : 0) - focusPos) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 9.5));
    const zoomMix = Math.abs(focusPos) * slide;
    camera.position.x = focusPos * CARD_W * .48 * slide;
    const zoomedTarget = zTarget * (1 - .36 * zoomMix);
    const zoomedDolly = THREE.MathUtils.lerp(camera.position.z, zoomedTarget, zEase);
    camera.position.z = (Math.abs(arrival) > .001 || zoomMix > .015) ? zoomedDolly : Math.max(zoomedDolly, cameraFloor(inset));
    if (stage.reading && (!camera.view?.enabled || camera.view.offsetY!==inset/2)) camera.setViewOffset(stage.w, stage.h, 0, inset / 2, stage.w, stage.h);

    // Living movers on the cover.
    if (liveRt && !reducedMotion && progress < 0.95) {
      stepLive(liveRt, dt * motion, wind);
      moverShader.writePose(liveRt);
    }

    // Candle / window glow: organic flicker + tap flare.
    if (glowLight && glowSprite && glowSpriteMat) {
      const flick =
        reducedMotion || !glowFlicker
          ? 1
          : 1 +
            Math.sin(elapsed * 5.2) * 0.07 +
            Math.sin(elapsed * 13.7) * 0.04 +
            Math.sin(elapsed * 1.9) * 0.05;
      const flare = 1 + glowFlare * 1.6;
      glowLight.intensity = glowBaseIntensity * flick * flare * (0.15 + 0.85 * openFade);
      glowSprite.visible = progress < 0.7;
      glowSpriteMat.opacity = Math.min(1, 0.33 * flick * flare * (0.2 + 0.8 * openFade));
    }

    // Ambient particles (snow / gold motes / petals), carried by pointer wind.
    if (cardParticles) {
      cardParticles.points.visible = progress < 0.9;
      cardParticles.points.material.opacity =
        (particleSpec.opacity ?? (particleSpec.kind === "gold" ? 0.85 : 0.92)) * openFade;
      if (openFade > 0) cardParticles.update(dt,elapsed,particleBounds,sweepWind,motion);
    }
    if (snowfallMat && snowfallMesh && snowfallTex) {
      snowfallMat.opacity = 0.9 * openFade;
      snowfallMesh.visible = progress < 0.9;
      if (!reducedMotion) snowfallTex.offset.y = (snowfallTex.offset.y - dt * 0.02) % 1;
    }

    // The original sheet curve and each local hinge share the same basis.
    // Fade micro-motion as the cover swings past edge-on, keep the page curl.
    const impulse = releasedImpulse;
    releasedImpulse = Math.max(0, releasedImpulse - dt * 1.8);
    for (const lm of lifted) {
      lm.mesh.visible=progress < .71;
      if (!lm.mesh.visible) continue;
      if (!reducedMotion) {
        const strength=Math.max(0,1-progress*2.85);
        if (strength>0 || lm.rig.dirty) {
          lm.rig.pose(elapsed,dt,strength,wind,impulse,hoverSpot,lm.glintSprite);
          if (progress>0) {
            lm.bend.basePositions.set(lm.geometry.attributes.position.array);
            lm.bend.baseNormals.set(lm.geometry.attributes.normal.array);
          }
        }
        if (progress>0) applyBow(lm.geometry,CARD_W,lastBend,lm.bend);

        // Irregular stochastic individual ornament sparkle (never synchronized!)
        if (openFade > 0.15) {
          if (lm.glintTimer > 0) {
            lm.glintTimer = Math.max(0, lm.glintTimer - dt);
            const u = 1 - lm.glintTimer / lm.glintDur;
            const pulse = Math.pow(Math.sin(Math.PI * u), 1.55) * lm.glintPeak * openFade;
            if (lm.material && "emissiveIntensity" in lm.material) {
              lm.material.emissiveIntensity = pulse * (lm.inscribed ? .07 : .21);
            }
            if (lm.glintSprite) {
              lm.glintSprite.visible = true;
              lm.glintSprite.material.opacity=pulse*.84;
              const sc = .055 + pulse * Math.min(.26,.57*lm.geometry.parameters.width);
              lm.glintSprite.scale.set(sc, sc, 1);
              lm.glintSprite.material.rotation = u * 1.4;
            }
            if (lm.glintTimer <= 0) {
              lm.glintWait = 0.55 + Math.random() * 3.8;
              lm.glintDur = 0.5 + Math.random() * 0.9;
              lm.glintPeak = 0.62 + Math.random() * 0.38;
              lm.randGlintOffset();
            }
          } else {
            lm.glintWait -= dt;
            if (lm.material && "emissiveIntensity" in lm.material) lm.material.emissiveIntensity = 0;
            if (lm.glintSprite) lm.glintSprite.visible = false;
            if (lm.glintWait <= 0) {
              lm.glintTimer = lm.glintDur;
            }
          }
        } else {
          if (lm.material && "emissiveIntensity" in lm.material) lm.material.emissiveIntensity = 0;
          if (lm.glintSprite) lm.glintSprite.visible = false;
        }
      }
    }

    // Inside-Left 3D Pop-Up Diorama & Living Open-Card Atmosphere!
    const openShow = THREE.MathUtils.clamp((progress - 0.32) / 0.62, 0, 1);
    const popEase = openShow * openShow * (3 - 2 * openShow);
    insideStage.visible = progress > 0.32;
    insideReaction = Math.max(0, insideReaction - dt * 0.95);

    if (!reducedMotion && popEase>0) {
      primaryRig?.pose(elapsed,dt,popEase,0,insideReaction,null,null);
      accentRig?.pose(elapsed,dt,popEase,0,insideReaction,null,null);
    }
    if (insidePrimaryMesh) {
      const reactWave = Math.sin(insideReaction * Math.PI * 3.0) * insideReaction;
      const leap = Math.sin(insideReaction*Math.PI);
      const beat = motion * elapsed;
      const basePopZ = .075 + popEase * (.235 + .047*Math.sin(beat*1.92));
      let extraZ = 0;
      let rotZ = Math.sin(beat * 1.4) * .057 * popEase;
      let rotY = (.13 + Math.sin(beat * 1.32) * .235) * popEase;
      const rotX=(-.106+.08*Math.cos(beat*1.84)-.28*leap)*popEase;
      let liftY = Math.sin(beat * 1.85) * .068 * popEase;
      let scaleMod = 0.86 + 0.14 * popEase;

      if (insideReaction > 0.01) {
        if (insideReactionType === "spin") {
          const phase=1-insideReaction;
          rotY += phase*phase*(3-2*phase) * Math.PI * 2;
          extraZ += Math.sin(insideReaction * Math.PI) * 0.16;
        } else if (insideReactionType === "hop") {
          liftY += Math.abs(Math.sin(insideReaction * Math.PI * 2.5)) * 0.24 * insideReaction;
          rotZ += reactWave * 0.22;
        } else if (insideReactionType === "rise") {
          liftY += Math.sin(insideReaction * Math.PI) * 0.28;
          extraZ += Math.sin(insideReaction * Math.PI) * 0.14;
          scaleMod += Math.sin(insideReaction * Math.PI) * 0.1;
        } else if (insideReactionType === "sway") {
          rotZ += Math.sin(insideReaction * Math.PI * 5.0) * 0.28 * insideReaction;
          extraZ += Math.sin(insideReaction * Math.PI) * 0.1;
        } else {
          // flare / shimmer pulse
          scaleMod += Math.sin(insideReaction * Math.PI) * 0.14;
          extraZ += Math.sin(insideReaction * Math.PI) * 0.15;
          rotZ += reactWave * 0.15;
        }
      }

      // Keep both the raised relief and gold sidewall clear of the page, while tucking gently on right-yaw so right-page text stays unobstructed.
      if(insideReactionType!=="spin")rotY+=.66*reactWave;
      const rightTurn=THREE.MathUtils.clamp((outer.rotation.y-.14)/.82,0,1);
      const tuckZ=1-.34*rightTurn;
      const {width,height}=insidePrimaryMesh.geometry.parameters;
      const clearance=(Math.abs(Math.sin(rotY))*width+Math.abs(Math.sin(rotX))*height)*scaleMod*.5+.09;
      const distance=Math.max(clearance,(basePopZ+extraZ)*tuckZ+.24*leap);
      insidePrimaryMesh.position.set(.028*Math.sin(beat*1.38)-.19*rightTurn*popEase,.14+liftY,distance);
      insidePrimaryMesh.rotation.set(rotX,rotY,rotZ);
      insidePrimaryMesh.scale.setScalar(scaleMod);
      insidePrimaryMesh.material.emissiveIntensity = (0.07 + 0.05 * Math.sin(elapsed * 2.2) + insideReaction * 0.55) * popEase;

      if(popEase>0)primaryDepth(popEase);
      if (insideFiligreeMesh) {
        insideFiligreeMesh.position.set(-outer.rotation.y*.05-.10*rightTurn*popEase,.14-outer.rotation.x*.035,.018+.114*popEase*tuckZ);
        insideFiligreeMesh.rotation.z=elapsed*.085;
        insideFiligreeMesh.scale.setScalar(.90+.10*popEase+insideReaction*.05);
        insideFiligreeMesh.material.opacity=.74*popEase;
      }
      const pg = insidePrimaryMesh.userData.glint;
      if (pg) {
        const gPulse = Math.max(0, Math.sin(elapsed * 2.6) * 0.5 + 0.35 + insideReaction * 0.85) * popEase;
        pg.material.opacity = Math.min(0.95, gPulse * 0.72);
        const gs = 0.16 + gPulse * 0.18;
        pg.scale.set(gs, gs, 1);
        pg.material.rotation = elapsed * 0.55;
      }
    }

    if (insideAccentMesh) {
      const t=motion*elapsed;
      const echo=Math.sin(insideReaction*Math.PI);
      const rightTurnAcc=THREE.MathUtils.clamp((outer.rotation.y-.14)/.82,0,1);
      insideAccentMesh.position.set(
        .55 - .33*rightTurnAcc*popEase + .063*Math.sin(t*1.45)*popEase + echo*.09,
        -.30 + .065*Math.cos(t*1.82)*popEase + .19*echo,
        (.058 + popEase*(.39+.048*Math.sin(t*2.06)+.24*echo))*(1-.45*rightTurnAcc));
      insideAccentMesh.rotation.set(-.17*popEase,-.21+.21*Math.cos(t*1.45)-.68*echo,
        .095*Math.sin(t*1.7)+.4*echo);
      insideAccentMesh.scale.setScalar(.8+.2*popEase+echo*.16);
      if(popEase>0)accentDepth(popEase);
    }

    if (insideGlowSprite && insideGlowLight) {
      const pulse = 0.75 + 0.25 * Math.sin(elapsed * 2.4) + insideReaction * 1.45;
      insideGlowSprite.material.opacity = Math.min(0.78, 0.13 * pulse * popEase);
      const s = 1.25 + insideReaction * 0.65;
      insideGlowSprite.scale.set(s, s, 1);
      insideGlowLight.intensity = (0.12 + insideReaction * .74) * popEase;
    }

    if (typeof insideParticles !== "undefined" && insideParticles) {
      insideParticles.points.visible = progress > 0.35;
      insideParticles.points.material.opacity = 0.82 * popEase;
      if (popEase > 0) insideParticles.update(dt,elapsed,insideParticleBounds,sweepWind,motion);
    }

    // Golden sparkle burst.
    if (burstTimer > 0) {
      burstTimer = Math.max(0, burstTimer - dt);
      const bAttr = burstGeo.getAttribute("position");
      for (let i = 0; i < visibleFlecks; i += 1) {
        const bx = bAttr.getX(i) + burstVelocities[i * 3] * dt;
        const by = bAttr.getY(i) + burstVelocities[i * 3 + 1] * dt;
        const bz = bAttr.getZ(i) + burstVelocities[i * 3 + 2] * dt;
        burstVelocities[i * 3 + 1] -= 0.75 * dt;
        bAttr.setXYZ(i, bx, by, bz);
      }
      bAttr.needsUpdate = true;
      const life=burstTimer/burstLife;
      burstMat.opacity=.79*Math.min(1,(1-life)*16)*life*(2-life);
    } else {
      burstMat.opacity = 0;
    }

    burstParticles.visible = burstTimer>0;
    // Refresh the depth pass at full rate for moving geometry. In the open
    // pose only the diorama moves, and it has its own projected silhouettes.
    // Tiny breathing angles used to invalidate the map on every idle frame.
    const shifting=dragging || Math.abs(arrival)>.001 ||
      Math.abs(outer.rotation.x-targetRotX)+Math.abs(outer.rotation.y-targetRotY)+
      Math.abs(keyTarget.position.x-(hoverX+orbitY*.4)*1.2)+
      Math.abs(keyTarget.position.y-(-hoverY-orbitX*.4)*.9)>.006;
    const settled=hinge.v===0 && layoutSpring.v===0;
    key.shadow.autoUpdate = !settled || shifting ||
      now-lastShadowTime >= (progress===1 ? 130 : 32);
    if(key.shadow.autoUpdate || key.shadow.needsUpdate)lastShadowTime=now;
    lampGate.update(hoverLamp, camera);
    winParallax.update(coverMesh, camera);
    renderer.render(scene, camera);
    if (!shared) rafId = requestAnimationFrame(frame);
  }

  let resizeObserver=null;
  if (!shared) {
    resize();
    window.addEventListener("resize",resize);
    if (canvas.parentElement && typeof ResizeObserver !== "undefined") {
      resizeObserver=new ResizeObserver(resize);
      resizeObserver.observe(canvas.parentElement);
    }
  }
  // Preserve the last live frame while the replacement is assembled.
  if (options.prepare !== false) {
    // The 14 chapters share the material/light topology. Reuse programs on
    // later selections without the async poll delay on non-KHR devices.
    if (studio.compiled && renderer.compile) renderer.compile(scene,camera);
    else {
      await renderer.compileAsync(scene,camera);
      studio.compiled=true;
    }
  }
  let lastShadowTime=-Infinity;
  let visited=false;
  function activate(opened=false) {
    if(visited) {
      dragging=pointerOver=false;
      hoverSpot=null;
      orbitX=orbitY=orbitVX=orbitVY=tiltX=tiltY=hoverX=hoverY=lampWanted=0;
      hoverLamp.intensity=outgoing=wind=sweepWind.x=sweepWind.y=0;
      lastAngle=lastBend=NaN;
      lastPick=-1; lastPickName='';
      glowFlare=releasedImpulse=insideReaction=burstTimer=entryWave=focusTarget=focusPos=0;
      inkUniform.value=1; sealSparkled=true;
      camera.position.x=0;
      outer.position.set(0,0,0);
      outer.rotation.set(0,0,0);
      outer.scale.setScalar(1);
      keyTarget.position.set(0,0,0);
      if(!reducedMotion) {
        primaryRig?.pose(0,0,0);
        accentRig?.pose(0,0,0);
        for(const lm of lifted) {
          lm.rig.pose(0,0,0);
          lm.glintTimer=0;
          lm.glintSprite.visible=false;
          lm.material.emissiveIntensity=0;
        }
      }
    }
    visited=true;
    key.shadow.needsUpdate=true;
    openTarget = opened ? 1 : 0;
    hinge = {x: openTarget * OPEN_MAX, v: 0};
    layoutSpring = {x: openTarget, v: 0};
    resize();
    camera.position.set(0,0,opened ? stage.openZ : stage.closedZ);
    lastT=performance.now();
  }
  if (!shared) {
    activate();
    rafId=requestAnimationFrame(t=>{lastT=t;frame(t);});
  }
  return {
    resize,frame,activate,
    isTurning(){return Math.abs(hinge.x-openTarget*OPEN_MAX)>.005 || Math.abs(layoutSpring.x-openTarget)>.005;},
    greetEntry(){if(!reducedMotion)entryWave=1;},
    setFocus(page=0){focusTarget=openTarget>.5?Math.max(-1,Math.min(1,page)):0;},
    getFocus(){return focusTarget;},
    get activeCutout(){return lastPickName;},
    async upload(cancelled,yieldFrame) {
      if (!renderer.initTexture) return;
      // Spread large texture transfers across repaints for subsequent cards.
      const textures=new Set();
      scene.traverse(node=>{
        if (!node.material) return;
        const mats=Array.isArray(node.material)?node.material:[node.material];
        for (const m of mats) {
          for (const key of ["map","normalMap","roughnessMap","metalnessMap","emissiveMap"]) {
            if(m[key]) textures.add(m[key]);
          }
        }
      });
      let start=performance.now();
      for (const texture of textures) {
        if(cancelled()) return;
        renderer.initTexture(texture);
        if (performance.now()-start>2.0 || (texture.image?.width||0)>=800) {
          await yieldFrame();
          start=performance.now();
        }
      }
    },
    tapCutout(clientX,clientY) {
      if(openTarget || hinge.x>.25 || Math.abs(outer.rotation.y)>1.45 || !raycastCard(clientX,clientY)) return false;
      for(const hit of raycaster.intersectObjects(cutouts,false)) {
        const layer=rigByMesh.get(hit.object);
        if(!layer.rig.contains(hit.uv)) continue;
        lastPickName=layer.rig.id;
        const now = performance.now();
        if(now-lastPick<180) return true;
        lastPick=now;
        if (!reducedMotion) {
          layer.rig.kick();
          layer.glintTimer=layer.glintDur=.72;
          layer.glintPeak=1;
          glowFlare=.42;
          triggerBurst(hit.point);
        }
        return true;
      }
      return false;
    },
    /** Open (true) or close (false) the cover; it hinges left, spring-driven. */
    setOpen(open) {
      const next = open ? 1 : 0;
      if (next !== openTarget) {
        if (next === 1) { triggerBurst(); inkUniform.value = reducedMotion ? 1 : 0; sealSparkled = reducedMotion; }
        else { insideReaction = 0; burstTimer = 0; focusTarget = 0; }
        dragging = false;
        orbitX = 0;
        orbitY = 0;
        orbitVX = 0;
        orbitVY = 0;
      }
      openTarget = next;
    },
    /** Normalized tilt, each -1..1: x yaws the card, y pitches it. */
    setTilt(x, y) {
      applyTilt(x, y);
    },
    /** Feed pointer hover + sweep velocity (px/s) for Pointer Lamp & wind. */
    setPointer(clientX, clientY, over, vxPx = 0, vyPx = 0) {
      pointerOver = Boolean(over);
      if (!pointerOver) {
        hoverX = 0;
        hoverY = 0;
        lampWanted = 0;
        hoverSpot=null;
        return;
      }
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        hoverX = THREE.MathUtils.clamp(((clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
        hoverY = THREE.MathUtils.clamp(((clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
      }
      if (Number.isFinite(vxPx)) {
        wind = THREE.MathUtils.clamp(wind + vxPx * 0.0011, -1, 1);
        sweepWind.x = THREE.MathUtils.clamp(sweepWind.x + vxPx * 0.005, -4, 4);
      }
      if (Number.isFinite(vyPx)) {
        sweepWind.y = THREE.MathUtils.clamp(sweepWind.y - vyPx * 0.005, -4, 4);
      }
      const hit = openTarget > .5 ? pickSpread(clientX, clientY) : raycastCover(clientX, clientY);
      hoverSpot = (!openTarget && hit?.local) ? hit.local : null;
      if (hit) {
        // Place the pointer lamp just above the card surface where the cursor points.
        const inCenter = center.worldToLocal(hit.point.clone());
        hoverLamp.position.set(inCenter.x, inCenter.y, CARD_THICKNESS + 0.52);
        lampWanted = 1.02;
      } else {
        lampWanted = 0;
      }
    },
    /** Free drag-orbit: delta pixels from drag start relative to base orbit. */
    setOrbit(rotX, rotY, isDragging = true) {
      dragging = Boolean(isDragging);
      orbitX = THREE.MathUtils.clamp(Number.isFinite(rotX) ? rotX : 0, -ORBIT_LIMIT.pitch, ORBIT_LIMIT.pitch);
      orbitY = THREE.MathUtils.clamp(Number.isFinite(rotY) ? rotY : 0, -yawLimit(), yawLimit());
      if (dragging) {
        orbitVX = 0;
        orbitVY = 0;
      }
    },
    recenter() {
      dragging = pointerOver = false;
      hoverSpot=null;
      focusTarget=0;
      hoverX = hoverY = lampWanted = tiltX = tiltY = 0;
      orbitX = orbitY = orbitVX = orbitVY = 0;
    },
    isTurned() {
      return Math.abs(orbitX) + Math.abs(orbitY) > .001 || Math.abs(orbitVX) + Math.abs(orbitVY) > 5;
    },
    /** Return current orbit radians so the host can drag smoothly from it. */
    getOrbit() {
      return { x: orbitX, y: orbitY };
    },
    /** Release drag with pointer velocity (px/s) for inertia coasting + jiggle. */
    releaseOrbit(vxPx = 0, vyPx = 0) {
      dragging = false;
      orbitVX = THREE.MathUtils.clamp(Number.isFinite(vxPx) ? vxPx : 0, -1800, 1800);
      orbitVY = THREE.MathUtils.clamp(Number.isFinite(vyPx) ? vyPx : 0, -1800, 1800);
      releasedImpulse = Math.max(
        releasedImpulse,
        THREE.MathUtils.clamp(Math.hypot(orbitVX, orbitVY) / 1400, 0, 0.7),
      );
    },
    /** True when the pointer lands on the card (cover or inside pages). */
    hitCard(clientX, clientY) {
      return raycastCard(clientX, clientY);
    },
    hitLetter(clientX, clientY) {
      const hit = pickSpread(clientX, clientY);
      return Boolean(hit && (hit.object === sheetMesh || hit.object === rightMesh));
    },
    surprise() {
      if (!openTarget || !insidePrimaryMesh) return false;
      insideReaction=motion;
      if(motion) {
        primaryRig?.kick(.64);
        accentRig?.kick(.52);
      }
      triggerBurst(insidePrimaryMesh.getWorldPosition(new THREE.Vector3()));
      return true;
    },
    tapInside(clientX, clientY) {
      // The entire left page including the printed cue is a generous touch target.
      const hit = pickSpread(clientX, clientY);
      if (!hit || hit.object === rightMesh || hit.object === sheetMesh) return false;
      return this.surprise();
    },
    /**
     * Test a quick tap against live cover hotspots (candle glow, bells, flowers).
     * Returns true when a hotspot handled the tap (stay closed & play reaction);
     * returns false when the host should flip the card.
     */
    tapAt(clientX, clientY) {
      if (openTarget > 0.5 || !liveSpec || !liveRt) return false;
      const hit = raycastCover(clientX, clientY);
      if (!hit) return false;
      const px = coverLocalToPx(hit.local, coverW, coverH);
      const res = resolveLiveTap(liveSpec, px.x, px.y);
      if (res.kind === "glow") {
        glowFlare = 1;
        if (liveSpec.glowKick) kickMovers(liveRt, liveSpec.glowKick, 1.15);
        releasedImpulse = Math.max(releasedImpulse, 0.45);
        triggerBurst(hit.point);
        return true;
      }
      if (res.kind === "tap") {
        if (res.tap.kick) kickMovers(liveRt, res.tap.kick, 1.1);
        if (res.tap.lift) releasedImpulse = Math.max(releasedImpulse, 0.55);
        if (res.tap.sparkle) {
          const loc = coverPxToLocal(res.tap.sparkle, coverW, coverH);
          const pt = coverMesh.localToWorld(new THREE.Vector3(loc.x, loc.y, CARD_THICKNESS + 0.06));
          triggerBurst(pt);
        } else {
          triggerBurst(hit.point);
        }
        return true;
      }
      return false;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (!shared) { cancelAnimationFrame(rafId); window.removeEventListener("resize",resize); }
      if (resizeObserver) resizeObserver.disconnect();
      for (const lm of lifted) {
        lm.mesh.removeFromParent();
        lm.geometry.dispose();
        lm.texture.dispose();
        lm.material.dispose();
        for (const o of lm.owned) o.dispose();
      }
      for (const t of coverReliefOwned) t.dispose();
      frontGeo.dispose();
      rightGeo.dispose();
      sheetGeo.dispose();
      if (cardParticles) cardParticles.dispose();
      festivalAtlas?.dispose();
      if (typeof insideParticles !== "undefined" && insideParticles) {
        insideParticles.points.removeFromParent();
        insideParticles.dispose();
      }
      const owned = new Set();
      insideStage.traverse(node => {
        if (node.isMesh) owned.add(node.geometry);
        if (node.material) {
          owned.add(node.material);
          if (node.material.map && node.material.map !== glintTex && node.material.map !== glowTex && node.material.map !== filigreeTex) owned.add(node.material.map);
        }
      });
      for (const resource of owned) resource.dispose();
      insideGlowLight?.dispose();
      key.shadow.dispose();

      if (snowfallMesh && snowfallMat && snowfallTex) {
        snowfallMesh.geometry.dispose();
        snowfallMat.alphaMap && snowfallMat.alphaMap.dispose();
        snowfallMat.dispose();
        snowfallTex.dispose();
      }
      if (glowSpriteMat) {
        glowSpriteMat.dispose();
      }
      if (glowLight) glowLight.dispose();
      burstGeo.dispose();
      burstMat.dispose();
      hoverLamp.dispose();
      shadowPlane.geometry.dispose();
      shadowMat.dispose();
      for (const m of [edge, cover, insideLeft, insideRightBase, insideRightSheet, back]) {
        m.dispose();
      }
      shadowTex.dispose();
      cover.map && cover.map.dispose();
      insideLeft.map && insideLeft.map.dispose();
      insideRightBase.map && insideRightBase.map.dispose();
      back.map && back.map.dispose();
      insideRightSheet.map && insideRightSheet.map.dispose();
      if (!shared) studio.dispose();
      outer.removeFromParent();
      const parent = canvas.parentElement;
      if (!shared && parent) {
        parent.style.removeProperty("--read-h");
        delete parent.dataset.stacked;
      }
    },
  };
}

/* ── Helpers that need DOM or pixels ── */

function pixelsToCanvas(pixels) {
  const size = Math.round(Math.sqrt(pixels.length / 4));
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) ctx.putImageData(new ImageData(pixels, size, size), 0, 0);
  return canvas;
}

const WINDOW_SPECS = {
  "card-01": { kind: 1, rect: [4.70, 5.285, 3.31, 3.645], aux: [0.54, 0, 0, 0], anchor: [4.70, 4.65, 0.855], wall: "#f2e1c3" },
  "card-02": { kind: 2, rect: [4.70, 4.14, 2.92, 8.10], aux: [0, 0, 0, 0], anchor: [4.70, 2.50, 0.858], wall: "#f6ead6" },
  "card-03": { kind: 3, rect: [4.70, 4.69, 3.04, 3.35], aux: [1.35, 2.54, 6.84, 2.10], anchor: [4.70, 3.00, 0.855], wall: "#f5ead4" },
  "card-04": { kind: 4, rect: [4.70, 4.66, 2.98, 2.98], aux: [0, 0, 0, 0], anchor: [4.62, 3.60, 0.868], wall: "#eef1ea" },
  "card-05": { kind: 1, rect: [4.70, 4.82, 3.56, 2.72], aux: [0.42, 0, 0, 0], anchor: [4.70, 3.55, 0.855], wall: "#f0f2e6" },
  "card-06": { kind: 5, rect: [4.70, 4.70, 2.96, 3.32], aux: [5.20, 0, 0, 0], anchor: [4.70, 1.85, 0.862], wall: "#efe0c2" },
  "card-07": { kind: 4, rect: [4.70, 4.66, 2.98, 2.98], aux: [0, 0, 0, 0], anchor: [4.70, 3.75, 0.855], wall: "#eef3ef" },
  "card-08": { kind: 2, rect: [4.70, 4.14, 2.92, 8.10], aux: [0, 0, 0, 0], anchor: [4.70, 2.40, 0.862], wall: "#f0e1c4" },
  "card-09": { kind: 4, rect: [4.70, 4.66, 2.98, 2.98], aux: [0, 0, 0, 0], anchor: [4.70, 3.95, 0.855], wall: "#f1e1c2" },
  "card-10": { kind: 6, rect: [4.70, 10.20, 2.32, 8.46], aux: [0.46947156, 0.88294759, 0, 0], anchor: [4.70, 4.35, 0.858], wall: "#f6e7cb" },
  "card-11": { kind: 2, rect: [4.70, 4.14, 2.92, 8.10], aux: [0, 0, 0, 0], anchor: [4.70, 3.85, 0.855], wall: "#f4e6d2" },
  "card-12": { kind: 2, rect: [4.70, 4.14, 2.92, 8.10], aux: [0, 0, 0, 0], anchor: [4.70, 2.10, 0.862], wall: "#efe1c6" },
  "card-13": { kind: 5, rect: [4.70, 4.70, 2.96, 3.32], aux: [5.20, 0, 0, 0], anchor: [4.70, 3.35, 0.855], wall: "#f3e2c3" },
  "card-14": { kind: 1, rect: [4.70, 4.90, 3.60, 2.75], aux: [0.68, 0, 0, 0], anchor: [4.70, 2.70, 0.862], wall: "#f2e1c4" },
};

function installWindowParallax(material, cardId) {
  const spec = WINDOW_SPECS[cardId] || WINDOW_SPECS["card-01"];
  const uniforms = {
    uWinKind: { value: spec.kind },
    uWinRect: { value: new THREE.Vector4(...spec.rect) },
    uWinAux: { value: new THREE.Vector4(...spec.aux) },
    uWinAnchor: { value: new THREE.Vector3(...spec.anchor) },
    uCamLocal: { value: new THREE.Vector3(0, 0, 4.8) },
    uWallColor: { value: new THREE.Color(spec.wall) },
    uGoldLipColor: { value: new THREE.Color("#ecc676") },
  };
  const prev = material.onBeforeCompile;
  const prevKey = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    prev.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    if (shader.vertexShader) {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vCoverLocal;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvCoverLocal = transformed;");
    }
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vCoverLocal;
uniform int uWinKind;
uniform vec4 uWinRect;
uniform vec4 uWinAux;
uniform vec3 uWinAnchor;
uniform vec3 uCamLocal;
uniform vec3 uWallColor;
uniform vec3 uGoldLipColor;

float gcSdRRect(vec2 p, vec2 c, vec2 b, float r) {
  vec2 q = abs(p - c) - (b - vec2(r));
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float gcSdEllipse(vec2 p, vec2 c, vec2 r) {
  vec2 n = (p - c) / r;
  float k0 = length(n);
  float k1 = length(n / r);
  return (k0 * (k0 - 1.0)) / max(k1, 1e-4);
}
// All SDF coordinates are scaled by 0.01 (0..9.40 x 0..13.16) so squared lengths stay < 180 (100% fp16/mediump mobile-GPU safe!).
float gcWinSdf(vec2 p) {
  if (uWinKind == 1) return gcSdRRect(p, uWinRect.xy, uWinRect.zw, uWinAux.x);
  if (uWinKind == 2) {
    float topC = length(p - uWinRect.xy) - uWinRect.z;
    float cyBox = 0.5 * (uWinRect.y + uWinRect.w);
    float hhBox = 0.5 * (uWinRect.w - uWinRect.y);
    vec2 q = abs(p - vec2(uWinRect.x, cyBox)) - vec2(uWinRect.z, hhBox);
    float boxD = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    return min(topC, boxD);
  }
  if (uWinKind == 3) {
    float d0 = gcSdRRect(p, uWinRect.xy, uWinRect.zw, uWinAux.x);
    float d1 = gcSdEllipse(p, vec2(uWinRect.x, uWinAux.y), vec2(uWinAux.w, 1.40));
    float d2 = gcSdEllipse(p, vec2(uWinRect.x, uWinAux.z), vec2(uWinAux.w, 1.40));
    return min(d0, min(d1, d2));
  }
  if (uWinKind == 4) return length(p - uWinRect.xy) - uWinRect.z;
  if (uWinKind == 5) {
    vec2 a = abs(p - uWinRect.xy);
    return max(max(a.x - uWinRect.z, a.y - uWinRect.w), (a.x + a.y - uWinAux.x) * 0.70710678);
  }
  float qx = abs(p.x - uWinRect.x);
  float qy = uWinRect.y - p.y;
  float r = length(vec2(qx, qy));
  float sA = uWinAux.x;
  float cA = uWinAux.y;
  float proj = clamp(qx * sA + qy * cA, uWinRect.z, uWinRect.w);
  float segD = length(vec2(qx - sA * proj, qy - cA * proj));
  float angOut = qx * cA - qy * sA;
  float radOut = max(uWinRect.z - r, r - uWinRect.w);
  if (angOut <= 0.0 && radOut <= 0.0) return -min(-angOut, -radOut);
  return angOut <= 0.0 ? radOut : segD;
}`,
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
#ifdef USE_MAP
float gcOpenMask = 0.0;
float gcWallMask = 0.0;
float gcGoldLip = 0.0;
vec2 gcWallGrad = vec2(0.0, 1.0);
if (uWinKind > 0) {
  vec2 coverU = uCoverPx * 0.01;
  vec2 pFront = vec2(vMapUv.x, 1.0 - vMapUv.y) * coverU;
  float dFront = gcWinSdf(pFront);
  if (dFront < -0.0025) {
    gcOpenMask = smoothstep(-0.0035, -0.019, dFront);
    float dzCam = uCamLocal.z - vCoverLocal.z;
    float frontFace = smoothstep(0.05, 0.28, dzCam);
    vec2 pDir = clamp(
      vec2(vCoverLocal.x - uCamLocal.x, -(vCoverLocal.y - uCamLocal.y)) * (frontFace / max(0.32, dzCam)),
      vec2(-1.32),
      vec2(1.32)
    );
    const float WALL_DEPTH = 0.23;
    const float PHOTO_DEPTH = 0.58;
    vec2 pBack = pFront + pDir * WALL_DEPTH;
    float dBack = gcWinSdf(pBack);
    gcWallMask = smoothstep(-0.021, -0.0015, dBack);

    vec2 pPhoto = pFront + pDir * PHOTO_DEPTH;
    vec2 pSample = uWinAnchor.xy + (pPhoto - uWinAnchor.xy) * uWinAnchor.z;
    float dSample = gcWinSdf(pSample);
    if (dSample > -0.11) {
      vec2 sg = vec2(
        gcWinSdf(pSample + vec2(0.015, 0.0)) - gcWinSdf(pSample - vec2(0.015, 0.0)),
        gcWinSdf(pSample + vec2(0.0, 0.015)) - gcWinSdf(pSample - vec2(0.0, 0.015))
      );
      float sgl = max(length(sg), 1e-4);
      float excess = dSample + 0.11;
      float pull = excess - 0.06 * (1.0 - exp(-excess / 0.06));
      pSample -= (sg / sgl) * pull;
    }

    vec2 photoUv = vec2(pSample.x / coverU.x, 1.0 - pSample.y / coverU.y);
    vec3 photoCol = texture2D(map, clamp(photoUv, vec2(0.002), vec2(0.998))).rgb;

    float dBaked = gcWinSdf(pSample - vec2(0.06, 0.09));
    float aStatic = 0.38 * smoothstep(-0.25, 0.18, dBaked);
    photoCol = min(vec3(1.0), photoCol / max(0.46, pow(1.0 - aStatic, 1.75)));

    float dCast = gcWinSdf(pPhoto + vec2(0.095, -0.135) + pDir * 0.05);
    float castAmt = smoothstep(-0.22, 0.07, dCast) * 0.36;
    float cavityAo = smoothstep(-0.18, 0.0, dBack) * 0.11;
    float shadeAmt = clamp(castAmt + cavityAo, 0.0, 0.48);
    photoCol = mix(photoCol, photoCol * vec3(0.32, 0.25, 0.20), shadeAmt);

    vec3 interiorCol = photoCol;
    if (gcWallMask > 0.001) {
      vec2 wg = vec2(
        gcWinSdf(pBack + vec2(0.015, 0.0)) - gcWinSdf(pBack - vec2(0.015, 0.0)),
        gcWinSdf(pBack + vec2(0.0, 0.015)) - gcWinSdf(pBack - vec2(0.0, 0.015))
      );
      gcWallGrad = wg / max(length(wg), 1e-4);
      float wallT = clamp((-0.011 - dFront) / max(0.01, dBack - dFront), 0.0, 1.0);
      gcGoldLip = smoothstep(0.27, 0.0, wallT);
      float bevelLight = clamp((-gcWallGrad.x) * 0.62 + gcWallGrad.y * 0.78, -1.0, 1.0);
      vec3 wallCol = uWallColor * (0.78 + 0.24 * (0.5 + 0.5 * bevelLight)) * (1.0 - 0.22 * wallT);
      wallCol = mix(wallCol, uGoldLipColor, 0.64 * gcGoldLip);
      interiorCol = mix(photoCol, wallCol, gcWallMask);
    }
    diffuseColor.rgb = mix(diffuseColor.rgb, interiorCol, gcOpenMask);
  }
}
#endif`,
      )
      .replace(
        "#include <metalnessmap_fragment>",
        `#include <metalnessmap_fragment>
#ifdef USE_MAP
if (gcOpenMask > 0.001) {
  roughnessFactor = mix(roughnessFactor, mix(0.54, 0.36, gcWallMask * gcGoldLip), gcOpenMask);
  metalnessFactor = mix(metalnessFactor, 0.56 * gcWallMask * gcGoldLip, gcOpenMask);
}
#endif`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
#ifdef USE_MAP
if (gcOpenMask > 0.001) {
  vec3 flatPhotoN = normalize(mix(nonPerturbedNormal, normal, 0.22));
  #ifdef USE_NORMALMAP_TANGENTSPACE
    vec3 bevelWorldN = normalize(tbn * normalize(vec3(-gcWallGrad.x * 0.85, gcWallGrad.y * 0.85, 0.58)));
  #else
    vec3 bevelWorldN = nonPerturbedNormal;
  #endif
  normal = normalize(mix(normal, mix(flatPhotoN, bevelWorldN, gcWallMask), gcOpenMask));
}
#endif`,
      );
  };
  material.customProgramCacheKey = () => `${prevKey()}|recessed-window-v52`;
  material.needsUpdate = true;
  return {
    update(mesh, cam) {
      mesh.updateWorldMatrix(true, false);
      cam.updateMatrixWorld();
      uniforms.uCamLocal.value.setFromMatrixPosition(cam.matrixWorld);
      mesh.worldToLocal(uniforms.uCamLocal.value);
    },
  };
}

function makeFiligreeCanvas() {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const cx = size / 2, cy = size / 2;
    const veil = ctx.createRadialGradient(cx, cy, 40, cx, cy, 232);
    veil.addColorStop(0, "rgba(255, 246, 220, 0.10)");
    veil.addColorStop(0.72, "rgba(232, 188, 108, 0.08)");
    veil.addColorStop(1, "rgba(232, 188, 108, 0)");
    ctx.fillStyle = veil;
    ctx.beginPath();
    ctx.arc(cx, cy, 232, 0, Math.PI * 2);
    ctx.fill();

    const gold = ctx.createLinearGradient(40, 40, size - 40, size - 40);
    gold.addColorStop(0, "rgba(196, 144, 72, 0.72)");
    gold.addColorStop(0.35, "rgba(255, 240, 186, 0.92)");
    gold.addColorStop(0.68, "rgba(212, 162, 84, 0.80)");
    gold.addColorStop(1, "rgba(255, 236, 178, 0.88)");

    ctx.strokeStyle = gold;
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    ctx.arc(cx, cy, 214, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([5, 8]);
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(cx, cy, 196, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      const rx = cx + 214 * Math.cos(a), ry = cy + 214 * Math.sin(a);
      if (i % 4 === 0) {
        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(a);
        ctx.fillStyle = "rgba(255, 244, 198, 0.95)";
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.quadraticCurveTo(1.8, -1.8, 10, 0);
        ctx.quadraticCurveTo(1.8, 1.8, 0, 10);
        ctx.quadraticCurveTo(-1.8, 1.8, -10, 0);
        ctx.quadraticCurveTo(-1.8, -1.8, 0, -10);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = "rgba(232, 188, 106, 0.76)";
        ctx.beginPath();
        ctx.arc(rx, ry, i % 2 ? 2.2 : 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  return canvas;
}

function makeGlowCanvas() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2 - 4);
    g.addColorStop(0, "rgba(255, 245, 200, 0.95)");
    g.addColorStop(0.28, "rgba(255, 208, 110, 0.55)");
    g.addColorStop(0.62, "rgba(255, 180, 75, 0.16)");
    g.addColorStop(1, "rgba(255, 180, 75, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  return canvas;
}

/** RoomEnvironment for PMREM, inlined from three's addon (no remote imports). */
function createRoomEnvironment() {
  const envScene = new THREE.Scene();
  const geometry = new THREE.BoxGeometry();
  geometry.deleteAttribute("uv");
  const roomMaterial = new THREE.MeshStandardMaterial({ side: THREE.BackSide });
  const boxMaterial = new THREE.MeshStandardMaterial();
  const mainLight = new THREE.PointLight(0xffffff, 900, 28, 2);
  mainLight.position.set(0.418, 16.199, 0.3);
  envScene.add(mainLight);
  const room = new THREE.Mesh(geometry, roomMaterial);
  room.position.set(-0.757, 13.219, 0.717);
  room.scale.set(31.713, 28.305, 28.591);
  envScene.add(room);
  const boxes = [
    [-10.906, 2.009, 1.846, 0, -0.195, 2.328, 7.905, 4.651],
    [-5.607, -0.754, -0.758, 0, 0.994, 1.97, 1.534, 3.955],
    [6.167, 0.857, 7.803, 0, 0.561, 3.927, 6.285, 3.687],
    [-2.017, 0.018, 6.124, 0, 0.333, 2.002, 4.566, 2.062],
    [2.291, -0.756, -2.621, 0, -0.286, 1.546, 1.552, 1.496],
    [-2.193, -0.369, -5.547, 0, 0.516, 3.875, 3.482, 2.982],
  ];
  for (const b of boxes) {
    const box = new THREE.Mesh(geometry, boxMaterial);
    box.position.set(b[0], b[1], b[2]);
    box.rotation.set(b[3], b[4], 0);
    box.scale.set(b[5], b[6], b[7]);
    envScene.add(box);
  }
  const lights = [
    [-16.116, 14.37, 8.208, 0.1, 2.428, 2.739, 50],
    [-16.109, 18.021, -8.207, 0.1, 2.425, 2.751, 50],
    [14.904, 12.198, -1.832, 0.15, 4.265, 6.331, 17],
    [-0.462, 8.89, 14.52, 4.38, 5.441, 0.088, 43],
    [3.235, 11.486, -12.541, 2.5, 2.0, 0.1, 20],
    [0, 20, 0, 1, 0.1, 1, 100],
  ];
  for (const l of lights) {
    const light = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
    light.material.color.setScalar(l[6]);
    light.position.set(l[0], l[1], l[2]);
    light.scale.set(l[3], l[4], l[5]);
    envScene.add(light);
  }
  // Warm front studio softbox + gentle bounce panel facing the card (+Z) so
  // vertical metallic gold foil reflects warm champagne highlights instead of
  // the dark lower room wall (replaces studio.ts RectAreaLight without addons).
  const softboxes = [
    [-4.2, 4.8, 13.8, 11.0, 8.0, 0.2, 0xfff8ec, 6.5],
    [3.8, 1.4, 14.2, 10.0, 7.5, 0.2, 0xfffaf2, 3.2],
  ];
  for (const s of softboxes) {
    const panel = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({ color: new THREE.Color(s[6]).multiplyScalar(s[7]) }),
    );
    panel.position.set(s[0], s[1], s[2]);
    panel.scale.set(s[3], s[4], s[5]);
    envScene.add(panel);
  }
  return envScene;
}


