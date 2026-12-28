import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { getPlushSet, makeFurShellAlpha, makeContactShadowTexture } from './textures.js';
import { cloneModelScaled, cloneSkinnedModel, loadModel } from './models.js';

function makeSkinMat(colorHex) {
  return new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.44,
    metalness: 0.0,
    sheen: 0.38,
    sheenRoughness: 0.62,
    sheenColor: new THREE.Color(0xffdfd0),
    clearcoat: 0.06,
    clearcoatRoughness: 0.72
  });
}

function makeContactShadow(radius = 1.2) {
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: makeContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.76
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.y = 0.02;
  return m;
}

/**
 * Creates an expressive, Pixar-proportioned sculpted baby with:
 * - Readable silhouette from BEHIND: sculpted hair curls, ears, neck, romper with star patch,
 *   puffy cloth diaper with gathered leg cuffs, 2-segment articulated arms & legs, and toddler sneakers!
 * - Zero weird gold halo ring!
 * - Real CC0 ToyCar.glb for Tier 4 Pedal Toy Car + high-detail Rocket Stroller for Tier 5.
 */
export function createBaby({
  name = 'Pookie',
  skinColor = 0xfad2b4,
  onesieColor = 0xff708d,
  hairColor = 0x3b2214,
  eyeColor = 0x2b6cb0,
  isPlayer = false
} = {}) {
  const root = new THREE.Group();
  root.name = `baby_${name}`;

  const contactShadow = makeContactShadow(0.95);
  root.add(contactShadow);

  const skinMat = makeSkinMat(skinColor);
  const plushSet = getPlushSet(2, 2);

  const onesieMat = new THREE.MeshPhysicalMaterial({
    color: onesieColor,
    normalMap: plushSet.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughness: 0.78,
    sheen: 0.65,
    sheenRoughness: 0.52,
    sheenColor: new THREE.Color(onesieColor).lerp(new THREE.Color(0xffffff), 0.45)
  });

  const diaperMat = new THREE.MeshPhysicalMaterial({
    color: 0xfbf9f5,
    normalMap: plushSet.normalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughness: 0.85,
    sheen: 0.45,
    sheenRoughness: 0.7
  });

  const hairMat = new THREE.MeshPhysicalMaterial({
    color: hairColor,
    roughness: 0.52,
    sheen: 0.5,
    sheenColor: new THREE.Color(hairColor).lerp(new THREE.Color(0xffe0c0), 0.3)
  });

  const sneakerMat = new THREE.MeshPhysicalMaterial({
    color: onesieColor,
    roughness: 0.45,
    clearcoat: 0.15
  });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.6 });

  const bodyRig = new THREE.Group();
  root.add(bodyRig);

  // ---- TORSO & PUFFY DIAPER ----
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.54;
  bodyRig.add(torsoGroup);

  // Tapered chubby romper torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.20, 14, 24), onesieMat);
  torso.scale.set(1.06, 1.0, 0.96);
  torso.castShadow = true;
  torso.receiveShadow = true;
  torsoGroup.add(torso);

  // Peter-Pan cream collar around neck
  const collarMat = new THREE.MeshStandardMaterial({ color: 0xfff8ee, roughness: 0.68 });
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.042, 10, 22), collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.20;
  torsoGroup.add(collar);

  // Cute embroidered star patch on the BACK of the romper (super readable from chase camera!)
  const patchMat = new THREE.MeshStandardMaterial({ color: 0xffe082, roughness: 0.55 });
  const backPatch = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.03, 5), patchMat);
  backPatch.rotation.x = Math.PI / 2;
  backPatch.position.set(0, 0.04, -0.255);
  torsoGroup.add(backPatch);

  // Sculpted puffy cloth diaper (rounded seat + gathered leg cuffs + side tabs)
  const diaper = new THREE.Mesh(new THREE.SphereGeometry(0.295, 22, 16), diaperMat);
  diaper.position.set(0, -0.17, -0.02);
  diaper.scale.set(1.08, 0.80, 1.04);
  diaper.castShadow = true;
  torsoGroup.add(diaper);

  const waistband = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.032, 8, 22), diaperMat);
  waistband.rotation.x = Math.PI / 2;
  waistband.position.set(0, -0.04, -0.01);
  torsoGroup.add(waistband);

  const tabMat = new THREE.MeshStandardMaterial({ color: 0x89cff0, roughness: 0.6 });
  for (const s of [-1, 1]) {
    const tab = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.05, 0.09, 2, 0.012), tabMat);
    tab.position.set(s * 0.285, -0.09, 0.03);
    torsoGroup.add(tab);
  }

  // ---- SCULPTED HEAD (adorable from both behind & front!) ----
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.45, 0.04);
  torsoGroup.add(headGroup);

  // Chubby neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.12, 14), skinMat);
  neck.position.set(0, -0.16, -0.01);
  headGroup.add(neck);

  // Cranium + fuller lower toddler cheeks
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.305, 28, 22), skinMat);
  cranium.scale.set(1.04, 0.98, 1.02);
  cranium.castShadow = true;
  headGroup.add(cranium);

  for (const s of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 12), skinMat);
    cheek.position.set(s * 0.175, -0.075, 0.175);
    cheek.scale.set(1.12, 0.86, 0.92);
    headGroup.add(cheek);

    // Sculpted toddler ears with inner recess (very readable from behind!)
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.078, 14, 12), skinMat);
    ear.position.set(s * 0.305, -0.01, -0.01);
    ear.scale.set(0.58, 1.06, 0.88);
    ear.castShadow = true;
    headGroup.add(ear);
  }

  // Rich sculpted multi-curl hair cap covering the back & crown (no bald plastic sphere!)
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.315, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hairCap.rotation.x = -0.32;
  hairCap.position.set(0, 0.02, -0.03);
  hairCap.castShadow = true;
  headGroup.add(hairCap);

  // Overlapping soft hair locks & curls along crown and nape of neck
  const curlSpecs = [
    [0, 0.30, 0.06, 0.105, 1.0, 1.25, 0.9],
    [-0.12, 0.27, -0.04, 0.095, 1.0, 0.95, 1.0],
    [0.12, 0.27, -0.04, 0.095, 1.0, 0.95, 1.0],
    [0, 0.22, -0.18, 0.11, 1.2, 0.95, 0.95],
    [-0.17, 0.15, -0.20, 0.10, 1.0, 1.0, 0.95],
    [0.17, 0.15, -0.20, 0.10, 1.0, 1.0, 0.95],
    [0, 0.04, -0.27, 0.11, 1.35, 0.9, 0.8],
    [-0.16, -0.02, -0.24, 0.09, 1.05, 0.9, 0.85],
    [0.16, -0.02, -0.24, 0.09, 1.05, 0.9, 0.85],
    [0.05, 0.24, 0.18, 0.075, 1.2, 0.75, 0.85], // cute front tuft
    [-0.08, 0.22, 0.19, 0.065, 1.1, 0.75, 0.8]
  ];
  for (const [cx, cy, cz, r, sx, sy, sz] of curlSpecs) {
    const curl = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), hairMat);
    curl.position.set(cx, cy, cz);
    curl.scale.set(sx, sy, sz);
    curl.castShadow = true;
    headGroup.add(curl);
  }

  // ---- EXPRESSIVE PIXAR FACE ----
  const scleraMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.08, clearcoat: 1.0 });
  const irisMat = new THREE.MeshPhysicalMaterial({ color: eyeColor, roughness: 0.12, clearcoat: 0.9 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0b0b12 });
  const catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const eyelids = [];

  for (const s of [-1, 1]) {
    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(s * 0.115, 0.02, 0.265);
    headGroup.add(eyeGrp);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 14), scleraMat);
    sclera.scale.set(1.0, 1.08, 0.72);
    eyeGrp.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.047, 14, 12), irisMat);
    iris.position.set(0, -0.002, 0.036);
    iris.scale.set(1.0, 1.05, 0.55);
    eyeGrp.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), pupilMat);
    pupil.position.set(0, -0.002, 0.055);
    eyeGrp.add(pupil);

    const catch1 = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), catchMat);
    catch1.position.set(0.016, 0.018, 0.066);
    eyeGrp.add(catch1);

    const catch2 = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 8), catchMat);
    catch2.position.set(-0.014, -0.014, 0.065);
    eyeGrp.add(catch2);

    const lid = new THREE.Mesh(
      new THREE.SphereGeometry(0.072, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      skinMat
    );
    lid.position.set(0, 0.012, 0.005);
    lid.rotation.x = -0.68;
    eyeGrp.add(lid);
    eyelids.push(lid);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.068, 6, 10), hairMat);
    brow.position.set(s * 0.118, 0.118, 0.275);
    brow.rotation.z = Math.PI / 2 - s * 0.14;
    headGroup.add(brow);
  }

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), skinMat);
  nose.position.set(0, -0.042, 0.305);
  nose.scale.set(1.18, 0.85, 0.92);
  headGroup.add(nose);

  const blushMat = new THREE.MeshStandardMaterial({
    color: 0xff8ea3,
    roughness: 0.72,
    transparent: true,
    opacity: 0.42
  });
  for (const s of [-1, 1]) {
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.066, 12, 10), blushMat);
    blush.position.set(s * 0.19, -0.075, 0.245);
    blush.scale.set(1.15, 0.72, 0.42);
    headGroup.add(blush);
  }

  const happySmile = new THREE.Mesh(
    new THREE.TorusGeometry(0.056, 0.012, 8, 16, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xc84b5c, roughness: 0.42 })
  );
  happySmile.position.set(0, -0.105, 0.285);
  happySmile.rotation.z = Math.PI;
  headGroup.add(happySmile);

  const cryMouthGroup = new THREE.Group();
  cryMouthGroup.position.set(0, -0.125, 0.278);
  cryMouthGroup.visible = false;
  headGroup.add(cryMouthGroup);
  const cryOpen = new THREE.Mesh(
    new THREE.SphereGeometry(0.062, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0x5c1824, roughness: 0.5 })
  );
  cryOpen.scale.set(1.15, 1.25, 0.55);
  cryMouthGroup.add(cryOpen);
  const tongue = new THREE.Mesh(
    new THREE.SphereGeometry(0.036, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xff6b81, roughness: 0.35 })
  );
  tongue.position.set(0, -0.03, 0.02);
  tongue.scale.set(1.0, 0.55, 0.7);
  cryMouthGroup.add(tongue);

  // Sparkling animated tear streams when crying
  const tearMat = new THREE.MeshPhysicalMaterial({
    color: 0x80e5ff,
    emissive: 0x2499cc,
    emissiveIntensity: 0.45,
    roughness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.88
  });
  const tears = [];
  for (const s of [-1, 1]) {
    const tDrop = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), tearMat);
    tDrop.scale.set(0.72, 1.4, 0.72);
    tDrop.position.set(s * 0.14, -0.04, 0.305);
    tDrop.visible = false;
    headGroup.add(tDrop);
    tears.push(tDrop);
  }

  // ---- ARTICULATED 2-SEGMENT ARMS & LEGS WITH TODDLER SNEAKERS ----
  function makeArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.28, 0.14, 0.02);
    const sleeve = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), onesieMat);
    shoulder.add(sleeve);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.13, 8, 12), skinMat);
    upper.position.y = -0.10;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.18;
    shoulder.add(elbow);

    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.060, 0.12, 8, 12), skinMat);
    fore.position.y = -0.08;
    fore.castShadow = true;
    elbow.add(fore);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), skinMat);
    hand.position.y = -0.17;
    hand.scale.set(1.05, 0.9, 1.15);
    elbow.add(hand);

    torsoGroup.add(shoulder);
    return { shoulder, elbow };
  }

  function makeLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.155, -0.22, 0.0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.086, 0.13, 8, 14), skinMat);
    thigh.position.y = -0.10;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.19;
    hip.add(knee);

    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.070, 0.12, 8, 12), skinMat);
    calf.position.y = -0.09;
    calf.castShadow = true;
    knee.add(calf);

    // Cute toddler sneaker (colored upper + white rubber sole + toe cap)
    const shoe = new THREE.Group();
    shoe.position.set(0, -0.19, 0.055);
    const upperShoe = new THREE.Mesh(new RoundedBoxGeometry(0.135, 0.09, 0.21, 3, 0.03), sneakerMat);
    upperShoe.castShadow = true;
    shoe.add(upperShoe);
    const sole = new THREE.Mesh(new RoundedBoxGeometry(0.145, 0.035, 0.225, 2, 0.012), soleMat);
    sole.position.y = -0.042;
    shoe.add(sole);
    const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), soleMat);
    toeCap.position.set(0, -0.01, 0.085);
    toeCap.scale.set(1.0, 0.72, 0.75);
    shoe.add(toeCap);
    knee.add(shoe);

    torsoGroup.add(hip);
    return { hip, knee };
  }

  const armL = makeArm(-1);
  const armR = makeArm(1);
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // ---- POWER-UP VEHICLES (TIERS 1-5) ----
  const vehicleGroup = new THREE.Group();
  root.add(vehicleGroup);

  const woodMat = new THREE.MeshPhysicalMaterial({ color: 0xdfb17b, roughness: 0.48, clearcoat: 0.2 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf5, roughness: 0.14, metalness: 0.94 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x22252c, roughness: 0.85 });

  // Tier 1: Push Walker (wooden Montessori abacus walker)
  const walker = new THREE.Group();
  const wBody = new THREE.Mesh(new RoundedBoxGeometry(0.95, 0.44, 0.56, 3, 0.06), new THREE.MeshPhysicalMaterial({ color: 0x4ea8f5, roughness: 0.26, clearcoat: 0.65 }));
  wBody.position.set(0, 0.42, 0.48);
  wBody.castShadow = true;
  walker.add(wBody);
  const wBar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.98, 12), woodMat);
  wBar.rotation.z = Math.PI / 2;
  wBar.position.set(0, 0.86, 0.26);
  walker.add(wBar);
  for (const s of [-0.42, 0.42]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.54, 10), woodMat);
    post.position.set(s, 0.62, 0.34);
    post.rotation.x = -0.35;
    walker.add(post);
    for (const wz of [0.28, 0.68]) {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 18), rubberMat);
      wh.rotation.z = Math.PI / 2;
      wh.position.set(s * 1.15, 0.15, wz);
      walker.add(wh);
    }
  }
  const beadCols = [0xff5e7e, 0xffca3a, 0x38d39f, 0xa855f7, 0xff8c42];
  for (let bi = 0; bi < 5; bi++) {
    const bead = new THREE.Mesh(
      new THREE.SphereGeometry(0.056, 12, 10),
      new THREE.MeshPhysicalMaterial({ color: beadCols[bi], roughness: 0.22, clearcoat: 0.7 })
    );
    bead.position.set(-0.28 + bi * 0.14, 0.68, 0.50);
    walker.add(bead);
  }
  walker.visible = false;
  vehicleGroup.add(walker);

  // Tier 2: Tricycle
  const trike = new THREE.Group();
  const trikeRed = new THREE.MeshPhysicalMaterial({ color: 0xe63946, roughness: 0.2, clearcoat: 0.85 });
  const tFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 1.05, 12), trikeRed);
  tFrame.rotation.x = Math.PI / 2;
  tFrame.position.set(0, 0.36, 0.06);
  trike.add(tFrame);
  const tFork = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.64, 10), chromeMat);
  tFork.position.set(0, 0.56, 0.56);
  tFork.rotation.x = -0.25;
  trike.add(tFork);
  const tHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.76, 10), chromeMat);
  tHandle.rotation.z = Math.PI / 2;
  tHandle.position.set(0, 0.84, 0.48);
  trike.add(tHandle);
  const frontWh = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.056, 12, 24), rubberMat);
  frontWh.rotation.y = Math.PI / 2;
  frontWh.position.set(0, 0.28, 0.62);
  trike.add(frontWh);
  for (const s of [-0.42, 0.42]) {
    const rw = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.05, 10, 20), rubberMat);
    rw.rotation.y = Math.PI / 2;
    rw.position.set(s, 0.23, -0.34);
    trike.add(rw);
  }
  trike.visible = false;
  vehicleGroup.add(trike);

  // Tier 3: Balance Bike
  const bike = new THREE.Group();
  const bikeTeal = new THREE.MeshPhysicalMaterial({ color: 0x22c58b, roughness: 0.2, clearcoat: 0.8 });
  const bTube = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.14, 1.04, 3, 0.04), bikeTeal);
  bTube.position.set(0, 0.40, 0.04);
  bike.add(bTube);
  const bBar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.74, 10), chromeMat);
  bBar.rotation.z = Math.PI / 2;
  bBar.position.set(0, 0.84, 0.45);
  bike.add(bBar);
  for (const bz of [-0.45, 0.56]) {
    const wh = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.052, 12, 24), rubberMat);
    wh.rotation.y = Math.PI / 2;
    wh.position.set(0, 0.28, bz);
    bike.add(wh);
  }
  bike.visible = false;
  vehicleGroup.add(bike);

  // Tier 4: Pedal Toy Car (Real Khronos CC0 ToyCar.glb + bumper shield!)
  const car = new THREE.Group();
  const carVisualHolder = new THREE.Group();
  car.add(carVisualHolder);

  // Fallback procedural car until GLB attaches
  const fallbackCar = new THREE.Mesh(
    new RoundedBoxGeometry(1.18, 0.46, 1.65, 4, 0.12),
    new THREE.MeshPhysicalMaterial({ color: 0xffc633, roughness: 0.18, clearcoat: 1.0 })
  );
  fallbackCar.position.set(0, 0.36, 0.05);
  carVisualHolder.add(fallbackCar);

  function attachToyCarGLB() {
    const glb = cloneModelScaled('toycar', 0.72);
    if (glb) {
      carVisualHolder.clear();
      glb.rotation.y = 0;
      glb.position.set(0, 0.02, 0.12);
      carVisualHolder.add(glb);
    }
  }
  loadModel('toycar').then(attachToyCarGLB);

  const shieldMat = new THREE.MeshPhysicalMaterial({
    color: 0x56d8ff,
    emissive: 0x2288ff,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.24,
    roughness: 0.08,
    transmission: 0.4
  });
  const shieldBubble = new THREE.Mesh(new THREE.SphereGeometry(1.15, 22, 16), shieldMat);
  shieldBubble.position.set(0, 0.68, 0.05);
  shieldBubble.visible = false;
  car.add(shieldBubble);
  car.visible = false;
  vehicleGroup.add(car);

  // Tier 5: Rocket Stroller (sleek metallic chassis + twin plasma thrusters!)
  const rocket = new THREE.Group();
  const rPurple = new THREE.MeshPhysicalMaterial({ color: 0x8b46e5, roughness: 0.16, metalness: 0.35, clearcoat: 1.0 });
  const rChassis = new THREE.Mesh(new RoundedBoxGeometry(1.16, 0.46, 1.54, 4, 0.12), rPurple);
  rChassis.position.set(0, 0.42, 0.02);
  rChassis.castShadow = true;
  rocket.add(rChassis);
  const flames = [];
  for (const s of [-0.42, 0.42]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.88, 16), chromeMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(s, 0.48, -0.56);
    rocket.add(pod);
    const fin = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.34, 0.44, 2, 0.015), new THREE.MeshStandardMaterial({ color: 0xffca3a, metalness: 0.6, roughness: 0.25 }));
    fin.position.set(s * 1.38, 0.52, -0.68);
    fin.rotation.z = s * 0.35;
    rocket.add(fin);
    const fl = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.95, 14),
      new THREE.MeshBasicMaterial({ color: 0xff9e2c, transparent: true, opacity: 0.92 })
    );
    fl.rotation.x = -Math.PI / 2;
    fl.position.set(s, 0.48, -1.36);
    rocket.add(fl);
    flames.push(fl);
  }
  rocket.visible = false;
  vehicleGroup.add(rocket);

  const vehicles = [null, walker, trike, bike, car, rocket];

  function setTierVisual(tier, hasShield = false) {
    for (let i = 1; i < vehicles.length; i++) {
      if (vehicles[i]) vehicles[i].visible = i === tier;
    }
    shieldBubble.visible = tier === 4 && hasShield;
  }

  function updateAnim(t, speed, tier, isCrying, isHugging, turboActive, jumpY = 0) {
    const stride = t * (4.2 + speed * 0.55);

    // Subtle eye blinking
    const blinkCycle = (t * 0.45 + (isPlayer ? 0 : 1.7)) % 3.6;
    const isBlink = blinkCycle > 3.48;
    for (const lid of eyelids) {
      lid.rotation.x = isCrying ? -0.18 : isBlink ? 0.12 : -0.68;
    }

    // Contact shadow softens as baby jumps
    const shScale = Math.max(0.45, 1.0 - jumpY * 0.26);
    contactShadow.scale.setScalar(shScale);
    contactShadow.material.opacity = Math.max(0.18, 0.74 - jumpY * 0.24);

    if (isHugging) {
      bodyRig.position.y = 0.08 + Math.abs(Math.sin(t * 3.8)) * 0.05;
      torsoGroup.rotation.set(0.18, Math.sin(t * 2.2) * 0.08, 0);
      headGroup.rotation.set(-0.22, 0, Math.sin(t * 2.4) * 0.12);
      armL.shoulder.rotation.set(-1.35, 0, 0.35);
      armR.shoulder.rotation.set(-1.35, 0, -0.35);
      armL.elbow.rotation.set(-0.45, 0, 0);
      armR.elbow.rotation.set(-0.45, 0, 0);
      legL.hip.rotation.set(0, 0, 0);
      legR.hip.rotation.set(0, 0, 0);
      legL.knee.rotation.set(0, 0, 0);
      legR.knee.rotation.set(0, 0, 0);
      happySmile.visible = true;
      cryMouthGroup.visible = false;
      for (const td of tears) td.visible = false;
      return;
    }

    if (isCrying) {
      bodyRig.position.y = -0.14;
      torsoGroup.rotation.set(-0.14, 0, Math.sin(t * 14) * 0.06);
      headGroup.rotation.set(-0.26 + Math.sin(t * 16) * 0.08, Math.sin(t * 9) * 0.16, 0);
      armL.shoulder.rotation.set(-1.6 + Math.sin(t * 14) * 0.25, 0, 0.55);
      armR.shoulder.rotation.set(-1.6 - Math.sin(t * 14) * 0.25, 0, -0.55);
      armL.elbow.rotation.set(-0.85, 0, 0);
      armR.elbow.rotation.set(-0.85, 0, 0);
      legL.hip.rotation.set(-1.3, 0, -0.32);
      legR.hip.rotation.set(-1.3, 0, 0.32);
      legL.knee.rotation.set(0.35, 0, 0);
      legR.knee.rotation.set(0.35, 0, 0);
      happySmile.visible = false;
      cryMouthGroup.visible = true;
      for (let i = 0; i < tears.length; i++) {
        tears[i].visible = true;
        tears[i].position.y = -0.02 - ((t * 1.45 + i * 0.5) % 0.28);
      }
      return;
    }

    happySmile.visible = true;
    cryMouthGroup.visible = false;
    for (const td of tears) td.visible = false;

    if (tier === 0) {
      // True 4-limbed diagonal Pixar crawl cycle!
      bodyRig.position.y = -0.08 + Math.abs(Math.sin(stride)) * 0.045;
      torsoGroup.rotation.set(1.06, Math.sin(stride) * 0.12, Math.sin(stride) * 0.08);
      headGroup.rotation.set(-0.82 + Math.sin(stride * 2) * 0.05, 0, 0);

      const sL = Math.sin(stride);
      const sR = Math.sin(stride + Math.PI);
      armL.shoulder.rotation.set(-1.15 + sL * 0.55, 0, 0.12);
      armR.shoulder.rotation.set(-1.15 + sR * 0.55, 0, -0.12);
      armL.elbow.rotation.set(-0.25 - Math.max(0, sL) * 0.35, 0, 0);
      armR.elbow.rotation.set(-0.25 - Math.max(0, sR) * 0.35, 0, 0);

      // Diagonal legs (right knee advances with left arm)
      legL.hip.rotation.set(-0.85 + sR * 0.62, 0, -0.14);
      legR.hip.rotation.set(-0.85 + sL * 0.62, 0, 0.14);
      legL.knee.rotation.set(1.25 + Math.max(0, -sR) * 0.4, 0, 0);
      legR.knee.rotation.set(1.25 + Math.max(0, -sL) * 0.4, 0, 0);
    } else if (tier === 1) {
      bodyRig.position.y = 0.04 + Math.abs(Math.sin(stride)) * 0.07;
      torsoGroup.rotation.set(0.18, 0, Math.sin(stride) * 0.07);
      headGroup.rotation.set(-0.1, 0, 0);
      armL.shoulder.rotation.set(-1.12, 0, 0.14);
      armR.shoulder.rotation.set(-1.12, 0, -0.14);
      armL.elbow.rotation.set(-0.2, 0, 0);
      armR.elbow.rotation.set(-0.2, 0, 0);
      legL.hip.rotation.set(Math.sin(stride) * 0.55, 0, 0);
      legR.hip.rotation.set(-Math.sin(stride) * 0.55, 0, 0);
      legL.knee.rotation.set(Math.max(0, -Math.sin(stride)) * 0.65, 0, 0);
      legR.knee.rotation.set(Math.max(0, Math.sin(stride)) * 0.65, 0, 0);
    } else {
      const seatY = tier === 4 || tier === 5 ? 0.36 : 0.28;
      bodyRig.position.y = seatY + Math.sin(t * 9) * 0.02;
      torsoGroup.rotation.set(0.12, 0, 0);
      headGroup.rotation.set(-0.08, Math.sin(t * 2.5) * 0.05, 0);
      armL.shoulder.rotation.set(-1.02, 0, 0.24);
      armR.shoulder.rotation.set(-1.02, 0, -0.24);
      armL.elbow.rotation.set(-0.25, 0, 0);
      armR.elbow.rotation.set(-0.25, 0, 0);
      legL.hip.rotation.set(-0.95 + Math.sin(stride) * 0.35, 0, -0.18);
      legR.hip.rotation.set(-0.95 - Math.sin(stride) * 0.35, 0, 0.18);
      legL.knee.rotation.set(0.85, 0, 0);
      legR.knee.rotation.set(0.85, 0, 0);
    }

    if (tier === 5) {
      for (const fl of flames) {
        const sc = turboActive ? 1.45 + Math.sin(t * 36) * 0.35 : 0.72 + Math.sin(t * 20) * 0.18;
        fl.scale.set(1, sc, 1);
      }
    }
  }

  return { root, setTierVisual, updateAnim };
}

