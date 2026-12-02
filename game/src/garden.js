// The garden simulation: beds that remember moisture and fertility overnight, crops
// that grow on a schedule, weather, village orders, crows, slugs and the festival.
// Pure state and rules — no drawing, no sound — so the screenshot stager can drive it
// straight to any day and the loop can step it a frame at a time.

import {
  BED, BED_COLS, BED_COUNT, BED_ROWS, COMPOST_FERTILITY, CROW_PECK_SECONDS, CROW_SPAWN_PER_SECOND,
  DEW, DRY_DRAIN, GARDEN, GROWTH_MOISTURE_FULL, HUSKS_PER_COMPOST, MOISTURE_CARRY,
  ORDER_MULTIPLIER, PLUMP_BONUS, PLUMP_FERTILITY, RAIN_WATER, SCARECROW_PRICE, SCARECROW_RANGE,
  SEASON_IN, SEASON_OUT, SLUG_DAMP_AT, SLUG_DAWN_CHANCE, START_COINS, START_SEEDS, TOTAL_DAYS,
  seasonForDay,
} from './config.js';
import { CROPS, CROP_ORDER, salePrice, seasonMultiplier, seedPriceToday } from './crops.js';

export const WEATHERS = {
  sunny: { name: 'Sunny', icon: '☀', blurb: 'Bright and warm.' },
  cloudy: { name: 'Cloudy', icon: '☁', blurb: 'Soft light, no rain.' },
  rain: { name: 'Rain', icon: '☂', blurb: 'Rain waters every bed.' },
  dry: { name: 'Dry spell', icon: '≋', blurb: 'Hot wind drains the beds.' },
};
export const WEATHER_ORDER = ['sunny', 'cloudy', 'rain', 'dry'];

function freshBed() {
  return {
    tilled: false, crop: null, growth: 0, moisture: 30, fertility: 50,
    slug: false, crow: null, husk: false, ripeNights: 0, watered: false,
  };
}

function rollWeather(random) {
  const roll = random();
  if (roll < 0.42) return 'sunny';
  if (roll < 0.66) return 'cloudy';
  if (roll < 0.86) return 'rain';
  return 'dry';
}

function rollPrices(random) {
  const prices = {};
  for (const id of CROP_ORDER) prices[id] = 0.85 + random() * 0.3;
  return prices;
}

function makeOrder(random, prices, day) {
  const pool = CROP_ORDER.filter((id) => CROPS[id].days <= Math.max(2, day));
  const crop = pool[Math.floor(random() * pool.length)];
  const count = 2 + Math.floor(random() * 3);
  const reward = Math.round(count * salePrice(CROPS[crop], prices[crop], false) * ORDER_MULTIPLIER);
  return { crop, count, reward };
}

function makeOrders(random, prices, day) {
  const orders = [];
  const n = 2 + (random() < 0.4 ? 1 : 0);
  for (let i = 0; i < n; i += 1) orders.push(makeOrder(random, prices, day));
  return orders;
}

export function createGarden(random) {
  const beds = [];
  for (let i = 0; i < BED_COUNT; i += 1) beds.push(freshBed());
  const weatherToday = rollWeather(random);
  const weatherTomorrow = rollWeather(random);
  const prices = rollPrices(random);
  return {
    day: 1,
    coins: START_COINS,
    seeds: { ...START_SEEDS },
    basket: { turnip: 0, carrot: 0, tomato: 0, corn: 0, pumpkin: 0 },
    compost: 0,
    husks: 0,
    scarecrow: false,
    beds,
    orders: makeOrders(random, prices, 1),
    weather: { today: weatherToday, tomorrow: weatherTomorrow },
    prices,
    stats: { planted: 0, harvested: 0, earned: 0, ordersDone: 0, crowsShooed: 0, slugsFlicked: 0, watered: 0 },
    festival: null,
    random,
  };
}

