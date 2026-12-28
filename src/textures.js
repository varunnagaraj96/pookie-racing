import * as THREE from 'three';

const texLoader = new THREE.TextureLoader();
const pbrCache = new Map();
const canvasCache = new Map();

function assetUrl(rel) {
  const base = (import.meta.env.BASE_URL || './').replace(/\/+$/, '');
  return `${base}/assets/${rel}`;
}

function loadTex(rel, isSRGB, repeatX, repeatY) {
  const tex = texLoader.load(assetUrl(rel));
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return tex;
}

/**
 * Loads real CC0 Poly Haven 1K PBR texture maps (Diffuse + NormalGL + ARM).
 */
export function getPBRSet(name, repeatX = 1, repeatY = 1) {
  const key = `${name}:${repeatX}x${repeatY}`;
  if (pbrCache.has(key)) return pbrCache.get(key);

  const set = {
    map: loadTex(`textures/${name}_diff.jpg`, true, repeatX, repeatY),
    normalMap: loadTex(`textures/${name}_nor.jpg`, false, repeatX, repeatY),
    roughnessMap: loadTex(`textures/${name}_arm.jpg`, false, repeatX, repeatY),
    aoMap: loadTex(`textures/${name}_arm.jpg`, false, repeatX, repeatY)
  };
  pbrCache.set(key, set);
  return set;
}

export function getFloorSet(floorType, length = 420) {
  const repZ = Math.max(8, Math.round(length / 5.5));
  if (floorType === 'marble') return getPBRSet('kitchen', 6, repZ);
  if (floorType === 'patio') return getPBRSet('patio', 5, repZ);
  if (floorType === 'terrazzo') return getPBRSet('terrazzo', 5, repZ);
  return getPBRSet('wood', 5, repZ);
}

export function getWallSet(length = 420) {
  return getPBRSet('wall', Math.max(8, Math.round(length / 8)), 2);
}

export function getWallpaperSet(length = 420) {
  const repX = Math.max(10, Math.round(length / 6));
  const key = `embossed_wp:${repX}`;
  if (pbrCache.has(key)) return pbrCache.get(key);
  const set = {
    map: loadTex('textures/wall_diff.jpg', true, repX, 2),
    normalMap: loadTex('textures/wallpaper_nor.jpg', false, repX * 1.4, 2.5),
    roughnessMap: loadTex('textures/wall_arm.jpg', false, repX, 2),
    aoMap: loadTex('textures/wall_arm.jpg', false, repX, 2)
  };
  pbrCache.set(key, set);
  return set;
}

export function getRugSet(repX = 3, repY = 5) {
  return getPBRSet('rug', repX, repY);
}

export function getGrassSet(length = 420) {
  return getPBRSet('grass', 3, Math.max(12, Math.round(length / 5)));
}

export function getPlushSet(repX = 3, repY = 3) {
  return getPBRSet('plush', repX, repY);
}

/**
 * Engraved wooden alphabet block texture (albedo + bump) for real hard-surface nursery blocks.
 */
export function getAlphabetBlockTex(letter = 'A', tintHex = '#e65c5c') {
  const key = `block:${letter}:${tintHex}`;
  if (canvasCache.has(key)) return canvasCache.get(key);

  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');

  // Warm maple wood base with subtle grain
  ctx.fillStyle = '#e7c99b';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(148,96,42,0.08)' : 'rgba(255,244,224,0.09)';
    ctx.fillRect(0, (i * 6) % size, size, 2 + (i % 3));
  }

  // Painted beveled outer border
  ctx.strokeStyle = tintHex;
  ctx.lineWidth = 22;
  ctx.strokeRect(18, 18, size - 36, size - 36);

  // Recessed inner shadow frame
  ctx.strokeStyle = 'rgba(72,42,18,0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(32, 32, size - 64, size - 64);

  // Carved painted letter
  ctx.fillStyle = tintHex;
  ctx.font = '900 142px "Trebuchet MS", "Arial Rounded MT Bold", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(60,30,10,0.35)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 3;
  ctx.fillText(letter, size / 2, size / 2 + 6);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  // Matching bump map (recessed inner panel + raised letter)
  const b = document.createElement('canvas');
  b.width = b.height = size;
  const bctx = b.getContext('2d');
  bctx.fillStyle = '#d8d8d8';
  bctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#888888';
  bctx.fillRect(30, 30, size - 60, size - 60);
  bctx.fillStyle = '#f2f2f2';
  bctx.font = '900 142px "Trebuchet MS", "Arial Rounded MT Bold", sans-serif';
  bctx.textAlign = 'center';
  bctx.textBaseline = 'middle';
  bctx.fillText(letter, size / 2, size / 2 + 6);

  const bumpMap = new THREE.CanvasTexture(b);
  const res = { map, bumpMap };
  canvasCache.set(key, res);
  return res;
}

