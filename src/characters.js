import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { getPolyHavenPBR, getContactShadowTexture, getFurShellAlpha } from './textures.js';
import { SWITCHES } from './switches.js';

const geoHiSphere = new THREE.SphereGeometry(1, 32, 24);
const geoMedSphere = new THREE.SphereGeometry(1, 20, 16);
const geoCapsule = new THREE.CapsuleGeometry(0.5, 1.0, 12, 18);
const geoCyl = new THREE.CylinderGeometry(1, 1, 1, 24);
const geoTorus = new THREE.TorusGeometry(1, 0.24, 14, 28);
const geoCone = new THREE.ConeGeometry(1, 1, 20);
const geoRBox = new RoundedBoxGeometry(1, 1, 1, 4, 0.14);
const geoContact = new THREE.PlaneGeometry(1, 1);

function makeSkinMat(colorHex) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.36,
    metalness: 0.0,
    sheen: 0.75,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0xffbfa8),
    clearcoat: 0.12,
    clearcoatRoughness: 0.45,
    transmission: 0.04,
    thickness: 0.4
  });
  mat.userData.isSkin = true;
  mat.emissive = new THREE.Color(0x4a180d);
  mat.emissiveIntensity = SWITCHES.pbr ? 0.18 : 0.0;
  return mat;
}

function makeContactShadow(radius = 1.2) {
  const mat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.82
  });
  const m = new THREE.Mesh(geoContact, mat);
  m.rotation.x = -Math.PI * 0.5;
  m.scale.set(radius * 2, radius * 2, 1);
  m.position.y = 0.018;
  return m;
}

