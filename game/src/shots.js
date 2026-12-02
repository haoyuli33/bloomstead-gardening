// The screenshot scenes behind ?shot=cover|spring|autumn|festival. Each one sets the
// garden straight to a real state the rules could produce — a day, beds at chosen
// growth stages, a basket, orders, weather — and poses the gardener mid-work, so the
// frame is what the game really looks like on that day. No simulation steps run; the
// frame is painted as staged, twice, and window.__shotReady is set for the screenshot.

import { CROW_PECK_SECONDS } from './config.js';
import { SCREEN_FESTIVAL, SCREEN_PLAY } from './render.js';
import { bedRect } from './garden.js';
import { standSpot } from './gardener.js';

function setBed(state, index, patch) {
  Object.assign(state.beds[index], patch);
}

function plant(state, index, crop, growth, moisture, fertility) {
  setBed(state, index, {
    tilled: true, crop, growth, moisture: moisture ?? 70, fertility: fertility ?? 60,
    slug: false, crow: null, husk: false, ripeNights: growth >= 1 ? 1 : 0,
  });
}

function poseGardener(game, bedIndex, kind, progress) {
  const spot = standSpot(bedIndex);
  const rect = bedRect(bedIndex);
  game.gardener.x = spot.x;
  game.gardener.y = spot.y;
  game.gardener.facing = rect.x + rect.width / 2 >= spot.x ? 1 : -1;
  game.gardener.working = true;
  game.gardener.workKind = kind;
  game.gardener.workBed = bedIndex;
  game.gardener.workTime = progress;
  game.gardener.tool = kind;
  game.tool = kind;
}

function stageCover(game) {
  const state = game.state;
  state.day = 10;
  state.coins = 86;
  state.seeds = { turnip: 6, carrot: 4, tomato: 5, corn: 3, pumpkin: 2 };
  state.basket = { turnip: 3, carrot: 0, tomato: 2, corn: 1, pumpkin: 0 };
  state.compost = 2;
  state.scarecrow = true;
  state.weather = { today: 'sunny', tomorrow: 'rain' };
  state.prices = { turnip: 1.05, carrot: 0.95, tomato: 1.1, corn: 1.0, pumpkin: 0.9 };
  state.orders = [
    { crop: 'tomato', count: 3, reward: 58 },
    { crop: 'turnip', count: 4, reward: 38 },
  ];
  plant(state, 0, 'tomato', 1, 82, 76);
  plant(state, 1, 'turnip', 1, 64, 55);
  plant(state, 2, 'corn', 0.72, 95, 70);
  plant(state, 3, 'tomato', 0.45, 58, 50);
  plant(state, 4, 'turnip', 0.22, 74, 62);
  plant(state, 5, 'carrot', 0.6, 68, 55);
  plant(state, 6, 'corn', 1, 80, 78);
  plant(state, 7, 'pumpkin', 0.4, 66, 60);
  plant(state, 8, 'tomato', 1, 88, 72);
  plant(state, 9, 'turnip', 0.55, 60, 48);
  plant(state, 10, 'carrot', 1, 76, 80);
  plant(state, 11, 'corn', 0.18, 70, 52);
  game.selectedCrop = 'tomato';
  poseGardener(game, 3, 'water', 0.45);
  return { screen: SCREEN_PLAY, summary: null };
}

function stageSpring(game) {
  const state = game.state;
  state.day = 2;
  state.coins = 34;
  state.seeds = { turnip: 3, carrot: 3, tomato: 2, corn: 2, pumpkin: 1 };
  state.basket = { turnip: 0, carrot: 0, tomato: 0, corn: 0, pumpkin: 0 };
  state.compost = 0;
  state.scarecrow = false;
  state.weather = { today: 'cloudy', tomorrow: 'sunny' };
  state.prices = { turnip: 0.95, carrot: 1.0, tomato: 1.05, corn: 0.9, pumpkin: 1.0 };
  state.orders = [
    { crop: 'turnip', count: 2, reward: 19 },
    { crop: 'carrot', count: 3, reward: 48 },
  ];
  plant(state, 0, 'turnip', 0.28, 72, 55);
  plant(state, 1, 'carrot', 0.18, 66, 50);
  plant(state, 2, 'turnip', 0.32, 80, 58);
  setBed(state, 3, { tilled: true, crop: null, growth: 0, moisture: 40, fertility: 50 });
  setBed(state, 4, { tilled: false, crop: null, growth: 0, moisture: 30, fertility: 50 });
  game.selectedCrop = 'turnip';
  poseGardener(game, 4, 'hoe', 0.35);
  return { screen: SCREEN_PLAY, summary: null };
}

function stageAutumn(game) {
  const state = game.state;
  state.day = 17;
  state.coins = 120;
  state.seeds = { turnip: 2, carrot: 1, tomato: 0, corn: 2, pumpkin: 3 };
  state.basket = { turnip: 1, carrot: 0, tomato: 0, corn: 0, pumpkin: 2 };
  state.compost = 1;
  state.scarecrow = true;
  state.weather = { today: 'dry', tomorrow: 'rain' };
  state.prices = { turnip: 1.1, carrot: 0.9, tomato: 1.0, corn: 1.05, pumpkin: 1.15 };
  state.orders = [
    { crop: 'pumpkin', count: 3, reward: 166 },
    { crop: 'corn', count: 2, reward: 51 },
  ];
  plant(state, 0, 'pumpkin', 1, 70, 82);
  plant(state, 1, 'pumpkin', 1, 64, 74);
  plant(state, 2, 'corn', 1, 58, 60);
  plant(state, 3, 'carrot', 0.5, 88, 55);
  plant(state, 4, 'turnip', 0.62, 72, 52);
  plant(state, 5, 'pumpkin', 1, 68, 78);
  plant(state, 6, 'pumpkin', 0.82, 60, 66);
  plant(state, 7, 'corn', 0.45, 55, 50);
  // A crow pecking at the ripe pumpkin on bed 0, and a slug on the damp carrot bed.
  state.beds[0].crow = { timer: CROW_PECK_SECONDS - 2.8 };
  state.beds[3].slug = true;
  game.selectedCrop = 'pumpkin';
  game.tool = 'harvest';
  game.gardener.tool = 'harvest';
  const spot = standSpot(5);
  game.gardener.x = spot.x - 40;
  game.gardener.y = spot.y;
  game.gardener.facing = 1;
  game.gardener.working = false;
  return { screen: SCREEN_PLAY, summary: null };
}

function stageFestival(game) {
  const state = game.state;
  state.day = 21;
  state.coins = 142;
  state.festival = {
    score: 187, rank: 'silver', title: 'Silver Can',
    coins: 142, earned: 165, harvested: 23, ordersDone: 4,
  };
  return { screen: SCREEN_FESTIVAL, summary: null };
}

/**
 * Set the game to the named scene (cover, spring, autumn or festival; any other name
 * is cover) and return the screen to draw.
 */
export function stageShot(name, game) {
  if (name === 'spring') return stageSpring(game);
  if (name === 'autumn') return stageAutumn(game);
  if (name === 'festival') return stageFestival(game);
  return stageCover(game);
}
