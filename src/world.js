import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { LANE_X, TRACK_WIDTH } from './config.js';
import { SWITCHES, IS_MOBILE, createRng } from './switches.js';

// v6 Fast PBR Material helper (avoids expensive MeshPhysicalMaterial uber-shaders on mobile GPUs)
function makeStdMat(opts = {}) {
  const {
    sheen, sheenRoughness, sheenColor,
    clearcoat, clearcoatRoughness,
    transmission, ior, thickness, specularIntensity, specularColor,
    ...stdOpts
  } = opts;
  return new THREE.MeshStandardMaterial(stdOpts);
}

import {
  getFloorSet,
  getWallSet,
  getWallpaperSet,
  getRugSet,
  getGrassSet,
  getAlphabetBlockTex,
  getCoinFaceTex,
  makeContactShadowTexture,
  makeCandySwirlTexture,
  makeBannerTexture,
  makeSheerCurtainTexture,
  makeNurseryArtTexture,
  makeWindowBackdropTexture,
  makeHoneyOakTexture,
  makeWindowLightPoolTexture,
  makeSideRugTexture
} from './textures.js';
import { cloneModelScaled, loadModel } from './models.js';

let _floorShadowGeo = null;
let _floorShadowMat = null;
function addFloorContactShadow(parent, x, z, rx = 1.6, rz = 1.6, opacity = 0.42) {
  if (!_floorShadowGeo) {
    _floorShadowGeo = new THREE.PlaneGeometry(1, 1);
    _floorShadowGeo.rotateX(-Math.PI / 2);
  }
  if (!_floorShadowMat) {
    _floorShadowMat = new THREE.MeshBasicMaterial({
      map: makeContactShadowTexture(),
      transparent: true,
      opacity: 0.45,
      depthWrite: false
    });
  }
  const m = new THREE.Mesh(_floorShadowGeo, _floorShadowMat);
  m.scale.set(rx * 2, 1, rz * 2);
  m.position.set(x, 0.014, z);
  parent.add(m);
  return m;
}

function attachModel(parent, key, targetHeight, pos, rotY = 0, extraFn = null) {
  // Ground every hero furniture prop with a soft contact/AO shadow!
  const shR = Math.max(0.9, targetHeight * 0.46);
  addFloorContactShadow(parent, pos[0], pos[2], shR, shR);
  const holder = new THREE.Group();
  holder.position.set(pos[0], pos[1], pos[2]);
  holder.rotation.y = rotY;
  parent.add(holder);

  const place = () => {
    const m = cloneModelScaled(key, targetHeight);
    if (!m) return;
    // Gently lift dark photo-scanned furniture so it harmonizes with our bright FirstCry/J&J home
    m.traverse((o) => {
      if (o.isMesh && o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const mat of mats) {
          if ('envMapIntensity' in mat) mat.envMapIntensity = 1.25;
        }
      }
    });
    if (extraFn) extraFn(m);
    holder.add(m);
  };

  if (cloneModelScaled(key, targetHeight)) {
    place();
  } else {
    loadModel(key).then(place);
  }
  return holder;
}

/**
 * Custom pleated sheer curtain geometry (sinusoidal fabric folds, wider gentle gather at bottom!).
 */
let _curtainGeo = null;
function getPleatedCurtainGeo() {
  if (_curtainGeo) return _curtainGeo;
  const geo = new THREE.PlaneGeometry(1.55, 6.2, 20, 14);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    const vNorm = (3.1 - y) / 6.2; // 0 at top rod, 1 at floor hem
    // Graceful gather flare toward bottom + sinusoidal linen pleats
    const flare = 1.0 + vNorm * 0.24;
    const pleatZ = Math.sin((x / 1.55) * Math.PI * 7.0) * (0.14 + vNorm * 0.08);
    // Gentle breeze sway near bottom
    const breeze = Math.sin(vNorm * Math.PI) * 0.08;
    pos.setXYZ(i, x * flare, y, pleatZ + breeze);
  }
  geo.computeVertexNormals();
  _curtainGeo = geo;
  return geo;
}

