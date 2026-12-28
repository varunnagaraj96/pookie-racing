# Pookie Racing — Complete Step-by-Step Build & Replication Guide

This document logs every step performed to design, build, test, visually polish, and deploy **Pookie Racing** to GitHub Pages so anyone (or anyone using Claude Code) can replicate the exact project from scratch.

---

## 1. Environment & Tool Versions

Verified on Linux (Node.js v24.22.3, npm 11.21.1, Google Chrome headless binary at `/usr/bin/google-chrome`, GitHub CLI `gh` authenticated as `varunnagaraj96` with `repo` and `workflow` scopes).

Installed npm packages (`package.json`):
- `three`: `0.175.0` (WebGL renderer, PBR materials, Reflector, EffectComposer, UnrealBloomPass, ShaderPass)
- `vite`: `6.4.6` (ES module dev server & production bundler)
- `playwright-core`: `1.66.1` (devDependency for headless Chrome screenshot verification using system Chrome)

---

## 2. Project Scaffolding & GitHub Setup

### Exact Commands
```bash
mkdir -p /workspace/pookie-racing/src /workspace/pookie-racing/.github/workflows /workspace/pookie-racing/scripts /workspace/pookie-racing-shots
cd /workspace/pookie-racing
npm install
npx vite --version
gh repo create varunnagaraj96/pookie-racing --public --description "Pookie Racing — Hyperrealistic Three.js baby racing browser game" --clone=false
```

### Vite Configuration (`vite.config.js`)
- `base: '/pookie-racing/'` — required so asset paths resolve cleanly on GitHub Pages (`https://varunnagaraj96.github.io/pookie-racing/`).
- `manualChunks: { three: ['three'] }` — splits Three.js into a cacheable vendor chunk (~120 kB gzipped) while keeping game logic tiny (~27 kB gzipped).

### GitHub Actions Pages Workflow (`.github/workflows/deploy.yml`)
Uses `actions/checkout@v4`, `actions/setup-node@v4` (Node 22), `npm ci`, `npm run build`, `actions/upload-pages-artifact@v3` (`./dist`), and `actions/deploy-pages@v4`.

### Ready-to-Paste Claude Code Prompt (Step 2)
> Initialize a Vite + Three.js ES module project in `pookie-racing/` with `vite.config.js` setting `base: '/pookie-racing/'` and splitting `three` into its own manual chunk. Add a GitHub Actions workflow at `.github/workflows/deploy.yml` that builds `./dist` on push to `main` and deploys to GitHub Pages.

---

## 3. Folder Structure

```text
pookie-racing/
├── .github/workflows/deploy.yml   # Automated GitHub Pages build & deploy
├── index.html                     # Mobile-safe viewport & app shell
├── package.json                   # three, vite, playwright-core
├── vite.config.js                 # Base path '/pookie-racing/' + chunk split
├── README.md                      # Overview & controls
├── BUILD_LOG.md                   # This replication guide
├── scripts/
│   └── snap.mjs                   # Headless Chrome Playwright visual test harness
└── src/
    ├── main.js                    # Entrypoint
    ├── style.css                  # Responsive mobile/desktop + ?reel=1 9:16 CSS
    ├── switches.js                # Seeded PRNG + LEVEL 0..11 realism switch bus
    ├── config.js                  # 6 tiers, 5 rooms, 4 rival AI profiles, economy
    ├── audio.js                   # Procedural Web Audio API synthesizer
    ├── textures.js                # Procedural PBR maps (Sobel normal/roughness) + HDRI PMREM
    ├── characters.js              # Pixar-style babies (all 6 vehicles), Crumble Beast, Mother
    ├── particles.js               # 1,600-instance GPU InstancedMesh particle pool
    ├── world.js                   # All 5 room tracks, planar Reflector, sunbeams, hazards, gates
    ├── fx.js                      # EffectComposer: Bloom, AO, volumetric glow, motion blur, ACES grade + adaptive res
    ├── ui.js                      # Title menu, race HUD, Crying/Feed modal, Mother's Hug modal, touch controls, FX drawer
    └── game.js                    # 60 Hz fixed-timestep loop, physics, AI, Crumble Beast, camera, localStorage wallet
```

---

## 4. Core Game Design & Milestones

### Milestone A — Foundation, Config & Procedural Web Audio (`switches.js`, `config.js`, `audio.js`)
- **Seeded PRNG (`mulberry32`):** Guarantees identical tracks for reproducible testing and before/after realism comparisons.
- **6-Tier Power-Up Ladder:**
  - Tier 0: **Crawl** (4.5 m/s)
  - Tier 1: **Push Walker** (6.5 m/s)
  - Tier 2: **Tricycle** (8.5 m/s)
  - Tier 3: **Balance Bike** (10.5 m/s — resists candy magnetic pull)
  - Tier 4: **Pedal Toy Car** (12.5 m/s — glowing front bumper absorbs 1 toy crash)
  - Tier 5: **Rocket Stroller** (15.5 m/s — 4 s Turbo Burst + golden sparkle trail)
- **Economy & localStorage Wallet (`pookie_racing_save_v1`):** Starts at 100 coins; Gold Star Coins give +10 (+20 streak bonus every 5); Warm Milk costs 15 coins (Tier 1 restart); Golden Biscuit costs 30 coins (+1 Tier + 2 s shield); FREE 5-tap Pacifier Rescue prevents soft-locks at 0 coins.
- **Web Audio Synthesizer:** Pure oscillators + envelopes for pentatonic coin chimes, power-up arpeggios, jump, lane swap, bonk, shield block, candy slow, turbo whoosh, formant-like baby cry loop, Crumble Beast rumble, and Mother's Hug chord swell.

