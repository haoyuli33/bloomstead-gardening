// Every tuning number, colour and layout rect in one place. The garden is a fixed
// 1280x800 logical area; the renderer scales it to the window, so no rule below depends
// on the screen size. A day is player-paced: the gardener works in real time, growth
// happens overnight when End Day is pressed.

export const VIEW = { width: 1280, height: 800 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The 21-day calendar: 7 spring days, 7 summer, 7 autumn, then the Autumn Festival. */
export const SEASONS = [
  { name: 'Spring', days: [1, 7], sky: '#a8d8e8', grass: '#7ec850', grassDark: '#5da83c', light: '#fff3c4' },
  { name: 'Summer', days: [8, 14], sky: '#8ecdef', grass: '#5cb84a', grassDark: '#459a37', light: '#ffe98a' },
  { name: 'Autumn', days: [15, 21], sky: '#f2c48d', grass: '#c9a13b', grassDark: '#a67c2e', light: '#ffd9a0' },
];

export const TOTAL_DAYS = 21;
export const START_COINS = 40;
export const START_SEEDS = { turnip: 4, carrot: 3, tomato: 2, corn: 2, pumpkin: 1 };

/** Overnight, a bed keeps this share of its moisture, then morning dew adds a little. */
export const MOISTURE_CARRY = 0.55;
export const DEW = 8;
/** A dry-spell day drains this much moisture from every bed overnight. */
export const DRY_DRAIN = 88;
/** Rain adds this much moisture to every bed. */
export const RAIN_WATER = 34;

/** A crow that is not shooed eats its crop after this many seconds of pecking. */
export const CROW_PECK_SECONDS = 7;
/** Chance a ripe bed gains a crow each second (only while the gardener is out). */
export const CROW_SPAWN_PER_SECOND = 0.012;
/** Chance a damp bed gains a slug at dawn. */
export const SLUG_DAWN_CHANCE = 0.35;
/** A bed with moisture at or above this can grow a slug at dawn. */
export const SLUG_DAMP_AT = 70;

/** A bed needs at least this moisture to grow at full speed overnight. */
export const GROWTH_MOISTURE_FULL = 50;
/** Season affinity: growth multiplier in a crop's favourite season, and out of it. */
export const SEASON_IN = 1.45;
export const SEASON_OUT = 0.75;
/** Fertility at or above this makes produce plump: +25% sale price. */
export const PLUMP_FERTILITY = 70;
export const PLUMP_BONUS = 0.25;
/** Village orders pay this multiple of the day's market price. */
export const ORDER_MULTIPLIER = 1.6;
/** In the last two days of a season, next season's seeds cost this much less. */
export const LATE_SEASON_DISCOUNT = 0.8;
/** Two withered husks compost into one bag of fertiliser. */
export const HUSKS_PER_COMPOST = 2;
/** One bag of fertiliser adds this much fertility to a bed. */
export const COMPOST_FERTILITY = 40;
/** A scarecrow protects beds this far away (in bed cells) from crows. */
export const SCARECROW_RANGE = 1;
export const SCARECROW_PRICE = 25;

/** The gardener's walking speed, in logical pixels per second. */
export const WALK_SPEED = 260;
/** How long each job's work animation lasts, in seconds. */
export const WORK_TIME = { hoe: 0.7, plant: 0.55, water: 0.9, harvest: 0.6, fertilise: 0.6, shoo: 0.5, flick: 0.4 };

export const BED_ROWS = 3;
export const BED_COLS = 4;
export const BED_COUNT = BED_ROWS * BED_COLS;
/** Garden plot area, in logical pixels. Beds are laid out 4 across, 3 down. */
export const GARDEN = { x: 268, y: 92, width: 984, height: 544, gapX: 18, gapY: 34 };
export const BED = {
  width: (GARDEN.width - (BED_COLS - 1) * GARDEN.gapX) / BED_COLS,
  height: (GARDEN.height - (BED_ROWS - 1) * GARDEN.gapY) / BED_ROWS,
};

/** Left sidebar: seed shelf, basket and orders. */
export const SIDEBAR = { x: 0, y: 72, width: 252, height: 728 };
/** Top bar: title, calendar pips, weather, coins. */
export const TOPBAR = { x: 0, y: 0, width: 1280, height: 64 };
/** Bottom bar: tools, End Day, help, mute. Spans the garden's width only. */
export const BOTTOMBAR = { x: 260, y: 672, width: 1020, height: 128 };

export const PALETTE = {
  sky: '#a8d8e8',
  soil: '#6b4a2f',
  soilWet: '#4a2f1d',
  soilDry: '#8a6a45',
  soilRow: '#5d3f27',
  panel: '#fff8e7',
  panelEdge: '#d9c39a',
  ink: '#3a2a18',
  muted: '#7a6a52',
  accent: '#3f7d2c',
  accentLight: '#7ec850',
  gold: '#e8a91c',
  red: '#d94f3d',
  water: '#4fa8e0',
  toast: '#2f2416',
  night: '#1d2b4a',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best festival result is kept between visits (this browser only). */
export const BEST_KEY = 'bloomstead.best';

export function seasonForDay(day) {
  for (const season of SEASONS) {
    if (day >= season.days[0] && day <= season.days[1]) return season;
  }
  return SEASONS[2];
}

export function seasonIndexForDay(day) {
  if (day <= 7) return 0;
  if (day <= 14) return 1;
  return 2;
}
