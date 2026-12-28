import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

const BASE = import.meta.env.BASE_URL || '/';
const texLoader = new THREE.TextureLoader();
const rgbeLoader = new RGBELoader();

const pbrCache = new Map();
const hdriCache = new Map();

function loadTex(relPath, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = texLoader.load(BASE + 'assets/' + relPath);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return tex;
}

// Real CC0 photo-scanned 1K PBR sets from Poly Haven (Diffuse + NormalGL + ARM [AO/Roughness/Metalness])
export function getPolyHavenPBR(name, repeatX = 1, repeatY = 1) {
  const key = `${name}_${repeatX}_${repeatY}`;
  if (pbrCache.has(key)) return pbrCache.get(key);

  const map = loadTex(`textures/${name}_diff.jpg`, repeatX, repeatY, true);
  const normalMap = loadTex(`textures/${name}_nor.jpg`, repeatX, repeatY, false);
  const armMap = loadTex(`textures/${name}_arm.jpg`, repeatX, repeatY, false);

  const set = { map, normalMap, roughnessMap: armMap, aoMap: armMap };
  pbrCache.set(key, set);
  return set;
}

// Load real CC0 Poly Haven 1K HDRI via RGBELoader + PMREMGenerator
export function loadPolyHavenHDRI(renderer, kind = 'interior') {
  if (hdriCache.has(kind)) return hdriCache.get(kind);

  const promise = new Promise((resolve) => {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    rgbeLoader.load(
      BASE + `assets/hdris/${kind}.hdr`,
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

// Soft radial grounded contact shadow texture for babies, Crumble Beast, and toys
let contactTex = null;
export function getContactShadowTexture() {
  if (contactTex) return contactTex;
  const s = 128;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
  g.addColorStop(0.0, 'rgba(18, 12, 10, 0.58)');
  g.addColorStop(0.45, 'rgba(18, 12, 10, 0.30)');
  g.addColorStop(0.78, 'rgba(18, 12, 10, 0.08)');
  g.addColorStop(1.0, 'rgba(18, 12, 10, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  contactTex = new THREE.CanvasTexture(c);
  return contactTex;
}

// Shell-fur alpha noise map for Crumble Beast's fuzzy caramel silhouette
let furAlphaTex = null;
export function getFurShellAlpha() {
  if (furAlphaTex) return furAlphaTex;
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, s, s);
  // Dense organic fur tufts
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    const r = 0.9 + Math.random() * 2.1;
    const v = 130 + Math.floor(Math.random() * 125);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  furAlphaTex = new THREE.CanvasTexture(c);
  furAlphaTex.wrapS = THREE.RepeatWrapping;
  furAlphaTex.wrapT = THREE.RepeatWrapping;
  furAlphaTex.repeat.set(4, 4);
  return furAlphaTex;
}

// Soft vertical gradient god-ray volumetric light shaft texture
let beamTex = null;
export function getVolumetricBeamTexture() {
  if (beamTex) return beamTex;
  const w = 128;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  // Soft horizontal feather + vertical fade-out
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1);
    const vFade = Math.sin(v * Math.PI) * Math.pow(1 - v, 0.45);
    for (let x = 0; x < w; x++) {
      const u = x / (w - 1);
      const hFade = Math.pow(Math.sin(u * Math.PI), 1.6);
      const ray = 0.72 + 0.28 * Math.sin(u * Math.PI * 7.0);
      const a = Math.max(0, Math.min(255, Math.round(vFade * hFade * ray * 255)));
      const idx = (y * w + x) * 4;
      img.data[idx] = 255;
      img.data[idx + 1] = 244;
      img.data[idx + 2] = 214;
      img.data[idx + 3] = a;
    }
  }
  ctx.putImageData(img, 0, 0);
  beamTex = new THREE.CanvasTexture(c);
  return beamTex;
}
