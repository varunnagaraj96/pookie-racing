// Seeded PRNG + 11-step Realism Switch Architecture (LEVEL 0..11)

export const REALISM_WORDS = [
  { key: 'pbr', label: '1. PBR Maps' },
  { key: 'hdri', label: '2. HDRI PMREM' },
  { key: 'shadows', label: '3. Soft Shadows' },
  { key: 'ao', label: '4. Dual-Radius AO' },
  { key: 'sss', label: '5. Baby SSS' },
  { key: 'reflections', label: '6. Reflections' },
  { key: 'bloom', label: '7. HDR Bloom' },
  { key: 'volumetric', label: '8. Sunbeams' },
  { key: 'particles', label: '9. GPU Particles' },
  { key: 'motionBlur', label: '10. Motion Blur' },
  { key: 'grade', label: '11. ACES Grade' }
];

const params = new URLSearchParams(window.location.search);

export const URL_FLAGS = {
  reel: params.get('reel') === '1',
  room: params.has('room') ? Math.max(0, Math.min(4, parseInt(params.get('room'), 10) || 0)) : 0,
  seed: params.has('seed') ? (parseInt(params.get('seed'), 10) || 1337) : 1337,
  level: params.has('level') ? Math.max(0, Math.min(11, parseInt(params.get('level'), 10))) : 11,
  autoStart: params.get('autostart') === '1',
  debug: params.get('debug') === '1'
};

export const SWITCHES = {
  LEVEL: URL_FLAGS.level,
  pbr: true,
  hdri: true,
  shadows: true,
  ao: true,
  sss: true,
  reflections: true,
  bloom: true,
  volumetric: true,
  particles: true,
  motionBlur: true,
  grade: true
};

const listeners = new Set();

export function setLevel(level) {
  const clamped = Math.max(0, Math.min(11, Math.round(level)));
  SWITCHES.LEVEL = clamped;
  REALISM_WORDS.forEach((w, idx) => {
    SWITCHES[w.key] = idx < clamped;
  });
  notify();
}

export function setWord(key, value) {
  if (key in SWITCHES) {
    SWITCHES[key] = Boolean(value);
    notify();
  }
}

export function onSwitchesChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function notify() {
  for (const fn of listeners) fn(SWITCHES);
}

// Initialize switches to match URL_FLAGS.level
setLevel(URL_FLAGS.level);

// Deterministic mulberry32 PRNG for reproducible tracks and screenshot comparisons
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
