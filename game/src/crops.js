// The five crops: what they cost, how long they take, which season loves them, and
// what they look like at each of the five growth stages. Growth is a 0..1 progress;
// stage = floor(progress * 5), so stage 4 is ripe and ready to pick.

export const CROPS = {
  turnip: {
    id: 'turnip', name: 'Turnip', plural: 'Turnips',
    seedPrice: 3, days: 2, season: 'Spring', basePrice: 6,
    blurb: 'Quick and thrifty — pays in two days.',
    leaf: '#5da83c', accent: '#e8e4f0',
  },
  carrot: {
    id: 'carrot', name: 'Carrot', plural: 'Carrots',
    seedPrice: 5, days: 3, season: 'Spring', basePrice: 10,
    blurb: 'Sweet roots, three days in the ground.',
    leaf: '#4c9a3f', accent: '#e8822e',
  },
  tomato: {
    id: 'tomato', name: 'Tomato', plural: 'Tomatoes',
    seedPrice: 6, days: 3, season: 'Summer', basePrice: 12,
    blurb: 'Sun-lover. Heavy clusters in summer.',
    leaf: '#3f8a37', accent: '#e23b2e',
  },
  corn: {
    id: 'corn', name: 'Corn', plural: 'Corn',
    seedPrice: 8, days: 4, season: 'Summer', basePrice: 16,
    blurb: 'Tall stalks, four days to golden ears.',
    leaf: '#6db33f', accent: '#f2c94c',
  },
  pumpkin: {
    id: 'pumpkin', name: 'Pumpkin', plural: 'Pumpkins',
    seedPrice: 12, days: 6, season: 'Autumn', basePrice: 30,
    blurb: 'Slow and grand — plant ahead of autumn.',
    leaf: '#4c8a3a', accent: '#e8821e',
  },
};

export const CROP_ORDER = ['turnip', 'carrot', 'tomato', 'corn', 'pumpkin'];

/** Growth multiplier for a crop on a given day's season. */
export function seasonMultiplier(crop, seasonName) {
  return crop.season === seasonName ? 1.45 : 0.75;
}

/** How many nights a crop needs, at full growth speed, to ripen. */
export function nightsToRipe(crop) {
  return crop.days;
}

/** Stage 0..4 from growth progress 0..1. */
export function stageForGrowth(growth) {
  if (growth >= 1) return 4;
  return Math.min(4, Math.floor(growth * 5));
}

/** A crop's sale price today: base, wobbled by the day's market, plumped by rich soil. */
export function salePrice(crop, wobble, plump) {
  let price = crop.basePrice * wobble;
  if (plump) price *= 1.25;
  return Math.max(1, Math.round(price));
}

/** Seed price today: 20% off next season's seeds in the last two days of a season. */
export function seedPriceToday(crop, day, seasonName) {
  const seasonEnd = seasonName === 'Spring' ? 7 : seasonName === 'Summer' ? 14 : 21;
  const nextSeason = seasonName === 'Spring' ? 'Summer' : seasonName === 'Summer' ? 'Autumn' : null;
  if (nextSeason && crop.season === nextSeason && day >= seasonEnd - 1) {
    return Math.max(1, Math.round(crop.seedPrice * 0.8));
  }
  return crop.seedPrice;
}