/**
 * Original chaser: THE CRUMBLE BEAST — 3-shell fuzzy cookie-dough monster with
 * protruding chocolate chips, expressive brows, glossy googly eyes & chattering jaw.
 */
export function createCrumbleBeast() {
  const root = new THREE.Group();
  root.name = 'crumble_beast';

  const contactShadow = makeContactShadow(2.4);
  root.add(contactShadow);

  const plush = getPlushSet(3, 3);
  const doughMat = new THREE.MeshPhysicalMaterial({
    color: 0xc27b3c,
    map: plush.map,
    normalMap: plush.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: plush.roughnessMap,
    roughness: 0.94,
    sheen: 0.75,
    sheenRoughness: 0.75,
    sheenColor: new THREE.Color(0xf2bd80)
  });

  const chipMat = new THREE.MeshPhysicalMaterial({
    color: 0x261209,
    roughness: 0.28,
    clearcoat: 0.55
  });

  const body = new THREE.Group();
  body.position.y = 1.78;
  root.add(body);

  const core = new THREE.Mesh(new THREE.SphereGeometry(1.56, 30, 22), doughMat);
  core.scale.set(1.12, 1.02, 0.96);
  core.castShadow = true;
  core.receiveShadow = true;
  body.add(core);

  // 3 concentric alpha-dithered fur shells for plush fuzzy silhouette
  const shellConfigs = [
    { scale: 1.045, density: 0.58, color: 0xcf8745, seed: 11 },
    { scale: 1.09, density: 0.42, color: 0xda9452, seed: 23 },
    { scale: 1.135, density: 0.28, color: 0xe6a564, seed: 37 }
  ];
  for (const sc of shellConfigs) {
    const fMat = new THREE.MeshStandardMaterial({
      color: sc.color,
      alphaMap: makeFurShellAlpha(sc.density, sc.seed),
      alphaTest: 0.35,
      roughness: 0.96,
      side: THREE.DoubleSide
    });
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1.56, 26, 18), fMat);
    shell.scale.set(1.12 * sc.scale, 1.02 * sc.scale, 0.96 * sc.scale);
    body.add(shell);
  }

  for (let i = 0; i < 34; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / 34);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const chip = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14 + (i % 3) * 0.045, 0), chipMat);
    chip.position.set(
      Math.sin(phi) * Math.cos(theta) * 1.72,
      Math.cos(phi) * 1.56,
      Math.sin(phi) * Math.sin(theta) * 1.50
    );
    chip.rotation.set(i, i * 1.3, i * 0.7);
    body.add(chip);
  }

  const eyeWhite = new THREE.MeshPhysicalMaterial({ color: 0xfffef8, roughness: 0.08, clearcoat: 1.0 });
  const eyePupil = new THREE.MeshBasicMaterial({ color: 0x100805 });
  const catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const browMat = new THREE.MeshStandardMaterial({ color: 0x5c3014, roughness: 0.85 });
  const pupils = [];

  for (const s of [-1, 1]) {
    const ew = new THREE.Mesh(new THREE.SphereGeometry(0.38, 20, 16), eyeWhite);
    ew.position.set(s * 0.52, 0.58, 1.24);
    body.add(ew);

    const ep = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), eyePupil);
    ep.position.set(s * 0.52 + s * 0.05, 0.56, 1.57);
    body.add(ep);
    pupils.push(ep);

    const c1 = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), catchMat);
    c1.position.set(s * 0.52 + 0.08, 0.68, 1.62);
    body.add(c1);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.44, 6, 10), browMat);
    brow.position.set(s * 0.52, 1.02, 1.32);
    brow.rotation.z = Math.PI / 2 - s * 0.34;
    body.add(brow);
  }

  const jaw = new THREE.Group();
  jaw.position.set(0, -0.30, 1.12);
  const mouthCavity = new THREE.Mesh(
    new THREE.SphereGeometry(0.68, 18, 12),
    new THREE.MeshStandardMaterial({ color: 0x260808, roughness: 0.85 })
  );
  mouthCavity.scale.set(1.32, 0.62, 0.52);
  jaw.add(mouthCavity);
  const toothMat = new THREE.MeshStandardMaterial({ color: 0xf7e7c8, roughness: 0.55 });
  for (let ti = -3; ti <= 3; ti++) {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.19, 6), toothMat);
    tooth.position.set(ti * 0.19, 0.20, 0.26);
    tooth.rotation.x = Math.PI;
    jaw.add(tooth);
  }
  body.add(jaw);

  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.12, 10, 16), doughMat);
  armL.position.set(-1.72, 0.05, 0.52);
  armL.rotation.set(0.7, 0, 0.42);
  armL.castShadow = true;
  body.add(armL);

  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.12, 10, 16), doughMat);
  armR.position.set(1.72, 0.05, 0.52);
  armR.rotation.set(0.7, 0, -0.42);
  armR.castShadow = true;
  body.add(armR);

  function updateAnim(t) {
    body.position.y = 1.78 + Math.abs(Math.sin(t * 6.5)) * 0.34;
    body.rotation.z = Math.sin(t * 6.5) * 0.09;
    jaw.rotation.x = 0.08 + Math.abs(Math.sin(t * 10.5)) * 0.38;
    armL.rotation.x = 0.72 + Math.sin(t * 8.5) * 0.46;
    armR.rotation.x = 0.72 - Math.sin(t * 8.5) * 0.46;
    pupils[0].position.x = -0.50 + Math.sin(t * 5) * 0.08;
    pupils[1].position.x = 0.50 + Math.cos(t * 5.6) * 0.08;
  }

  return { root, updateAnim };
}