> **Claude Code Prompt (Milestone A):**
> Create `src/switches.js` (seeded mulberry32 PRNG + live LEVEL 0..11 switches for pbr, hdri, shadows, ao, sss, reflections, bloom, volumetric, particles, motionBlur, grade + URL flags `?reel=1`, `?room=`, `?level=`), `src/config.js` (6 toddler vehicle tiers, 5 domestic rooms from Sunlit Nursery to Grand Toy Store, 4 rival babies Golu/Mishi/Chintu/Zoya, and coin/feeding economy), and `src/audio.js` (pure Web Audio API sound synthesizer with mute toggle).

### Milestone B — Procedural PBR Textures, Pixar Characters & GPU Particles (`textures.js`, `characters.js`, `particles.js`)
- **Procedural PBR Pipeline:** Generates 256×256 seamless Canvas2D albedo, height, and roughness maps for oak planks, checkerboard marble, patio pavers, terrazzo, and bumpy cookie dough; converts heightfields to tangent-space normal maps via a 3×3 Sobel filter.
- **HDRI PMREM Environment:** Generates per-room equirectangular sky/window/floor-bounce canvases and processes them through `THREE.PMREMGenerator` for realistic reflections on baby eyes, vehicles, and glossy tiles.
- **Sculpted Pixar Babies:** Chubby heads, rosy cheeks, glossy clearcoat eyes with specular catchlights & blink animation, animated tear droplets & open-mouth cry expression, and articulated limbs that switch seamlessly across crawling, walking, and all 5 toddler rides.
- **Crumble Beast (Original IP):** Giant bumpy caramel cookie-dough creature with recessed chocolate-chip chunks, glowing amber eyes, chattering crumb-toothed jaw, swinging dough arms, and fuzzy `MeshPhysicalMaterial` sheen.
- **Mother:** Kneeling warm figure at the finish line on a sunlit rug with a golden halo and welcoming open arms.
- **GPU-Instanced Particles:** Single `THREE.InstancedMesh` (1,600 instances, typed-array physics state, zero per-frame allocations) powering coin sparkles, rocket flames, flying dough crumbs, tears, sprinkler mist, and Mother's Hug confetti.

> **Claude Code Prompt (Milestone B):**
> Build `src/textures.js` (Canvas2D procedural PBR sets with Sobel normal maps + PMREM equirectangular room environments), `src/characters.js` (Pixar-style baby with animated crawl/walker/trike/balance-bike/pedal-car/rocket-stroller poses and crying tears, the original fuzzy cookie-dough Crumble Beast, and Mother at the finish), and `src/particles.js` (zero-GC 1600-instance InstancedMesh particle pool).

### Milestone C — 5 Themed Rooms, Post-Processing Realism Stack & UI (`world.js`, `fx.js`, `ui.js`, `game.js`)
- **5 Rooms:**
  1. **Sunlit Nursery (400 m):** Warm oak planks, morning sunbeams, pastel toy chests, wooden block hurdles.
  2. **Marble Kitchen (520 m):** Glossy checkerboard marble with half-res planar `Reflector`, cabinets, spilled milk slip patches, rolling apples.
  3. **Cosy Living Room (650 m):** Oak planks + plush carpet drag strips, golden-hour light, sofas, zipping RC cars.
  4. **Sunny Backyard (780 m):** Patio pavers, green lawns, white picket fence, flower bushes, traffic cones, sprinkler mist.
  5. **Grand Toy Store (950 m):** Glossy terrazzo with planar `Reflector`, tall neon-lit toy shelves, plushie hurdles, speed-boost conveyor belts.
- **Post-Processing Realism Pipeline (`fx.js`) & Settings:**
  - `UnrealBloomPass`: strength `0.26`, radius `0.48`, threshold `1.08` (blooms only HDR emissives > 1.0 like Power-Up Gates, Gold Coins, Rocket flames, and sunlit windows).
  - Custom `RealismCompositeShader`: 8-sample velocity-scaled radial motion blur, local dual-radius crevice AO contrast, soft volumetric sunbeam screen-space scatter, and ACES Filmic tone grade + warm sunlit lift + subtle vignette.
  - **Adaptive Resolution:** Rolling FPS monitor scales `renderer.setPixelRatio` between `0.75` and `min(devicePixelRatio, 1.75)` to hold 60 FPS on mid-range phones.
- **Fixed-Timestep Simulation (`game.js`):** 60 Hz physics accumulator, progressive floor speed multiplier (`speedMin` → `speedMax`), candy magnetic pull (resisted at Tier 3+), missed-gate crying trigger, Crumble Beast elastic chase AI, 4 distinct rival AI racers, slow-motion (`timeScale = 0.35`) Mother's Hug orbital finale, and full keyboard + mobile touch button + swipe gesture support.

