import * as THREE from 'three';

// Generate normal map from a grayscale height canvas using a 3x3 Sobel filter
function heightToNormalCanvas(heightCanvas, strength = 2.4) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d');
  const src = hCtx.getImageData(0, 0, w, h).data;

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const oCtx = out.getContext('2d');
  const dst = oCtx.createImageData(w, h);
  const d = dst.data;

  const sample = (x, y) => {
    const xx = (x + w) % w;
    const yy = (y + h) % h;
    return src[(yy * w + xx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const i = (y * w + x) * 4;
      d[i] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      d[i + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      d[i + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      d[i + 3] = 255;
    }
  }
  oCtx.putImageData(dst, 0, 0);
  return out;
}

function makeTexture(canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return tex;
}

// Fast deterministic 2D hash for seamless procedural grain
function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

const cache = new Map();

export function getFloorPBR(type, repeatX = 3, repeatY = 120) {
  const key = `${type}_${repeatX}_${repeatY}`;
  if (cache.has(key)) return cache.get(key);

  const size = 256;
  const col = document.createElement('canvas');
  const hgt = document.createElement('canvas');
  const rgh = document.createElement('canvas');
  col.width = hgt.width = rgh.width = size;
  col.height = hgt.height = rgh.height = size;

  const cCtx = col.getContext('2d');
  const hCtx = hgt.getContext('2d');
  const rCtx = rgh.getContext('2d');

  if (type === 'oak') {
    const planks = 4;
    const pw = size / planks;
    for (let p = 0; p < planks; p++) {
      const shade = 0.88 + hash2(p, 3.1) * 0.22;
      const r = Math.min(255, Math.round(210 * shade));
      const g = Math.min(255, Math.round(156 * shade));
      const b = Math.min(255, Math.round(104 * shade));
      cCtx.fillStyle = `rgb(${r},${g},${b})`;
      cCtx.fillRect(p * pw, 0, pw, size);

      hCtx.fillStyle = `rgb(190,190,190)`;
      hCtx.fillRect(p * pw, 0, pw, size);

      rCtx.fillStyle = `rgb(${Math.round(92 + hash2(p, 9) * 35)},${Math.round(92 + hash2(p, 9) * 35)},${Math.round(92 + hash2(p, 9) * 35)})`;
      rCtx.fillRect(p * pw, 0, pw, size);

      // Wood grain streaks
      for (let s = 0; s < 22; s++) {
        const gx = p * pw + hash2(p * 17 + s, 1.3) * pw;
        cCtx.strokeStyle = `rgba(120, 72, 32, ${0.08 + hash2(s, p) * 0.14})`;
        cCtx.lineWidth = 1 + hash2(s, 7) * 2;
        cCtx.beginPath();
        cCtx.moveTo(gx, 0);
        cCtx.bezierCurveTo(gx + 3, size * 0.33, gx - 3, size * 0.66, gx, size);
        cCtx.stroke();
      }

      // Plank seams
      cCtx.fillStyle = 'rgba(72,42,18,0.65)';
      cCtx.fillRect(p * pw, 0, 2, size);
      hCtx.fillStyle = 'rgb(60,60,60)';
      hCtx.fillRect(p * pw, 0, 3, size);
      rCtx.fillStyle = 'rgb(220,220,220)';
      rCtx.fillRect(p * pw, 0, 3, size);

      // Cross joint
      const jy = Math.floor(((p * 73) % size));
      cCtx.fillRect(p * pw, jy, pw, 2);
      hCtx.fillRect(p * pw, jy, pw, 2);
    }
  } else if (type === 'marble') {
    const tiles = 2;
    const ts = size / tiles;
    for (let ty = 0; ty < tiles; ty++) {
      for (let tx = 0; tx < tiles; tx++) {
        const dark = (tx + ty) % 2 === 1;
        cCtx.fillStyle = dark ? '#34414e' : '#f4f7fb';
        cCtx.fillRect(tx * ts, ty * ts, ts, ts);

        // Marble veins
        cCtx.strokeStyle = dark ? 'rgba(210,228,245,0.16)' : 'rgba(130,150,175,0.2)';
        cCtx.lineWidth = 1.6;
        for (let v = 0; v < 5; v++) {
          cCtx.beginPath();
          const sx = tx * ts + hash2(tx * 5 + v, ty) * ts;
          cCtx.moveTo(sx, ty * ts);
          cCtx.quadraticCurveTo(tx * ts + ts * 0.5, ty * ts + ts * 0.5, tx * ts + ((sx + 40) % ts), (ty + 1) * ts);
          cCtx.stroke();
        }

        hCtx.fillStyle = 'rgb(215,215,215)';
        hCtx.fillRect(tx * ts, ty * ts, ts, ts);

        // Very glossy tiles!
        rCtx.fillStyle = dark ? 'rgb(38,38,38)' : 'rgb(48,48,48)';
        rCtx.fillRect(tx * ts, ty * ts, ts, ts);
      }
    }
    // Grout lines
    cCtx.strokeStyle = 'rgba(180,190,200,0.7)';
    cCtx.lineWidth = 3;
    hCtx.strokeStyle = 'rgb(75,75,75)';
    hCtx.lineWidth = 4;
    rCtx.strokeStyle = 'rgb(210,210,210)';
    rCtx.lineWidth = 4;
    for (let i = 0; i <= tiles; i++) {
      const p = i * ts;
      for (const ctx of [cCtx, hCtx, rCtx]) {
        ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke();
      }
    }
  } else if (type === 'patio') {
    cCtx.fillStyle = '#d7cab7';
    cCtx.fillRect(0, 0, size, size);
    hCtx.fillStyle = 'rgb(190,190,190)';
    hCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = 'rgb(195,195,195)';
    rCtx.fillRect(0, 0, size, size);

    const rows = 4;
    const cols = 2;
    const rh = size / rows;
    const cw = size / cols;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + offset;
        const y = r * rh;
        const tone = 195 + Math.round(hash2(r * 7 + c, 2.2) * 30);
        cCtx.fillStyle = `rgb(${tone}, ${tone - 12}, ${tone - 26})`;
        cCtx.fillRect(x + 3, y + 3, cw - 6, rh - 6);
        hCtx.fillStyle = 'rgb(215,215,215)';
        hCtx.fillRect(x + 3, y + 3, cw - 6, rh - 6);
      }
    }
    // Stone speckle
    for (let i = 0; i < 420; i++) {
      const sx = hash2(i, 4.1) * size;
      const sy = hash2(i, 8.7) * size;
      cCtx.fillStyle = i % 2 ? 'rgba(90,78,65,0.16)' : 'rgba(255,250,240,0.18)';
      cCtx.fillRect(sx, sy, 2, 2);
    }
  } else {
    // Terrazzo (Grand Toy Store) — glossy cream with pastel chips
    cCtx.fillStyle = '#faf3eb';
    cCtx.fillRect(0, 0, size, size);
    hCtx.fillStyle = 'rgb(210,210,210)';
    hCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = 'rgb(50,50,50)';
    rCtx.fillRect(0, 0, size, size);

    const chips = ['#ff7aa2', '#56b4ff', '#ffca3a', '#38d39f', '#a855f7', '#ff9a62'];
    for (let i = 0; i < 160; i++) {
      const cx = hash2(i, 1.1) * size;
      const cy = hash2(i, 2.3) * size;
      const rad = 2 + hash2(i, 5.5) * 6;
      cCtx.fillStyle = chips[i % chips.length];
      cCtx.beginPath();
      cCtx.arc(cx, cy, rad, 0, Math.PI * 2);
      cCtx.fill();
    }
    // Subtle tile grid
    cCtx.strokeStyle = 'rgba(200,185,175,0.45)';
    cCtx.lineWidth = 2;
    cCtx.strokeRect(1, 1, size - 2, size - 2);
  }

  const normalCanvas = heightToNormalCanvas(hgt, type === 'marble' || type === 'terrazzo' ? 1.4 : 2.6);
  const result = {
    map: makeTexture(col, repeatX, repeatY, true),
    normalMap: makeTexture(normalCanvas, repeatX, repeatY, false),
    roughnessMap: makeTexture(rgh, repeatX, repeatY, false)
  };
  cache.set(key, result);
  return result;
}

