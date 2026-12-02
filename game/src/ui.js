// The interface layout: every button, row and panel has one rect computed here, so the
// renderer draws exactly what the input hit-tests. Clicking returns an action object;
// the loop applies it. Nothing here draws or mutates the garden.

import { BED_COUNT, BOTTOMBAR, SIDEBAR, TOPBAR, TOTAL_DAYS } from './config.js';
import { CROP_ORDER, CROPS } from './crops.js';
import { basketCount, basketValue, bedAt, bedRect, isRipe } from './garden.js';
import { TOOL_ORDER, TOOLS } from './gardener.js';

// ---- Top bar ----

export function calendarPipRect(day) {
  const startX = 336;
  return { x: startX + (day - 1) * 20, y: 24, width: 16, height: 16 };
}

export function calendarBandRect(seasonIndex) {
  const startX = 336;
  return { x: startX + seasonIndex * 7 * 20 - 4, y: 18, width: 7 * 20 + 8, height: 28 };
}

export const WEATHER_TODAY = { x: 768, y: 14, width: 116, height: 36 };
export const WEATHER_TOMORROW = { x: 890, y: 14, width: 116, height: 36 };
export const COINS_RECT = { x: 1018, y: 14, width: 92, height: 36 };
export const DAY_RECT = { x: 1122, y: 14, width: 142, height: 36 };

// ---- Sidebar ----

export const SHELF_HEADER = { x: 16, y: 80, width: 220, height: 20 };

export function seedRowRect(cropIndex) {
  return { x: 12, y: 104 + cropIndex * 56, width: 228, height: 52 };
}

export function seedBuyRect(cropIndex) {
  const row = seedRowRect(cropIndex);
  return { x: row.x + row.width - 46, y: row.y + 10, width: 38, height: 32 };
}

export const BASKET_HEADER = { x: 16, y: 392, width: 220, height: 20 };

export function basketRowRect(rowIndex) {
  return { x: 16, y: 414 + rowIndex * 19, width: 220, height: 18 };
}

export const SELL_RECT = { x: 16, y: 516, width: 228, height: 36 };

export const ORDERS_HEADER = { x: 16, y: 572, width: 220, height: 20 };

export function orderRowRect(orderIndex) {
  return { x: 12, y: 596 + orderIndex * 48, width: 228, height: 44 };
}

export const SCARECROW_RECT = { x: 16, y: 748, width: 140, height: 36 };
export const COMPOST_RECT = { x: 164, y: 748, width: 76, height: 36 };

// ---- Bottom bar ----

export function toolRect(toolIndex) {
  return { x: 292 + toolIndex * 128, y: 692, width: 116, height: 76 };
}

export const END_DAY_RECT = { x: 968, y: 688, width: 168, height: 84 };
export const HELP_RECT = { x: 1152, y: 692, width: 48, height: 36 };
export const MUTE_RECT = { x: 1152, y: 736, width: 48, height: 36 };
export const PAUSE_RECT = { x: 1208, y: 692, width: 48, height: 36 };

// ---- Overlays ----

export const NIGHT_PANEL = { x: 340, y: 170, width: 600, height: 420 };
export const NIGHT_CONTINUE = { x: 560, y: 520, width: 160, height: 44 };
export const FESTIVAL_PANEL = { x: 290, y: 120, width: 700, height: 540 };
export const FESTIVAL_AGAIN = { x: 520, y: 596, width: 240, height: 48 };
export const HELP_PANEL = { x: 300, y: 110, width: 680, height: 560 };
export const HELP_CLOSE = { x: 884, y: 596, width: 80, height: 40 };
export const TITLE_START = { x: 520, y: 560, width: 240, height: 56 };
export const TITLE_HELP = { x: 520, y: 628, width: 240, height: 44 };

export function inRect(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}

/**
 * What a click at logical (x, y) means. `screen` is one of title/play/night/festival/
 * paused/help. Returns { type, ... } where type is one of: start, help, closeHelp,
 * tool, seed, buySeed, sell, order, scarecrow, endDay, mute, pause, resume, again,
 * continue, bed, none. Bed clicks also say whether a crow, slug or husk was the target.
 */
