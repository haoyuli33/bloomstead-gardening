// Every pixel of Bloomstead: the garden, the crops at their five stages, the gardener
// with the tool in hand, the sidebar, the calendar and every screen. One canvas, drawn
// shapes only — no image assets — so a screenshot is always a render of the game's own
// code. The logical area is 1280x800; the canvas keeps that backing size and CSS scales it.

import {
  BED, BED_COUNT, BED_ROWS, BOTTOMBAR, CROW_PECK_SECONDS, FONT, GARDEN, PALETTE, PLUMP_FERTILITY,
  SIDEBAR, TOTAL_DAYS, TOPBAR, VIEW, seasonForDay,
} from './config.js';
import { CROPS, CROP_ORDER, salePrice, seedPriceToday, stageForGrowth } from './crops.js';
import {
  basketCount, basketValue, bedRect, isRipe,
} from './garden.js';
import { TOOL_ORDER, TOOLS, workProgress } from './gardener.js';
import { WEATHERS } from './garden.js';
import {
  BASKET_HEADER, COINS_RECT, COMPOST_RECT, DAY_RECT, END_DAY_RECT, FESTIVAL_AGAIN,
  FESTIVAL_PANEL, HELP_CLOSE, HELP_PANEL, HELP_RECT, MUTE_RECT, NIGHT_CONTINUE, NIGHT_PANEL,
  ORDERS_HEADER, PAUSE_RECT, SCARECROW_RECT, SELL_RECT, SHELF_HEADER, TITLE_HELP, TITLE_START,
  WEATHER_TODAY, WEATHER_TOMORROW, basketRowRect, calendarBandRect, calendarPipRect,
  orderRowRect, seedBuyRect, seedRowRect, toolRect,
} from './ui.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_NIGHT = 'night';
export const SCREEN_FESTIVAL = 'festival';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_HELP = 'help';

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function text(ctx, str, x, y, size, colour, align, bold) {
  ctx.fillStyle = colour;
  ctx.font = `${bold ? '700 ' : ''}${size}px ${FONT}`;
  ctx.textAlign = align ?? 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function circle(ctx, x, y, r, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function leaf(ctx, x, y, len, angle, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.ellipse(len / 2, 0, len / 2, len / 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---- Crops: five drawn stages per crop, three plants across a bed ----

function drawPlant(ctx, crop, stage, x, y, s) {
  const leafCol = crop.leaf;
  const acc = crop.accent;
  if (stage === 0) {
    // Seeds: three dots pressed into the soil.
    circle(ctx, x - 6 * s, y, 2.2 * s, '#e8d9b0');
    circle(ctx, x, y + 2 * s, 2.2 * s, '#e8d9b0');
    circle(ctx, x + 6 * s, y, 2.2 * s, '#e8d9b0');
    return;
  }
  if (crop.id === 'corn') {
    const h = [14, 26, 40, 52, 62][stage] * s;
    ctx.strokeStyle = '#4c8a3a';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - h);
    ctx.stroke();
    leaf(ctx, x, y - h * 0.35, 18 * s, -0.9, leafCol);
    leaf(ctx, x, y - h * 0.55, 18 * s, 0.5, leafCol);
    if (stage >= 2) leaf(ctx, x, y - h * 0.75, 16 * s, -0.5, leafCol);
    if (stage >= 3) {
      ellipse(ctx, x + 5 * s, y - h * 0.45, 4 * s, 8 * s, stage === 4 ? acc : '#9ac86a');
    }
    if (stage === 4) {
      ellipse(ctx, x - 5 * s, y - h * 0.6, 3.5 * s, 7 * s, acc);
    }
    return;
  }
  if (crop.id === 'pumpkin') {
    const r = [4, 9, 15, 20, 26][stage] * s;
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      leaf(ctx, x + Math.cos(a) * r * 0.55, y - Math.sin(a) * r * 0.35, r * 0.9, a, leafCol);
    }
    if (stage >= 3) circle(ctx, x + 8 * s, y - 4 * s, stage === 4 ? 11 * s : 6 * s, stage === 4 ? acc : '#7fae4e');
    if (stage === 4) {
      circle(ctx, x + 8 * s, y - 4 * s, 11 * s, acc);
      ctx.strokeStyle = '#c96a1e';
      ctx.lineWidth = 1.5 * s;
      ctx.beginPath();
      ctx.arc(x + 8 * s, y - 4 * s, 7 * s, -1.2, 1.2);
      ctx.stroke();
    }
    return;
  }
  // Turnip, carrot, tomato: leafy tops with the produce showing at stage 4.
  const leafLen = [8, 14, 20, 24, 26][stage] * s;
  leaf(ctx, x, y - 2 * s, leafLen, -0.7, leafCol);
  leaf(ctx, x, y - 2 * s, leafLen, -2.4, leafCol);
  leaf(ctx, x, y - 4 * s, leafLen * 0.9, -1.57, leafCol);
  if (stage >= 2) leaf(ctx, x, y - 2 * s, leafLen * 0.8, 0.4, leafCol);
  if (stage >= 3) {
    if (crop.id === 'tomato') {
      circle(ctx, x - 6 * s, y - 8 * s, 3.5 * s, '#8ac86a');
      circle(ctx, x + 7 * s, y - 6 * s, 3.5 * s, '#8ac86a');
    } else {
      circle(ctx, x, y - 10 * s, 3 * s, '#f2e6a0');
    }
  }
  if (stage === 4) {
    if (crop.id === 'turnip') {
      circle(ctx, x, y - 1 * s, 9 * s, '#f0eef5');
      ctx.strokeStyle = '#b48ec9';
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.arc(x, y - 1 * s, 9 * s, 0.3, Math.PI - 0.3);
      ctx.stroke();
    } else if (crop.id === 'carrot') {
      ctx.fillStyle = acc;
      ctx.beginPath();
      ctx.moveTo(x - 5 * s, y - 2 * s);
      ctx.lineTo(x + 5 * s, y - 2 * s);
      ctx.lineTo(x, y + 10 * s);
      ctx.closePath();
      ctx.fill();
    } else {
      circle(ctx, x - 7 * s, y - 6 * s, 6.5 * s, acc);
      circle(ctx, x + 7 * s, y - 4 * s, 6 * s, acc);
      circle(ctx, x, y - 12 * s, 6 * s, acc);
    }
  }
}

function drawCropRow(ctx, crop, stage, bedRectX, bedRectY, bedW) {
  const y = bedRectY + bedW * 0.42;
  const s = bedW / 232;
  for (let i = 0; i < 3; i += 1) {
    const x = bedRectX + bedW * (0.22 + i * 0.28);
    drawPlant(ctx, crop, stage, x, y, s);
  }
}

// ---- The gardener ----

function drawGardener(ctx, gardener, time) {
  const bob = gardener.working ? 0 : Math.abs(Math.sin(gardener.walkPhase)) * 2.5;
  const x = gardener.x;
  const y = gardener.y - bob;
  const f = gardener.facing;
  const prog = workProgress(gardener);
  const working = gardener.working;
  const kind = gardener.workKind ?? gardener.tool;

  // Shadow.
  ellipse(ctx, x, gardener.y + 22, 20, 5, 'rgba(0,0,0,0.18)');

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.2, 1.2);
  // Legs (overalls).
  ctx.fillStyle = '#3a6ea8';
  ctx.fillRect(-9, 2, 7, 20);
  ctx.fillRect(2, 2, 7, 20);
  // Body: green shirt, blue overalls bib.
  ctx.fillStyle = '#4c9a3f';
  rr(ctx, -13, -16, 26, 20, 7);
  ctx.fill();
  ctx.fillStyle = '#3a6ea8';
  ctx.fillRect(-9, -8, 18, 12);
  // Arms.
  ctx.strokeStyle = '#4c9a3f';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  if (working && kind === 'water') {
    // Both hands forward, holding the can low and tipped.
    ctx.beginPath();
    ctx.moveTo(-8, -10);
    ctx.lineTo(10, 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(8, -10);
    ctx.lineTo(14, 2);
    ctx.stroke();
  } else if (working && kind === 'hoe') {
    const swing = Math.sin(prog * Math.PI) * -14;
    ctx.beginPath();
    ctx.moveTo(-8, -10);
    ctx.lineTo(14, -18 + swing);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-11, -12);
    ctx.lineTo(-16, 2 + Math.sin(time * 2) * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(11, -12);
    ctx.lineTo(16, 2 - Math.sin(time * 2) * 1.5);
    ctx.stroke();
  }
  // Head and straw hat.
  circle(ctx, 0, -24, 10, '#f2c9a0');
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath();
  ctx.ellipse(0, -30, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9b45a';
  ctx.beginPath();
  ctx.arc(0, -31, 8, Math.PI, 0);
  ctx.fill();
  // Eyes.
  ctx.fillStyle = '#2f2416';
  circle(ctx, -3.5 * f, -24, 1.3, '#2f2416');
  circle(ctx, 3.5 * f, -24, 1.3, '#2f2416');

  // The tool in hand.
  if (kind === 'hoe') {
    ctx.save();
    ctx.translate(16, -6);
    const swing = working ? Math.sin(prog * Math.PI) * -0.9 : -0.35;
    ctx.rotate(swing);
    ctx.strokeStyle = '#8a6a45';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(26, -22);
    ctx.stroke();
    ctx.fillStyle = '#9aa0a8';
    ctx.beginPath();
    ctx.moveTo(26, -22);
    ctx.lineTo(36, -16);
    ctx.lineTo(32, -10);
    ctx.lineTo(24, -14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (kind === 'water') {
    ctx.save();
    ctx.translate(16, 0);
    // Tipped while pouring, upright while walking.
    const tilt = working ? -0.55 + Math.sin(prog * Math.PI) * 0.15 : -0.08;
    ctx.rotate(tilt);
    ctx.fillStyle = '#5aa8d8';
    rr(ctx, -8, -12, 22, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#3f88b8';
    ctx.fillRect(-8, -12, 22, 4);
    ctx.strokeStyle = '#3f88b8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(14, -8);
    ctx.lineTo(26, -14);
    ctx.stroke();
    ctx.restore();
    if (working) {
      // Water streaking from the spout toward the bed (local coords: the frame is
      // already translated to the gardener).
      const sx = 40;
      const sy = -12;
      ctx.strokeStyle = 'rgba(93,184,236,0.9)';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 3; i += 1) {
        const off = (i - 1) * 5;
        ctx.beginPath();
        ctx.moveTo(sx + off, sy);
        ctx.quadraticCurveTo(sx + 14 + off, sy + 16, sx + 8 + off, sy + 34);
        ctx.stroke();
      }
      circle(ctx, sx + 8, sy + 36, 2.5, 'rgba(93,184,236,0.8)');
      circle(ctx, sx + 2, sy + 30, 2, 'rgba(93,184,236,0.7)');
    }
  } else if (kind === 'plant') {
    circle(ctx, 17, 2, 5, '#e8d9b0');
    circle(ctx, 15, -2, 2, '#c9b078');
  } else if (kind === 'harvest') {
    ctx.strokeStyle = '#8a6a45';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(18, 4, 8, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#a87c4a';
    ctx.fillRect(10, 4, 16, 10);
    circle(ctx, 14, 2, 3.5, '#e23b2e');
    circle(ctx, 22, 2, 3.5, '#f2c94c');
  } else if (kind === 'fertilise') {
    ctx.fillStyle = '#6b4a2f';
    ellipse(ctx, 18, 2, 7, 5, '#6b4a2f');
  }
  ctx.restore();
}

function drawScarecrow(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#8a6a45';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(0, 8);
  ctx.moveTo(-16, -14);
  ctx.lineTo(16, -14);
  ctx.stroke();
  ctx.fillStyle = '#c96a3b';
  rr(ctx, -12, -24, 24, 14, 4);
  ctx.fill();
  ctx.fillStyle = '#f2c9a0';
  circle(ctx, 0, -30, 7, '#f2c9a0');
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath();
  ctx.ellipse(0, -34, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2f2416';
  circle(ctx, -2.5, -30, 1, '#2f2416');
  circle(ctx, 2.5, -30, 1, '#2f2416');
  ctx.restore();
}

function drawCrow(ctx, x, y, time, timer) {
  const peck = Math.sin(time * 9) > 0 ? 4 : 0;
  ctx.save();
  ctx.translate(x, y);
  // Countdown ring: the time left before it eats the crop.
  ctx.strokeStyle = 'rgba(217,79,61,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 20, -Math.PI / 2, -Math.PI / 2 + (timer / CROW_PECK_SECONDS) * Math.PI * 2);
  ctx.stroke();
  // Body.
  ellipse(ctx, 0, 0, 13, 9, '#2b2b33');
  circle(ctx, 11, -6 - peck * 0.4, 6, '#2b2b33');
  // Beak pecking down.
  ctx.fillStyle = '#e8a91c';
  ctx.beginPath();
  ctx.moveTo(16, -7 + peck);
  ctx.lineTo(24, -4 + peck);
  ctx.lineTo(16, -3 + peck);
  ctx.closePath();
  ctx.fill();
  // Eye and tail.
  circle(ctx, 12, -8, 1.5, '#fff');
  ctx.strokeStyle = '#2b2b33';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-11, 2);
  ctx.lineTo(-19, 7);
  ctx.stroke();
  ctx.restore();
}

function drawSlug(ctx, x, y, time) {
  const wob = Math.sin(time * 3) * 1.5;
  ctx.save();
  ctx.translate(x, y);
  ellipse(ctx, 0, 0, 12, 6, '#8a6a45');
  circle(ctx, 10, -4, 4.5, '#a87c4a');
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(11, -8);
  ctx.lineTo(11 + wob, -13);
  ctx.moveTo(13, -7);
  ctx.lineTo(14 + wob, -12);
  ctx.stroke();
  circle(ctx, 11 + wob, -13, 1.2, '#2f2416');
  circle(ctx, 14 + wob, -12, 1.2, '#2f2416');
  ctx.restore();
}

// ---- Panels ----

function drawPanel(ctx, rect, fill) {
  ctx.fillStyle = fill ?? PALETTE.panel;
  rr(ctx, rect.x, rect.y, rect.width, rect.height, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawButton(ctx, rect, label, opts) {
  const o = opts ?? {};
  ctx.fillStyle = o.fill ?? '#fff';
  rr(ctx, rect.x, rect.y, rect.width, rect.height, 9);
  ctx.fill();
  ctx.strokeStyle = o.edge ?? PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, label, rect.x + rect.width / 2, rect.y + rect.height / 2 + 1, o.size ?? 14, o.colour ?? PALETTE.ink, 'center', o.bold ?? true);
}

// ---- The main draw ----

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawBackground(state, time) {
    const season = seasonForDay(state.day);
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    grad.addColorStop(0, season.sky);
    grad.addColorStop(0.55, '#cfe8d8');
    grad.addColorStop(1, season.grass);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Sun.
    const sunX = 1180 + Math.sin(time * 0.05) * 4;
    circle(ctx, sunX, 44, 26, season.light);
    circle(ctx, sunX, 44, 18, '#fff8d0');
    // Distant hills.
    ctx.fillStyle = season.grassDark;
    ctx.beginPath();
    ctx.moveTo(0, 120);
    ctx.quadraticCurveTo(320, 70, 640, 112);
    ctx.quadraticCurveTo(960, 150, 1280, 96);
    ctx.lineTo(1280, 160);
    ctx.lineTo(0, 160);
    ctx.closePath();
    ctx.fill();
    // Fence along the garden's north edge.
    ctx.fillStyle = '#a87c4a';
    for (let x = GARDEN.x - 8; x < GARDEN.x + GARDEN.width + 8; x += 42) {
      ctx.fillRect(x, 74, 6, 16);
    }
    ctx.fillRect(GARDEN.x - 10, 80, GARDEN.width + 20, 4);
    // Grass.
    ctx.fillStyle = season.grass;
    ctx.fillRect(0, 92, VIEW.width, VIEW.height - 92);
    // The path the gardener walks, and the path strips between bed rows.
    ctx.fillStyle = '#e8d9b0';
    ctx.fillRect(GARDEN.x - 12, GARDEN.y + GARDEN.height + 2, GARDEN.width + 24, 26);
    for (let row = 1; row < BED_ROWS; row += 1) {
      const gapY = GARDEN.y + row * BED.height + (row - 1) * GARDEN.gapY;
      ctx.fillRect(GARDEN.x - 12, gapY, GARDEN.width + 24, GARDEN.gapY);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    for (let x = GARDEN.x; x < GARDEN.x + GARDEN.width; x += 46) {
      ctx.fillRect(x, GARDEN.y + GARDEN.height + 8, 26, 3);
    }
  }

  function drawBed(ctx2, state, index, time) {
    const bed = state.beds[index];
    const rect = bedRect(index);
    // Soil: darker when wet, lighter when dry.
    const wet = bed.moisture / 100;
    ctx2.fillStyle = bed.tilled ? (wet > 0.6 ? PALETTE.soilWet : wet > 0.3 ? PALETTE.soil : PALETTE.soilDry) : '#7fae4e';
    rr(ctx2, rect.x, rect.y, rect.width, rect.height, 10);
    ctx2.fill();
    ctx2.strokeStyle = 'rgba(0,0,0,0.15)';
    ctx2.lineWidth = 2;
    ctx2.stroke();
    if (bed.tilled) {
      // Furrows.
      ctx2.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx2.lineWidth = 3;
      for (let i = 1; i <= 4; i += 1) {
        const y = rect.y + (rect.height / 5) * i;
        ctx2.beginPath();
        ctx2.moveTo(rect.x + 10, y);
        ctx2.lineTo(rect.x + rect.width - 10, y);
        ctx2.stroke();
      }
      // Rich soil shows as dark flecks.
      if (bed.fertility >= PLUMP_FERTILITY) {
        ctx2.fillStyle = 'rgba(46,32,16,0.5)';
        for (let i = 0; i < 6; i += 1) {
          circle(ctx2, rect.x + 24 + i * 36, rect.y + rect.height - 14, 2.5, 'rgba(46,32,16,0.5)');
        }
      }
    } else {
      // Untilled grass with a few tufts.
      ctx2.strokeStyle = '#5da83c';
      ctx2.lineWidth = 2;
      for (let i = 0; i < 5; i += 1) {
        const x = rect.x + 20 + i * 42;
        ctx2.beginPath();
        ctx2.moveTo(x, rect.y + rect.height - 18);
        ctx2.lineTo(x + 3, rect.y + rect.height - 30);
        ctx2.moveTo(x + 6, rect.y + rect.height - 18);
        ctx2.lineTo(x + 9, rect.y + rect.height - 28);
        ctx2.stroke();
      }
    }
    if (bed.crop) {
      const crop = CROPS[bed.crop];
      drawCropRow(ctx2, crop, stageForGrowth(bed.growth), rect.x, rect.y, rect.width);
      if (isRipe(bed)) {
        const pulse = 1 + Math.sin(time * 4) * 0.08;
        ctx2.save();
        ctx2.translate(rect.x + rect.width - 46, rect.y + 22);
        ctx2.scale(pulse, pulse);
        ctx2.fillStyle = PALETTE.gold;
        rr(ctx2, -26, -11, 52, 22, 11);
        ctx2.fill();
        text(ctx2, 'RIPE!', 0, 1, 13, '#fff', 'center', true);
        ctx2.restore();
      } else {
        // Growth bar.
        ctx2.fillStyle = 'rgba(0,0,0,0.3)';
        rr(ctx2, rect.x + 12, rect.y + rect.height - 12, rect.width - 24, 6, 3);
        ctx2.fill();
        ctx2.fillStyle = '#7ec850';
        rr(ctx2, rect.x + 12, rect.y + rect.height - 12, (rect.width - 24) * bed.growth, 6, 3);
        ctx2.fill();
      }
    }
    if (bed.husk) {
      ctx2.strokeStyle = '#8a7a5a';
      ctx2.lineWidth = 3;
      for (let i = 0; i < 3; i += 1) {
        const x = rect.x + rect.width * (0.3 + i * 0.2);
        ctx2.beginPath();
        ctx2.moveTo(x, rect.y + rect.height * 0.55);
        ctx2.lineTo(x + 6, rect.y + rect.height * 0.3);
        ctx2.stroke();
      }
      text(ctx2, 'husk — click to gather', rect.x + rect.width / 2, rect.y + rect.height - 26, 12, '#e8dcc0', 'center', true);
    }
    // Moisture bar (blue) bottom-left, fertility dots bottom-right.
    ctx2.fillStyle = 'rgba(0,0,0,0.35)';
    rr(ctx2, rect.x + 8, rect.y + 8, 54, 7, 3.5);
    ctx2.fill();
    ctx2.fillStyle = PALETTE.water;
    rr(ctx2, rect.x + 8, rect.y + 8, 54 * (bed.moisture / 100), 7, 3.5);
    ctx2.fill();
    text(ctx2, '💧', rect.x + 68, rect.y + 12, 11, '#fff', 'left', false);
    if (bed.crow) drawCrow(ctx2, rect.x + rect.width - 46, rect.y + rect.height - 42, time, bed.crow.timer);
    if (bed.slug) {
      ctx2.save();
      ctx2.translate(rect.x + 34, rect.y + rect.height - 30);
      ctx2.scale(1.5, 1.5);
      drawSlug(ctx2, 0, 0, time);
      ctx2.restore();
    }
    if (bed.slug) {
      text(ctx2, 'slug! growth halted', rect.x + rect.width / 2, rect.y + 22, 12, '#fff', 'center', true);
    }
  }

  function drawTopBar(state) {
    ctx.fillStyle = 'rgba(255,248,231,0.95)';
    ctx.fillRect(TOPBAR.x, TOPBAR.y, TOPBAR.width, TOPBAR.height);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, 63, VIEW.width, 1);
    text(ctx, '🌱 Bloomstead', 16, 32, 26, PALETTE.accent, 'left', true);
    // Season calendar: 21 pips banded by season.
    const seasonNames = ['SPRING', 'SUMMER', 'AUTUMN'];
    const seasonCols = ['#a8d8a0', '#f2d06a', '#e8a05c'];
    for (let s = 0; s < 3; s += 1) {
      const band = calendarBandRect(s);
      ctx.fillStyle = seasonCols[s];
      ctx.globalAlpha = 0.45;
      rr(ctx, band.x, band.y, band.width, band.height, 6);
      ctx.fill();
      ctx.globalAlpha = 1;
      text(ctx, seasonNames[s], band.x + band.width / 2, 58, 8, PALETTE.muted, 'center', true);
    }
    for (let day = 1; day <= TOTAL_DAYS; day += 1) {
      const pip = calendarPipRect(day);
      const isToday = day === state.day;
      const isPast = day < state.day;
      circle(ctx, pip.x + 8, pip.y + 8, isToday ? 9 : 7, isToday ? PALETTE.accent : isPast ? '#9aa08a' : '#fff');
      ctx.strokeStyle = isToday ? '#fff' : PALETTE.panelEdge;
      ctx.lineWidth = isToday ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.arc(pip.x + 8, pip.y + 8, isToday ? 9 : 7, 0, Math.PI * 2);
      ctx.stroke();
      if (isToday) text(ctx, String(day), pip.x + 8, pip.y + 8.5, 10, '#fff', 'center', true);
    }
    // Weather today and tomorrow.
    const wt = WEATHERS[state.weather.today];
    const wn = WEATHERS[state.weather.tomorrow];
    drawPanel(ctx, WEATHER_TODAY, '#fff');
    text(ctx, `${wt.icon} Today: ${wt.name}`, WEATHER_TODAY.x + 58, WEATHER_TODAY.y + 18, 12, PALETTE.ink, 'center', true);
    drawPanel(ctx, WEATHER_TOMORROW, '#fff');
    text(ctx, `${wn.icon} Next: ${wn.name}`, WEATHER_TOMORROW.x + 58, WEATHER_TOMORROW.y + 18, 12, PALETTE.muted, 'center', false);
    // Coins.
    drawPanel(ctx, COINS_RECT, '#fff3c4');
    text(ctx, `◉ ${state.coins}`, COINS_RECT.x + 46, COINS_RECT.y + 19, 17, '#8a6a1e', 'center', true);
    // Day label.
    const season = seasonForDay(state.day);
    drawPanel(ctx, DAY_RECT, '#fff');
    text(ctx, `Day ${state.day} · ${season.name}`, DAY_RECT.x + 71, DAY_RECT.y + 19, 14, PALETTE.ink, 'center', true);
  }

  function drawSidebar(state, selectedCrop) {
    drawPanel(ctx, SIDEBAR, 'rgba(255,248,231,0.96)');
    text(ctx, 'Seed Shelf', SHELF_HEADER.x, SHELF_HEADER.y + 10, 15, PALETTE.accent, 'left', true);
    for (let i = 0; i < CROP_ORDER.length; i += 1) {
      const id = CROP_ORDER[i];
      const crop = CROPS[id];
      const row = seedRowRect(i);
      const selected = selectedCrop === id;
      ctx.fillStyle = selected ? '#dcefc8' : '#fff';
      rr(ctx, row.x, row.y, row.width, row.height, 8);
      ctx.fill();
      ctx.strokeStyle = selected ? PALETTE.accent : PALETTE.panelEdge;
      ctx.lineWidth = selected ? 2.5 : 1.5;
      ctx.stroke();
      // Crop chip: a tiny plant at stage 4.
      ctx.fillStyle = crop.accent;
      rr(ctx, row.x + 8, row.y + 8, 36, 36, 8);
      ctx.fill();
      drawPlant(ctx, crop, 4, row.x + 26, row.y + 40, 0.55);
      text(ctx, crop.name, row.x + 52, row.y + 14, 14, PALETTE.ink, 'left', true);
      text(ctx, `${crop.season} · ${crop.days}d`, row.x + 52, row.y + 32, 11, PALETTE.muted, 'left', false);
      const price = seedPriceToday(crop, state.day, seasonForDay(state.day).name);
      const discounted = price < crop.seedPrice;
      text(ctx, `×${state.seeds[id] ?? 0}`, row.x + 128, row.y + 14, 14, PALETTE.ink, 'left', true);
      text(ctx, `${price}c${discounted ? ' ↓' : ''}`, row.x + 128, row.y + 32, 12, discounted ? PALETTE.red : PALETTE.muted, 'left', false);
      const buy = seedBuyRect(i);
      drawButton(ctx, buy, '+ Buy', { size: 12, fill: state.coins >= price ? '#dcefc8' : '#eee' });
    }
    // Harvest basket.
    text(ctx, 'Harvest Basket', BASKET_HEADER.x, BASKET_HEADER.y + 10, 15, PALETTE.accent, 'left', true);
    let rowIndex = 0;
    let any = false;
    for (const id of CROP_ORDER) {
      if (state.basket[id] > 0) {
        any = true;
        const row = basketRowRect(rowIndex);
        const price = salePrice(CROPS[id], state.prices[id], false);
        text(ctx, `${CROPS[id].plural}`, row.x, row.y + 10, 13, PALETTE.ink, 'left', false);
        text(ctx, `×${state.basket[id]}  ·  ${price}c each`, row.x + 218, row.y + 10, 13, PALETTE.ink, 'right', false);
        rowIndex += 1;
      }
    }
    if (!any) text(ctx, 'Empty — harvest something ripe.', 16, 430, 13, PALETTE.muted, 'left', false);
    const value = basketValue(state);
    drawButton(ctx, SELL_RECT, value > 0 ? `Sell Basket (+${value})` : 'Sell Basket', { fill: value > 0 ? '#ffe98a' : '#eee', size: 14 });
    // Village orders.
    text(ctx, 'Village Orders', ORDERS_HEADER.x, ORDERS_HEADER.y + 10, 15, PALETTE.accent, 'left', true);
    state.orders.forEach((order, i) => {
      const row = orderRowRect(i);
      const have = Math.min(state.basket[order.crop], order.count);
      const done = have >= order.count;
      ctx.fillStyle = done ? '#dcefc8' : '#fff';
      rr(ctx, row.x, row.y, row.width, row.height, 8);
      ctx.fill();
      ctx.strokeStyle = done ? PALETTE.accent : PALETTE.panelEdge;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      text(ctx, `${order.count}× ${CROPS[order.crop].plural}`, row.x + 10, row.y + 13, 13, PALETTE.ink, 'left', true);
      text(ctx, `${have}/${order.count}  ·  pays ${order.reward}c`, row.x + 10, row.y + 31, 12, done ? PALETTE.accent : PALETTE.muted, 'left', false);
      if (done) text(ctx, '✓ Deliver', row.x + row.width - 10, row.y + 22, 13, PALETTE.accent, 'right', true);
    });
    // Scarecrow and compost.
    drawButton(ctx, SCARECROW_RECT, state.scarecrow ? 'Scarecrow ✓' : 'Scarecrow 25c', { size: 12, fill: state.scarecrow ? '#dcefc8' : '#fff' });
    drawButton(ctx, COMPOST_RECT, `🌿 ${state.compost}`, { size: 13, fill: '#fff' });
  }

  function drawBottomBar(state, gardener, selectedCrop, tool) {
    ctx.fillStyle = 'rgba(255,248,231,0.95)';
    rr(ctx, BOTTOMBAR.x, BOTTOMBAR.y + 4, BOTTOMBAR.width, BOTTOMBAR.height - 8, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    TOOL_ORDER.forEach((id, i) => {
      const rect = toolRect(i);
      const active = tool === id;
      ctx.fillStyle = active ? '#dcefc8' : '#fff';
      rr(ctx, rect.x, rect.y, rect.width, rect.height, 10);
      ctx.fill();
      ctx.strokeStyle = active ? PALETTE.accent : PALETTE.panelEdge;
      ctx.lineWidth = active ? 2.5 : 1.5;
      ctx.stroke();
      text(ctx, toolIcon(id), rect.x + rect.width / 2, rect.y + 22, 24, PALETTE.ink, 'center', false);
      text(ctx, TOOLS[id].name, rect.x + rect.width / 2, rect.y + 48, 13, PALETTE.ink, 'center', true);
      text(ctx, `(${TOOLS[id].key})`, rect.x + rect.width / 2, rect.y + 64, 11, PALETTE.muted, 'center', false);
    });
    const queued = gardener.queue.length + (gardener.job ? 1 : 0);
    drawButton(ctx, END_DAY_RECT, queued > 0 ? `End Day (${queued} jobs)` : '🌙 End Day', { fill: '#ffe98a', size: 16 });
    text(ctx, 'sleep & grow', END_DAY_RECT.x + 84, END_DAY_RECT.y + 62, 11, PALETTE.muted, 'center', false);
    drawButton(ctx, HELP_RECT, '?', { size: 16 });
    drawButton(ctx, MUTE_RECT, '♪', { size: 14 });
    drawButton(ctx, PAUSE_RECT, 'II', { size: 14 });
  }

  function toolIcon(id) {
    if (id === 'hoe') return '⛏';
    if (id === 'plant') return '🌱';
    if (id === 'water') return '💧';
    if (id === 'harvest') return '🧺';
    return '🌿';
  }

  function drawToasts(effects) {
    effects.toasts.forEach((t, i) => {
      const alpha = Math.min(1, (t.life - t.age) / 0.5, t.age / 0.15 + 0.2);
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.fillStyle = PALETTE.toast;
      const w = ctx.measureText(t.message).width + 28;
      const x = VIEW.width / 2 - w / 2;
      const y = 76 + i * 34;
      rr(ctx, x, y, w, 28, 14);
      ctx.fill();
      text(ctx, t.message, VIEW.width / 2, y + 15, 13, '#fff8e7', 'center', false);
      ctx.globalAlpha = 1;
    });
  }

  function drawFloaters(effects) {
    for (const f of effects.floaters) {
      const alpha = 1 - f.age / f.life;
      ctx.globalAlpha = alpha;
      text(ctx, f.text, f.x, f.y - f.age * 34, 15, f.colour, 'center', true);
      ctx.globalAlpha = 1;
    }
  }

  function drawParticles(effects) {
    for (const p of effects.particles) {
      const alpha = 1 - p.age / p.life;
      ctx.globalAlpha = Math.max(0, alpha);
      if (p.leaf) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.age * 2);
        ctx.fillStyle = p.colour;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      } else {
        circle(ctx, p.x, p.y, p.size, p.colour);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawTitle(state, best) {
    drawBackground(state, 0);
    // A decorative garden strip behind the title panel.
    for (let i = 0; i < BED_COUNT; i += 1) {
      const bed = state.beds[i];
      const rect = bedRect(i);
      ctx.fillStyle = '#6b4a2f';
      rr(ctx, rect.x, rect.y, rect.width, rect.height, 10);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(29,43,74,0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = 'rgba(255,248,231,0.97)';
    rr(ctx, 340, 120, 600, 500, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, '🌱 Bloomstead', 640, 180, 52, PALETTE.accent, 'center', true);
    text(ctx, 'A 21-day garden across spring, summer and autumn', 640, 226, 18, PALETTE.ink, 'center', false);
    text(ctx, 'Till · Plant · Water · Pick · Sell · Feast', 640, 258, 16, PALETTE.muted, 'center', false);
    // Mini crop parade.
    const parade = ['turnip', 'carrot', 'tomato', 'corn', 'pumpkin'];
    parade.forEach((id, i) => {
      const x = 460 + i * 90;
      drawPlant(ctx, CROPS[id], 4, x, 330, 1.1);
      text(ctx, CROPS[id].name, x, 360, 13, PALETTE.ink, 'center', true);
      text(ctx, `${CROPS[id].days}d · ${CROPS[id].season}`, x, 380, 11, PALETTE.muted, 'center', false);
    });
    text(ctx, 'Fill village orders, shoo the crows, flick the slugs,', 640, 420, 15, PALETTE.ink, 'center', false);
    text(ctx, 'and bring the harvest home by the Autumn Festival.', 640, 444, 15, PALETTE.ink, 'center', false);
    drawButton(ctx, TITLE_START, '▶  Start Gardening', { fill: '#ffe98a', size: 18 });
    drawButton(ctx, TITLE_HELP, 'How to play', { size: 15 });
    if (best) text(ctx, `Best festival: ${best.title} · ${best.score} pts`, 640, 700, 14, '#fff8e7', 'center', true);
    text(ctx, 'Click or press Space to start · M mutes the music', 640, 724, 13, '#fff8e7', 'center', false);
  }

  function drawNight(state, summary) {
    ctx.fillStyle = 'rgba(29,43,74,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    drawPanel(ctx, NIGHT_PANEL, PALETTE.panel);
    text(ctx, `Night ${state.day - 1} → Day ${state.day}`, 640, 210, 26, PALETTE.accent, 'center', true);
    const weather = WEATHERS[summary.weather];
    text(ctx, `${weather.icon} ${weather.name} — ${weather.blurb}`, 640, 246, 15, PALETTE.ink, 'center', false);
    const lines = [
      `${summary.grown} crop${summary.grown === 1 ? '' : 's'} grew overnight`,
      `${summary.ripened} ripened and ready to pick`,
    ];
    if (summary.rained) lines.push('Rain watered every bed');
    if (summary.withered > 0) lines.push(`${summary.withered} crop${summary.withered === 1 ? '' : 's'} withered — gather the husks for compost`);
    if (summary.slugs > 0) lines.push(`${summary.slugs} slug${summary.slugs === 1 ? '' : 's'} crept onto damp beds — flick them off`);
    lines.push(`Coins: ${state.coins}  ·  Basket: ${basketCount(state)} produce`);
    lines.forEach((line, i) => {
      text(ctx, '•  ' + line, 640, 290 + i * 30, 15, PALETTE.ink, 'center', false);
    });
    drawButton(ctx, NIGHT_CONTINUE, 'Start Day ' + state.day, { fill: '#ffe98a', size: 16 });
  }

  function drawFestival(state) {
    const fest = state.festival;
    drawBackground(state, 0);
    ctx.fillStyle = 'rgba(29,43,74,0.5)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    drawPanel(ctx, FESTIVAL_PANEL, PALETTE.panel);
    text(ctx, '🎃  Autumn Festival  🎃', 640, 168, 30, PALETTE.accent, 'center', true);
    text(ctx, 'The village gathers to weigh the harvest.', 640, 202, 15, PALETTE.muted, 'center', false);
    const medalCol = fest.rank === 'gold' ? '#e8a91c' : fest.rank === 'silver' ? '#9aa0a8' : '#b0703a';
    circle(ctx, 640, 280, 46, medalCol);
    circle(ctx, 640, 280, 36, 'rgba(255,255,255,0.35)');
    text(ctx, '★', 640, 282, 40, '#fff', 'center', false);
    text(ctx, fest.title, 640, 348, 26, PALETTE.ink, 'center', true);
    text(ctx, `Festival score: ${fest.score}`, 640, 382, 16, PALETTE.ink, 'center', false);
    const stats = [
      `Coins earned: ${fest.earned}`,
      `Crops harvested: ${fest.harvested}`,
      `Village orders filled: ${fest.ordersDone}`,
      `Coins in hand: ${fest.coins}`,
    ];
    stats.forEach((line, i) => {
      text(ctx, line, 640, 420 + i * 28, 15, PALETTE.ink, 'center', false);
    });
    drawButton(ctx, FESTIVAL_AGAIN, '↻  Garden Again', { fill: '#ffe98a', size: 17 });
  }

  function drawHelp() {
    ctx.fillStyle = 'rgba(29,43,74,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    drawPanel(ctx, HELP_PANEL, PALETTE.panel);
    text(ctx, 'How to play Bloomstead', 640, 150, 26, PALETTE.accent, 'center', true);
    const lines = [
      ['⛏ Hoe', 'Click an empty bed to till it.'],
      ['🌱 Plant', 'Pick a seed on the shelf, then click a tilled bed.'],
      ['💧 Water', 'Click a planted bed. Evening watering grows crops overnight.'],
      ['🧺 Harvest', 'Click a ripe crop (gold RIPE! badge) to pick it.'],
      ['🌿 Compost', 'Feed a bed with compost from withered husks.'],
      ['🌙 End Day', 'Sleep: crops grow, moisture carries at 55% + dew.'],
      ['🐦 Crows', 'Click a crow before its ring runs out, or it eats the crop.'],
      ['🐌 Slugs', 'Click slugs off damp beds — they halt growth.'],
      ['📋 Orders', 'Fill village orders from your basket for 1.6× pay.'],
      ['🌦 Weather', 'Rain waters everything; dry spells drain the beds.'],
      ['🎃 Festival', 'Day 21 ends at the Autumn Festival reckoning.'],
    ];
    lines.forEach(([head, body], i) => {
      text(ctx, head, 360, 190 + i * 36, 15, PALETTE.ink, 'left', true);
      text(ctx, body, 520, 190 + i * 36, 14, PALETTE.muted, 'left', false);
    });
    text(ctx, 'Keys: 1–5 seeds · H/S/W/V/F tools · Enter End Day · P pause · M mute', 640, 586, 13, PALETTE.muted, 'center', false);
    drawButton(ctx, HELP_CLOSE, 'Close', { fill: '#ffe98a', size: 15 });
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(29,43,74,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text(ctx, 'Paused', 640, 360, 44, '#fff8e7', 'center', true);
    text(ctx, 'Press P or click II to keep gardening.', 640, 410, 16, '#fff8e7', 'center', false);
  }

  function draw(view) {
    const { state, gardener, effects, screen, selectedCrop, tool, summary, muted, best, time } = view;
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    drawBackground(state, time);
    for (let i = 0; i < BED_COUNT; i += 1) drawBed(ctx, state, i, time);
    if (state.scarecrow) drawScarecrow(ctx, GARDEN.x + GARDEN.width - 34, GARDEN.y + GARDEN.height + 22);
    drawTopBar(state);
    drawSidebar(state, selectedCrop);
    drawBottomBar(state, gardener, selectedCrop, tool);
    // The gardener walks the path in front of the panels.
    drawGardener(ctx, gardener, time);
    drawParticles(effects);
    drawFloaters(effects);
    drawToasts(effects);
    if (screen === SCREEN_NIGHT && summary) drawNight(state, summary);
    else if (screen === SCREEN_FESTIVAL) drawFestival(state);
    else if (screen === SCREEN_HELP) drawHelp();
    else if (screen === SCREEN_PAUSED) drawPaused();
    if (muted) text(ctx, '🔇 muted (M)', 1264, 84, 12, '#fff8e7', 'right', false);
  }

  return { draw };
}
