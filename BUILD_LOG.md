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
