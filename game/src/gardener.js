// The walking gardener. Clicks queue jobs; the gardener walks to the bed and works it
// (hoe swing, can pour, harvest pluck), so a click answers at once and the work follows
// visibly. The pose the renderer reads is one small object: where the gardener stands,
// which way they face, what they hold, and how far through the work swing they are.

import { GARDEN, WALK_SPEED, WORK_TIME } from './config.js';
import { bedCenter, bedRect } from './garden.js';

export const TOOLS = {
  hoe: { name: 'Hoe', key: 'H', blurb: 'Till a bed' },
  plant: { name: 'Plant', key: 'S', blurb: 'Plant the selected seed' },
  water: { name: 'Watering Can', key: 'W', blurb: 'Water a bed' },
  harvest: { name: 'Harvest', key: 'V', blurb: 'Pick ripe crops' },
  fertilise: { name: 'Compost', key: 'F', blurb: 'Feed a bed' },
};
export const TOOL_ORDER = ['hoe', 'plant', 'water', 'harvest', 'fertilise'];

/** Where the gardener stands when idle: the path at the garden's south edge. */
export const HOME = { x: GARDEN.x + GARDEN.width / 2, y: GARDEN.y + GARDEN.height + 26 };

export function createGardener() {
  return {
    x: HOME.x,
    y: HOME.y,
    facing: -1,
    tool: 'hoe',
    queue: [],
    job: null, // { kind, bed, work, worked }
    walkPhase: 0,
    working: false,
    workTime: 0,
    workKind: null,
    workBed: -1,
  };
}

/** The spot the gardener stands to work a bed: on the path strip just below it. */
export function standSpot(bedIndex) {
  const rect = bedRect(bedIndex);
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height + 17 };
}

/**
 * Queue a job. Jobs run in order; the same bed twice in a row is one job. Returns true
 * when the job was queued, false when the bed is already queued for the same work.
 */
export function queueJob(gardener, kind, bedIndex) {
  for (const job of gardener.queue) {
    if (job.kind === kind && job.bed === bedIndex) return false;
  }
  if (gardener.job && gardener.job.kind === kind && gardener.job.bed === bedIndex) return false;
  gardener.queue.push({ kind, bed: bedIndex });
  return true;
}

export function jobsQueued(gardener) {
  return gardener.queue.length + (gardener.job ? 1 : 0);
}

/**
 * Advance the gardener one step. `onArrive(job)` runs when the gardener reaches a bed and
 * the work swing starts; `onWorked(job)` runs when the swing finishes and the bed's rule
 * should apply. Both may return a message string for the toast line.
 */
export function stepGardener(gardener, dt, onArrive, onWorked) {
  if (gardener.working) {
    gardener.workTime += dt;
    const total = WORK_TIME[gardener.workKind] ?? 0.6;
    if (gardener.workTime >= total) {
      const job = { kind: gardener.workKind, bed: gardener.workBed };
      gardener.working = false;
      gardener.workKind = null;
      gardener.workBed = -1;
      gardener.workTime = 0;
      if (onWorked) onWorked(job);
    }
    return;
  }
  if (!gardener.job && gardener.queue.length > 0) {
    gardener.job = gardener.queue.shift();
  }
  if (gardener.job) {
    const spot = standSpot(gardener.job.bed);
    const dx = spot.x - gardener.x;
    const dy = spot.y - gardener.y;
    const dist = Math.hypot(dx, dy);
    const step = WALK_SPEED * dt;
    if (dist <= step + 2) {
      gardener.x = spot.x;
      gardener.y = spot.y;
      gardener.working = true;
      gardener.workKind = gardener.job.kind;
      gardener.workBed = gardener.job.bed;
      gardener.workTime = 0;
      const job = gardener.job;
      gardener.job = null;
      if (onArrive) onArrive(job);
    } else {
      gardener.x += (dx / dist) * step;
      gardener.y += (dy / dist) * step;
      gardener.facing = dx >= 0 ? 1 : -1;
      gardener.walkPhase += dt * 10;
    }
    return;
  }
  // Idle: drift back toward home.
  const dx = HOME.x - gardener.x;
  const dy = HOME.y - gardener.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 4) {
    const step = Math.min(dist, WALK_SPEED * 0.6 * dt);
    gardener.x += (dx / dist) * step;
    gardener.y += (dy / dist) * step;
    gardener.facing = dx >= 0 ? 1 : -1;
    gardener.walkPhase += dt * 8;
  }
}

/** 0..1 through the current work swing, for the renderer's tool animation. */
export function workProgress(gardener) {
  if (!gardener.working) return 0;
  const total = WORK_TIME[gardener.workKind] ?? 0.6;
  return Math.min(1, gardener.workTime / total);
}
