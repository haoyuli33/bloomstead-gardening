// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps, and the renderer paints what is there. The game moves between six screens:
// title, play, night (the day summary), festival, paused and help.
//
// ?shot=cover|spring|autumn|festival stages that scene instead of running the loop,
// paints it twice and sets window.__shotReady for a screenshot.
// ?seed=N fixes the weather and order rolls.
//
// The playtest handle window.__bloomstead exposes the live game and the UI rects, so an
// automated playtest can click real buttons and beds.

import { BEST_KEY, STEP } from './config.js';
import { CROP_ORDER } from './crops.js';
import { createRandom } from './random.js';
import {
  buyScarecrow, buySeed, collectHusk, createGarden, crowTick, deliverOrder, endDay,
  fertiliseBed, flickSlug, harvestBed, isRipe, plantBed, sellBasket, shooCrow, tillBed,
  waterBed,
} from './garden.js';
import { createGardener, queueJob, stepGardener } from './gardener.js';
import { createEffects, spawnBurst, spawnFloater, spawnLeaf, spawnWater, stepEffects, toast } from './effects.js';
import { createAudio, setMuted, sfx, unlockAudio } from './audio.js';
import {
  ACTION_CONFIRM, ACTION_END_DAY, ACTION_HELP, ACTION_MUTE, ACTION_PAUSE, createInput,
} from './input.js';
import { hitTest } from './ui.js';
import {
  SCREEN_FESTIVAL, SCREEN_HELP, SCREEN_NIGHT, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
  createRenderer,
} from './render.js';
import { stageShot } from './shots.js';
import { bedCenter, bedRect } from './garden.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const game = {
  state: createGarden(createRandom(seed)),
  gardener: createGardener(),
  effects: createEffects(),
  audio: createAudio(),
  screen: SCREEN_TITLE,
  selectedCrop: 'turnip',
  tool: 'hoe',
  summary: null,
  helpReturn: SCREEN_TITLE,
  muted: false,
  best: null,
  time: 0,
  leafTimer: 0,
};

