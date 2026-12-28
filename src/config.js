// Core game design constants for Pookie Racing

export const LANE_X = [-2.55, 0, 2.55];
export const TRACK_WIDTH = 9.4;

export const TIERS = [
  {
    tier: 0,
    name: 'Crawl',
    icon: '👶',
    speed: 4.5,
    jumpVel: 6.2,
    perk: 'Nimble lane swaps; ducks under low toys',
    color: 0xffb38a
  },
  {
    tier: 1,
    name: 'Push Walker',
    icon: '🚶',
    speed: 6.5,
    jumpVel: 6.8,
    perk: 'Steady grip; nudges small foam blocks aside',
    color: 0x56b4ff
  },
  {
    tier: 2,
    name: 'Tricycle',
    icon: '🚲',
    speed: 8.5,
    jumpVel: 7.4,
    perk: 'Bell startles nearby rivals; hops low toys',
    color: 0xff6b6b
  },
  {
    tier: 3,
    name: 'Balance Bike',
    icon: '🛴',
    speed: 10.5,
    jumpVel: 7.9,
    perk: 'Tight carving drift; resists candy pull',
    color: 0x38d39f
  },
  {
    tier: 4,
    name: 'Pedal Toy Car',
    icon: '🚗',
    speed: 12.5,
    jumpVel: 8.2,
    perk: 'Front bumper absorbs 1 toy crash safely',
    color: 0xffca3a,
    hasShield: true
  },
  {
    tier: 5,
    name: 'Rocket Stroller',
    icon: '🚀',
    speed: 15.5,
    jumpVel: 8.8,
    perk: '4 s turbo burst + golden sparkle trail',
    color: 0xa855f7,
    hasTurbo: true
  }
];

export const ROOMS = [
  {
    id: 0,
    name: 'Sunlit Nursery',
    shortName: 'Nursery',
    icon: '🧸',
    length: 400,
    speedMin: 1.0,
    speedMax: 1.35,
    vibe: 'Morning sunbeams, warm oak planks, crib rails & soft rugs',
    hazardLabel: 'Blocks & foam cubes',
    floorType: 'oak',
    reflective: false,
    skyTop: '#9fd8ff',
    skyMid: '#fff0d8',
    skyBot: '#f5d7b0',
    sunColor: 0xfff1d6,
    sunIntensity: 2.05,
    fogColor: 0xfae6d2,
    fogDensity: 0.0040,
    wallColor: 0xe8cfb4,
    accentColor: 0xffb38a,
    hazardKind: 'blocks',
    zoneKind: 'rug'
  },
  {
    id: 1,
    name: 'Marble Kitchen',
    shortName: 'Kitchen',
    icon: '🥛',
    length: 520,
    speedMin: 1.1,
    speedMax: 1.45,
    vibe: 'Glossy checkerboard marble, planar reflections & cabinets',
    hazardLabel: 'Spilled milk & rolling apples',
    floorType: 'marble',
    reflective: true,
    skyTop: '#bfe5ff',
    skyMid: '#ffffff',
    skyBot: '#e3ecf5',
    sunColor: 0xfffaf0,
    sunIntensity: 2.0,
    fogColor: 0xeef3f8,
    fogDensity: 0.0036,
    wallColor: 0xcbd8e6,
    accentColor: 0x56b4ff,
    hazardKind: 'apples',
    zoneKind: 'milk'
  },
  {
    id: 2,
    name: 'Cosy Living Room',
    shortName: 'Living Room',
    icon: '🛋️',
    length: 650,
    speedMin: 1.15,
    speedMax: 1.55,
    vibe: 'Polished oak + plush carpet strips, golden-hour light',
    hazardLabel: 'RC cars & cushions',
    floorType: 'oak',
    reflective: false,
    skyTop: '#7ea8e8',
    skyMid: '#ffcf96',
    skyBot: '#d99866',
    sunColor: 0xffd29a,
    sunIntensity: 2.15,
    fogColor: 0xf3d4b4,
    fogDensity: 0.0042,
    wallColor: 0xd9bea0,
    accentColor: 0xe07a5f,
    hazardKind: 'rccar',
    zoneKind: 'carpet'
  },
  {
    id: 3,
    name: 'Sunny Backyard',
    shortName: 'Backyard',
    icon: '🌻',
    length: 780,
    speedMin: 1.2,
    speedMax: 1.6,
    vibe: 'Patio pavers, lush lawn edges, white fence & sprinkler mist',
    hazardLabel: 'Garden hoses & cones',
    floorType: 'patio',
    reflective: false,
    skyTop: '#4aa8ff',
    skyMid: '#b5e3ff',
    skyBot: '#dff5c8',
    sunColor: 0xfff7dc,
    sunIntensity: 2.2,
    fogColor: 0xd6eefc,
    fogDensity: 0.0035,
    wallColor: 0x86c86b,
    accentColor: 0x38d39f,
    hazardKind: 'cones',
    zoneKind: 'sprinkler'
  },
  {
    id: 4,
    name: 'Grand Toy Store',
    shortName: 'Toy Store',
    icon: '🎪',
    length: 950,
    speedMin: 1.25,
    speedMax: 1.65,
    vibe: 'Polished terrazzo aisles, warm shelf lights & boost belts',
    hazardLabel: 'Plushie piles & conveyor pads',
    floorType: 'terrazzo',
    reflective: true,
    skyTop: '#ff96c5',
    skyMid: '#ffe2b8',
    skyBot: '#f5d0ff',
    sunColor: 0xfff2e0,
    sunIntensity: 2.0,
    fogColor: 0xf9e5f0,
    fogDensity: 0.0038,
    wallColor: 0xe8d0e4,
    accentColor: 0xa855f7,
    hazardKind: 'plushie',
    zoneKind: 'conveyor'
  }
];

export const RIVALS = [
  {
    id: 'golu',
    name: 'Golu',
    trait: 'Calm Tactician',
    onesieColor: 0x4da6ff,
    hairColor: 0x2c1c14,
    skinColor: 0xf1c29b,
    baseSkill: 0.94,
    gateSeek: 0.7,
    candyResist: 0.85,
    dodgeSkill: 0.88
  },
  {
    id: 'mishi',
    name: 'Mishi',
    trait: 'Speed Demon',
    onesieColor: 0xff6b9d,
    hairColor: 0x4a2511,
    skinColor: 0xf7cdb0,
    baseSkill: 1.03,
    gateSeek: 0.95,
    candyResist: 0.7,
    dodgeSkill: 0.62
  },
  {
    id: 'chintu',
    name: 'Chintu',
    trait: 'Candy Magnet',
    onesieColor: 0x38d39f,
    hairColor: 0x1e1612,
    skinColor: 0xe3ad82,
    baseSkill: 0.98,
    gateSeek: 0.65,
    candyResist: 0.35,
    dodgeSkill: 0.76
  },
  {
    id: 'zoya',
    name: 'Zoya',
    trait: 'Steady Climber',
    onesieColor: 0xffb703,
    hairColor: 0x3b2314,
    skinColor: 0xebc09c,
    baseSkill: 0.97,
    gateSeek: 0.82,
    candyResist: 0.8,
    dodgeSkill: 0.82,
    rubberBand: true
  }
];

export const ECONOMY = {
  starterWallet: 100,
  coinValue: 10,
  streakBonus: 20,
  streakLength: 5,
  warmMilkCost: 15,
  goldenBiscuitCost: 30,
  pacifierTapsNeeded: 5,
  finishRewards: [120, 80, 60, 40, 40]
};
