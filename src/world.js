import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { LANE_X, TRACK_WIDTH, TIERS } from './config.js';
import { getFloorPBR } from './textures.js';
import { createRng, SWITCHES } from './switches.js';

export function buildRoomWorld(scene, room, seed = 1337) {
  const rng = createRng(seed + room.id * 97);
  const group = new THREE.Group();
  scene.add(group);

  const trackLen = room.length + 55;
  const floorPBR = getFloorPBR(room.floorType, 3, Math.round(trackLen / 3.2));

  // Main floor material (switches between flat baseline and full PBR via SWITCHES.pbr)
  const floorMat = new THREE.MeshStandardMaterial({
    color: room.floorType === 'marble' ? 0xf8fafc : room.floorType === 'patio' ? 0xd9cbb8 : room.floorType === 'terrazzo' ? 0xfdf6ef : 0xd8a36d,
    map: SWITCHES.pbr ? floorPBR.map : null,
    normalMap: SWITCHES.pbr ? floorPBR.normalMap : null,
    roughnessMap: SWITCHES.pbr ? floorPBR.roughnessMap : null,
    roughness: room.reflective ? 0.22 : 0.65,
    metalness: room.reflective ? 0.14 : 0.04,
    transparent: room.reflective,
    opacity: room.reflective && SWITCHES.reflections ? 0.72 : 1.0
  });
  floorMat.userData.pbrSet = floorPBR;
  floorMat.userData.isReflectiveFloor = room.reflective;

  const floorGeo = new THREE.PlaneGeometry(TRACK_WIDTH + 6, trackLen);
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.rotation.x = -Math.PI * 0.5;
  floorMesh.position.set(0, 0, trackLen * 0.5 - 22);
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // Half-resolution Planar Reflector beneath glossy Kitchen & Toy Store floors!
  let reflector = null;
  if (room.reflective) {
    const refGeo = new THREE.PlaneGeometry(TRACK_WIDTH + 4, trackLen);
    reflector = new Reflector(refGeo, {
      clipBias: 0.003,
      textureWidth: Math.floor(window.innerWidth * 0.5),
      textureHeight: Math.floor(window.innerHeight * 0.5),
      color: 0x99aabb
    });
    reflector.rotation.x = -Math.PI * 0.5;
    reflector.position.set(0, -0.015, trackLen * 0.5 - 22);
    reflector.visible = SWITCHES.reflections;
    group.add(reflector);
  }

  // Subtle lane divider lines
  const laneMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: room.floorType === 'marble' ? 0.24 : 0.18
  });
  for (const lx of [-1.275, 1.275]) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.08, trackLen), laneMat);
    line.rotation.x = -Math.PI * 0.5;
    line.position.set(lx, 0.012, trackLen * 0.5 - 22);
    group.add(line);
  }

  // Side corridor walls / outdoor borders + volumetric sunbeams
  const sunbeamMeshes = [];
  const wallMat = new THREE.MeshStandardMaterial({
    color: room.wallColor,
    roughness: 0.85
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.45
  });

  if (room.id !== 3) {
    // Indoor rooms: left & right walls with baseboard skirting and glowing sunlit windows!
    const wallGeo = new THREE.BoxGeometry(0.6, 8.5, trackLen);
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(wallGeo, wallMat);
      w.position.set(s * (TRACK_WIDTH * 0.5 + 2.4), 4.25, trackLen * 0.5 - 22);
      w.receiveShadow = true;
      group.add(w);

      // Baseboard trim
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, trackLen), trimMat);
      base.position.set(s * (TRACK_WIDTH * 0.5 + 2.3), 0.22, trackLen * 0.5 - 22);
      group.add(base);
    }

    // Sunlit window panes + diagonal volumetric light shafts every 24m
    const winMat = new THREE.MeshStandardMaterial({
      color: 0xfffdf2,
      emissive: room.sunColor,
      emissiveIntensity: 1.85
    });
    const beamMat = new THREE.MeshBasicMaterial({
      color: room.sunColor,
      transparent: true,
      opacity: 0.11,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const winGeo = new THREE.PlaneGeometry(5.5, 4.2);
    const beamGeo = new THREE.PlaneGeometry(5.5, 13.5);

    for (let z = 12; z < room.length + 10; z += 24) {
      const win = new THREE.Mesh(winGeo, winMat);
      win.position.set(-(TRACK_WIDTH * 0.5 + 2.04), 4.6, z);
      win.rotation.y = Math.PI * 0.5;
      group.add(win);

      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(-1.6, 2.5, z);
      beam.rotation.z = -0.62;
      beam.rotation.y = 0.18;
      beam.visible = SWITCHES.volumetric;
      group.add(beam);
      sunbeamMeshes.push(beam);
    }
  } else {
    // Sunny Backyard: lush green lawns & white picket fence!
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x5cb85c, roughness: 0.92 });
    for (const s of [-1, 1]) {
      const lawn = new THREE.Mesh(new THREE.PlaneGeometry(18, trackLen), grassMat);
      lawn.rotation.x = -Math.PI * 0.5;
      lawn.position.set(s * (TRACK_WIDTH * 0.5 + 9.5), -0.02, trackLen * 0.5 - 22);
      lawn.receiveShadow = true;
      group.add(lawn);

      // Picket fence rail
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.25, trackLen), trimMat);
      rail.position.set(s * (TRACK_WIDTH * 0.5 + 1.6), 1.0, trackLen * 0.5 - 22);
      group.add(rail);
    }
  }

  // Room-specific side props (batched every 14m so every room feels rich & unmistakable!)
  const propPalette = [0xff7a59, 0x56b4ff, 0xffca3a, 0x38d39f, 0xa855f7, 0xff6b9d];
  const propBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  for (let z = 6; z < room.length + 12; z += 14) {
    for (const s of [-1, 1]) {
      const px = s * (TRACK_WIDTH * 0.5 + 1.15);
      const col = propPalette[Math.floor(rng() * propPalette.length)];
      const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.48 });

      if (room.id === 0) {
        // Nursery: wooden crib rails & pastel toy chests
        const chest = new THREE.Mesh(propBoxGeo, mat);
        chest.scale.set(1.2, 1.15, 2.2);
        chest.position.set(px, 0.58, z);
        chest.castShadow = true;
        chest.receiveShadow = true;
        group.add(chest);
      } else if (room.id === 1) {
        // Kitchen: sleek white cabinets with marble countertop
        const cab = new THREE.Mesh(propBoxGeo, trimMat);
        cab.scale.set(1.3, 1.8, 3.6);
        cab.position.set(px, 0.9, z);
        cab.castShadow = true;
        group.add(cab);
        const top = new THREE.Mesh(propBoxGeo, new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.18 }));
        top.scale.set(1.42, 0.14, 3.7);
        top.position.set(px, 1.84, z);
        group.add(top);
      } else if (room.id === 2) {
        // Living Room: cosy sofas & warm floor lamps
        const sofa = new THREE.Mesh(propBoxGeo, new THREE.MeshStandardMaterial({ color: 0xc06c52, roughness: 0.85 }));
        sofa.scale.set(1.45, 1.1, 3.4);
        sofa.position.set(px, 0.55, z);
        sofa.castShadow = true;
        group.add(sofa);
      } else if (room.id === 3) {
        // Backyard: white picket posts & cheerful flower bushes
        const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), new THREE.MeshStandardMaterial({ color: 0x3da34d, roughness: 0.85 }));
        bush.position.set(px + s * 1.2, 0.75, z);
        bush.castShadow = true;
        group.add(bush);
      } else {
        // Grand Toy Store: tall glowing toy shelves
        const shelf = new THREE.Mesh(propBoxGeo, mat);
        shelf.scale.set(1.3, 3.8, 3.2);
        shelf.position.set(px, 1.9, z);
        shelf.castShadow = true;
        group.add(shelf);
        const neon = new THREE.Mesh(propBoxGeo, new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: col,
          emissiveIntensity: 1.5
        }));
        neon.scale.set(1.36, 0.16, 3.25);
        neon.position.set(px, 3.85, z);
        group.add(neon);
      }
    }
  }

  // ---------------- TRACK GAMEPLAY ENTITIES ----------------
  const entities = {
    hazards: [],
    candies: [],
    gates: [],
    coins: [],
    zones: []
  };

  // Shared materials for gameplay objects
  const coinGeo = new THREE.OctahedronGeometry(0.36, 0);
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xffa800,
    emissiveIntensity: 1.35,
    metalness: 0.7,
    roughness: 0.2
  });

  const candyStickGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.0, 8);
  const candyHeadGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.18, 18);
  const candyMatA = new THREE.MeshPhysicalMaterial({
    color: 0xff4da6,
    roughness: 0.12,
    clearcoat: 1.0,
    emissive: 0xff2a85,
    emissiveIntensity: 0.25
  });
  const candyMatB = new THREE.MeshPhysicalMaterial({
    color: 0x38e8b0,
    roughness: 0.15,
    transmission: 0.45,
    clearcoat: 0.9,
    emissive: 0x10b981,
    emissiveIntensity: 0.2
  });

  // 1. Place Power-Up Gates every ~52m (so player climbs all 6 tiers cleanly!)
  const gateCount = Math.max(5, Math.floor((room.length - 60) / 52));
  for (let g = 0; g < gateCount; g++) {
    const z = 46 + g * 52;
    const lane = Math.floor(rng() * 3);
    const tierTarget = Math.min(5, g + 1);
    const tierInfo = TIERS[tierTarget];

    const gateGrp = new THREE.Group();
    gateGrp.position.set(LANE_X[lane], 0, z);

    const pillarMat = new THREE.MeshStandardMaterial({
      color: tierInfo.color,
      emissive: tierInfo.color,
      emissiveIntensity: 1.55,
      roughness: 0.2
    });
    const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.3, 12), pillarMat);
    pL.position.set(-0.98, 1.15, 0);
    const pR = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.3, 12), pillarMat);
    pR.position.set(0.98, 1.15, 0);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.13, 10, 22, Math.PI), pillarMat);
    arch.position.set(0, 2.25, 0);
    const field = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 2.2),
      new THREE.MeshBasicMaterial({
        color: tierInfo.color,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide
      })
    );
    field.position.set(0, 1.15, 0);
    gateGrp.add(pL, pR, arch, field);
    group.add(gateGrp);

    entities.gates.push({
      mesh: gateGrp,
      lane,
      x: LANE_X[lane],
      z,
      tierTarget,
      collected: false,
      passed: false
    });
  }

  // 2. Place Toy Hurdles, Candy Distractions, and Coin Arcs along the track
  const hazardColors = [0xff595e, 0x1982c4, 0xffca3a, 0x8ac926, 0x9b5de5];
  for (let z = 22; z < room.length - 18; z += 13) {
    // Skip right on top of a power-up gate
    if (entities.gates.some((gt) => Math.abs(gt.z - z) < 7)) continue;

    const roll = rng();
    const lane = Math.floor(rng() * 3);

    if (roll < 0.48) {
      // Toy Hurdle (jumpable or dodgeable)
      const hGrp = new THREE.Group();
      hGrp.position.set(LANE_X[lane], 0, z);
      const c = hazardColors[Math.floor(rng() * hazardColors.length)];
      const hMat = new THREE.MeshStandardMaterial({ color: c, roughness: 0.38 });

      if (room.hazardKind === 'apples') {
        const apple = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 14), new THREE.MeshPhysicalMaterial({ color: 0xe63946, roughness: 0.16, clearcoat: 0.9 }));
        apple.position.y = 0.46;
        apple.castShadow = true;
        hGrp.add(apple);
      } else if (room.hazardKind === 'cones') {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.95, 14), new THREE.MeshStandardMaterial({ color: 0xff6d00, roughness: 0.4 }));
        cone.position.y = 0.48;
        cone.castShadow = true;
        hGrp.add(cone);
      } else if (room.hazardKind === 'rccar') {
        const car = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.48, 0.72), hMat);
        car.position.y = 0.32;
        car.castShadow = true;
        hGrp.add(car);
      } else {
        // Wooden toy blocks / plushie stack
        const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.62, 0.75), hMat);
        b1.position.y = 0.31;
        b1.castShadow = true;
        const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.48, 0.62), new THREE.MeshStandardMaterial({ color: 0xffca3a, roughness: 0.4 }));
        b2.position.set(0.18, 0.84, 0);
        b2.rotation.y = 0.35;
        b2.castShadow = true;
        hGrp.add(b1, b2);
      }
      group.add(hGrp);
      entities.hazards.push({
        mesh: hGrp,
        lane,
        x: LANE_X[lane],
        z,
        hit: false,
        moving: room.hazardKind === 'rccar' || room.hazardKind === 'apples',
        phase: rng() * Math.PI * 2
      });
    } else if (roll < 0.78) {
      // Candy Distraction (lollipop or gummy bear — slows you down!)
      const cGrp = new THREE.Group();
      cGrp.position.set(LANE_X[lane], 0, z);
      const stick = new THREE.Mesh(candyStickGeo, trimMat);
      stick.position.y = 0.5;
      const head = new THREE.Mesh(candyHeadGeo, rng() > 0.45 ? candyMatA : candyMatB);
      head.rotation.x = Math.PI * 0.5;
      head.position.y = 1.15;
      head.castShadow = true;
      cGrp.add(stick, head);
      group.add(cGrp);
      entities.candies.push({
        mesh: cGrp,
        lane,
        x: LANE_X[lane],
        z,
        hit: false
      });
    }

    // Place a clean arc of 3–5 Gold Star Coins in a safe lane
    const coinLane = (lane + 1 + Math.floor(rng() * 2)) % 3;
    const count = 3 + (rng() > 0.55 ? 2 : 0);
    for (let k = 0; k < count; k++) {
      const cz = z - 2.5 + k * 2.1;
      const coin = new THREE.Mesh(coinGeo, coinMat);
      coin.position.set(LANE_X[coinLane], 0.72, cz);
      group.add(coin);
      entities.coins.push({
        mesh: coin,
        lane: coinLane,
        x: LANE_X[coinLane],
        z: cz,
        collected: false
      });
    }
  }

  // 3. Signature Room Zones (Spilled Milk / Carpet Drag / Sprinkler Mist / Conveyor Boost)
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
      new THREE.MeshStandardMaterial({
        color,
        roughness: effect === 'slip' ? 0.08 : 0.85,
        emissive: effect === 'boost' ? 0x10b981 : 0x000000,
        emissiveIntensity: effect === 'boost' ? 0.7 : 0,
        transparent: true,
        opacity: effect === 'mist' ? 0.45 : 0.88
      })
    );
    zoneMesh.rotation.x = -Math.PI * 0.5;
    zoneMesh.position.set(LANE_X[lane], 0.022, z);
    group.add(zoneMesh);

    entities.zones.push({
      lane,
      x: LANE_X[lane],
      zStart: z - zLen * 0.5,
      zEnd: z + zLen * 0.5,
      effect
    });
  }

  // 4. Finish Line Banner + Warm Sunlit Rug for Mother's Hug!
  const finishZ = room.length;
  const finishBanner = new THREE.Group();
  finishBanner.position.set(0, 0, finishZ);

  const postMat = new THREE.MeshStandardMaterial({ color: 0xffca3a, metalness: 0.5, roughness: 0.25 });
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.6, 12), postMat);
    post.position.set(s * (TRACK_WIDTH * 0.5 - 0.1), 2.3, 0);
    post.castShadow = true;
    finishBanner.add(post);
  }
  const bar = new THREE.Mesh(
    new THREE.BoxGeometry(TRACK_WIDTH + 0.4, 0.9, 0.25),
    new THREE.MeshStandardMaterial({ color: 0xff6b8b, emissive: 0xff4d6d, emissiveIntensity: 0.85 })
  );
  bar.position.set(0, 4.3, 0);
  finishBanner.add(bar);

  // Checkered finish strip
  const strip = new THREE.Mesh(
    new THREE.PlaneGeometry(TRACK_WIDTH, 1.8),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })
  );
  strip.rotation.x = -Math.PI * 0.5;
  strip.position.set(0, 0.025, 0);
  finishBanner.add(strip);

  // Soft pastel welcome rug where Mother waits
  const hugRug = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 3.2, 0.05, 32),
    new THREE.MeshStandardMaterial({ color: 0xffccd5, roughness: 0.92 })
  );
  hugRug.position.set(0, 0.025, 6.2);
  hugRug.receiveShadow = true;
  finishBanner.add(hugRug);
  group.add(finishBanner);

  function syncSwitches() {
    floorMat.map = SWITCHES.pbr ? floorPBR.map : null;
    floorMat.normalMap = SWITCHES.pbr ? floorPBR.normalMap : null;
    floorMat.roughnessMap = SWITCHES.pbr ? floorPBR.roughnessMap : null;
    floorMat.opacity = room.reflective && SWITCHES.reflections ? 0.72 : 1.0;
    floorMat.needsUpdate = true;
    if (reflector) reflector.visible = SWITCHES.reflections;
    for (const b of sunbeamMeshes) b.visible = SWITCHES.volumetric;
  }

  function dispose() {
    scene.remove(group);
  }

  return { group, entities, finishZ, syncSwitches, dispose };
}