export function createBaby({
  name = 'Pookie',
  onesieColor = 0xff6b52,
  skinColor = 0xf9cfb4,
  hairColor = 0x3b2314,
  isPlayer = false
} = {}) {
  const root = new THREE.Group();
  root.userData.name = name;

  const plushPBR = getPolyHavenPBR('plush', 2, 2);
  const skinMat = makeSkinMat(skinColor);
  const onesieMat = new THREE.MeshPhysicalMaterial({
    color: onesieColor,
    normalMap: plushPBR.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.78,
    sheen: 0.85,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(0xffffff)
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xfff8ef, roughness: 0.65 });
  const diaperMat = new THREE.MeshPhysicalMaterial({
    color: 0xfdfbf7,
    normalMap: plushPBR.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.85,
    sheen: 0.6
  });
  const cheekMat = new THREE.MeshPhysicalMaterial({
    color: 0xff7b8e,
    roughness: 0.42,
    sheen: 0.5,
    emissive: 0xff4d6d,
    emissiveIntensity: 0.10
  });
  const hairMat = new THREE.MeshPhysicalMaterial({
    color: hairColor,
    roughness: 0.42,
    sheen: 0.6,
    sheenColor: new THREE.Color(0x9a6d52)
  });
  const scleraMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.06, clearcoat: 1.0 });
  const irisMat = new THREE.MeshPhysicalMaterial({
    color: isPlayer ? 0x2563eb : 0x5c341d,
    roughness: 0.05,
    clearcoat: 1.0
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0a0a0c });
  const lipMat = new THREE.MeshStandardMaterial({ color: 0xc94256, roughness: 0.35 });
  const tongueMat = new THREE.MeshStandardMaterial({ color: 0xff7b93, roughness: 0.3 });

  const contactShadow = makeContactShadow(0.85);
  root.add(contactShadow);

  const squashRig = new THREE.Group();
  root.add(squashRig);

  const bodyRig = new THREE.Group();
  squashRig.add(bodyRig);

  const torso = new THREE.Mesh(geoHiSphere, onesieMat);
  torso.scale.set(0.34, 0.38, 0.30);
  torso.position.set(0, 0.56, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyRig.add(torso);

  const collar = new THREE.Mesh(geoTorus, trimMat);
  collar.rotation.x = Math.PI * 0.5;
  collar.scale.set(0.20, 0.20, 0.16);
  collar.position.set(0, 0.84, 0.03);
  bodyRig.add(collar);

  const diaper = new THREE.Mesh(geoHiSphere, diaperMat);
  diaper.scale.set(0.33, 0.24, 0.30);
  diaper.position.set(0, 0.35, -0.02);
  diaper.castShadow = true;
  bodyRig.add(diaper);

  for (const s of [-1, 1]) {
    const tab = new THREE.Mesh(geoRBox, new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.5 }));
    tab.scale.set(0.06, 0.09, 0.12);
    tab.position.set(s * 0.31, 0.40, 0.02);
    bodyRig.add(tab);
  }

  // PIXAR-SCULPTED HEAD
  const head = new THREE.Group();
  head.position.set(0, 1.06, 0.05);
  bodyRig.add(head);

  const cranium = new THREE.Mesh(geoHiSphere, skinMat);
  cranium.scale.set(0.37, 0.35, 0.35);
  cranium.castShadow = true;
  cranium.receiveShadow = true;
  head.add(cranium);

  const lowerFace = new THREE.Mesh(geoHiSphere, skinMat);
  lowerFace.scale.set(0.35, 0.22, 0.31);
  lowerFace.position.set(0, -0.10, 0.05);
  head.add(lowerFace);

  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(geoMedSphere, skinMat);
    ear.scale.set(0.085, 0.095, 0.06);
    ear.position.set(s * 0.36, -0.02, -0.01);
    head.add(ear);
  }

  for (const s of [-1, 1]) {
    const cheek = new THREE.Mesh(geoMedSphere, cheekMat);
    cheek.scale.set(0.115, 0.085, 0.075);
    cheek.position.set(s * 0.21, -0.09, 0.275);
    head.add(cheek);
  }

  const nose = new THREE.Mesh(geoMedSphere, skinMat);
  nose.scale.set(0.055, 0.044, 0.055);
  nose.position.set(0, -0.02, 0.355);
  head.add(nose);

  const eyes = [];
  const brows = [];
  for (const s of [-1, 1]) {
    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(s * 0.145, 0.05, 0.29);

    const sclera = new THREE.Mesh(geoMedSphere, scleraMat);
    sclera.scale.set(0.095, 0.105, 0.065);
    eyeGrp.add(sclera);

    const iris = new THREE.Mesh(geoMedSphere, irisMat);
    iris.scale.set(0.066, 0.072, 0.042);
    iris.position.set(0, 0, 0.042);
    eyeGrp.add(iris);

    const pupil = new THREE.Mesh(geoMedSphere, pupilMat);
    pupil.scale.set(0.038, 0.042, 0.032);
    pupil.position.set(0, 0, 0.068);
    eyeGrp.add(pupil);

    const glint1 = new THREE.Mesh(geoMedSphere, scleraMat);
    glint1.scale.set(0.022, 0.022, 0.015);
    glint1.position.set(0.022, 0.028, 0.090);
    eyeGrp.add(glint1);

    const glint2 = new THREE.Mesh(geoMedSphere, scleraMat);
    glint2.scale.set(0.011, 0.011, 0.01);
    glint2.position.set(-0.020, -0.022, 0.088);
    eyeGrp.add(glint2);

    head.add(eyeGrp);
    eyes.push(eyeGrp);

    const brow = new THREE.Mesh(geoCapsule, hairMat);
    brow.rotation.z = Math.PI * 0.5 + s * -0.15;
    brow.scale.set(0.024, 0.075, 0.024);
    brow.position.set(s * 0.145, 0.185, 0.30);
    head.add(brow);
    brows.push(brow);
  }

  const mouthGrp = new THREE.Group();
  mouthGrp.position.set(0, -0.145, 0.315);
  const mouth = new THREE.Mesh(geoMedSphere, lipMat);
  mouth.scale.set(0.09, 0.045, 0.04);
  mouthGrp.add(mouth);
  const tongue = new THREE.Mesh(geoMedSphere, tongueMat);
  tongue.scale.set(0.055, 0.025, 0.03);
  tongue.position.set(0, -0.02, 0.02);
  mouthGrp.add(tongue);
  head.add(mouthGrp);

  const curlOffsets = [
    [0, 0.36, 0.06, 0.125],
    [0.09, 0.33, 0.08, 0.095],
    [-0.08, 0.33, 0.04, 0.09],
    [0.02, 0.31, -0.08, 0.11]
  ];
  curlOffsets.forEach(([x, y, z, r]) => {
    const c = new THREE.Mesh(geoMedSphere, hairMat);
    c.scale.set(r, r * 1.15, r);
    c.position.set(x, y, z);
    c.castShadow = true;
    head.add(c);
  });

  if (isPlayer) {
    const band = new THREE.Mesh(geoTorus, new THREE.MeshPhysicalMaterial({
      color: 0xffca3a,
      emissive: 0xff9f1c,
      emissiveIntensity: 0.45,
      roughness: 0.2,
      metalness: 0.65,
      clearcoat: 1.0
    }));
    band.rotation.x = Math.PI * 0.5;
    band.scale.set(0.35, 0.35, 0.18);
    band.position.set(0, 0.25, 0);
    head.add(band);
  }

  const tearMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    roughness: 0.04,
    transmission: 0.78,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.45,
    clearcoat: 1.0
  });
  const tears = [];
  for (const s of [-1, 1]) {
    const tear = new THREE.Mesh(geoMedSphere, tearMat);
    tear.scale.set(0.042, 0.065, 0.042);
    tear.position.set(s * 0.16, -0.02, 0.34);
    tear.visible = false;
    head.add(tear);
    tears.push(tear);
  }

  const bootieMat = new THREE.MeshPhysicalMaterial({
    color: onesieColor,
    roughness: 0.55,
    sheen: 0.6
  });

  const makeArm = (side) => {
    const grp = new THREE.Group();
    const upper = new THREE.Mesh(geoCapsule, skinMat);
    upper.scale.set(0.16, 0.19, 0.16);
    upper.position.y = -0.17;
    upper.castShadow = true;
    grp.add(upper);

    const hand = new THREE.Mesh(geoMedSphere, skinMat);
    hand.scale.set(0.088, 0.075, 0.088);
    hand.position.y = -0.35;
    grp.add(hand);
    const thumb = new THREE.Mesh(geoMedSphere, skinMat);
    thumb.scale.set(0.036, 0.036, 0.036);
    thumb.position.set(-side * 0.07, -0.35, 0.04);
    grp.add(thumb);
    for (let f = -1; f <= 1; f++) {
      const fin = new THREE.Mesh(geoMedSphere, skinMat);
      fin.scale.set(0.026, 0.035, 0.026);
      fin.position.set(f * 0.036, -0.40, 0.03);
      grp.add(fin);
    }
    return grp;
  };

  const makeLeg = () => {
    const grp = new THREE.Group();
    const thigh = new THREE.Mesh(geoCapsule, skinMat);
    thigh.scale.set(0.19, 0.19, 0.19);
    thigh.position.y = -0.17;
    thigh.castShadow = true;
    grp.add(thigh);

    const bootie = new THREE.Mesh(geoRBox, bootieMat);
    bootie.scale.set(0.16, 0.12, 0.23);
    bootie.position.set(0, -0.35, 0.05);
    bootie.castShadow = true;
    grp.add(bootie);
    return grp;
  };

  const armL = makeArm(-1);
  armL.position.set(-0.34, 0.72, 0.04);
  const armR = makeArm(1);
  armR.position.set(0.34, 0.72, 0.04);
  const legL = makeLeg();
  legL.position.set(-0.17, 0.30, 0);
  const legR = makeLeg();
  legR.position.set(0.17, 0.30, 0);
  bodyRig.add(armL, armR, legL, legR);

  // HARD-SURFACE BEVELLED VEHICLES
  const vehicles = new THREE.Group();
  squashRig.add(vehicles);

  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.72 });
  const rimMat = new THREE.MeshPhysicalMaterial({ color: 0xfef08a, roughness: 0.2, metalness: 0.7, clearcoat: 0.8 });
  const chromeMat = new THREE.MeshPhysicalMaterial({ color: 0xe8edf2, roughness: 0.12, metalness: 0.92, clearcoat: 1.0 });
  const woodToyMat = new THREE.MeshPhysicalMaterial({ color: 0xf4a261, roughness: 0.35, clearcoat: 0.45 });

  const spinningWheels = [];
  const makeWheel = (r = 0.17, w = 0.085) => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(geoCyl, rubberMat);
    tire.rotation.z = Math.PI * 0.5;
    tire.scale.set(r, w, r);
    tire.castShadow = true;
    const hub = new THREE.Mesh(geoCyl, rimMat);
    hub.rotation.z = Math.PI * 0.5;
    hub.scale.set(r * 0.58, w + 0.012, r * 0.58);
    const spoke = new THREE.Mesh(geoRBox, chromeMat);
    spoke.scale.set(w + 0.018, r * 1.1, 0.03);
    wg.add(tire, hub, spoke);
    spinningWheels.push(wg);
    return wg;
  };

  // Tier 1: Push Walker
  const vWalker = new THREE.Group();
  const walkerBlue = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.22, clearcoat: 0.85 });
  const wTray = new THREE.Mesh(geoRBox, walkerBlue);
  wTray.scale.set(0.80, 0.38, 0.52);
  wTray.position.set(0, 0.34, 0.58);
  wTray.castShadow = true;
  vWalker.add(wTray);
  const beadBar = new THREE.Mesh(geoCyl, chromeMat);
  beadBar.rotation.z = Math.PI * 0.5;
  beadBar.scale.set(0.02, 0.66, 0.02);
  beadBar.position.set(0, 0.56, 0.78);
  vWalker.add(beadBar);
  [0xff595e, 0xffca3a, 0x38d39f, 0xa855f7].forEach((bc, bi) => {
    const bead = new THREE.Mesh(geoMedSphere, new THREE.MeshPhysicalMaterial({ color: bc, roughness: 0.15, clearcoat: 1.0 }));
    bead.scale.set(0.065, 0.065, 0.065);
    bead.position.set(-0.21 + bi * 0.14, 0.56, 0.78);
    vWalker.add(bead);
  });
  const wHandle = new THREE.Mesh(geoCyl, woodToyMat);
  wHandle.rotation.z = Math.PI * 0.5;
  wHandle.scale.set(0.038, 0.76, 0.038);
  wHandle.position.set(0, 0.80, 0.36);
  vWalker.add(wHandle);
  for (const s of [-0.35, 0.35]) {
    const strut = new THREE.Mesh(geoCyl, woodToyMat);
    strut.scale.set(0.032, 0.50, 0.032);
    strut.position.set(s, 0.58, 0.45);
    strut.rotation.x = -0.35;
    vWalker.add(strut);
    for (const z of [0.36, 0.78]) {
      const wh = makeWheel(0.14, 0.075);
      wh.position.set(s * 1.18, 0.14, z);
      vWalker.add(wh);
    }
  }
  vWalker.visible = false;
  vehicles.add(vWalker);

  // Tier 2: Tricycle
  const vTrike = new THREE.Group();
  const trikeRed = new THREE.MeshPhysicalMaterial({ color: 0xe63946, roughness: 0.16, metalness: 0.15, clearcoat: 1.0 });
  const tFrame = new THREE.Mesh(geoRBox, trikeRed);
  tFrame.scale.set(0.28, 0.16, 0.96);
  tFrame.position.set(0, 0.34, 0.14);
  tFrame.castShadow = true;
  vTrike.add(tFrame);
  const tFork = new THREE.Mesh(geoCyl, chromeMat);
  tFork.scale.set(0.042, 0.68, 0.042);
  tFork.position.set(0, 0.58, 0.56);
  tFork.rotation.x = -0.24;
  vTrike.add(tFork);
  const tBar = new THREE.Mesh(geoCyl, chromeMat);
  tBar.rotation.z = Math.PI * 0.5;
  tBar.scale.set(0.03, 0.68, 0.03);
  tBar.position.set(0, 0.88, 0.48);
  vTrike.add(tBar);
  const bell = new THREE.Mesh(geoMedSphere, rimMat);
  bell.scale.set(0.06, 0.05, 0.06);
  bell.position.set(0.16, 0.92, 0.48);
  vTrike.add(bell);
  const fW = makeWheel(0.23, 0.095);
  fW.position.set(0, 0.23, 0.64);
  const rWL = makeWheel(0.18, 0.085);
  rWL.position.set(-0.38, 0.18, -0.28);
  const rWR = makeWheel(0.18, 0.085);
  rWR.position.set(0.38, 0.18, -0.28);
  vTrike.add(fW, rWL, rWR);
  vTrike.visible = false;
  vehicles.add(vTrike);

  // Tier 3: Balance Bike
  const vBike = new THREE.Group();
  const bikeMat = new THREE.MeshPhysicalMaterial({ color: 0x10b981, roughness: 0.16, metalness: 0.2, clearcoat: 1.0 });
  const bFrame = new THREE.Mesh(geoRBox, bikeMat);
  bFrame.scale.set(0.16, 0.22, 1.12);
  bFrame.position.set(0, 0.39, 0.08);
  bFrame.castShadow = true;
  vBike.add(bFrame);
  const bBar = new THREE.Mesh(geoCyl, chromeMat);
  bBar.rotation.z = Math.PI * 0.5;
  bBar.scale.set(0.032, 0.70, 0.032);
  bBar.position.set(0, 0.90, 0.48);
  vBike.add(bBar);
  const bfW = makeWheel(0.25, 0.095);
  bfW.position.set(0, 0.25, 0.64);
  const brW = makeWheel(0.25, 0.095);
  brW.position.set(0, 0.25, -0.46);
  vBike.add(bfW, brW);
  vBike.visible = false;
  vehicles.add(vBike);

  // Tier 4: Pedal Toy Car
  const vCar = new THREE.Group();
  const carMat = new THREE.MeshPhysicalMaterial({ color: 0xffb703, roughness: 0.14, metalness: 0.22, clearcoat: 1.0 });
  const cChassis = new THREE.Mesh(geoRBox, carMat);
  cChassis.scale.set(1.02, 0.44, 1.56);
  cChassis.position.set(0, 0.36, 0.08);
  cChassis.castShadow = true;
  vCar.add(cChassis);
  const cHood = new THREE.Mesh(geoRBox, carMat);
  cHood.scale.set(0.90, 0.24, 0.58);
  cHood.position.set(0, 0.58, 0.54);
  vCar.add(cHood);
  const grille = new THREE.Mesh(geoRBox, chromeMat);
  grille.scale.set(0.56, 0.20, 0.08);
  grille.position.set(0, 0.38, 0.87);
  vCar.add(grille);
  const windshield = new THREE.Mesh(geoRBox, new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    roughness: 0.05,
    transmission: 0.72,
    clearcoat: 1.0
  }));
  windshield.scale.set(0.84, 0.32, 0.05);
  windshield.position.set(0, 0.76, 0.32);
  windshield.rotation.x = -0.35;
  vCar.add(windshield);
  const hlMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3b0, emissiveIntensity: 2.2 });
  for (const s of [-0.34, 0.34]) {
    const hl = new THREE.Mesh(geoMedSphere, hlMat);
    hl.scale.set(0.11, 0.11, 0.07);
    hl.position.set(s, 0.48, 0.86);
    vCar.add(hl);
  }
  const shieldMesh = new THREE.Mesh(geoTorus, new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.85,
    transparent: true,
    opacity: 0.72
  }));
  shieldMesh.rotation.x = Math.PI * 0.5;
  shieldMesh.scale.set(0.72, 0.96, 0.36);
  shieldMesh.position.set(0, 0.38, 0.16);
  vCar.add(shieldMesh);
  for (const sx of [-0.54, 0.54]) {
    for (const sz of [-0.44, 0.56]) {
      const cw = makeWheel(0.21, 0.115);
      cw.position.set(sx, 0.21, sz);
      vCar.add(cw);
    }
  }
  vCar.visible = false;
  vehicles.add(vCar);

  // Tier 5: Rocket Stroller
  const vRocket = new THREE.Group();
  const rocketMat = new THREE.MeshPhysicalMaterial({ color: 0x7c3aed, roughness: 0.12, metalness: 0.45, clearcoat: 1.0 });
  const rPod = new THREE.Mesh(geoRBox, rocketMat);
  rPod.scale.set(0.98, 0.48, 1.52);
  rPod.position.set(0, 0.42, 0.08);
  rPod.castShadow = true;
  vRocket.add(rPod);
  const noseCone = new THREE.Mesh(geoMedSphere, new THREE.MeshPhysicalMaterial({ color: 0xf43f5e, roughness: 0.14, clearcoat: 1.0 }));
  noseCone.scale.set(0.46, 0.26, 0.42);
  noseCone.position.set(0, 0.44, 0.86);
  vRocket.add(noseCone);
  for (const sx of [-1, 1]) {
    const fin = new THREE.Mesh(geoRBox, new THREE.MeshPhysicalMaterial({ color: 0xffca3a, roughness: 0.18, clearcoat: 0.9 }));
    fin.scale.set(0.36, 0.08, 0.56);
    fin.position.set(sx * 0.62, 0.38, -0.35);
    fin.rotation.z = sx * -0.25;
    vRocket.add(fin);
  }
  const flameOuterMat = new THREE.MeshStandardMaterial({
    color: 0xffdd55,
    emissive: 0xff6b00,
    emissiveIntensity: 3.0,
    transparent: true,
    opacity: 0.92
  });
  const flameCoreMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x38bdf8,
    emissiveIntensity: 3.4,
    transparent: true,
    opacity: 0.95
  });
  const flames = [];
  for (const sx of [-0.32, 0.32]) {
    const thruster = new THREE.Mesh(geoCyl, chromeMat);
    thruster.rotation.x = Math.PI * 0.5;
    thruster.scale.set(0.16, 0.62, 0.16);
    thruster.position.set(sx, 0.44, -0.82);
    vRocket.add(thruster);

    const flame = new THREE.Mesh(geoCone, flameOuterMat);
    flame.rotation.x = -Math.PI * 0.5;
    flame.scale.set(0.15, 0.72, 0.15);
    flame.position.set(sx, 0.44, -1.36);
    vRocket.add(flame);

    const core = new THREE.Mesh(geoCone, flameCoreMat);
    core.rotation.x = -Math.PI * 0.5;
    core.scale.set(0.08, 0.45, 0.08);
    core.position.set(sx, 0.44, -1.20);
    vRocket.add(core);
    flames.push(flame);

    for (const sz of [-0.42, 0.52]) {
      const rw = makeWheel(0.22, 0.105);
      rw.position.set(sx * 1.72, 0.22, sz);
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
    contactShadow.scale.set(tier >= 4 ? 2.3 : 1.7, tier >= 4 ? 2.7 : 1.9, 1);
  }

  function updateAnim(t, speed, tier, isCrying, isHugging, turboActive, jumpY = 0) {
    const hFade = Math.max(0.25, 1.0 - jumpY * 0.28);
    contactShadow.position.y = 0.018 - jumpY;
    contactShadow.material.opacity = 0.8 * hFade;

    for (const wh of spinningWheels) wh.rotation.x += speed * 0.045;

    const stretchY = jumpY > 0.05 ? 1.0 + Math.min(0.14, jumpY * 0.08) : 1.0 + Math.sin(t * 10) * 0.018;
    const squashXZ = 1.0 / Math.sqrt(stretchY);
    squashRig.scale.set(squashXZ, stretchY, squashXZ);

    const blink = isCrying ? 0.35 + Math.abs(Math.sin(t * 14)) * 0.35 : ((t % 3.6) > 3.48 ? 0.12 : 1.0);
    for (const e of eyes) e.scale.y = blink;

    brows[0].rotation.z = Math.PI * 0.5 + (isCrying ? 0.38 : -0.14);
    brows[1].rotation.z = Math.PI * 0.5 + (isCrying ? -0.38 : 0.14);

    for (const tr of tears) tr.visible = isCrying;
    if (isCrying) {
      bodyRig.rotation.x = 0.06;
      bodyRig.position.set(0, 0.03, 0);
      head.rotation.z = Math.sin(t * 14) * 0.15;
      head.rotation.x = -0.18 + Math.sin(t * 10) * 0.08;
      mouth.scale.set(0.145, 0.13 + Math.sin(t * 18) * 0.035, 0.05);
      armL.rotation.x = -1.65 + Math.sin(t * 16) * 0.28;
      armR.rotation.x = -1.65 - Math.sin(t * 16) * 0.28;
      legL.rotation.x = -1.35;
      legR.rotation.x = -1.35;
      tears.forEach((tr, idx) => {
        const drop = (t * 2.4 + idx * 0.45) % 1;
        tr.position.y = -0.02 - drop * 0.28;
      });
      return;
    }

    mouth.scale.set(0.095, 0.05, 0.04);
    head.rotation.z = Math.sin(t * 4.5) * 0.045;

    if (isHugging) {
      bodyRig.rotation.x = 0;
      bodyRig.position.set(0, 0.26 + Math.sin(t * 5) * 0.05, 0);
      armL.rotation.x = -1.35;
      armR.rotation.x = -1.35;
      legL.rotation.x = 0.1;
      legR.rotation.x = -0.1;
      return;
    }

    const cycle = t * Math.max(4.5, speed * 1.45);
    if (tier === 0) {
      bodyRig.rotation.x = 1.15;
      bodyRig.rotation.z = Math.sin(cycle) * 0.08;
      bodyRig.position.set(0, 0.35 + Math.abs(Math.sin(cycle)) * 0.055, 0);
      head.rotation.x = -0.92 + Math.sin(cycle * 2) * 0.04;
      armL.rotation.x = -0.92 + Math.sin(cycle) * 0.70;
      armR.rotation.x = -0.92 - Math.sin(cycle) * 0.70;
      legL.rotation.x = -0.60 - Math.sin(cycle) * 0.70;
      legR.rotation.x = -0.60 + Math.sin(cycle) * 0.70;
    } else if (tier === 1) {
      bodyRig.rotation.x = 0.15;
      bodyRig.rotation.z = Math.sin(cycle) * 0.06;
      bodyRig.position.set(0, 0.24 + Math.abs(Math.sin(cycle)) * 0.045, -0.12);
      head.rotation.x = -0.06;
      armL.rotation.x = -1.1;
      armR.rotation.x = -1.1;
      legL.rotation.x = Math.sin(cycle) * 0.58;
      legR.rotation.x = -Math.sin(cycle) * 0.58;
    } else {
      bodyRig.rotation.x = 0.10;
      bodyRig.rotation.z = 0;
      bodyRig.position.set(0, tier >= 4 ? 0.36 : 0.31, -0.06);
      head.rotation.x = -0.05;
      armL.rotation.x = -1.05;
      armR.rotation.x = -1.05;
      legL.rotation.x = -0.9 + Math.sin(cycle * 1.25) * 0.38;
      legR.rotation.x = -0.9 - Math.sin(cycle * 1.25) * 0.38;
    }

    if (tier === 5) {
      const fScale = turboActive ? 1.85 + Math.sin(t * 50) * 0.38 : 0.90 + Math.sin(t * 32) * 0.18;
      flames.forEach((f) => {
        f.scale.y = 0.72 * fScale;
      });
    }
  }

  return { root, setTierVisual, updateAnim, skinMat };
}

