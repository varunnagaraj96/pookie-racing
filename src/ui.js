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
            <button class="q-btn" data-q="low" style="font-size:10px;padding:2px 6px;border-radius:6px;border:none;cursor:pointer;">Low</button>
            <button class="q-btn" data-q="high" style="font-size:10px;padding:2px 6px;border-radius:6px;border:none;cursor:pointer;">High</button>
            <button class="q-btn" data-q="ultra" style="font-size:10px;padding:2px 6px;border-radius:6px;border:none;cursor:pointer;">Ultra</button>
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
        <p class="brand-sub">Crawl → Rocket Stroller · Escape the Crumble Beast · Win Mother's Hug</p>
      </div>

      <div class="menu-card">
        <div class="menu-top-row">
          <div class="wallet-pill">🪙 Wallet: <span id="menu-wallet">100</span> coins</div>
          <div style="display:flex;gap:6px;">
            <button id="btn-reel" class="icon-btn" title="Toggle 9:16 Reel Mode">📱 9:16</button>
            <button id="btn-mute" class="icon-btn">🔊 Sound</button>
          </div>
        </div>

        <div id="rooms-grid" class="rooms-grid"></div>

        <div class="cta-row">
          <div class="controls-hint">
            ⌨️ <b>A/D</b> or <b>←/→</b> lanes · <b>Space/↑</b> jump · <b>Shift</b> Rocket Turbo · 📱 Swipe or tap controls
          </div>
          <button id="btn-play" class="play-btn">🏁 START RACE</button>
        </div>
      </div>
    </div>

    <!-- In-Race HUD -->
    <div id="race-hud" class="race-hud hidden">
      <div id="beast-vignette" class="beast-vignette"></div>
      <div class="hud-top">
        <div class="hud-left-cluster">
          <div class="hud-pill-row">
            <div class="hud-pill pos" id="hud-pos">1st / 5</div>
            <div class="hud-pill tier" id="hud-tier">👶 Crawl · 4.5 m/s</div>
            <div class="hud-pill coins">🪙 <span id="hud-coins">100</span></div>
            <div class="hud-pill speed-mult" id="hud-mult">Floor 1.00×</div>
          </div>
          <div class="progress-wrap">
            <div class="progress-track">
              <div class="progress-fill" id="hud-prog-fill"></div>
              <div class="progress-marker" id="hud-beast-mark" style="left:0%">🍪</div>
              <div class="progress-marker" id="hud-baby-mark" style="left:2%">👶</div>
            </div>
            <div class="progress-meta">
              <span id="hud-room-name">Sunlit Nursery</span>
              <span id="hud-dist-left">400 m to Mom's Hug 🤱</span>
            </div>
          </div>
        </div>
      </div>

      <div id="beast-warning" class="beast-warning">🍪 CRUMBLE BEAST CLOSING IN!</div>
      <div id="toast-banner" class="toast-banner"></div>

      <!-- Crying + Feed Modal -->
      <div id="cry-modal" class="cry-modal">
        <h2 class="cry-title">😭 WAAAH! Baby is Crying!</h2>
        <p class="cry-sub">You missed power-ups! Feed your baby fast before the Crumble Beast catches up!</p>
        <div class="feed-grid">
          <button id="btn-milk" class="feed-btn milk">
            <span style="font-size:20px">🍼 Warm Milk</span>
            <span>-${ECONOMY.warmMilkCost} coins · Tier 1 Restart</span>
          </button>
          <button id="btn-biscuit" class="feed-btn biscuit">
            <span style="font-size:20px">🍪 Golden Biscuit</span>
            <span>-${ECONOMY.goldenBiscuitCost} coins · +1 Tier + Shield</span>
          </button>
        </div>
        <button id="btn-pacifier" class="feed-btn pacifier">
          <span>👶 FREE Pacifier Rescue: Tap <b id="pacifier-left">${ECONOMY.pacifierTapsNeeded}</b>×</span>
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
        <div class="stat-box"><div class="stat-val" id="stat-time">32.4s</div><div class="stat-lbl">Time</div></div>
        <div class="stat-box"><div class="stat-val" id="stat-reward">+120 🪙</div><div class="stat-lbl">Prize</div></div>
      </div>
      <div class="finish-actions">
        <button id="btn-menu" class="icon-btn" style="padding:11px 16px;">🏠 Rooms</button>
        <button id="btn-replay" class="icon-btn" style="padding:11px 16px;">🔄 Replay</button>
        <button id="btn-next" class="play-btn" style="padding:11px 20px;font-size:15px;">Next Room ▶</button>
      </div>
    </div>
  `;

  const el = (id) => rootEl.querySelector('#' + id);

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

  function syncSwitchesUI() {
    el('fx-lvl-badge').textContent = SWITCHES.LEVEL;
    el('fx-lvl-text').textContent = `LEVEL ${SWITCHES.LEVEL} / 10`;
    rootEl.querySelectorAll('.q-btn').forEach((btn) => {
      const active = btn.dataset.q === SWITCHES.quality;
      btn.style.background = active ? '#ff9a62' : 'rgba(255,255,255,0.16)';
      btn.style.color = active ? '#2a1d1a' : '#fff';
      btn.style.fontWeight = active ? '800' : '600';
    });
    el('fx-slider').value = SWITCHES.LEVEL;
    REALISM_WORDS.forEach((w) => {
      wordCheckboxes[w.key].checked = SWITCHES[w.key];
    });
  }

  // Room cards
  let selectedRoom = 0;
  function renderRoomCards(starsMap = {}) {
    const grid = el('rooms-grid');
    grid.innerHTML = '';
    ROOMS.forEach((r) => {
      const btn = document.createElement('button');
      btn.className = 'room-btn' + (r.id === selectedRoom ? ' selected' : '');
      const st = starsMap[r.id] || 0;
      const starStr = '★'.repeat(st) + '☆'.repeat(3 - st);
      btn.innerHTML = `
        <div class="r-icon">${r.icon}</div>
        <div class="r-name">${r.shortName}</div>
        <div class="r-meta">${r.length} m · ${r.speedMax}×</div>
        <div class="r-stars">${starStr}</div>
      `;
      btn.addEventListener('click', () => {
        selectedRoom = r.id;
        renderRoomCards(starsMap);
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
    const b = el(id);
    let lastFire = 0;
    const trigger = (e) => {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      const now = performance.now();
      if (now - lastFire < 45) return;
      lastFire = now;
      b.classList.add('pressed');
      fn();
    };
    const release = () => b.classList.remove('pressed');
    b.addEventListener('pointerdown', trigger, { passive: false });
    b.addEventListener('pointerup', release);
    b.addEventListener('pointercancel', release);
    b.addEventListener('pointerleave', release);
    // Prevent synthetic delayed click after touch from bubbling or double-firing
    b.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (performance.now() - lastFire > 220) trigger(null);
      setTimeout(release, 90);
    });
  };
  bindTouch('t-left', () => callbacks.onMoveLane(-1));
  bindTouch('t-right', () => callbacks.onMoveLane(1));
  bindTouch('t-jump', () => callbacks.onJump());
  bindTouch('t-turbo', () => callbacks.onTurbo());

  let toastTimer = null;
  function showToast(text, durationMs = 1500) {
    const tb = el('toast-banner');
    tb.textContent = text;
    tb.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => tb.classList.remove('show'), durationMs);
  }

  function showMenu(wallet, starsMap, roomId) {
    selectedRoom = roomId;
    el('menu-wallet').textContent = wallet;
    renderRoomCards(starsMap);
    el('menu-overlay').classList.remove('hidden');
    el('race-hud').classList.add('hidden');
    el('cry-modal').classList.remove('show');
    el('finish-modal').classList.remove('show');
  }

  function showRaceHUD(room) {
    el('menu-overlay').classList.add('hidden');
    el('race-hud').classList.remove('hidden');
    el('cry-modal').classList.remove('show');
    el('finish-modal').classList.remove('show');
    el('beast-warning').classList.remove('show');
    el('beast-vignette').classList.remove('show');
    el('toast-banner').classList.remove('show');
    el('hud-room-name').textContent = `${room.icon} ${room.name}`;
  }

  function updateHUD({ place, tier, speed, wallet, floorMult, progress, beastProgress, distLeft, beastClose, turboReady, slowed }) {
    const ord = ['1st', '2nd', '3rd', '4th', '5th'][place - 1] || `${place}th`;
    el('hud-pos').textContent = `${ord} / 5`;
    const ti = TIERS[tier];
    el('hud-tier').textContent = slowed
      ? `🍭 Slowed · ${speed.toFixed(1)} m/s`
      : `${ti.icon} ${ti.name} · ${speed.toFixed(1)} m/s`;
    el('hud-tier').classList.toggle('slowed', Boolean(slowed));
    el('hud-coins').textContent = wallet;
    el('hud-mult').textContent = `Floor ${floorMult.toFixed(2)}×`;
    const pct = Math.max(0, Math.min(100, progress * 100));
    const bpct = Math.max(0, Math.min(98, beastProgress * 100));
    el('hud-prog-fill').style.width = `${pct}%`;
    el('hud-baby-mark').style.left = `${pct}%`;
    el('hud-beast-mark').style.left = `${bpct}%`;
    el('hud-dist-left').textContent = `${Math.max(0, Math.round(distLeft))} m to Mom's Hug 🤱`;
    el('beast-warning').classList.toggle('show', beastClose);
    el('beast-vignette').classList.toggle('show', beastClose);
    el('t-turbo').classList.toggle('show', tier === 5 && turboReady);
  }

  function updateCryModal(visible, wallet, pacifierLeft) {
    const modal = el('cry-modal');
    modal.classList.toggle('show', visible);
    if (!visible) return;
    el('btn-milk').disabled = wallet < ECONOMY.warmMilkCost;
    el('btn-biscuit').disabled = wallet < ECONOMY.goldenBiscuitCost;
    el('pacifier-left').textContent = pacifierLeft;
  }

  function showFinish({ place, timeSec, reward, stars, roomName, caughtByBeast }) {
    el('race-hud').classList.add('hidden');
    el('cry-modal').classList.remove('show');
    el('beast-warning').classList.remove('show');
    el('toast-banner').classList.remove('show');
    el('finish-modal').classList.add('show');
    if (caughtByBeast) {
      el('finish-title').textContent = '🍪 TICKLED BY CRUMBLE BEAST!';
      el('finish-sub').textContent = 'The giant cookie monster caught up — feed faster next time!';
      el('finish-stars').textContent = '☆☆☆';
    } else if (place === 1) {
      el('finish-title').textContent = "🤱 MOTHER'S HUG!";
      el('finish-sub').textContent = `1st Place in ${roomName}! Warmest hug ever!`;
      el('finish-stars').textContent = '⭐'.repeat(stars);
    } else {
      el('finish-title').textContent = `🏁 FINISHED ${['1st', '2nd', '3rd', '4th', '5th'][place - 1]}!`;
      el('finish-sub').textContent = `Great race through ${roomName}!`;
      el('finish-stars').textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
    }
    el('stat-place').textContent = caughtByBeast ? 'Caught' : ['1st', '2nd', '3rd', '4th', '5th'][place - 1];
    el('stat-time').textContent = `${timeSec.toFixed(1)}s`;
    el('stat-reward').textContent = `+${reward} 🪙`;
  }

  function updateFPS(fps) {
    el('fps-badge').textContent = fps;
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
    updateFPS
  };
}