export function hitTest(state, screen, x, y, selectedCrop) {
  if (screen === 'title') {
    if (inRect(TITLE_START, x, y)) return { type: 'start' };
    if (inRect(TITLE_HELP, x, y)) return { type: 'help' };
    return { type: 'none' };
  }
  if (screen === 'help') {
    if (inRect(HELP_CLOSE, x, y)) return { type: 'closeHelp' };
    return { type: 'none' };
  }
  if (screen === 'night') {
    if (inRect(NIGHT_CONTINUE, x, y)) return { type: 'continue' };
    return { type: 'none' };
  }
  if (screen === 'festival') {
    if (inRect(FESTIVAL_AGAIN, x, y)) return { type: 'again' };
    return { type: 'none' };
  }
  if (screen === 'paused') {
    if (inRect(PAUSE_RECT, x, y)) return { type: 'resume' };
    return { type: 'none' };
  }
  // Play screen: sidebar first, then bottom bar, then the garden.
  for (let i = 0; i < CROP_ORDER.length; i += 1) {
    if (inRect(seedBuyRect(i), x, y)) return { type: 'buySeed', crop: CROP_ORDER[i] };
    if (inRect(seedRowRect(i), x, y)) return { type: 'seed', crop: CROP_ORDER[i] };
  }
  if (inRect(SELL_RECT, x, y)) return { type: 'sell' };
  for (let i = 0; i < state.orders.length; i += 1) {
    if (inRect(orderRowRect(i), x, y)) return { type: 'order', order: i };
  }
  if (inRect(SCARECROW_RECT, x, y)) return { type: 'scarecrow' };
  for (let i = 0; i < TOOL_ORDER.length; i += 1) {
    if (inRect(toolRect(i), x, y)) return { type: 'tool', tool: TOOL_ORDER[i] };
  }
  if (inRect(END_DAY_RECT, x, y)) return { type: 'endDay' };
  if (inRect(HELP_RECT, x, y)) return { type: 'help' };
  if (inRect(MUTE_RECT, x, y)) return { type: 'mute' };
  if (inRect(PAUSE_RECT, x, y)) return { type: 'pause' };

  const bedIndex = bedAt(x, y);
  if (bedIndex >= 0) {
    const bed = state.beds[bedIndex];
    const rect = bedRect(bedIndex);
    const cx = x - rect.x;
    const cy = y - rect.y;
    // A crow perches bottom-right of its bed; a slug sits bottom-left; a husk centre-left.
    if (bed.crow && cx > rect.width - 80 && cy > rect.height - 80) return { type: 'crow', bed: bedIndex };
    if (bed.slug && cx < 80 && cy > rect.height - 80) return { type: 'slug', bed: bedIndex };
    if (bed.husk && cx < 90 && cy > rect.height / 2 - 30 && cy < rect.height / 2 + 30) return { type: 'husk', bed: bedIndex };
    return { type: 'bed', bed: bedIndex };
  }
  return { type: 'none' };
}

/** Short status line for the top of the play screen, for the renderer's use. */
export function statusLine(state, selectedCrop, tool) {
  const season = state.day <= 7 ? 'Spring' : state.day <= 14 ? 'Summer' : 'Autumn';
  const crop = CROPS[selectedCrop];
  if (tool === 'plant') return `${crop.name} selected — click a tilled bed to plant. ${crop.blurb}`;
  if (tool === 'hoe') return 'Hoe selected — click an empty bed to till it.';
  if (tool === 'water') return 'Watering can selected — click a planted bed to water it.';
  if (tool === 'harvest') return 'Harvest selected — click a ripe crop to pick it.';
  if (tool === 'fertilise') return 'Compost selected — click a bed to feed its soil.';
  return `Day ${state.day} of ${TOTAL_DAYS} · ${season}`;
}

export { basketCount, basketValue, isRipe, TOOLS, TOPBAR, SIDEBAR, BOTTOMBAR, TOTAL_DAYS, BED_COUNT };