export function getCookieDoughTextures() {
  if (cache.has('cookie')) return cache.get('cookie');
  const size = 256;
  const col = document.createElement('canvas');
  const hgt = document.createElement('canvas');
  col.width = hgt.width = size;
  col.height = hgt.height = size;
  const cCtx = col.getContext('2d');
  const hCtx = hgt.getContext('2d');

  // Warm caramel cookie-dough base
  cCtx.fillStyle = '#c88746';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = 'rgb(150,150,150)';
  hCtx.fillRect(0, 0, size, size);

  // Baked crumb dimples
  for (let i = 0; i < 450; i++) {
    const x = hash2(i, 3.3) * size;
    const y = hash2(i, 7.1) * size;
    const r = 2 + hash2(i, 9.2) * 7;
    cCtx.fillStyle = i % 2 ? 'rgba(150, 90, 38, 0.25)' : 'rgba(235, 185, 120, 0.22)';
    cCtx.beginPath(); cCtx.arc(x, y, r, 0, Math.PI * 2); cCtx.fill();

    hCtx.fillStyle = i % 2 ? 'rgba(90,90,90,0.4)' : 'rgba(220,220,220,0.4)';
    hCtx.beginPath(); hCtx.arc(x, y, r, 0, Math.PI * 2); hCtx.fill();
  }

  // Dark chocolate chip chunks
  for (let i = 0; i < 24; i++) {
    const x = hash2(i * 11, 2.7) * size;
    const y = hash2(i * 11, 6.4) * size;
    const r = 7 + hash2(i, 4.4) * 8;
    cCtx.fillStyle = '#2e190e';
    cCtx.beginPath(); cCtx.arc(x, y, r, 0, Math.PI * 2); cCtx.fill();
    hCtx.fillStyle = 'rgb(245,245,245)';
    hCtx.beginPath(); hCtx.arc(x, y, r * 0.85, 0, Math.PI * 2); hCtx.fill();
  }

  const normalCanvas = heightToNormalCanvas(hgt, 3.2);
  const res = {
    map: makeTexture(col, 2, 2, true),
    normalMap: makeTexture(normalCanvas, 2, 2, false)
  };
  cache.set('cookie', res);
  return res;
}