export function createCrumbleBeast() {
  const root = new THREE.Group();
  const plushPBR = getPolyHavenPBR('plush', 3, 3);
  const furAlpha = getFurShellAlpha();

  const shadow = makeContactShadow(2.15);
  root.add(shadow);

  const doughMat = new THREE.MeshPhysicalMaterial({
    color: 0xc9823c,
    map: plushPBR.map,
    normalMap: plushPBR.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: plushPBR.roughnessMap,
    roughness: 0.92,
    sheen: 0.95,
    sheenRoughness: 0.75,
    sheenColor: new THREE.Color(0xffe4bd)
  });

  const chipMat = new THREE.MeshPhysicalMaterial({
    color: 0x2b1408,
    roughness: 0.25,
    clearcoat: 0.65
  });
  const eyeWhiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff8e6,
    emissive: 0xffb703,
    emissiveIntensity: 0.75,
    roughness: 0.08,
    clearcoat: 1.0
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x160a04 });

  const body = new THREE.Group();
  root.add(body);

  const torso = new THREE.Mesh(geoHiSphere, doughMat);
  torso.scale.set(1.58, 1.50, 1.42);
  torso.position.set(0, 1.68, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  // 3 Concentric Fur / Fuzz Shells around torso
  for (let sh = 1; sh <= 3; sh++) {
    const shellMat = new THREE.MeshStandardMaterial({
      color: sh === 3 ? 0xe6ac6e : 0xd49250,
      alphaMap: furAlpha,
      transparent: true,
      opacity: 0.68 - sh * 0.16,
      alphaTest: 0.18 + sh * 0.1,
      roughness: 0.95,
      side: THREE.FrontSide
    });
    const shell = new THREE.Mesh(geoHiSphere, shellMat);
    const s = 1 + sh * 0.036;
    shell.scale.set(1.58 * s, 1.50 * s, 1.42 * s);
    shell.position.set(0, 1.68, 0);
    body.add(shell);
  }

  const chipCoords = [
    [-0.96, 2.02, 0.98], [0.88, 2.18, 0.92], [0.10, 1.25, 1.38],
    [-0.75, 1.18, 1.15], [1.14, 1.42, 0.78], [-1.25, 1.75, 0.25],
    [0.95, 2.55, 0.35], [-0.35, 2.85, 0.55], [0.45, 0.95, 1.22]
  ];
  chipCoords.forEach(([cx, cy, cz]) => {
    const ch = new THREE.Mesh(geoMedSphere, chipMat);
    ch.scale.set(0.25, 0.21, 0.19);
    ch.position.set(cx, cy, cz);
    ch.castShadow = true;
    body.add(ch);
  });

  for (const s of [-0.54, 0.54]) {
    const eye = new THREE.Mesh(geoHiSphere, eyeWhiteMat);
    eye.scale.set(0.34, 0.37, 0.28);
    eye.position.set(s, 2.56, 1.08);
    body.add(eye);

    const p = new THREE.Mesh(geoMedSphere, pupilMat);
    p.scale.set(0.145, 0.155, 0.12);
    p.position.set(s * 0.94, 2.52, 1.31);
    body.add(p);

    const brow = new THREE.Mesh(geoRBox, chipMat);
    brow.scale.set(0.54, 0.14, 0.18);
    brow.position.set(s, 2.95, 1.12);
    brow.rotation.z = s * -0.22;
    body.add(brow);
  }

  const jaw = new THREE.Group();
  jaw.position.set(0, 1.74, 1.05);
  const mouthCav = new THREE.Mesh(geoRBox, chipMat);
  mouthCav.scale.set(1.38, 0.44, 0.36);
  jaw.add(mouthCav);
  const toothMat = new THREE.MeshStandardMaterial({ color: 0xfff3d6, roughness: 0.35 });
  for (let i = -2; i <= 2; i++) {
    const tooth = new THREE.Mesh(geoCone, toothMat);
    tooth.scale.set(0.11, 0.22, 0.11);
    tooth.position.set(i * 0.25, -0.10, 0.17);
    jaw.add(tooth);
  }
  body.add(jaw);

  const makeBeastArm = (side) => {
    const grp = new THREE.Group();
    grp.position.set(side * 1.54, 1.88, 0.22);
    const arm = new THREE.Mesh(geoCapsule, doughMat);
    arm.scale.set(0.58, 0.72, 0.58);
    arm.position.set(0, -0.52, 0.26);
    arm.rotation.x = -0.55;
    arm.castShadow = true;
    grp.add(arm);
    const paw = new THREE.Mesh(geoMedSphere, doughMat);
    paw.scale.set(0.44, 0.38, 0.44);
    paw.position.set(0, -0.98, 0.68);
    grp.add(paw);
    return grp;
  };
  const armL = makeBeastArm(-1);
  const armR = makeBeastArm(1);
  body.add(armL, armR);

  function updateAnim(t) {
    body.position.y = Math.abs(Math.sin(t * 7.5)) * 0.28;
    body.rotation.z = Math.sin(t * 3.75) * 0.08;
    jaw.rotation.x = 0.18 + Math.abs(Math.sin(t * 13)) * 0.36;
    armL.rotation.x = Math.sin(t * 7.5) * 0.58;
    armR.rotation.x = -Math.sin(t * 7.5) * 0.58;
  }

  return { root, updateAnim };
}