function makeVolumetricBeamMaterial(colorHex) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: 0.14 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float edgeX = smoothstep(0.0, 0.30, vUv.x) * smoothstep(1.0, 0.70, vUv.x);
        float fadeY = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
        float rays = 0.78 + 0.22 * sin(vUv.x * 24.0);
        float alpha = edgeX * fadeY * rays * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `
  });
}

// ==================== CUSTOM V4 HERO ROOM FURNITURE BUILDERS ====================

function buildNurseryCrib() {
  const g = new THREE.Group();
  const whiteWood = new THREE.MeshStandardMaterial({ color: 0xfffaf2, roughness: 0.42 });
  const honeyWood = new THREE.MeshStandardMaterial({ color: 0xe6b984, roughness: 0.46 });
  const mattressMat = makeStdMat({ color: 0xdff2ff, roughness: 0.85, sheen: 0.5 });
  const blanketMat = makeStdMat({ color: 0xffc6d0, roughness: 0.85, sheen: 0.6 });

  // Corner posts
  for (const sx of [-1.7, 1.7]) {
    for (const sz of [-1.1, 1.1]) {
      const post = new THREE.Mesh(new RoundedBoxGeometry(0.18, 2.8, 0.18, 3, 0.04), honeyWood);
      post.position.set(sx, 1.4, sz);
      post.castShadow = true;
      g.add(post);
    }
  }
  // Top & bottom rails
  for (const sy of [0.65, 2.55]) {
    for (const sz of [-1.1, 1.1]) {
      const rail = new THREE.Mesh(new RoundedBoxGeometry(3.5, 0.14, 0.12, 2, 0.03), whiteWood);
      rail.position.set(0, sy, sz);
      g.add(rail);
    }
    for (const sx of [-1.7, 1.7]) {
      const sideR = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.14, 2.2, 2, 0.03), whiteWood);
      sideR.position.set(sx, sy, 0);
      g.add(sideR);
    }
  }
  // Vertical crib slats
  for (let x = -1.4; x <= 1.41; x += 0.35) {
    for (const sz of [-1.1, 1.1]) {
      const slat = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.85, 8), whiteWood);
      slat.position.set(x, 1.6, sz);
      g.add(slat);
    }
  }
  // Cozy mattress & pastel folded blanket
  const mat = new THREE.Mesh(new RoundedBoxGeometry(3.25, 0.45, 2.05, 4, 0.12), mattressMat);
  mat.position.set(0, 0.92, 0);
  g.add(mat);
  const blank = new THREE.Mesh(new RoundedBoxGeometry(1.4, 0.22, 2.08, 4, 0.08), blanketMat);
  blank.position.set(0.75, 1.18, 0);
  g.add(blank);

  // Cute hanging baby mobile (pastel stars & clouds!)
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.6, 8), honeyWood);
  arm.position.set(-1.55, 3.3, 0);
  g.add(arm);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.03, 8, 20), honeyWood);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(-0.7, 3.85, 0);
  g.add(ring);
  const mobCols = [0xffd166, 0xff99ac, 0x8ecae6, 0x95d5b2];
  mobCols.forEach((col, i) => {
    const a = (i / 4) * Math.PI * 2;
    const toy = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 10),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, emissive: col, emissiveIntensity: 0.12 })
    );
    toy.position.set(-0.7 + Math.cos(a) * 0.52, 3.32, Math.sin(a) * 0.52);
    g.add(toy);
  });

  return g;
}

const _sharedCabMat = new THREE.MeshStandardMaterial({ color: 0xdff0e8, roughness: 0.42 });
const _sharedCabDoorMat = _sharedCabDoorMat;
const _sharedCounterMat = new THREE.MeshStandardMaterial({ color: 0xf4dec2, roughness: 0.32 });
const _sharedBrassMat = new THREE.MeshStandardMaterial({ color: 0xe6b84c, metalness: 0.85, roughness: 0.22 });
const _sharedBowlMat = _sharedBowlMat;
const _sharedFruitMats = [0xff595e, 0xffca3a, 0x8ac926].map(c => makeStdMat({ color: c, roughness: 0.28, clearcoat: 0.6 }));

function buildKitchenCabinet(width = 4.6) {
  const g = new THREE.Group();
  const cabMat = _sharedCabMat;
  const counterMat = _sharedCounterMat;
  const brassMat = _sharedBrassMat;

  const base = new THREE.Mesh(new RoundedBoxGeometry(width, 2.55, 1.9, 3, 0.05), cabMat);
  base.position.set(0, 1.28, 0);
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const counter = new THREE.Mesh(new RoundedBoxGeometry(width + 0.18, 0.18, 2.08, 3, 0.04), counterMat);
  counter.position.set(0, 2.64, 0.04);
  counter.castShadow = true;
  g.add(counter);

  // Drawer doors & brass handles
  const doors = 3;
  const dw = (width - 0.35) / doors;
  for (let i = 0; i < doors; i++) {
    const dx = -width / 2 + 0.18 + dw * (i + 0.5);
    const panel = new THREE.Mesh(new RoundedBoxGeometry(dw - 0.12, 1.95, 0.08, 2, 0.02), new THREE.MeshStandardMaterial({ color: 0xf4faf7, roughness: 0.44 }));
    panel.position.set(dx, 1.32, 0.94);
    g.add(panel);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.42, 8), brassMat);
    handle.position.set(dx + dw * 0.25, 1.55, 1.02);
    g.add(handle);
  }

  // Cheerful pastel kettle / fruit bowl on counter
  const bowl = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 16, 12, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
    makeStdMat({ color: 0xfff8ef, roughness: 0.25, clearcoat: 0.7 })
  );
  bowl.position.set(0.6, 3.02, 0.1);
  g.add(bowl);
  const fruitCols = [0xff595e, 0xffca3a, 0x8ac926];
  fruitCols.forEach((fc, idx) => {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), _sharedFruitMats[idx]);
    f.position.set(0.45 + idx * 0.16, 3.06, 0.08 + (idx % 2) * 0.1);
    g.add(f);
  });

  return g;
}

const _sharedShelfMat = new THREE.MeshStandardMaterial({ color: 0xfff7ee, roughness: 0.42 });
const _sharedShelfBackMat = _sharedShelfBackMat;
const _sharedAwningMat = new THREE.MeshStandardMaterial({ color: 0xff85a1, roughness: 0.55 });
const _sharedToyMats = [0xff6b8a, 0xffd166, 0x56d8a8, 0x6cb8ff, 0xc084fc, 0xff9f43].map(c => makeStdMat({ color: c, roughness: 0.3, clearcoat: 0.5 }));

const _shelfUnitGeo = new RoundedBoxGeometry(3.6, 5.1, 1.15, 2, 0.04);
const _shelfAwningGeo = new RoundedBoxGeometry(3.85, 0.44, 1.52, 2, 0.08);
const _shelfToyBoxGeo = new THREE.BoxGeometry(0.68, 0.64, 0.56);
const _shelfToyBallGeo = new THREE.SphereGeometry(0.34, 10, 8);

function buildStockedToyShelf() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(_shelfUnitGeo, _sharedShelfMat);
  body.position.set(0, 2.55, -0.15);
  body.castShadow = true;
  g.add(body);

  const awning = new THREE.Mesh(_shelfAwningGeo, _sharedAwningMat);
  awning.position.set(0, 5.32, 0.12);
  awning.rotation.x = 0.14;
  g.add(awning);

  // Clean front wooden shelf ledges
  for (const ly of [0.98, 2.48, 3.78]) {
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.10, 0.62), _sharedCounterMat);
    ledge.position.set(0, ly, 0.42);
    g.add(ledge);
  }
  // 4 colorful toy accents displayed cleanly on the front ledges
  const accents = [
    [-1.05, 1.35, 0, true], [0.95, 1.35, 1, false],
    [-0.85, 2.85, 2, false], [0.85, 4.15, 3, true]
  ];
  for (const [tx, ty, mi, isBall] of accents) {
    const toy = new THREE.Mesh(isBall ? _shelfToyBallGeo : _shelfToyBoxGeo, _sharedToyMats[mi]);
    toy.position.set(tx, ty, 0.46);
    g.add(toy);
  }
  return g;
}

function buildGardenTree(scale = 1.0) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.44, 3.4, 10),
    new THREE.MeshStandardMaterial({ color: 0x8b5e3c, roughness: 0.85 })
  );
  trunk.position.y = 1.7;
  trunk.castShadow = true;
  g.add(trunk);

  const leafCols = [0x58b85a, 0x6ecf68, 0x4ca650];
  const puffs = [[0, 4.1, 0, 1.75], [-1.05, 3.5, 0.4, 1.25], [1.05, 3.6, -0.3, 1.3], [0.2, 4.9, 0.3, 1.2]];
  puffs.forEach(([px, py, pz, pr], i) => {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(pr, 16, 12),
      new THREE.MeshStandardMaterial({ color: leafCols[i % leafCols.length], roughness: 0.78 })
    );
    puff.position.set(px, py, pz);
    puff.castShadow = true;
    g.add(puff);
  });
  g.scale.setScalar(scale);
  return g;
}

function buildPennantBunting(spanWidth, yHeight, colors) {
  const g = new THREE.Group();
  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-spanWidth / 2, yHeight + 0.55, 0),
    new THREE.Vector3(-spanWidth / 4, yHeight + 0.08, 0),
    new THREE.Vector3(0, yHeight - 0.10, 0),
    new THREE.Vector3(spanWidth / 4, yHeight + 0.08, 0),
    new THREE.Vector3(spanWidth / 2, yHeight + 0.55, 0)
  ]);
  const cord = new THREE.Mesh(
    new THREE.TubeGeometry(cordCurve, 20, 0.024, 6, false),
    new THREE.MeshStandardMaterial({ color: 0xf0e2cf, roughness: 0.7 })
  );
  g.add(cord);

  const flagGeo = new THREE.ConeGeometry(0.32, 0.68, 3);
  flagGeo.rotateX(Math.PI);
  for (let i = 1; i <= 11; i++) {
    const t = i / 12;
    const pt = cordCurve.getPointAt(t);
    const flag = new THREE.Mesh(
      flagGeo,
      new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.65, side: THREE.DoubleSide })
    );
    flag.position.set(pt.x, pt.y - 0.34, pt.z);
    g.add(flag);
  }
  return g;
}

// ==================== MAIN WORLD BUILDER ====================

export function buildRoomWorld(scene, room, seed = 42) {
  const rand = createRng(seed + room.id * 997);
  const group = new THREE.Group();
  // v6 Z-Chunk Distance Culling (bucket corridor decor into 32m chunks so GPU only draws ~105m around player!)
  const CHUNK_SIZE = 32;
  const chunks = new Map();
  function getChunk(z) {
    const key = Math.floor(z / CHUNK_SIZE);
    let ch = chunks.get(key);
    if (!ch) {
      ch = new THREE.Group();
      ch.userData.zMin = key * CHUNK_SIZE;
      ch.userData.zMax = (key + 1) * CHUNK_SIZE;
      chunks.set(key, ch);
      group.add(ch);
    }
    return ch;
  }
  group.name = `room_${room.id}`;
  scene.add(group);

  const len = room.length;
  const finishZ = len - 18;
  const isOutdoor = room.id === 3;
  const WALL_X = 10.6;
  const CEIL_H = 10.2;

  // 1. Physical Sky (plus crisp cheerful pastel-blue sky dome outdoors so Backyard never washes out white!)
  const sky = new Sky();
  sky.scale.setScalar(420);
  const skyUniforms = sky.material.uniforms;
  skyUniforms.turbidity.value = isOutdoor ? 2.4 : 3.2;
  skyUniforms.rayleigh.value = isOutdoor ? 1.35 : 0.95;
  skyUniforms.mieCoefficient.value = isOutdoor ? 0.0018 : 0.004;
  skyUniforms.mieDirectionalG.value = 0.82;
  const sunVec = new THREE.Vector3();
  const elev = isOutdoor ? 28 : room.id === 2 ? 22 : 34;
  sunVec.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elev), THREE.MathUtils.degToRad(-46));
  skyUniforms.sunPosition.value.copy(sunVec);
  if (!isOutdoor) group.add(sky);

  let outdoorSkyDome = null;
  if (isOutdoor) {
    const sc = document.createElement('canvas');
    sc.width = 16;
    sc.height = 256;
    const sctx = sc.getContext('2d');
    const sg = sctx.createLinearGradient(0, 0, 0, 256);
    sg.addColorStop(0.0, '#3e9ef5');
    sg.addColorStop(0.32, '#6ec0ff');
    sg.addColorStop(0.55, '#b6e2ff');
    sg.addColorStop(0.68, '#dff3ff');
    sg.addColorStop(1.0, '#d8f0c8');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 16, 256);
    const skyTex = new THREE.CanvasTexture(sc);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    outdoorSkyDome = new THREE.Mesh(
      new THREE.SphereGeometry(185, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    );
    group.add(outdoorSkyDome);
  }

  // 2. Subtle Warm Fill Directional Light (primary shadow sunLight is in game.js; keep fill gentle to avoid white washout!)
  const sunLight = new THREE.DirectionalLight(room.sunColor, 0.42);
  sunLight.position.set(-22, 26, 20);
  sunLight.castShadow = false;
  group.add(sunLight);

  // 3. Bright Sun-Drenched PBR Floors (FirstCry / Johnson & Johnson warmth!)
  const floorSet = getFloorSet(room.floorType, len + 80);
  const floorStyle = {
    oak: { color: 0xffe4c4, emissive: 0x52351b, emissiveIntensity: 0.30, roughness: 0.34, clearcoat: 0.28 },
    marble: { color: 0xffffff, emissive: 0x2a3038, emissiveIntensity: 0.18, roughness: 0.14, clearcoat: 0.85 },
    terrazzo: { color: 0xffeef6, emissive: 0x2c1e28, emissiveIntensity: 0.10, roughness: 0.18, clearcoat: 0.78 },
    patio: { color: 0xfff5e6, emissive: 0x2c2418, emissiveIntensity: 0.16, roughness: 0.56, clearcoat: 0.08 }
  }[room.floorType] || { color: 0xffe4c4, emissive: 0x452d18, emissiveIntensity: 0.25, roughness: 0.38, clearcoat: 0.25 };

  const floorAlbedo = room.floorType === 'oak' ? makeHoneyOakTexture(len + 80) : floorSet.map;
  const floorMat = makeStdMat({
    color: room.floorType === 'oak' ? 0xffffff : floorStyle.color,
    emissive: room.floorType === 'oak' ? 0x261a0e : floorStyle.emissive,
    emissiveIntensity: room.floorType === 'oak' ? 0.14 : floorStyle.emissiveIntensity,
    map: floorAlbedo,
    normalMap: floorSet.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: floorSet.roughnessMap,
    roughness: floorStyle.roughness,
    metalness: 0.02,
    clearcoat: floorStyle.clearcoat,
    clearcoatRoughness: 0.22,
    roughness: room.reflective ? 0.16 : floorStyle.roughness,
    metalness: room.reflective ? 0.14 : floorStyle.metalness,
    envMapIntensity: room.reflective ? 1.35 : 0.95,
    transparent: false,
    opacity: 1.0
  });
  const floorGeo = new THREE.PlaneGeometry(WALL_X * 2 + 2, len + 80);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.set(0, 0, (len + 40) / 2 - 20);
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  const usePlanarReflector = room.reflective && SWITCHES.quality === 'ultra' && !IS_MOBILE;
  if (usePlanarReflector) {
    floorMat.transparent = true;
    floorMat.opacity = 0.72;
  }
  let reflector = null;
  if (usePlanarReflector) {
    reflector = new Reflector(new THREE.PlaneGeometry(TRACK_WIDTH + 4.5, Math.min(len + 20, 420)), {
      clipBias: 0.003,
      textureWidth: 256,
      textureHeight: 256,
      color: room.id === 1 ? 0xdde8f2 : 0xeedce8
    });
    reflector.rotation.x = -Math.PI / 2;
    reflector.position.set(0, -0.015, (len + 40) / 2 - 20);
    group.add(reflector);
  }

  // Subtle pastel lane guides
  const laneGuideMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.5, transparent: true, opacity: 0.16
  });
  for (const lx of [-1.28, 1.28]) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.055, len + 16), laneGuideMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(lx, 0.012, len / 2);
    group.add(strip);
  }

  // 4. Walls, Wainscoting, Pleated Curtains, Sky Windows, Wall Art & Bunting
  const volBeams = [];
  const warmLights = [];

  if (!isOutdoor) {
    const wpSet = room.id === 1 ? getWallSet(len + 80) : getWallpaperSet(len + 80);
    const brightWallColors = [0xfff3df, 0xeef6f2, 0xf9e6ce, 0xe8f6e0, 0xfcebf6];
    const wallMat = new THREE.MeshStandardMaterial({
      color: brightWallColors[room.id] || 0xfff3df,
      emissive: 0x2a221a,
      emissiveIntensity: 0.14,
      normalMap: wpSet.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.84
    });
    const wainscotColors = [0xfffaf2, 0xf6fbf9, 0xfaf2e6, 0xf5faf2, 0xfff5fb];
    const wainscotMat = new THREE.MeshStandardMaterial({
      color: wainscotColors[room.id] || 0xfffaf2,
      roughness: 0.48,
      metalness: 0.02
    });
    const trimWoodMat = new THREE.MeshStandardMaterial({ color: 0xfffcf8, roughness: 0.40 });

    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(len + 80, CEIL_H), wallMat);
      wall.position.set(side * WALL_X, CEIL_H / 2, (len + 40) / 2 - 20);
      wall.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
      wall.receiveShadow = true;
      group.add(wall);

      const wainscot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.75, len + 80), wainscotMat);
      wainscot.position.set(side * (WALL_X - 0.06), 1.38, (len + 40) / 2 - 20);
      wainscot.receiveShadow = true;
      group.add(wainscot);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, len + 80), trimWoodMat);
      rail.position.set(side * (WALL_X - 0.1), 2.78, (len + 40) / 2 - 20);
      group.add(rail);

      const skirtingColors = [0xe4cfb6, 0xd2e2dc, 0xdec6aa, 0xe0ece0, 0xefcde2];
      const skirtingMat = new THREE.MeshStandardMaterial({
        color: skirtingColors[room.id] || 0xe4cfb6,
        roughness: 0.44
      });
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.56, len + 80), skirtingMat);
      base.position.set(side * (WALL_X - 0.12), 0.28, (len + 40) / 2 - 20);
      base.receiveShadow = true;
      group.add(base);

      // Subtle floor-wall AO contact shadow strip grounding every wall!
      const wallAO = new THREE.Mesh(
        new THREE.PlaneGeometry(0.65, len + 80),
        new THREE.MeshBasicMaterial({ color: 0x3b2a1e, transparent: true, opacity: 0.16, depthWrite: false })
      );
      wallAO.rotation.x = -Math.PI / 2;
      wallAO.position.set(side * (WALL_X - 0.52), 0.011, (len + 40) / 2 - 20);
      group.add(wallAO);

      const crown = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, len + 80), trimWoodMat);
      crown.position.set(side * (WALL_X - 0.16), CEIL_H - 0.16, (len + 40) / 2 - 20);
      group.add(crown);
    }

    // Bright airy ceiling
    const ceil = new THREE.Mesh(
      new THREE.PlaneGeometry(WALL_X * 2 + 1, len + 80),
      new THREE.MeshStandardMaterial({ color: 0xfffaf2, emissive: 0x262018, emissiveIntensity: 0.14, roughness: 0.90 })
    );
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, CEIL_H, (len + 40) / 2 - 20);
    group.add(ceil);

    // Warm light-oak rafters + glowing paper-lantern / dome pendant lamps
    const beamMat = new THREE.MeshStandardMaterial({ color: 0xc99c6e, roughness: 0.52 });
    const lampGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfff9e6, emissive: 0xffe09a, emissiveIntensity: 2.0, roughness: 0.22
    });
    const pastelBuntingCols = [0xff8fa3, 0xffd166, 0x95d5b2, 0x8ecae6, 0xc9a0ff];

    for (let z = 6; z < len + 12; z += 24) {
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(WALL_X * 2, 0.36, 0.36), beamMat);
      rafter.position.set(0, CEIL_H - 0.18, z);
      getChunk(z).add(rafter);

      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.7, 6), beamMat);
      cord.position.set(0, CEIL_H - 1.1, z);
      getChunk(z).add(cord);

      const shade = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
        new THREE.MeshStandardMaterial({ color: 0xfff4e4, roughness: 0.45, side: THREE.DoubleSide })
      );
      shade.position.set(0, CEIL_H - 2.05, z);
      getChunk(z).add(shade);

      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), lampGlowMat);
      bulb.position.set(0, CEIL_H - 2.18, z);
      getChunk(z).add(bulb);

      // Festive pastel pennant bunting in Nursery & Toy Store!
      if ((room.id === 0 || room.id === 4) && z % 48 === 6) {
        const bunt = buildPennantBunting(WALL_X * 1.92, CEIL_H - 2.1, pastelBuntingCols);
        bunt.position.z = z + 10;
        getChunk(z).add(bunt);
      }
    }

    // Architectural Pastel Room Archways (breaking corridor repetition!)
    const archColors = [0xfff4e4, 0xf0f7f4, 0xf8ebda, 0xf0f8ee, 0xffeaf6];
    const archMat = new THREE.MeshStandardMaterial({ color: archColors[room.id] || 0xfff4e4, roughness: 0.46 });
    for (let z = 68; z < finishZ - 26; z += 74) {
      const arch = new THREE.Group();
      arch.position.set(0, 0, z);
      for (const s of [-1, 1]) {
        const pier = new THREE.Mesh(new RoundedBoxGeometry(2.4, CEIL_H, 1.1, 3, 0.08), archMat);
        pier.position.set(s * (WALL_X - 1.2), CEIL_H / 2, 0);
        pier.castShadow = false;
        pier.receiveShadow = true;
        arch.add(pier);
      }
      const header = new THREE.Mesh(new RoundedBoxGeometry(WALL_X * 2, CEIL_H - 8.1, 1.1, 3, 0.08), archMat);
      header.position.set(0, 8.1 + (CEIL_H - 8.1) / 2, 0);
      header.castShadow = false;
      arch.add(header);
      getChunk(z).add(arch);
    }

    // Sunlit Sky-Backed Mullioned Windows + REAL Pleated Sheer Curtains + Golden God-Rays
    const winSkyMat = new THREE.MeshBasicMaterial({ map: makeWindowBackdropTexture(room.id) });
    const curtainTint = room.id === 1 ? '#f2f9ff' : room.id === 4 ? '#fff2f8' : '#fffaf2';
    const curtainMat = makeStdMat({
      map: makeSheerCurtainTexture(curtainTint),
      roughness: 0.82,
      sheen: 0.65,
      sheenColor: new THREE.Color(0xffffff),
      transparent: true,
      opacity: 0.90,
      side: THREE.DoubleSide
    });
    const rodMat = new THREE.MeshStandardMaterial({ color: 0xe2b866, metalness: 0.78, roughness: 0.25 });
    const volMat = makeVolumetricBeamMaterial(room.id === 2 ? 0xffd08c : 0xfff0c4);
    const frameWoodMat = new THREE.MeshStandardMaterial({ color: 0xd9a870, roughness: 0.45 });

    function makeSunlitWindow() {
      const win = new THREE.Group();
      // Sky + clouds + garden greenery pane!
      win.add(new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.2), winSkyMat));
      // Crisp white mullions
      for (const mx of [-2.85, 0, 2.85]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 5.45, 0.22), trimWoodMat);
        bar.position.set(mx, 0, 0.08);
        win.add(bar);
      }
      for (const my of [-2.65, 0, 2.65]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.18, 0.22), trimWoodMat);
        bar.position.set(0, my, 0.08);
        win.add(bar);
      }
      // Brass curtain rod + finials
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 7.6, 10), rodMat);
      rod.rotation.z = Math.PI / 2;
      rod.position.set(0, 2.95, 0.34);
      win.add(rod);
      for (const fx of [-3.85, 3.85]) {
        const fin = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), rodMat);
        fin.position.set(fx, 2.95, 0.34);
        win.add(fin);
      }
      // Real sculpted pleated sheer curtains (left & right)!
      const cGeo = getPleatedCurtainGeo();
      for (const cx of [-3.05, 3.05]) {
        const drape = new THREE.Mesh(cGeo, curtainMat);
        drape.position.set(cx, -0.15, 0.36);
        win.add(drape);
      }
      return win;
    }

    let artIdx = 0;
    for (let z = -4; z < len; z += 36) {
      const win = makeSunlitWindow();
      win.position.set(-WALL_X + 0.14, 6.0, z);
      win.rotation.y = Math.PI / 2;
      getChunk(z).add(win);

      // Soft warm golden sunbeams slanting across the room
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 16.0), volMat);
      beam.position.set(-WALL_X + 6.2, 3.7, z + 1.5);
      beam.rotation.z = -0.66;
      beam.rotation.y = 0.22;
      getChunk(z).add(beam);
      volBeams.push(beam);

      // Warm Framed Storybook Nursery/Home Art on the right wall!
      const artGrp = new THREE.Group();
      artGrp.position.set(WALL_X - 0.16, 5.2, z + 8);
      artGrp.rotation.y = -Math.PI / 2;
      const frame = new THREE.Mesh(new RoundedBoxGeometry(2.3, 2.8, 0.12, 2, 0.03), frameWoodMat);
      const canvasMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.96, 2.46),
        new THREE.MeshStandardMaterial({ map: makeNurseryArtTexture(artIdx++), roughness: 0.65 })
      );
      canvasMesh.position.z = 0.07;
      artGrp.add(frame, canvasMesh);
      getChunk(z).add(artGrp);

      // Warm pool of window sunlight cast onto the floor planks/tiles!
      const poolMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(8.6, 6.4),
        new THREE.MeshBasicMaterial({
          map: makeWindowLightPoolTexture(),
          transparent: true,
          opacity: 0.42,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      poolMesh.rotation.x = -Math.PI / 2;
      poolMesh.position.set(-WALL_X + 5.8, 0.016, z + 1.5);
      getChunk(z).add(poolMesh);
      volBeams.push(poolMesh);
    }

    // Baby-eye-height wall decor (y = 1.85) along BOTH walls + cozy patterned side rugs beside the lanes!
    const lowFrameGeo = new RoundedBoxGeometry(1.45, 1.75, 0.10, 2, 0.03);
    const lowCanvasGeo = new THREE.PlaneGeometry(1.20, 1.50);
    const lowArtMats = [0, 1, 2, 3].map((k) => new THREE.MeshStandardMaterial({ map: makeNurseryArtTexture(k), roughness: 0.65 }));
    const sideRugGeo = new THREE.PlaneGeometry(3.4, 5.2);
    sideRugGeo.rotateX(-Math.PI / 2);
    const sideRugMats = [0, 1, 2, 3].map((k) => new THREE.MeshStandardMaterial({ map: makeSideRugTexture(k), roughness: 0.88 }));

    for (let z = 12; z < finishZ - 12; z += 22) {
      const idx = Math.floor(z / 22);
      const side = idx % 2 === 0 ? -1 : 1;

      // Baby-eye-height framed art on wainscoting wall
      const lowArt = new THREE.Group();
      lowArt.position.set(side * (WALL_X - 0.18), 1.92, z + 6);
      lowArt.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
      const lf = new THREE.Mesh(lowFrameGeo, frameWoodMat);
      const lc = new THREE.Mesh(lowCanvasGeo, lowArtMats[idx % lowArtMats.length]);
      lc.position.z = 0.06;
      lowArt.add(lf, lc);
      getChunk(z).add(lowArt);

      // Cozy woven side rug beside the racing lanes (breaks up bare corridor floor!)
      const sRug = new THREE.Mesh(sideRugGeo, sideRugMats[(idx + room.id) % sideRugMats.length]);
      sRug.position.set(-side * 6.3, 0.015, z + 2);
      sRug.receiveShadow = true;
      getChunk(z).add(sRug);
    }

    // Bright Finish Back Wall + Centered Sunlit Sanctuary Window (visible behind Mom's Hug!)
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(WALL_X * 2 + 2, CEIL_H), wallMat);
    backWall.position.set(0, CEIL_H / 2, finishZ + 18);
    backWall.rotation.y = Math.PI;
    group.add(backWall);

    const backWain = new THREE.Mesh(new THREE.BoxGeometry(WALL_X * 2 + 2, 2.75, 0.16), wainscotMat);
    backWain.position.set(0, 1.38, finishZ + 17.9);
    group.add(backWain);

    const sanctWin = makeSunlitWindow();
    sanctWin.position.set(0, 5.8, finishZ + 17.7);
    sanctWin.rotation.y = Math.PI;
    group.add(sanctWin);

    // Framed storybook art flanking Mom's finish window
    for (const [ax, ak] of [[-5.8, 0], [5.8, 1]]) {
      const aG = new THREE.Group();
      aG.position.set(ax, 5.2, finishZ + 17.75);
      aG.rotation.y = Math.PI;
      const fr = new THREE.Mesh(new RoundedBoxGeometry(2.1, 2.6, 0.12, 2, 0.03), frameWoodMat);
      const cv = new THREE.Mesh(
        new THREE.PlaneGeometry(1.8, 2.3),
        new THREE.MeshStandardMaterial({ map: makeNurseryArtTexture(ak), roughness: 0.65 })
      );
      cv.position.z = 0.07;
      aG.add(fr, cv);
      group.add(aG);
    }

    // Menu Back Wall (z = -18) so menu shot shows a bright sunlit nursery backdrop instead of fog void!
    const menuBackWall = new THREE.Mesh(new THREE.PlaneGeometry(WALL_X * 2 + 2, CEIL_H), wallMat);
    menuBackWall.position.set(0, CEIL_H / 2, -16);
    group.add(menuBackWall);
    const menuWain = new THREE.Mesh(new THREE.BoxGeometry(WALL_X * 2 + 2, 2.75, 0.16), wainscotMat);
    menuWain.position.set(0, 1.38, -15.9);
    group.add(menuWain);
    const menuWin = makeSunlitWindow();
    menuWin.position.set(0, 5.8, -15.75);
    group.add(menuWin);
  } else {
    // ---- SUNNY BACKYARD (Lush Green Lawn, White Picket Fence, Leafy Trees, Flowerbeds & 3D Clouds!) ----
    const grassSet = getGrassSet(len + 80);
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0xa8e07c,
      map: grassSet.map,
      normalMap: grassSet.normalMap,
      roughnessMap: grassSet.roughnessMap,
      roughness: 0.88
    });
    for (const side of [-1, 1]) {
      const lawn = new THREE.Mesh(new THREE.PlaneGeometry(42, len + 100), grassMat);
      lawn.rotation.x = -Math.PI / 2;
      lawn.position.set(side * (WALL_X + 16), -0.02, (len + 40) / 2 - 20);
      lawn.receiveShadow = true;
      group.add(lawn);
    }

    // Crisp White Picket Fence (Instanced for high FPS!)
    const postCount = Math.floor((len + 60) / 1.45) * 2;
    const picketGeo = new RoundedBoxGeometry(0.16, 2.25, 0.58, 2, 0.03);
    const picketMat = new THREE.MeshStandardMaterial({ color: 0xfffdf8, roughness: 0.52 });
    const pickets = new THREE.InstancedMesh(picketGeo, picketMat, postCount);
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let z = -15; z < len + 35 && idx + 1 < postCount; z += 1.45) {
      for (const side of [-1, 1]) {
        dummy.position.set(side * (WALL_X - 0.5), 1.12, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        pickets.setMatrixAt(idx++, dummy.matrix);
      }
    }
    pickets.instanceMatrix.needsUpdate = true;
    pickets.castShadow = false;
    pickets.receiveShadow = true;
    group.add(pickets);

    // Lush Leafy Trees + Blooming Flowerbeds along both sides!
    const flowerCols = [0xffd166, 0xff7aa2, 0xffffff, 0xff9f43];
    const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x5ab85c, roughness: 0.82 });
    for (let z = 6; z < finishZ + 20; z += 22) {
      const side = (Math.floor(z / 22) % 2 === 0) ? -1 : 1;
      const tree = buildGardenTree(1.05 + rand() * 0.35);
      tree.position.set(side * (WALL_X + 3.2), 0, z);
      getChunk(z).add(tree);

      // Soft flowering bush on opposite side
      const bush = new THREE.Mesh(new THREE.SphereGeometry(1.45, 14, 10), hedgeMat);
      bush.scale.set(1.2, 0.72, 1.35);
      bush.position.set(-side * (WALL_X - 2.2), 0.72, z + 6);
      bush.castShadow = false;
      getChunk(z).add(bush);

      for (let f = 0; f < 5; f++) {
        const fl = new THREE.Mesh(
          new THREE.SphereGeometry(0.20, 8, 8),
          new THREE.MeshStandardMaterial({ color: flowerCols[(f + Math.floor(z)) % flowerCols.length], roughness: 0.5 })
        );
        fl.position.set(-side * (WALL_X - 2.2) + (rand() - 0.5) * 1.8, 1.25 + rand() * 0.35, z + 6 + (rand() - 0.5) * 1.8);
        getChunk(z).add(fl);
      }
    }

    // Fluffy 3D White Clouds floating in the blue backyard sky!
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.9 });
    for (let z = 25; z < len + 60; z += 48) {
      const cg = new THREE.Group();
      cg.position.set((rand() - 0.5) * 34, 16 + rand() * 6, z);
      for (const [cx, cy, cz, cr] of [[0, 0, 0, 2.8], [-2.4, -0.4, 0.3, 2.0], [2.5, -0.3, -0.2, 2.2]]) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(cr, 12, 10), cloudMat);
        puff.position.set(cx, cy, cz);
        cg.add(puff);
      }
      getChunk(z).add(cg);
    }
  }

  // 5. Floating Sunlit Golden Dust Motes
  const moteCount = 240;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (rand() - 0.5) * (WALL_X * 1.7);
    motePos[i * 3 + 1] = 0.6 + rand() * 7.2;
    motePos[i * 3 + 2] = rand() * len;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const dustMotes = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({
      color: 0xfff4cc, size: 0.14, transparent: true, opacity: 0.52,
      depthWrite: false, blending: THREE.AdditiveBlending
    })
  );
  group.add(dustMotes);

  // 6. Menu Hero Sunlit Nursery Backdrop (z = -12..-2)
  if (!isOutdoor) {
    // Cozy circular pastel playmat right under the menu babies!
    const playmat = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 4.3, 0.06, 36),
      makeStdMat({ color: 0xfff2e2, roughness: 0.88, sheen: 0.65 })
    );
    playmat.position.set(0, 0.03, -0.5);
    playmat.receiveShadow = true;
    group.add(playmat);

    const playmatRing = new THREE.Mesh(
      new THREE.RingGeometry(3.45, 3.85, 36),
      new THREE.MeshStandardMaterial({ color: 0xffb3c1, roughness: 0.85, side: THREE.DoubleSide })
    );
    playmatRing.rotation.x = -Math.PI / 2;
    playmatRing.position.set(0, 0.065, -0.5);
    group.add(playmatRing);

    // Bright pastel bunting across the menu scene
    const menuBunt = buildPennantBunting(16, 5.8, [0xff8fa3, 0xffd166, 0x95d5b2, 0x8ecae6, 0xc9a0ff]);
    menuBunt.position.z = -9.5;
    getChunk(-8).add(menuBunt);

    // Wooden baby crib on left + cozy sofa & rubber duck on right!
    const heroCrib = buildNurseryCrib();
    heroCrib.position.set(-6.6, 0, -7.8);
    heroCrib.rotation.y = 0.35;
    getChunk(-8).add(heroCrib);

    attachModel(getChunk(-8), 'sofa', 4.2, [6.8, 0, -8.0], -Math.PI * 0.42);
    attachModel(getChunk(-8), 'plant', 4.0, [-8.2, 0, -13.0], 0.5);
    attachModel(getChunk(-8), 'plant', 3.8, [8.2, 0, -13.0], -0.5);
    attachModel(getChunk(-8), 'duck', 1.35, [4.0, 0, -3.2], -0.65);
    attachModel(getChunk(-8), 'elephant', 1.45, [-4.2, 0, -2.8], 0.75);
  }

  // 7. Room-Specific Warm Hero Furniture Along the Track (No dark gothic chairs!)
  for (let z = 14; z < finishZ - 16; z += 34) {
    const segIdx = Math.floor(z / 34);

    if (room.id === 0) {
      // Sunlit Nursery: Cribs, Sofas, Rocking Chairs, Plants, Toy Shelves, Ducks!
      if (segIdx % 3 === 0) {
        const crib = buildNurseryCrib();
        crib.position.set(7.2, 0, z);
        crib.rotation.y = -Math.PI / 2;
        addFloorContactShadow(getChunk(z), crib.position.x, crib.position.z, 2.3, 1.5); getChunk(z).add(crib);
        attachModel(getChunk(z), 'plant', 4.2, [-8.2, 0, z + 5], rand() * 6);
        attachModel(getChunk(z), 'duck', 1.5, [-6.0, 0, z - 4], 0.55);
      } else if (segIdx % 3 === 1) {
        attachModel(getChunk(z), 'sofa', 4.3, [-7.2, 0, z], Math.PI * 0.48);
        const toyShelf = buildStockedToyShelf();
        toyShelf.position.set(8.2, 0, z + 3);
        toyShelf.rotation.y = -Math.PI / 2;
        addFloorContactShadow(getChunk(z), toyShelf.position.x, toyShelf.position.z, 1.4, 2.2); getChunk(z).add(toyShelf);
      } else {
        attachModel(getChunk(z), 'rockingchair', 4.8, [7.4, 0, z], -Math.PI * 0.62);
        attachModel(getChunk(z), 'elephant', 1.9, [-6.2, 0, z + 4], 0.7);
        attachModel(getChunk(z), 'books', 1.6, [-7.4, 0, z - 4], 0.3);
      }
    } else if (room.id === 1) {
      // Marble Kitchen: Bright Pastel-Sage Kitchen Cabinets, Fruit Bowls, Plants, Wet Floor Sign!
      const side = segIdx % 2 === 0 ? 1 : -1;
      const cab = buildKitchenCabinet(5.2);
      cab.position.set(side * 8.0, 0, z);
      cab.rotation.y = side === 1 ? -Math.PI / 2 : Math.PI / 2;
      addFloorContactShadow(getChunk(z), cab.position.x, cab.position.z, 1.6, 2.8); getChunk(z).add(cab);
      if (segIdx % 2 === 0) {
        attachModel(getChunk(z), 'wetfloor', 2.2, [-6.2, 0, z + 5], 0.4);
        attachModel(getChunk(z), 'plant', 4.0, [-8.4, 0, z - 4], 1.1);
      } else {
        attachModel(getChunk(z), 'plant', 4.0, [8.4, 0, z + 5], -0.8);
      }
    } else if (room.id === 2) {
      // Cosy Living Room: Warm Sofas, Bookshelves, Potted Plants, Rocking Chairs!
      if (segIdx % 2 === 0) {
        attachModel(getChunk(z), 'sofa', 4.6, [7.2, 0, z], -Math.PI * 0.52);
        attachModel(getChunk(z), 'plant', 4.8, [-8.2, 0, z + 5], 0.8);
        attachModel(getChunk(z), 'books', 1.8, [-6.4, 0, z - 5], -0.4);
      } else {
        attachModel(getChunk(z), 'sofa', 4.6, [-7.2, 0, z], Math.PI * 0.52);
        attachModel(getChunk(z), 'rockingchair', 4.8, [7.4, 0, z + 3], -Math.PI * 0.65);
      }
    } else if (room.id === 3) {
      // Sunny Backyard: Potted plants + occasional charming garden gnome (not a gnome army!)
      if (segIdx % 3 === 0) {
        attachModel(getChunk(z), 'gnome', 3.2, [segIdx % 2 === 0 ? 7.2 : -7.2, 0, z], segIdx % 2 === 0 ? -0.6 : 0.6);
      }
      attachModel(getChunk(z), 'plant', 4.2, [segIdx % 2 === 0 ? -7.6 : 7.6, 0, z + 6], rand() * 6);
    } else {
      // Grand Toy Store: Stocked Colorful Toy Shelves + Hero Toys!
      const shelfL = buildStockedToyShelf();
      shelfL.position.set(8.2, 0, z);
      shelfL.rotation.y = -Math.PI / 2;
      getChunk(z).add(shelfL);

      if (segIdx % 2 === 0) {
        const shelfR = buildStockedToyShelf();
        shelfR.position.set(-8.2, 0, z + 4);
        shelfR.rotation.y = Math.PI / 2;
        getChunk(z).add(shelfR);
        attachModel(getChunk(z), 'duck', 2.2, [6.2, 0, z - 5], -0.6);
      } else {
        if (segIdx < 5) attachModel(getChunk(z), 'toycar', 2.4, [-6.8, 0, z + 2], Math.PI * 0.35);
        attachModel(getChunk(z), 'elephant', 2.1, [-6.0, 0, z - 6], 0.85);
      }
    }
  }

  // 8. Woven Area Rugs as Terrain
  const rugSet = getRugSet(3, 5);
  const rugMat = makeStdMat({
    color: 0xfff4e6,
    map: rugSet.map,
    normalMap: rugSet.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: rugSet.roughnessMap,
    roughness: 0.90,
    sheen: 0.72,
    sheenRoughness: 0.75,
    sheenColor: new THREE.Color(0xfff5e8)
  });
  if (!isOutdoor && !room.reflective) {
    for (let z = 18; z < finishZ - 24; z += 44) {
      const rug = new THREE.Mesh(new RoundedBoxGeometry(7.8, 0.08, 12.5, 2, 0.03), rugMat);
      rug.position.set(z % 88 === 18 ? -0.5 : 0.5, 0.035, z);
      rug.receiveShadow = true;
      getChunk(z).add(rug);
    }
  }

  // 9. Polished Hard-Surface Hurdles, Candies, Embossed Coins, Gates & Zones
  const entities = { hazards: [], candies: [], coins: [], gates: [], zones: [] };

  const blockLetters = ['A', 'B', 'C', 'P', 'S', '1', '2'];
  const blockColors = ['#f05a5a', '#4da6ff', '#38c996', '#ffb733', '#a86bf7'];
  const blockMats = blockLetters.map((ch, idx) => {
    const tex = getAlphabetBlockTex(ch, blockColors[idx % blockColors.length]);
    return makeStdMat({
      map: tex.map, bumpMap: tex.bumpMap, bumpScale: 0.035, roughness: 0.38, clearcoat: 0.32
    });
  });

  const coinFace = getCoinFaceTex();
  const coinRimMat = new THREE.MeshStandardMaterial({
    color: 0xffe27a, roughness: 0.22, metalness: 0.42, emissive: 0xffc43a, emissiveIntensity: 0.95
  });
  const coinFaceMat = new THREE.MeshStandardMaterial({
    map: coinFace.map, bumpMap: coinFace.bumpMap, bumpScale: 0.03,
    color: 0xfff1b0, roughness: 0.24, metalness: 0.28, emissive: 0xffcc45, emissiveIntensity: 1.05,
    emissiveMap: coinFace.map
  });
  const coinGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.09, 24);
  coinGeo.rotateX(Math.PI / 2);

  function buildHardSurfaceToyHurdle(kind, idx) {
    const g = new THREE.Group();
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 1.9),
      new THREE.MeshBasicMaterial({ map: makeContactShadowTexture(), transparent: true, depthWrite: false, opacity: 0.52 })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.02;
    g.add(sh);

    if (kind === 'apples' && idx % 2 === 0) {
      attachModel(g, 'apple', 0.95, [0, 0, 0], idx * 0.8);
    } else if (idx % 4 === 0) {
      attachModel(g, 'duck', 1.15, [0, 0, 0], idx * 0.5);
    } else if (idx % 4 === 1) {
      const b1 = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.76, 0.76, 3, 0.055), blockMats[idx % blockMats.length]);
      b1.position.set(-0.4, 0.38, 0); b1.rotation.y = 0.14; b1.castShadow = true; g.add(b1);
      const b2 = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.76, 0.76, 3, 0.055), blockMats[(idx + 2) % blockMats.length]);
      b2.position.set(0.4, 0.38, 0.05); b2.rotation.y = -0.18; b2.castShadow = true; g.add(b2);
      const b3 = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.68, 0.68, 3, 0.055), blockMats[(idx + 4) % blockMats.length]);
      b3.position.set(0.0, 1.10, 0.02); b3.rotation.y = 0.25; b3.castShadow = true; g.add(b3);
    } else if (idx % 4 === 2) {
      const woodM = new THREE.MeshStandardMaterial({ color: 0xe6b984, roughness: 0.42 });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.60, 0.12, 20), woodM);
      base.position.y = 0.06; base.castShadow = true; g.add(base);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.05, 14), woodM);
      post.position.y = 0.56; g.add(post);
      const ringCols = [0xff5e7e, 0xff9f43, 0xffd166, 0x38d39f, 0x56b4ff];
      for (let ri = 0; ri < 5; ri++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.42 - ri * 0.055, 0.095, 12, 22),
          makeStdMat({ color: ringCols[ri], roughness: 0.18, clearcoat: 0.9 })
        );
        ring.rotation.x = Math.PI / 2; ring.position.y = 0.20 + ri * 0.175; ring.castShadow = true; g.add(ring);
      }
    } else {
      attachModel(g, 'elephant', 1.15, [0, 0, 0], idx * 0.7);
    }
    return g;
  }

  // Power-Up Gates (with x + tierTarget properly set!)
  const gateColors = [0x56b4ff, 0xff6b8a, 0x38d39f, 0xffca3a, 0xb06af7];
  // Starter coin line right at z = 14m (instant action within 1.5 seconds of Start Race!)
  for (let ci = 0; ci < 4; ci++) {
    const cz = 14 + ci * 2.2;
    const coin = new THREE.Mesh(coinGeo, [coinRimMat, coinFaceMat, coinFaceMat]);
    coin.position.set(LANE_X[1], 0.72, cz);
    group.add(coin);
    entities.coins.push({ mesh: coin, x: LANE_X[1], z: cz, lane: 1, collected: false, phase: ci * 0.7 });
  }

  const gateStep = Math.max(44, Math.floor((finishZ - 46) / 6));
  let gateIndex = 0;
  for (let z = 30; z < finishZ - 26; z += gateStep) {
    const lane = gateIndex === 0 ? 1 : Math.floor(rand() * 3);
    const col = gateColors[gateIndex % gateColors.length];
    const gate = new THREE.Group();
    gate.position.set(LANE_X[lane], 0, z);
    const archMat = makeStdMat({
      color: col, emissive: col, emissiveIntensity: 0.72, roughness: 0.16, clearcoat: 0.9
    });
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.12, 14, 28, Math.PI), archMat);
    arch.position.y = 1.45; gate.add(arch);
    for (const s of [-1.15, 1.15]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.5, 12), archMat);
      post.position.set(s, 0.75, 0); gate.add(post);
    }
    const curtain = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 2.2),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.15, side: THREE.DoubleSide })
    );
    curtain.position.y = 1.25; gate.add(curtain);
    group.add(gate);
    entities.gates.push({
      mesh: gate, x: LANE_X[lane], z, lane,
      tierTarget: Math.min(5, gateIndex + 1),
      passed: false, collected: false
    });
    gateIndex++;
  }

  // Hurdles, Candies & Coins (all with x, hit, collected properly set!)
  const candyTex = makeCandySwirlTexture('#ff5e8e', '#ffffff');
  const candyTex2 = makeCandySwirlTexture('#38d39f', '#fff8e0');
  let hurdleCount = 0;
  for (let z = 20; z < finishZ - 14; z += 11.5) {
    if (entities.gates.some((g) => Math.abs(g.z - z) < 6)) continue;
    const r = rand();
    const lane = Math.floor(rand() * 3);
    if (r < 0.44) {
      const mesh = buildHardSurfaceToyHurdle(room.hazardKind, hurdleCount++);
      mesh.position.set(LANE_X[lane], 0, z);
      group.add(mesh);
      entities.hazards.push({
        mesh, x: LANE_X[lane], z, lane, baseX: LANE_X[lane], hit: false,
        moving: room.hazardKind === 'rccar' || room.hazardKind === 'apples',
        phase: rand() * Math.PI * 2
      });
    } else if (r < 0.64) {
      const candy = new THREE.Group();
      const stick = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 0.95, 10),
        new THREE.MeshStandardMaterial({ color: 0xf8f8f8, roughness: 0.35 })
      );
      stick.position.y = 0.48; candy.add(stick);
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.46, 0.14, 24),
        makeStdMat({ map: rand() > 0.5 ? candyTex : candyTex2, roughness: 0.12, clearcoat: 1.0 })
      );
      disc.rotation.x = Math.PI / 2; disc.position.y = 1.12; candy.add(disc);
      candy.position.set(LANE_X[lane], 0, z);
      group.add(candy);
      entities.candies.push({ mesh: candy, x: LANE_X[lane], z, lane, hit: false });
    } else {
      for (let ci = 0; ci < 3; ci++) {
        const cz = z + ci * 2.2;
        const coin = new THREE.Mesh(coinGeo, [coinRimMat, coinFaceMat, coinFaceMat]);
        coin.position.set(LANE_X[lane], 0.72, cz);
        group.add(coin);
        entities.coins.push({ mesh: coin, x: LANE_X[lane], z: cz, lane, collected: false, phase: ci * 0.7 });
      }
    }
  }

  for (let z = 32; z < finishZ - 24; z += 36) {
    const lane = Math.floor(rand() * 3);
    const kind = room.zoneKind;
    let zoneMesh;
    if (kind === 'milk') {
      zoneMesh = new THREE.Mesh(
        new THREE.CircleGeometry(1.18, 22),
        makeStdMat({ color: 0xfffef8, roughness: 0.06, clearcoat: 1.0 })
      );
      zoneMesh.rotation.x = -Math.PI / 2;
      zoneMesh.position.set(LANE_X[lane], 0.018, z);
    } else if (kind === 'conveyor') {
      zoneMesh = new THREE.Mesh(
        new RoundedBoxGeometry(2.15, 0.07, 6.2, 2, 0.02),
        new THREE.MeshStandardMaterial({ color: 0x38d39f, emissive: 0x157a55, emissiveIntensity: 0.45, roughness: 0.35 })
      );
      zoneMesh.position.set(LANE_X[lane], 0.035, z);
    } else if (kind === 'sprinkler') {
      zoneMesh = new THREE.Mesh(
        new THREE.TorusGeometry(1.1, 0.08, 10, 22),
        makeStdMat({ color: 0x74d4ff, transparent: true, opacity: 0.55, roughness: 0.1 })
      );
      zoneMesh.rotation.x = Math.PI / 2;
      zoneMesh.position.set(LANE_X[lane], 0.1, z);
    } else {
      zoneMesh = new THREE.Mesh(new RoundedBoxGeometry(2.15, 0.06, 5.2, 2, 0.02), rugMat);
      zoneMesh.position.set(LANE_X[lane], 0.03, z);
      zoneMesh.receiveShadow = true;
    }
    group.add(zoneMesh);
    const zoneHalfLen = kind === 'conveyor' ? 3.1 : kind === 'rug' || kind === 'carpet' ? 2.6 : 1.3;
    const zoneEffect = kind === 'conveyor' ? 'boost' : kind === 'milk' ? 'slip' : kind === 'sprinkler' ? 'mist' : 'drag';
    entities.zones.push({ mesh: zoneMesh, x: LANE_X[lane], z, zStart: z - zoneHalfLen, zEnd: z + zoneHalfLen, lane, kind, effect: zoneEffect });
  }

  // 10. Instanced Pastel Floor Clutter (scattered wooden blocks along edges)
  const clutterCount = 110;
  const clutterGeo = new RoundedBoxGeometry(0.36, 0.36, 0.36, 2, 0.045);
  const clutterMat = makeStdMat({ roughness: 0.36, clearcoat: 0.35 });
  const clutterInst = new THREE.InstancedMesh(clutterGeo, clutterMat, clutterCount);
  const cDummy = new THREE.Object3D();
  const cCol = new THREE.Color();
  const cPal = [0xff708d, 0x56b4ff, 0xffd166, 0x56d8a8, 0xb06af7, 0xffa852];
  for (let i = 0; i < clutterCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    cDummy.position.set(side * (4.4 + rand() * 3.8), 0.18, 4 + rand() * (finishZ - 8));
    cDummy.rotation.set(0, rand() * Math.PI * 2, 0);
    cDummy.scale.setScalar(0.65 + rand() * 0.7);
    cDummy.updateMatrix();
    clutterInst.setMatrixAt(i, cDummy.matrix);
    clutterInst.setColorAt(i, cCol.setHex(cPal[i % cPal.length]));
  }
  clutterInst.instanceMatrix.needsUpdate = true;
  if (clutterInst.instanceColor) clutterInst.instanceColor.needsUpdate = true;
  clutterInst.castShadow = true;
  clutterInst.receiveShadow = true;
  group.add(clutterInst);

  // V4.1 Instanced Pastel Toy Balls & Soft Floor Cushions beside lanes (stripped on Low tier for phone FPS!)
  const ballCount = 56;
  const ballInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.30, 12, 10),
    makeStdMat({ roughness: 0.28, clearcoat: 0.55 }),
    ballCount
  );
  for (let i = 0; i < ballCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const sc = 0.78 + rand() * 0.52;
    cDummy.position.set(side * (4.7 + rand() * 3.6), 0.30 * sc, 6 + rand() * (finishZ - 12));
    cDummy.rotation.set(0, rand() * Math.PI, 0);
    cDummy.scale.setScalar(sc);
    cDummy.updateMatrix();
    ballInst.setMatrixAt(i, cDummy.matrix);
    ballInst.setColorAt(i, cCol.setHex(cPal[(i + 2) % cPal.length]));
  }
  ballInst.instanceMatrix.needsUpdate = true;
  if (ballInst.instanceColor) ballInst.instanceColor.needsUpdate = true;
  ballInst.castShadow = true;
  ballInst.receiveShadow = true;
  group.add(ballInst);

  const cushionCount = 38;
  const cushionInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.56, 0.62, 0.20, 14),
    makeStdMat({ roughness: 0.84, sheen: 0.65 }),
    cushionCount
  );
  const cushPal = [0xffb3c1, 0xffe09a, 0xa8e0c8, 0xa8d4f8, 0xd8b8ff];
  for (let i = 0; i < cushionCount; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    cDummy.position.set(side * (5.2 + rand() * 3.2), 0.10, 10 + rand() * (finishZ - 16));
    cDummy.rotation.set(0, rand() * Math.PI, 0);
    cDummy.scale.set(0.85 + rand() * 0.4, 1, 0.85 + rand() * 0.4);
    cDummy.updateMatrix();
    cushionInst.setMatrixAt(i, cDummy.matrix);
    cushionInst.setColorAt(i, cCol.setHex(cushPal[i % cushPal.length]));
  }
  cushionInst.instanceMatrix.needsUpdate = true;
  if (cushionInst.instanceColor) cushionInst.instanceColor.needsUpdate = true;
  cushionInst.receiveShadow = true;
  group.add(cushionInst);

  // 11. Warm Sunlit Finish Sanctuary (Mother's Hug!)
  const finishGroup = new THREE.Group();
  finishGroup.position.set(0, 0, finishZ);
  group.add(finishGroup);

  const bannerMat = new THREE.MeshStandardMaterial({
    map: makeBannerTexture("MOM'S HUG FINISH!", '#ff6b8a'), roughness: 0.35
  });
  const banner = new THREE.Mesh(new RoundedBoxGeometry(9.6, 1.35, 0.24, 2, 0.06), bannerMat);
  banner.position.set(0, 4.8, 0);
  finishGroup.add(banner);
  for (const s of [-4.6, 4.6]) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.16, 5.2, 12),
      new THREE.MeshStandardMaterial({ color: 0xf4c44e, metalness: 0.72, roughness: 0.22 })
    );
    pole.position.set(s, 2.6, 0);
    finishGroup.add(pole);
  }

  // Soft plush warm blush-cream circular rug for Mom & Pookie's hug (rich tone, zero washout!)
  const hugRug = new THREE.Mesh(
    new THREE.CylinderGeometry(3.8, 3.9, 0.10, 40),
    makeStdMat({ color: 0xf0dac8, roughness: 0.90, sheen: 0.60 })
  );
  hugRug.position.set(0, 0.05, 5.8);
  hugRug.receiveShadow = true;
  finishGroup.add(hugRug);

  const hugRugTrim = new THREE.Mesh(
    new THREE.RingGeometry(3.2, 3.55, 40),
    new THREE.MeshStandardMaterial({ color: 0xe68496, roughness: 0.84, side: THREE.DoubleSide })
  );
  hugRugTrim.rotation.x = -Math.PI / 2;
  hugRugTrim.position.set(0, 0.105, 5.8);
  finishGroup.add(hugRugTrim);

  // Cute potted plant & rubber duck framing the cozy finish sanctuary
  attachModel(finishGroup, 'plant', 3.4, [-3.8, 0, 9.8], 0.5);
  attachModel(finishGroup, 'duck', 1.1, [3.0, 0, 8.0], -0.8);

  // Balanced FirstCry / Pixar portrait lighting: warm front face-fill (illuminates BOTH Mom & Baby faces evenly!) + golden back-rim!
  const hugKey = new THREE.PointLight(0xfff4e0, 2.6, 14, 1.5);
  hugKey.position.set(-0.2, 1.85, 3.7);
  finishGroup.add(hugKey);
  const hugRim = new THREE.PointLight(0xffcc78, 2.4, 15, 1.5);
  hugRim.position.set(-0.3, 2.5, 7.6);
  finishGroup.add(hugRim);
  warmLights.push(hugKey);

  function syncSwitches() {
    sky.visible = SWITCHES.sky;
    if (outdoorSkyDome) outdoorSkyDome.visible = SWITCHES.sky;
    sunLight.castShadow = SWITCHES.shadows;
    if (reflector) reflector.visible = SWITCHES.reflections;
    for (const b of volBeams) b.visible = SWITCHES.volumetric;
    dustMotes.visible = SWITCHES.volumetric;
    const showExtras = SWITCHES.instancing && SWITCHES.quality !== 'low';
    clutterInst.visible = SWITCHES.instancing;
    ballInst.visible = showExtras;
    cushionInst.visible = showExtras;
  }
  syncSwitches();

  function cull(focusZ, showFinish = false) {
    const minZ = focusZ - 16;
    const maxZ = focusZ + 96;
    for (const ch of chunks.values()) {
      ch.visible = ch.userData.zMax >= minZ && ch.userData.zMin <= maxZ;
    }
    finishGroup.visible = showFinish || focusZ >= finishZ - 108;
    for (const c of entities.coins) {
      c.mesh.visible = !c.collected && c.z >= focusZ - 2 && c.z <= maxZ;
    }
    for (const gt of entities.gates) {
      gt.mesh.visible = !gt.collected && gt.z >= focusZ - 2 && gt.z <= maxZ;
    }
    for (const h of entities.hazards) {
      h.mesh.visible = !h.hit && h.z >= focusZ - 8 && h.z <= maxZ;
    }
    for (const cd of entities.candies) {
      cd.mesh.visible = !cd.hit && cd.z >= focusZ - 6 && cd.z <= maxZ;
    }
    for (const zn of entities.zones) {
      if (zn.mesh) zn.mesh.visible = zn.zEnd >= focusZ - 8 && zn.zStart <= maxZ;
    }
  }

  return {
    group, finishZ, entities, sunLight, dustMotes, volBeams, warmLights, syncSwitches, cull,
    dispose: () => scene.remove(group)
  };
}