/**
 * REAL RIGGED HUMANOID MOTHER (Michelle.glb from Three.js / Mixamo)!
 * Poses her actual 65-bone skeleton into a warm kneeling welcome and tender embrace.
 * Zero cone-and-sphere geometry, zero yellow torus halo!
 */
export function createMother() {
  const root = new THREE.Group();
  root.name = 'mother';

  const contactShadow = makeContactShadow(1.45);
  root.add(contactShadow);

  const holder = new THREE.Group();
  root.add(holder);

  const bones = {};
  const restRot = {};
  let rigLoaded = false;
  let modelRef = null;
  let baseModelY = 0;

  function attachMotherGLB() {
    const cloned = cloneSkinnedModel('mother');
    if (!cloned) return;
    holder.clear();
    const model = cloned.scene;

    // Apply TPose clip frame 0 if present so bones start in clean upright T-pose
    const tpose = cloned.animations.find((a) => /tpose/i.test(a.name));
    if (tpose) {
      const mixer = new THREE.AnimationMixer(model);
      const act = mixer.clipAction(tpose);
      act.play();
      mixer.update(0.01);
      mixer.stopAllAction();
    }

    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const h = box.max.y - box.min.y;
    const scale = h > 0.01 ? 2.85 / h : 1.6;
    model.scale.setScalar(scale);
    baseModelY = -box.min.y * scale;
    model.position.set(0, baseModelY, 0);
    // Face toward approaching baby (-Z)
    model.rotation.y = Math.PI;

    model.traverse((obj) => {
      if (obj.isBone) {
        const short = obj.name.replace(/^mixamorig:?/i, '');
        bones[short] = obj;
        restRot[short] = obj.rotation.clone();
      }
      if (obj.isMesh && obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if ('envMapIntensity' in m) m.envMapIntensity = 1.25;
          m.needsUpdate = true;
        }
      }
    });

    modelRef = model;
    holder.add(model);
    rigLoaded = true;
  }

  attachMotherGLB();
  if (!rigLoaded) {
    loadModel('mother').then(attachMotherGLB);
  }

  function addRot(name, dx, dy, dz) {
    const b = bones[name];
    const r = restRot[name];
    if (!b || !r) return;
    b.rotation.set(r.x + dx, r.y + dy, r.z + dz);
  }

  function updateAnim(t, hugging = false) {
    if (!rigLoaded || !modelRef) return;

    const sway = Math.sin(t * 2.2) * 0.04;
    // Keep feet planted cleanly on the rug; slight gentle crouch via spine lean
    modelRef.position.y = baseModelY - (hugging ? 0.18 : 0.0);

    // Gentle forward lean toward the baby
    addRot('Spine', hugging ? 0.36 : 0.16, 0, sway);
    addRot('Spine1', hugging ? 0.24 : 0.10, 0, sway * 0.5);
    addRot('Neck', hugging ? 0.18 : 0.10, 0, 0);
    addRot('Head', hugging ? 0.22 : 0.12, Math.sin(t * 1.6) * 0.08, sway);

    // Slight knee bend when hugging
    addRot('LeftUpLeg', hugging ? -0.35 : -0.06, 0, 0);
    addRot('LeftLeg', hugging ? 0.58 : 0.12, 0, 0);
    addRot('RightUpLeg', hugging ? -0.35 : -0.06, 0, 0);
    addRot('RightLeg', hugging ? 0.58 : 0.12, 0, 0);

    // Natural arms lowered from T-pose into warm open welcome / embrace
    if (hugging) {
      addRot('LeftArm', 0.85, 0.25, 0.82);
      addRot('LeftForeArm', 0.15, 0.0, 0.72);
      addRot('RightArm', 0.85, -0.25, -0.82);
      addRot('RightForeArm', 0.15, 0.0, -0.72);
    } else {
      addRot('LeftArm', 0.45 + Math.sin(t * 2.4) * 0.08, 0.1, 0.75);
      addRot('LeftForeArm', 0.1, 0, 0.35);
      addRot('RightArm', 0.45 + Math.sin(t * 2.4) * 0.08, -0.1, -0.75);
      addRot('RightForeArm', 0.1, 0, -0.35);
    }
  }

  return { root, updateAnim };
}