/** Logical rect of a bed, by index (row-major, 4 across). */
export function bedRect(index) {
  const col = index % BED_COLS;
  const row = Math.floor(index / BED_COLS);
  return {
    x: GARDEN.x + col * (BED.width + GARDEN.gapX),
    y: GARDEN.y + row * (BED.height + GARDEN.gapY),
    width: BED.width,
    height: BED.height,
  };
}

export function bedCenter(index) {
  const rect = bedRect(index);
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
}

/** Index of the bed under a point, or -1. */
export function bedAt(x, y) {
  for (let i = 0; i < BED_COUNT; i += 1) {
    const r = bedRect(i);
    if (x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height) return i;
  }
  return -1;
}

export function bedOfRowCol(row, col) {
  return row * BED_COLS + col;
}

/** Does the scarecrow watch over this bed? It stands on the garden's north edge. */
export function scarecrowCovers(state, index) {
  if (!state.scarecrow) return false;
  const row = Math.floor(index / BED_COLS);
  const col = index % BED_COLS;
  // The scarecrow stands above the middle of the top row and watches its neighbours.
  return row <= SCARECROW_RANGE && col >= 1 && col <= 2;
}

export function basketValue(state) {
  let total = 0;
  for (const id of CROP_ORDER) {
    total += state.basket[id] * salePrice(CROPS[id], state.prices[id], false);
  }
  return total;
}

export function basketCount(state) {
  let total = 0;
  for (const id of CROP_ORDER) total += state.basket[id];
  return total;
}

export function isRipe(bed) {
  return bed.crop !== null && bed.growth >= 1;
}

// ---- Bed actions: each returns { ok, message } and mutates the bed on success. ----

export function tillBed(state, index) {
  const bed = state.beds[index];
  if (bed.tilled) return { ok: false, message: 'Already tilled — plant a seed.' };
  if (bed.crop) return { ok: false, message: 'A crop is growing here.' };
  bed.tilled = true;
  bed.moisture = Math.max(bed.moisture, 35);
  return { ok: true, message: 'Bed tilled.' };
}

export function plantBed(state, index, cropId) {
  const bed = state.beds[index];
  if (!bed.tilled) return { ok: false, message: 'Till the bed with the hoe first.' };
  if (bed.crop) return { ok: false, message: 'Something is already growing here.' };
  if (bed.husk) return { ok: false, message: 'Clear the withered husk first.' };
  if ((state.seeds[cropId] ?? 0) <= 0) return { ok: false, message: `No ${CROPS[cropId].name} seeds — buy more.` };
  state.seeds[cropId] -= 1;
  bed.crop = cropId;
  bed.growth = 0;
  bed.ripeNights = 0;
  state.stats.planted += 1;
  return { ok: true, message: `${CROPS[cropId].name} planted.` };
}

export function waterBed(state, index) {
  const bed = state.beds[index];
  if (!bed.tilled) return { ok: false, message: 'Nothing to water — till the bed first.' };
  if (!bed.crop) return { ok: false, message: 'Nothing planted here yet.' };
  if (bed.moisture >= 98) return { ok: false, message: 'This bed is already soaked.' };
  bed.moisture = 100;
  bed.watered = true;
  state.stats.watered += 1;
  return { ok: true, message: 'Watered. Evening watering feeds tonight’s growth.' };
}

export function harvestBed(state, index) {
  const bed = state.beds[index];
  if (!bed.crop) return { ok: false, message: 'Nothing growing here.' };
  if (!isRipe(bed)) return { ok: false, message: 'Not ripe yet — give it another night.' };
  const crop = CROPS[bed.crop];
  const plump = bed.fertility >= PLUMP_FERTILITY;
  const price = salePrice(crop, state.prices[bed.crop], plump);
  state.basket[bed.crop] += 1;
  state.stats.harvested += 1;
  bed.crop = null;
  bed.growth = 0;
  bed.ripeNights = 0;
  bed.fertility = Math.max(20, bed.fertility - 12);
  bed.crow = null;
  return { ok: true, message: `${crop.name} picked${plump ? ' — plump! Worth ' + price + ' coins' : ''}.`, price };
}

