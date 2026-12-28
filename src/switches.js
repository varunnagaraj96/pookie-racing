// Seeded PRNG + San's 10-Word Realism Stack (LEVEL 0..10) + Smooth/Ultra Quality Presets

export const REALISM_WORDS = [
  { key: 'hardSurface', label: '1. Hard-Surface' },
  { key: 'pbr', label: '2. PBR Materials' },
  { key: 'instancing', label: '3. Instancing' },
  { key: 'sky', label: '4. Physical Sky' },
  { key: 'shadows', label: '5. Soft Shadows' },
  { key: 'reflections', label: '6. Reflections' },
  { key: 'volumetric', label: '7. Volumetric Light' },
  { key: 'bloom', label: '8. Emissive Bloom' },
  { key: 'motionBlur', label: '9. Motion Blur' },
  { key: 'filmic', label: '10. Filmic Grade' }
];

const params = new URLSearchParams(window.location.search);

export const URL_FLAGS = {
  reel: params.get('reel') === '1',
  room: params.has('room') ? Math.max(0, Math.min(4, parseInt(params.get('room'), 10) || 0)) : 0,
  seed: params.has('seed') ? (parseInt(params.get('seed'), 10) || 1337) : 1337,
  level: params.has('level') ? Math.max(0, Math.min(10, parseInt(params.get('level'), 10))) : 10,
  autoStart: params.get('autostart') === '1',
  debug: params.get('debug') === '1'
};

export const IS_MOBILE = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1 && window.innerWidth <= 1024);

function normalizeQuality(q) {
  if (q === 'ultra') return 'ultra';
  if (q === 'smooth' || q === 'low' || q === 'high') return 'smooth';
  return 'smooth';
}

// Default to 'smooth' (native ACESFilmic WebGLRenderer, zero Reflector/EffectComposer overhead) so mobile & desktop stay silky 60 FPS!
const savedQuality = (() => {
  try { return localStorage.getItem('pookie_quality_v6'); } catch (_) { return null; }
})();
const rawQ = params.get('quality') || savedQuality || 'smooth';

export const SWITCHES = {
  LEVEL: URL_FLAGS.level,
  quality: normalizeQuality(rawQ),
  hardSurface: true,
  pbr: true,
  instancing: true,
  sky: true,
  shadows: true,
  reflections: true,
  volumetric: true,
  bloom: true,
  motionBlur: true,
  filmic: true,
  // Legacy aliases kept so nothing breaks
  ao: true,
  sss: true,
  particles: true,
  grade: true
};

const listeners = new Set();

export function setLevel(level) {
  const clamped = Math.max(0, Math.min(10, Math.round(level)));
  SWITCHES.LEVEL = clamped;
  REALISM_WORDS.forEach((w, idx) => {
    SWITCHES[w.key] = idx < clamped;
  });
  SWITCHES.ao = SWITCHES.shadows;
  SWITCHES.sss = SWITCHES.pbr;
  SWITCHES.particles = SWITCHES.instancing;
  SWITCHES.grade = SWITCHES.filmic;
  notify();
}

export function setWord(key, value) {
  if (key in SWITCHES) {
    SWITCHES[key] = Boolean(value);
    if (key === 'shadows') SWITCHES.ao = SWITCHES.shadows;
    if (key === 'pbr') SWITCHES.sss = SWITCHES.pbr;
    if (key === 'instancing') SWITCHES.particles = SWITCHES.instancing;
    if (key === 'filmic') SWITCHES.grade = SWITCHES.filmic;
    notify();
  }
}

export function setQuality(q) {
  const norm = normalizeQuality(q);
  SWITCHES.quality = norm;
  try { localStorage.setItem('pookie_quality_v6', norm); } catch (_) {}
  notify();
}

export function onSwitchesChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function notify() {
  for (const fn of listeners) fn(SWITCHES);
}

setLevel(URL_FLAGS.level);

export function createRng(seed = 1337) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
