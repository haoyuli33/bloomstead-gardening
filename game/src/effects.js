// Particles, floating text and the toast line: the small feedback that makes a click
// feel answered. All of it is drawn by the renderer from this one list; nothing here
// touches the canvas itself.

export function createEffects() {
  return { particles: [], floaters: [], toasts: [], time: 0 };
}

export function spawnBurst(effects, x, y, colour, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.6;
    effects.particles.push({
      x, y,
      vx: Math.cos(angle) * speed * (0.5 + Math.random() * 0.8),
      vy: Math.sin(angle) * speed * 0.7 - speed * 0.4,
      life: 0.55 + Math.random() * 0.35,
      age: 0,
      size: 2 + Math.random() * 3.5,
      colour,
      gravity: 320,
    });
  }
}

/** Water droplets arcing from the can's spout toward a bed. */
export function spawnWater(effects, x, y, targetX, targetY) {
  for (let i = 0; i < 10; i += 1) {
    effects.particles.push({
      x: x + (Math.random() - 0.5) * 6,
      y: y + (Math.random() - 0.5) * 4,
      vx: (targetX - x) * 0.9 + (Math.random() - 0.5) * 40,
      vy: (targetY - y) * 0.9 + (Math.random() - 0.5) * 30,
      life: 0.45,
      age: 0,
      size: 2.5 + Math.random() * 2,
      colour: '#5db8ec',
      gravity: 500,
    });
  }
}

/** A few leaves drifting down over the garden (ambient, spawned by the loop). */
export function spawnLeaf(effects, x, y) {
  effects.particles.push({
    x, y,
    vx: 12 + Math.random() * 20,
    vy: 22 + Math.random() * 18,
    life: 3.5,
    age: 0,
    size: 5 + Math.random() * 4,
    colour: Math.random() < 0.5 ? '#e8a91c' : '#c96a3b',
    gravity: 0,
    leaf: true,
  });
}

export function spawnFloater(effects, x, y, text, colour) {
  effects.floaters.push({ x, y, text, colour: colour ?? '#fff8e7', age: 0, life: 1.1 });
}

export function toast(effects, message, kind) {
  effects.toasts.push({ message, kind: kind ?? 'info', age: 0, life: 2.6 });
  if (effects.toasts.length > 3) effects.toasts.shift();
}

export function stepEffects(effects, dt) {
  effects.time += dt;
  for (const p of effects.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.gravity ?? 0) * dt;
    if (p.leaf) p.x += Math.sin((p.age + p.y * 0.05) * 3) * 18 * dt;
  }
  effects.particles = effects.particles.filter((p) => p.age < p.life);
  for (const f of effects.floaters) f.age += dt;
  effects.floaters = effects.floaters.filter((f) => f.age < f.life);
  for (const t of effects.toasts) t.age += dt;
  effects.toasts = effects.toasts.filter((t) => t.age < t.life);
}
