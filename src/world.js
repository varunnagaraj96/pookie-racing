import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { LANE_X } from './config.js';
import { SWITCHES } from './switches.js';
import {
  getFloorSet, getWallSet, getWallpaperSet, getRugSet, getGrassSet,
  getAlphabetBlockTex, getCoinFaceTex, makeCandySwirlTexture, makeBannerTexture, makeContactShadowTexture
} from './textures.js';
import { cloneModelScaled, loadModel } from './models.js';

function makeRNG(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

function makeVolumetricBeamMaterial(colorHex = 0xffe4b0) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: 0.24 }
    },
    vertexShader: [
      'varying vec2 vUv;',
      'void main() {',
      '  vUv = uv;',
      '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
      '}'
    ].join('\n'),
    fragmentShader: [
      'uniform vec3 uColor;',
      'uniform float uOpacity;',
      'varying vec2 vUv;',
      'void main() {',
      '  float edgeX = pow(max(0.0, sin(vUv.x * 3.14159265)), 1.8);',
      '  float fadeY = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.12, vUv.y);',
      '  gl_FragColor = vec4(uColor, edgeX * fadeY * uOpacity);',
      '}'
    ].join('\n'),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

function attachModel(parent, key, targetHeight, pos, rotY = 0, extraFn = null) {
  const holder = new THREE.Group();
  holder.position.set(pos[0], pos[1], pos[2]);
  holder.rotation.y = rotY;
  parent.add(holder);
  const tryPlace = () => {
    const m = cloneModelScaled(key, targetHeight);
    if (!m) return false;
    holder.clear();
    holder.add(m);
    if (extraFn) extraFn(m);
    return true;
  };
  if (!tryPlace()) loadModel(key).then(() => tryPlace());
  return holder;
}