// Procedural HDR-like Equirectangular Environment Map -> PMREMGenerator
export function createRoomEnvMap(renderer, room) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Rich vertical gradient (sky -> horizon sunlit glow -> warm floor bounce)
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, room.skyTop);
  grad.addColorStop(0.45, room.skyMid);
  grad.addColorStop(0.55, '#fffdf6');
  grad.addColorStop(1.0, room.skyBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Bright sunlit window / sun softbox spots for realistic specular highlights on eyes & glossy floors
  const sunGrad = ctx.createRadialGradient(w * 0.25, h * 0.28, 2, w * 0.25, h * 0.28, 34);
  sunGrad.addColorStop(0, 'rgba(255,255,245,1)');
  sunGrad.addColorStop(0.4, 'rgba(255,242,205,0.75)');
  sunGrad.addColorStop(1, 'rgba(255,242,205,0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, w, h);

  // Secondary warm fill window
  ctx.fillStyle = 'rgba(255, 250, 235, 0.7)';
  ctx.fillRect(w * 0.65, h * 0.22, 32, 22);

  const envTex = new THREE.CanvasTexture(canvas);
  envTex.mapping = THREE.EquirectangularReflectionMapping;
  envTex.colorSpace = THREE.SRGBColorSpace;

  const rt = pmrem.fromEquirectangular(envTex);
  envTex.dispose();
  pmrem.dispose();
  return rt.texture;
}
