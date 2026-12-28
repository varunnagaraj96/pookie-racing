import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  getPlushSet,
  makeContactShadowTexture,
  makeBabyFaceTexture,
  makeIrisTexture,
  makeRomperFabricTexture,
  makeCookieDoughTexture,
  makeBibTexture
} from './textures.js';
import { cloneModelScaled, loadModel } from './models.js';

// ==================== SHARED V4 SCULPTING & SSS HELPERS ====================

/**
 * Warm Subsurface-Scattering (SSS) skin material for babies & mother.
 * Uses MeshPhysicalMaterial + gentle wrap-diffuse warm peach-red terminator scatter
 * so skin feels soft, sunlit, and alive like a FirstCry / Johnson & Johnson / Pixar render.
 */
function makeWarmSkinMat(colorHex, faceMap = null) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: faceMap ? 0xffffff : colorHex,
    map: faceMap || null,
    roughness: 0.50,
    metalness: 0.0,
    sheen: 0.58,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0xffd6c4),
    clearcoat: 0.05,
    clearcoatRoughness: 0.78,
    envMapIntensity: 0.85
  });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
      // Subtle warm subsurface wrap-glow in mid/shadow transitions
      vec3 sssTint = vec3(0.11, 0.038, 0.024);
      float lum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
      float midMask = smoothstep(0.05, 0.45, lum) * (1.0 - smoothstep(0.45, 0.92, lum));
      gl_FragColor.rgb += sssTint * midMask * 0.55;
      #include <dithering_fragment>
      `
    );
  };
  return mat;
}

function makeContactShadow(radius = 1.0, opacity = 0.62) {
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: makeContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.y = 0.018;
  return m;
}

/**
 * Smooth, organically sculpted toddler head geometry (pear-shaped chubby cheeks,
 * domed baby forehead, subtle recessed eye sockets, cute rounded chin).
 * Front of face is +Z, top is +Y.
 */
let _babyHeadGeo = null;
function getSculptedBabyHeadGeo() {
  if (_babyHeadGeo) return _babyHeadGeo;
  const R = 0.34;
  const geo = new THREE.SphereGeometry(R, 44, 34);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const nx = v.x / R;
    const ny = v.y / R;
    const nz = v.z / R;

    // 1. Slight toddler vertical squash & gentle pear fullness in lower half
    let x = v.x * (1.02 + Math.max(0, -ny) * 0.07);
    let y = v.y * 0.97;
    let z = v.z * 0.99;

    // 2. Soft integrated chubby cheeks (smooth Gaussian fullness, no glued-on balls!)
    if (nz > 0.05) {
      const cheekL = Math.exp(-((nx - 0.54) ** 2 / 0.14 + (ny + 0.24) ** 2 / 0.14 + (nz - 0.68) ** 2 / 0.28));
      const cheekR = Math.exp(-((nx + 0.54) ** 2 / 0.14 + (ny + 0.24) ** 2 / 0.14 + (nz - 0.68) ** 2 / 0.28));
      const cheek = cheekL + cheekR;
      x += Math.sign(nx) * cheek * 0.032;
      z += cheek * 0.028;
      y -= cheek * 0.008;

      // 3. Subtle recessed eye sockets so big glossy eyes sit naturally
      const eyeL = Math.exp(-((nx - 0.34) ** 2 / 0.055 + (ny - 0.09) ** 2 / 0.045));
      const eyeR = Math.exp(-((nx + 0.34) ** 2 / 0.055 + (ny - 0.09) ** 2 / 0.045));
      z -= (eyeL + eyeR) * 0.024 * Math.max(0, nz);

      // 4. Gentle domed toddler forehead
      const fore = Math.exp(-((nx) ** 2 / 0.42 + (ny - 0.52) ** 2 / 0.16));
      z += fore * 0.020 * Math.max(0, nz);

      // 5. Soft rounded baby chin
      const chin = Math.exp(-((nx) ** 2 / 0.12 + (ny + 0.72) ** 2 / 0.10));
      z += chin * 0.018 * Math.max(0, nz);
      y -= chin * 0.008;
    }

    // 6. Slightly softer tapered back of head
    if (nz < -0.2) {
      x *= 0.97;
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  _babyHeadGeo = geo;
  return geo;
}

/**
 * Soft pear-shaped chubby baby torso geometry (cute round baby tummy!).
 */
let _babyTorsoGeo = null;
function getSculptedBabyTorsoGeo() {
  if (_babyTorsoGeo) return _babyTorsoGeo;
  const geo = new THREE.SphereGeometry(0.29, 30, 24);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const ny = v.y / 0.29;
    // Slightly taller, wider around tummy, gently tapered shoulders
    const belly = Math.exp(-((ny + 0.18) ** 2 / 0.32));
    const shoulder = 1.0 - Math.max(0, ny - 0.2) * 0.22;
    const x = v.x * (0.95 * shoulder + belly * 0.12);
    const y = v.y * 1.18;
    const z = v.z * (0.90 * shoulder + belly * 0.15) + (v.z > 0 ? belly * 0.025 : 0);
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  _babyTorsoGeo = geo;
  return geo;
}

/**
 * Helper to create a smooth tapered curved hair lock (TubeGeometry with tapered radius).
 */
function createHairLock(points, baseRadius, tipRadius, material, tubularSegs = 14, radialSegs = 8) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegs, 1.0, radialSegs, false);
  const pos = geo.attributes.position;
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const center = new THREE.Vector3();
  const p = new THREE.Vector3();
  const radial = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    // Smooth swell near base, soft taper to tip
    const r = baseRadius * (1 - t) + tipRadius * t + Math.sin(t * Math.PI) * baseRadius * 0.22;
    curve.getPointAt(t, center);
    for (let j = 0; j <= radialSegs; j++) {
      const idx = i * (radialSegs + 1) + j;
      p.fromBufferAttribute(pos, idx);
      radial.subVectors(p, center).multiplyScalar(r);
      pos.setXYZ(idx, center.x + radial.x, center.y + radial.y, center.z + radial.z);
    }
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  return mesh;
}

/**
 * Build a glossy, soulful Pixar/CoComelon eye with sclera, textured iris, clearcoat cornea,
 * and articulated upper & lower eyelids with soft lash rims.
 */
function createExpressiveEye(eyeColor, skinMat, hairMat, side = 1) {
  const eyeRoot = new THREE.Group();

  // Warm off-white sclera
  const scleraMat = new THREE.MeshPhysicalMaterial({
    color: 0xfffcf8,
    roughness: 0.16,
    clearcoat: 0.65,
    clearcoatRoughness: 0.12,
    envMapIntensity: 0.6
  });
  const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.074, 22, 18), scleraMat);
  eyeRoot.add(sclera);

  // Real 3D Layered Pixar/CoComelon Iris + Deep Pupil + Dual Crisp Catchlights (never washes out!)
  const irisColMat = new THREE.MeshPhysicalMaterial({
    color: eyeColor,
    roughness: 0.16,
    metalness: 0.0,
    clearcoat: 0.85,
    clearcoatRoughness: 0.08,
    envMapIntensity: 0.45
  });
  const irisMesh = new THREE.Mesh(new THREE.SphereGeometry(0.055, 20, 16), irisColMat);
  irisMesh.scale.set(1.0, 1.04, 0.56);
  irisMesh.position.set(0, 0, 0.048);
  eyeRoot.add(irisMesh);

  const pupilMat = new THREE.MeshStandardMaterial({
    color: 0x100806,
    roughness: 0.08,
    metalness: 0.0,
    envMapIntensity: 0.25
  });
  const pupilMesh = new THREE.Mesh(new THREE.SphereGeometry(0.038, 16, 14), pupilMat);
  pupilMesh.scale.set(1.0, 1.04, 0.52);
  pupilMesh.position.set(0, 0, 0.062);
  eyeRoot.add(pupilMesh);

  // Dual crisp white Pixar window catchlights!
  const catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const catchBig = new THREE.Mesh(new THREE.SphereGeometry(0.0155, 10, 8), catchMat);
  catchBig.scale.set(1.15, 0.92, 0.55);
  catchBig.position.set(-0.018, 0.018, 0.078);
  eyeRoot.add(catchBig);

  const catchSmall = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 8), catchMat);
  catchSmall.position.set(0.017, -0.015, 0.077);
  eyeRoot.add(catchSmall);

  // Articulated Upper Eyelid (curved hemisphere shell that rotates down to blink)
  const upperLidPivot = new THREE.Group();
  const upperLidGeo = new THREE.SphereGeometry(0.078, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const upperLid = new THREE.Mesh(upperLidGeo, skinMat);
  upperLidPivot.add(upperLid);

  // Delicate curved lash line along upper eyelid rim
  // Inner (nose-side) end is higher than the outer end, so the lash never reads as an angry brow.
  const lashCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.058 * side, 0.030, 0.050),
    new THREE.Vector3(-0.020 * side, 0.026, 0.076),
    new THREE.Vector3(0.018 * side, 0.016, 0.074),
    new THREE.Vector3(0.060 * side, 0.002, 0.048)
  ]);
  const lashMat = new THREE.MeshStandardMaterial({ color: 0x2a1a12, roughness: 0.7 });
  const lash = new THREE.Mesh(new THREE.TubeGeometry(lashCurve, 12, 0.0055, 6, false), lashMat);
  eyeRoot.add(lash);
  lash.position.set(0, 0.028, 0.012);
  lash.visible = false;

  // Default open upper eyelid angle (tilted back so big eyes shine)
  upperLidPivot.rotation.x = -0.62;
  eyeRoot.add(upperLidPivot);

  // Articulated Lower Eyelid (rises slightly for happy squint or crying scrunch)
  const lowerLidPivot = new THREE.Group();
  const lowerLidGeo = new THREE.SphereGeometry(0.076, 18, 12, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48);
  const lowerLid = new THREE.Mesh(lowerLidGeo, skinMat);
  lowerLidPivot.add(lowerLid);
  lowerLidPivot.rotation.x = 0.72;
  eyeRoot.add(lowerLidPivot);

  // Soft curved eyebrow
  // Soft, raised, gently arched happy brow. First point is the inner (nose) end.
  // Inner end sits slightly higher than the outer end so the brow never angles down toward the nose.
  const browCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.044 * side, 0.010, 0.0),
    new THREE.Vector3(-0.010 * side, 0.030, 0.008),
    new THREE.Vector3(0.022 * side, 0.028, 0.006),
    new THREE.Vector3(0.050 * side, 0.006, -0.004)
  ]);
  const brow = new THREE.Mesh(new THREE.TubeGeometry(browCurve, 14, 0.0085, 6, false), hairMat);
  brow.position.set(0, 0.056, 0.092);
  eyeRoot.add(brow);

  // Happy closed-eye crescent (upward arch), hidden unless a joyful closed-eye smile is requested
  const crescentCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.058, -0.010, 0.062),
    new THREE.Vector3(-0.028, 0.018, 0.078),
    new THREE.Vector3(0.0, 0.028, 0.082),
    new THREE.Vector3(0.028, 0.018, 0.078),
    new THREE.Vector3(0.058, -0.010, 0.062)
  ]);
  const happyCrescent = new THREE.Mesh(
    new THREE.TubeGeometry(crescentCurve, 16, 0.009, 6, false),
    new THREE.MeshStandardMaterial({ color: 0x3a2418, roughness: 0.55 })
  );
  happyCrescent.visible = false;
  eyeRoot.add(happyCrescent);

  return { eyeRoot, upperLidPivot, lowerLidPivot, brow, happyCrescent, sclera, irisMesh, pupilMesh, catchBig, catchSmall, lash };
}

/**
 * Build distinct, soft, natural toddler hairstyles (NO grape-cluster balls!).
 */
function buildBabyHair(style, hairMat, accentColor) {
  const g = new THREE.Group();

  // Soft sculpted base hair cap hugging the upper/back cranium with open toddler forehead!
  const capGeo = new THREE.SphereGeometry(0.350, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const cp = capGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    let x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
    // Lift front hairline cleanly above eyebrows, keep back cozy & rounded
    if (z > 0.02) {
      y += z * 0.80;
      z *= 0.95;
    } else if (z < -0.04) {
      y -= (-z) * 0.18;
    }
    cp.setXYZ(i, x, y, z);
  }
  capGeo.computeVertexNormals();
  const cap = new THREE.Mesh(capGeo, hairMat);
  cap.position.y = 0.025;
  cap.castShadow = true;
  g.add(cap);

  if (style === 'pigtails') {
    // Adorable mini-pigtails with pastel satin bows (Mishi)
    const bowMat = new THREE.MeshPhysicalMaterial({ color: accentColor, roughness: 0.42, sheen: 0.7 });
    for (const s of [-1, 1]) {
      const tuft = createHairLock([
        new THREE.Vector3(s * 0.28, 0.22, -0.04),
        new THREE.Vector3(s * 0.39, 0.24, -0.07),
        new THREE.Vector3(s * 0.44, 0.12, -0.10),
        new THREE.Vector3(s * 0.40, 0.01, -0.08)
      ], 0.068, 0.024, hairMat);
      g.add(tuft);
      // Cute bow
      const bow = new THREE.Group();
      bow.position.set(s * 0.32, 0.24, -0.04);
      bow.rotation.z = -s * 0.45;
      const loopL = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), bowMat);
      loopL.scale.set(1.2, 0.75, 0.55); loopL.position.x = -0.038;
      const loopR = loopL.clone(); loopR.position.x = 0.038;
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), bowMat);
      bow.add(loopL, loopR, knot);
      g.add(bow);
    }
    // Soft side-swept baby bangs
    g.add(createHairLock([
      new THREE.Vector3(-0.08, 0.32, 0.14),
      new THREE.Vector3(0.02, 0.29, 0.26),
      new THREE.Vector3(0.14, 0.22, 0.29)
    ], 0.046, 0.016, hairMat));
  } else if (style === 'headband') {
    // Soft baby bob + cute knotted pastel headband (Zoya)
    const bandMat = new THREE.MeshPhysicalMaterial({ color: 0xff7aa2, roughness: 0.55, sheen: 0.65 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.032, 10, 32, Math.PI * 1.15), bandMat);
    band.rotation.z = -Math.PI * 0.075;
    band.rotation.x = -0.25;
    band.position.set(0, 0.06, 0.04);
    g.add(band);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), bandMat);
    knot.scale.set(1.3, 0.85, 0.75);
    knot.position.set(0.12, 0.35, 0.15);
    g.add(knot);
    // Soft front fringe locks
    for (const dx of [-0.12, 0.0, 0.12]) {
      g.add(createHairLock([
        new THREE.Vector3(dx, 0.31, 0.16),
        new THREE.Vector3(dx * 1.05, 0.26, 0.28),
        new THREE.Vector3(dx * 1.1, 0.19, 0.31)
      ], 0.042, 0.015, hairMat));
    }
  } else if (style === 'sidepart') {
    // Neat soft side-parted toddler hair (Golu)
    g.add(createHairLock([
      new THREE.Vector3(-0.14, 0.33, 0.12),
      new THREE.Vector3(0.02, 0.32, 0.26),
      new THREE.Vector3(0.18, 0.24, 0.28),
      new THREE.Vector3(0.26, 0.16, 0.22)
    ], 0.058, 0.020, hairMat));
    g.add(createHairLock([
      new THREE.Vector3(-0.18, 0.30, 0.12),
      new THREE.Vector3(-0.24, 0.23, 0.22),
      new THREE.Vector3(-0.27, 0.15, 0.18)
    ], 0.044, 0.016, hairMat));
  } else if (style === 'fluffy') {
    // Bouncy soft wavy locks + cute top cowlick (Chintu)
    g.add(createHairLock([
      new THREE.Vector3(0.0, 0.34, 0.06),
      new THREE.Vector3(0.04, 0.44, 0.12),
      new THREE.Vector3(0.12, 0.43, 0.20)
    ], 0.044, 0.014, hairMat));
    for (const [dx, dz] of [[-0.14, 0.24], [0.0, 0.28], [0.14, 0.24]]) {
      g.add(createHairLock([
        new THREE.Vector3(dx * 0.7, 0.33, 0.12),
        new THREE.Vector3(dx, 0.29, dz),
        new THREE.Vector3(dx * 1.15, 0.21, dz + 0.03)
      ], 0.052, 0.018, hairMat));
    }
  } else {
    // Signature Pookie soft swoopy curl + feathered side tufts (CoComelon/FirstCry classic!)
    g.add(createHairLock([
      new THREE.Vector3(-0.04, 0.35, 0.08),
      new THREE.Vector3(0.02, 0.42, 0.22),
      new THREE.Vector3(0.10, 0.33, 0.32),
      new THREE.Vector3(0.02, 0.24, 0.34)
    ], 0.056, 0.016, hairMat));
    g.add(createHairLock([
      new THREE.Vector3(-0.10, 0.33, 0.12),
      new THREE.Vector3(-0.16, 0.27, 0.26),
      new THREE.Vector3(-0.12, 0.20, 0.31)
    ], 0.045, 0.015, hairMat));
    g.add(createHairLock([
      new THREE.Vector3(0.12, 0.32, 0.10),
      new THREE.Vector3(0.22, 0.26, 0.23),
      new THREE.Vector3(0.25, 0.18, 0.22)
    ], 0.042, 0.015, hairMat));
  }

  return g;
}

// ==================== V4 SCULPTED BABY CHARACTER ====================

export function createBaby({
  name = 'Pookie',
  skinColor = 0xf8cfb2,
  onesieColor = 0xff7a66,
  hairColor = 0x3b2214,
  eyeColor = 0x3d2616,
  hairStyle = 'swoop',
  pattern = 'stars',
  isPlayer = false
} = {}) {
  const root = new THREE.Group();
  root.name = `baby_${name}`;

  const contactShadow = makeContactShadow(0.95, 0.58);
  root.add(contactShadow);

  const faceTex = makeBabyFaceTexture(skinColor, 0xff7b8a);
  const headSkinMat = makeWarmSkinMat(skinColor, faceTex);
  const skinMat = makeWarmSkinMat(skinColor);
  const plushSet = getPlushSet(2, 2);

  const romperTex = makeRomperFabricTexture(onesieColor, pattern);
  const onesieMat = new THREE.MeshPhysicalMaterial({
    map: romperTex,
    normalMap: plushSet.normalMap,
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughness: 0.80,
    sheen: 0.72,
    sheenRoughness: 0.52,
    sheenColor: new THREE.Color(onesieColor).lerp(new THREE.Color(0xffffff), 0.55)
  });

  const diaperMat = new THREE.MeshPhysicalMaterial({
    color: 0xfffcf8,
    normalMap: plushSet.normalMap,
    normalScale: new THREE.Vector2(0.20, 0.20),
    roughness: 0.86,
    sheen: 0.55,
    sheenRoughness: 0.68
  });

  const hairMat = new THREE.MeshPhysicalMaterial({
    color: hairColor,
    roughness: 0.44,
    sheen: 0.65,
    sheenRoughness: 0.42,
    sheenColor: new THREE.Color(hairColor).lerp(new THREE.Color(0xffe6cc), 0.38)
  });

  const sockMat = new THREE.MeshStandardMaterial({ color: 0xfff9f0, roughness: 0.82 });
  const bootieMat = new THREE.MeshPhysicalMaterial({
    color: onesieColor,
    roughness: 0.52,
    sheen: 0.5,
    clearcoat: 0.08
  });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xfff6ea, roughness: 0.65 });

  const bodyRig = new THREE.Group();
  root.add(bodyRig);

  // ---- CHUBBY TORSO & CLOTH DIAPER ----
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.56;
  bodyRig.add(torsoGroup);

  const torso = new THREE.Mesh(getSculptedBabyTorsoGeo(), onesieMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  torsoGroup.add(torso);

  // Soft cream FirstCry scalloped baby bib on front + Peter-Pan collar
  const bibPalettes = [
    ['#ffd7e4', '#f0a8c0', '#e27f9d'],
    ['#d9f0e4', '#9fd4bc', '#6fb89a'],
    ['#ffe6c9', '#f0c48a', '#e0a45e'],
    ['#dde7ff', '#a9bdf0', '#7f97dc'],
    ['#f1ddff', '#d0aee8', '#b488d4'],
    ['#fff1c9', '#efd48a', '#dcb85a']
  ];
  const bibPal = bibPalettes[name.charCodeAt(0) % bibPalettes.length];
  const bibMap = makeBibTexture(bibPal[0], bibPal[1], bibPal[2]);
  const bibMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: bibMap,
    roughness: 0.82,
    sheen: 0.7,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(bibPal[0])
  });
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.036, 10, 24), bibMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.25, 0.01);
  torsoGroup.add(collar);

  const bibFront = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12, 0, Math.PI, 0, Math.PI), bibMat);
  bibFront.scale.set(0.84, 0.78, 0.30);
  bibFront.position.set(0, 0.135, 0.228);
  torsoGroup.add(bibFront);

  const bibDecal = new THREE.Mesh(
    new THREE.CircleGeometry(0.092, 28),
    new THREE.MeshPhysicalMaterial({
      map: bibMap,
      transparent: true,
      roughness: 0.84,
      sheen: 0.55,
      depthWrite: false
    })
  );
  bibDecal.position.set(0, 0.128, 0.276);
  bibDecal.scale.set(1.0, 0.92, 1);
  torsoGroup.add(bibDecal);

  // Soft chubby toddler neck bridging collar smoothly into head (no bobblehead gap!)
  const babyNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.138, 0.15, 16), skinMat);
  babyNeck.position.set(0, 0.285, 0.018);
  babyNeck.castShadow = true;
  torsoGroup.add(babyNeck);

  // Cute embroidered pastel pocket/patch on the BACK of the romper (super charming from chase cam!)
  const backPocket = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.16, 0.04, 4, 0.035), bibMat);
  backPocket.position.set(0, 0.03, -0.265);
  torsoGroup.add(backPocket);

  // Soft rounded cloth diaper with leg cuffs
  const diaper = new THREE.Mesh(new THREE.SphereGeometry(0.285, 24, 18), diaperMat);
  diaper.scale.set(1.04, 0.76, 1.02);
  diaper.position.set(0, -0.22, -0.02);
  diaper.castShadow = true;
  torsoGroup.add(diaper);

  // Diaper waistband trim
  const waistBand = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.028, 8, 24), bibMat);
  waistBand.rotation.x = Math.PI / 2;
  waistBand.position.set(0, -0.10, -0.01);
  torsoGroup.add(waistBand);

  // ---- SCULPTED EXPRESSIVE TODDLER HEAD ----
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.53, 0.03);
  torsoGroup.add(headGroup);

  const headMesh = new THREE.Mesh(getSculptedBabyHeadGeo(), headSkinMat);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // Soft rounded ears with warm inner hollow
  const earInnerMat = new THREE.MeshStandardMaterial({ color: 0xf0a09a, roughness: 0.75 });
  for (const s of [-1, 1]) {
    const earG = new THREE.Group();
    earG.position.set(s * 0.335, -0.01, -0.01);
    earG.rotation.y = s * 0.25;
    const earOuter = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), skinMat);
    earOuter.scale.set(0.52, 1.05, 0.85);
    const earInner = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), earInnerMat);
    earInner.scale.set(0.45, 0.85, 0.65);
    earInner.position.set(s * 0.012, 0, 0.015);
    earG.add(earOuter, earInner);
    headGroup.add(earG);
  }

  // Distinct soft sculpted baby hair
  const hairGroup = buildBabyHair(hairStyle, hairMat, onesieColor);
  headGroup.add(hairGroup);

  // Big glossy Pixar/CoComelon eyes with blinking eyelids
  const leftEye = createExpressiveEye(eyeColor, skinMat, hairMat, -1);
  leftEye.eyeRoot.scale.setScalar(1.08);
  leftEye.eyeRoot.position.set(-0.112, 0.024, 0.278);
  leftEye.eyeRoot.rotation.y = -0.18;
  headGroup.add(leftEye.eyeRoot);

  const rightEye = createExpressiveEye(eyeColor, skinMat, hairMat, 1);
  rightEye.eyeRoot.scale.setScalar(1.08);
  rightEye.eyeRoot.position.set(0.112, 0.024, 0.278);
  rightEye.eyeRoot.rotation.y = 0.18;
  headGroup.add(rightEye.eyeRoot);

  // Cute tiny upturned button nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.029, 14, 12), skinMat);
  nose.scale.set(1.15, 0.82, 0.92);
  nose.position.set(0, -0.032, 0.342);
  headGroup.add(nose);

  // ---- EXPRESSIVE MOUTH (Happy Smile / Giggle / Determined / WAAAH Cry) ----
  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, -0.112, 0.318);
  headGroup.add(mouthGroup);

  // Happy curved smile (default & hug)
  const smileCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.068, 0.016, -0.016),
    new THREE.Vector3(-0.032, -0.010, 0.008),
    new THREE.Vector3(0.0, -0.016, 0.014),
    new THREE.Vector3(0.032, -0.010, 0.008),
    new THREE.Vector3(0.068, 0.016, -0.016)
  ]);
  const lipMat = new THREE.MeshStandardMaterial({ color: 0xe66b78, roughness: 0.45 });
  const smileMesh = new THREE.Mesh(new THREE.TubeGeometry(smileCurve, 14, 0.012, 8, false), lipMat);
  mouthGroup.add(smileMesh);

  // Open giggle / cry mouth cavity + tongue + 2 tiny baby teeth
  const openMouthGroup = new THREE.Group();
  const mouthInsideMat = new THREE.MeshStandardMaterial({ color: 0x7c1d2c, roughness: 0.7 });
  const mouthCavity = new THREE.Mesh(new THREE.SphereGeometry(0.064, 16, 12), mouthInsideMat);
  mouthCavity.scale.set(1.05, 0.92, 0.42);
  openMouthGroup.add(mouthCavity);

  const tongueMat = new THREE.MeshStandardMaterial({ color: 0xff8598, roughness: 0.42 });
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), tongueMat);
  tongue.scale.set(1.0, 0.55, 0.6);
  tongue.position.set(0, -0.026, 0.016);
  openMouthGroup.add(tongue);

  const toothMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
  for (const tx of [-0.016, 0.016]) {
    const tooth = new THREE.Mesh(new RoundedBoxGeometry(0.024, 0.022, 0.014, 2, 0.005), toothMat);
    tooth.position.set(tx, 0.034, 0.018);
    openMouthGroup.add(tooth);
  }
  openMouthGroup.visible = false;
  mouthGroup.add(openMouthGroup);

  // Glistening 3D animated teardrops (visible when crying)
  const tearMat = new THREE.MeshPhysicalMaterial({
    color: 0x9ae6ff,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.28,
    roughness: 0.04,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.90
  });
  const tears = [];
  for (let i = 0; i < 4; i++) {
    const side = i < 2 ? -1 : 1;
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), tearMat);
    drop.scale.set(0.82, 1.35, 0.82);
    drop.position.set(side * 0.125, -0.03, 0.32);
    drop.visible = false;
    headGroup.add(drop);
    tears.push({ mesh: drop, side, phase: (i % 2) * 0.5 });
  }

  // ---- ARTICULATED CHUBBY ARMS & LEGS (v4.1: proper romper sleeves + skin-tone baby hands with fingers) ----
  const sharedFingerGeo = new THREE.CapsuleGeometry(0.015, 0.022, 6, 8);
  const sharedThumbGeo = new THREE.CapsuleGeometry(0.017, 0.020, 6, 8);
  const sharedPalmGeo = new THREE.SphereGeometry(0.056, 14, 12);

  function makeArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.265, 0.16, 0.02);

    // Puffy romper shoulder cap + short romper sleeve matching onesie
    const sleeveCap = new THREE.Mesh(new THREE.SphereGeometry(0.102, 16, 12), onesieMat);
    sleeveCap.scale.set(1.04, 0.96, 1.02);
    sleeveCap.castShadow = true;
    shoulder.add(sleeveCap);

    const sleeveTube = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.095, 10, 14), onesieMat);
    sleeveTube.position.y = -0.075;
    sleeveTube.castShadow = true;
    shoulder.add(sleeveTube);

    // Soft knit cuff trim where sleeve meets chubby skin arm
    const sleeveCuff = new THREE.Mesh(new THREE.TorusGeometry(0.070, 0.016, 8, 16), bibMat);
    sleeveCuff.rotation.x = Math.PI / 2;
    sleeveCuff.position.y = -0.13;
    shoulder.add(sleeveCuff);

    // Chubby skin-tone lower upper-arm
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.060, 0.07, 10, 14), skinMat);
    upper.position.y = -0.17;
    upper.castShadow = true;
    shoulder.add(upper);

    // Elbow pivot + chubby skin-tone forearm + sculpted baby hand with suggested fingers
    const elbow = new THREE.Group();
    elbow.position.y = -0.22;
    shoulder.add(elbow);

    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.11, 10, 14), skinMat);
    fore.position.y = -0.075;
    fore.castShadow = true;
    elbow.add(fore);

    const handGrp = new THREE.Group();
    handGrp.position.set(0, -0.165, 0.008);
    elbow.add(handGrp);

    const palm = new THREE.Mesh(sharedPalmGeo, skinMat);
    palm.scale.set(0.96, 0.88, 0.72);
    palm.castShadow = true;
    handGrp.add(palm);

    // Little angled baby thumb
    const thumb = new THREE.Mesh(sharedThumbGeo, skinMat);
    thumb.position.set(-side * 0.048, -0.004, 0.024);
    thumb.rotation.set(0.25, 0, side * 0.72);
    handGrp.add(thumb);

    // 4 tiny rounded baby fingers in a natural soft curve
    for (let fi = 0; fi < 4; fi++) {
      const f = new THREE.Mesh(sharedFingerGeo, skinMat);
      const frac = (fi - 1.5) / 1.5;
      const lenScale = 1.0 - Math.abs(frac) * 0.18;
      f.scale.set(0.95, lenScale, 0.95);
      f.position.set(frac * 0.036, -0.046 - (1.0 - Math.abs(frac)) * 0.008, 0.012 - Math.abs(frac) * 0.008);
      f.rotation.set(0.22, 0, -frac * 0.14);
      handGrp.add(f);
    }

    return { shoulder, elbow, handGrp };
  }

  function makeLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.145, -0.26, 0.0);

    // Plump baby thigh
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.11, 10, 14), skinMat);
    thigh.position.y = -0.10;
    thigh.castShadow = true;
    hip.add(thigh);

    // Knee pivot + chubby calf + soft sock + rounded knit bootie
    const knee = new THREE.Group();
    knee.position.y = -0.20;
    hip.add(knee);

    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.070, 0.09, 10, 14), skinMat);
    calf.position.y = -0.06;
    calf.castShadow = true;
    knee.add(calf);

    const sockCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.068, 0.065, 14), sockMat);
    sockCuff.position.y = -0.12;
    knee.add(sockCuff);

    // Soft rounded baby bootie
    const bootie = new THREE.Group();
    bootie.position.set(0, -0.18, 0.045);
    const shoeUpper = new THREE.Mesh(new THREE.SphereGeometry(0.082, 16, 12), bootieMat);
    shoeUpper.scale.set(0.95, 0.72, 1.38);
    shoeUpper.castShadow = true;
    const shoeSole = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.082, 0.028, 14), soleMat);
    shoeSole.scale.set(0.96, 1.0, 1.36);
    shoeSole.position.y = -0.042;
    bootie.add(shoeUpper, shoeSole);
    knee.add(bootie);

    return { hip, knee };
  }

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  torsoGroup.add(leftArm.shoulder, rightArm.shoulder, leftLeg.hip, rightLeg.hip);

  // ==================== POWER-UP VEHICLES (TIERS 1-5) ====================
  const vehicleGroup = new THREE.Group();
  root.add(vehicleGroup);

  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xf0f4f8, metalness: 0.88, roughness: 0.16 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x2b2d34, roughness: 0.78 });
  const warmWoodMat = new THREE.MeshStandardMaterial({ color: 0xe6b882, roughness: 0.48 });

  // Tier 1: Pastel Wooden Push Walker with abacus beads
  const walkerG = new THREE.Group();
  const walkerBody = new THREE.Mesh(
    new RoundedBoxGeometry(0.84, 0.46, 0.62, 4, 0.08),
    new THREE.MeshPhysicalMaterial({ color: 0x67befa, roughness: 0.34, clearcoat: 0.45 })
  );
  walkerBody.position.set(0, 0.34, 0.48);
  walkerBody.castShadow = true;
  walkerG.add(walkerBody);

  for (const sx of [-0.36, 0.36]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.44, 10), warmWoodMat);
    post.position.set(sx, 0.72, 0.32);
    post.rotation.x = -0.22;
    walkerG.add(post);
  }
  const walkerBar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.78, 12), warmWoodMat);
  walkerBar.rotation.z = Math.PI / 2;
  walkerBar.position.set(0, 0.90, 0.26);
  walkerG.add(walkerBar);

  const beadColors = [0xff6b8a, 0xffd166, 0x56d8a8, 0x6cb8ff, 0xc084fc];
  beadColors.forEach((col, i) => {
    const bead = new THREE.Mesh(
      new THREE.SphereGeometry(0.062, 14, 12),
      new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.22, clearcoat: 0.7 })
    );
    bead.position.set(-0.26 + i * 0.13, 0.62, 0.48);
    walkerG.add(bead);
  });
  for (const wx of [-0.43, 0.43]) {
    for (const wz of [0.24, 0.70]) {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 18), tireMat);
      wh.rotation.z = Math.PI / 2;
      wh.position.set(wx, 0.14, wz);
      walkerG.add(wh);
    }
  }
  walkerG.visible = false;
  vehicleGroup.add(walkerG);

  // Tier 2: Retro Red/Cream Tricycle
  const trikeG = new THREE.Group();
  const trikePaint = new THREE.MeshPhysicalMaterial({ color: 0xff6259, roughness: 0.22, clearcoat: 0.8 });
  const trikeFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.92, 12), trikePaint);
  trikeFrame.rotation.x = Math.PI / 2.25;
  trikeFrame.position.set(0, 0.34, 0.14);
  trikeG.add(trikeFrame);
  const trikeSeat = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.10, 0.36, 4, 0.04), new THREE.MeshStandardMaterial({ color: 0xfff5e4, roughness: 0.5 }));
  trikeSeat.position.set(0, 0.46, -0.05);
  trikeG.add(trikeSeat);
  const trikeStem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.58, 10), chromeMat);
  trikeStem.position.set(0, 0.58, 0.48);
  trikeStem.rotation.x = -0.18;
  trikeG.add(trikeStem);
  const trikeBar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.74, 12), chromeMat);
  trikeBar.rotation.z = Math.PI / 2;
  trikeBar.position.set(0, 0.84, 0.42);
  trikeG.add(trikeBar);
  const fWheel = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 10, 22), tireMat);
  fWheel.rotation.y = Math.PI / 2;
  fWheel.position.set(0, 0.26, 0.58);
  trikeG.add(fWheel);
  for (const sx of [-0.40, 0.40]) {
    const rw = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.052, 10, 20), tireMat);
    rw.rotation.y = Math.PI / 2;
    rw.position.set(sx, 0.22, -0.26);
    trikeG.add(rw);
  }
  trikeG.visible = false;
  vehicleGroup.add(trikeG);

  // Tier 3: Mint & Honey-Wood Balance Bike
  const bikeG = new THREE.Group();
  const bikeMat = new THREE.MeshPhysicalMaterial({ color: 0x3ed49e, roughness: 0.24, clearcoat: 0.75 });
  const bikeBody = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.24, 1.05, 4, 0.06), bikeMat);
  bikeBody.position.set(0, 0.44, 0.08);
  bikeG.add(bikeBody);
  const bikeBar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.74, 12), chromeMat);
  bikeBar.rotation.z = Math.PI / 2;
  bikeBar.position.set(0, 0.88, 0.44);
  bikeG.add(bikeBar);
  for (const wz of [-0.42, 0.56]) {
    const bw = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.058, 10, 22), tireMat);
    bw.rotation.y = Math.PI / 2;
    bw.position.set(0, 0.26, wz);
    bikeG.add(bw);
  }
  bikeG.visible = false;
  vehicleGroup.add(bikeG);

  // Tier 4: Real CC0 ToyCar.glb Pedal Car + Protective Shield Bubble
  const carG = new THREE.Group();
  let carAttached = false;
  function attachToyCar() {
    if (carAttached) return;
    const m = cloneModelScaled('toycar', 0.84);
    if (!m) return;
    m.rotation.y = 0;
    m.position.set(0, 0.0, 0.08);
    carG.add(m);
    carAttached = true;
  }
  attachToyCar();
  if (!carAttached) loadModel('toycar').then(attachToyCar);

  const shieldMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.25,
    transparent: true,
    opacity: 0.22,
    roughness: 0.08,
    metalness: 0.05,
    clearcoat: 1.0,
    depthWrite: false
  });
  const shieldMesh = new THREE.Mesh(new THREE.SphereGeometry(1.12, 24, 18), shieldMat);
  shieldMesh.position.set(0, 0.76, 0.05);
  shieldMesh.visible = false;
  carG.add(shieldMesh);
  carG.visible = false;
  vehicleGroup.add(carG);

  // Tier 5: Glowing Rocket Stroller (Turbo!)
  const rocketG = new THREE.Group();
  const rocketBodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x8b5cf6,
    roughness: 0.18,
    metalness: 0.25,
    clearcoat: 0.95
  });
  const rocketHull = new THREE.Mesh(new RoundedBoxGeometry(0.96, 0.44, 1.48, 5, 0.16), rocketBodyMat);
  rocketHull.position.set(0, 0.38, 0.05);
  rocketHull.castShadow = true;
  rocketG.add(rocketHull);

  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xffd166, metalness: 0.82, roughness: 0.22 });
  const noseCone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.56, 20), goldTrimMat);
  noseCone.rotation.x = Math.PI / 2;
  noseCone.position.set(0, 0.40, 0.95);
  rocketG.add(noseCone);

  const thrusterFlames = [];
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb703, transparent: true, opacity: 0.92 });
  for (const sx of [-0.30, 0.30]) {
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.28, 16), chromeMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(sx, 0.36, -0.76);
    rocketG.add(nozzle);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.72, 12), flameMat);
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(sx, 0.36, -1.20);
    rocketG.add(flame);
    thrusterFlames.push(flame);
  }
  for (const wx of [-0.50, 0.50]) {
    for (const wz of [-0.42, 0.44]) {
      const rw = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.10, 18), tireMat);
      rw.rotation.z = Math.PI / 2;
      rw.position.set(wx, 0.17, wz);
      rocketG.add(rw);
    }
  }
  rocketG.visible = false;
  vehicleGroup.add(rocketG);

  const tierMeshes = [null, walkerG, trikeG, bikeG, carG, rocketG];
  let currentTier = 0;

  function setTierVisual(tier, hasShield = false) {
    currentTier = tier;
    for (let i = 1; i < tierMeshes.length; i++) {
      if (tierMeshes[i]) tierMeshes[i].visible = (i === tier);
    }
    shieldMesh.visible = tier === 4 && hasShield;
  }

  // Natural per-baby blink phase offset
  const blinkSeed = (name.charCodeAt(0) % 7) * 0.63;

  function updateAnim(t, speed, tier, crying, hugging, turbo, jumpY = 0) {
    // Contact shadow softens as baby jumps
    const shScale = Math.max(0.55, 1.0 - jumpY * 0.18);
    contactShadow.scale.setScalar(shScale);

    // Hide vehicle during crying or hugging so baby's full adorable pose is unobstructed!
    vehicleGroup.visible = !crying && !hugging && tier > 0;

    // Natural blinking every ~3.4s
    const blinkCycle = (t + blinkSeed) % 3.4;
    const isBlinking = blinkCycle > 3.24;
    const blinkAmt = isBlinking ? Math.sin(((blinkCycle - 3.24) / 0.16) * Math.PI) : 0;

    // ---- CRYING POSE (Sitting on floor, chubby legs splayed in a V, rubbing eyes, tears!) ----
    if (crying) {
      bodyRig.position.set(0, 0.0, 0);
      torsoGroup.position.set(0, 0.42, 0);
      torsoGroup.rotation.set(-0.08 + Math.sin(t * 14) * 0.04, 0, Math.sin(t * 10) * 0.06);

      // Head tilted up slightly, shaking sadly
      headGroup.position.set(0, 0.54, 0.03);
      headGroup.rotation.set(-0.14 + Math.sin(t * 12) * 0.05, Math.sin(t * 8) * 0.10, Math.sin(t * 11) * 0.07);

      // Scrunched crying eyelids & sad upward-tilted brows
      leftEye.upperLidPivot.rotation.x = 0.08;
      rightEye.upperLidPivot.rotation.x = 0.08;
      leftEye.lowerLidPivot.rotation.x = -0.15;
      rightEye.lowerLidPivot.rotation.x = -0.15;
      leftEye.brow.rotation.z = 0.34;
      rightEye.brow.rotation.z = -0.34;

      // Wide trembling WAAAH cry mouth
      smileMesh.visible = false;
      openMouthGroup.visible = true;
      const cryPulse = 1.0 + Math.sin(t * 18) * 0.14;
      openMouthGroup.scale.set(1.18, 1.22 * cryPulse, 1.0);

      // Animated glistening teardrops rolling down cheeks
      for (const tr of tears) {
        tr.mesh.visible = true;
        const p = (t * 1.45 + tr.phase) % 1.0;
        tr.mesh.position.set(
          tr.side * (0.125 + p * 0.045),
          -0.01 - p * 0.19,
          0.325 - p * 0.02
        );
        const s = Math.sin(p * Math.PI);
        tr.mesh.scale.set(0.82 * s, 1.35 * s, 0.82 * s);
      }

      // Chubby legs splayed forward in a cute sitting V on the floor!
      leftLeg.hip.rotation.set(-1.38, 0, -0.36);
      rightLeg.hip.rotation.set(-1.38, 0, 0.36);
      leftLeg.knee.rotation.set(0.22 + Math.sin(t * 12) * 0.10, 0, 0);
      rightLeg.knee.rotation.set(0.22 - Math.sin(t * 12) * 0.10, 0, 0);

      // Arms lifted cleanly up near cheeks/eyes (little skin hands clearly visible!)
      leftArm.shoulder.rotation.set(-1.55 + Math.sin(t * 12) * 0.18, 0, -0.22);
      rightArm.shoulder.rotation.set(-1.55 - Math.sin(t * 12) * 0.18, 0, 0.22);
      leftArm.elbow.rotation.set(-0.88, 0, 0.25);
      rightArm.elbow.rotation.set(-0.88, 0, -0.25);
      return;
    }

    // Hide tears when not crying
    for (const tr of tears) tr.mesh.visible = false;

    // ---- MOTHER'S HUG POSE (v4.1: Joyful cheek-to-cheek cuddle, bright happy eyes & giggle!) ----
    if (hugging) {
      bodyRig.position.set(0, 0.02 + Math.sin(t * 3.2) * 0.018, 0);
      torsoGroup.position.set(0, 0.52, 0);
      torsoGroup.rotation.set(0.04, 0, -0.08 + Math.sin(t * 2.2) * 0.025);
      headGroup.position.set(0, 0.53, 0.03);
      // Tilt cheek warmly toward Mom (local +X = world -X) while smiling toward front-3/4 camera!
      headGroup.rotation.set(-0.06, 0.12 + Math.sin(t * 1.8) * 0.04, -0.14 + Math.sin(t * 2.2) * 0.03);

      // Bright joyful sparkling eyes (open & expressive, gentle happy lower-lid cheek lift)
      leftEye.upperLidPivot.rotation.x = -0.62 + blinkAmt * 0.72;
      rightEye.upperLidPivot.rotation.x = -0.62 + blinkAmt * 0.72;
      leftEye.lowerLidPivot.rotation.x = 0.40;
      rightEye.lowerLidPivot.rotation.x = 0.40;
      // Raised happy brows: inner ends lifted, never angled down toward the nose
      leftEye.brow.rotation.z = 0.04;
      rightEye.brow.rotation.z = -0.04;
      leftEye.brow.position.y = 0.058;
      rightEye.brow.position.y = 0.058;

      // Big blissful warm Pixar smile (sweet & loving, not surprised!)
      smileMesh.visible = true;
      smileMesh.scale.set(1.24, 1.18, 1.0);
      openMouthGroup.visible = false;

      // Both arms warmly embracing Mom (right arm around Mom's shoulder, left arm hugging Mom's hand/arm!)
      rightArm.shoulder.rotation.set(-1.12, 0.22, 0.72);
      rightArm.elbow.rotation.set(-0.62, 0, -0.35);
      // Outer arm relaxed down by the side during the hug (not sticking out)
      leftArm.shoulder.rotation.set(-0.15, 0, -0.18);
      leftArm.elbow.rotation.set(-0.25, 0, 0.05);

      // Cute relaxed seated/cradled legs
      leftLeg.hip.rotation.set(-0.95, 0, -0.22);
      rightLeg.hip.rotation.set(-0.95, 0, 0.22);
      leftLeg.knee.rotation.set(0.45, 0, 0);
      rightLeg.knee.rotation.set(0.45, 0, 0);
      return;
    }

    // ---- NORMAL HAPPY EXPRESSION (Blinking + lively smile) ----
    leftEye.upperLidPivot.rotation.x = -0.62 + blinkAmt * 0.78;
    rightEye.upperLidPivot.rotation.x = -0.62 + blinkAmt * 0.78;
    leftEye.lowerLidPivot.rotation.x = 0.56;
    rightEye.lowerLidPivot.rotation.x = 0.56;
    // Soft raised happy brows (inner ends gently lifted)
    leftEye.brow.rotation.z = 0.06;
    rightEye.brow.rotation.z = -0.06;
    leftEye.brow.position.y = 0.056;
    rightEye.brow.position.y = 0.056;

    const laughing = speed > 10.5 || turbo;
    smileMesh.scale.set(1, 1, 1);
    smileMesh.visible = !laughing;
    openMouthGroup.visible = laughing;
    if (laughing) openMouthGroup.scale.set(0.95, 0.78, 1.0);

    // ---- IDLE / MENU POSE (v4.1: Natural waving & relaxed side arms — NEVER tucked over the bib!) ----
    if (speed < 0.25 && tier === 0) {
      const bounce = Math.sin(t * 3.4 + blinkSeed) * 0.025;
      bodyRig.position.set(0, 0, 0);
      torsoGroup.position.set(0, 0.45 + bounce, 0);
      torsoGroup.rotation.set(0.05, 0, Math.sin(t * 2.2 + blinkSeed) * 0.05);
      headGroup.position.set(0, 0.53, 0.03);
      headGroup.rotation.set(-0.04 + Math.sin(t * 2.6 + blinkSeed) * 0.04, Math.sin(t * 1.6 + blinkSeed) * 0.12, Math.sin(t * 2.2 + blinkSeed) * 0.06);

      // Cute sitting legs in front
      leftLeg.hip.rotation.set(-1.25, 0, -0.32);
      rightLeg.hip.rotation.set(-1.25, 0, 0.32);
      leftLeg.knee.rotation.set(0.28 + Math.sin(t * 4.2 + blinkSeed) * 0.12, 0, 0);
      rightLeg.knee.rotation.set(0.28 - Math.sin(t * 4.2 + blinkSeed) * 0.12, 0, 0);

      // Natural outward poses: positive rot.z = outward for rightArm (+X), negative rot.z = outward for leftArm (-X)
      const waveSide = (Math.floor(blinkSeed) % 2 === 0) ? 1 : -1;
      const wave = Math.sin(t * 5.0 + blinkSeed) * 0.24;
      if (waveSide === 1) {
        // Right arm waving cheerfully high & out; left arm resting down by thigh
        leftArm.shoulder.rotation.set(-0.22, 0, -0.52 - Math.sin(t * 3.0 + blinkSeed) * 0.08);
        leftArm.elbow.rotation.set(-0.28, 0, 0.12);
        rightArm.shoulder.rotation.set(-0.32, 0, 2.05 + wave);
        rightArm.elbow.rotation.set(-0.22, 0, 0.22 + wave * 0.6);
      } else {
        // Left arm waving cheerfully high & out; right arm resting down by thigh
        leftArm.shoulder.rotation.set(-0.32, 0, -2.05 - wave);
        leftArm.elbow.rotation.set(-0.22, 0, -0.22 - wave * 0.6);
        rightArm.shoulder.rotation.set(-0.22, 0, 0.52 + Math.sin(t * 3.0 + blinkSeed) * 0.08);
        rightArm.elbow.rotation.set(-0.28, 0, -0.12);
      }
      return;
    }

    // ---- TIER 0: NATURAL 4-POINT BABY CRAWL (Palms planted down toward the floor!) ----
    if (tier === 0) {
      const freq = Math.max(5.5, speed * 1.55);
      const ph = t * freq + blinkSeed;
      const s = Math.sin(ph);

      bodyRig.position.set(0, 0.04 + Math.abs(s) * 0.032, 0);
      torsoGroup.position.set(0, 0.42, 0);
      // Forward crawl lean + adorable chubby diaper wiggle!
      torsoGroup.rotation.set(0.95, s * 0.10, s * 0.11);
      // Head lifted up looking eagerly ahead
      headGroup.position.set(0, 0.525, 0.05);
      headGroup.rotation.set(-0.78 + Math.abs(s) * 0.06, -s * 0.07, -s * 0.08);

      // Alternating baby crawl stride reaching cleanly down with palms on the floor!
      leftArm.shoulder.rotation.set(-1.02 + s * 0.48, 0, -0.18);
      rightArm.shoulder.rotation.set(-1.02 - s * 0.48, 0, 0.18);
      leftArm.elbow.rotation.set(-0.24 + Math.max(0, -s) * 0.28, 0, 0);
      rightArm.elbow.rotation.set(-0.24 + Math.max(0, s) * 0.28, 0, 0);

      leftLeg.hip.rotation.set(-0.65 - s * 0.58, 0, -0.14);
      rightLeg.hip.rotation.set(-0.65 + s * 0.58, 0, 0.14);
      leftLeg.knee.rotation.set(1.25 + s * 0.28, 0, 0);
      rightLeg.knee.rotation.set(1.25 - s * 0.28, 0, 0);
      return;
    }

    // ---- TIERS 1-5: VEHICLE RIDING POSES ----
    const rideBob = Math.sin(t * 10 + blinkSeed) * 0.025;
    const seatY = tier === 1 ? 0.54 : tier === 4 ? 0.78 : tier === 5 ? 0.68 : 0.62;
    const seatZ = tier === 1 ? -0.14 : tier === 4 ? -0.02 : -0.05;

    bodyRig.position.set(0, rideBob, 0);
    torsoGroup.position.set(0, seatY, seatZ);
    torsoGroup.rotation.set(tier === 1 ? 0.22 : 0.10, 0, Math.sin(t * 5) * 0.03);
    headGroup.position.set(0, 0.53, 0.03);
    headGroup.rotation.set(-0.08 + Math.sin(t * 6) * 0.03, Math.sin(t * 3.5) * 0.06, 0);

    // Hands gripping handlebars / steering wheel
    leftArm.shoulder.rotation.set(-1.12, 0, 0.18);
    rightArm.shoulder.rotation.set(-1.12, 0, -0.18);
    leftArm.elbow.rotation.set(-0.32, 0, 0);
    rightArm.elbow.rotation.set(-0.32, 0, 0);

    if (tier === 1) {
      // Walking behind Push Walker
      const wPh = t * Math.max(6, speed * 1.4);
      leftLeg.hip.rotation.set(Math.sin(wPh) * 0.55, 0, -0.08);
      rightLeg.hip.rotation.set(-Math.sin(wPh) * 0.55, 0, 0.08);
      leftLeg.knee.rotation.set(Math.max(0, Math.sin(wPh)) * 0.55, 0, 0);
      rightLeg.knee.rotation.set(Math.max(0, -Math.sin(wPh)) * 0.55, 0, 0);
    } else if (tier === 2 || tier === 3) {
      // Pedaling / striding on Tricycle & Balance Bike
      const pPh = t * Math.max(7, speed * 1.3);
      leftLeg.hip.rotation.set(-0.85 + Math.sin(pPh) * 0.38, 0, -0.22);
      rightLeg.hip.rotation.set(-0.85 - Math.sin(pPh) * 0.38, 0, 0.22);
      leftLeg.knee.rotation.set(0.75 - Math.sin(pPh) * 0.28, 0, 0);
      rightLeg.knee.rotation.set(0.75 + Math.sin(pPh) * 0.28, 0, 0);
    } else {
      // Seated inside Pedal Car / Rocket Stroller
      leftLeg.hip.rotation.set(-1.18, 0, -0.16);
      rightLeg.hip.rotation.set(-1.18, 0, 0.16);
      leftLeg.knee.rotation.set(0.45, 0, 0);
      rightLeg.knee.rotation.set(0.45, 0, 0);
    }

    // Animate Rocket Stroller thruster flames
    if (tier === 5) {
      const fScale = turbo ? 1.55 + Math.sin(t * 36) * 0.32 : 0.75 + Math.sin(t * 22) * 0.15;
      for (const fl of thrusterFlames) {
        fl.scale.set(1.0, fScale, 1.0);
      }
    }
  }

  return { root, skinMat, setTierVisual, updateAnim };
}

// ==================== V4 SCULPTED CUTE-SCARY CRUMBLE BEAST ====================

let _beastBodyGeo = null;
function getSculptedBeastBodyGeo() {
  if (_beastBodyGeo) return _beastBodyGeo;
  const R = 1.48;
  const geo = new THREE.SphereGeometry(R, 44, 34);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const nx = v.x / R, ny = v.y / R, nz = v.z / R;
    // Cute chubby pear-shaped cookie monster silhouette (wider cozy belly, softer crown)
    const pear = 1.0 + Math.max(0, -ny) * 0.16 - Math.max(0, ny) * 0.10;
    // Gentle organic baked-dough undulations (smooth, never noisy!)
    const lump =
      Math.sin(nx * 4.2 + 0.5) * Math.cos(ny * 3.8) * 0.032 +
      Math.cos(nz * 4.5 - 0.4) * Math.sin(nx * 3.2) * 0.025;
    // Slightly flatten bottom so it sits firmly with its little feet
    const flatBot = ny < -0.78 ? (-0.78 - ny) * 0.45 : 0;
    pos.setXYZ(
      i,
      v.x * (pear + lump),
      v.y * (0.94 + lump * 0.6) + flatBot * R,
      v.z * (pear * 0.96 + lump)
    );
  }
  geo.computeVertexNormals();
  _beastBodyGeo = geo;
  return geo;
}

export function createCrumbleBeast() {
  const root = new THREE.Group();
  root.name = 'crumble_beast';

  const shadow = makeContactShadow(2.15, 0.56);
  root.add(shadow);

  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 1.56;
  root.add(bodyPivot);

  // Smooth painterly golden-brown baked cookie-dough PBR material (ZERO grainy noise!)
  const doughMat = new THREE.MeshPhysicalMaterial({
    map: makeCookieDoughTexture(),
    roughness: 0.72,
    metalness: 0.0,
    sheen: 0.45,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0xffe0b2)
  });

  const bodyMesh = new THREE.Mesh(getSculptedBeastBodyGeo(), doughMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyPivot.add(bodyMesh);

  // 20 Real 3D Sculpted Glossy Dark-Chocolate Chunks embedded around the dough!
  const chocoMat = new THREE.MeshPhysicalMaterial({
    color: 0x32180c,
    roughness: 0.28,
    metalness: 0.04,
    clearcoat: 0.48,
    clearcoatRoughness: 0.24
  });
  const chipCoords = [
    [-0.78, 0.82, 0.88, 0.21], [0.85, 0.75, 0.82, 0.19], [0.05, 1.05, 0.92, 0.18],
    [-1.18, 0.15, 0.82, 0.22], [1.22, 0.12, 0.78, 0.20], [-0.95, -0.58, 1.05, 0.21],
    [0.98, -0.52, 1.02, 0.19], [0.0, -0.92, 1.18, 0.18], [-0.48, -0.82, 1.15, 0.16],
    [0.52, -0.78, 1.14, 0.17], [-1.35, 0.48, -0.25, 0.22], [1.35, 0.42, -0.32, 0.20],
    [-0.85, 0.92, -0.85, 0.22], [0.82, 0.88, -0.90, 0.21], [0.0, 1.25, -0.55, 0.20],
    [-1.08, -0.45, -0.92, 0.21], [1.05, -0.48, -0.95, 0.22], [0.0, 0.15, -1.42, 0.24],
    [-0.55, 0.42, -1.25, 0.19], [0.58, 0.35, -1.26, 0.18]
  ];
  const chipGeo = new THREE.DodecahedronGeometry(1.0, 1);
  for (const [cx, cy, cz, cs] of chipCoords) {
    const chip = new THREE.Mesh(chipGeo, chocoMat);
    chip.position.set(cx, cy, cz);
    chip.scale.set(cs * 1.15, cs * 0.85, cs * 0.72);
    chip.lookAt(cx * 2, cy * 2, cz * 2);
    chip.castShadow = true;
    bodyPivot.add(chip);
  }

  // Big Expressive Cute-Scary Cartoon Eyes + Chunky Furrowed Brows
  const eyeWhiteMat = new THREE.MeshPhysicalMaterial({ color: 0xfffcf5, roughness: 0.12, clearcoat: 0.95 });
  const pupilMat = new THREE.MeshPhysicalMaterial({ color: 0x160c08, roughness: 0.06, clearcoat: 1.0 });
  const catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const browMat = new THREE.MeshStandardMaterial({ color: 0x5c2e14, roughness: 0.62 });

  const eyes = [];
  for (const s of [-1, 1]) {
    const eg = new THREE.Group();
    eg.position.set(s * 0.46, 0.42, 1.28);
    eg.rotation.y = s * 0.16;

    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.28, 22, 18), eyeWhiteMat);
    ball.scale.set(1.0, 1.08, 0.82);
    eg.add(ball);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 14), pupilMat);
    pupil.position.set(-s * 0.03, -0.02, 0.18);
    eg.add(pupil);

    const spec = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), catchMat);
    spec.position.set(-s * 0.07, 0.06, 0.28);
    eg.add(spec);

    // Soft friendly brows, outer ends slightly lower, never an angry furrow toward the nose
    const brow = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.10, 0.12, 4, 0.05), browMat);
    brow.position.set(0, 0.38, 0.12);
    brow.rotation.z = -s * 0.16;
    eg.add(brow);

    bodyPivot.add(eg);
    eyes.push({ eg, pupil, brow, s });
  }

  // Wide Sculpted Chomping Mouth + Pink Tongue + Cute Rounded Cookie Teeth
  const mouthPivot = new THREE.Group();
  mouthPivot.position.set(0, -0.18, 1.32);
  bodyPivot.add(mouthPivot);

  const mouthCav = new THREE.Mesh(
    new THREE.SphereGeometry(0.56, 22, 16),
    new THREE.MeshStandardMaterial({ color: 0x3b1218, roughness: 0.78 })
  );
  mouthCav.scale.set(1.22, 0.62, 0.42);
  mouthPivot.add(mouthCav);

  const beastTongue = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xff758f, roughness: 0.42 })
  );
  beastTongue.scale.set(1.15, 0.46, 0.55);
  beastTongue.position.set(0, -0.16, 0.10);
  mouthPivot.add(beastTongue);

  const crumbToothMat = new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.35 });
  for (const tx of [-0.26, 0.26]) {
    const tooth = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.15, 0.10, 3, 0.04), crumbToothMat);
    tooth.position.set(tx, 0.22, 0.16);
    mouthPivot.add(tooth);
  }

  // Chunky Articulated Cookie-Dough Arms with 3 Chubby Fingers
  const arms = [];
  for (const s of [-1, 1]) {
    const armPivot = new THREE.Group();
    armPivot.position.set(s * 1.38, 0.08, 0.22);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.52, 12, 16), doughMat);
    upper.rotation.z = s * 0.48;
    upper.rotation.x = 0.55;
    upper.position.set(s * 0.28, -0.05, 0.32);
    upper.castShadow = true;
    armPivot.add(upper);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.30, 16, 14), doughMat);
    hand.position.set(s * 0.52, -0.08, 0.68);
    hand.castShadow = true;
    armPivot.add(hand);

    for (let f = -1; f <= 1; f++) {
      const finger = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), doughMat);
      finger.position.set(s * 0.54 + f * 0.12, -0.06 + (f === 0 ? 0.04 : 0), 0.92);
      armPivot.add(finger);
    }

    bodyPivot.add(armPivot);
    arms.push({ armPivot, s });
  }

  // Two Stubby Little Cookie Feet (so it waddles/bounds instead of floating!)
  const feet = [];
  for (const s of [-1, 1]) {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), doughMat);
    foot.scale.set(0.95, 0.62, 1.35);
    foot.position.set(s * 0.65, 0.24, 0.15);
    foot.castShadow = true;
    root.add(foot);
    feet.push({ foot, s });
  }

  function updateAnim(t) {
    const bounce = Math.abs(Math.sin(t * 5.2));
    bodyPivot.position.y = 1.48 + bounce * 0.28;
    bodyPivot.rotation.z = Math.sin(t * 5.2) * 0.08;
    bodyPivot.rotation.x = 0.12 + bounce * 0.06;

    // Playful chomping mouth
    const chomp = 0.72 + Math.abs(Math.sin(t * 6.4)) * 0.52;
    mouthPivot.scale.set(1.0, chomp, 1.0);

    // Reaching arms
    for (const a of arms) {
      a.armPivot.rotation.x = -0.15 + Math.sin(t * 5.8 + a.s) * 0.35;
      a.armPivot.rotation.y = a.s * 0.15 + Math.cos(t * 4.5) * 0.12;
    }

    // Waddling feet
    for (const f of feet) {
      const fPh = t * 5.2 + (f.s > 0 ? Math.PI : 0);
      f.foot.position.y = 0.24 + Math.max(0, Math.sin(fPh)) * 0.22;
      f.foot.position.z = 0.15 + Math.cos(fPh) * 0.28;
    }

    // Expressive eyes glancing slightly toward baby
    for (const e of eyes) {
      e.pupil.position.x = -e.s * 0.03 + Math.sin(t * 2.4) * 0.035;
    }
  }

  return { root, updateAnim };
}

// ==================== V4 WARM PIXAR/FIRSTCRY MOTHER ====================

/**
 * Custom sculpted, warmly lit maternal Mother inspired by FirstCry & Johnson & Johnson ads:
 * - Soft SSS warm skin, gentle smiling oval face, rosy cheeks, warm blinking eyes
 * - Chestnut-brown hair in soft face-framing waves + cozy low maternal bun
 * - Butter-cream knit cardigan over a flowing pastel sage-blush linen dress
 * - Cleanly articulated kneeling + open-arms + tender embrace rig!
 */
export function createMother() {
  const root = new THREE.Group();
  root.name = 'mother';

  const shadow = makeContactShadow(1.45, 0.54);
  root.add(shadow);

  const skinColor = 0xf0be9c;
  const momFaceTex = makeBabyFaceTexture(skinColor, 0xe47482);
  const headSkinMat = makeWarmSkinMat(skinColor, momFaceTex);
  const skinMat = makeWarmSkinMat(skinColor);
  const plushSet = getPlushSet(3, 3);

  // Richer warm dusty-coral dress & oatmeal-cream knit cardigan (zero white washout against cream walls!)
  const dressMat = new THREE.MeshPhysicalMaterial({
    color: 0xe28374,
    normalMap: plushSet.normalMap,
    normalScale: new THREE.Vector2(0.18, 0.18),
    roughness: 0.78,
    sheen: 0.62,
    sheenRoughness: 0.56,
    sheenColor: new THREE.Color(0xffd6cc)
  });

  const cardiganMat = new THREE.MeshPhysicalMaterial({
    color: 0xf2dfc9,
    normalMap: plushSet.normalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughness: 0.84,
    sheen: 0.68,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0xfff4e6)
  });

  const ribbonMat = new THREE.MeshPhysicalMaterial({
    color: 0xe86c7c,
    roughness: 0.45,
    sheen: 0.75
  });

  const hairMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b1f12,
    roughness: 0.38,
    sheen: 0.72,
    sheenRoughness: 0.36,
    sheenColor: new THREE.Color(0x9a6540)
  });

  // Mother faces -Z (toward approaching baby & front-3/4 portrait camera!)
  const rig = new THREE.Group();
  rig.rotation.y = Math.PI;
  root.add(rig);

  // ---- KNEELING LOWER BODY (Flowing skirt + tucked knees resting naturally on the plush rug) ----
  const lowerGroup = new THREE.Group();
  rig.add(lowerGroup);

  const skirtBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.60, 0.70, 28), dressMat);
  skirtBase.position.set(0, 0.35, -0.04);
  skirtBase.scale.set(1.06, 1.0, 1.12);
  skirtBase.castShadow = true;
  skirtBase.receiveShadow = true;
  lowerGroup.add(skirtBase);

  for (const s of [-1, 1]) {
    const kneeFold = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), dressMat);
    kneeFold.scale.set(0.95, 0.72, 1.35);
    kneeFold.position.set(s * 0.20, 0.16, 0.22);
    kneeFold.castShadow = true;
    lowerGroup.add(kneeFold);
  }

  // ---- ARTICULATED UPPER TORSO ----
  const spinePivot = new THREE.Group();
  spinePivot.position.set(0, 0.66, 0.0);
  rig.add(spinePivot);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.235, 0.36, 14, 24), dressMat);
  torso.scale.set(1.05, 1.0, 0.80);
  torso.position.set(0, 0.30, 0);
  torso.castShadow = true;
  spinePivot.add(torso);

  // Cozy open oatmeal-cream knit cardigan panels over shoulders
  for (const s of [-1, 1]) {
    const panel = new THREE.Mesh(new RoundedBoxGeometry(0.23, 0.54, 0.35, 4, 0.08), cardiganMat);
    panel.position.set(s * 0.165, 0.30, -0.02);
    panel.castShadow = true;
    spinePivot.add(panel);
  }
  const backShawl = new THREE.Mesh(new RoundedBoxGeometry(0.48, 0.50, 0.18, 4, 0.07), cardiganMat);
  backShawl.position.set(0, 0.30, -0.14);
  spinePivot.add(backShawl);

  // Graceful soft neck + delicate collar bone transition
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.098, 0.18, 16), skinMat);
  neck.position.set(0, 0.63, 0.02);
  spinePivot.add(neck);

  // ---- WARM MATERNAL HEAD (Matching CoComelon / FirstCry stylized warmth!) ----
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.86, 0.04);
  spinePivot.add(headPivot);

  const headGeo = new THREE.SphereGeometry(0.245, 36, 28);
  const hp = headGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    let x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i);
    y *= 1.11;
    if (y < 0) {
      const t = Math.min(1, -y / 0.26);
      x *= 1.0 - t * 0.20;
      z *= 1.0 - t * 0.10;
    }
    if (z > 0.05 && y < 0.04 && y > -0.12) {
      // Soft warm cheekbones
      x *= 1.0 + Math.sin(Math.PI * (0.04 - y) / 0.16) * 0.05;
    }
    hp.setXYZ(i, x, y, z);
  }
  headGeo.computeVertexNormals();
  const momHead = new THREE.Mesh(headGeo, headSkinMat);
  momHead.castShadow = true;
  headPivot.add(momHead);

  // Warm chestnut hair: sculpted crown + sweeping forehead bangs + lush face-framing waves + satin-tied bun!
  const momHairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.264, 28, 22, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  momHairCap.scale.set(1.05, 1.10, 1.06);
  momHairCap.position.set(0, 0.045, -0.045);
  momHairCap.rotation.x = -0.46;
  momHairCap.castShadow = true;
  headPivot.add(momHairCap);

  // Full soft back-of-head hair volume behind ears (visible cleanly behind face-framing waves)
  const momHairBack = new THREE.Mesh(new THREE.SphereGeometry(0.255, 22, 18), hairMat);
  momHairBack.scale.set(1.02, 1.08, 0.88);
  momHairBack.position.set(0, -0.01, -0.085);
  momHairBack.castShadow = true;
  headPivot.add(momHairBack);

  // Soft side-swept forehead bangs framing brow cleanly without shading eyes!
  headPivot.add(createHairLock([
    new THREE.Vector3(-0.03, 0.265, 0.12),
    new THREE.Vector3(0.10, 0.235, 0.185),
    new THREE.Vector3(0.205, 0.155, 0.165),
    new THREE.Vector3(0.245, 0.04, 0.10)
  ], 0.052, 0.024, hairMat));
  headPivot.add(createHairLock([
    new THREE.Vector3(0.02, 0.265, 0.12),
    new THREE.Vector3(-0.10, 0.23, 0.185),
    new THREE.Vector3(-0.205, 0.145, 0.16),
    new THREE.Vector3(-0.245, 0.03, 0.095)
  ], 0.050, 0.023, hairMat));

  // Cozy low maternal hair bun + coral satin scrunchie
  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.155, 20, 16), hairMat);
  bun.scale.set(1.08, 0.96, 0.96);
  bun.position.set(0, -0.01, -0.255);
  bun.castShadow = true;
  headPivot.add(bun);

  const scrunchie = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.024, 10, 20), ribbonMat);
  scrunchie.position.set(0, -0.01, -0.19);
  headPivot.add(scrunchie);

  // Soft face-framing wavy locks on both sides
  for (const s of [-1, 1]) {
    headPivot.add(createHairLock([
      new THREE.Vector3(s * 0.07, 0.24, 0.10),
      new THREE.Vector3(s * 0.22, 0.14, 0.14),
      new THREE.Vector3(s * 0.25, -0.04, 0.10),
      new THREE.Vector3(s * 0.21, -0.22, 0.03)
    ], 0.058, 0.024, hairMat));
  }

  // Soft ears & pearl stud earrings
  const pearlMat = new THREE.MeshPhysicalMaterial({ color: 0xfffaf2, roughness: 0.12, clearcoat: 0.9 });
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), skinMat);
    ear.scale.set(0.45, 1.0, 0.8);
    ear.position.set(s * 0.235, -0.03, -0.01);
    headPivot.add(ear);
    const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 8), pearlMat);
    pearl.position.set(s * 0.242, -0.065, 0.005);
    headPivot.add(pearl);
  }

  // Warm expressive maternal eyes (larger scale 0.84 so they read lovingly in portrait!)
  const mLeftEye = createExpressiveEye(0x452816, skinMat, hairMat, -1);
  mLeftEye.eyeRoot.scale.setScalar(0.84);
  mLeftEye.eyeRoot.position.set(-0.086, 0.026, 0.205);
  mLeftEye.eyeRoot.rotation.y = -0.15;
  headPivot.add(mLeftEye.eyeRoot);

  const mRightEye = createExpressiveEye(0x452816, skinMat, hairMat, 1);
  mRightEye.eyeRoot.scale.setScalar(0.84);
  mRightEye.eyeRoot.position.set(0.086, 0.026, 0.205);
  mRightEye.eyeRoot.rotation.y = 0.15;
  headPivot.add(mRightEye.eyeRoot);

  // Soft delicate nose
  const momNose = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), skinMat);
  momNose.scale.set(0.85, 1.15, 1.1);
  momNose.position.set(0, -0.028, 0.246);
  headPivot.add(momNose);

  // Warm tender maternal smile (fuller & clearer in front-3/4 portrait)
  // Warm, open, gentle symmetric smile (never a one-sided smirk)
  const momLipMat = new THREE.MeshStandardMaterial({ color: 0xd45d6e, roughness: 0.40 });
  const momSmileShape = new THREE.Shape();
  momSmileShape.moveTo(-0.062, 0.012);
  momSmileShape.quadraticCurveTo(-0.030, -0.006, 0.0, -0.008);
  momSmileShape.quadraticCurveTo(0.030, -0.006, 0.062, 0.012);
  momSmileShape.quadraticCurveTo(0.034, -0.046, 0.0, -0.050);
  momSmileShape.quadraticCurveTo(-0.034, -0.046, -0.062, 0.012);
  const momSmile = new THREE.Mesh(
    new THREE.ExtrudeGeometry(momSmileShape, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 2 }),
    new THREE.MeshStandardMaterial({ color: 0x8d3044, roughness: 0.55 })
  );
  momSmile.position.set(0, -0.100, 0.214);
  headPivot.add(momSmile);

  const momTeeth = new THREE.Mesh(
    new RoundedBoxGeometry(0.070, 0.016, 0.010, 2, 0.004),
    new THREE.MeshStandardMaterial({ color: 0xfffaf4, roughness: 0.28 })
  );
  momTeeth.position.set(0, -0.096, 0.228);
  headPivot.add(momTeeth);

  const momUpperLip = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.064, 0.012, 0.0),
    new THREE.Vector3(-0.030, -0.004, 0.006),
    new THREE.Vector3(0.0, -0.006, 0.008),
    new THREE.Vector3(0.030, -0.004, 0.006),
    new THREE.Vector3(0.064, 0.012, 0.0)
  ]), 16, 0.0075, 6, false), momLipMat);
  momUpperLip.position.set(0, -0.100, 0.226);
  headPivot.add(momUpperLip);

  const momLowerLip = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.058, 0.006, 0.0),
    new THREE.Vector3(-0.028, -0.040, 0.004),
    new THREE.Vector3(0.0, -0.048, 0.006),
    new THREE.Vector3(0.028, -0.040, 0.004),
    new THREE.Vector3(0.058, 0.006, 0.0)
  ]), 16, 0.0085, 6, false), momLipMat);
  momLowerLip.position.set(0, -0.100, 0.226);
  headPivot.add(momLowerLip);

  // ---- ARTICULATED EMBRACING ARMS WITH SCULPTED HANDS ----
  const momFingerGeo = new THREE.CapsuleGeometry(0.013, 0.032, 6, 8);
  function makeMomArm(side) {
    const sh = new THREE.Group();
    sh.position.set(side * 0.285, 0.50, 0.02);

    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.24, 10, 14), cardiganMat);
    sleeve.position.y = -0.16;
    sleeve.castShadow = true;
    sh.add(sleeve);

    const el = new THREE.Group();
    el.position.y = -0.32;
    sh.add(el);

    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.060, 0.24, 10, 14), skinMat);
    fore.position.y = -0.14;
    fore.castShadow = true;
    el.add(fore);

    const handG = new THREE.Group();
    handG.position.y = -0.295;
    el.add(handG);

    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 12), skinMat);
    palm.scale.set(0.95, 1.05, 0.58);
    handG.add(palm);

    const thumb = new THREE.Mesh(momFingerGeo, skinMat);
    thumb.position.set(-side * 0.048, -0.005, 0.022);
    thumb.rotation.set(0.2, 0, side * 0.65);
    handG.add(thumb);

    for (let fi = 0; fi < 4; fi++) {
      const f = new THREE.Mesh(momFingerGeo, skinMat);
      const frac = (fi - 1.5) / 1.5;
      f.position.set(frac * 0.035, -0.055 - (1 - Math.abs(frac)) * 0.008, 0.006);
      f.rotation.set(0.18, 0, -frac * 0.08);
      handG.add(f);
    }

    return { sh, el };
  }

  const mLeftArm = makeMomArm(-1);
  const mRightArm = makeMomArm(1);
  spinePivot.add(mLeftArm.sh, mRightArm.sh);

  // Hug wrap: a curved arm that travels behind the baby and rests a hand on the far side.
  const hugWrap = new THREE.Group();
  hugWrap.name = 'momHugWrap';
  hugWrap.visible = false;
  root.add(hugWrap);
  const wrapPts = [
    new THREE.Vector3(0.327, 1.13, -0.046),
    new THREE.Vector3(0.458, 1.06, 0.238),
    new THREE.Vector3(0.749, 1.04, 0.298),
    new THREE.Vector3(1.024, 1.06, 0.098),
    new THREE.Vector3(1.143, 1.06, -0.201),
    new THREE.Vector3(1.087, 1.02, -0.456),
    new THREE.Vector3(1.031, 0.98, -0.569),
  ];
  const wrapCurve = new THREE.CatmullRomCurve3(wrapPts);
  const wrapUpper = new THREE.Mesh(new THREE.TubeGeometry(wrapCurve, 28, 0.062, 10, false), cardiganMat);
  wrapUpper.castShadow = true;
  hugWrap.add(wrapUpper);
  const wrapHand = new THREE.Group();
  wrapHand.position.copy(wrapPts[wrapPts.length - 1]);
  const wrapPalm = new THREE.Mesh(new THREE.SphereGeometry(0.058, 14, 12), skinMat);
  wrapPalm.scale.set(1.05, 0.72, 0.85);
  wrapHand.add(wrapPalm);
  for (let fi = 0; fi < 4; fi++) {
    const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.034, 5, 8), skinMat);
    f.position.set(0.02, -0.01, -0.03 + fi * 0.02);
    f.rotation.z = 1.15;
    wrapHand.add(f);
  }
  hugWrap.add(wrapHand);

  function updateAnim(t, hugging = false) {
    const sway = Math.sin(t * 2.0) * 0.025;
    const blinkCycle = (t + 1.1) % 3.8;
    const blinkAmt = blinkCycle > 3.64 ? Math.sin(((blinkCycle - 3.64) / 0.16) * Math.PI) : 0;

    hugWrap.visible = !!hugging;
    mLeftArm.sh.visible = !hugging;

    if (hugging) {
      // Tender warm cheek-to-cheek embrace: Mom leans gently toward Baby (local -X = world +X) with face clearly open to camera!
      spinePivot.rotation.set(0.12 + Math.sin(t * 2.2) * 0.02, -0.05, 0.08 + sway);
      headPivot.rotation.set(0.04, -0.06, 0.12 + sway);

      // Joyful closed happy crescents for the hug
      for (const eye of [mLeftEye, mRightEye]) {
        eye.upperLidPivot.rotation.x = 0.02;
        eye.lowerLidPivot.rotation.x = 0.10;
        eye.happyCrescent.visible = true;
        eye.sclera.visible = false;
        eye.irisMesh.visible = false;
        eye.pupilMesh.visible = false;
        eye.catchBig.visible = false;
        eye.catchSmall.visible = false;
        eye.lash.visible = false;
      }
      // Soft raised, gently arched happy brows
      mLeftEye.brow.rotation.z = 0.08;
      mRightEye.brow.rotation.z = -0.08;
      mLeftEye.brow.position.y = 0.118;
      mRightEye.brow.position.y = 0.118;

      // Arms travel behind the baby (toward +Z, away from the camera) and wrap the back,
      // so forearms and hands do not cross or sink into the baby's chest.
      mLeftArm.sh.rotation.set(-0.55, 1.35, -1.35);
      mLeftArm.el.rotation.set(-0.1, 1.2, 0.0);
      // Right arm comes warmly forward & inward to cradle Pookie's side for a genuine two-armed embrace!
      mRightArm.sh.rotation.set(-0.82, -0.52, 0.55);
      mRightArm.el.rotation.set(-1.12, 0.38, -0.22);
    } else {
      // Kneeling warmly with arms open wide welcoming the baby!
      spinePivot.rotation.set(0.14, 0, sway);
      headPivot.rotation.set(0.08, Math.sin(t * 1.4) * 0.08, sway * 0.8);

      mLeftEye.upperLidPivot.rotation.x = -0.72 + blinkAmt * 0.88;
      mRightEye.upperLidPivot.rotation.x = -0.72 + blinkAmt * 0.88;
      mLeftEye.lowerLidPivot.rotation.x = 0.64;
      mRightEye.lowerLidPivot.rotation.x = 0.64;
      for (const eye of [mLeftEye, mRightEye]) {
        eye.happyCrescent.visible = false;
        eye.sclera.visible = true;
        eye.irisMesh.visible = true;
        eye.pupilMesh.visible = true;
        eye.catchBig.visible = true;
        eye.catchSmall.visible = true;
        eye.lash.visible = true;
      }
      mLeftEye.brow.rotation.z = 0.05;
      mRightEye.brow.rotation.z = -0.05;

      mLeftArm.sh.rotation.set(-0.85 + Math.sin(t * 2.5) * 0.08, 0.22, -0.68);
      mLeftArm.el.rotation.set(-0.25, 0, 0.15);
      mRightArm.sh.rotation.set(-0.85 + Math.sin(t * 2.5) * 0.08, -0.22, 0.68);
      mRightArm.el.rotation.set(-0.25, 0, -0.15);
    }
  }

  return { root, updateAnim };
}