export function fertiliseBed(state, index) {
  const bed = state.beds[index];
  if (state.compost <= 0) return { ok: false, message: 'No compost — gather withered husks.' };
  if (!bed.tilled) return { ok: false, message: 'Till the bed before feeding it.' };
  if (bed.fertility >= 95) return { ok: false, message: 'This soil is already rich.' };
  state.compost -= 1;
  bed.fertility = Math.min(100, bed.fertility + COMPOST_FERTILITY);
  return { ok: true, message: 'Compost worked in. The soil is richer.' };
}

export function collectHusk(state, index) {
  const bed = state.beds[index];
  if (!bed.husk) return { ok: false, message: 'No husk here.' };
  bed.husk = false;
  state.husks += 1;
  let made = 0;
  while (state.husks >= HUSKS_PER_COMPOST) {
    state.husks -= HUSKS_PER_COMPOST;
    state.compost += 1;
    made += 1;
  }
  return { ok: true, message: made > 0 ? `Husk gathered — ${made} compost ready.` : 'Husk gathered for compost.' };
}

export function shooCrow(state, index) {
  const bed = state.beds[index];
  if (!bed.crow) return { ok: false, message: 'No crow here.' };
  bed.crow = null;
  state.stats.crowsShooed += 1;
  return { ok: true, message: 'Crow shooed off!' };
}

export function flickSlug(state, index) {
  const bed = state.beds[index];
  if (!bed.slug) return { ok: false, message: 'No slug here.' };
  bed.slug = false;
  state.stats.slugsFlicked += 1;
  return { ok: true, message: 'Slug flicked away. Growth resumes.' };
}

// ---- Shop ----

export function buySeed(state, cropId) {
  const price = seedPriceToday(CROPS[cropId], state.day, seasonForDay(state.day).name);
  if (state.coins < price) return { ok: false, message: `Need ${price} coins for ${CROPS[cropId].name} seed.` };
  state.coins -= price;
  state.seeds[cropId] = (state.seeds[cropId] ?? 0) + 1;
  return { ok: true, message: `${CROPS[cropId].name} seed bought.` };
}

export function buyScarecrow(state) {
  if (state.scarecrow) return { ok: false, message: 'The scarecrow already stands guard.' };
  if (state.coins < SCARECROW_PRICE) return { ok: false, message: `Need ${SCARECROW_PRICE} coins for a scarecrow.` };
  state.coins -= SCARECROW_PRICE;
  state.scarecrow = true;
  return { ok: true, message: 'Scarecrow up! It watches the top beds.' };
}

export function sellBasket(state) {
  const value = basketValue(state);
  if (value <= 0) return { ok: false, message: 'The basket is empty — harvest something first.' };
  state.coins += value;
  state.stats.earned += value;
  for (const id of CROP_ORDER) state.basket[id] = 0;
  return { ok: true, message: `Sold the harvest for ${value} coins.`, value };
}

/** Deliver a finished village order: produce leaves the basket, the bonus is paid. */
export function deliverOrder(state, orderIndex) {
  const order = state.orders[orderIndex];
  if (!order) return { ok: false, message: 'No such order.' };
  if (state.basket[order.crop] < order.count) {
    return { ok: false, message: `Need ${order.count - state.basket[order.crop]} more ${CROPS[order.crop].plural}.` };
  }
  state.basket[order.crop] -= order.count;
  state.coins += order.reward;
  state.stats.earned += order.reward;
  state.stats.ordersDone += 1;
  state.orders.splice(orderIndex, 1);
  return { ok: true, message: `Order delivered! +${order.reward} coins.`, reward: order.reward };
}

// ---- Crows in real time ----

