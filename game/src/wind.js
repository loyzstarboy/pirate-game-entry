// Wind model: a real, slow-drifting wind with direction and strength.
// Sailing with it is fast, against it is slow — the wind is a game system,
// not decoration. All drift is driven by the seeded rng, in fixed steps.
import { range } from './random.js';

export function createWind(rng) {
  return {
    angle: range(rng, 0, Math.PI * 2), // direction the wind blows TOWARD
    targetAngle: 0,
    strength: range(rng, 0.55, 0.9), // 0..1
    targetStrength: 0.7,
    retargetIn: 60 * 9,
    rng,
  };
}

export function stepWind(wind, dt) {
  wind.retargetIn -= dt;
  if (wind.retargetIn <= 0) {
    wind.retargetIn = 60 * 8 + wind.rng() * 60 * 10;
    wind.targetAngle = wind.angle + (wind.rng() - 0.5) * 1.6;
    wind.targetStrength = 0.35 + wind.rng() * 0.65;
  }
  // Ease toward the target so the wind veers gradually, never snaps.
  let diff = wind.targetAngle - wind.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  wind.angle += diff * 0.25 * dt;
  wind.strength += (wind.targetStrength - wind.strength) * 0.25 * dt;
}

// How much of the wind a heading can use: 1.15 running before it,
// 0.22 dead into it (in irons), ~0.7 on a beam reach. Returns 0.22..1.15.
export function windFactor(heading, wind) {
  let d = Math.abs(heading - wind.angle);
  while (d > Math.PI) d = Math.PI * 2 - d;
  // d = 0: wind dead astern (fast). d = PI: dead into the wind (slow).
  const t = d / Math.PI;
  return 1.15 - 0.93 * t * t;
}

export function windLabel(wind) {
  const dirs = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
  const deg = ((wind.angle * 180) / Math.PI + 360) % 360;
  const name = dirs[Math.round(deg / 45) % 8];
  const force = wind.strength < 0.5 ? 'light' : wind.strength < 0.75 ? 'steady' : 'strong';
  return `${name} wind · ${force}`;
}
