import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

const OUT_DIR = process.env.SNAP_DIR || '/workspace/pookie-racing-shots/v3';
const URL_BASE = process.env.SNAP_URL || 'http://127.0.0.1:4173/pookie-racing/';

await fs.mkdir(OUT_DIR, { recursive: true });

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch (_) {}
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('Preview server did not start in time: ' + url);
}

let serverProc = null;
if (!process.env.SNAP_URL) {
  serverProc = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], {
    cwd: '/workspace/pookie-racing',
    stdio: 'ignore'
  });
  await waitForServer(URL_BASE);
}

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--no-sandbox'
  ]
});

const consoleErrors = [];
const pageErrors = [];

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(String(err)));

  await page.goto(URL_BASE, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.__POOKIE__), { timeout: 20000 });
  await page.evaluate(() => window.__POOKIE__.waitForAssets());
  await page.waitForTimeout(1000);

  // 1. Menu (Sunlit Nursery)
  await page.screenshot({ path: path.join(OUT_DIR, '01-menu-nursery.png') });

  // 2. Nursery Crawl (low baby's-eye view approaching giant WoodenTable_01 canopy + alphabet blocks + coins)
  await page.evaluate(() => {
    window.__POOKIE__.startRace(0);
    window.__POOKIE__.jumpToZ(24, 9);
  });
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT_DIR, '02-nursery-crawl.png') });

  // 3. Marble Kitchen glossy planar reflections on Tricycle (Tier 2)
  await page.evaluate(() => {
    window.__POOKIE__.startRace(1);
    window.__POOKIE__.setTier(2);
    window.__POOKIE__.jumpToZ(58, 10);
  });
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT_DIR, '03-kitchen-tricycle.png') });

  // 4. Crying + Feed Modal + Crumble Beast close-up
  await page.evaluate(() => {
    window.__POOKIE__.startRace(2);
    window.__POOKIE__.setTier(1);
    window.__POOKIE__.jumpToZ(95, 5.2);
    window.__POOKIE__.triggerCry();
  });
  await page.waitForTimeout(650);
  await page.screenshot({ path: path.join(OUT_DIR, '04-crying-feed-beast.png') });

  // 5. Grand Toy Store Rocket Stroller Turbo (Tier 5)
  await page.evaluate(() => {
    window.__POOKIE__.startRace(4);
    window.__POOKIE__.setTier(5, true);
    window.__POOKIE__.jumpToZ(140, 12);
  });
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT_DIR, '05-toystore-rocket.png') });

  // 6. Mother's Hug slow-motion finale (real rigged Michelle.glb + paper confetti + clean HUD + real time!)
  await page.evaluate(() => {
    window.__POOKIE__.startRace(0);
    window.__POOKIE__.triggerHug();
  });
  await page.waitForTimeout(950);
  await page.screenshot({ path: path.join(OUT_DIR, '06-mothers-hug.png') });

  // 7. Mobile portrait 9:16 (?reel=1) Sunny Backyard with real ToyCar.glb (Tier 4)!
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(URL_BASE + '?reel=1', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.__POOKIE__), { timeout: 20000 });
  await page.evaluate(() => window.__POOKIE__.waitForAssets());
  await page.evaluate(() => {
    window.__POOKIE__.startRace(3);
    window.__POOKIE__.setTier(4);
    window.__POOKIE__.jumpToZ(80, 9);
  });
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT_DIR, '07-mobile-backyard.png') });

  console.log('SCREENSHOTS_OK', { consoleErrors, pageErrors });
} finally {
  await browser.close();
  if (serverProc) serverProc.kill('SIGTERM');
}