export function crowTick(state, dt) {
  if (state.festival) return;
  for (let i = 0; i < BED_COUNT; i += 1) {
    const bed = state.beds[i];
    if (bed.crow) {
      bed.crow.timer -= dt;
      if (bed.crow.timer <= 0) {
        // The crow eats the crop and leaves a withered husk behind.
        bed.crow = null;
        bed.crop = null;
        bed.growth = 0;
        bed.ripeNights = 0;
        bed.husk = true;
      }
      continue;
    }
    if (isRipe(bed) && !scarecrowCovers(state, i) && state.random() < CROW_SPAWN_PER_SECOND * dt) {
      bed.crow = { timer: CROW_PECK_SECONDS };
    }
  }
}

// ---- The night: weather, growth, moisture, dawn slugs, new day ----

export function endDay(state) {
  const season = seasonForDay(state.day);
  const weather = state.weather.today;
  const summary = { weather, grown: 0, ripened: 0, withered: 0, slugs: 0, rained: false };

  for (const bed of state.beds) {
    // Weather first: rain waters, dry spells drain.
    if (weather === 'rain') {
      bed.moisture = Math.min(100, bed.moisture + RAIN_WATER);
      summary.rained = true;
    } else if (weather === 'dry') {
      bed.moisture = Math.max(0, bed.moisture - DRY_DRAIN);
    }
    // Overnight moisture carries at 55%, plus morning dew.
    bed.moisture = Math.min(100, bed.moisture * MOISTURE_CARRY + DEW);
    bed.watered = false;

    if (bed.crop) {
      if (bed.slug) {
        // A slug halts growth for the night.
      } else {
        const moistureFactor = bed.moisture >= GROWTH_MOISTURE_FULL ? 1 : 0.45 + (bed.moisture / GROWTH_MOISTURE_FULL) * 0.55;
        const fertilityFactor = 0.85 + (bed.fertility / 100) * 0.3;
        // In-season a crop ripens in exactly its listed days at full moisture; out of
        // season it takes about twice as long, so planting ahead of the season matters.
        const affinity = seasonMultiplier(CROPS[bed.crop], season.name) / SEASON_IN;
        const wasRipe = bed.growth >= 1;
        bed.growth = Math.min(1, bed.growth + (1 / CROPS[bed.crop].days) * moistureFactor * fertilityFactor * affinity);
        if (bed.growth >= 1 && !wasRipe) summary.ripened += 1;
        if (bed.growth >= 1) summary.grown += 1;
        if (bed.growth >= 1) {
          bed.ripeNights += 1;
          if (bed.ripeNights >= 3) {
            // Left too long, the crop withers into a husk.
            bed.crop = null;
            bed.growth = 0;
            bed.ripeNights = 0;
            bed.husk = true;
            bed.crow = null;
            summary.withered += 1;
          }
        }
      }
    }
    // Dawn slugs on damp beds.
    if (!bed.slug && bed.moisture >= SLUG_DAMP_AT && bed.crop && state.random() < SLUG_DAWN_CHANCE) {
      bed.slug = true;
      summary.slugs += 1;
    }
  }

  state.day += 1;
  if (state.day > TOTAL_DAYS) {
    state.festival = festivalResult(state);
    return summary;
  }
  state.weather.today = state.weather.tomorrow;
  state.weather.tomorrow = rollWeather(state.random);
  state.prices = rollPrices(state.random);
  state.orders = makeOrders(state.random, state.prices, state.day);
  return summary;
}

function festivalResult(state) {
  const score = state.stats.earned + state.stats.ordersDone * 20 + state.stats.harvested * 2;
  let rank;
  let title;
  if (score >= 260) { rank = 'gold'; title = 'Golden Trowel'; }
  else if (score >= 150) { rank = 'silver'; title = 'Silver Can'; }
  else { rank = 'bronze'; title = 'Bronze Fork'; }
  return { score, rank, title, coins: state.coins, earned: state.stats.earned, harvested: state.stats.harvested, ordersDone: state.stats.ordersDone };
}