function readBest() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveBest(festival) {
  try {
    const prev = readBest();
    if (!prev || festival.score > prev.score) {
      window.localStorage.setItem(BEST_KEY, JSON.stringify(festival));
      game.best = festival;
    }
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

game.best = readBest();

// The playtest handle: the live game plus the rects a real player would click.
window.__bloomstead = {
  game,
  bedRect,
  bedCenter,
  state: () => game.state,
  screen: () => game.screen,
};

/** A click's instant pre-check: wrong actions toast at once, right ones queue a job. */
function preCheck(state, tool, bedIndex, selectedCrop) {
  const bed = state.beds[bedIndex];
  if (tool === 'hoe') {
    if (bed.tilled) return 'Already tilled — plant a seed.';
    if (bed.crop) return 'A crop is growing here.';
  } else if (tool === 'plant') {
    if (!bed.tilled) return 'Till the bed with the hoe first.';
    if (bed.crop) return 'Something is already growing here.';
    if (bed.husk) return 'Clear the withered husk first.';
    if ((state.seeds[selectedCrop] ?? 0) <= 0) return `No ${selectedCrop} seeds — buy more from the shelf.`;
  } else if (tool === 'water') {
    if (!bed.tilled) return 'Nothing to water — till the bed first.';
    if (!bed.crop) return 'Nothing planted here yet.';
    if (bed.moisture >= 98) return 'This bed is already soaked.';
  } else if (tool === 'harvest') {
    if (!bed.crop) return 'Nothing growing here.';
    if (!isRipe(bed)) return 'Not ripe yet — give it another night.';
  } else if (tool === 'fertilise') {
    if (state.compost <= 0) return 'No compost — gather withered husks.';
    if (!bed.tilled) return 'Till the bed before feeding it.';
    if (bed.fertility >= 95) return 'This soil is already rich.';
  }
  return null;
}

function applyBedJob(job) {
  const state = game.state;
  const effects = game.effects;
  const audio = game.audio;
  const center = bedCenter(job.bed);
  let result;
  if (job.kind === 'hoe') {
    result = tillBed(state, job.bed);
    if (result.ok) {
      sfx.hoe(audio);
      spawnBurst(effects, center.x, center.y + 30, '#8a6a45', 10, 120);
    }
  } else if (job.kind === 'plant') {
    result = plantBed(state, job.bed, game.selectedCrop);
    if (result.ok) {
      sfx.plant(audio);
      spawnBurst(effects, center.x, center.y, '#7ec850', 8, 90);
    }
  } else if (job.kind === 'water') {
    result = waterBed(state, job.bed);
    if (result.ok) {
      sfx.water(audio);
      spawnWater(effects, center.x + 10, center.y - 10, center.x, center.y + 20);
    }
  } else if (job.kind === 'harvest') {
    result = harvestBed(state, job.bed);
    if (result.ok) {
      sfx.harvest(audio);
      spawnBurst(effects, center.x, center.y, '#f2c94c', 10, 110);
      spawnFloater(effects, center.x, center.y - 20, result.price ? `+1 · ${result.price}c` : '+1', '#ffe98a');
    }
  } else if (job.kind === 'fertilise') {
    result = fertiliseBed(state, job.bed);
    if (result.ok) {
      sfx.fertilise(audio);
      spawnBurst(effects, center.x, center.y + 20, '#6b4a2f', 8, 80);
    }
  }
  if (result && !result.ok) {
    toast(effects, result.message, 'error');
    sfx.error(audio);
  } else if (result && result.ok) {
    announce(result.message);
  }
}

function announce(message) {
  status.textContent = message;
}

function startDay() {
  game.screen = SCREEN_PLAY;
  announce(`Day ${game.state.day}.`);
}

function doEndDay() {
  if (game.screen !== SCREEN_PLAY) return;
  game.gardener.queue.length = 0;
  game.gardener.job = null;
  game.gardener.working = false;
  const summary = endDay(game.state);
  game.summary = summary;
  sfx.day(game.audio);
  if (game.state.festival) {
    game.screen = SCREEN_FESTIVAL;
    saveBest(game.state.festival);
    sfx.festival(game.audio);
    announce(`Autumn Festival! ${game.state.festival.title}.`);
  } else {
    game.screen = SCREEN_NIGHT;
    announce(`Night ${game.state.day - 1} over. Day ${game.state.day} begins.`);
  }
}

function applyClick(click) {
  const action = hitTest(game.state, game.screen, click.x, click.y, game.selectedCrop);
  const effects = game.effects;
  const audio = game.audio;
  const state = game.state;
  switch (action.type) {
    case 'none':
      return;
    case 'start':
      unlockAudio(audio);
      sfx.click(audio);
      startDay();
      return;
    case 'help':
      game.helpReturn = game.screen;
      game.screen = SCREEN_HELP;
      sfx.click(audio);
      return;
    case 'closeHelp':
      game.screen = game.helpReturn;
      sfx.click(audio);
      return;
    case 'again': {
      const fresh = createGarden(createRandom(Math.floor(Math.random() * 4294967296)));
      game.state = fresh;
      game.gardener = createGardener();
      game.selectedCrop = 'turnip';
      game.tool = 'hoe';
      game.summary = null;
      game.screen = SCREEN_TITLE;
      sfx.click(audio);
      return;
    }
    case 'continue':
      sfx.click(audio);
      startDay();
      return;
    case 'pause':
      if (game.screen === SCREEN_PLAY) {
        game.screen = SCREEN_PAUSED;
        announce('Paused.');
      }
      return;
    case 'resume':
      game.screen = SCREEN_PLAY;
      return;
    case 'mute':
      game.muted = !game.muted;
      setMuted(audio, game.muted);
      return;
    case 'tool':
      game.tool = action.tool;
      game.gardener.tool = action.tool;
      sfx.click(audio);
      return;
    case 'seed':
      game.selectedCrop = action.crop;
      game.tool = 'plant';
      game.gardener.tool = 'plant';
      sfx.click(audio);
      return;
    case 'buySeed': {
      const result = buySeed(state, action.crop);
      toast(effects, result.message, result.ok ? 'ok' : 'error');
      if (result.ok) sfx.coin(audio);
      else sfx.error(audio);
      return;
    }
    case 'sell': {
      const result = sellBasket(state);
      toast(effects, result.message, result.ok ? 'ok' : 'error');
      if (result.ok) {
        sfx.coin(audio);
        spawnFloater(effects, 640, 400, `+${result.value} coins`, '#ffe98a');
      } else sfx.error(audio);
      return;
    }
    case 'order': {
      const result = deliverOrder(state, action.order);
      toast(effects, result.message, result.ok ? 'ok' : 'error');
      if (result.ok) {
        sfx.coin(audio);
        spawnFloater(effects, 640, 400, `+${result.reward} coins`, '#ffe98a');
      } else sfx.error(audio);
      return;
    }
    case 'scarecrow': {
      const result = buyScarecrow(state);
      toast(effects, result.message, result.ok ? 'ok' : 'error');
      if (result.ok) sfx.coin(audio);
      else sfx.error(audio);
      return;
    }
    case 'crow': {
      const result = shooCrow(state, action.bed);
      toast(effects, result.message, result.ok ? 'ok' : 'error');
      if (result.ok) {
        sfx.shoo(audio);
        spawnBurst(effects, click.x, click.y, '#2b2b33', 8, 140);
      }
      return;
    }
    case 'slug': {
      const result = flickSlug(state, action.bed);
      toast(effects, result.message, result.ok ? 'ok' : 'error');
      if (result.ok) sfx.slug(audio);
      return;
    }
    case 'husk': {
      const result = collectHusk(state, action.bed);
      toast(effects, result.message, result.ok ? 'ok' : 'error');
      if (result.ok) sfx.click(audio);
      return;
    }
    case 'endDay':
      doEndDay();
      return;
    case 'bed': {
      const problem = preCheck(state, game.tool, action.bed, game.selectedCrop);
      if (problem) {
        toast(effects, problem, 'error');
        sfx.error(audio);
        return;
      }
      if (queueJob(game.gardener, game.tool, action.bed)) {
        sfx.click(audio);
      }
      return;
    }
    default:
      return;
  }
}

function runShot(name) {
  const scene = stageShot(name, game);
  game.screen = scene.screen;
  game.summary = scene.summary;
  const renderer = createRenderer(canvas);
  let painted = 0;
  function paint() {
    renderer.draw({
      state: game.state, gardener: game.gardener, effects: game.effects,
      screen: game.screen, selectedCrop: game.selectedCrop, tool: game.tool,
      summary: game.summary, muted: game.muted, best: game.best, time: 1.2,
    });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const renderer = createRenderer(canvas);
  let accumulator = 0;
  let last = performance.now();

  function handleActions() {
    const actions = input.takeActions();
    const toolKey = input.takeToolKey();
    const seedKey = input.takeSeedKey();
    if (toolKey) {
      game.tool = toolKey;
      game.gardener.tool = toolKey;
    }
    if (seedKey !== null && seedKey !== undefined) {
      game.selectedCrop = CROP_ORDER[seedKey];
      game.tool = 'plant';
      game.gardener.tool = 'plant';
    }
    if (actions & ACTION_MUTE) {
      game.muted = !game.muted;
      setMuted(game.audio, game.muted);
    }
    if (actions & ACTION_HELP) {
      if (game.screen === SCREEN_HELP) game.screen = game.helpReturn;
      else if (game.screen === SCREEN_PLAY || game.screen === SCREEN_TITLE) {
        game.helpReturn = game.screen;
        game.screen = SCREEN_HELP;
      }
    }
    if (actions & ACTION_PAUSE) {
      if (game.screen === SCREEN_PLAY) {
        game.screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (game.screen === SCREEN_PAUSED) {
        game.screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_END_DAY && game.screen === SCREEN_PLAY) doEndDay();
    if (actions & ACTION_CONFIRM) {
      if (game.screen === SCREEN_TITLE) {
        unlockAudio(game.audio);
        startDay();
      } else if (game.screen === SCREEN_NIGHT) startDay();
      else if (game.screen === SCREEN_FESTIVAL) applyClick({ x: 640, y: 620 });
      else if (game.screen === SCREEN_PAUSED) game.screen = SCREEN_PLAY;
    }
    for (const click of input.takeClicks()) {
      unlockAudio(game.audio);
      applyClick(click);
    }
  }

  function step() {
    game.time += STEP;
    // Crows arrive in real time; a new one caws.
    const crowsBefore = game.state.beds.filter((b) => b.crow).length;
    crowTick(game.state, STEP);
    const crowsAfter = game.state.beds.filter((b) => b.crow).length;
    if (crowsAfter > crowsBefore) sfx.crow(game.audio);
    stepGardener(game.gardener, STEP, null, applyBedJob);
    // Water streams while the can is pouring.
    if (game.gardener.working && game.gardener.workKind === 'water') {
      const center = bedCenter(game.gardener.workBed);
      spawnWater(game.effects, game.gardener.x + 38, game.gardener.y - 12, center.x, center.y + 10);
    }
    stepEffects(game.effects, STEP);
    // A leaf drifts down now and then.
    game.leafTimer += STEP;
    if (game.leafTimer > 2.5) {
      game.leafTimer = 0;
      spawnLeaf(game.effects, 300 + Math.random() * 900, 100);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (game.screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      stepEffects(game.effects, STEP);
    }
    renderer.draw({
      state: game.state, gardener: game.gardener, effects: game.effects,
      screen: game.screen, selectedCrop: game.selectedCrop, tool: game.tool,
      summary: game.summary, muted: game.muted, best: game.best, time: game.time,
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.screen === SCREEN_PLAY) {
      game.screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Bloomstead. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
