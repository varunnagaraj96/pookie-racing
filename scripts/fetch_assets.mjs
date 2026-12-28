
import fs from 'node:fs/promises';
import path from 'node:path';

const BASE = '/workspace/pookie-racing/public/assets';
const MODELS_DIR = path.join(BASE, 'models');
const TEX_DIR = path.join(BASE, 'textures');

await fs.mkdir(MODELS_DIR, { recursive: true });
await fs.mkdir(TEX_DIR, { recursive: true });

async function download(url, dest) {
  await fs.mkdir(path.dirname(dest), { recursive: true });
  try {
    const st = await fs.stat(dest);
    if (st.size > 1000) return { dest, size: st.size, cached: true };
  } catch {}
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(dest, buf);
  return { dest, size: buf.length, cached: false };
}

// 1. Download Poly Haven 1K glTF models
const phModels = [
  'WoodenTable_01',
  'WoodenChair_01',
  'Sofa_01',
  'Rockingchair_01',
  'Shelf_01',
  'potted_plant_01',
  'carved_wooden_elephant',
  'food_apple_01',
  'WetFloorSign_01',
  'garden_gnome',
  'book_encyclopedia_set_01',
  'hanging_picture_frame_01',
];

let totalBytes = 0;
for (const id of phModels) {
  const metaRes = await fetch(`https://api.polyhaven.com/files/${id}`);
  if (!metaRes.ok) { console.error('Meta failed:', id); continue; }
  const meta = await metaRes.json();
  const entry = meta?.gltf?.['1k']?.gltf;
  if (!entry) { console.error('No 1k gltf for:', id); continue; }
  const dir = path.join(MODELS_DIR, id);
  const mainDest = path.join(dir, `${id}.gltf`);
  const r0 = await download(entry.url, mainDest);
  totalBytes += r0.size;
  let modelBytes = r0.size;
  if (entry.include) {
    for (const [relPath, info] of Object.entries(entry.include)) {
      const r = await download(info.url, path.join(dir, relPath));
      totalBytes += r.size;
      modelBytes += r.size;
    }
  }
  console.log(`[PH] ${id}: ${(modelBytes / 1024).toFixed(0)} KB`);
}

// 2. Download Khronos & Three.js GLBs
const directGlbs = [
  ['ToyCar.glb', 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/ToyCar/glTF-Binary/ToyCar.glb'],
  ['Duck.glb', 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Duck/glTF-Binary/Duck.glb'],
  ['Michelle.glb', 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Michelle.glb'],
];

for (const [name, url] of directGlbs) {
  const r = await download(url, path.join(MODELS_DIR, name));
  totalBytes += r.size;
  console.log(`[GLB] ${name}: ${(r.size / 1024).toFixed(0)} KB`);
}

// 3. Download Poly Haven 1K textures for wallpaper & woven rug
const phTextures = [
  ['floral_jacquard', 'wallpaper'],
  ['fabric_pattern_07', 'rug'],
];

for (const [id, outPrefix] of phTextures) {
  const metaRes = await fetch(`https://api.polyhaven.com/files/${id}`);
  const meta = await metaRes.json();
  const mapPairs = [
    [meta?.Diffuse?.['1k']?.jpg?.url, `${outPrefix}_diff.jpg`],
    [meta?.nor_gl?.['1k']?.jpg?.url, `${outPrefix}_nor.jpg`],
    [meta?.arm?.['1k']?.jpg?.url, `${outPrefix}_arm.jpg`],
  ];
  for (const [url, fn] of mapPairs) {
    if (!url) continue;
    const r = await download(url, path.join(TEX_DIR, fn));
    totalBytes += r.size;
    console.log(`[TEX] ${fn}: ${(r.size / 1024).toFixed(0)} KB`);
  }
}

console.log(`DONE! Total downloaded/verified: ${(totalBytes / 1024 / 1024).toFixed(2)} MB`);
