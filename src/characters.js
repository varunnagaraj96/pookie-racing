import * as THREE from 'three';
import { getCookieDoughTextures } from './textures.js';
import { SWITCHES } from './switches.js';

// Shared geometries to minimize draw-call overhead & memory
const geoSphere = new THREE.SphereGeometry(1, 20, 16);
const geoCyl = new THREE.CylinderGeometry(1, 1, 1, 16);
const geoBox = new THREE.BoxGeometry(1, 1, 1);
const geoTorus = new THREE.TorusGeometry(1, 0.26, 10, 20);
const geoCone = new THREE.ConeGeometry(1, 1, 14);

function makeSkinMat(colorHex) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.42,
    metalness: 0.0,
    sheen: 0.55,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(0xffb8a0),
    clearcoat: 0.08,
    clearcoatRoughness: 0.5
  });
  mat.userData.isSkin = true;
  mat.userData.baseEmissive = new THREE.Color(0x3a140c);
  mat.emissive.copy(mat.userData.baseEmissive);
  mat.emissiveIntensity = SWITCHES.sss ? 0.22 : 0.0;
  return mat;
}

export function createBaby({
  name = 'Pookie',
  onesieColor = 0xff7a59,
  skinColor = 0xf8ccb0,
  hairColor = 0x3b2314,
  isPlayer = false
} = {}) {
  const root = new THREE.Group();
  root.userData.name = name;

  const skinMat = makeSkinMat(skinColor);
  const onesieMat = new THREE.MeshStandardMaterial({
    color: onesieColor,
    roughness: 0.72,
    metalness: 0.02
  });
  const diaperMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const cheekMat = new THREE.MeshStandardMaterial({
    color: 0xff7f8e,
    roughness: 0.5,
    emissive: 0xff4d6d,
    emissiveIntensity: 0.12
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.62 });
  const eyeWhiteMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.1, clearcoat: 1.0 });
  const irisMat = new THREE.MeshPhysicalMaterial({
    color: isPlayer ? 0x2a66c9 : 0x4b2e19,
    roughness: 0.08,
    clearcoat: 1.0
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0xb93b4b, roughness: 0.5 });

  // Baby body rig (rotates forward when crawling, upright on vehicles!)
  const bodyRig = new THREE.Group();
  root.add(bodyRig);

  // Torso (chubby rounded onesie)
  const torso = new THREE.Mesh(geoSphere, onesieMat);
  torso.scale.set(0.32, 0.36, 0.28);
  torso.position.set(0, 0.55, 0);
  torso.castShadow = true;
  bodyRig.add(torso);

  // Diaper / lower chubby bottom
  const diaper = new THREE.Mesh(geoSphere, diaperMat);
  diaper.scale.set(0.30, 0.22, 0.27);
  diaper.position.set(0, 0.36, -0.02);
  diaper.castShadow = true;
  bodyRig.add(diaper);

  // Head group
  const head = new THREE.Group();
  head.position.set(0, 1.02, 0.04);
  bodyRig.add(head);

  const cranium = new THREE.Mesh(geoSphere, skinMat);
  cranium.scale.set(0.35, 0.34, 0.34);
  cranium.castShadow = true;
  head.add(cranium);

  // Cute ears
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(geoSphere, skinMat);
    ear.scale.set(0.08, 0.09, 0.06);
    ear.position.set(s * 0.34, -0.02, 0);
    head.add(ear);
  }

  // Rosy chubby cheeks
  for (const s of [-1, 1]) {
    const cheek = new THREE.Mesh(geoSphere, cheekMat);
    cheek.scale.set(0.11, 0.08, 0.07);
    cheek.position.set(s * 0.2, -0.09, 0.27);
    head.add(cheek);
  }

  // Tiny button nose
  const nose = new THREE.Mesh(geoSphere, skinMat);
  nose.scale.set(0.05, 0.04, 0.05);
  nose.position.set(0, -0.03, 0.34);
  head.add(nose);

  // Big glossy Pixar eyes
  const eyes = [];
  for (const s of [-1, 1]) {
    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(s * 0.135, 0.05, 0.28);
    const white = new THREE.Mesh(geoSphere, eyeWhiteMat);
    white.scale.set(0.088, 0.096, 0.065);
    eyeGrp.add(white);

    const iris = new THREE.Mesh(geoSphere, irisMat);
    iris.scale.set(0.06, 0.066, 0.04);
    iris.position.set(0, 0, 0.04);
    eyeGrp.add(iris);

    const pupil = new THREE.Mesh(geoSphere, pupilMat);
    pupil.scale.set(0.034, 0.038, 0.03);
    pupil.position.set(0, 0, 0.065);
    eyeGrp.add(pupil);

    // Specular catchlight dot
    const glint = new THREE.Mesh(geoSphere, eyeWhiteMat);
    glint.scale.set(0.018, 0.018, 0.015);
    glint.position.set(0.02, 0.025, 0.085);
    eyeGrp.add(glint);

    head.add(eyeGrp);
    eyes.push(eyeGrp);
  }

  // Expressive mouth (scales open when crying!)
  const mouth = new THREE.Mesh(geoSphere, mouthMat);
  mouth.scale.set(0.08, 0.045, 0.04);
  mouth.position.set(0, -0.14, 0.30);
  head.add(mouth);

  // Cute hair curl tuft on top
  const tuft1 = new THREE.Mesh(geoSphere, hairMat);
  tuft1.scale.set(0.11, 0.13, 0.11);
  tuft1.position.set(0, 0.35, 0.06);
  head.add(tuft1);
  const tuft2 = new THREE.Mesh(geoSphere, hairMat);
  tuft2.scale.set(0.08, 0.09, 0.08);
  tuft2.position.set(0.08, 0.32, 0.08);
  head.add(tuft2);

  // Player crown/headband accent so player baby is instantly unmistakable from behind
  if (isPlayer) {
    const band = new THREE.Mesh(geoTorus, new THREE.MeshStandardMaterial({
      color: 0xffca3a,
      emissive: 0xffa800,
      emissiveIntensity: 0.35,
      roughness: 0.25
    }));
    band.rotation.x = Math.PI * 0.5;
    band.scale.set(0.32, 0.32, 0.22);
    band.position.set(0, 0.24, 0);
    head.add(band);
  }

  // Tear drops (visible only when crying)
  const tearMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    roughness: 0.05,
    transmission: 0.7,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.35
  });
  const tears = [];
  for (const s of [-1, 1]) {
    const tear = new THREE.Mesh(geoSphere, tearMat);
    tear.scale.set(0.04, 0.06, 0.04);
    tear.position.set(s * 0.16, -0.02, 0.33);
    tear.visible = false;
    head.add(tear);
    tears.push(tear);
  }

  // Limbs (arms & legs)
  const makeLimb = (rad, len, mat) => {
    const grp = new THREE.Group();
    const mesh = new THREE.Mesh(geoCyl, mat);
    mesh.scale.set(rad, len, rad);
    mesh.position.y = -len * 0.5;
    mesh.castShadow = true;
    grp.add(mesh);
    const tip = new THREE.Mesh(geoSphere, skinMat);
    tip.scale.set(rad * 1.15, rad * 1.15, rad * 1.15);
    tip.position.y = -len;
    grp.add(tip);
    return grp;
  };

  const armL = makeLimb(0.085, 0.34, skinMat);
  armL.position.set(-0.32, 0.70, 0.04);
  const armR = makeLimb(0.085, 0.34, skinMat);
  armR.position.set(0.32, 0.70, 0.04);
  const legL = makeLimb(0.10, 0.34, skinMat);
  legL.position.set(-0.16, 0.30, 0);
  const legR = makeLimb(0.10, 0.34, skinMat);
  legR.position.set(0.16, 0.30, 0);
  bodyRig.add(armL, armR, legL, legR);

  // ---------------- VEHICLES FOR TIERS 1..5 ----------------
  const vehicles = new THREE.Group();
  root.add(vehicles);

  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.55 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.25, metalness: 0.5 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.2, metalness: 0.85 });

  const makeWheel = (r = 0.16, w = 0.08) => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(geoCyl, wheelMat);
    tire.rotation.z = Math.PI * 0.5;
    tire.scale.set(r, w, r);
    tire.castShadow = true;
    const hub = new THREE.Mesh(geoCyl, rimMat);
    hub.rotation.z = Math.PI * 0.5;
    hub.scale.set(r * 0.55, w + 0.01, r * 0.55);
    wg.add(tire, hub);
    return wg;
  };

  // Tier 1: Push Walker
  const vWalker = new THREE.Group();
  const walkerMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 });
  const walkerWood = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.45 });
  const wFrame = new THREE.Mesh(geoBox, walkerMat);
  wFrame.scale.set(0.76, 0.42, 0.48);
  wFrame.position.set(0, 0.34, 0.58);
  wFrame.castShadow = true;
  vWalker.add(wFrame);
  const wHandle = new THREE.Mesh(geoCyl, walkerWood);
  wHandle.rotation.z = Math.PI * 0.5;
  wHandle.scale.set(0.035, 0.72, 0.035);
  wHandle.position.set(0, 0.78, 0.36);
  vWalker.add(wHandle);
  for (const s of [-0.34, 0.34]) {
    const strut = new THREE.Mesh(geoCyl, walkerWood);
    strut.scale.set(0.03, 0.46, 0.03);
    strut.position.set(s, 0.58, 0.44);
    strut.rotation.x = -0.35;
    vWalker.add(strut);
    for (const z of [0.36, 0.76]) {
      const wh = makeWheel(0.13, 0.07);
      wh.position.set(s * 1.18, 0.13, z);
      vWalker.add(wh);
    }
  }
  vWalker.visible = false;
  vehicles.add(vWalker);

  // Tier 2: Tricycle
  const vTrike = new THREE.Group();
  const trikeMat = new THREE.MeshPhysicalMaterial({ color: 0xff4d6d, roughness: 0.25, clearcoat: 0.7 });
  const tBody = new THREE.Mesh(geoBox, trikeMat);
  tBody.scale.set(0.24, 0.16, 0.92);
  tBody.position.set(0, 0.34, 0.14);
  tBody.castShadow = true;
  vTrike.add(tBody);
  const tFork = new THREE.Mesh(geoCyl, chromeMat);
  tFork.scale.set(0.04, 0.65, 0.04);
  tFork.position.set(0, 0.56, 0.55);
  tFork.rotation.x = -0.22;
  vTrike.add(tFork);
  const tBar = new THREE.Mesh(geoCyl, chromeMat);
  tBar.rotation.z = Math.PI * 0.5;
  tBar.scale.set(0.03, 0.64, 0.03);
  tBar.position.set(0, 0.86, 0.48);
  vTrike.add(tBar);
  const fWheel = makeWheel(0.22, 0.09);
  fWheel.position.set(0, 0.22, 0.62);
  const rWheelL = makeWheel(0.17, 0.08);
  rWheelL.position.set(-0.36, 0.17, -0.26);
  const rWheelR = makeWheel(0.17, 0.08);
  rWheelR.position.set(0.36, 0.17, -0.26);
  vTrike.add(fWheel, rWheelL, rWheelR);
  vTrike.visible = false;
  vehicles.add(vTrike);

  // Tier 3: Balance Bike
  const vBike = new THREE.Group();
  const bikeMat = new THREE.MeshPhysicalMaterial({ color: 0x10b981, roughness: 0.22, clearcoat: 0.85 });
  const bFrame = new THREE.Mesh(geoBox, bikeMat);
  bFrame.scale.set(0.14, 0.20, 1.05);
  bFrame.position.set(0, 0.38, 0.08);
  bFrame.castShadow = true;
  vBike.add(bFrame);
  const bBar = new THREE.Mesh(geoCyl, chromeMat);
  bBar.rotation.z = Math.PI * 0.5;
  bBar.scale.set(0.03, 0.68, 0.03);
  bBar.position.set(0, 0.88, 0.48);
  vBike.add(bBar);
  const bfW = makeWheel(0.24, 0.09);
  bfW.position.set(0, 0.24, 0.62);
  const brW = makeWheel(0.24, 0.09);
  brW.position.set(0, 0.24, -0.44);
  vBike.add(bfW, brW);
  vBike.visible = false;
  vehicles.add(vBike);

  // Tier 4: Pedal Toy Car (with glowing front bumper shield!)
  const vCar = new THREE.Group();
  const carMat = new THREE.MeshPhysicalMaterial({ color: 0xffb703, roughness: 0.18, metalness: 0.1, clearcoat: 1.0 });
  const cChassis = new THREE.Mesh(geoBox, carMat);
  cChassis.scale.set(0.95, 0.42, 1.48);
  cChassis.position.set(0, 0.34, 0.08);
  cChassis.castShadow = true;
  vCar.add(cChassis);
  const cHood = new THREE.Mesh(geoBox, carMat);
  cHood.scale.set(0.86, 0.22, 0.55);
  cHood.position.set(0, 0.56, 0.52);
  vCar.add(cHood);
  // Headlights (HDR emissive for Bloom!)
  const hlMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3b0, emissiveIntensity: 1.8 });
  for (const s of [-0.30, 0.30]) {
    const hl = new THREE.Mesh(geoSphere, hlMat);
    hl.scale.set(0.10, 0.10, 0.06);
    hl.position.set(s, 0.46, 0.82);
    vCar.add(hl);
  }
  // Glowing Bumper Shield aura
  const shieldMesh = new THREE.Mesh(geoTorus, new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.6,
    transparent: true,
    opacity: 0.78
  }));
  shieldMesh.rotation.x = Math.PI * 0.5;
  shieldMesh.scale.set(0.68, 0.92, 0.35);
  shieldMesh.position.set(0, 0.38, 0.18);
  vCar.add(shieldMesh);
  for (const sx of [-0.50, 0.50]) {
    for (const sz of [-0.42, 0.54]) {
      const cw = makeWheel(0.20, 0.11);
      cw.position.set(sx, 0.20, sz);
      vCar.add(cw);
    }
  }
  vCar.visible = false;
  vehicles.add(vCar);

  // Tier 5: Rocket Stroller (sleek twin-thruster turbo!)
  const vRocket = new THREE.Group();
  const rocketMat = new THREE.MeshPhysicalMaterial({ color: 0x8b5cf6, roughness: 0.15, metalness: 0.35, clearcoat: 1.0 });
  const rPod = new THREE.Mesh(geoBox, rocketMat);
  rPod.scale.set(0.92, 0.44, 1.42);
  rPod.position.set(0, 0.40, 0.06);
  rPod.castShadow = true;
  vRocket.add(rPod);
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xffdd55,
    emissive: 0xff7b00,
    emissiveIntensity: 2.6,
    transparent: true,
    opacity: 0.92
  });
  const flames = [];
  for (const sx of [-0.30, 0.30]) {
    const thruster = new THREE.Mesh(geoCyl, chromeMat);
    thruster.rotation.x = Math.PI * 0.5;
    thruster.scale.set(0.14, 0.55, 0.14);
    thruster.position.set(sx, 0.42, -0.78);
    vRocket.add(thruster);

    const flame = new THREE.Mesh(geoCone, flameMat);
    flame.rotation.x = -Math.PI * 0.5;
    flame.scale.set(0.13, 0.58, 0.13);
    flame.position.set(sx, 0.42, -1.25);
    vRocket.add(flame);
    flames.push(flame);

    for (const sz of [-0.40, 0.50]) {
      const rw = makeWheel(0.21, 0.10);
      rw.position.set(sx * 1.65, 0.21, sz);
      vRocket.add(rw);
    }
  }
  vRocket.visible = false;
  vehicles.add(vRocket);

  const vehicleList = [null, vWalker, vTrike, vBike, vCar, vRocket];

  function setTierVisual(tier, hasShield = false) {
    vehicleList.forEach((v, i) => {
      if (v) v.visible = i === tier;
    });
    shieldMesh.visible = tier === 4 && hasShield;
  }

  function updateAnim(t, speed, tier, isCrying, isHugging, turboActive) {
    // Blink occasionally
    const blink = (t % 3.7) > 3.58 ? 0.15 : 1.0;
    for (const e of eyes) e.scale.y = blink;

    // Tear droplets & crying expression
    for (const tr of tears) tr.visible = isCrying;
    if (isCrying) {
      bodyRig.rotation.x = 0.08;
      bodyRig.position.y = 0.02;
      bodyRig.position.z = 0;
      head.rotation.z = Math.sin(t * 14) * 0.14;
      head.rotation.x = -0.15 + Math.sin(t * 10) * 0.08;
      mouth.scale.set(0.14, 0.12 + Math.sin(t * 18) * 0.03, 0.05);
      armL.rotation.x = -1.6 + Math.sin(t * 16) * 0.25;
      armR.rotation.x = -1.6 - Math.sin(t * 16) * 0.25;
      legL.rotation.x = -1.3;
      legR.rotation.x = -1.3;
      tears.forEach((tr, idx) => {
        const drop = ((t * 2.2 + idx * 0.4) % 1);
        tr.position.y = -0.02 - drop * 0.24;
      });
      return;
    }

    mouth.scale.set(0.09, 0.05, 0.04);
    head.rotation.z = Math.sin(t * 4) * 0.04;

    if (isHugging) {
      bodyRig.rotation.x = 0;
      bodyRig.position.set(0, 0.25 + Math.sin(t * 5) * 0.04, 0);
      armL.rotation.x = -1.3;
      armR.rotation.x = -1.3;
      legL.rotation.x = 0.1;
      legR.rotation.x = -0.1;
      return;
    }

    const cycle = t * Math.max(4, speed * 1.4);
    if (tier === 0) {
      // Crawling pose!
      bodyRig.rotation.x = 1.18;
      bodyRig.position.set(0, 0.34 + Math.abs(Math.sin(cycle)) * 0.05, 0);
      head.rotation.x = -0.95;
      armL.rotation.x = -0.9 + Math.sin(cycle) * 0.65;
      armR.rotation.x = -0.9 - Math.sin(cycle) * 0.65;
      legL.rotation.x = -0.6 - Math.sin(cycle) * 0.65;
      legR.rotation.x = -0.6 + Math.sin(cycle) * 0.65;
    } else if (tier === 1) {
      // Push Walker upright walk
      bodyRig.rotation.x = 0.16;
      bodyRig.position.set(0, 0.24 + Math.abs(Math.sin(cycle)) * 0.04, -0.12);
      head.rotation.x = -0.08;
      armL.rotation.x = -1.1;
      armR.rotation.x = -1.1;
      legL.rotation.x = Math.sin(cycle) * 0.55;
      legR.rotation.x = -Math.sin(cycle) * 0.55;
    } else {
      // Seated on Tricycle / Balance Bike / Pedal Car / Rocket Stroller
      bodyRig.rotation.x = 0.1;
      bodyRig.position.set(0, tier >= 4 ? 0.34 : 0.30, -0.06);
      head.rotation.x = -0.05;
      armL.rotation.x = -1.05;
      armR.rotation.x = -1.05;
      legL.rotation.x = -0.9 + Math.sin(cycle * 1.2) * 0.35;
      legR.rotation.x = -0.9 - Math.sin(cycle * 1.2) * 0.35;
    }

    if (tier === 5) {
      const fScale = turboActive ? 1.7 + Math.sin(t * 45) * 0.35 : 0.85 + Math.sin(t * 30) * 0.18;
      flames.forEach((f) => {
        f.scale.y = 0.58 * fScale;
      });
    }
  }

  return { root, setTierVisual, updateAnim, skinMat };
}

