import * as THREE from 'three';
import { LANE_X, TIERS, ROOMS, RIVALS, ECONOMY } from './config.js';
import { SWITCHES, IS_MOBILE, URL_FLAGS, setLevel, setQuality, onSwitchesChange, createRng } from './switches.js';
import { loadPolyHavenHDRI } from './textures.js';
import { preloadAllModels } from './models.js';
import { createBaby, createCrumbleBeast, createMother } from './characters.js';
import { buildRoomWorld } from './world.js';
import { ParticlePool } from './particles.js';
import { createPostPipeline } from './fx.js';
import { createUI } from './ui.js';
import { sound } from './audio.js';

const SAVE_KEY = 'pookie_racing_save_v1';

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        wallet: typeof parsed.wallet === 'number' ? parsed.wallet : ECONOMY.starterWallet,
        stars: parsed.stars && typeof parsed.stars === 'object' ? parsed.stars : {},
        bestTimes: parsed.bestTimes && typeof parsed.bestTimes === 'object' ? parsed.bestTimes : {}
      };
    }
  } catch (_) {}
  return { wallet: ECONOMY.starterWallet, stars: {}, bestTimes: {} };
}

function writeSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch (_) {}
}

export function startPookieRacing() {
  if (URL_FLAGS.reel) document.body.classList.add('reel-mode');

  const canvas = document.getElementById('game-canvas');
  const uiRoot = document.getElementById('ui-root');

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, IS_MOBILE ? 1.35 : 1.5));
  renderer.shadowMap.enabled = SWITCHES.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;

  const scene = new THREE.Scene();
  const _pickupFwd = new THREE.Vector3();
  const _projVec = new THREE.Vector3();
  const camera = new THREE.PerspectiveCamera(56, 16 / 9, 0.2, 220);

  // Primary directional sun light (tightly fitted shadow frustum follows player!)
  const sunLight = new THREE.DirectionalLight(0xfff1d6, 3.0);
  sunLight.castShadow = SWITCHES.shadows;
  const shadowSize = (IS_MOBILE || SWITCHES.quality !== 'ultra') ? 512 : 1024;
  sunLight.shadow.mapSize.set(shadowSize, shadowSize);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 52;
  sunLight.shadow.camera.left = -12;
  sunLight.shadow.camera.right = 12;
  sunLight.shadow.camera.top = 22;
  sunLight.shadow.camera.bottom = -8;
  sunLight.shadow.bias = -0.0008;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const hemiLight = new THREE.HemisphereLight(0xfffaf2, 0xd8b490, 0.96);
  scene.add(hemiLight);
  const bounceLight = new THREE.DirectionalLight(0xdcecff, 0.48);
  bounceLight.position.set(16, 12, -10);
  scene.add(bounceLight);

  const particles = new ParticlePool(scene, 360, 150);
  const post = createPostPipeline(renderer, scene, camera);

  // Persistent save state
  const modelsPromise = preloadAllModels();
  const save = loadSave();

  // Characters
  const playerChar = createBaby({
    name: 'Pookie',
    onesieColor: 0xff7866,
    skinColor: 0xf8cfb2,
    hairColor: 0x3b2314,
    eyeColor: 0x3b2416,
    hairStyle: 'swoop',
    pattern: 'stars',
    isPlayer: true
  });
  scene.add(playerChar.root);

  const rivalChars = RIVALS.map((r) => {
    const ch = createBaby({
      name: r.name,
      onesieColor: r.onesieColor,
      skinColor: r.skinColor,
      hairColor: r.hairColor,
      eyeColor: r.eyeColor,
      hairStyle: r.hairStyle,
      pattern: r.pattern,
      isPlayer: false
    });
    scene.add(ch.root);
    return { cfg: r, char: ch };
  });

  const beastChar = createCrumbleBeast();
  scene.add(beastChar.root);

  const motherChar = createMother();
  scene.add(motherChar.root);

  // Runtime state
  let currentRoomId = URL_FLAGS.room;
  let currentWorld = null;
  let currentEnvMap = null;
  let mode = 'menu'; // 'menu' | 'racing' | 'hug' | 'caught'
  let raceTime = 0;
  let animTime = 0;
  let hudAccum = 0;
  let camShake = 0;
  let hitStopTimer = 0;
  let paused = false;
  let countdownTimer = 0;
  let lastCountdownLabel = '';
  let turboStartWindow = false;
  let turboStartTriggered = false;
  let prevPlace = 5;

  // Player physics state
  const player = {
    lane: 1,
    x: 0,
    y: 0,
    vy: 0,
    z: 0,
    tier: 0,
    speed: TIERS[0].speed,
    hasShield: false,
    shieldTimer: 0,
    slowTimer: 0,
    boostTimer: 0,
    turboTimer: 0,
    turboReady: false,
    crying: false,
    missedGates: 0,
    pacifierLeft: ECONOMY.pacifierTaps,
    coinStreak: 0,
    comboCount: 0,
    comboTimer: 0,
    comboMult: 1,
    coinsEarned: 0,
    jumpBuffer: 0,
    cryGraceTimer: 0,
    bumpCooldown: 0,
    squashY: 1.0,
    wasAirborne: false
  };

  let beastZ = -14;
  let rivals = [];
  let finishPlace = 1;

  function applyRoomEnvironment(room) {
    scene.background = new THREE.Color(room.fogColor);
    scene.fog = new THREE.FogExp2(room.fogColor, room.fogDensity);
    sunLight.color.setHex(room.sunColor);
    sunLight.intensity = room.id === 3 ? 2.85 : 2.75;

    const hdriKind = room.id === 3 ? 'outdoor' : 'interior';
    loadPolyHavenHDRI(renderer, hdriKind).then((envTex) => {
      if (!envTex) return;
      currentEnvMap = envTex;
      scene.environment = SWITCHES.sky ? currentEnvMap : null;
      scene.environmentIntensity = room.id === 3 ? 0.95 : 0.78;
    });
  }

  function loadRoom(roomId, forRace = false) {
    currentRoomId = roomId;
    const room = ROOMS[roomId];
    if (currentWorld) currentWorld.dispose();
    currentWorld = buildRoomWorld(scene, room, URL_FLAGS.seed);
    applyRoomEnvironment(room);

    motherChar.root.position.set(0, 0, currentWorld.finishZ + 6.0);
    motherChar.root.rotation.set(0, 0, 0);
    resetEntitiesToStart(forRace);
  }

  function resetEntitiesToStart(forRace = false) {
    player.lane = 1;
    player.x = LANE_X[1];
    player.y = 0;
    player.vy = 0;
    player.z = 0;
    player.tier = 0;
    player.speed = TIERS[0].speed;
    player.hasShield = false;
    player.shieldTimer = 0;
    player.slowTimer = 0;
    player.boostTimer = 0;
    player.turboTimer = 0;
    player.turboReady = false;
    player.crying = false;
    player.missedGates = 0;
    player.pacifierLeft = ECONOMY.pacifierTaps;
    player.coinStreak = 0;
    player.comboCount = 0;
    player.comboTimer = 0;
    player.comboMult = 1;
    player.coinsEarned = 0;
    player.jumpBuffer = 0;
    player.cryGraceTimer = 0;
    player.bumpCooldown = 0;
    player.squashY = 1.0;
    player.wasAirborne = false;
    prevPlace = 1;
    playerChar.setTierVisual(0, false);
    playerChar.root.scale.set(1, 1, 1);
    playerChar.root.position.set(player.x, 0, 0);
    playerChar.root.rotation.set(0, 0, 0);

    beastZ = -9.2;
    beastChar.root.position.set(0, 0, beastZ);

    const rng = createRng(URL_FLAGS.seed + currentRoomId * 31);
    // Clean non-overlapping formations:
    // - Race start: staggered 3-lane grid (min pairwise separation >= 2.2 m)
    // - Menu screen: symmetric V-formation with all 5 babies clearly separated
    const startOffsets = forRace
      ? [
          { lane: 0, z: -1.35, x: LANE_X[0] },
          { lane: 2, z: -1.35, x: LANE_X[2] },
          { lane: 0, z: -3.65, x: LANE_X[0] },
          { lane: 2, z: -3.65, x: LANE_X[2] }
        ]
      : [
          { lane: 0, z: -0.95, x: 1.50 },
          { lane: 2, z: -0.95, x: -1.50 },
          { lane: 0, z: -2.20, x: 2.75 },
          { lane: 2, z: -2.20, x: -2.75 }
        ];
    rivals = rivalChars.map((rc, i) => {
      const st = startOffsets[i];
      const sx = st.x !== undefined ? st.x : LANE_X[st.lane];
      rc.char.setTierVisual(0, false);
      rc.char.root.position.set(sx, 0, st.z);
      rc.char.root.rotation.set(0, 0, 0);
      return {
        ...rc,
        lane: st.lane,
        x: sx,
        z: st.z,
        tier: 0,
        speed: TIERS[0].speed,
        slowTimer: 0,
        decisionTimer: 0.45 + rng() * 0.7
      };
    });
  }

  const ui = createUI(uiRoot, {
    onSelectRoom(roomId) {
      loadRoom(roomId);
    },
    onStartRace(roomId) {
      beginRace(roomId, false);
    },
    onReturnMenu() {
      sound.stopCryLoop();
      paused = false;
      countdownTimer = 0;
      ui.showCountdown('');
      mode = 'menu';
      loadRoom(currentRoomId, Boolean(URL_FLAGS.autoStart));
      ui.showMenu(save.wallet, save.stars, currentRoomId, save.bestTimes);
    },
    onToggleMute() {
      sound.setMuted(!sound.muted);
      return sound.muted;
    },
    onTogglePause(forceState) {
      if (mode !== 'racing' || player.crying) return;
      paused = typeof forceState === 'boolean' ? forceState : !paused;
      ui.setPaused(paused);
    },
    onResize: handleResize,
    onLeft() { moveLane(-1); },
    onRight() { moveLane(1); },
    onMoveLane(dir) { moveLane(dir); },
    onJump() { jumpPlayer(); },
    onTurbo() { turboPlayer(); },
    onFeed(kind) {
      if (mode !== 'racing' || !player.crying) return;
      if (kind === 'milk') {
        if (save.wallet < ECONOMY.warmMilkCost) return;
        save.wallet -= ECONOMY.warmMilkCost;
        writeSave(save);
        recoverFromCry(Math.max(1, player.tier), 0, '🍼 Warm Milk! Back in the race!');
      } else if (kind === 'biscuit') {
        if (save.wallet < ECONOMY.goldenBiscuitCost) return;
        save.wallet -= ECONOMY.goldenBiscuitCost;
        writeSave(save);
        recoverFromCry(Math.min(5, player.tier + 1), 2.5, '🍪 Golden Biscuit! +1 Tier + Shield!');
      } else if (kind === 'pacifier') {
        player.pacifierLeft -= 1;
        sound.playPacifierPop(ECONOMY.pacifierTaps - player.pacifierLeft);
        if (player.pacifierLeft <= 0) {
          recoverFromCry(player.tier, 0, '👶 Pacifier worked! Keep crawling!');
        } else {
          ui.updateCryModal(true, save.wallet, player.pacifierLeft);
        }
      }
    }
  });

  function beginRace(roomId, skipCountdown = false) {
    sound.unlock();
    sound.stopCryLoop();
    paused = false;
    ui.setPaused(false);
    particles.clear();
    loadRoom(roomId, true);
    mode = 'racing';
    raceTime = 0;
    ui.showRaceHUD(ROOMS[roomId]);
    const isPortrait = camera.aspect < 0.85;
    camera.position.set(0, isPortrait ? 2.48 : 2.15, isPortrait ? -5.25 : -4.85);
    camera.lookAt(0, isPortrait ? 1.12 : 1.18, 12.2);
    if (skipCountdown) {
      countdownTimer = 0;
      lastCountdownLabel = '';
      turboStartWindow = false;
      turboStartTriggered = false;
      ui.showCountdown('');
    } else {
      countdownTimer = 1.05; // super snappy 3-2-1-GO! (~1.05s total)
      lastCountdownLabel = '';
      turboStartWindow = false;
      turboStartTriggered = false;
    }
  }

  function recoverFromCry(newTier, shieldSec, msg) {
    player.crying = false;
    player.missedGates = 0;
    player.pacifierLeft = ECONOMY.pacifierTaps;
    player.tier = newTier;
    if (shieldSec > 0) {
      player.hasShield = true;
      player.shieldTimer = shieldSec;
    }
    if (newTier === 5) player.turboReady = true;
    playerChar.setTierVisual(player.tier, player.hasShield);
    // Grace period + heroic recovery boost so feeding feels great
    player.cryGraceTimer = 2.5;
    player.boostTimer = Math.max(player.boostTimer, 1.15);
    beastZ = Math.min(beastZ, player.z - 9.5);
    sound.playFeedHappy();
    ui.updateCryModal(false, save.wallet, player.pacifierLeft);
    ui.showToast(msg, 1600);
    particles.burst(player.x, 1.0, player.z, [0xffca3a, 0x38d39f, 0x56b4ff], 22, 5.0);
  }

  function triggerCrying(reasonText = 'Missed rewards! Baby wants a snack!') {
    if (player.crying || mode !== 'racing') return;
    player.crying = true;
    player.pacifierLeft = ECONOMY.pacifierTaps;
    sound.startCryLoop();
    ui.updateCryModal(true, save.wallet, player.pacifierLeft);
    ui.showToast(`😭 ${reasonText}`, 1700);
  }

  // Sync realism switches live
  onSwitchesChange(() => {
    ui.syncSwitchesUI();
    renderer.shadowMap.enabled = SWITCHES.shadows;
    sunLight.castShadow = SWITCHES.shadows;
    scene.environment = SWITCHES.sky ? currentEnvMap : null;
    if (playerChar.skinMat) playerChar.skinMat.emissiveIntensity = SWITCHES.pbr ? 0.10 : 0.0;
    rivalChars.forEach((rc) => {
      if (rc.char.skinMat) rc.char.skinMat.emissiveIntensity = SWITCHES.pbr ? 0.10 : 0.0;
    });
    if (currentWorld) currentWorld.syncSwitches();
    handleResize();
  });

  // Keyboard controls + LEVEL 0..10 live hotkeys
  window.addEventListener('keydown', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      if (!e.repeat) moveLane(-1);
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      if (!e.repeat) moveLane(1);
    } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      if (!e.repeat) jumpPlayer();
    } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE') {
      if (!e.repeat) turboPlayer();
    } else if (e.code === 'Escape' || e.code === 'KeyP') {
      if (!e.repeat && mode === 'racing' && !player.crying) {
        paused = !paused;
        ui.setPaused(paused);
      }
    } else if (e.key >= '0' && e.key <= '9') {
      setLevel(parseInt(e.key, 10));
    } else if (e.key === '-' || e.key === '=' || e.key === '+') {
      setLevel(10);
    }
  });

  function moveLane(dir) {
    if (mode !== 'racing' || player.crying || paused) return;
    const next = Math.max(0, Math.min(2, player.lane + dir));
    if (next !== player.lane) {
      player.lane = next;
      sound.playLaneSwap();
      if (player.y <= 0.05) {
        particles.burst(player.x, 0.12, player.z - 0.1, [0xfff0d6, 0xe8d5be], 4, 2.2, 0.28, 0.55, 5.0);
      }
    }
  }
  function jumpPlayer() {
    if (mode !== 'racing' || player.crying || paused) return;
    // Turbo Start Boost if player taps Hop/Space during '1' or 'GO!'
    if (countdownTimer > 0) {
      if (turboStartWindow && !turboStartTriggered) {
        turboStartTriggered = true;
        player.boostTimer = Math.max(player.boostTimer, 1.5);
        sound.playTurbo();
        ui.showPopup('⚡ TURBO START!', 'turbo');
        particles.burst(player.x, 0.7, player.z, [0xffd166, 0xa855f7, 0xffffff], 18, 4.8, 0.6, 0.95);
      }
      return;
    }
    if (player.y <= 0.04) {
      player.vy = TIERS[player.tier].jumpVel;
      player.jumpBuffer = 0;
      player.squashY = 1.18;
      player.wasAirborne = true;
      sound.playJump();
    } else {
      // 160 ms jump input buffer so tapping Hop right before landing feels silky!
      player.jumpBuffer = 0.16;
    }
  }
  function turboPlayer() {
    if (mode !== 'racing' || player.crying) return;
    if (player.tier === 5 && player.turboReady) {
      player.turboReady = false;
      player.turboTimer = 4.0;
      sound.playTurbo();
      ui.showToast('🚀 ROCKET TURBO BURST!', 1500);
    }
  }

  // Instant Mobile Swipe Gestures (ignores touches starting on buttons/modals)
  const appEl = document.getElementById('app');
  let touchStartX = 0;
  let touchStartY = 0;
  let swipeActive = false;
  let swipeFired = false;

  appEl.addEventListener('touchstart', (e) => {
    if (!e.touches.length || mode !== 'racing' || player.crying) {
      swipeActive = false;
      return;
    }
    if (e.target && e.target.closest && e.target.closest('button, .cry-modal, .finish-modal, .fx-drawer-wrap')) {
      swipeActive = false;
      return;
    }
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
    swipeActive = true;
    swipeFired = false;
  }, { passive: true });

  appEl.addEventListener('touchmove', (e) => {
    if (!swipeActive || swipeFired || !e.touches.length || mode !== 'racing' || player.crying) return;
    const dx = e.touches[0].clientX - touchStartX;
    const dy = e.touches[0].clientY - touchStartY;
    if (Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      swipeFired = true;
      moveLane(dx > 0 ? 1 : -1);
    } else if (dy < -32 && Math.abs(dy) > Math.abs(dx) * 1.15) {
      swipeFired = true;
      jumpPlayer();
    }
  }, { passive: true });

  appEl.addEventListener('touchend', () => {
    swipeActive = false;
    swipeFired = false;
  }, { passive: true });

  function handleResize() {
    const rect = document.getElementById('app').getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width));
    const h = Math.max(240, Math.floor(rect.height));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    post.resize(w, h);
  }
  window.addEventListener('resize', handleResize);

  // ---------------- FIXED TIMESTEP SIMULATION (60 Hz) ----------------
  function stepRace(dt) {
    const room = ROOMS[currentRoomId];
    const ent = currentWorld.entities;
    raceTime += dt;

    // Floor speeding up progressively from speedMin -> speedMax!
    const progress = Math.max(0, Math.min(1, player.z / room.length));
    const floorMult = room.speedMin + (room.speedMax - room.speedMin) * progress;

    // Timers
    if (player.slowTimer > 0) player.slowTimer -= dt;
    if (player.boostTimer > 0) player.boostTimer -= dt;
    if (player.turboTimer > 0) player.turboTimer -= dt;
    if (player.shieldTimer > 0) {
      player.shieldTimer -= dt;
      if (player.shieldTimer <= 0 && player.tier !== 4) {
        player.hasShield = false;
        playerChar.setTierVisual(player.tier, false);
      }
    }

    // Player movement
    if (!player.crying) {
      let targetSpeed = TIERS[player.tier].speed * floorMult;
      if (player.slowTimer > 0) targetSpeed *= 0.52;
      if (player.boostTimer > 0) targetSpeed *= 1.38;
      if (player.turboTimer > 0) targetSpeed *= 1.25;

      // Room signature zones
      for (const zn of ent.zones) {
        if (player.z >= zn.zStart && player.z <= zn.zEnd && Math.abs(player.x - zn.x) < 1.25) {
          if (zn.effect === 'drag') targetSpeed *= 0.78;
          else if (zn.effect === 'boost') targetSpeed *= 1.35;
          else if (zn.effect === 'slip' && Math.random() < dt * 2.5) {
            particles.spawn(player.x, 0.2, player.z, (Math.random() - 0.5) * 3, 2.2, -1, 0xffffff, 0.45, 0.8);
          } else if (zn.effect === 'mist' && Math.random() < dt * 16) {
            particles.spawn(player.x + (Math.random() - 0.5) * 2, 0.4, player.z + 1, 0, 2.8, 0, 0x93c5fd, 0.5, 0.7, 3);
          }
        }
      }

      player.speed += (targetSpeed - player.speed) * Math.min(1, dt * 6);
      player.z += player.speed * dt;

      // Smooth lane lerp
      const targetX = LANE_X[player.lane];
      player.x += (targetX - player.x) * Math.min(1, dt * 16);

      if (player.cryGraceTimer > 0) player.cryGraceTimer = Math.max(0, player.cryGraceTimer - dt);
      if (player.bumpCooldown > 0) player.bumpCooldown = Math.max(0, player.bumpCooldown - dt);
      if (player.jumpBuffer > 0) player.jumpBuffer = Math.max(0, player.jumpBuffer - dt);

      // Snappy jump gravity + landing squash & dust puff + buffered instant hop
      if (player.y > 0 || player.vy > 0) {
        player.vy -= 26 * dt;
        player.y += player.vy * dt;
        if (player.y <= 0) {
          player.y = 0;
          player.vy = 0;
          if (player.wasAirborne) {
            player.wasAirborne = false;
            player.squashY = 0.82;
            particles.burst(player.x, 0.1, player.z, [0xfff2dc, 0xe8d5be], 5, 2.4, 0.30, 0.6, 6.0);
          }
          if (player.jumpBuffer > 0) {
            player.vy = TIERS[player.tier].jumpVel;
            player.jumpBuffer = 0;
            player.squashY = 1.18;
            player.wasAirborne = true;
            sound.playJump();
          }
        }
      }
      // Smoothly spring squash-and-stretch back to 1.0
      player.squashY += (1.0 - player.squashY) * Math.min(1, dt * 14);
      const sxz = 1.0 / Math.sqrt(Math.max(0.7, player.squashY));
      playerChar.root.scale.set(sxz, player.squashY, sxz);

      // Decay coin combo timer
      if (player.comboTimer > 0) {
        player.comboTimer -= dt;
        if (player.comboTimer <= 0) {
          player.comboCount = 0;
          player.comboMult = 1;
        }
      }

      // Rocket sparkle trail
      if (player.tier === 5 && Math.random() < dt * (player.turboTimer > 0 ? 55 : 22)) {
        particles.spawn(
          player.x + (Math.random() - 0.5) * 0.45,
          player.y + 0.35,
          player.z - 1.1,
          (Math.random() - 0.5) * 1.4,
          0.6 + Math.random() * 1.1,
          -3.5,
          player.turboTimer > 0 ? 0xffd166 : 0xff7b00,
          0.45,
          player.turboTimer > 0 ? 1.25 : 0.85,
          1.0
        );
      }
    } else {
      player.speed = 0;
      if (Math.random() < dt * 14) {
        particles.spawn(player.x + (Math.random() - 0.5) * 0.35, 1.0, player.z + 0.2, (Math.random() - 0.5) * 1.6, 1.4, 0.5, 0x7dd3fc, 0.55, 0.75, 8);
      }
    }

    playerChar.root.position.set(player.x, player.y, player.z);
    playerChar.root.rotation.z = THREE.MathUtils.clamp((LANE_X[player.lane] - player.x) * 0.10, -0.24, 0.24);

    // Collisions: Coins
    for (const c of ent.coins) {
      if (c.collected) continue;
      c.mesh.rotation.y += dt * 3.2;
      if (Math.abs(c.z - player.z) < 1.15 && Math.abs(c.x - player.x) < 1.15) {
        c.collected = true;
        c.mesh.visible = false;
        player.coinStreak += 1;
        player.comboCount += 1;
        player.comboTimer = 3.2;
        player.comboMult = player.comboCount >= 14 ? 5 : player.comboCount >= 8 ? 3 : player.comboCount >= 4 ? 2 : 1;
        let bonus = ECONOMY.coinValue * player.comboMult;
        if (player.coinStreak % ECONOMY.streakLength === 0) {
          bonus += ECONOMY.streakBonus;
          ui.showPopup(`🔥 ${player.comboMult}× STREAK! +${bonus}`, 'gold');
        } else if (player.comboMult > 1) {
          ui.showPopup(`+${bonus} (${player.comboMult}×)`, 'gold');
        }
        save.wallet += bonus;
        player.coinsEarned += bonus;
        writeSave(save);
        sound.playCoin(player.comboCount);
        particles.burst(c.x, 0.8, c.z, [0xffd166, 0xfff3b0, 0xffa800], 8, 3.4, 0.45, 0.8);
      }
    }

    // Collisions: Power-Up Gates
    for (const gt of ent.gates) {
      if (gt.collected) continue;
      if (Math.abs(gt.z - player.z) < 1.4 && Math.abs(gt.x - player.x) < 1.35) {
        gt.collected = true;
        gt.passed = true;
        gt.mesh.visible = false;
        player.missedGates = 0;
        const nextTier = Math.min(5, Math.max(player.tier + 1, gt.tierTarget));
        player.tier = nextTier;
        player.hasShield = nextTier === 4 || player.shieldTimer > 0;
        if (nextTier === 5) player.turboReady = true;
        playerChar.setTierVisual(player.tier, player.hasShield);
        sound.playPowerUp(player.tier);
        ui.showPopup(`${TIERS[player.tier].icon} ${TIERS[player.tier].name.toUpperCase()}!`, 'turbo');
        ui.showToast(`${TIERS[player.tier].icon} UPGRADE: ${TIERS[player.tier].name}!`, 1300);
        particles.burst(player.x, 1.1, player.z, [TIERS[player.tier].color, 0xffffff, 0xffca3a], 24, 5.5, 0.75, 1.1);
      } else if (!gt.passed && player.z > gt.z + 2.2) {
        gt.passed = true;
        if (player.cryGraceTimer <= 0) {
          player.missedGates += 1;
          if (player.missedGates >= 2 && !player.crying) {
            triggerCrying('Missed 2 Power-Up Gates!');
          } else {
            ui.showToast('⚠️ Missed a Power-Up! Don\'t miss the next one!', 1200);
          }
        }
      }
    }

    // Collisions: Toy Hurdles
    for (const h of ent.hazards) {
      if (h.moving) {
        const sway = Math.sin(raceTime * 2.4 + h.phase) * 1.1;
        h.mesh.position.x = h.x + sway;
      }
      if (h.hit) continue;
      const hx = h.mesh.position.x;
      if (Math.abs(h.z - player.z) < 1.0 && Math.abs(hx - player.x) < 0.95 && player.y < 0.56) {
        h.hit = true;
        h.mesh.visible = false;
        if (player.hasShield) {
          player.hasShield = false;
          playerChar.setTierVisual(player.tier, false);
          hitStopTimer = 0.04;
          camShake = 0.20;
          sound.playShieldBlock();
          ui.showPopup('🛡️ SHIELD SAVED!', 'shield');
          particles.burst(player.x, 0.7, player.z, [0x38bdf8, 0xffffff], 14, 4.4);
        } else {
          player.slowTimer = 0.95;
          player.coinStreak = 0;
          player.comboCount = 0;
          player.comboMult = 1;
          camShake = 0.36;
          hitStopTimer = 0.05;
          sound.playBonk();
          ui.showToast('💥 Toy Hurdle Bonk!', 850);
          particles.burst(player.x, 0.6, player.z, [0xff595e, 0xffca3a, 0x1982c4], 14, 4.5);
        }
      } else if (!h.hopped && Math.abs(h.z - player.z) < 0.95 && Math.abs(hx - player.x) < 1.15 && player.y >= 0.56) {
        h.hopped = true;
        const hopBonus = ECONOMY.niceHopBonus;
        save.wallet += hopBonus;
        player.coinsEarned += hopBonus;
        writeSave(save);
        player.boostTimer = Math.max(player.boostTimer, 0.55);
        sound.playNiceHop();
        ui.showPopup(`✨ NICE HOP! +${hopBonus}`, 'hop');
        particles.burst(player.x, player.y + 0.3, player.z, [0x38d39f, 0xffd166, 0xffffff], 12, 4.0, 0.5, 0.85);
      }
    }

    // Collisions: Candy Distractions (pull & slow!)
    for (const cd of ent.candies) {
      if (cd.hit) continue;
      cd.mesh.rotation.y += dt * 1.8;
      // Mild candy magnetic pull when nearby (resisted at Tier 3+ Balance Bike)
      const dz = cd.z - player.z;
      if (dz > 0 && dz < 6.5 && player.tier < 3 && !player.crying) {
        const dx = cd.x - player.x;
        if (Math.abs(dx) < 2.2) {
          player.x += Math.sign(dx) * dt * 0.9;
        }
      }
      if (Math.abs(cd.z - player.z) < 1.05 && Math.abs(cd.x - player.x) < 1.05 && player.y < 0.85) {
        cd.hit = true;
        cd.mesh.visible = false;
        player.slowTimer = 1.8;
        player.coinStreak = 0;
        sound.playCandySlow();
        ui.showToast('🍭 Candy Distraction! Sticky slow-down!', 1200);
        particles.burst(cd.x, 1.0, cd.z, [0xff4da6, 0x38e8b0, 0xffffff], 18, 4.2);
      }
    }

    // Helper: pick the cleanest, non-overlapping lane for a rival
    function pickOpenLane(rv) {
      let bestLane = rv.lane;
      let bestScore = -1e9;
      for (let lane = 0; lane < 3; lane++) {
        let score = lane === rv.lane ? 4 : 0;
        const lx = LANE_X[lane];
        // Avoid upcoming toy hurdles
        for (const h of ent.hazards) {
          if (h.hit) continue;
          const dz = h.z - rv.z;
          if (dz > -0.5 && dz < 14 && Math.abs(h.mesh.position.x - lx) < 1.15) {
            score -= 48 * rv.cfg.dodgeSkill;
          }
        }
        // Avoid candies (weighted by candyResist)
        for (const cd of ent.candies) {
          if (cd.hit) continue;
          const dz = cd.z - rv.z;
          if (dz > 0 && dz < 12 && cd.lane === lane) {
            score -= 22 * rv.cfg.candyResist;
          }
        }
        // Seek upcoming power-up gate
        for (const gt of ent.gates) {
          if (gt.collected) continue;
          const dz = gt.z - rv.z;
          if (dz > 1.5 && dz < 24 && gt.lane === lane) {
            score += 26 * rv.cfg.gateSeek;
          }
        }
        // Strongly avoid lanes already occupied by player or another rival nearby!
        if (Math.abs(player.z - rv.z) < 3.4 && (player.lane === lane || Math.abs(player.x - lx) < 1.3)) {
          score -= 70;
        }
        for (const other of rivals) {
          if (other === rv) continue;
          if (Math.abs(other.z - rv.z) < 3.4 && (other.lane === lane || Math.abs(other.x - lx) < 1.3)) {
            score -= 75;
          }
        }
        score += (Math.random() - 0.5) * 4;
        if (score > bestScore) {
          bestScore = score;
          bestLane = lane;
        }
      }
      return bestLane;
    }

    // Update 4 Rival AI Babies
    for (const rv of rivals) {
      rv.decisionTimer -= dt;
      if (rv.decisionTimer <= 0) {
        rv.decisionTimer = 0.45 + Math.random() * 0.55;
        rv.lane = pickOpenLane(rv);
      }

      // Auto-upgrade rival tiers along track progress
      const rProg = Math.max(0, Math.min(1, rv.z / room.length));
      const desiredTier = Math.min(5, Math.floor(rProg * 5.2 * rv.cfg.gateSeek));
      if (desiredTier > rv.tier) {
        rv.tier = desiredTier;
        rv.char.setTierVisual(rv.tier, rv.tier === 4);
      }

      let rSpeed = TIERS[rv.tier].speed * floorMult * rv.cfg.baseSkill;
      // Gentle rubber-banding for Zoya to keep final 100m thrilling!
      if (rv.cfg.rubberBand) {
        const gap = player.z - rv.z;
        rSpeed *= Math.max(0.88, Math.min(1.16, 1 + gap * 0.008));
      }
      if (rv.slowTimer > 0) {
        rv.slowTimer -= dt;
        rSpeed *= 0.65;
      }
      rv.speed += (rSpeed - rv.speed) * Math.min(1, dt * 4);
      rv.z += rv.speed * dt;
      rv.x += (LANE_X[rv.lane] - rv.x) * Math.min(1, dt * 8);
    }

    // Hard Baby-to-Baby Separation Solver (2 passes -> ZERO mesh overlap!)
    const MIN_SEP_X = 1.25;
    const MIN_SEP_Z = 1.65;
    for (let iter = 0; iter < 2; iter++) {
      // 1) Player <-> Rival separation (never hijacks player's chosen lane; rival yields cleanly!)
      for (const rv of rivals) {
        const dx = rv.x - player.x;
        const dz = rv.z - player.z;
        if (Math.abs(dx) < MIN_SEP_X && Math.abs(dz) < MIN_SEP_Z) {
          // Nudge rival to an open adjacent lane if available
          const openLane = pickOpenLane(rv);
          if (openLane !== player.lane) rv.lane = openLane;
          // Push rival cleanly outside the Z clearance envelope
          const pushDir = dz >= 0 ? 1 : -1;
          rv.z = player.z + pushDir * (MIN_SEP_Z + 0.06);
          // Slight playful bump feedback
          if (iter === 0 && player.bumpCooldown <= 0 && !player.crying) {
            player.bumpCooldown = 0.65;
            particles.burst((player.x + rv.x) * 0.5, 0.7, (player.z + rv.z) * 0.5, [0xfff3b0, 0xffb38a], 6, 2.4, 0.35, 0.6);
          }
        }
      }
      // 2) Rival <-> Rival separation
      for (let i = 0; i < rivals.length; i++) {
        for (let j = i + 1; j < rivals.length; j++) {
          const a = rivals[i];
          const b = rivals[j];
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          if (Math.abs(dx) < MIN_SEP_X && Math.abs(dz) < MIN_SEP_Z) {
            // Trailing rival yields in Z and looks for an open lane
            if (a.z >= b.z) {
              b.z = a.z - (MIN_SEP_Z + 0.06);
              if (b.lane === a.lane) b.lane = pickOpenLane(b);
            } else {
              a.z = b.z - (MIN_SEP_Z + 0.06);
              if (a.lane === b.lane) a.lane = pickOpenLane(a);
            }
          }
        }
      }
    }

    // Apply final rival transforms & smooth banking lean
    for (const rv of rivals) {
      rv.char.root.position.set(rv.x, 0, rv.z);
      rv.char.root.rotation.z = THREE.MathUtils.clamp((LANE_X[rv.lane] - rv.x) * 0.09, -0.22, 0.22);
    }

    // Crumble Beast elastic chase AI!
    const beastTargetSpeed = player.crying
      ? 3.2
      : TIERS[Math.min(4, player.tier)].speed * floorMult * 0.94;
    const distBehind = player.z - beastZ;
    let bSpeed = beastTargetSpeed;
    if (!player.crying && distBehind > 17) bSpeed *= 1.35; // Keep tension visible
    if (!player.crying && distBehind < 6.5) bSpeed *= 0.82; // Let player escape if running well
    beastZ += bSpeed * dt;
    if (!player.crying && (player.z - beastZ) < 6.0) {
      camShake = Math.max(camShake, 0.055 * (1 - (player.z - beastZ) / 6.0));
    }
    beastChar.root.position.set(
      player.x * 0.55 + Math.sin(raceTime * 2.2) * 0.5,
      0,
      beastZ
    );

    // Flying cookie crumbs behind Crumble Beast
    if (Math.random() < dt * 24) {
      particles.spawn(
        beastChar.root.position.x + (Math.random() - 0.5) * 2.0,
        1.2 + Math.random() * 1.1,
        beastZ + 0.5,
        (Math.random() - 0.5) * 2.5,
        1.5 + Math.random() * 1.8,
        -1.5,
        Math.random() > 0.35 ? 0xd49252 : 0x2a140a,
        0.65,
        1.1,
        9.0
      );
    }

    // Check if Crumble Beast caught player
    if (player.z - beastZ < 2.2) {
      mode = 'caught';
      sound.stopCryLoop();
      sound.playBeastRumble();
      ui.showFinish({
        place: 5,
        timeSec: raceTime,
        reward: player.coinsEarned,
        stars: 0,
        roomName: room.name,
        bestTimeSec: save.bestTimes ? save.bestTimes[currentRoomId] : null,
        isNewBest: false,
        caughtByBeast: true
      });
      return;
    }

    // Check Finish Line -> Slow-Motion Mother's Hug Finale!
    if (player.z >= currentWorld.finishZ) {
      mode = 'hug';
      sound.playMothersHug();
      const aheadCount = rivals.filter((r) => r.z > player.z).length;
      finishPlace = aheadCount + 1;
      const prize = ECONOMY.finishRewards[Math.min(finishPlace - 1, 4)];
      const stars = finishPlace === 1 ? 3 : finishPlace === 2 ? 2 : 1;
      save.wallet += prize;
      save.stars[currentRoomId] = Math.max(save.stars[currentRoomId] || 0, stars);
      if (!save.bestTimes) save.bestTimes = {};
      const prevBest = save.bestTimes[currentRoomId];
      const isNewBest = !prevBest || raceTime < prevBest;
      if (isNewBest) save.bestTimes[currentRoomId] = Number(raceTime.toFixed(2));
      writeSave(save);

      // Position Mom (right) & Pookie (left) side-by-side cheek-to-cheek at nearly equal Z so BOTH smiling faces are 100% clear!
      const hugCenterZ = currentWorld.finishZ + 5.82;
      motherChar.root.position.set(-0.40, 0, hugCenterZ + 0.34);
      motherChar.root.rotation.set(0, -0.14, 0);

      player.x = 0.30;
      player.y = 0.22;
      player.z = hugCenterZ - 0.02;
      player.crying = false;
      playerChar.setTierVisual(0, false);
      playerChar.root.position.set(player.x, player.y, player.z);
      playerChar.root.rotation.set(0, Math.PI + 0.16, 0);

      particles.burstConfetti(0, 2.25, hugCenterZ, 95, true);

      ui.showFinish({
        place: finishPlace,
        timeSec: raceTime,
        bestTimeSec: save.bestTimes[currentRoomId],
        isNewBest,
        reward: prize + player.coinsEarned,
        stars,
        roomName: room.name,
        caughtByBeast: false
      });
      return;
    }

    // Compute live ranking + OVERTAKE! celebration
    const place = 1 + rivals.filter((r) => r.z > player.z).length;
    if (place < prevPlace && raceTime > 2.0) {
      sound.playOvertake();
      ui.showPopup('🔥 OVERTAKE!', 'overtake');
    }
    prevPlace = place;

    const speedLineAmt = player.turboTimer > 0
      ? 0.95
      : player.boostTimer > 0
        ? 0.65
        : Math.max(0, Math.min(0.6, (player.speed - 17.5) / 10));

    hudAccum += dt;
    if (hudAccum >= 0.08) {
      hudAccum = 0;
      ui.updateHUD({
        place,
        tier: player.tier,
        speed: player.speed,
        comboMult: player.comboMult,
        comboCount: player.comboCount,
        paused,
        speed: player.speed,
        wallet: save.wallet,
        progress,
        beastProgress: Math.max(0, beastZ / room.length),
        distLeft: room.length - player.z,
        beastClose: (player.z - beastZ) < 8.5,
        turboReady: player.turboReady,
        comboMult: player.comboMult,
        comboCount: player.comboCount,
        speedLineAmt
      });
    }
  }

  // ---------------- MAIN RENDER LOOP ----------------
  let lastNow = performance.now();
  let accum = 0;
  const FIXED_DT = 1 / 60;

  function frame(now) {
    requestAnimationFrame(frame);
    const rawDt = Math.min(0.1, (now - lastNow) / 1000);
    lastNow = now;

    const timeScale = mode === 'hug' ? 0.35 : 1.0;
    const dt = rawDt * timeScale;
    animTime += dt;

    if (paused && mode === 'racing') {
      // Frozen while paused; still render crisp frame
    } else if (mode === 'racing' && countdownTimer > 0) {
      countdownTimer -= rawDt;
      const lbl = countdownTimer > 0.70 ? '3' : countdownTimer > 0.35 ? '2' : countdownTimer > 0.0 ? '1' : 'GO!';
      turboStartWindow = countdownTimer <= 0.42;
      if (lbl !== lastCountdownLabel) {
        lastCountdownLabel = lbl;
        ui.showCountdown(lbl);
        sound.playCountdown(lbl === 'GO!' ? 'GO' : parseInt(lbl, 10));
      }
      if (countdownTimer <= 0) {
        countdownTimer = 0;
        window.setTimeout(() => ui.showCountdown(''), 340);
      }
    } else if (hitStopTimer > 0) {
      hitStopTimer -= rawDt;
    } else if (mode === 'racing') {
      accum += rawDt;
      while (accum >= FIXED_DT) {
        stepRace(FIXED_DT);
        accum -= FIXED_DT;
        if (mode !== 'racing') break;
      }
    }

    // Floating sunlit golden dust motes in volumetric light! (skip in hug mode for clean portrait & higher FPS)
    if (mode !== 'hug' && SWITCHES.volumetric && SWITCHES.instancing && Math.random() < rawDt * 18) {
      particles.spawn(
        player.x + (Math.random() - 0.5) * 9.0,
        0.9 + Math.random() * 3.8,
        player.z + 2 + Math.random() * 14,
        (Math.random() - 0.5) * 0.25,
        0.12 + Math.random() * 0.18,
        (Math.random() - 0.5) * 0.25,
        0xfff2c2,
        1.8,
        0.38,
        -0.08
      );
    }

    // Update character animations (skip off-screen rivals & beast during hug for higher FPS)
    const pAnimSpeed = mode === 'menu' ? 0 : player.speed;
    playerChar.updateAnim(animTime, pAnimSpeed, player.tier, player.crying, mode === 'hug', player.turboTimer > 0, player.y);
    if (mode !== 'hug') {
      for (const rv of rivals) {
        rv.char.updateAnim(animTime, mode === 'menu' ? 0 : rv.speed, rv.tier, false, false, false);
      }
      beastChar.updateAnim(animTime);
    }
    motherChar.updateAnim(animTime, mode === 'hug');
    particles.update(dt);

    // Keep shadow frustum locked smoothly around player
    const focusZ = mode === 'hug' ? currentWorld.finishZ + 5.5 : player.z;
    sunLight.position.set(-22, 24, focusZ + 12);
    sunLight.target.position.set(0, 0, focusZ + 6);

    // Camera choreography
    if (mode === 'menu') {
      const orbitA = Math.sin(animTime * 0.35) * 0.22;
      camera.position.set(Math.sin(orbitA) * 3.4, 1.52, 4.35);
      camera.lookAt(0, 0.92, -2.2);
      camera.fov += (48 - camera.fov) * 0.08;
      camera.updateProjectionMatrix();
    } else if (mode === 'hug') {
      // Heartwarming front-3/4 close-up portrait: BOTH Mom's smiling face & Pookie's happy face clearly visible cheek-to-cheek!
      const cz = currentWorld.finishZ + 5.82;
      const sway = Math.sin(animTime * 0.45) * 0.12;
      camera.position.set(-0.04 + sway, 1.34, cz - 2.85);
      camera.lookAt(-0.02, 1.04, cz);
      camera.fov += (40 - camera.fov) * 0.18;
      camera.updateProjectionMatrix();
      // Gentle side-framed celebration confetti (never blocking faces!)
      if (Math.random() < rawDt * 2.2) {
        particles.burstConfetti(0, 2.2, cz, 5, true);
      }
    } else {
      // Dynamic chase camera with speed FOV kick & subtle bonk shake
      if (camShake > 0) camShake = Math.max(0, camShake - rawDt * 1.6);
      const sx = (Math.random() - 0.5) * camShake;
      const sy = (Math.random() - 0.5) * camShake;
      if (player.crying) {
        // Dramatic close front-3/4 camera: shows sitting crying baby's face + sculpted Crumble Beast behind!
        const targetCamX = player.x + 1.85 + sx;
        const targetCamY = 1.62 + sy;
        const targetCamZ = player.z + 3.65;
        camera.position.x += (targetCamX - camera.position.x) * Math.min(1, rawDt * 12);
        camera.position.y += (targetCamY - camera.position.y) * Math.min(1, rawDt * 12);
        camera.position.z += (targetCamZ - camera.position.z) * Math.min(1, rawDt * 12);
        camera.lookAt(player.x * 0.45 - 0.15, 0.96, player.z - 1.8);
      } else {
        // Pro-gamer dynamic chase camera: crisp obstacle sightlines on both desktop & portrait mobile!
        const isPortrait = camera.aspect < 0.85;
        const targetCamX = player.x * 0.58 + sx;
        const targetCamY = (isPortrait ? 2.48 : 2.15) + player.y * 0.28 + sy;
        const targetCamZ = player.z - (isPortrait ? 5.25 : 4.85);
        camera.position.x += (targetCamX - camera.position.x) * Math.min(1, rawDt * 9);
        camera.position.y += (targetCamY - camera.position.y) * Math.min(1, rawDt * 9);
        camera.position.z += (targetCamZ - camera.position.z) * Math.min(1, rawDt * 12);
        camera.lookAt(player.x * 0.36, (isPortrait ? 1.12 : 1.18) + player.y * 0.20, player.z + 12.2);
      }

      const portraitFovBoost = camera.aspect < 0.85 ? 8 : 0;
      const targetFov = 56 + portraitFovBoost + Math.max(0, (player.speed - 5) * 0.90) + (player.turboTimer > 0 ? 10 : 0);
      camera.fov += (targetFov - camera.fov) * Math.min(1, rawDt * 5);
      camera.updateProjectionMatrix();
    }

    // v6 Distance culling: only render ~105m corridor window around camera/player!
    if (currentWorld) {
      currentWorld.cull(mode === 'menu' ? 0 : focusZ, mode === 'hug');
    }

    const speedFactor = mode === 'racing'
      ? Math.max(0, (player.speed - 8.0) / 13) + (player.turboTimer > 0 ? 0.55 : 0)
      : 0;
    const turboFactor = mode === 'racing' && player.turboTimer > 0 ? 1.0 : 0.0;
    const dofFactor = mode === 'menu' ? 0.55 : mode === 'hug' ? 0.22 : 0.0;
    const fps = post.render(rawDt, { speedFactor, turboFactor, dofFactor, hugMode: mode === 'hug', time: animTime });
    if (Math.random() < 0.1) ui.updateFPS(fps);
  }

  // Expose deterministic test/inspection hook for Playwright verification & snaps
  window.__POOKIE__ = {
    getState: () => {
      camera.updateMatrixWorld();
      _projVec.set(player.x, player.y + 0.5, player.z).project(camera);
      const allBabies = [{ id: 'player', x: player.x, z: player.z }, ...rivals.map((r) => ({ id: r.cfg.id, x: r.x, z: r.z }))];
      let minBabyDist = Infinity;
      let minPair = null;
      for (let i = 0; i < allBabies.length; i++) {
        for (let j = i + 1; j < allBabies.length; j++) {
          const d = Math.hypot(allBabies[i].x - allBabies[j].x, allBabies[i].z - allBabies[j].z);
          if (d < minBabyDist) {
            minBabyDist = d;
            minPair = [allBabies[i].id, allBabies[j].id];
          }
        }
      }
      return {
        mode,
        roomId: currentRoomId,
        tier: player.tier,
        speed: player.speed,
        comboMult: player.comboMult,
        comboCount: player.comboCount,
        paused,
        lane: player.lane,
        x: player.x,
        y: player.y,
        z: player.z,
        screenX: _projVec.x, // -1 = far screen left, +1 = far screen right
        beastZ,
        crying: player.crying,
        wallet: save.wallet,
        level: SWITCHES.LEVEL,
        minBabyDist,
        minPair,
        rivals: rivals.map((r) => ({ id: r.cfg.id, lane: r.lane, x: r.x, z: r.z, tier: r.tier }))
      };
    },
    setLevel,
    loadRoom: (id) => { loadRoom(id, false); if (mode === 'menu') ui.showMenu(save.wallet, save.stars, id); },
    startRace: (id = 0, skipCountdown = true) => {
      beginRace(id, skipCountdown);
    },
    setQuality,
    togglePause: (p) => {
      if (mode !== 'racing') return;
      paused = typeof p === 'boolean' ? p : !paused;
      ui.setPaused(paused);
    },
    getPerf: () => ({
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      quality: SWITCHES.quality,
      fps: post.getFPS()
    }),
    setTier: (t, turbo = false) => {
      player.tier = Math.max(0, Math.min(5, t));
      player.hasShield = player.tier === 4;
      player.turboReady = player.tier === 5;
      if (turbo && player.tier === 5) player.turboTimer = 4.0;
      playerChar.setTierVisual(player.tier, player.hasShield);
    },
    jumpToZ: (z, beastOffset = 10) => {
      player.z = z;
      beastZ = z - beastOffset;
      player.missedGates = 0;
      if (currentWorld) {
        for (const g of currentWorld.entities.gates) {
          if (g.z < z + 2) g.passed = true;
        }
      }
      playerChar.root.position.set(player.x, player.y, player.z);
      beastChar.root.position.set(player.x * 0.4, 0, beastZ);
    },
    triggerCry: () => {
      beastZ = player.z - 5.4;
      beastChar.root.position.set(-0.35, 0, beastZ);
      triggerCrying('Missed rewards! Feed Pookie!');
      camera.position.set(player.x + 1.85, 1.62, player.z + 3.65);
      camera.lookAt(player.x * 0.45 - 0.15, 0.96, player.z - 1.8);
    },
    waitForAssets: () => modelsPromise,
    triggerHug: () => {
      if (raceTime < 1.0) raceTime = 36.4;
      player.z = currentWorld.finishZ + 0.5;
      stepRace(0.016);
      const cz = currentWorld.finishZ + 5.82;
      camera.position.set(-0.04, 1.34, cz - 2.85);
      camera.fov = 40;
      camera.lookAt(-0.02, 1.04, cz);
      camera.updateProjectionMatrix();
    }
  };

  // Boot!
  loadRoom(currentRoomId);
  handleResize();
  if (URL_FLAGS.autoStart) {
    mode = 'racing';
    ui.showRaceHUD(ROOMS[currentRoomId]);
  } else {
    ui.showMenu(save.wallet, save.stars, currentRoomId, save.bestTimes);
  }
  requestAnimationFrame(frame);
}
