import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const URL_BASE = 'http://127.0.0.1:4178/pookie-racing/';
const SHOT_DIR = '/workspace/pookie-racing-shots/v6';
mkdirSync(SHOT_DIR, { recursive: true });

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch (_) {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Preview server did not start');
}

const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', '4178', '--strictPort'], {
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
const report = {};

try {
  // =========================================================================
  // 1. DESKTOP E2E (1280x720)
  // =========================================================================
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push('desktop: ' + m.text()); });
  page.on('pageerror', (e) => pageErrors.push('desktop: ' + String(e)));

  await page.goto(URL_BASE, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.__POOKIE__), { timeout: 20000 });
  await page.evaluate(() => window.__POOKIE__.waitForAssets());
  await page.waitForTimeout(400);

  // Screenshot 1: Menu
  await page.screenshot({ path: SHOT_DIR + '/01-menu.png' });

  const sMenu = await page.evaluate(() => window.__POOKIE__.getState());
  if (sMenu.minBabyDist < 1.2) {
    throw new Error(`Menu babies overlap! minBabyDist=${sMenu.minBabyDist.toFixed(2)}`);
  }

  // Click START RACE -> verify 3-2-1-GO countdown completes & baby moves fast!
  await page.click('#btn-play');
  await page.waitForFunction(() => window.__POOKIE__.getState().z > 1.5, { timeout: 15000 });
  const sCrawl = await page.evaluate(() => window.__POOKIE__.getState());
  if (sCrawl.speed < 8.5) {
    throw new Error(`Crawl speed too slow! expected >= 8.5 m/s, got ${sCrawl.speed.toFixed(2)}`);
  }
  report.crawlSpeed = Number(sCrawl.speed.toFixed(2));

  // Verify early coin line (z=14) & first Power-Up Gate (z=30) reachable in center lane!
  await page.evaluate(() => window.__POOKIE__.jumpToZ(12.5));
  await page.waitForFunction(() => window.__POOKIE__.getState().z >= 17, { timeout: 20000 });
  await page.evaluate(() => window.__POOKIE__.jumpToZ(28.0));
  await page.waitForFunction(() => window.__POOKIE__.getState().z >= 32, { timeout: 20000 });
  const sAfterGate = await page.evaluate(() => window.__POOKIE__.getState());
  if (sAfterGate.tier < 1) {
    throw new Error(`First Power-Up Gate at z=30m not collected! tier=${sAfterGate.tier} z=${sAfterGate.z.toFixed(1)}`);
  }
  if (sAfterGate.wallet <= 100) {
    throw new Error(`Starter coins at z=14m not collected! wallet=${sAfterGate.wallet}`);
  }
  report.afterFirstGate = { z: Number(sAfterGate.z.toFixed(1)), tier: sAfterGate.tier, wallet: sAfterGate.wallet, comboMult: sAfterGate.comboMult };

  // Measure mid-race desktop perf (menu backdrop culled!)
  report.desktopNurseryPerf = await page.evaluate(() => window.__POOKIE__.getPerf());

  // Screenshot 2: Nursery Fast Crawl (reset to z=10, tier 0 for crisp crawl shot)
  await page.evaluate(() => {
    window.__POOKIE__.startRace(0, true);
    window.__POOKIE__.jumpToZ(11);
  });
  await page.waitForTimeout(350);
  await page.screenshot({ path: SHOT_DIR + '/02-nursery-crawl.png' });

  // Screen-space keyboard Left/Right steering check
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction(() => window.__POOKIE__.getState().x > 1.2, { timeout: 8000 });
  const sLeft = await page.evaluate(() => window.__POOKIE__.getState());
  if (sLeft.lane !== 0 || sLeft.screenX >= -0.10) {
    throw new Error(`Desktop ArrowLeft failed! lane=${sLeft.lane} screenX=${sLeft.screenX.toFixed(3)}`);
  }
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => window.__POOKIE__.getState().x < -1.2, { timeout: 8000 });
  const sRight = await page.evaluate(() => window.__POOKIE__.getState());
  if (sRight.lane !== 2 || sRight.screenX <= 0.10) {
    throw new Error(`Desktop ArrowRight failed! lane=${sRight.lane} screenX=${sRight.screenX.toFixed(3)}`);
  }

  // Pause & Resume check
  await page.click('#btn-pause');
  await page.waitForTimeout(200);
  const sPaused = await page.evaluate(() => window.__POOKIE__.getState());
  if (!sPaused.paused) throw new Error('Pause button did not pause race!');
  const zPaused1 = sPaused.z;
  await page.waitForTimeout(350);
  const zPaused2 = await page.evaluate(() => window.__POOKIE__.getState().z);
  if (Math.abs(zPaused2 - zPaused1) > 0.05) throw new Error('Baby moved while paused!');
  await page.click('#btn-resume');
  await page.waitForTimeout(200);
  if ((await page.evaluate(() => window.__POOKIE__.getState().paused))) throw new Error('Resume failed!');

  // Zero-overlap check across mid-race ticks
  let minDistSeen = Infinity;
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(200);
    const st = await page.evaluate(() => window.__POOKIE__.getState());
    if (st.minBabyDist < minDistSeen) minDistSeen = st.minBabyDist;
  }
  report.desktopMinBabyDist = Number(minDistSeen.toFixed(2));
  if (minDistSeen < 1.2) throw new Error(`Desktop baby overlap! minDist=${minDistSeen.toFixed(2)}`);

  // Crying + Warm Milk recovery + Screenshot 4
  await page.evaluate(() => {
    window.__POOKIE__.jumpToZ(95);
    window.__POOKIE__.triggerCry();
  });
  await page.waitForTimeout(450);
  await page.screenshot({ path: SHOT_DIR + '/04-crying-beast.png' });
  await page.click('#btn-milk');
  await page.waitForTimeout(300);
  const sFed = await page.evaluate(() => window.__POOKIE__.getState());
  if (sFed.crying || sFed.tier < 1) throw new Error('Warm Milk recovery failed: ' + JSON.stringify(sFed));

  // Rocket Turbo + Screenshot 5
  await page.evaluate(() => {
    window.__POOKIE__.jumpToZ(180);
    window.__POOKIE__.setTier(5, true);
  });
  await page.waitForTimeout(400);
  const sTurbo = await page.evaluate(() => window.__POOKIE__.getState());
  report.turboSpeed = Number(sTurbo.speed.toFixed(2));
  await page.screenshot({ path: SHOT_DIR + '/05-rocket-turbo.png' });

  // Mother's Hug finale + Best Time + Screenshot 6
  await page.evaluate(() => window.__POOKIE__.triggerHug());
  await page.waitForTimeout(550);
  const finishBest = await page.textContent('#stat-best');
  if (!finishBest || finishBest === '--') throw new Error('Best time not recorded on finish!');
  report.finishBest = finishBest;
  await page.screenshot({ path: SHOT_DIR + '/06-mothers-hug.png' });

  // Replay & Room Switching (Kitchen & Toy Store)
  await page.click('#btn-replay');
  await page.waitForTimeout(300);
  await page.evaluate(() => { window.__POOKIE__.startRace(1, true); window.__POOKIE__.jumpToZ(50); window.__POOKIE__.setTier(2); });
  await page.waitForTimeout(400);
  report.desktopKitchenPerf = await page.evaluate(() => window.__POOKIE__.getPerf());

  await page.evaluate(() => { window.__POOKIE__.startRace(4, true); window.__POOKIE__.jumpToZ(50); window.__POOKIE__.setTier(3); });
  await page.waitForTimeout(400);
  report.desktopToyStorePerf = await page.evaluate(() => window.__POOKIE__.getPerf());

  await page.close();

  // =========================================================================
  // 2. MOBILE TOUCH E2E (390x844, hasTouch: true, iPhone UA)
  // =========================================================================
  const mCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
  });
  const mPage = await mCtx.newPage();
  mPage.on('console', (m) => { if (m.type() === 'error') consoleErrors.push('mobile: ' + m.text()); });
  mPage.on('pageerror', (e) => pageErrors.push('mobile: ' + String(e)));

  await mPage.goto(URL_BASE, { waitUntil: 'networkidle' });
  await mPage.waitForFunction(() => Boolean(window.__POOKIE__), { timeout: 20000 });
  await mPage.evaluate(() => window.__POOKIE__.waitForAssets());

  await mPage.evaluate(() => {
    window.__POOKIE__.startRace(0, true);
    window.__POOKIE__.jumpToZ(45); window.__POOKIE__.setTier(1);
  });
  await mPage.waitForTimeout(500);
  report.mobileNurseryPerf = await mPage.evaluate(() => window.__POOKIE__.getPerf());

  // Screenshot 3: Mobile Portrait Race
  await mPage.screenshot({ path: SHOT_DIR + '/03-mobile-portrait-race.png' });

  // Mobile Left button tap -> screen-LEFT
  await mPage.tap('#t-left');
  await mPage.waitForFunction(() => window.__POOKIE__.getState().x > 1.2, { timeout: 8000 });
  const mLeft = await mPage.evaluate(() => window.__POOKIE__.getState());
  if (mLeft.lane !== 0 || mLeft.screenX >= -0.08) {
    throw new Error(`Mobile #t-left failed! lane=${mLeft.lane} screenX=${mLeft.screenX.toFixed(3)}`);
  }

  // Mobile Right button tap x2 -> screen-RIGHT
  await mPage.tap('#t-right');
  await mPage.waitForTimeout(120);
  await mPage.tap('#t-right');
  await mPage.waitForFunction(() => window.__POOKIE__.getState().x < -1.2, { timeout: 8000 });
  const mRight = await mPage.evaluate(() => window.__POOKIE__.getState());
  if (mRight.lane !== 2 || mRight.screenX <= 0.08) {
    throw new Error(`Mobile #t-right failed! lane=${mRight.lane} screenX=${mRight.screenX.toFixed(3)}`);
  }

  // Mobile Hop tap
  await mPage.tap('#t-jump');
  await mPage.waitForTimeout(160);
  const mHop = await mPage.evaluate(() => window.__POOKIE__.getState());
  if (mHop.y <= 0.05) throw new Error(`Mobile #t-jump failed! y=${mHop.y}`);

  // Mobile Kitchen perf (no Reflector!)
  await mPage.evaluate(() => { window.__POOKIE__.startRace(1, true); window.__POOKIE__.jumpToZ(50); window.__POOKIE__.setTier(2); });
  await mPage.waitForTimeout(500);
  report.mobileKitchenPerf = await mPage.evaluate(() => window.__POOKIE__.getPerf());

  await mCtx.close();

  if (consoleErrors.length || pageErrors.length) {
    throw new Error('Runtime errors: ' + JSON.stringify({ consoleErrors, pageErrors }));
  }

  console.log('E2E_V6_PASS', JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  server.kill();
}