// Original Chaser: CRUMBLE BEAST (giant fuzzy caramel cookie-dough creature)
export function createCrumbleBeast() {
  const root = new THREE.Group();
  const doughTex = getCookieDoughTextures();

  const doughMat = new THREE.MeshPhysicalMaterial({
    color: 0xd49252,
    map: doughTex.map,
    normalMap: doughTex.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughness: 0.82,
    sheen: 0.75,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color(0xffe0b2)
  });

  const chipMat = new THREE.MeshStandardMaterial({ color: 0x2a140a, roughness: 0.35 });
  const eyeGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    emissive: 0xffa600,
    emissiveIntensity: 1.45,
    roughness: 0.15
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x1a0c05 });

  const body = new THREE.Group();
  root.add(body);

  // Giant bumpy cookie-dough torso
  const torso = new THREE.Mesh(geoSphere, doughMat);
  torso.scale.set(1.55, 1.48, 1.38);
  torso.position.set(0, 1.65, 0);
  torso.castShadow = true;
  body.add(torso);

  // Recessed/protruding chocolate chip chunks on body
  const chipCoords = [
    [-0.95, 2.0, 0.95], [0.85, 2.15, 0.9], [0.1, 1.3, 1.32],
    [-0.7, 1.2, 1.1], [1.1, 1.4, 0.75], [-1.2, 1.7, 0.2], [0.9, 2.5, 0.3]
  ];
  chipCoords.forEach(([cx, cy, cz]) => {
    const ch = new THREE.Mesh(geoSphere, chipMat);
    ch.scale.set(0.24, 0.20, 0.18);
    ch.position.set(cx, cy, cz);
    body.add(ch);
  });

  // Big googly amber eyes
  for (const s of [-0.52, 0.52]) {
    const eye = new THREE.Mesh(geoSphere, eyeGlowMat);
    eye.scale.set(0.32, 0.35, 0.26);
    eye.position.set(s, 2.55, 1.05);
    body.add(eye);

    const p = new THREE.Mesh(geoSphere, pupilMat);
    p.scale.set(0.14, 0.15, 0.12);
    p.position.set(s * 0.96, 2.52, 1.26);
    body.add(p);
  }

  // Wobbly chattering jaw
  const jaw = new THREE.Group();
  jaw.position.set(0, 1.75, 1.02);
  const mouthCav = new THREE.Mesh(geoBox, chipMat);
  mouthCav.scale.set(1.3, 0.42, 0.35);
  jaw.add(mouthCav);
  // Crumb teeth
  const toothMat = new THREE.MeshStandardMaterial({ color: 0xfff3d6, roughness: 0.4 });
  for (let i = -2; i <= 2; i++) {
    const tooth = new THREE.Mesh(geoCone, toothMat);
    tooth.scale.set(0.11, 0.22, 0.11);
    tooth.position.set(i * 0.24, -0.10, 0.16);
    jaw.add(tooth);
  }
  body.add(jaw);

  // Big swinging dough arms
  const makeBeastArm = (side) => {
    const grp = new THREE.Group();
    grp.position.set(side * 1.48, 1.85, 0.2);
    const arm = new THREE.Mesh(geoCyl, doughMat);
    arm.scale.set(0.34, 1.25, 0.34);
    arm.position.set(0, -0.5, 0.25);
    arm.rotation.x = -0.55;
    arm.castShadow = true;
    grp.add(arm);
    const paw = new THREE.Mesh(geoSphere, doughMat);
    paw.scale.set(0.42, 0.38, 0.42);
    paw.position.set(0, -0.95, 0.65);
    grp.add(paw);
    return grp;
  };
  const armL = makeBeastArm(-1);
  const armR = makeBeastArm(1);
  body.add(armL, armR);

  function updateAnim(t) {
    body.position.y = Math.abs(Math.sin(t * 7.5)) * 0.28;
    body.rotation.z = Math.sin(t * 3.75) * 0.08;
    jaw.rotation.x = 0.18 + Math.abs(Math.sin(t * 13)) * 0.35;
    armL.rotation.x = Math.sin(t * 7.5) * 0.55;
    armR.rotation.x = -Math.sin(t * 7.5) * 0.55;
  }

  return { root, updateAnim };
}

