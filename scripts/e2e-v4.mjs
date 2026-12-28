
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';

const URL_BASE = 'http://127.0.0.1:4174/pookie-racing/';

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch (_) {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Preview server did not start');
}

const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', '4174', '--strictPort'], {
  cwd: '/workspace/pookie-racing',
  stdio: 'ignore'
});
await waitForServer(URL_BASE);

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--no-sandbox']
});

const consoleErrors = [];
const pageErrors = [];

try {
  // 1. Desktop E2E
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push('desktop: ' + m.text()); });
  page.on('pageerror', (e) => pageErrors.push('desktop: ' + String(e)));

  await page.goto(URL_BASE, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.__POOKIE__), { timeout: 20000 });
  await page.evaluate(() => window.__POOKIE__.waitForAssets());

  // Click START RACE
  await page.click('#btn-play');
  await page.waitForFunction(() => window.__POOKIE__.getState().z > 0.5, { timeout: 10000 });
  const s1 = await page.evaluate(() => window.__POOKIE__.getState());
  if (s1.mode !== 'racing' || s1.z <= 0) throw new Error('Desktop race did not advance: ' + JSON.stringify(s1));

  // Test controls: lane swap + jump
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Space');
  await page.waitForTimeout(300);

  // Test crying + Warm Milk feed recovery
  await page.evaluate(() => window.__POOKIE__.triggerCry());
  await page.waitForTimeout(250);
  const sCry = await page.evaluate(() => window.__POOKIE__.getState());
  if (!sCry.crying) throw new Error('Crying state did not trigger');
  await page.click('#btn-milk');
  await page.waitForTimeout(250);
  const sFed = await page.evaluate(() => window.__POOKIE__.getState());
  if (sFed.crying) throw new Error('Warm Milk feed did not rescue crying baby');

  // Test Tier 5 turbo + Mother's Hug finish
  await page.evaluate(() => { window.__POOKIE__.setTier(5, true); window.__POOKIE__.triggerHug(); });
  await page.waitForTimeout(350);
  const sHug = await page.evaluate(() => window.__POOKIE__.getState());
  if (sHug.mode !== 'hug') throw new Error('Hug finale did not trigger: ' + JSON.stringify(sHug));

  // Test Replay resets cleanly back to racing
  await page.click('#btn-replay');
  await page.waitForTimeout(300);
  const sRep = await page.evaluate(() => window.__POOKIE__.getState());
  if (sRep.mode !== 'racing') throw new Error('Replay did not restart race: ' + JSON.stringify(sRep));

  console.log('DESKTOP_E2E_OK', { z: Number(s1.z.toFixed(1)), walletAfterFeed: sFed.wallet, hugMode: sHug.mode });

  await page.close();
  // 2. Mobile Portrait (?reel=1) E2E
  const mPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
  mPage.on('console', (m) => { if (m.type() === 'error') consoleErrors.push('mobile: ' + m.text()); });
  mPage.on('pageerror', (e) => pageErrors.push('mobile: ' + String(e)));

  await mPage.goto(URL_BASE + '?reel=1', { waitUntil: 'networkidle' });
  await mPage.waitForFunction(() => Boolean(window.__POOKIE__), { timeout: 20000 });
  await mPage.evaluate(() => window.__POOKIE__.waitForAssets());
  await mPage.evaluate(() => {
    window.__POOKIE__.startRace(3);
    window.__POOKIE__.setTier(4);
  });
  await mPage.waitForFunction(() => window.__POOKIE__.getState().z > 0.5, { timeout: 10000 });
  await mPage.click('#t-left');
  await mPage.click('#t-jump');
  await mPage.waitForTimeout(250);
  const ms = await mPage.evaluate(() => window.__POOKIE__.getState());
  if (ms.mode !== 'racing' || ms.roomId !== 3 || ms.z <= 0) throw new Error('Mobile race failed: ' + JSON.stringify(ms));
  console.log('MOBILE_E2E_OK', { roomId: ms.roomId, tier: ms.tier, z: Number(ms.z.toFixed(1)) });

  if (consoleErrors.length || pageErrors.length) {
    console.error('E2E_ERRORS', { consoleErrors, pageErrors });
    process.exitCode = 1;
  } else {
    console.log('ALL_E2E_ZERO_ERRORS');
  }
} finally {
  await browser.close();
  server.kill('SIGTERM');
}
