import { ROOMS, TIERS, ECONOMY } from './config.js';
import { REALISM_WORDS, SWITCHES, setLevel, setWord, setQuality } from './switches.js';

export function createUI(rootEl, callbacks) {
  rootEl.innerHTML = `
    <!-- Realism Switch Drawer -->
    <div class="fx-drawer-wrap">
      <button id="fx-toggle" class="fx-toggle-btn">✨ L<span id="fx-lvl-badge">10</span> · <span id="fps-badge">60</span> FPS</button>
      <div id="fx-drawer" class="fx-drawer">
        <div class="fx-level-row">
          <span>Quality</span>
          <div style="display:flex;gap:4px;">
            <button class="q-btn" data-q="smooth" style="font-size:10px;padding:3px 8px;border-radius:6px;border:none;cursor:pointer;">Smooth</button>
            <button class="q-btn" data-q="ultra" style="font-size:10px;padding:3px 8px;border-radius:6px;border:none;cursor:pointer;">Ultra</button>
          </div>
        </div>
        <div class="fx-level-row">
          <span>10-Word Realism</span>
          <span id="fx-lvl-text">LEVEL 10 / 10</span>
        </div>
        <input id="fx-slider" type="range" min="0" max="10" value="10" />
        <div class="fx-words" id="fx-words"></div>
      </div>
    </div>

    <!-- Title / Menu Overlay -->
    <div id="menu-overlay" class="menu-overlay">
      <div class="brand-header">
        <div class="brand-badge">🍼 Three.js Hyperrealistic Baby Racer</div>
        <h1 class="brand-title">POOKIE RACING</h1>
        <p class="brand-sub">Fast Crawl → Rocket Stroller · Escape the Crumble Beast · Win Mother's Hug</p>
      </div>

      <div class="menu-card">
        <div class="menu-top-row">
          <div class="wallet-pill">🪙 Wallet: <span id="menu-wallet">100</span> coins</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
            <button id="btn-quality" class="icon-btn" title="Switch Smooth / Ultra Graphics">⚡ Smooth</button>
            <button id="btn-reel" class="icon-btn" title="Toggle 9:16 Reel Mode">📱 9:16</button>
            <button id="btn-mute" class="icon-btn">🔊 Sound</button>
          </div>
        </div>

        <div id="rooms-grid" class="rooms-grid"></div>

        <div class="cta-row">
          <div class="controls-hint">
            ⌨️ <b>A/D</b> or <b>←/→</b> lanes · <b>Space/↑</b> hop · <b>Shift</b> Rocket Turbo · 📱 Swipe or tap buttons
          </div>
          <button id="btn-play" class="play-btn">🏁 START RACE</button>
        </div>
      </div>
    </div>

    <!-- In-Race HUD -->
    <div id="race-hud" class="race-hud hidden">
      <div id="speed-lines" class="speed-lines"></div>
      <div id="beast-vignette" class="beast-vignette"></div>
      <div class="hud-top">
        <div class="hud-left-cluster">
          <div class="hud-pill-row">
            <div class="hud-pill pos" id="hud-pos">1st / 5</div>
            <div class="hud-pill tier" id="hud-tier">👶 Crawl · 9.0 m/s</div>
            <div class="hud-pill coins">🪙 <span id="hud-coins">100</span></div>
            <div class="hud-pill combo hidden" id="hud-combo">🔥 2×</div>
            <button id="btn-pause" class="hud-pause-btn" title="Pause">⏸</button>
          </div>
          <div class="progress-wrap">
            <div class="progress-track">
              <div class="progress-fill" id="hud-prog-fill"></div>
              <div class="progress-marker" id="hud-beast-mark" style="left:0%">🍪</div>
              <div class="progress-marker" id="hud-baby-mark" style="left:2%">👶</div>
            </div>
            <div class="progress-meta">
              <span id="hud-room-name">Sunlit Nursery</span>
              <span id="hud-dist-left">360 m to Mom's Hug 🤱</span>
            </div>
          </div>
        </div>
      </div>

      <div id="beast-warning" class="beast-warning">🍪 CRUMBLE BEAST CLOSING IN!</div>
      <div id="toast-banner" class="toast-banner"></div>
      <div id="popup-layer" class="popup-layer"></div>

      <!-- 3-2-1-GO Launch Countdown -->
      <div id="countdown-overlay" class="countdown-overlay">
        <div id="countdown-num" class="countdown-num">3</div>
        <div class="countdown-hint">Tap / Space on GO! for ⚡ Turbo Start</div>
      </div>

      <!-- Pause Modal -->
      <div id="pause-modal" class="pause-modal">
        <h2 class="pause-title">⏸ PAUSED</h2>
        <div class="pause-actions">
          <button id="btn-resume" class="play-btn" style="padding:11px 22px;font-size:15px;">▶ Resume</button>
          <button id="btn-pause-restart" class="icon-btn" style="padding:11px 16px;">🔄 Restart</button>
          <button id="btn-pause-menu" class="icon-btn" style="padding:11px 16px;">🏠 Menu</button>
        </div>
      </div>

      <!-- Crying + Feed Modal -->
      <div id="cry-modal" class="cry-modal">
        <h2 class="cry-title">😭 WAAAH! Baby is Crying!</h2>
        <p class="cry-sub">You missed power-ups! Feed your baby fast before the Crumble Beast catches up!</p>
        <div class="feed-grid">
          <button id="btn-milk" class="feed-btn milk">
            <span style="font-size:20px">🍼 Warm Milk</span>
            <span>-${ECONOMY.warmMilkCost} coins · Tier 1 + Boost</span>
          </button>
          <button id="btn-biscuit" class="feed-btn biscuit">
            <span style="font-size:20px">🍪 Golden Biscuit</span>
            <span>-${ECONOMY.goldenBiscuitCost} coins · +1 Tier + Shield</span>
          </button>
        </div>
        <button id="btn-pacifier" class="feed-btn pacifier">
          <span>👶 FREE Pacifier Rescue: Tap <b id="pacifier-left">${ECONOMY.pacifierTaps}</b>×</span>
        </button>
      </div>

      <!-- Mobile / On-screen Touch Controls -->
      <div class="touch-controls">
        <div class="touch-group">
          <button id="t-left" class="touch-btn">◀<span>Left</span></button>
          <button id="t-right" class="touch-btn">▶<span>Right</span></button>
        </div>
        <div class="touch-group">
          <button id="t-turbo" class="touch-btn turbo">🚀<span>Turbo</span></button>
          <button id="t-jump" class="touch-btn jump">⬆<span>Hop</span></button>
        </div>
      </div>
    </div>

    <!-- Finish / Mother's Hug Modal -->
    <div id="finish-modal" class="finish-modal">
      <h2 class="finish-title" id="finish-title">🤱 MOTHER'S HUG!</h2>
      <p class="finish-sub" id="finish-sub">You won the Sunlit Nursery race!</p>
      <div class="finish-stars" id="finish-stars">⭐⭐⭐</div>
      <div class="finish-stats">
        <div class="stat-box"><div class="stat-val" id="stat-place">1st</div><div class="stat-lbl">Finish</div></div>
        <div class="stat-box"><div class="stat-val" id="stat-time">24.4s</div><div class="stat-lbl" id="stat-time-lbl">Time</div></div>
        <div class="stat-box"><div class="stat-val" id="stat-best">--</div><div class="stat-lbl">Best</div></div>
        <div class="stat-box"><div class="stat-val" id="stat-reward">+120 🪙</div><div class="stat-lbl">Earned</div></div>
      </div>
      <div class="finish-actions">
        <button id="btn-menu" class="icon-btn" style="padding:11px 16px;">🏠 Rooms</button>
        <button id="btn-replay" class="icon-btn" style="padding:11px 16px;">🔄 Replay</button>
        <button id="btn-next" class="play-btn" style="padding:11px 20px;font-size:15px;">Next Room ▶</button>
      </div>
    </div>
  `;

  const el = (id) => rootEl.querySelector('#' + id);

  // Cache DOM refs for zero-GC HUD updates
  const dom = {
    fxLvlBadge: el('fx-lvl-badge'),
    fxLvlText: el('fx-lvl-text'),
    fxSlider: el('fx-slider'),
    fpsBadge: el('fps-badge'),
    btnQuality: el('btn-quality'),
    menuOverlay: el('menu-overlay'),
    menuWallet: el('menu-wallet'),
    raceHud: el('race-hud'),
    hudPos: el('hud-pos'),
    hudTier: el('hud-tier'),
    hudCoins: el('hud-coins'),
    hudCombo: el('hud-combo'),
    hudProgFill: el('hud-prog-fill'),
    hudBeastMark: el('hud-beast-mark'),
    hudBabyMark: el('hud-baby-mark'),
    hudRoomName: el('hud-room-name'),
    hudDistLeft: el('hud-dist-left'),
    beastWarning: el('beast-warning'),
    beastVignette: el('beast-vignette'),
    speedLines: el('speed-lines'),
    toastBanner: el('toast-banner'),
    popupLayer: el('popup-layer'),
    countdownOverlay: el('countdown-overlay'),
    countdownNum: el('countdown-num'),
    pauseModal: el('pause-modal'),
    cryModal: el('cry-modal'),
    finishModal: el('finish-modal'),
    tTurbo: el('t-turbo'),
  };

  // Realism drawer setup
  const wordsContainer = el('fx-words');
  const wordCheckboxes = {};
  REALISM_WORDS.forEach((w) => {
    const lbl = document.createElement('label');
    lbl.className = 'fx-word';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = SWITCHES[w.key];
    cb.addEventListener('change', () => setWord(w.key, cb.checked));
    lbl.appendChild(cb);
    lbl.appendChild(document.createTextNode(w.label));
    wordsContainer.appendChild(lbl);
    wordCheckboxes[w.key] = cb;
  });

  el('fx-toggle').addEventListener('click', () => el('fx-drawer').classList.toggle('open'));
  el('fx-slider').addEventListener('input', (e) => setLevel(parseInt(e.target.value, 10)));

  rootEl.querySelectorAll('.q-btn').forEach((btn) => {
    btn.addEventListener('click', () => setQuality(btn.dataset.q));
  });

  dom.btnQuality.addEventListener('click', () => {
    setQuality(SWITCHES.quality === 'ultra' ? 'smooth' : 'ultra');
  });

  function syncSwitchesUI() {
    dom.fxLvlBadge.textContent = SWITCHES.LEVEL;
    dom.fxLvlText.textContent = `LEVEL ${SWITCHES.LEVEL} / 10`;
    dom.btnQuality.textContent = SWITCHES.quality === 'ultra' ? '✨ Ultra' : '⚡ Smooth';
    rootEl.querySelectorAll('.q-btn').forEach((btn) => {
      const active = btn.dataset.q === SWITCHES.quality;
      btn.style.background = active ? '#ff9a62' : 'rgba(255,255,255,0.16)';
      btn.style.color = active ? '#2a1d1a' : '#fff';
      btn.style.fontWeight = active ? '800' : '600';
    });
    dom.fxSlider.value = SWITCHES.LEVEL;
    REALISM_WORDS.forEach((w) => {
      wordCheckboxes[w.key].checked = SWITCHES[w.key];
    });
  }

  // Room cards
  let selectedRoom = 0;
  function renderRoomCards(starsMap = {}, bestTimes = {}) {
    const grid = el('rooms-grid');
    grid.innerHTML = '';
    ROOMS.forEach((r) => {
      const btn = document.createElement('button');
      btn.className = 'room-btn' + (r.id === selectedRoom ? ' selected' : '');
      const st = starsMap[r.id] || 0;
      const starStr = '★'.repeat(st) + '☆'.repeat(3 - st);
      const best = bestTimes[r.id] ? ` · ${bestTimes[r.id].toFixed(1)}s` : '';
      btn.innerHTML = `
        <div class="r-icon">${r.icon}</div>
        <div class="r-name">${r.shortName}</div>
        <div class="r-meta">${r.length}m${best}</div>
        <div class="r-stars">${starStr}</div>
      `;
      btn.addEventListener('click', () => {
        selectedRoom = r.id;
        renderRoomCards(starsMap, bestTimes);
        callbacks.onSelectRoom(r.id);
      });
      grid.appendChild(btn);
    });
  }

  // Button bindings
  el('btn-play').addEventListener('click', () => callbacks.onStartRace(selectedRoom));
  el('btn-mute').addEventListener('click', () => {
    const muted = callbacks.onToggleMute();
    el('btn-mute').textContent = muted ? '🔇 Muted' : '🔊 Sound';
  });
  el('btn-reel').addEventListener('click', () => {
    document.body.classList.toggle('reel-mode');
    callbacks.onResize();
  });

  el('btn-pause').addEventListener('click', () => callbacks.onTogglePause());
  el('btn-resume').addEventListener('click', () => callbacks.onTogglePause(false));
  el('btn-pause-restart').addEventListener('click', () => callbacks.onStartRace(selectedRoom));
  el('btn-pause-menu').addEventListener('click', () => callbacks.onReturnMenu());

  el('btn-milk').addEventListener('click', () => callbacks.onFeed('milk'));
  el('btn-biscuit').addEventListener('click', () => callbacks.onFeed('biscuit'));
  el('btn-pacifier').addEventListener('click', () => callbacks.onFeed('pacifier'));

  el('btn-menu').addEventListener('click', () => callbacks.onReturnMenu());
  el('btn-replay').addEventListener('click', () => callbacks.onStartRace(selectedRoom));
  el('btn-next').addEventListener('click', () => {
    selectedRoom = (selectedRoom + 1) % ROOMS.length;
    callbacks.onStartRace(selectedRoom);
  });

  // Touch buttons: instant pointerdown with visual press feedback & zero double-fire
  const bindTouch = (id, fn) => {
    const btn = el(id);
    let lastFire = 0;
    const trigger = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const now = performance.now();
      if (now - lastFire < 75) return;
      lastFire = now;
      btn.classList.add('pressed');
      window.setTimeout(() => btn.classList.remove('pressed'), 120);
      fn();
    };
    if (window.PointerEvent) {
      btn.addEventListener('pointerdown', trigger, { passive: false });
    } else {
      btn.addEventListener('touchstart', trigger, { passive: false });
      btn.addEventListener('mousedown', trigger);
    }
  };
  bindTouch('t-left', () => callbacks.onLeft());
  bindTouch('t-right', () => callbacks.onRight());
  bindTouch('t-jump', () => callbacks.onJump());
  bindTouch('t-turbo', () => callbacks.onTurbo());

  // Toast helper
  let toastTimer = null;
  function showToast(text, duration = 1200) {
    const t = dom.toastBanner;
    t.textContent = text;
    t.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), duration);
  }

  // Floating Arcade Popup (+10, NICE HOP! +15, OVERTAKE!, LEVEL UP!)
  function showPopup(text, kind = 'gold') {
    const layer = dom.popupLayer;
    if (!layer) return;
    // Cap simultaneous popups to 4 for clean HUD & zero DOM bloat
    while (layer.children.length >= 4) layer.firstElementChild.remove();
    const div = document.createElement('div');
    div.className = 'arcade-popup ' + kind;
    div.textContent = text;
    layer.appendChild(div);
    window.setTimeout(() => div.remove(), 900);
  }

  function showCountdown(label) {
    if (!label) {
      dom.countdownOverlay.classList.remove('show');
      return;
    }
    dom.countdownNum.textContent = label;
    dom.countdownNum.classList.remove('pop');
    void dom.countdownNum.offsetWidth;
    dom.countdownNum.classList.add('pop');
    dom.countdownOverlay.classList.add('show');
  }

  function setPaused(paused) {
    dom.pauseModal.classList.toggle('show', Boolean(paused));
  }

  function showMenu(wallet, starsMap, activeRoomId, bestTimes = {}) {
    selectedRoom = activeRoomId;
    dom.menuWallet.textContent = wallet;
    renderRoomCards(starsMap, bestTimes);
    dom.menuOverlay.classList.remove('hidden');
    dom.raceHud.classList.add('hidden');
    dom.finishModal.classList.remove('show');
    dom.cryModal.classList.remove('show');
    dom.pauseModal.classList.remove('show');
    dom.countdownOverlay.classList.remove('show');
  }

  // Cached HUD state so we only write DOM when values actually change!
  const cache = {
    placeStr: '', tierStr: '', wallet: -1, comboStr: '', comboShown: false,
    progPct: -1, babyPct: -1, beastPct: -1, distM: -1,
    beastClose: false, turboShown: false, speedLines: 0, fps: -1
  };

  function showRaceHUD(room) {
    dom.menuOverlay.classList.add('hidden');
    dom.finishModal.classList.remove('show');
    dom.cryModal.classList.remove('show');
    dom.pauseModal.classList.remove('show');
    dom.raceHud.classList.remove('hidden');
    dom.hudRoomName.textContent = `${room.icon} ${room.name}`;
    cache.placeStr = '';
    cache.tierStr = '';
    cache.wallet = -1;
    cache.distM = -1;
  }

  function updateHUD({ place, tier, speed, wallet, progress, beastProgress, distLeft, beastClose, turboReady, comboMult = 1, comboCount = 0, speedLineAmt = 0 }) {
    const ordinals = ['1st', '2nd', '3rd', '4th', '5th'];
    const placeStr = `${ordinals[Math.min(place - 1, 4)]} / 5`;
    if (placeStr !== cache.placeStr) {
      cache.placeStr = placeStr;
      dom.hudPos.textContent = placeStr;
    }

    const tCfg = TIERS[tier];
    const tierStr = `${tCfg.icon} ${tCfg.name} · ${speed.toFixed(1)} m/s`;
    if (tierStr !== cache.tierStr) {
      cache.tierStr = tierStr;
      dom.hudTier.textContent = tierStr;
    }

    if (wallet !== cache.wallet) {
      cache.wallet = wallet;
      dom.hudCoins.textContent = wallet;
    }

    const showCombo = comboMult > 1;
    if (showCombo !== cache.comboShown) {
      cache.comboShown = showCombo;
      dom.hudCombo.classList.toggle('hidden', !showCombo);
    }
    if (showCombo) {
      const cStr = `🔥 ${comboMult}× (${comboCount})`;
      if (cStr !== cache.comboStr) {
        cache.comboStr = cStr;
        dom.hudCombo.textContent = cStr;
      }
    }

    const pct = Math.round(Math.max(0, Math.min(100, progress * 100)));
    if (pct !== cache.progPct) {
      cache.progPct = pct;
      dom.hudProgFill.style.width = `${pct}%`;
      dom.hudBabyMark.style.left = `${Math.max(2, Math.min(98, pct))}%`;
    }

    const bpct = Math.round(Math.max(0, Math.min(96, beastProgress * 100)));
    if (bpct !== cache.beastPct) {
      cache.beastPct = bpct;
      dom.hudBeastMark.style.left = `${bpct}%`;
    }

    const distM = Math.max(0, Math.ceil(distLeft));
    if (distM !== cache.distM) {
      cache.distM = distM;
      dom.hudDistLeft.textContent = `${distM} m to Mom 🤱`;
    }

    if (beastClose !== cache.beastClose) {
      cache.beastClose = beastClose;
      dom.beastWarning.classList.toggle('show', beastClose);
      dom.beastVignette.classList.toggle('show', beastClose);
    }

    const showTurbo = tier === 5 && turboReady;
    if (showTurbo !== cache.turboShown) {
      cache.turboShown = showTurbo;
      dom.tTurbo.classList.toggle('show', showTurbo);
    }

    const sl = Math.round(speedLineAmt * 10) / 10;
    if (sl !== cache.speedLines) {
      cache.speedLines = sl;
      dom.speedLines.style.opacity = String(sl);
    }
  }

  function updateCryModal(visible, wallet, pacifierLeft) {
    dom.cryModal.classList.toggle('show', visible);
    if (!visible) return;
    el('btn-milk').disabled = wallet < ECONOMY.warmMilkCost;
    el('btn-biscuit').disabled = wallet < ECONOMY.goldenBiscuitCost;
    el('pacifier-left').textContent = pacifierLeft;
  }

  function showFinish({ place, timeSec, bestTimeSec, isNewBest, reward, stars, roomName, caughtByBeast }) {
    dom.raceHud.classList.add('hidden');
    dom.cryModal.classList.remove('show');
    dom.pauseModal.classList.remove('show');
    dom.countdownOverlay.classList.remove('show');
    dom.beastWarning.classList.remove('show');
    dom.toastBanner.classList.remove('show');
    dom.finishModal.classList.add('show');
    if (caughtByBeast) {
      el('finish-title').textContent = '🍪 TICKLED BY CRUMBLE BEAST!';
      el('finish-sub').textContent = 'The giant cookie monster caught up — feed faster next time!';
      el('finish-stars').textContent = '☆☆☆';
    } else if (place === 1) {
      el('finish-title').textContent = "🤱 MOTHER'S HUG!";
      el('finish-sub').textContent = isNewBest
        ? `🏆 NEW BEST TIME! 1st Place in ${roomName}!`
        : `1st Place in ${roomName}! Warmest hug ever!`;
      el('finish-stars').textContent = '⭐'.repeat(stars);
    } else {
      el('finish-title').textContent = `🏁 FINISHED ${['1st', '2nd', '3rd', '4th', '5th'][place - 1]}!`;
      el('finish-sub').textContent = `Great race through ${roomName}!`;
      el('finish-stars').textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
    }
    el('stat-place').textContent = caughtByBeast ? 'Caught' : ['1st', '2nd', '3rd', '4th', '5th'][place - 1];
    el('stat-time').textContent = `${timeSec.toFixed(1)}s`;
    el('stat-time-lbl').textContent = isNewBest ? 'Time 🏆' : 'Time';
    el('stat-best').textContent = bestTimeSec ? `${bestTimeSec.toFixed(1)}s` : '--';
    el('stat-reward').textContent = `+${reward} 🪙`;
  }

  function updateFPS(fps) {
    if (fps !== cache.fps) {
      cache.fps = fps;
      dom.fpsBadge.textContent = fps;
    }
  }

  syncSwitchesUI();

  return {
    syncSwitchesUI,
    showMenu,
    showRaceHUD,
    updateHUD,
    updateCryModal,
    showFinish,
    showToast,
    showPopup,
    showCountdown,
    setPaused,
    updateFPS
  };
}
