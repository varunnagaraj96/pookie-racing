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