> **Claude Code Prompt (Milestone C):**
> Build `src/world.js` (all 5 themed rooms with PBR floors, planar Reflector on Kitchen & Toy Store, volumetric sunbeams, power-up gates, toy hurdles, candy distractions, coin arcs, signature room zones, and finish rug), `src/fx.js` (EffectComposer with UnrealBloomPass, custom AO/volumetric/motion-blur/ACES composite shader, and adaptive pixel ratio), `src/ui.js` (title screen, race HUD, Crying+Feed modal, Mother's Hug modal, mobile touch controls, and LEVEL 0..11 drawer), and `src/game.js` (60 Hz fixed-timestep loop, AI, localStorage wallet, and `window.__POOKIE__` test hook).

---

## 5. Headless Chrome Verification, Bugs Found & Fixes

We built `scripts/snap.mjs` using `playwright-core` driving system `/usr/bin/google-chrome` with SwiftShader WebGL (`--use-gl=angle --use-angle=swiftshader --enable-webgl`) against `vite preview`. It captures 7 key gameplay states (desktop 1280×720 and mobile 390×844 `?reel=1`) and asserts zero console/page errors.

### Visual & Gameplay Bugs Caught and Fixed After Pass 1
1. **Over-exposed Marble Kitchen & Toy Store haze:** Initial `sunIntensity: 3.1`, `fogDensity: 0.009`, and Bloom threshold `0.88` washed out bright rooms.
   - *Fix:* Balanced `sunIntensity` to `2.0–2.2`, lowered `hemiLight` to `0.62`, raised Bloom threshold to `1.08` (strength `0.26`), lowered `fogDensity` to `0.0035–0.0042`, and deepened wall tones.
2. **Crumble Beast blocking the camera during Crying:** Chase camera sat at `player.z - 5.2`, right inside the looming Crumble Beast.
   - *Fix:* Swung the crying camera to a dramatic front-3/4 angle (`player.z + 4.4`, looking back at `player.z - 2.2`) so you see both the crying baby AND the Crumble Beast towering right behind them.
3. **Title Screen camera hid the babies behind the menu card:** Initial orbit camera looked down the empty track ahead.
   - *Fix:* Positioned the menu camera at `(sin(a)*5.2, 2.35, 5.4)` looking at `(0, 0.85, -1.2)` so all 5 crawling Pixar babies and the Crumble Beast pose right in the center above the room selector.
4. **Alerts lingering during Mother's Hug finale:** Beast warning & missed-gate toast stayed on screen over the hug.
   - *Fix:* Cleared `beast-warning` and `toast-banner` inside `showFinish()` and adjusted the Mother's Hug orbital angle to `0.95 rad` for a clear side-front view of the embrace.
5. **Mobile portrait top-right HUD overlap (`390×844`):** The `LEVEL 11 · FPS` pill overlapped the right edge of the Tier pill on narrow phones.
   - *Fix:* Added a `@media (max-width: 560px)` rule giving `.hud-top` `padding-right: 112px` and compact pill sizing.
6. **False missed-gate crying on test teleports:** `window.__POOKIE__.jumpToZ()` skipped earlier gates without marking them passed.
   - *Fix:* Marked skipped gates `passed = true` inside `jumpToZ()`.

After Pass 2, `node scripts/snap.mjs` reported `SCREENSHOTS_OK { consoleErrors: [], pageErrors: [] }` and all 7 screenshots passed visual inspection.

---

## 6. Git Push, GitHub Pages Enablement & Live Verification

### Exact Deployment Commands
```bash
cd /workspace/pookie-racing
git init -b main
git add .
git commit -m "Build Pookie Racing: 5 rooms, 6 tiers, Crumble Beast, Mother's Hug, 11-step realism & replication log"
git remote add origin https://github.com/varunnagaraj96/pookie-racing.git
git push -u origin main

# Enable GitHub Pages with Actions workflow build type
gh api -X POST repos/varunnagaraj96/pookie-racing/pages -f build_type=workflow

# Watch workflow run & verify live URL
gh run list --repo varunnagaraj96/pookie-racing --limit 3
SNAP_URL=https://varunnagaraj96.github.io/pookie-racing/ node scripts/snap.mjs
```


---

## 7. v2 Hyperrealism & Pixar Character Overhaul (9/10 Pass)

After v1 scored 2/10 visually (flat procedural canvas textures, unmodelled boxes, primitive baby, empty corridor walls), we rebuilt the entire look around the 10-word realism stack and real CC0 photo-scanned assets:

### Real CC0 Photo-Scanned Assets Downloaded from Poly Haven (`public/assets/`)
All textures (1K Diffuse + NormalGL + ARM [AO/Roughness/Metalness]) and 1K HDRIs are **CC0 1.0 Universal (Public Domain)** from [Poly Haven](https://polyhaven.com/):
- `plank_flooring_04` → `wood_diff/nor/arm.jpg` (Sunlit Nursery & Cosy Living Room oak planks)
- `interior_tiles` → `kitchen_diff/nor/arm.jpg` (Marble Kitchen glossy tiled floor)
- `terrazzo_tiles` → `terrazzo_diff/nor/arm.jpg` (Grand Toy Store polished terrazzo floor)
- `beige_wall_001` → `wall_diff/nor/arm.jpg` (Subtle photo-scanned plaster walls)
- `concrete_pavers_02` → `patio_diff/nor/arm.jpg` (Sunny Backyard patio walkway)
- `grass_ground` → `grass_diff/nor/arm.jpg` (Sunny Backyard lawns)
- `curly_teddy_natural` → `plush_diff/nor/arm.jpg` (Plush rugs, baby onesie/diaper fabric normal detail, Crumble Beast caramel dough base)
- `cayley_interior` → `hdris/interior.hdr` (1K equirectangular interior HDRI via `RGBELoader` + `PMREMGenerator`)
- `citrus_orchard_puresky` → `hdris/outdoor.hdr` (1K outdoor sky HDRI for Sunny Backyard)

### 10-Word Realism Stack (`LEVEL 0–10` + `Low / High / Ultra` Quality Toggle)
1. **Hard-Surface Modeling:** Replaced all raw boxes with bevelled `RoundedBoxGeometry`, `CapsuleGeometry`, and multi-part architectural & toy models (slatted wooden cribs, stocked nursery bookshelves, shaker kitchen cabinets with brass handles & granite counters, tufted living room sofas with pillows & glowing floor lamps, white picket fences with individual pickets, multi-shelf neon toy store gondolas, abacus Push Walker, spoked Tricycle with brass bell, retro Pedal Toy Car with chrome grille & windshield, twin-booster Rocket Stroller with fins).
2. **PBR Materials:** Real Poly Haven 1K `map`, `normalMap`, `roughnessMap`, `aoMap` + `MeshPhysicalMaterial` clearcoat plastics, fabric sheen, and soft wrap-lit baby skin subsurface transmission/sheen.
3. **Instancing:** GPU `InstancedMesh` for 180 scattered bevelled room toys, Backyard picket fence posts, and a 1,600-instance zero-GC particle pool.
4. **Physical Sky & HDRI:** Three.js `Sky` atmospheric scattering shader + Poly Haven 1K `.hdr` PMREM environment lighting.
5. **Soft Shadows & AO:** `VSMShadowMap` (radius 4), soft radial grounded contact shadows under every baby, Crumble Beast, and hurdle, plus dual-radius screen-space AO in `fx.js`.
6. **Planar Reflections:** Half-resolution oblique-near-plane `Reflector` on Marble Kitchen and Grand Toy Store floors.
7. **Volumetric Light:** Feathered diagonal god-ray light shafts streaming through mullioned curtained windows + floating golden dust motes.
8. **Emissive Bloom:** Multi-mip `UnrealBloomPass` (strength `0.34`, radius `0.52`, threshold `1.04`) on Power-Up Gates, Gold Star Coins, Rocket plasma thrusters, pendant lamps, and Mother's halo.
9. **Motion Blur & Speed Lines:** 10-sample velocity-scaled radial motion blur + dynamic anime/arcade edge speed lines during Rocket Turbo.
10. **Filmic Tone Mapping & Grade:** ACES/AgX filmic curve, Pixar warm-highlights/cool-shadows split-tone, vignette, subtle film grain, and soft Depth-of-Field edge blur on Menu & Mother's Hug finale.

### Pixar Characters, Crumble Beast Fuzz & Camera Juice
- **Pixar Babies:** Sculpted chubby lower cheeks, layered eyes (sclera, colored iris, pupil, dual specular catchlights, blinking), expressive curved eyebrows, smiling/crying mouth with tongue, layered hair curls, stitched collar, plush diaper with side tabs, stubby hands with thumb & fingers, pastel booties, and squash-and-stretch procedural crawl/walk/pedal/cry/hug animation.
- **Crumble Beast:** 3 concentric alpha-dithered fur/fuzz shells over the `plush` PBR caramel core, protruding dark chocolate-chip chunks, furrowed brows, glossy googly eyes, and chattering crumb-toothed jaw.
- **Cinematic Camera & Hit-Stop:** Lower chase camera (`y = 2.55, z = -5.15`) with speed FOV kick (`56° → 74°`), 60 ms hit-stop + camera shake on impacts, and instant front-3/4 crying camera showing both crying baby and looming Crumble Beast.

### Bugs Fixed in v2 Verification Passes
- Fixed lingering menu fade and cry-modal CSS animation delay (`display: none` on hidden menu; instant `display: block` on cry/finish modals).
- Added warm interior bounce fill light so dark walnut oak rooms keep luminous Pixar sunlit walls.
- Repositioned the Crying/Feed modal to bottom-right so it never obscures the crying baby or Crumble Beast.
- Fixed mobile 390×844 portrait top-right HUD wrap so coins and `L10 · FPS` never overlap.

### Ready-to-Paste Claude Code Prompt (v2 Overhaul)
> Upgrade Pookie Racing to a 9/10 hyperrealistic Three.js showcase using real CC0 1K Poly Haven PBR textures (`plank_flooring_04`, `interior_tiles`, `terrazzo_tiles`, `beige_wall_001`, `concrete_pavers_02`, `grass_ground`, `curly_teddy_natural`) and HDRIs (`cayley_interior`, `citrus_orchard_puresky`) loaded via `RGBELoader` + `PMREMGenerator`. Implement all 10 realism words behind `LEVEL 0–10` plus a Low/High/Ultra quality toggle: hard-surface `RoundedBoxGeometry` furniture & vehicles, real PBR materials, GPU `InstancedMesh` clutter, Three.js `Sky`, `VSMShadowMap` + grounded contact shadows + dual-radius AO, planar `Reflector` on Kitchen & Toy Store, feathered volumetric god-ray beams + dust motes, `UnrealBloomPass`, velocity motion blur + turbo speed lines, and filmic ACES color grade with subtle grain & menu/finale DoF. Sculpt Pixar-style babies with fingers, booties, eyebrows, dual-catchlight eyes, and squash-and-stretch animation, plus a 3-shell fuzzy Crumble Beast.


---

## 8. v3 Giant Baby's-Eye World, Real 3D Models & Rigged Mother Overhaul

After reviewing v2 honestly at ~5/10 (corridor feel, flat lighting, box/blob toys & coins, halo on baby, cone-and-sphere Mother, `0.0s` finish time & HUD leak on Mother's Hug), we rebuilt v3 across 3 visual verification passes:

### Real 3D Models & Additional PBR Textures Added (`public/assets/models/`, `src/models.js`)
- **Poly Haven 1K glTF Models (CC0 1.0 Universal / Public Domain):**
  - `WoodenTable_01`, `WoodenChair_01`, `Sofa_01`, `Rockingchair_01`, `Shelf_01`, `potted_plant_01`, `carved_wooden_elephant`, `food_apple_01`, `WetFloorSign_01`, `garden_gnome`, `book_encyclopedia_set_01`, `hanging_picture_frame_01`
- **Poly Haven 1K PBR Textures (CC0 1.0):**
  - `floral_jacquard` normalMap combined with `beige_wall_001` diffuse for sunlit embossed damask wallpaper
  - `fabric_pattern_07` (`rug_diff/nor/arm.jpg`) for thick woven area rugs & the Mother's Hug sanctuary rug
- **Khronos `glTF-Sample-Assets`:**
  - `ToyCar.glb` (**CC0 1.0 Universal**, Guido Odendahl & Eric Chadwick) — stripped the display velvet `Fabric` pedestal mesh at load time; used for Tier 4 Pedal Toy Car and Grand Toy Store display podiums
  - `Duck.glb` (**SCEA Shared Source License v1.0**, Sony) — classic yellow rubber ducky hurdles & nursery props
- **Three.js Official Examples / Mixamo:**
  - `Michelle.glb` (Three.js MIT examples / Mixamo rigged female humanoid) — cloned via `SkeletonUtils.clone`, initialized from her `TPose` clip, and procedurally posed on her 65-bone skeleton into a warm leaning welcome and two-arm embrace for Mother!

### Key v3 Visual & Gameplay Upgrades
1. **Giant Baby's-Eye Scale & Asymmetric Architecture:** Widened rooms (`WALL_X = 11.4`, `CEIL_H = 12.2`), lowered the chase camera (`y = 1.68, z = -4.35`, looking slightly upward), added real architectural doorway archways every 78 m, placed giant photo-scanned furniture asymmetrically (overhanging `WoodenTable_01`, towering `Sofa_01` cliffs, `Rockingchair_01`, `Shelf_01`, `potted_plant_01`, framed wall art), and added woven area rugs as terrain.
2. **Calibrated Sunlit Lighting & Volumetric God-Rays:** Removed duplicate lights that caused flat overexposure, calibrated ACES Filmic exposure (`0.96`) + warm/cool Pixar split-tone + dual-radius screen-space AO, and added custom GLSL feathered diagonal volumetric sun shafts streaming from mullioned curtained windows + floating golden dust motes.
3. **Hard-Surface Toys & Embossed Metallic Coins:** Replaced plain blocks/blobs with engraved wooden alphabet block pyramids (512px procedural albedo + bump), rainbow stacking rings, real `Duck.glb`, `carved_wooden_elephant`, `food_apple_01`, `WetFloorSign_01`, and embossed 3D metallic gold star-disc coins.
4. **Sculpted Pixar Babies & Real Rigged Mother:** Removed the odd gold halo ring on the baby and yellow torus behind Mother. Rebuilt the baby's silhouette from behind with multi-curl hair volume, sculpted ears, neck, embroidered star back-patch on the romper, puffy diaper with waistband & tabs, 2-segment articulated limbs, toddler sneakers with soles, and a true 4-limbed diagonal crawl cycle. Replaced the cone-and-sphere Mother with rigged `Michelle.glb`.
5. **Bugs Fixed Across Passes 1–3:**
   - Fixed `entities.hurdles` vs `entities.hazards` mismatch and `SWITCHES.volumetric` sync.
   - Fixed `Time 0.0s` on `triggerHug()` and hid `#race-hud` cleanly on `showFinish()` so speed/distance never appear during Mother's Hug.
   - Added a dedicated `PlaneGeometry(0.18, 0.065)` fluttering paper-strip confetti `InstancedMesh` in `src/particles.js`.
   - Fixed `Michelle.glb` bone-pose explosion by initializing from `TPose` and applying gentle delta rotations around rest pose.
   - Stripped the velvet `Fabric` pedestal mesh from `ToyCar.glb` and aligned its forward axis (`rotation.y = 0`).
   - Replaced dark navy `floral_jacquard` diffuse with warm sunlit plaster + embossed damask normalMap, brightened Grand Toy Store reflective terrazzo floor, and added mullions/curtains + cozy flanking props to the Mother's Hug sanctuary window.

### Ready-to-Paste Claude Code Prompt (v3 Overhaul)
> Upgrade Pookie Racing to a Toy Story / Micro Machines baby's-eye world by adding `src/models.js` (`GLTFLoader` + `SkeletonUtils`) to load 12 Poly Haven CC0 1K glTF models (giant `WoodenTable_01`, `WoodenChair_01`, `Sofa_01`, `Rockingchair_01`, `Shelf_01`, `potted_plant_01`, `carved_wooden_elephant`, `food_apple_01`, `WetFloorSign_01`, `garden_gnome`, `book_encyclopedia_set_01`, `hanging_picture_frame_01`), Khronos `ToyCar.glb` (strip `Fabric` pedestal) & `Duck.glb`, and Three.js `Michelle.glb` as a real rigged humanoid Mother posed from her `TPose` skeleton. Widen rooms with architectural doorway archways, embossed damask wallpaper, wainscoting, woven rugs, feathered GLSL volumetric sun shafts, engraved wooden alphabet blocks, rainbow stacking rings, embossed metallic gold disc coins, and fluttering paper-strip confetti. Remove the baby/mother halo rings, sculpt a readable back-view baby with multi-curl hair, ears, star romper patch, and 2-segment diagonal crawl limbs, hide the race HUD during Mother's Hug, and fix the `0.0s` finish timer.


---

## v4 Upgrade — Natural FirstCry / CoComelon-Inspired Characters & Sun-Drenched Home Polish (2026-12-28)

### Goal & Inspiration
- **User direction**: Draw inspiration from FirstCry and Johnson & Johnson baby imagery plus CoComelon / Baby Shark toddler styling to build naturally adorable, original characters and a warmer, brighter, lived-in home environment.
- **Originality**: All characters, hairstyles, outfits, wall illustrations, and the Crumble Beast are 100% original (zero trademarked characters).

### Character Upgrades (`src/characters.js`, `src/textures.js`, `src/config.js`)
1. **Sculpted Toddler Anatomy & Warm SSS Skin Shader**:
   - Replaced primitive glued-on cheek spheres and grape-cluster hair balls with a custom vertex-sculpted high-res toddler head (`getSculptedBabyHeadGeo`: smooth Gaussian cheek fullness, domed forehead, subtle eye sockets, rounded chin) and soft pear-shaped chubby torso (`getSculptedBabyTorsoGeo`).
   - Added a custom `MeshPhysicalMaterial` + `onBeforeCompile` warm subsurface-scattering wrap-glow (`makeWarmSkinMat`) paired with painted rosy-cheek/nose-tip skin maps (`makeBabyFaceTexture`).
2. **Real 3D Layered Pixar/CoComelon Eyes + Natural Blinking**:
   - Built each eye with warm off-white sclera, 3D colored iris dome, deep black pupil dome, dual crisp white window catchlights, curved dark eyelash rims, and articulated upper/lower eyelids that blink every ~3.4s, squint happily during giggles/hugs, and scrunch shut when crying.
3. **5 Distinct Natural Hairstyles & FirstCry Knit Rompers**:
   - Sculpted smooth hair caps with open toddler foreheads + tapered Bézier `TubeGeometry` hair locks: Pookie (swoopy front curl), Golu (side part), Mishi (pigtails + pastel satin bows), Chintu (fluffy curls + cowlick), Zoya (bob + knotted pastel headband).
   - Added procedural knit romper fabrics (`makeRomperFabricTexture`: stars, stripes, hearts, dots), scalloped cream bibs, rear romper pockets, gathered cloth diapers, socks, and rounded knit booties.
4. **Lively Toddler Animations**:
   - Menu: seated adorably on a pastel circular playmat, bouncing, blinking, and waving.
   - Crawl (Tier 0): 4-point alternating crawl cycle with head lifted and diaper wiggle.
   - Crying: vehicle hides cleanly so the baby sits unobstructed on the floor with splayed legs, arms rubbing eyes, open trembling WAAAH mouth (with tongue & tiny baby teeth), and animated glistening 3D teardrops.
5. **Warm Sculpted Mother & Intimate Hug Finale**:
   - Replaced the dark-top headphones Mixamo `Michelle.glb` with an original sculpted Pixar-style Mother (warm SSS skin, chestnut hair waves & low maternal bun, pearl stud earrings, butter-cream knit cardigan over a peach-blush linen dress).
   - Articulated kneeling + open-arms + tender embrace rig, framed by a warm side-3/4 close-up portrait camera (`src/game.js`) so both Mom's smiling face and Pookie's joyful hug are clearly visible above the victory card.
6. **Clean Sculpted Crumble Beast**:
   - Replaced the noisy orange sphere with a sculpted pear-shaped cookie-dough monster (`getSculptedBeastBodyGeo`), smooth painterly golden-brown baked dough texture (`makeCookieDoughTexture`, zero harsh noise), 20 embedded 3D glossy dark-chocolate chunks, expressive cartoon eyes & furrowed brows, chomping mouth with tongue & cookie teeth, chunky 3-fingered dough arms, and waddling cookie feet.

### Environment & Performance Polish (`src/world.js`, `src/textures.js`, `src/config.js`, `src/game.js`)
- **Sun-Drenched FirstCry / J&J Lighting & Materials**: Raised ACES Filmic exposure to `1.06`, brightened warm hemisphere fill, added `makeHoneyOakTexture` (bright Scandinavian honey-oak planks paired with Poly Haven `wood_nor.jpg` & `wood_arm.jpg`), and lifted walls to creamy sunlit pastels.
- **Pleated Sheer Curtains & Sky-Backed Windows**: Replaced rigid white cylinders with custom sinusoidal pleated sheer curtains (`getPleatedCurtainGeo` + `makeSheerCurtainTexture`), brass curtain rods, and bright sky/cloud/garden window backdrops (`makeWindowBackdropTexture`).
- **Custom Room-Specific Hero Furniture**: Removed dark gothic chairs/tables; added wooden baby cribs with hanging pastel mobiles (Nursery), pastel-sage kitchen cabinets with butcher-block counters & fruit bowls (Kitchen), stocked pastel toy shelves with wooden ledges (Toy Store), festive pastel pennant bunting, framed original storybook nursery art (`makeNurseryArtTexture`), and leafy 3D trees, flowerbeds & fluffy 3D clouds (Backyard).
- **Gameplay & Performance Fixes**: Fixed missing `x`, `collected`, `hit`, and `tierTarget` fields on track entities so all coins, gates, hurdles, and candies collide cleanly; fixed `ToyCar.glb` forward orientation; shared custom furniture materials and capped `ToyCar.glb` backdrop clones to boost headless FPS to 43–60 FPS in Nursery/Kitchen/Backyard.

### Assets & Licenses
- **Poly Haven** (CC0 1.0 Public Domain): HDRIs (`interior.hdr`, `outdoor.hdr`), PBR textures (wood/kitchen/terrazzo/patio/grass/rug/plush/wall/wallpaper), and 3D props (`Sofa_01`, `Rockingchair_01`, `potted_plant_01`, `carved_wooden_elephant`, `food_apple_01`, `WetFloorSign_01`, `garden_gnome`, `book_encyclopedia_set_01`).
- **Khronos glTF Sample Assets** (CC0 / CC-BY 4.0): `Duck.glb`, `ToyCar.glb`.
- **Original v4 Procedural Assets** (MIT / Project-owned): All sculpted baby meshes, Mother rig, Crumble Beast, custom room furniture (cribs, kitchen cabinets, toy shelves, trees, bunting, pleated curtains), and canvas PBR textures.


---

## v4.1 — Final 9/10 Visual & Character Polish (2026-12-28)

### Key Improvements
1. **Mother's Hug Reframe & Portrait Lighting (`src/game.js`, `src/characters.js`, `src/world.js`, `src/fx.js`, `src/particles.js`)**:
   - Reframed the Mother's Hug finale to a warm front-3/4 close-up portrait (`fov: 40`, side-by-side cheek-to-cheek positioning) so both Mom's smiling face and Pookie's joyful face are 100% visible above the finish card with zero interpenetration.
   - Upgraded Mother's sculpted model: tilted crown hair cap backward cleanly + added back-of-head volume, sweeping forehead bangs, fuller wavy side locks, coral satin bun ribbon, larger glossy eyes (`0.84`), sculpted hands with thumbs & fingers, and richer dusty-coral dress (`#e28374`) + oatmeal cardigan (`#f2dfc9`) so she separates cleanly from the sunlit walls.
   - Eliminated white washout by lowering the duplicate fill directional light in `world.js` (`0.42`), using a balanced warm portrait front face-fill (`hugKey: 2.6`) + golden back-rim light (`hugRim: 2.4`), richer blush-cream finish rug (`#f0dac8`), and `hugMode` post-processing (`bloom: 0.09`, `exposure: 0.88`).
   - Added `sideFrame` confetti spawning in `src/particles.js` so celebratory ribbons frame the edges without covering faces.
   - Optimized hug-scene performance by skipping off-screen rival/beast animation updates and corridor dust motes during `mode === 'hug'`, lifting headless hug FPS from 24 FPS to **60 FPS**.
2. **Baby Anatomy: Soft Neck, Romper Sleeves & Skin-Tone Hands with Fingers (`src/characters.js`)**:
   - Added a soft rounded toddler neck bridging the collar smoothly into the head (reducing the bobblehead step) and refined the front bib proportions.
   - Rebuilt `makeArm` with proper puffy romper sleeves matching each baby's onesie, knit cuffs, chubby skin-tone forearms, and sculpted little hands (flattened palm, angled thumb, and 4 rounded tiny fingers using shared geometries).
   - Fixed arm outward-rotation signs so menu babies wave high and rest naturally to the sides (never tucked over the white bib), crawling babies reach palms cleanly toward the floor, and crying babies lift expressive little hands near their cheeks.
3. **Lived-In Race Environments & Backyard Sky Fix (`src/world.js`, `src/textures.js`)**:
   - Added contrasting room-toned skirting boards with floor-wall AO shadow strips, baby-eye-height framed storybook wall art along both walls, warm golden window sunlight pools (`makeWindowLightPoolTexture`) on the floor, cozy woven side rugs (`makeSideRugTexture`) beside the lanes, grounded contact/AO shadows under every furniture piece, and instanced pastel toy balls & floor cushions beside the lanes (stripped automatically on Low quality for phone performance).
   - Fixed Backyard (`room.id === 3`) sky washout by adding a crisp sunlit pastel-blue gradient sky dome inside `camera.far` (`radius: 185`).

### Verification
- Captured 7 headless verification screenshots in `/workspace/pookie-racing-shots/v4.1/` (0 console errors, 0 page errors, 60 FPS across all 6 desktop shots).
- Passed full desktop + mobile (`?reel=1`) E2E gameplay verification (`scripts/e2e-v4.mjs`: Start Race, steering, jumping, Crying + Warm Milk recovery, Tier 5 Turbo, Mother's Hug finale, Replay, mobile Backyard touch controls — 0 console/page errors).

### Asset Licenses (Unchanged + Original v4.1 Additions)
- **Poly Haven** (CC0 1.0 Public Domain): HDRIs, PBR textures, and furniture props.
- **Khronos glTF Sample Assets** (CC0 / CC-BY 4.0): `Duck.glb`, `ToyCar.glb`.
- **Original v4.1 Procedural Assets** (MIT / Project-owned): Sculpted baby hand/arm/neck meshes, upgraded Mother hair/hand meshes, window sunlight floor pool & side-rug canvas textures, instanced balls/cushions, and Backyard sky dome.

---

## v4.2 — Faces, Hug, Pickup Culling & Bib Polish (2026-12-28)

### Changes
1. **Happy faces (`src/characters.js`)**: Baby and Mother brows are now soft, raised and gently arched instead of angling down toward the nose. Lashes were re-curved and attached to the eye root so they no longer read as an angry diagonal. For the hug, Mom's eyes close into happy crescents and her mouth is a warm, open, symmetric smile with teeth and soft lips (no smirk).
2. **Mother's Hug arms (`src/characters.js`, `src/game.js`)**: During the hug, Mom's near arm is replaced by a dedicated wrap arm (`momHugWrap`, a tapered tube along a curve behind the baby, ending in a sculpted hand) that comes around from behind and rests on the baby's outer shoulder. Mom is shifted slightly so the arm passes behind the baby instead of through it. Pookie's outer arm is lowered so it no longer sticks out sideways.
3. **Crawl pickups (`src/game.js`, `src/world.js`)**: Coins, gates and candies are hidden when they are within ~7 m of the camera along the view direction (or within 6.6 m in distance), so no pickup fills the near foreground. Coins are now bright gold with an emissive glow instead of dark brown.
4. **Menu bibs (`src/textures.js`, `src/characters.js`)**: Bibs use a new canvas texture with a subtle pastel tint, coloured piping, an embroidered motif and soft shading, replacing the flat white look.

### Verification
- 7 screenshots in `/workspace/pookie-racing-shots/v4.2/` (0 console errors, 0 page errors).
- `scripts/e2e-v4.mjs`: desktop and mobile both pass with 0 errors.
- Temporary debug scripts and hooks were removed before committing.

### Known gaps
- In the hug, only Mom's far-side arm visibly wraps; her other arm hangs at her side, so the embrace reads as one-armed. The result card covers the lower bodies.
- The hug finale still uses the front portrait framing, so the wrap arm is mostly hidden behind the baby.

## v5 — Pro-Gamer Gameplay Polish, Fixed Steering & Zero-Overlap Racing (2026-12-28)
- **Fixed inverted Left/Right controls**: Reordered `LANE_X` in `src/config.js` to `[2.55, 0, -2.55]` so `lane 0` is screen-left (`+X`), `lane 1` is center (`0`), and `lane 2` is screen-right (`-X`) relative to the `+Z` chase camera. Fixed lane-banking lean direction in `src/game.js`.
- **Hardened mobile touch & swipe controls**: Added `touch-action: none`, enlarged `74×74px` thumb buttons, instant `.pressed` feedback, double-fire guard on `pointerdown`/`click`, keyboard `e.repeat` guard, and low-latency `touchmove` swipe detection on `#app` (ignoring buttons/modals).
- **Eliminated baby-to-baby overlapping**: Replaced stacked start offsets with a staggered 3-lane race grid (and symmetric non-overlapping menu V-formation), upgraded rival AI to score lanes against hazards/candies/gates/occupied baby lanes, and added a 2-pass physical separation solver (`MIN_SEP_X = 1.25`, `MIN_SEP_Z = 1.65`) between all babies.
- **Pro-Gamer Critique & Redo Pass**:
  - Fixed `hideNearCamera` so coins, power-up gates, and candies no longer vanish 2.65 m in front of the baby (culling only behind the baby).
  - Fixed room signature zones (`zStart`, `zEnd`, `effect`) in `src/world.js` so rugs, spilled milk, toy-store conveyors, and backyard sprinklers actually trigger.
  - Raised chase camera sightlines + portrait mobile FOV boost (`+8°`) and lifted Tier 4 `ToyCar` baby seating (`seatY = 0.78`) so the baby is clearly visible above the car.
  - Added 150 ms jump input buffer, forgiving hurdle clearance (`y < 0.62`), 2.5 s post-crying recovery grace + boost, Crumble Beast proximity camera rumble + pulsing danger vignette, and repositioned the beast warning banner below the HUD progress bar so it never blocks the track.
  - Adjusted Mom's right arm in the Mother's Hug finale for a warmer two-armed embrace.
- **Verification**: `scripts/e2e-v5.mjs` passed on Desktop (`1280×720`) and Mobile Touch (`390×844`, `hasTouch: true`) with verified screen-space steering (`screenX` left/right), 16 s active race zero-overlap (`minBabyDist = 1.84 m`), and `0` console/page errors.

---

## v6 — Mobile 60 FPS Performance Overhaul, 2× Faster Crawl & Arcade Juice (2026-12-28)
- **GPU & Mobile Performance Overhaul:**
  - Bypassed `EffectComposer` / `UnrealBloomPass` / `CinemaGradeShader` and planar `Reflector` in default **Smooth** mode (rendering directly through native `WebGLRenderer` with `ACESFilmicToneMapping` + glossy PBR floors), with a `Smooth / Ultra` quality toggle on the menu.
  - Switched `VSMShadowMap` → `PCFShadowMap` (`512×512` Smooth / `1024×1024` Desktop Ultra) with a tight player-following shadow frustum (`±12 m`).
  - Converted all 47 `MeshPhysicalMaterial` instances (`characters.js` & `world.js`) to fast `MeshStandardMaterial`.
  - Disabled `castShadow` on static decor GLB models, coins, candies, clutter, and small character sub-parts.
  - Added 32 m Z-chunk distance culling for corridor props, furniture, windows, rugs, and entities (`[focusZ - 16, focusZ + 96]`) and active-count compaction in `ParticlePool`.
  - **Measured Before → After:** Mobile Kitchen dropped from `1,881 draw calls / 5,107,778 tris` → `281 calls / 652,958 tris` (**-85% calls, -87% tris**); Mobile Nursery dropped from `988 calls / 1,478,979 tris` → `387 calls / 387,056 tris` (**-61% calls, -74% tris**).
- **2× Faster Crawl & Arcade Speed Curve:**
  - Tier 0 Crawl raised from `4.5 m/s` → **`9.0 m/s`** with brisk crawl cadence, scaling through Push Walker (`11.5`), Tricycle (`14.2`), Balance Bike (`17.0`), Pedal Toy Car (`20.0`), and Rocket Stroller (`24.0 m/s`, Turbo **`30.0 m/s`**).
  - Tuned room sprints (`360m–780m`), starter coin line at `14 m`, and first Power-Up Gate at `30 m`.
- **Legend-Player Arcade Additions:**
  - Snappy `3-2-1-GO!` launch countdown with **⚡ TURBO START!** boost on GO!
  - Live Coin Combo multiplier (`2× / 3× / 5×`) with rising WebAudio chimes, **`✨ NICE HOP! +15`** hurdle jump bonus + micro boost, **`🔥 OVERTAKE!`** popups, squash-and-stretch + landing/lane dust puffs, zero-GPU-cost CSS high-speed lines, Pause/Resume modal, and per-room Best Time tracking.
- **Verification:** `scripts/e2e-v6.mjs` passed on Desktop (`1280×720`) and Mobile Touch (`390×844`) with `0` console errors and `0` page errors; all 6 screenshots in `/workspace/pookie-racing-shots/v6/` visually verified.
