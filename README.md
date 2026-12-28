# 🍼 Pookie Racing

A near-hyperrealistic, 60 FPS Three.js browser baby racing game built with ES modules, procedural PBR materials, planar reflections, an 11-step live realism ladder, GPU-instanced particles, and procedural Web Audio.

**Play Live:** https://varunnagaraj96.github.io/pookie-racing/

## Highlights
- **6-Tier Power-Up Ladder:** Crawl (4.5 m/s) → Push Walker (6.5) → Tricycle (8.5) → Balance Bike (10.5) → Pedal Toy Car with 1-hit Bumper Shield (12.5) → Rocket Stroller with 4 s Turbo Burst (15.5)
- **5 Themed Rooms:** Sunlit Nursery (400 m), Marble Kitchen (520 m, planar reflections), Cosy Living Room (650 m), Sunny Backyard (780 m), Grand Toy Store (950 m, planar reflections & boost belts)
- **Crumble Beast Chase:** An original giant fuzzy caramel cookie-dough creature chases the racers and surges closer whenever you slow down or cry
- **Crying & Wallet Feeding Mechanic:** Miss 2 Power-Up Gates and your baby sits down and cries — feed **Warm Milk** (15 coins), **Golden Biscuit** (30 coins, +1 Tier + 2 s Shield), or use the **FREE 5-Tap Pacifier Rescue** when your wallet hits 0
- **4 Rival AI Babies:** Golu (Calm Tactician), Mishi (Speed Demon), Chintu (Candy Magnet), Zoya (Steady Climber with gentle rubber-banding)
- **Slow-Motion Mother's Hug Finale:** Cross the finish line into Mother's open arms on a sunlit rug with confetti and an orbital slow-motion camera
- **11-Step Live Realism Ladder:** Toggle `LEVEL 0–11` live with keys `0`–`9`, `-`, `=` or the top-right drawer (PBR maps, HDRI PMREM, soft PCF shadows, dual-radius AO, baby SSS, planar reflections, HDR bloom, volumetric sunbeams, GPU-instanced particles, velocity motion blur, ACES filmic grade)
- **Mobile & Reel Ready:** Portrait & landscape touch controls + swipe gestures + `?reel=1` 9:16 framing mode

## Controls
- **Keyboard:** `A / D` or `← / →` to switch lanes · `Space / ↑ / W` to hop · `Shift / E` for Rocket Turbo · `0–9, -, =` for Realism LEVEL
- **Touch / Mobile:** On-screen Left / Right / Hop / Turbo buttons or swipe left, right, and up

## Local Development
```bash
npm install
npm run dev
```

## Replication Guide
See [BUILD_LOG.md](./BUILD_LOG.md) for the complete, step-by-step replication manual (commands, versions, architecture, realism settings, bug fixes, headless screenshot testing, and ready-to-paste Claude Code prompts).

## Assets & Credits
All 3D geometry, PBR textures (albedo, Sobel normal maps, roughness maps), HDRI PMREM environment maps, particle effects, and Web Audio sound effects are 100% procedurally generated in code (MIT / zero paid or trademarked assets).
