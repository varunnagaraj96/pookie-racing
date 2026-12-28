import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';

const URL_BASE = 'http://127.0.0.1:4175/pookie-racing/';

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

const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', '4175', '--strictPort'], {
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
  // =========================================================================
  // 1. DESKTOP E2E (1280x720) — Keyboard steering, Zero-Overlap, Full Loop
  // =========================================================================
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push('desktop: ' + m.text()); });
  page.on('pageerror', (e) => pageErrors.push('desktop: ' + String(e)));

  await page.goto(URL_BASE, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.__POOKIE__), { timeout: 20000 });
  await page.evaluate(() => window.__POOKIE__.waitForAssets());

  // Verify menu non-overlap
  const sMenu = await page.evaluate(() => window.__POOKIE__.getState());
  if (sMenu.minBabyDist < 1.2) {
    throw new Error(`Menu babies overlap! minBabyDist=${sMenu.minBabyDist.toFixed(2)} pair=${JSON.stringify(sMenu.minPair)}`);
  }

  // Click START RACE
  await page.click('#btn-play');
  await page.waitForFunction(() => window.__POOKIE__.getState().z > 0.5, { timeout: 10000 });
  const sStart = await page.evaluate(() => window.__POOKIE__.getState());
  if (sStart.mode !== 'racing' || sStart.lane !== 1) {
    throw new Error('Unexpected start state: ' + JSON.stringify(sStart));
  }

  // Screen-space steering check: ArrowLeft -> screenX must move LEFT (negative NDC X)
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction(() => window.__POOKIE__.getState().x > 1.2, { timeout: 10000 });
  const sLeft = await page.evaluate(() => window.__POOKIE__.getState());
  if (sLeft.lane !== 0 || sLeft.screenX >= -0.10) {
    throw new Error(`Desktop ArrowLeft did not move baby to screen-LEFT! lane=${sLeft.lane} x=${sLeft.x.toFixed(2)} screenX=${sLeft.screenX.toFixed(3)}`);
  }

  // ArrowRight x2 -> screenX must move RIGHT (positive NDC X)
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => window.__POOKIE__.getState().x < -1.2, { timeout: 10000 });
  const sRight = await page.evaluate(() => window.__POOKIE__.getState());
  if (sRight.lane !== 2 || sRight.screenX <= 0.10) {
    throw new Error(`Desktop ArrowRight did not move baby to screen-RIGHT! lane=${sRight.lane} x=${sRight.x.toFixed(2)} screenX=${sRight.screenX.toFixed(3)}`);
  }

  // KeyA -> back to center; KeyD -> back to right
  await page.keyboard.press('KeyA');
  await page.waitForTimeout(350);
  const sCenter = await page.evaluate(() => window.__POOKIE__.getState());
  if (sCenter.lane !== 1) throw new Error('KeyA failed: lane=' + sCenter.lane);

  // Jump check
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__POOKIE__.getState().y > 0.05, { timeout: 10000 });
  const sJump = await page.evaluate(() => window.__POOKIE__.getState());

  // 15+ second active racing zero-overlap stress test (weaving across lanes!)
  let worstDist = Infinity;
  let worstPair = null;
  const sampleCount = 32; // 32 * 500ms = 16 seconds
  for (let i = 0; i < sampleCount; i++) {
    if (i % 4 === 1) await page.keyboard.press('ArrowLeft');
    else if (i % 4 === 3) await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(500);
    const st = await page.evaluate(() => window.__POOKIE__.getState());
    if (st.crying) {
      await page.click('#btn-milk');
      await page.waitForTimeout(200);
    }
    if (st.mode === 'racing' && st.minBabyDist < worstDist) {
      worstDist = st.minBabyDist;
      worstPair = st.minPair;
    }
  }
  if (worstDist < 1.15) {
    throw new Error(`Baby overlap detected during 16s race! worstDist=${worstDist.toFixed(2)} pair=${JSON.stringify(worstPair)}`);
  }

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

  console.log('DESKTOP_E2E_OK', {
    leftScreenX: Number(sLeft.screenX.toFixed(3)),
    rightScreenX: Number(sRight.screenX.toFixed(3)),
    worstBabyDist16s: Number(worstDist.toFixed(2)),
    worstPair,
    walletAfterFeed: sFed.wallet,
    hugMode: sHug.mode
  });
  await page.close();

  // =========================================================================
  // 2. MOBILE TOUCH E2E (390x844, hasTouch: true) — Touch buttons + Swipes
  // =========================================================================
  const mContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true
  });
  const mPage = await mContext.newPage();
  mPage.on('console', (m) => { if (m.type() === 'error') consoleErrors.push('mobile: ' + m.text()); });
  mPage.on('pageerror', (e) => pageErrors.push('mobile: ' + String(e)));

  await mPage.goto(URL_BASE, { waitUntil: 'networkidle' });
  await mPage.waitForFunction(() => Boolean(window.__POOKIE__), { timeout: 20000 });
  await mPage.evaluate(() => window.__POOKIE__.waitForAssets());

  // Tap START RACE on mobile
  await mPage.tap('#btn-play');
  await mPage.waitForFunction(() => window.__POOKIE__.getState().z > 0.5, { timeout: 10000 });

  // Tap LEFT touch button -> must move to lane 0 and screenX < -0.10
  await mPage.tap('#t-left');
  await mPage.waitForFunction(() => window.__POOKIE__.getState().x > 1.2, { timeout: 10000 });
  const mLeft = await mPage.evaluate(() => window.__POOKIE__.getState());
  if (mLeft.lane !== 0 || mLeft.screenX >= -0.10) {
    throw new Error(`Mobile #t-left did not move baby to screen-LEFT! lane=${mLeft.lane} x=${mLeft.x.toFixed(2)} screenX=${mLeft.screenX.toFixed(3)}`);
  }

  // Tap RIGHT touch button twice -> must move to lane 2 and screenX > 0.10
  await mPage.tap('#t-right');
  await mPage.waitForTimeout(120);
  await mPage.tap('#t-right');
  await mPage.waitForFunction(() => window.__POOKIE__.getState().x < -1.2, { timeout: 10000 });
  const mRight = await mPage.evaluate(() => window.__POOKIE__.getState());
  if (mRight.lane !== 2 || mRight.screenX <= 0.10) {
    throw new Error(`Mobile #t-right did not move baby to screen-RIGHT! lane=${mRight.lane} x=${mRight.x.toFixed(2)} screenX=${mRight.screenX.toFixed(3)}`);
  }

  // Test swipe LEFT on mobile screen -> lane 2 -> lane 1
  await mPage.evaluate(() => {
    const app = document.getElementById('app');
    const mkTouch = (x, y) => new Touch({ identifier: 1, target: app, clientX: x, clientY: y });
    app.dispatchEvent(new TouchEvent('touchstart', { touches: [mkTouch(260, 420)], changedTouches: [mkTouch(260, 420)], bubbles: true }));
    app.dispatchEvent(new TouchEvent('touchmove', { touches: [mkTouch(180, 420)], changedTouches: [mkTouch(180, 420)], bubbles: true }));
    app.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [mkTouch(180, 420)], bubbles: true }));
  });
  await mPage.waitForTimeout(350);
  const mSwipeLeft = await mPage.evaluate(() => window.__POOKIE__.getState());
  if (mSwipeLeft.lane !== 1) {
    throw new Error('Mobile swipe left failed! lane=' + mSwipeLeft.lane);
  }

  // Test tap HOP button
  await mPage.tap('#t-jump');
  await mPage.waitForFunction(() => window.__POOKIE__.getState().y > 0.05, { timeout: 10000 });
  const mJump = await mPage.evaluate(() => window.__POOKIE__.getState());

  // Switch to Backyard room & Tier 4 ToyCar
  await mPage.evaluate(() => {
    window.__POOKIE__.startRace(3);
    window.__POOKIE__.setTier(4);
  });
  await mPage.waitForTimeout(600);
  const mRoom = await mPage.evaluate(() => window.__POOKIE__.getState());
  if (mRoom.mode !== 'racing' || mRoom.roomId !== 3 || mRoom.minBabyDist < 1.15) {
    throw new Error('Mobile Backyard check failed: ' + JSON.stringify(mRoom));
  }

  console.log('MOBILE_E2E_OK', {
    leftScreenX: Number(mLeft.screenX.toFixed(3)),
    rightScreenX: Number(mRight.screenX.toFixed(3)),
    swipeLane: mSwipeLeft.lane,
    jumpY: Number(mJump.y.toFixed(2)),
    backyardMinDist: Number(mRoom.minBabyDist.toFixed(2))
  });

  await mContext.close();

  if (consoleErrors.length || pageErrors.length) {
    console.error('E2E_ERRORS', { consoleErrors, pageErrors });
    process.exitCode = 1;
  } else {
    console.log('ALL_E2E_V5_PASSED_ZERO_ERRORS');
  }
} finally {
  await browser.close();
  server.kill('SIGTERM');
}