/**
 * Embossed metallic gold coin face texture (star emblem + ringed rim + bump).
 */
export function getCoinFaceTex() {
  if (canvasCache.has('coinFace')) return canvasCache.get('coinFace');
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');

  // Rich brushed gold radial sheen
  const g = ctx.createRadialGradient(size * 0.38, size * 0.36, 12, size / 2, size / 2, size * 0.52);
  g.addColorStop(0, '#fff3a8');
  g.addColorStop(0.55, '#f2bd32');
  g.addColorStop(1, '#c58312');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Outer raised rim & inner beaded ring
  ctx.strokeStyle = '#ffec99';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.44, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#a06408';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.37, 0, Math.PI * 2);
  ctx.stroke();

  // Embossed 5-point star in center
  ctx.fillStyle = '#ffe57a';
  ctx.strokeStyle = '#9b5f07';
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? size * 0.27 : size * 0.12;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = size / 2 + Math.cos(a) * r;
    const y = size / 2 + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  // Bump map for raised star and rim
  const b = document.createElement('canvas');
  b.width = b.height = size;
  const bctx = b.getContext('2d');
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, size, size);
  bctx.strokeStyle = '#f0f0f0';
  bctx.lineWidth = 14;
  bctx.beginPath();
  bctx.arc(size / 2, size / 2, size * 0.44, 0, Math.PI * 2);
  bctx.stroke();
  bctx.fillStyle = '#ffffff';
  bctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? size * 0.27 : size * 0.12;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = size / 2 + Math.cos(a) * r;
    const y = size / 2 + Math.sin(a) * r;
    if (i === 0) bctx.moveTo(x, y);
    else bctx.lineTo(x, y);
  }
  bctx.closePath();
  bctx.fill();

  const bumpMap = new THREE.CanvasTexture(b);
  const res = { map, bumpMap };
  canvasCache.set('coinFace', res);
  return res;
}

/**
 * Alpha-dithered fur/fuzz shell texture for the Crumble Beast's layered fuzzy coat.
 */
export function makeFurShellAlpha(density = 0.52, seed = 11) {
  const key = `fur:${density}:${seed}`;
  if (canvasCache.has(key)) return canvasCache.get(key);

  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  let s = seed * 9973;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  const strands = Math.round(size * size * density * 0.28);
  for (let i = 0; i < strands; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.7 + rand() * 1.4;
    const v = 175 + Math.floor(rand() * 80);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  canvasCache.set(key, tex);
  return tex;
}

/**
 * Soft circular radial alpha gradient for grounded contact shadows.
 */
export function makeContactShadowTexture() {
  if (canvasCache.has('contactShadow')) return canvasCache.get('contactShadow');
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(12, 8, 5, 0.58)');
  g.addColorStop(0.5, 'rgba(12, 8, 5, 0.24)');
  g.addColorStop(1, 'rgba(12, 8, 5, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  canvasCache.set('contactShadow', tex);
  return tex;
}

export function makeCandySwirlTexture(c1 = '#ff5e8e', c2 = '#ffffff') {
  const key = `swirl:${c1}:${c2}`;
  if (canvasCache.has(key)) return canvasCache.get(key);
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = c2;
  ctx.fillRect(0, 0, size, size);
  ctx.translate(size / 2, size / 2);
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? c1 : c2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, size * 0.55, (i * Math.PI) / 6, ((i + 1) * Math.PI) / 6);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  canvasCache.set(key, tex);
  return tex;
}

export function makeBannerTexture(text, bg = '#ff5e7e') {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 192);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(0, 0, 1024, 14);
  ctx.fillRect(0, 178, 1024, 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 76px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 512, 98);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}


