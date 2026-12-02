// Core configuration, rules constants, scoring parameters, typography, and Mirror Hall palette.

export const CANVAS = {
  width: 1280,
  height: 720,
};

export const GAME_TITLE = 'MIRRORWORD';
export const HERO_RULE_LINE = 'EVERY LETTER MUST MIRROR — build the word that reads the same backwards.';

export const ROUND_LENGTHS = [3, 5, 5, 7, 7];
export const ROUND_SECONDS = 75;
export const MAX_LIVES = 3;
export const DECOY_COUNT = 2;

export const SCORING = {
  baseByLength: {
    3: 120,
    4: 150,
    5: 190,
    7: 270,
  },
  timeBonusPerSec: 2,
  streakStepBonus: 45,
  hintPenalty: 15,
};

export const FONTS = {
  serif: "'Georgia', 'Liberation Serif', 'DejaVu Serif', serif",
  sans: "'Liberation Sans', 'DejaVu Sans', system-ui, sans-serif",
  mono: "'Liberation Mono', 'DejaVu Sans Mono', monospace",
};

export const PALETTE = {
  bgTop: '#051019',
  bgMid: '#0b2231',
  bgDeep: '#071722',
  floorTop: '#081b28',
  floorBottom: '#030b11',

  archStroke: 'rgba(218, 178, 92, 0.16)',
  archFill: 'rgba(13, 39, 56, 0.52)',
  pillarGlow: 'rgba(62, 165, 186, 0.10)',

  goldBright: '#ffe28a',
  goldMain: '#eab955',
  goldDeep: '#a27424',
  goldSoft: 'rgba(234, 185, 85, 0.24)',

  ivory: '#fff9eb',
  ivoryMuted: '#cbd7df',
  tealMuted: '#7da5b8',

  slotBg: '#102737',
  slotBgActive: '#17384d',
  slotBorder: '#356078',

  emeraldBright: '#58f7b6',
  emeraldMain: '#28d48c',
  emeraldBg: '#0c352a',
  emeraldGlow: 'rgba(40, 212, 140, 0.34)',

  crimsonBright: '#ff707b',
  crimsonMain: '#f23c4c',
  crimsonBg: '#3c121a',
  crimsonGlow: 'rgba(242, 60, 76, 0.42)',
  emberOrange: '#ff9b42',

  cyanBright: '#7cf0ff',
  cyanMain: '#38cbe6',
  cyanBg: '#0c303f',
  cyanGlow: 'rgba(56, 203, 230, 0.34)',

  panelBg: 'rgba(8, 24, 36, 0.88)',
  panelBgSolid: '#0a1f2e',
  panelBorder: 'rgba(234, 185, 85, 0.36)',
};

export const LAYOUT = {
  headerY: 16,
  heroBannerY: 74,
  clueY: 132,
  boardCenterY: 312,
  floorHorizonY: 404,
  rackY: 506,
  howToY: 632,
};