export function createMother() {
  const root = new THREE.Group();
  const skinMat = makeSkinMat(0xf1c29b);
  const plushPBR = getPolyHavenPBR('plush', 2, 2);
  const dressMat = new THREE.MeshPhysicalMaterial({
    color: 0xff758f,
    normalMap: plushPBR.normalMap,
    normalScale: new THREE.Vector2(0.3, 0.3),
    roughness: 0.62,
    sheen: 0.85,
    sheenColor: new THREE.Color(0xffccd5)
  });
  const hairMat = new THREE.MeshPhysicalMaterial({ color: 0x2d1b12, roughness: 0.45, sheen: 0.55 });

  root.add(makeContactShadow(1.0));

  const dress = new THREE.Mesh(geoCone, dressMat);
  dress.scale.set(0.72, 1.38, 0.58);
  dress.position.set(0, 0.72, 0);
  dress.castShadow = true;
  root.add(dress);

  const head = new THREE.Mesh(geoHiSphere, skinMat);
  head.scale.set(0.30, 0.34, 0.30);
  head.position.set(0, 1.68, 0);
  head.castShadow = true;
  root.add(head);

  const eyeMat = new THREE.MeshPhysicalMaterial({ color: 0x26150c, roughness: 0.1, clearcoat: 1.0 });
  for (const s of [-0.10, 0.10]) {
    const e = new THREE.Mesh(geoMedSphere, eyeMat);
    e.scale.set(0.035, 0.04, 0.025);
    e.position.set(s, 1.71, 0.27);
    root.add(e);
  }
  const smile = new THREE.Mesh(geoTorus, new THREE.MeshStandardMaterial({ color: 0xd94862, roughness: 0.4 }));
  smile.scale.set(0.065, 0.045, 0.02);
  smile.position.set(0, 1.59, 0.28);
  root.add(smile);

  const hair = new THREE.Mesh(geoHiSphere, hairMat);
  hair.scale.set(0.33, 0.34, 0.33);
  hair.position.set(0, 1.73, -0.05);
  root.add(hair);
  const bun = new THREE.Mesh(geoMedSphere, hairMat);
  bun.scale.set(0.17, 0.17, 0.17);
  bun.position.set(0, 1.90, -0.26);
  root.add(bun);

  const armL = new THREE.Group();
  armL.position.set(-0.36, 1.32, 0.08);
  const armR = new THREE.Group();
  armR.position.set(0.36, 1.32, 0.08);
  for (const [grp, s] of [[armL, -1], [armR, 1]]) {
    const a = new THREE.Mesh(geoCapsule, skinMat);
    a.scale.set(0.15, 0.38, 0.15);
    a.rotation.z = s * 0.92;
    a.rotation.x = 0.52;
    a.position.set(s * 0.26, -0.10, 0.24);
    a.castShadow = true;
    grp.add(a);
    root.add(grp);
  }

  const halo = new THREE.Mesh(geoTorus, new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xff9f1c,
    emissiveIntensity: 1.9
  }));
  halo.scale.set(0.56, 0.56, 0.20);
  halo.position.set(0, 2.38, 0);
  root.add(halo);

  root.rotation.y = Math.PI;

  function updateAnim(t, hugging = false) {
    halo.rotation.y = t * 1.5;
    halo.position.y = 2.38 + Math.sin(t * 3) * 0.08;
    if (hugging) {
      armL.rotation.y = -0.68;
      armR.rotation.y = 0.68;
    } else {
      armL.rotation.y = Math.sin(t * 3) * 0.15;
      armR.rotation.y = -Math.sin(t * 3) * 0.15;
    }
  }

  return { root, updateAnim };
}