import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
const rgbeLoader = new RGBELoader();
const hdriCache = new Map();

export function loadPolyHavenHDRI(renderer, kind = 'interior') {
  if (hdriCache.has(kind)) return hdriCache.get(kind);
  const promise = new Promise((resolve) => {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    rgbeLoader.load(
      assetUrl(`hdris/${kind}.hdr`),
      (hdrTex) => {
        hdrTex.mapping = THREE.EquirectangularReflectionMapping;
        const envRT = pmrem.fromEquirectangular(hdrTex);
        hdrTex.dispose();
        pmrem.dispose();
        resolve(envRT.texture);
      },
      undefined,
      () => {
        pmrem.dispose();
        resolve(null);
      }
    );
  });
  hdriCache.set(kind, promise);
  return promise;
}


// ==================== V4 PROCEDURAL CHARACTER & ENVIRONMENT TEXTURES ====================

function hexToRgb(hex) {
  const n = typeof hex === 'number' ? hex : parseInt(String(hex).replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Painted Pixar/CoComelon baby head skin texture:
 * Soft warm base tone + rosy peach cheeks + gentle nose-tip blush + subtle eye-socket warmth + soft chin highlight.
 * Mapped for a SphereGeometry where U=0.5 is front (+Z if rotated -PI/2 around Y, or we align UV properly).
 * Wait: Three.js SphereGeometry default UV has U=0.25 at +Z (theta = PI/2 -> sin=1, cos=0 => x=0, z=+r? Actually x=-r*cos(phi)*sin(theta), z=r*sin(phi)*sin(theta); at phi=PI/2 (U=0.25), x=0, z=+r!).
 * Let's center the face at U=0.25, V=0.50 (equator, +Z face) for standard Three.js SphereGeometry!
 */
export function makeBabyFaceTexture(skinHex = 0xfad2b4, blushHex = 0xff7b89) {
  const key = `babyFace:${skinHex}:${blushHex}`;
  if (canvasCache.has(key)) return canvasCache.get(key);
  const w = 512, h = 256;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');

  const [r, g, b] = hexToRgb(skinHex);
  const [br, bg, bb] = hexToRgb(blushHex);

  // Warm base fill with slight top-to-bottom baby skin luminance gradient
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0, `rgb(${Math.min(255, r + 10)},${Math.min(255, g + 8)},${Math.min(255, b + 6)})`);
  baseGrad.addColorStop(0.55, `rgb(${r},${g},${b})`);
  baseGrad.addColorStop(1, `rgb(${Math.max(0, r - 12)},${Math.max(0, g - 16)},${Math.max(0, b - 14)})`);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // In Three.js SphereGeometry, +Z is at phi = 0.5*PI -> u = 0.25 (or if rotated, we check: x=-cos(u*2pi)*sin(v*pi), z=sin(u*2pi)*sin(v*pi); at u=0.25, z=+1, x=0! And u increases counterclockwise around +Y, so +X is u=0.5, -X is u=0.0).
  const fx = w * 0.25;
  const fy = h * 0.52;

  // Soft rosy cheeks (left & right of +Z)
  for (const dir of [-1, 1]) {
    const cx = fx + dir * (w * 0.068);
    const cy = fy + h * 0.065;
    const gCheek = ctx.createRadialGradient(cx, cy, 2, cx, cy, w * 0.055);
    gCheek.addColorStop(0, `rgba(${br},${bg},${bb},0.46)`);
    gCheek.addColorStop(0.55, `rgba(${br},${bg},${bb},0.18)`);
    gCheek.addColorStop(1, `rgba(${br},${bg},${bb},0)`);
    ctx.fillStyle = gCheek;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * 0.058, h * 0.095, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle warm eye-socket shading
    const ex = fx + dir * (w * 0.045);
    const ey = fy - h * 0.03;
    const gEye = ctx.createRadialGradient(ex, ey, 2, ex, ey, w * 0.034);
    gEye.addColorStop(0, `rgba(${Math.max(0, r - 34)},${Math.max(0, g - 44)},${Math.max(0, b - 42)},0.22)`);
    gEye.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gEye;
    ctx.beginPath();
    ctx.arc(ex, ey, w * 0.034, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cute warm blush on nose tip & chin
  const gNose = ctx.createRadialGradient(fx, fy + h * 0.035, 1, fx, fy + h * 0.035, w * 0.025);
  gNose.addColorStop(0, `rgba(${br},${bg},${bb},0.28)`);
  gNose.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gNose;
  ctx.beginPath();
  ctx.arc(fx, fy + h * 0.035, w * 0.025, 0, Math.PI * 2);
  ctx.fill();

  // Gentle forehead highlight
  const gFore = ctx.createRadialGradient(fx, fy - h * 0.16, 2, fx, fy - h * 0.16, w * 0.07);
  gFore.addColorStop(0, 'rgba(255,250,242,0.22)');
  gFore.addColorStop(1, 'rgba(255,250,242,0)');
  ctx.fillStyle = gFore;
  ctx.beginPath();
  ctx.ellipse(fx, fy - h * 0.16, w * 0.075, h * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  canvasCache.set(key, tex);
  return tex;
}

/**
 * Glossy Pixar/CoComelon layered iris texture with limbal ring, radial fibers & warm inner halo.
 */
export function makeIrisTexture(eyeHex = 0x3b2618) {
  const key = `iris:${eyeHex}`;
  if (canvasCache.has(key)) return canvasCache.get(key);
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2, cy = size / 2, R = size * 0.48;
  const [r, g, b] = hexToRgb(eyeHex);

  // Outer warm sclera edge (in case UV bleeds)
  ctx.fillStyle = '#faf6f0';
  ctx.fillRect(0, 0, size, size);

  // Deep, velvety rich Pixar/CoComelon iris (richer dark chocolate / warm amber / sapphire)
  const irisGrad = ctx.createRadialGradient(cx, cy, R * 0.18, cx, cy, R);
  irisGrad.addColorStop(0, `rgb(${Math.min(255, r + 26)},${Math.min(255, g + 18)},${Math.min(255, b + 12)})`);
  irisGrad.addColorStop(0.52, `rgb(${r},${g},${b})`);
  irisGrad.addColorStop(0.82, `rgb(${Math.max(0, r - 28)},${Math.max(0, g - 24)},${Math.max(0, b - 20)})`);
  irisGrad.addColorStop(1, `rgb(${Math.max(0, r - 48)},${Math.max(0, g - 42)},${Math.max(0, b - 38)})`);
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();

  // Radial iris fibers
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 48; i++) {
    const ang = (i / 48) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0
      ? `rgba(${Math.min(255, r + 75)},${Math.min(255, g + 65)},${Math.min(255, b + 50)},0.22)`
      : `rgba(${Math.max(0, r - 45)},${Math.max(0, g - 45)},${Math.max(0, b - 45)},0.18)`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * R * 0.38, Math.sin(ang) * R * 0.38);
    ctx.lineTo(Math.cos(ang) * R * 0.88, Math.sin(ang) * R * 0.88);
    ctx.stroke();
  }
  ctx.restore();

  // Warm lower-crescent internal bounce glow (classic Pixar eye secret!)
  const bounceG = ctx.createRadialGradient(cx, cy + R * 0.32, 2, cx, cy + R * 0.32, R * 0.55);
  bounceG.addColorStop(0, `rgba(${Math.min(255, r + 95)},${Math.min(255, g + 85)},${Math.min(255, b + 65)},0.48)`);
  bounceG.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = bounceG;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.92, 0, Math.PI * 2);
  ctx.fill();

  // Deep glossy pupil
  ctx.fillStyle = '#0e0a09';
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.54, 0, Math.PI * 2);
  ctx.fill();

  // Upper shadow from eyelid
  const lidG = ctx.createLinearGradient(0, cy - R, 0, cy + R * 0.1);
  lidG.addColorStop(0, 'rgba(15,10,12,0.42)');
  lidG.addColorStop(0.45, 'rgba(15,10,12,0.12)');
  lidG.addColorStop(1, 'rgba(15,10,12,0)');
  ctx.fillStyle = lidG;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();

  // Crisp Pixar catchlights (big window specular + secondary sparkle)
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.ellipse(cx - R * 0.26, cy - R * 0.26, R * 0.24, R * 0.19, -0.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,252,240,0.82)';
  ctx.beginPath();
  ctx.arc(cx + R * 0.26, cy + R * 0.24, R * 0.085, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  canvasCache.set(key, tex);
  return tex;
}

/**
 * Soft FirstCry-inspired baby knit romper fabric with subtle weave and cute motif pattern.
 */
export function makeRomperFabricTexture(colorHex = 0xff7a66, pattern = 'stars') {
  const key = `romper:${colorHex}:${pattern}`;
  if (canvasCache.has(key)) return canvasCache.get(key);
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const [r, g, b] = hexToRgb(colorHex);

  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, size, size);

  // Fine soft cotton knit ribbing
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let x = 0; x < size; x += 4) {
    ctx.fillRect(x, 0, 1.5, size);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.035)';
  for (let y = 0; y < size; y += 6) {
    ctx.fillRect(0, y, size, 1.2);
  }

  // Cute subtle baby pattern
  ctx.fillStyle = 'rgba(255,252,245,0.42)';
  if (pattern === 'dots') {
    for (let y = 16; y < size; y += 36) {
      for (let x = (y % 72 === 16 ? 16 : 34); x < size; x += 36) {
        ctx.beginPath(); ctx.arc(x, y, 5.5, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (pattern === 'stripes') {
    ctx.fillStyle = 'rgba(255,252,245,0.28)';
    for (let y = 0; y < size; y += 28) {
      ctx.fillRect(0, y, size, 8);
    }
  } else if (pattern === 'hearts') {
    for (let y = 24; y < size; y += 44) {
      for (let x = (y % 88 === 24 ? 22 : 44); x < size; x += 44) {
        ctx.beginPath();
        ctx.arc(x - 4, y, 4.5, 0, Math.PI * 2);
        ctx.arc(x + 4, y, 4.5, 0, Math.PI * 2);
        ctx.moveTo(x - 8.2, y + 1.5);
        ctx.lineTo(x, y + 10);
        ctx.lineTo(x + 8.2, y + 1.5);
        ctx.fill();
      }
    }
  } else {
    // Soft clouds / tiny stars
    for (let y = 24; y < size; y += 48) {
      for (let x = (y % 96 === 24 ? 24 : 48); x < size; x += 48) {
        ctx.beginPath();
        for (let k = 0; k < 5; k++) {
          const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
          const a2 = a + Math.PI / 5;
          const ox = x + Math.cos(a) * 8, oy = y + Math.sin(a) * 8;
          const ix = x + Math.cos(a2) * 3.6, iy = y + Math.sin(a2) * 3.6;
          if (k === 0) ctx.moveTo(ox, oy); else ctx.lineTo(ox, oy);
          ctx.lineTo(ix, iy);
        }
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  canvasCache.set(key, tex);
  return tex;
}

/**
 * Clean, painterly golden-brown baked cookie-dough texture for the Crumble Beast (zero harsh pixel grain!).
 */
export function makeCookieDoughTexture() {
  const key = 'cookieDoughV4';
  if (canvasCache.has(key)) return canvasCache.get(key);
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');

  // Warm golden-butter baked cookie gradient
  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, '#e3a65c');
  g.addColorStop(0.5, '#d49048');
  g.addColorStop(1, '#b87232');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Soft painterly toasted blotches (smooth radial gradients, never harsh noise)
  let s = 42;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 65; i++) {
    const x = rnd() * size, y = rnd() * size;
    const rad = 18 + rnd() * 44;
    const light = rnd() > 0.45;
    const rg = ctx.createRadialGradient(x, y, 2, x, y, rad);
    rg.addColorStop(0, light ? 'rgba(255,222,168,0.22)' : 'rgba(140,78,28,0.18)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gentle baked cookie dimples & soft crack lines
  ctx.strokeStyle = 'rgba(120,64,22,0.18)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 18; i++) {
    let x = rnd() * size, y = rnd() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 3; k++) {
      x += (rnd() - 0.5) * 45;
      y += (rnd() - 0.5) * 35;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Soft golden sugar sparkles
  ctx.fillStyle = 'rgba(255,244,214,0.28)';
  for (let i = 0; i < 110; i++) {
    ctx.beginPath();
    ctx.arc(rnd() * size, rnd() * size, 1.4 + rnd() * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  canvasCache.set(key, tex);
  return tex;
}

/**
 * Soft woven sheer curtain texture with subtle vertical linen folds.
 */
export function makeSheerCurtainTexture(tint = '#fffaf2') {
  const key = `curtain:${tint}`;
  if (canvasCache.has(key)) return canvasCache.get(key);
  const w = 256, h = 256;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, w, h);

  // Soft vertical pleat shading
  for (let x = 0; x < w; x++) {
    const fold = Math.sin((x / w) * Math.PI * 10);
    if (fold > 0) {
      ctx.fillStyle = `rgba(255,255,255,${(fold * 0.18).toFixed(3)})`;
    } else {
      ctx.fillStyle = `rgba(195,175,155,${(-fold * 0.14).toFixed(3)})`;
    }
    ctx.fillRect(x, 0, 1, h);
  }
  // Fine linen cross-weave
  ctx.fillStyle = 'rgba(210,195,178,0.09)';
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  canvasCache.set(key, tex);
  return tex;
}

/**
 * Warm FirstCry / storybook nursery framed wall art (original illustrations).
 */
export function makeNurseryArtTexture(kind = 0) {
  const key = `nurseryArt:${kind}`;
  if (canvasCache.has(key)) return canvasCache.get(key);
  const w = 256, h = 320;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');

  const bgs = ['#fff4e4', '#e8f5ff', '#fef0f5', '#eef8ee'];
  ctx.fillStyle = bgs[kind % 4];
  ctx.fillRect(0, 0, w, h);

  // Soft matte border
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, w - 18, h - 18);

  if (kind % 4 === 0) {
    // Smiling Golden Sun + Clouds
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(128, 130, 52, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(a) * 62, 130 + Math.sin(a) * 62);
      ctx.lineTo(128 + Math.cos(a) * 76, 130 + Math.sin(a) * 76);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(82, 225, 28, 0, Math.PI * 2); ctx.arc(118, 218, 34, 0, Math.PI * 2); ctx.arc(158, 226, 26, 0, Math.PI * 2); ctx.fill();
  } else if (kind % 4 === 1) {
    // Pastel Rainbow
    const cols = ['#ff8fa3', '#ffd166', '#95d5b2', '#8ecae6'];
    cols.forEach((col, i) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.arc(128, 220, 88 - i * 18, Math.PI, 0);
      ctx.stroke();
    });
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(52, 224, 24, 0, Math.PI * 2); ctx.arc(76, 220, 20, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(204, 224, 24, 0, Math.PI * 2); ctx.arc(180, 220, 20, 0, Math.PI * 2); ctx.fill();
  } else if (kind % 4 === 2) {
    // Cute Pastel Teddy Bear silhouette
    ctx.fillStyle = '#d49a6a';
    ctx.beginPath(); ctx.arc(90, 108, 22, 0, Math.PI * 2); ctx.arc(166, 108, 22, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(128, 148, 52, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5d5b8';
    ctx.beginPath(); ctx.ellipse(128, 162, 22, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a2e1d';
    ctx.beginPath(); ctx.arc(112, 138, 5, 0, Math.PI * 2); ctx.arc(144, 138, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(128, 155, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff99ac';
    ctx.beginPath(); ctx.arc(96, 156, 9, 0, Math.PI * 2); ctx.arc(160, 156, 9, 0, Math.PI * 2); ctx.fill();
  } else {
    // Sleepy Crescent Moon & Stars
    ctx.fillStyle = '#ffcf70';
    ctx.beginPath(); ctx.arc(128, 150, 56, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#eef8ee';
    ctx.beginPath(); ctx.arc(152, 136, 48, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd166';
    for (const [sx, sy, sr] of [[68, 86, 10], [186, 92, 8], [176, 210, 11], [80, 226, 7]]) {
      ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  canvasCache.set(key, tex);
  return tex;
}

/**
 * Bright sunlit sky + soft clouds + garden treeline backdrop for room windows.
 */
export function makeWindowBackdropTexture(roomId = 0) {
  const key = `winSky:${roomId}`;
  if (canvasCache.has(key)) return canvasCache.get(key);
  const w = 256, h = 256;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, h);
  if (roomId === 2) {
    // Golden hour living room
    g.addColorStop(0, '#7eb8f0');
    g.addColorStop(0.55, '#ffe0b5');
    g.addColorStop(1, '#ffd09c');
  } else if (roomId === 4) {
    // Warm magical boutique daylight
    g.addColorStop(0, '#a8d8ff');
    g.addColorStop(0.6, '#fff0f6');
    g.addColorStop(1, '#ffe8d6');
  } else {
    // Crisp bright morning nursery/kitchen
    g.addColorStop(0, '#7ec8ff');
    g.addColorStop(0.65, '#d8f1ff');
    g.addColorStop(1, '#fff6e4');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Fluffy white clouds
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  for (const [cx, cy, r] of [[60, 72, 26], [88, 66, 32], [116, 74, 24], [184, 96, 22], [208, 92, 28]]) {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  }

  // Soft sunlit garden greenery along bottom sill
  ctx.fillStyle = roomId === 2 ? '#7ea862' : '#85c976';
  for (let x = -10; x < w + 20; x += 38) {
    ctx.beginPath(); ctx.arc(x, h - 14, 34 + (x % 15), 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = roomId === 2 ? '#98be74' : '#a3dc8e';
  for (let x = 10; x < w + 10; x += 46) {
    ctx.beginPath(); ctx.arc(x, h - 4, 26, 0, Math.PI * 2); ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  canvasCache.set(key, tex);
  return tex;
}

/**
 * Bright, warm honey-blonde Scandinavian oak plank albedo (FirstCry / Johnson & Johnson sunlit nursery look),
 * designed to pair with Poly Haven wood_nor.jpg + wood_arm.jpg for real photo-scanned grain relief.
 */
export function makeHoneyOakTexture(length = 420) {
  const key = `honeyOak:${length}`;
  if (canvasCache.has(key)) return canvasCache.get(key);
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');

  // Warm honey-blonde oak base
  ctx.fillStyle = '#e2ba87';
  ctx.fillRect(0, 0, size, size);

  const plankCount = 8;
  const pw = size / plankCount;
  const tones = ['#e6c08f', '#dfb580', '#ebd0a2', '#d9ae78', '#e8c494', '#e1b884', '#edd1a5', '#dcb27d'];
  for (let i = 0; i < plankCount; i++) {
    const x = i * pw;
    ctx.fillStyle = tones[i % tones.length];
    ctx.fillRect(x, 0, pw, size);

    // Soft wood grain streaks
    ctx.fillStyle = 'rgba(165, 112, 58, 0.11)';
    for (let g = 0; g < 14; g++) {
      const gx = x + ((g * 19 + i * 7) % (pw - 4));
      ctx.fillRect(gx, 0, 1.8, size);
    }
    // Subtle plank seam
    ctx.fillStyle = 'rgba(130, 88, 46, 0.34)';
    ctx.fillRect(x, 0, 2, size);
    // Horizontal end-joint stagger
    const jy = ((i * 173) % (size - 40)) + 20;
    ctx.fillRect(x, jy, pw, 1.5);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.5, Math.max(12, length / 7));
  tex.anisotropy = 8;
  canvasCache.set(key, tex);
  return tex;
}

// ==================== V4.1 SUNLIGHT FLOOR POOLS & COZY SIDE RUGS ====================

let _winPoolTex = null;
export function makeWindowLightPoolTexture() {
  if (_winPoolTex) return _winPoolTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  // Soft warm sunlit glow pool
  const g = ctx.createRadialGradient(128, 128, 14, 128, 128, 122);
  g.addColorStop(0.0, 'rgba(255, 244, 206, 0.92)');
  g.addColorStop(0.55, 'rgba(255, 236, 185, 0.52)');
  g.addColorStop(0.85, 'rgba(255, 224, 160, 0.14)');
  g.addColorStop(1.0, 'rgba(255, 224, 160, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle soft windowpane mullion shadow bars
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
  ctx.fillRect(121, 18, 14, 220);
  ctx.fillRect(18, 121, 220, 14);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _winPoolTex = tex;
  return tex;
}

const _sideRugCache = new Map();
export function makeSideRugTexture(kind = 0) {
  const key = kind % 4;
  if (_sideRugCache.has(key)) return _sideRugCache.get(key);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  const palettes = [
    { bg: '#fae5d8', stripe: '#f2a4b0', accent: '#ffd166', border: '#e89588' },
    { bg: '#e4f2ec', stripe: '#8ecae6', accent: '#ffd166', border: '#7eb8a8' },
    { bg: '#f6eadb', stripe: '#e5a47a', accent: '#95d5b2', border: '#c98e68' },
    { bg: '#f9e4f2', stripe: '#c9a0ff', accent: '#ff9ebb', border: '#d48ac0' }
  ];
  const p = palettes[key];
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, 256, 256);

  // Woven horizontal texture lines
  ctx.fillStyle = 'rgba(120, 85, 60, 0.06)';
  for (let y = 0; y < 256; y += 4) ctx.fillRect(0, y, 256, 2);

  // Pastel decorative stripes
  ctx.fillStyle = p.stripe;
  ctx.fillRect(14, 34, 228, 18);
  ctx.fillRect(14, 204, 228, 18);

  // Cute center polka / star motifs
  ctx.fillStyle = p.accent;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(46 + i * 54, 128, 12, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft stitched border
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 236, 236);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _sideRugCache.set(key, tex);
  return tex;
}

/**
 * Pastel baby bib: soft tint, piped border, embroidered heart motif, gentle cloth shading.
 */
export function makeBibTexture(baseHex = '#ffd9e6', pipeHex = '#f2a7bf', motifHex = '#e889a6') {
  const key = 'bib:' + baseHex + pipeHex + motifHex;
  if (canvasCache.has(key)) return canvasCache.get(key);
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');

  const g = ctx.createRadialGradient(size * 0.42, size * 0.34, 10, size * 0.5, size * 0.55, size * 0.62);
  g.addColorStop(0, '#fffaf6');
  g.addColorStop(0.45, baseHex);
  g.addColorStop(1, pipeHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Soft cloth shading toward the lower edge
  const shade = ctx.createLinearGradient(0, 0, 0, size);
  shade.addColorStop(0, 'rgba(255,255,255,0.18)');
  shade.addColorStop(0.55, 'rgba(255,255,255,0)');
  shade.addColorStop(1, 'rgba(120,70,80,0.16)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, size, size);

  // Piped border
  ctx.strokeStyle = pipeHex;
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(size / 2, size * 0.46, size * 0.40, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(size / 2, size * 0.46, size * 0.40, 0, Math.PI * 2);
  ctx.stroke();

  // Embroidered heart motif
  const hx = size / 2;
  const hy = size * 0.50;
  ctx.fillStyle = motifHex;
  ctx.beginPath();
  ctx.moveTo(hx, hy + 26);
  ctx.bezierCurveTo(hx - 46, hy - 2, hx - 28, hy - 40, hx, hy - 16);
  ctx.bezierCurveTo(hx + 28, hy - 40, hx + 46, hy - 2, hx, hy + 26);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  canvasCache.set(key, map);
  return map;
}