export function buildRoomWorld(scene, room, seed = 1337) {
  const rand = makeRNG(seed + room.id * 997);
  const group = new THREE.Group();
  group.name = 'room_' + room.id;
  scene.add(group);

  const len = room.length;
  const finishZ = len - 24;
  const isOutdoor = room.id === 3;
  const WALL_X = 11.4;
  const CEIL_H = 12.2;

  // 1. Physical Sky + Fog
  const sky = new Sky();
  sky.scale.setScalar(4500);
  const su = sky.material.uniforms;
  su.turbidity.value = isOutdoor ? 3.2 : 5.5;
  su.rayleigh.value = isOutdoor ? 1.5 : 2.1;
  su.mieCoefficient.value = 0.005;
  su.mieDirectionalG.value = 0.82;
  const sunPhi = THREE.MathUtils.degToRad(isOutdoor ? 64 : room.id === 2 ? 78 : 68);
  const sunTheta = THREE.MathUtils.degToRad(-55);
  su.sunPosition.value.copy(new THREE.Vector3().setFromSphericalCoords(1, sunPhi, sunTheta));
  group.add(sky);

  const fog = new THREE.FogExp2(room.fogColor, isOutdoor ? 0.0024 : 0.0028);
  scene.fog = fog;
  scene.background = new THREE.Color(room.fogColor);

  // 2. Primary lighting is owned by game.js (avoid duplicate fill washout!)
  const sunLight = { castShadow: true };

  // 3. Real Photo-Scanned PBR Floor + Planar Reflector
  const floorSet = getFloorSet(room.floorType, len + 80);
  const floorGeo = new THREE.PlaneGeometry(isOutdoor ? 42 : WALL_X * 2 + 2, len + 80);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshPhysicalMaterial({
    map: floorSet.map,
    normalMap: floorSet.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: floorSet.roughnessMap,
    aoMap: floorSet.aoMap,
    aoMapIntensity: 0.72,
    roughness: room.reflective ? 0.22 : room.floorType === 'oak' ? 0.42 : 0.65,
    metalness: 0.03,
    clearcoat: room.reflective ? 0.82 : room.floorType === 'oak' ? 0.32 : 0.0,
    clearcoatRoughness: room.reflective ? 0.12 : 0.28,
    transparent: room.reflective,
    opacity: room.id === 4 ? 0.88 : room.reflective ? 0.76 : 1.0,
    emissive: room.id === 4 ? new THREE.Color(0x3a2e45) : new THREE.Color(0x000000),
    emissiveIntensity: room.id === 4 ? 0.35 : 0.0
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.set(0, 0.004, (len + 40) / 2 - 20);
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  let reflector = null;
  if (room.reflective) {
    const reflGeo = new THREE.PlaneGeometry(WALL_X * 2, len + 80);
    reflGeo.rotateX(-Math.PI / 2);
    reflector = new Reflector(reflGeo, {
      clipBias: 0.004,
      textureWidth: 512,
      textureHeight: 512,
      color: room.id === 4 ? 0xd8d0e2 : 0xc8d2de
    });
    reflector.position.set(0, 0, (len + 40) / 2 - 20);
    group.add(reflector);
  }

  const laneGuideMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.5, transparent: true, opacity: 0.11
  });
  for (const lx of [-1.28, 1.28]) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.055, len + 16), laneGuideMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(lx, 0.012, len / 2);
    group.add(strip);
  }

  // 4. Textured Wallpapered Walls, Wainscoting, Archways & Volumetric Windows
  const volBeams = [];
  const warmLights = [];

  if (!isOutdoor) {
    const wpSet = room.id === 1 ? getWallSet(len + 80) : getWallpaperSet(len + 80);
    const brightWallColors = [0xf7e6cf, 0xe8f1f8, 0xf2dbc0, 0xdff2d8, 0xf8e3f2];
    const wallMat = new THREE.MeshStandardMaterial({
      color: brightWallColors[room.id] || 0xf5e5d0,
      map: wpSet.map,
      normalMap: wpSet.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: wpSet.roughnessMap,
      roughness: 0.82
    });
    const wainscotMat = new THREE.MeshStandardMaterial({ color: 0xf6efe4, roughness: 0.52, metalness: 0.02 });
    const trimWoodMat = new THREE.MeshStandardMaterial({ color: room.id === 1 ? 0xebeef2 : 0xe8dccb, roughness: 0.44 });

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

      const base = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.52, len + 80), trimWoodMat);
      base.position.set(side * (WALL_X - 0.11), 0.26, (len + 40) / 2 - 20);
      group.add(base);

      const crown = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, len + 80), trimWoodMat);
      crown.position.set(side * (WALL_X - 0.18), CEIL_H - 0.18, (len + 40) / 2 - 20);
      group.add(crown);
    }

    const ceil = new THREE.Mesh(
      new THREE.PlaneGeometry(WALL_X * 2 + 1, len + 80),
      new THREE.MeshStandardMaterial({ color: 0xf4ece0, roughness: 0.92 })
    );
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, CEIL_H, (len + 40) / 2 - 20);
    group.add(ceil);

    const beamMat = new THREE.MeshStandardMaterial({ color: 0x7b5233, roughness: 0.62 });
    const lampGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfff5d6, emissive: 0xffd27d, emissiveIntensity: 2.2, roughness: 0.2
    });
    for (let z = 8; z < len + 12; z += 22) {
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(WALL_X * 2, 0.44, 0.42), beamMat);
      rafter.position.set(0, CEIL_H - 0.22, z);
      group.add(rafter);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.9, 6), beamMat);
      cord.position.set(0, CEIL_H - 1.25, z);
      group.add(cord);
      const shade = new THREE.Mesh(
        new THREE.ConeGeometry(0.85, 0.56, 16, 1, true),
        new THREE.MeshStandardMaterial({ color: 0xf7e7cf, roughness: 0.45, side: THREE.DoubleSide })
      );
      shade.position.set(0, CEIL_H - 2.3, z);
      group.add(shade);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), lampGlowMat);
      bulb.position.set(0, CEIL_H - 2.48, z);
      group.add(bulb);
    }

    // Architectural Room Bay Archways (real doorways between room segments!)
    const archMat = new THREE.MeshStandardMaterial({ color: 0xf3eadc, roughness: 0.5 });
    for (let z = 72; z < finishZ - 28; z += 78) {
      const arch = new THREE.Group();
      arch.position.set(0, 0, z);
      for (const s of [-1, 1]) {
        const pier = new THREE.Mesh(new RoundedBoxGeometry(2.6, CEIL_H, 1.15, 3, 0.08), archMat);
        pier.position.set(s * (WALL_X - 1.3), CEIL_H / 2, 0);
        pier.castShadow = true;
        pier.receiveShadow = true;
        arch.add(pier);
        const cap = new THREE.Mesh(new RoundedBoxGeometry(2.9, 0.36, 1.35, 2, 0.06), trimWoodMat);
        cap.position.set(s * (WALL_X - 1.3), 8.2, 0);
        arch.add(cap);
      }
      const header = new THREE.Mesh(new RoundedBoxGeometry(WALL_X * 2, CEIL_H - 8.2, 1.15, 3, 0.08), archMat);
      header.position.set(0, 8.2 + (CEIL_H - 8.2) / 2, 0);
      header.castShadow = true;
      arch.add(header);
      group.add(arch);
    }

    // Left-Wall Sunlit Mullioned Windows + Feathered Volumetric God-Rays
    const winPaneMat = new THREE.MeshBasicMaterial({ color: 0xfff8e6 });
    const curtainMat = new THREE.MeshPhysicalMaterial({
      color: room.id === 1 ? 0xeaf4ff : 0xffe6d5,
      roughness: 0.85, sheen: 0.65, sheenColor: new THREE.Color(0xffffff), side: THREE.DoubleSide
    });
    const volMat = makeVolumetricBeamMaterial(room.id === 2 ? 0xffc680 : 0xffe8b8);

    for (let z = 12; z < len; z += 26) {
      const win = new THREE.Group();
      win.position.set(-WALL_X + 0.14, 6.2, z);
      win.rotation.y = Math.PI / 2;
      win.add(new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.4), winPaneMat));
      for (const mx of [-2.85, 0, 2.85]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 5.65, 0.22), trimWoodMat);
        bar.position.set(mx, 0, 0.08);
        win.add(bar);
      }
      for (const my of [-2.75, 0, 2.75]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.18, 0.22), trimWoodMat);
        bar.position.set(0, my, 0.08);
        win.add(bar);
      }
      for (const cx of [-3.3, 3.3]) {
        const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.56, 6.4, 12), curtainMat);
        drape.position.set(cx, -0.35, 0.24);
        win.add(drape);
      }
      group.add(win);

      const beam = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 16.5), volMat);
      beam.position.set(-WALL_X + 6.4, 3.8, z + 1.6);
      beam.rotation.z = -0.66;
      beam.rotation.y = 0.22;
      group.add(beam);
      volBeams.push(beam);

      const beam2 = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 16.0), volMat);
      beam2.position.set(-WALL_X + 6.2, 3.8, z + 1.8);
      beam2.rotation.z = -0.66;
      beam2.rotation.y = -0.38;
      group.add(beam2);
      volBeams.push(beam2);

      attachModel(group, 'frame', 2.4, [WALL_X - 0.18, 4.6, z + 8], -Math.PI / 2);
    }

    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(WALL_X * 2 + 2, CEIL_H), wallMat);
    backWall.position.set(0, CEIL_H / 2, finishZ + 22);
    backWall.rotation.y = Math.PI;
    group.add(backWall);

    const sanctWinGrp = new THREE.Group();
    sanctWinGrp.position.set(0, 6.2, finishZ + 21.75);
    sanctWinGrp.rotation.y = Math.PI;
    sanctWinGrp.add(new THREE.Mesh(new THREE.PlaneGeometry(8.2, 6.0), winPaneMat));
    for (const mx of [-4.15, -1.4, 1.4, 4.15]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.20, 6.2, 0.24), trimWoodMat);
      bar.position.set(mx, 0, 0.08);
      sanctWinGrp.add(bar);
    }
    for (const my of [-3.05, 0, 3.05]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.20, 0.24), trimWoodMat);
      bar.position.set(0, my, 0.08);
      sanctWinGrp.add(bar);
    }
    for (const cx of [-4.6, 4.6]) {
      const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 7.0, 12), curtainMat);
      drape.position.set(cx, -0.3, 0.26);
      sanctWinGrp.add(drape);
    }
    group.add(sanctWinGrp);
    // Cozy flanking furniture around Mother's Hug sanctuary!
    attachModel(group, 'plant', 4.6, [-7.2, 0, finishZ + 14.5], 0.4);
    attachModel(group, 'rockingchair', 4.8, [7.0, 0, finishZ + 13.0], -Math.PI * 0.72);
    attachModel(group, 'duck', 1.2, [-4.2, 0, finishZ + 8.5], 0.6);
    const sanctBeam = new THREE.Mesh(new THREE.PlaneGeometry(9.0, 14.0), volMat);
    sanctBeam.position.set(0, 4.2, finishZ + 11.5);
    sanctBeam.rotation.x = 0.52;
    group.add(sanctBeam);
    volBeams.push(sanctBeam);
  } else {
    // Sunny Backyard (Room 3)
    const grassSet = getGrassSet(len + 80);
    const grassMat = new THREE.MeshStandardMaterial({
      map: grassSet.map, normalMap: grassSet.normalMap, roughnessMap: grassSet.roughnessMap, roughness: 0.92
    });
    for (const s of [-1, 1]) {
      const lawn = new THREE.Mesh(new THREE.PlaneGeometry(24, len + 80), grassMat);
      lawn.rotation.x = -Math.PI / 2;
      lawn.position.set(s * 17.5, 0.025, (len + 40) / 2 - 20);
      lawn.receiveShadow = true;
      group.add(lawn);
    }
    const picketGeo = new RoundedBoxGeometry(0.18, 2.8, 0.34, 2, 0.04);
    const picketMat = new THREE.MeshStandardMaterial({ color: 0xfaf7f0, roughness: 0.62 });
    const picketCount = Math.floor((len + 40) / 1.0) * 2;
    const picketInst = new THREE.InstancedMesh(picketGeo, picketMat, picketCount);
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let z = -10; z < len + 25 && idx < picketCount - 1; z += 1.0) {
      for (const s of [-1, 1]) {
        dummy.position.set(s * 9.8, 1.4, z);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        picketInst.setMatrixAt(idx++, dummy.matrix);
      }
    }
    picketInst.instanceMatrix.needsUpdate = true;
    picketInst.castShadow = true;
    picketInst.receiveShadow = true;
    group.add(picketInst);
  }

  // 5. Floating Golden Dust Motes
  const moteCount = 260;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (rand() - 0.5) * (WALL_X * 1.6);
    motePos[i * 3 + 1] = 0.5 + rand() * 7.5;
    motePos[i * 3 + 2] = rand() * len;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const dustMotes = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({
      color: 0xfff0c4, size: 0.14, transparent: true, opacity: 0.58,
      depthWrite: false, blending: THREE.AdditiveBlending
    })
  );
  group.add(dustMotes);

  // 6a. Menu Hero Backdrop Props (visible behind starting line z = -4..-12!)
  if (!isOutdoor) {
    attachModel(group, 'sofa', 4.6, [-7.2, 0, -6.5], Math.PI * 0.35);
    attachModel(group, 'rockingchair', 5.2, [7.2, 0, -5.5], -Math.PI * 0.65);
    attachModel(group, 'plant', 4.4, [-8.4, 0, -13.5], 0.5);
    attachModel(group, 'shelf', 6.4, [8.6, 0, -13.0], -Math.PI / 2);
    attachModel(group, 'duck', 1.4, [4.6, 0, -3.5], -0.7);
    attachModel(group, 'elephant', 1.6, [-4.8, 0, -2.8], 0.8);
    attachModel(group, 'books', 1.5, [5.4, 0, -8.5], -0.4);
  }

  // 6. GIANT PHOTO-SCANNED FURNITURE (Asymmetric Toy Story / Micro Machines Scale!)
  for (let z = 14; z < finishZ - 16; z += 28) {
    const segIdx = Math.floor(z / 28);
    if (!isOutdoor && segIdx % 3 === 1) {
      const sideSign = segIdx % 2 === 0 ? 1 : -1;
      attachModel(group, 'table', 6.6, [sideSign * 5.6, 0, z], Math.PI / 2, (m) => {
        m.scale.x *= 1.15;
        m.scale.z *= 1.15;
      });
      attachModel(group, 'chair', 6.2, [-7.2, 0, z - 2.5], Math.PI * 0.42);
      attachModel(group, 'chair', 6.2, [7.4, 0, z + 2.8], -Math.PI * 0.58);
      continue;
    }
    if (room.id === 0) {
      if (segIdx % 2 === 0) {
        attachModel(group, 'rockingchair', 5.6, [7.6, 0, z], -Math.PI * 0.62);
        attachModel(group, 'plant', 4.6, [-8.2, 0, z + 6], rand() * 6);
        attachModel(group, 'books', 1.7, [-6.6, 0, z - 4], 0.35);
      } else {
        attachModel(group, 'sofa', 4.6, [-7.4, 0, z], Math.PI * 0.48);
        attachModel(group, 'shelf', 6.8, [8.4, 0, z + 4], -Math.PI / 2);
        attachModel(group, 'elephant', 2.2, [5.8, 0, z - 6], -0.8);
      }
    } else if (room.id === 1) {
      if (segIdx % 2 === 0) {
        attachModel(group, 'chair', 6.4, [7.0, 0, z], -Math.PI * 0.55);
        attachModel(group, 'wetfloor', 2.4, [-6.2, 0, z + 5], 0.4);
      } else {
        attachModel(group, 'chair', 6.4, [-7.2, 0, z], Math.PI * 0.48);
        attachModel(group, 'shelf', 6.6, [8.6, 0, z + 3], -Math.PI / 2);
        attachModel(group, 'plant', 4.4, [-8.4, 0, z - 5], 1.2);
      }
    } else if (room.id === 2) {
      if (segIdx % 2 === 0) {
        attachModel(group, 'sofa', 5.0, [7.2, 0, z], -Math.PI * 0.52);
        attachModel(group, 'plant', 5.2, [-8.4, 0, z + 6], 0.8);
        attachModel(group, 'books', 1.9, [-6.4, 0, z - 5], -0.4);
      } else {
        attachModel(group, 'sofa', 5.0, [-7.2, 0, z], Math.PI * 0.52);
        attachModel(group, 'rockingchair', 5.4, [7.6, 0, z + 3], -Math.PI * 0.65);
      }
    } else if (room.id === 3) {
      attachModel(group, 'gnome', 4.2, [segIdx % 2 === 0 ? 7.2 : -7.2, 0, z], segIdx % 2 === 0 ? -0.7 : 0.7);
      attachModel(group, 'plant', 5.2, [segIdx % 2 === 0 ? -7.6 : 7.6, 0, z + 7], rand() * 6);
    } else {
      attachModel(group, 'shelf', 7.2, [8.4, 0, z], -Math.PI / 2);
      attachModel(group, 'toycar', 2.8, [-7.2, 0, z + 3], Math.PI * 0.35);
      attachModel(group, 'duck', 2.6, [6.4, 0, z - 6], -0.6);
      attachModel(group, 'elephant', 2.4, [-6.2, 0, z - 7], 0.9);
    }
  }

  // 7. Woven Area Rugs as Terrain
  const rugSet = getRugSet(3, 5);
  const rugMat = new THREE.MeshPhysicalMaterial({
    map: rugSet.map, normalMap: rugSet.normalMap, normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: rugSet.roughnessMap, roughness: 0.92,
    sheen: 0.72, sheenRoughness: 0.75, sheenColor: new THREE.Color(0xfff1dc)
  });
  if (!isOutdoor && !room.reflective) {
    for (let z = 18; z < finishZ - 24; z += 44) {
      const rug = new THREE.Mesh(new RoundedBoxGeometry(7.8, 0.08, 12.5, 2, 0.03), rugMat);
      rug.position.set(z % 88 === 18 ? -0.5 : 0.5, 0.035, z);
      rug.receiveShadow = true;
      group.add(rug);
    }
  }

  // 8. Real Hard-Surface Hurdles, Candies, Embossed Coins, Gates & Zones
  const entities = { hazards: [], candies: [], coins: [], gates: [], zones: [] };

  const blockLetters = ['A', 'B', 'C', 'P', 'S', '1', '2'];
  const blockColors = ['#d94a4a', '#3b82f6', '#2aa876', '#e69926', '#9b5de5'];
  const blockMats = blockLetters.map((ch, idx) => {
    const tex = getAlphabetBlockTex(ch, blockColors[idx % blockColors.length]);
    return new THREE.MeshPhysicalMaterial({
      map: tex.map, bumpMap: tex.bumpMap, bumpScale: 0.035, roughness: 0.42, clearcoat: 0.25
    });
  });

  const coinFace = getCoinFaceTex();
  const coinRimMat = new THREE.MeshStandardMaterial({
    color: 0xf0b429, roughness: 0.18, metalness: 0.94, emissive: 0x6b4200, emissiveIntensity: 0.22
  });
  const coinFaceMat = new THREE.MeshStandardMaterial({
    map: coinFace.map, bumpMap: coinFace.bumpMap, bumpScale: 0.04,
    roughness: 0.16, metalness: 0.92, emissive: 0x5c3800, emissiveIntensity: 0.2
  });
  const coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.085, 24);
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

    if (kind === 'apples') {
      attachModel(g, 'apple', 0.95, [0, 0, 0], idx * 0.9);
    } else if (idx % 4 === 0) {
      attachModel(g, 'duck', 1.15, [0, 0, 0], -Math.PI * 0.35 + (idx % 3) * 0.3);
    } else if (idx % 4 === 1) {
      const b1 = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.76, 0.76, 3, 0.055), blockMats[idx % blockMats.length]);
      b1.position.set(-0.4, 0.38, 0); b1.rotation.y = 0.14; b1.castShadow = true; g.add(b1);
      const b2 = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.76, 0.76, 3, 0.055), blockMats[(idx + 2) % blockMats.length]);
      b2.position.set(0.4, 0.38, 0.05); b2.rotation.y = -0.18; b2.castShadow = true; g.add(b2);
      const b3 = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.68, 0.68, 3, 0.055), blockMats[(idx + 4) % blockMats.length]);
      b3.position.set(0.0, 1.10, 0.02); b3.rotation.y = 0.25; b3.castShadow = true; g.add(b3);
    } else if (idx % 4 === 2) {
      const woodM = new THREE.MeshStandardMaterial({ color: 0xd9a76a, roughness: 0.45 });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.60, 0.12, 20), woodM);
      base.position.y = 0.06; base.castShadow = true; g.add(base);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.05, 14), woodM);
      post.position.y = 0.56; g.add(post);
      const ringCols = [0xe63946, 0xff9f1c, 0xffd166, 0x2ec4b6, 0x4361ee];
      for (let ri = 0; ri < 5; ri++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.42 - ri * 0.055, 0.095, 12, 22),
          new THREE.MeshPhysicalMaterial({ color: ringCols[ri], roughness: 0.18, clearcoat: 0.9 })
        );
        ring.rotation.x = Math.PI / 2; ring.position.y = 0.20 + ri * 0.175; ring.castShadow = true; g.add(ring);
      }
    } else {
      attachModel(g, 'elephant', 1.15, [0, 0, 0], idx * 0.7);
    }
    return g;
  }

  const gateColors = [0x4ea8f5, 0xff5e7e, 0x2ed8a7, 0xffca3a, 0xa855f7];
  const gateStep = Math.max(46, Math.floor((finishZ - 42) / 6));
  let gateIndex = 0;
  for (let z = 36; z < finishZ - 26; z += gateStep) {
    const lane = Math.floor(rand() * 3);
    const col = gateColors[gateIndex % gateColors.length];
    const gate = new THREE.Group();
    gate.position.set(LANE_X[lane], 0, z);
    const archMat = new THREE.MeshPhysicalMaterial({
      color: col, emissive: col, emissiveIntensity: 0.65, roughness: 0.18, clearcoat: 0.9
    });
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.12, 14, 28, Math.PI), archMat);
    arch.position.y = 1.45; gate.add(arch);
    for (const s of [-1.15, 1.15]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.5, 12), archMat);
      post.position.set(s, 0.75, 0); gate.add(post);
    }
    const curtain = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 2.2),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.14, side: THREE.DoubleSide })
    );
    curtain.position.y = 1.25; gate.add(curtain);
    group.add(gate);
    entities.gates.push({ mesh: gate, z, lane, passed: false, collected: false });
    gateIndex++;
  }

  const candyTex = makeCandySwirlTexture('#ff4f86', '#ffffff');
  const candyTex2 = makeCandySwirlTexture('#2ed8a7', '#fff8e0');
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
        mesh, z, lane, baseX: LANE_X[lane], hit: false,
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
        new THREE.MeshPhysicalMaterial({ map: rand() > 0.5 ? candyTex : candyTex2, roughness: 0.14, clearcoat: 1.0 })
      );
      disc.rotation.x = Math.PI / 2; disc.position.y = 1.12; disc.castShadow = true; candy.add(disc);
      candy.position.set(LANE_X[lane], 0, z);
      group.add(candy);
      entities.candies.push({ mesh: candy, z, lane, taken: false });
    } else {
      for (let ci = 0; ci < 3; ci++) {
        const cz = z + ci * 2.2;
        const coin = new THREE.Mesh(coinGeo, [coinRimMat, coinFaceMat, coinFaceMat]);
        coin.position.set(LANE_X[lane], 0.72, cz);
        coin.castShadow = true;
        group.add(coin);
        entities.coins.push({ mesh: coin, z: cz, lane, taken: false, phase: ci * 0.7 });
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
        new THREE.MeshPhysicalMaterial({ color: 0xfffef8, roughness: 0.06, clearcoat: 1.0 })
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
        new THREE.MeshPhysicalMaterial({ color: 0x74d4ff, transparent: true, opacity: 0.55, roughness: 0.1 })
      );
      zoneMesh.rotation.x = Math.PI / 2;
      zoneMesh.position.set(LANE_X[lane], 0.1, z);
    } else {
      zoneMesh = new THREE.Mesh(new RoundedBoxGeometry(2.15, 0.06, 5.2, 2, 0.02), rugMat);
      zoneMesh.position.set(LANE_X[lane], 0.03, z);
      zoneMesh.receiveShadow = true;
    }
    group.add(zoneMesh);
    entities.zones.push({ mesh: zoneMesh, z, lane, kind });
  }

  // 9. Instanced Floor Clutter
  const clutterCount = 120;
  const clutterGeo = new RoundedBoxGeometry(0.36, 0.36, 0.36, 2, 0.045);
  const clutterMat = new THREE.MeshPhysicalMaterial({ roughness: 0.38, clearcoat: 0.35 });
  const clutterInst = new THREE.InstancedMesh(clutterGeo, clutterMat, clutterCount);
  const cDummy = new THREE.Object3D();
  const cCol = new THREE.Color();
  const cPal = [0xe63946, 0x4ea8f5, 0xffca3a, 0x2ec4b6, 0xa855f7, 0xff9f1c];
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

  // 10. Sunlit Finish Sanctuary (Mother's Hug!)
  const finishGroup = new THREE.Group();
  finishGroup.position.set(0, 0, finishZ);
  group.add(finishGroup);

  const bannerMat = new THREE.MeshStandardMaterial({
    map: makeBannerTexture("MOM'S HUG FINISH!", '#ff5e7e'), roughness: 0.35
  });
  const banner = new THREE.Mesh(new RoundedBoxGeometry(9.6, 1.35, 0.24, 2, 0.06), bannerMat);
  banner.position.set(0, 4.7, 0);
  finishGroup.add(banner);
  for (const s of [-4.6, 4.6]) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.16, 5.2, 12),
      new THREE.MeshStandardMaterial({ color: 0xf4c44e, metalness: 0.72, roughness: 0.22 })
    );
    pole.position.set(s, 2.6, 0);
    finishGroup.add(pole);
  }

  const hugRug = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.75, 0.12, 40), rugMat);
  hugRug.position.set(0, 0.06, 6.2);
  hugRug.receiveShadow = true;
  finishGroup.add(hugRug);

  const hugLight = new THREE.PointLight(0xffe6bd, 8.5, 22, 1.3);
  hugLight.position.set(1.8, 4.2, 2.2);
  finishGroup.add(hugLight);
  const hugFill = new THREE.PointLight(0xffd2a8, 4.0, 16, 1.4);
  hugFill.position.set(-2.5, 2.6, 4.0);
  finishGroup.add(hugFill);
  warmLights.push(hugLight);

  function syncSwitches() {
    sky.visible = SWITCHES.sky;
    sunLight.castShadow = SWITCHES.shadows;
    if (reflector) reflector.visible = SWITCHES.reflections;
    for (const b of volBeams) b.visible = SWITCHES.volumetric;
    dustMotes.visible = SWITCHES.volumetric;
    clutterInst.visible = SWITCHES.instancing;
  }
  syncSwitches();

  return {
    group, finishZ, entities, sunLight, dustMotes, volBeams, warmLights, syncSwitches,
    dispose: () => scene.remove(group)
  };
}
