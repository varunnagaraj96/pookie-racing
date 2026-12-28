import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { LANE_X, TRACK_WIDTH, TIERS } from './config.js';
import { getPolyHavenPBR, getContactShadowTexture, getVolumetricBeamTexture } from './textures.js';
import { createRng, SWITCHES } from './switches.js';

const geoRBox = new RoundedBoxGeometry(1, 1, 1, 4, 0.14);
const geoRBoxTight = new RoundedBoxGeometry(1, 1, 1, 3, 0.06);
const geoCyl = new THREE.CylinderGeometry(1, 1, 1, 18);
const geoSphere = new THREE.SphereGeometry(1, 20, 16);
const geoContact = new THREE.PlaneGeometry(1, 1);

export function buildRoomWorld(scene, room, seed = 1337) {
  const rng = createRng(seed + room.id * 97);
  const group = new THREE.Group();
  scene.add(group);

  const trackLen = room.length + 60;
  const wallX = TRACK_WIDTH * 0.5 + 2.7;

  // 1. REAL PHYSICAL SKY SHADER (visible through windows & across Backyard)
  const sky = new Sky();
  sky.scale.setScalar(450);
  const skyUniforms = sky.material.uniforms;
  skyUniforms['turbidity'].value = room.id === 2 ? 6.5 : 3.2;
  skyUniforms['rayleigh'].value = room.id === 2 ? 2.4 : 1.4;
  skyUniforms['mieCoefficient'].value = 0.005;
  skyUniforms['mieDirectionalG'].value = 0.82;
  const sunVec = new THREE.Vector3();
  const phi = THREE.MathUtils.degToRad(room.id === 2 ? 76 : 64);
  const theta = THREE.MathUtils.degToRad(-125);
  sunVec.setFromSphericalCoords(1, phi, theta);
  skyUniforms['sunPosition'].value.copy(sunVec);
  sky.visible = SWITCHES.sky;
  group.add(sky);

  // 2. REAL PHOTO-SCANNED POLY HAVEN PBR FLOOR + PLANAR REFLECTOR
  const floorTexName = room.floorType === 'marble' ? 'kitchen'
    : room.floorType === 'patio' ? 'patio'
    : room.floorType === 'terrazzo' ? 'terrazzo'
    : 'wood';
  const repX = room.floorType === 'patio' ? 4 : 3;
  const repY = Math.round(trackLen / 3.4);
  const floorPBR = getPolyHavenPBR(floorTexName, repX, repY);

  const floorMat = new THREE.MeshStandardMaterial({
    color: room.floorType === 'oak' && room.id === 0 ? 0xf5e6d8 : 0xffffff,
    map: SWITCHES.pbr ? floorPBR.map : null,
    normalMap: SWITCHES.pbr ? floorPBR.normalMap : null,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: SWITCHES.pbr ? floorPBR.roughnessMap : null,
    aoMap: SWITCHES.pbr ? floorPBR.aoMap : null,
    aoMapIntensity: 0.75,
    roughness: room.reflective ? 0.16 : 0.72,
    metalness: room.reflective ? 0.08 : 0.02,
    transparent: room.reflective,
    opacity: room.reflective && SWITCHES.reflections ? 0.68 : 1.0
  });

  const floorGeo = new THREE.PlaneGeometry(TRACK_WIDTH + 6.4, trackLen);
  floorGeo.setAttribute('uv2', floorGeo.attributes.uv);
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.rotation.x = -Math.PI * 0.5;
  floorMesh.position.set(0, 0, trackLen * 0.5 - 24);
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  let reflector = null;
  if (room.reflective) {
    const refGeo = new THREE.PlaneGeometry(TRACK_WIDTH + 5.6, trackLen);
    reflector = new Reflector(refGeo, {
      clipBias: 0.003,
      textureWidth: Math.floor(window.innerWidth * 0.5),
      textureHeight: Math.floor(window.innerHeight * 0.5),
      color: 0xaab6c4
    });
    reflector.rotation.x = -Math.PI * 0.5;
    reflector.position.set(0, -0.015, trackLen * 0.5 - 24);
    reflector.visible = SWITCHES.reflections;
    group.add(reflector);
  }

  // Subtle woven lane guide strips
  const laneMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: room.reflective ? 0.20 : 0.14
  });
  for (const lx of [-1.275, 1.275]) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.06, trackLen), laneMat);
    line.rotation.x = -Math.PI * 0.5;
    line.position.set(lx, 0.010, trackLen * 0.5 - 24);
    group.add(line);
  }

  // Shared architectural PBR materials
  const wallPBR = getPolyHavenPBR('wall', 18, 2);
  const plushPBR = getPolyHavenPBR('plush', 4, 4);
  const woodTrimMat = new THREE.MeshPhysicalMaterial({ color: 0xf6efe6, roughness: 0.35, clearcoat: 0.25 });
  const warmWoodMat = new THREE.MeshPhysicalMaterial({ color: 0xb07241, roughness: 0.42, clearcoat: 0.3 });
  const brassMat = new THREE.MeshPhysicalMaterial({ color: 0xe6b85c, roughness: 0.22, metalness: 0.88, clearcoat: 0.5 });

  const wallMat = new THREE.MeshStandardMaterial({
    color: room.wallColor,
    map: SWITCHES.pbr ? wallPBR.map : null,
    normalMap: SWITCHES.pbr ? wallPBR.normalMap : null,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: SWITCHES.pbr ? wallPBR.roughnessMap : null,
    roughness: 0.86
  });

  const sunbeamMeshes = [];
  const beamTex = getVolumetricBeamTexture();

  // 3. LIVED-IN ROOM ARCHITECTURE (Ceiling rafters, wainscot, mullioned windows, god rays, pendant lights!)
  if (room.id !== 3) {
    const wallGeo = new THREE.BoxGeometry(0.5, 8.2, trackLen);
    const wainscotMat = new THREE.MeshStandardMaterial({
      color: room.id === 1 ? 0xdbe6f0 : room.id === 4 ? 0xf7d6e6 : 0xf4ece1,
      roughness: 0.55
    });

    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(wallGeo, wallMat);
      w.position.set(s * wallX, 4.1, trackLen * 0.5 - 24);
      w.receiveShadow = true;
      group.add(w);

      // Lower wainscot paneling + chair rail + baseboard molding!
      const wainscot = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.5, trackLen), wainscotMat);
      wainscot.position.set(s * (wallX - 0.05), 0.75, trackLen * 0.5 - 24);
      wainscot.receiveShadow = true;
      group.add(wainscot);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, trackLen), woodTrimMat);
      rail.position.set(s * (wallX - 0.08), 1.52, trackLen * 0.5 - 24);
      group.add(rail);

      const base = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.24, trackLen), woodTrimMat);
      base.position.set(s * (wallX - 0.08), 0.12, trackLen * 0.5 - 24);
      group.add(base);
    }

    // Overhead architectural ceiling + wooden rafters + warm pendant lamps every 22m
    const ceil = new THREE.Mesh(
      new THREE.PlaneGeometry(wallX * 2 + 1, trackLen),
      new THREE.MeshStandardMaterial({ color: 0xf7f1e8, roughness: 0.9 })
    );
    ceil.rotation.x = Math.PI * 0.5;
    ceil.position.set(0, 8.15, trackLen * 0.5 - 24);
    group.add(ceil);

    const lampShadeMat = new THREE.MeshPhysicalMaterial({
      color: room.id === 1 ? 0x2a3542 : room.id === 4 ? 0xff7aa2 : 0xfff3d6,
      roughness: 0.3,
      clearcoat: 0.5
    });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffe4a8,
      emissiveIntensity: 2.2
    });

    for (let z = -6; z < room.length + 18; z += 22) {
      const rafter = new THREE.Mesh(geoRBoxTight, room.id === 1 ? woodTrimMat : warmWoodMat);
      rafter.scale.set(wallX * 2, 0.32, 0.36);
      rafter.position.set(0, 7.98, z);
      group.add(rafter);

      // Hanging pendant lamp
      const cord = new THREE.Mesh(geoCyl, brassMat);
      cord.scale.set(0.025, 1.35, 0.025);
      cord.position.set(0, 7.25, z);
      group.add(cord);

      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.42, 20, 1, true), lampShadeMat);
      shade.position.set(0, 6.55, z);
      group.add(shade);

      const bulb = new THREE.Mesh(geoSphere, bulbMat);
      bulb.scale.set(0.18, 0.18, 0.18);
      bulb.position.set(0, 6.45, z);
      group.add(bulb);
    }

    // Mullioned sunlit windows + feathered volumetric god-ray light shafts!
    const winGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfffdf6,
      emissive: room.sunColor,
      emissiveIntensity: 1.55
    });
    const beamMat = new THREE.MeshBasicMaterial({
      map: beamTex,
      color: room.sunColor,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const curtainMat = new THREE.MeshPhysicalMaterial({
      color: room.id === 0 ? 0xffccd5 : room.id === 2 ? 0xe09f6d : 0xdbeafe,
      roughness: 0.85,
      sheen: 0.8
    });

    for (let z = 10; z < room.length + 14; z += 24) {
      const winGrp = new THREE.Group();
      winGrp.position.set(-(wallX - 0.28), 4.4, z);
      winGrp.rotation.y = Math.PI * 0.5;

      // Glowing sunlit glass pane
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 3.6), winGlowMat);
      winGrp.add(pane);

      // Mullion frame bars (cross + outer bevelled casing + sill)
      const fTop = new THREE.Mesh(geoRBoxTight, woodTrimMat);
      fTop.scale.set(5.1, 0.22, 0.22); fTop.position.set(0, 1.85, 0.05);
      const fBot = new THREE.Mesh(geoRBoxTight, woodTrimMat);
      fBot.scale.set(5.3, 0.26, 0.34); fBot.position.set(0, -1.85, 0.08);
      const fMidV = new THREE.Mesh(geoRBoxTight, woodTrimMat);
      fMidV.scale.set(0.12, 3.6, 0.14); fMidV.position.set(0, 0, 0.04);
      const fMidH = new THREE.Mesh(geoRBoxTight, woodTrimMat);
      fMidH.scale.set(4.8, 0.12, 0.14); fMidH.position.set(0, 0, 0.04);
      winGrp.add(fTop, fBot, fMidV, fMidH);

      // Soft side curtains
      for (const cs of [-1, 1]) {
        const curt = new THREE.Mesh(geoRBox, curtainMat);
        curt.scale.set(0.65, 4.1, 0.28);
        curt.position.set(cs * 2.55, -0.05, 0.14);
        winGrp.add(curt);
      }
      group.add(winGrp);

      // Soft feathered volumetric god-ray beam streaming across the floor!
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 11.5), beamMat);
      beam.position.set(-2.4, 2.7, z);
      beam.rotation.z = -0.68;
      beam.rotation.y = 0.14;
      beam.visible = SWITCHES.volumetric;
      group.add(beam);
      sunbeamMeshes.push(beam);

      // Framed colorful wall art on the opposite wall (+X) so right wall is rich too!
      const artFrame = new THREE.Mesh(geoRBoxTight, warmWoodMat);
      artFrame.scale.set(0.14, 1.9, 2.6);
      artFrame.position.set(wallX - 0.30, 3.9, z + 6);
      group.add(artFrame);

      const artCanvas = new THREE.Mesh(
        new THREE.PlaneGeometry(2.3, 1.6),
        new THREE.MeshStandardMaterial({
          color: [0xffb4a2, 0xa2d2ff, 0xcdeac0, 0xffe599, 0xd8b4fe][Math.floor(z / 24) % 5],
          roughness: 0.7
        })
      );
      artCanvas.rotation.y = -Math.PI * 0.5;
      artCanvas.position.set(wallX - 0.38, 3.9, z + 6);
      group.add(artCanvas);
    }
  } else {
    // SUNNY BACKYARD: Real Poly Haven grass lawns, bevelled white picket fence & lush trees!
    const grassPBR = getPolyHavenPBR('grass', 6, Math.round(trackLen / 5));
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0xd8f3c5,
      map: SWITCHES.pbr ? grassPBR.map : null,
      normalMap: SWITCHES.pbr ? grassPBR.normalMap : null,
      roughnessMap: SWITCHES.pbr ? grassPBR.roughnessMap : null,
      roughness: 0.92
    });
    for (const s of [-1, 1]) {
      const lawn = new THREE.Mesh(new THREE.PlaneGeometry(26, trackLen), grassMat);
      lawn.rotation.x = -Math.PI * 0.5;
      lawn.position.set(s * (TRACK_WIDTH * 0.5 + 14.5), -0.02, trackLen * 0.5 - 24);
      lawn.receiveShadow = true;
      group.add(lawn);

      // Horizontal fence rails
      for (const ry of [0.45, 1.15]) {
        const rail = new THREE.Mesh(geoRBoxTight, woodTrimMat);
        rail.scale.set(0.12, 0.14, trackLen);
        rail.position.set(s * (TRACK_WIDTH * 0.5 + 2.0), ry, trackLen * 0.5 - 24);
        group.add(rail);
      }
    }

    // Instanced individual white pickets along both sides!
    const picketCount = Math.floor(trackLen / 0.85) * 2;
    const picketInst = new THREE.InstancedMesh(geoRBoxTight, woodTrimMat, picketCount);
    picketInst.castShadow = true;
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let z = -18; z < room.length + 28 && idx + 1 < picketCount; z += 0.85) {
      for (const s of [-1, 1]) {
        dummy.position.set(s * (TRACK_WIDTH * 0.5 + 1.92), 0.78, z);
        dummy.scale.set(0.08, 1.55, 0.24);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        picketInst.setMatrixAt(idx++, dummy.matrix);
      }
    }
    picketInst.instanceMatrix.needsUpdate = true;
    group.add(picketInst);

    // Sculpted backyard trees flanking the fence
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x4ca64c, roughness: 0.8 });
    for (let z = 4; z < room.length + 20; z += 18) {
      for (const s of [-1, 1]) {
        const tx = s * (TRACK_WIDTH * 0.5 + 4.8 + rng() * 2.5);
        const trunk = new THREE.Mesh(geoCyl, trunkMat);
        trunk.scale.set(0.32, 3.2, 0.32);
        trunk.position.set(tx, 1.6, z);
        trunk.castShadow = true;
        group.add(trunk);

        for (let k = 0; k < 3; k++) {
          const puff = new THREE.Mesh(geoSphere, leafMat);
          const r = 1.45 - k * 0.22;
          puff.scale.set(r, r * 0.85, r);
          puff.position.set(tx + (k - 1) * 0.55, 3.4 + k * 0.65, z + (k % 2 ? 0.3 : -0.3));
          puff.castShadow = true;
          group.add(puff);
        }
      }
    }
  }

  // 4. HARD-SURFACE MODELLED ROOM FURNITURE (Cribs, Bookshelves, Kitchen Cabinets, Sofas, Toy Store Gondolas!)
  const propPalette = [0xff7a59, 0x56b4ff, 0xffca3a, 0x38d39f, 0xa855f7, 0xff6b9d];
  const plushRugMat = new THREE.MeshPhysicalMaterial({
    color: 0xffd6e0,
    map: SWITCHES.pbr ? plushPBR.map : null,
    normalMap: SWITCHES.pbr ? plushPBR.normalMap : null,
    roughness: 0.92,
    sheen: 0.9
  });

  for (let z = 4; z < room.length + 14; z += 14) {
    for (const s of [-1, 1]) {
      const px = s * (TRACK_WIDTH * 0.5 + 1.55);
      const col = propPalette[Math.floor(rng() * propPalette.length)];
      const accentMat = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.32, clearcoat: 0.45 });

      if (room.id === 0) {
        // SUNLIT NURSERY: Alternate slatted wooden Cribs and stocked wooden Bookshelves!
        if (Math.floor(z / 14) % 2 === 0) {
          const crib = new THREE.Group();
          crib.position.set(px, 0, z);
          const mattress = new THREE.Mesh(geoRBox, plushRugMat);
          mattress.scale.set(1.3, 0.32, 2.3);
          mattress.position.set(0, 0.48, 0);
          mattress.castShadow = true;
          crib.add(mattress);
          // 4 corner posts + top rails + slats
          for (const cx of [-0.62, 0.62]) {
            for (const cz of [-1.12, 1.12]) {
              const post = new THREE.Mesh(geoCyl, woodTrimMat);
              post.scale.set(0.055, 1.35, 0.055);
              post.position.set(cx, 0.68, cz);
              post.castShadow = true;
              crib.add(post);
            }
            const topBar = new THREE.Mesh(geoRBoxTight, woodTrimMat);
            topBar.scale.set(0.08, 0.08, 2.32);
            topBar.position.set(cx, 1.32, 0);
            crib.add(topBar);
            for (let sl = -0.85; sl <= 0.85; sl += 0.34) {
              const slat = new THREE.Mesh(geoCyl, woodTrimMat);
              slat.scale.set(0.025, 0.85, 0.025);
              slat.position.set(cx, 0.90, sl);
              crib.add(slat);
            }
          }
          group.add(crib);
        } else {
          // Stocked nursery bookshelf with colorful books & toy chest!
          const shelf = new THREE.Group();
          shelf.position.set(px, 0, z);
          const frame = new THREE.Mesh(geoRBoxTight, warmWoodMat);
          frame.scale.set(0.95, 2.2, 2.1);
          frame.position.set(0, 1.1, 0);
          frame.castShadow = true;
          shelf.add(frame);
          for (let row = 0; row < 3; row++) {
            for (let bk = 0; bk < 5; bk++) {
              const book = new THREE.Mesh(geoRBoxTight, new THREE.MeshStandardMaterial({ color: propPalette[(row * 3 + bk) % propPalette.length], roughness: 0.45 }));
              book.scale.set(0.45, 0.36, 0.16);
              book.position.set(-s * 0.34, 0.45 + row * 0.62, -0.7 + bk * 0.34);
              shelf.add(book);
            }
          }
          group.add(shelf);
        }
      } else if (room.id === 1) {
        // MARBLE KITCHEN: Detailed shaker cabinets with brass pulls & dark granite countertops!
        const cab = new THREE.Group();
        cab.position.set(px, 0, z);
        const body = new THREE.Mesh(geoRBoxTight, woodTrimMat);
        body.scale.set(1.35, 1.75, 4.0);
        body.position.set(0, 0.88, 0);
        body.castShadow = true;
        cab.add(body);
        const granite = new THREE.Mesh(geoRBoxTight, new THREE.MeshPhysicalMaterial({ color: 0x26313d, roughness: 0.12, clearcoat: 0.95 }));
        granite.scale.set(1.48, 0.14, 4.1);
        granite.position.set(0, 1.80, 0);
        cab.add(granite);
        // Brass cabinet handles
        for (const hz of [-1.2, -0.4, 0.4, 1.2]) {
          const handle = new THREE.Mesh(geoCyl, brassMat);
          handle.scale.set(0.025, 0.28, 0.025);
          handle.position.set(-s * 0.71, 1.15, hz);
          cab.add(handle);
        }
        group.add(cab);
      } else if (room.id === 2) {
        // COSY LIVING ROOM: Tufted sofas with armrests, throw pillows & warm floor lamps!
        const sofa = new THREE.Group();
        sofa.position.set(px, 0, z);
        const sofaMat = new THREE.MeshPhysicalMaterial({
          color: 0xb85d43,
          normalMap: SWITCHES.pbr ? plushPBR.normalMap : null,
          roughness: 0.88,
          sheen: 0.85
        });
        const base = new THREE.Mesh(geoRBox, sofaMat);
        base.scale.set(1.45, 0.65, 3.6);
        base.position.set(0, 0.36, 0);
        base.castShadow = true;
        const back = new THREE.Mesh(geoRBox, sofaMat);
        back.scale.set(0.45, 1.25, 3.6);
        back.position.set(s * 0.52, 0.78, 0);
        back.castShadow = true;
        const pillow = new THREE.Mesh(geoRBox, accentMat);
        pillow.scale.set(0.32, 0.48, 0.52);
        pillow.position.set(s * 0.12, 0.82, -0.9);
        pillow.rotation.z = s * 0.22;
        sofa.add(base, back, pillow);
        // Standing warm floor lamp beside sofa
        const pole = new THREE.Mesh(geoCyl, brassMat);
        pole.scale.set(0.04, 2.5, 0.04);
        pole.position.set(0, 1.25, 2.4);
        const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 0.58, 18), new THREE.MeshStandardMaterial({ color: 0xfff5d6, emissive: 0xffd27d, emissiveIntensity: 0.9 }));
        shade.position.set(0, 2.55, 2.4);
        sofa.add(pole, shade);
        group.add(sofa);
      } else if (room.id === 4) {
        // GRAND TOY STORE: Tall multi-shelf gondolas stocked with colorful toys + neon crown!
        const gondola = new THREE.Group();
        gondola.position.set(px, 0, z);
        const rack = new THREE.Mesh(geoRBoxTight, woodTrimMat);
        rack.scale.set(1.25, 3.6, 3.6);
        rack.position.set(0, 1.8, 0);
        rack.castShadow = true;
        gondola.add(rack);
        for (let row = 0; row < 4; row++) {
          for (let ti = 0; ti < 4; ti++) {
            const box = new THREE.Mesh(geoRBox, new THREE.MeshPhysicalMaterial({
              color: propPalette[(row * 2 + ti) % propPalette.length],
              roughness: 0.2,
              clearcoat: 0.85
            }));
            box.scale.set(0.55, 0.52, 0.62);
            box.position.set(-s * 0.42, 0.52 + row * 0.82, -1.2 + ti * 0.80);
            gondola.add(box);
          }
        }
        const neon = new THREE.Mesh(geoRBoxTight, new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: col,
          emissiveIntensity: 1.9
        }));
        neon.scale.set(1.36, 0.16, 3.68);
        neon.position.set(0, 3.72, 0);
        gondola.add(neon);
        group.add(gondola);
      }
    }
  }

  // 5. GPU INSTANCED ROOM CLUTTER (scattered colorful bevelled toy blocks & glossy balls along baseboards!)
  const clutterCount = 180;
  const clutterMesh = new THREE.InstancedMesh(
    geoRBox,
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.22, clearcoat: 0.85 }),
    clutterCount
  );
  clutterMesh.castShadow = true;
  const cDummy = new THREE.Object3D();
  const cCol = new THREE.Color();
  for (let i = 0; i < clutterCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const cx = side * (TRACK_WIDTH * 0.5 + 0.15 + rng() * 0.65);
    const cz = rng() * room.length;
    const sc = 0.24 + rng() * 0.24;
    cDummy.position.set(cx, sc * 0.5, cz);
    cDummy.rotation.set(0, rng() * Math.PI, 0);
    cDummy.scale.set(sc, sc, sc);
    cDummy.updateMatrix();
    clutterMesh.setMatrixAt(i, cDummy.matrix);
    clutterMesh.setColorAt(i, cCol.setHex(propPalette[i % propPalette.length]));
  }
  clutterMesh.instanceMatrix.needsUpdate = true;
  if (clutterMesh.instanceColor) clutterMesh.instanceColor.needsUpdate = true;
  clutterMesh.visible = SWITCHES.instancing;
  group.add(clutterMesh);

  // ---------------- GAMEPLAY ENTITIES ----------------
  const entities = { hazards: [], candies: [], gates: [], coins: [], zones: [] };
  const contactMat = new THREE.MeshBasicMaterial({ map: getContactShadowTexture(), transparent: true, depthWrite: false, opacity: 0.68 });

  const coinGeo = new THREE.OctahedronGeometry(0.36, 1);
  const coinMat = new THREE.MeshPhysicalMaterial({
    color: 0xffd166,
    emissive: 0xffa800,
    emissiveIntensity: 1.5,
    metalness: 0.85,
    roughness: 0.15,
    clearcoat: 1.0
  });

  const candyStickGeo = new THREE.CylinderGeometry(0.055, 0.055, 1.05, 12);
  const candyHeadGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.20, 24);
  const candyMatA = new THREE.MeshPhysicalMaterial({
    color: 0xff3b9a,
    roughness: 0.08,
    clearcoat: 1.0,
    emissive: 0xff2a85,
    emissiveIntensity: 0.28
  });
  const candyMatB = new THREE.MeshPhysicalMaterial({
    color: 0x10e8a0,
    roughness: 0.10,
    transmission: 0.55,
    thickness: 0.5,
    clearcoat: 1.0,
    emissive: 0x059669,
    emissiveIntensity: 0.22
  });

  // Power-Up Gates (bevelled glowing neon arches!)
  const gateCount = Math.max(5, Math.floor((room.length - 60) / 52));
  for (let g = 0; g < gateCount; g++) {
    const z = 46 + g * 52;
    const lane = Math.floor(rng() * 3);
    const tierTarget = Math.min(5, g + 1);
    const tierInfo = TIERS[tierTarget];

    const gateGrp = new THREE.Group();
    gateGrp.position.set(LANE_X[lane], 0, z);

    const pillarMat = new THREE.MeshPhysicalMaterial({
      color: tierInfo.color,
      emissive: tierInfo.color,
      emissiveIntensity: 1.75,
      roughness: 0.15,
      clearcoat: 1.0
    });
    const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 2.35, 16), pillarMat);
    pL.position.set(-1.0, 1.17, 0);
    const pR = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 2.35, 16), pillarMat);
    pR.position.set(1.0, 1.17, 0);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.14, 14, 28, Math.PI), pillarMat);
    arch.position.set(0, 2.30, 0);
    const field = new THREE.Mesh(
      new THREE.PlaneGeometry(1.94, 2.25),
      new THREE.MeshBasicMaterial({ color: tierInfo.color, transparent: true, opacity: 0.22, side: THREE.DoubleSide })
    );
    field.position.set(0, 1.15, 0);
    gateGrp.add(pL, pR, arch, field);
    group.add(gateGrp);

    entities.gates.push({ mesh: gateGrp, lane, x: LANE_X[lane], z, tierTarget, collected: false, passed: false });
  }

  // Toy Hurdles, Candy Distractions & Coin Arcs
  const hazardColors = [0xff595e, 0x1982c4, 0xffca3a, 0x8ac926, 0x9b5de5];
  for (let z = 22; z < room.length - 18; z += 13) {
    if (entities.gates.some((gt) => Math.abs(gt.z - z) < 7)) continue;

    const roll = rng();
    const lane = Math.floor(rng() * 3);

    if (roll < 0.48) {
      const hGrp = new THREE.Group();
      hGrp.position.set(LANE_X[lane], 0, z);
      const c = hazardColors[Math.floor(rng() * hazardColors.length)];
      const hMat = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.22, clearcoat: 0.85 });

      const sh = new THREE.Mesh(geoContact, contactMat);
      sh.rotation.x = -Math.PI * 0.5;
      sh.scale.set(1.6, 1.2, 1);
      sh.position.y = 0.016;
      hGrp.add(sh);

      if (room.hazardKind === 'apples') {
        const apple = new THREE.Mesh(geoSphere, new THREE.MeshPhysicalMaterial({ color: 0xd90429, roughness: 0.12, clearcoat: 1.0 }));
        apple.scale.set(0.48, 0.44, 0.48);
        apple.position.y = 0.44;
        apple.castShadow = true;
        const leaf = new THREE.Mesh(geoRBox, new THREE.MeshStandardMaterial({ color: 0x38b000, roughness: 0.4 }));
        leaf.scale.set(0.24, 0.05, 0.12);
        leaf.position.set(0.12, 0.90, 0);
        leaf.rotation.z = 0.4;
        hGrp.add(apple, leaf);
      } else if (room.hazardKind === 'cones') {
        const base = new THREE.Mesh(geoRBoxTight, new THREE.MeshStandardMaterial({ color: 0xff6d00, roughness: 0.35 }));
        base.scale.set(0.85, 0.10, 0.85);
        base.position.y = 0.05;
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.92, 18), new THREE.MeshPhysicalMaterial({ color: 0xff6d00, roughness: 0.28, clearcoat: 0.6 }));
        cone.position.y = 0.52;
        cone.castShadow = true;
        const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.18, 18), woodTrimMat);
        stripe.position.y = 0.58;
        hGrp.add(base, cone, stripe);
      } else if (room.hazardKind === 'rccar') {
        const body = new THREE.Mesh(geoRBox, hMat);
        body.scale.set(1.18, 0.42, 0.74);
        body.position.y = 0.32;
        body.castShadow = true;
        const cab = new THREE.Mesh(geoRBox, woodTrimMat);
        cab.scale.set(0.62, 0.28, 0.58);
        cab.position.set(0, 0.62, 0);
        hGrp.add(body, cab);
      } else {
        // Bevelled wooden ABC blocks stack!
        const b1 = new THREE.Mesh(geoRBox, hMat);
        b1.scale.set(1.18, 0.58, 0.72);
        b1.position.y = 0.29;
        b1.castShadow = true;
        const b2 = new THREE.Mesh(geoRBox, new THREE.MeshPhysicalMaterial({ color: 0xffca3a, roughness: 0.22, clearcoat: 0.85 }));
        b2.scale.set(0.58, 0.48, 0.58);
        b2.position.set(0.18, 0.82, 0);
        b2.rotation.y = 0.38;
        b2.castShadow = true;
        hGrp.add(b1, b2);
      }
      group.add(hGrp);
      entities.hazards.push({
        mesh: hGrp, lane, x: LANE_X[lane], z, hit: false,
        moving: room.hazardKind === 'rccar' || room.hazardKind === 'apples',
        phase: rng() * Math.PI * 2
      });
    } else if (roll < 0.78) {
      const cGrp = new THREE.Group();
      cGrp.position.set(LANE_X[lane], 0, z);
      const stick = new THREE.Mesh(candyStickGeo, woodTrimMat);
      stick.position.y = 0.52;
      const head = new THREE.Mesh(candyHeadGeo, rng() > 0.45 ? candyMatA : candyMatB);
      head.rotation.x = Math.PI * 0.5;
      head.position.y = 1.18;
      head.castShadow = true;
      const swirl = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.05, 8, 18), woodTrimMat);
      swirl.position.set(0, 1.18, 0.11);
      cGrp.add(stick, head, swirl);
      group.add(cGrp);
      entities.candies.push({ mesh: cGrp, lane, x: LANE_X[lane], z, hit: false });
    }

    // Coin arc
    const coinLane = (lane + 1 + Math.floor(rng() * 2)) % 3;
    const count = 3 + (rng() > 0.55 ? 2 : 0);
    for (let k = 0; k < count; k++) {
      const cz = z - 2.5 + k * 2.1;
      const coin = new THREE.Mesh(coinGeo, coinMat);
      coin.position.set(LANE_X[coinLane], 0.74, cz);
      group.add(coin);
      entities.coins.push({ mesh: coin, lane: coinLane, x: LANE_X[coinLane], z: cz, collected: false });
    }
  }

  // Signature Room Zones
  for (let z = 65; z < room.length - 45; z += 68) {
    const lane = Math.floor(rng() * 3);
    const zLen = 11;
    let color = 0xffe5d9;
    let effect = 'none';
    if (room.zoneKind === 'milk') { color = 0xffffff; effect = 'slip'; }
    else if (room.zoneKind === 'carpet') { color = 0xc97b63; effect = 'drag'; }
    else if (room.zoneKind === 'sprinkler') { color = 0x7dd3fc; effect = 'mist'; }
    else if (room.zoneKind === 'conveyor') { color = 0x38d39f; effect = 'boost'; }
    else { color = 0xffcfd2; effect = 'rug'; }

    const zoneMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.35, zLen),
      new THREE.MeshPhysicalMaterial({
        color,
        normalMap: effect === 'drag' || effect === 'rug' ? plushPBR.normalMap : null,
        roughness: effect === 'slip' ? 0.05 : 0.88,
        clearcoat: effect === 'slip' ? 1.0 : 0.0,
        emissive: effect === 'boost' ? 0x10b981 : 0x000000,
        emissiveIntensity: effect === 'boost' ? 0.95 : 0,
        transparent: true,
        opacity: effect === 'mist' ? 0.42 : 0.88
      })
    );
    zoneMesh.rotation.x = -Math.PI * 0.5;
    zoneMesh.position.set(LANE_X[lane], 0.022, z);
    group.add(zoneMesh);
    entities.zones.push({ lane, x: LANE_X[lane], zStart: z - zLen * 0.5, zEnd: z + zLen * 0.5, effect });
  }

  // Finish Line Arch + Plush Mother's Hug Welcome Rug
  const finishZ = room.length;
  const finishBanner = new THREE.Group();
  finishBanner.position.set(0, 0, finishZ);

  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 4.7, 16), brassMat);
    post.position.set(s * (TRACK_WIDTH * 0.5 - 0.1), 2.35, 0);
    post.castShadow = true;
    finishBanner.add(post);
  }
  const bar = new THREE.Mesh(
    geoRBox,
    new THREE.MeshStandardMaterial({ color: 0xff6b8b, emissive: 0xff4d6d, emissiveIntensity: 1.45 })
  );
  bar.scale.set(TRACK_WIDTH + 0.5, 0.92, 0.34);
  bar.position.set(0, 4.35, 0);
  finishBanner.add(bar);

  const strip = new THREE.Mesh(new THREE.PlaneGeometry(TRACK_WIDTH, 1.8), woodTrimMat);
  strip.rotation.x = -Math.PI * 0.5;
  strip.position.set(0, 0.024, 0);
  finishBanner.add(strip);

  const hugRug = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.06, 36), plushRugMat);
  hugRug.position.set(0, 0.03, 6.2);
  hugRug.receiveShadow = true;
  finishBanner.add(hugRug);
  group.add(finishBanner);

  function syncSwitches() {
    sky.visible = SWITCHES.sky;
    floorMat.map = SWITCHES.pbr ? floorPBR.map : null;
    floorMat.normalMap = SWITCHES.pbr ? floorPBR.normalMap : null;
    floorMat.roughnessMap = SWITCHES.pbr ? floorPBR.roughnessMap : null;
    floorMat.aoMap = SWITCHES.pbr ? floorPBR.aoMap : null;
    floorMat.opacity = room.reflective && SWITCHES.reflections ? 0.68 : 1.0;
    floorMat.needsUpdate = true;

    wallMat.map = SWITCHES.pbr ? wallPBR.map : null;
    wallMat.normalMap = SWITCHES.pbr ? wallPBR.normalMap : null;
    wallMat.roughnessMap = SWITCHES.pbr ? wallPBR.roughnessMap : null;
    wallMat.needsUpdate = true;

    clutterMesh.visible = SWITCHES.instancing;
    if (reflector) reflector.visible = SWITCHES.reflections && SWITCHES.quality !== 'low';
    for (const b of sunbeamMeshes) b.visible = SWITCHES.volumetric;
  }

  function dispose() {
    scene.remove(group);
  }

  return { group, entities, finishZ, syncSwitches, dispose };
}