// Mother at the finish line (warm kneeling figure ready for the Mother's Hug!)
export function createMother() {
  const root = new THREE.Group();
  const skinMat = makeSkinMat(0xf1c29b);
  const dressMat = new THREE.MeshPhysicalMaterial({
    color: 0xff758f,
    roughness: 0.55,
    sheen: 0.5,
    sheenColor: new THREE.Color(0xffccd5)
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x2d1b12, roughness: 0.55 });

  // Dress/torso (kneeling warm posture)
  const dress = new THREE.Mesh(geoCone, dressMat);
  dress.scale.set(0.68, 1.35, 0.56);
  dress.position.set(0, 0.72, 0);
  dress.castShadow = true;
  root.add(dress);

  const head = new THREE.Mesh(geoSphere, skinMat);
  head.scale.set(0.30, 0.34, 0.30);
  head.position.set(0, 1.68, 0);
  head.castShadow = true;
  root.add(head);

  // Flowing hair + bun
  const hair = new THREE.Mesh(geoSphere, hairMat);
  hair.scale.set(0.33, 0.34, 0.33);
  hair.position.set(0, 1.72, -0.05);
  root.add(hair);
  const bun = new THREE.Mesh(geoSphere, hairMat);
  bun.scale.set(0.16, 0.16, 0.16);
  bun.position.set(0, 1.88, -0.26);
  root.add(bun);

  // Open welcoming arms!
  const armL = new THREE.Group();
  armL.position.set(-0.36, 1.30, 0.08);
  const armR = new THREE.Group();
  armR.position.set(0.36, 1.30, 0.08);
  for (const [grp, s] of [[armL, -1], [armR, 1]]) {
    const a = new THREE.Mesh(geoCyl, skinMat);
    a.scale.set(0.085, 0.65, 0.085);
    a.rotation.z = s * 0.9;
    a.rotation.x = 0.5;
    a.position.set(s * 0.25, -0.1, 0.22);
    grp.add(a);
    root.add(grp);
  }

  // Heart halo above Mother at finish
  const halo = new THREE.Mesh(geoTorus, new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xff8fab,
    emissiveIntensity: 1.5
  }));
  halo.scale.set(0.55, 0.55, 0.2);
  halo.position.set(0, 2.35, 0);
  root.add(halo);

  // Face towards approaching racers (-Z)
  root.rotation.y = Math.PI;

  function updateAnim(t, hugging = false) {
    halo.rotation.y = t * 1.5;
    halo.position.y = 2.35 + Math.sin(t * 3) * 0.08;
    if (hugging) {
      armL.rotation.y = -0.65;
      armR.rotation.y = 0.65;
    } else {
      armL.rotation.y = Math.sin(t * 3) * 0.14;
      armR.rotation.y = -Math.sin(t * 3) * 0.14;
    }
  }

  return { root, updateAnim };
}
