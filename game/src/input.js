// Keyboard and pointer input. Held keys are not needed here — every press is a one-shot
// action (tool, seed, end day, pause, mute) queued as bit flags and taken once by the
// loop, so a press between two frames is never lost and never counted twice. Pointer
// clicks are converted to the game's 1280x800 logical coordinates and handed to the loop
// as { x, y } events.

import { CROP_ORDER } from './crops.js';
import { TOOL_ORDER } from './gardener.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_END_DAY = 8;
export const ACTION_HELP = 16;

const SEED_KEYS = new Map([
  ['Digit1', 0], ['Digit2', 1], ['Digit3', 2], ['Digit4', 3], ['Digit5', 4],
]);
const TOOL_KEYS = new Map([
  ['KeyH', 'hoe'], ['KeyS', 'plant'], ['KeyW', 'water'], ['KeyV', 'harvest'], ['KeyF', 'fertilise'],
]);

export function createInput(canvas) {
  let actions = 0;
  let toolKey = null;
  let seedKey = null;
  const clicks = [];

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
    else if (event.code === 'KeyP' && !event.shiftKey) actions |= ACTION_PAUSE;
    else if (event.code === 'Escape') actions |= ACTION_PAUSE;
    else if (event.code === 'KeyM') actions |= ACTION_MUTE;
    else if (event.code === 'KeyE') actions |= ACTION_END_DAY;
    else if (event.code === 'Slash' && event.shiftKey) actions |= ACTION_HELP;
    else if (TOOL_KEYS.has(event.code)) toolKey = TOOL_KEYS.get(event.code);
    else if (SEED_KEYS.has(event.code)) seedKey = SEED_KEYS.get(event.code);
    else return;
    event.preventDefault();
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 1280;
    const y = ((event.clientY - rect.top) / rect.height) * 800;
    clicks.push({ x, y });
  });

  return {
    /** One-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The tool key pressed since the last call, or null. */
    takeToolKey() {
      const taken = toolKey;
      toolKey = null;
      return taken;
    },
    /** The seed index (0..4) pressed since the last call, or null. */
    takeSeedKey() {
      const taken = seedKey;
      seedKey = null;
      return taken;
    },
    /** Pointer clicks since the last call, in logical coordinates. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}

export { CROP_ORDER, TOOL_ORDER };
