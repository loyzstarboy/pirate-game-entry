// Sea generation: the charted world — islands, reefs, kraken marks,
// dashed trade routes and compass roses, all placed by the seeded rng.
// The sea is bigger than the screen and worth exploring in every direction.
import { range, pick } from './random.js';
import { CFG } from './config.js';

const ISLAND_NAMES = [
  'Isla Muerta', 'Tortuga', 'Rum Cay', 'Kraken Deep', 'Porto Oro',
  'Skull Rock', 'Isla Verde', 'Dead Mans Bay', 'Cayman Shoal',
];

export function generateSea(rng) {
  const islands = [];
  const names = [...ISLAND_NAMES];
  for (let i = 0; i < 11; i++) {
    const x = range(rng, 350, CFG.WORLD_W - 350);
    const y = range(rng, 300, CFG.WORLD_H - 300);
    if (Math.hypot(x - CFG.WORLD_W / 2, y - CFG.WORLD_H / 2) < 420) continue; // keep spawn clear
    if (islands.some((o) => Math.hypot(o.x - x, o.y - y) < 520)) continue;
    islands.push({
      x, y,
      r: range(rng, 70, 150),
      bumps: Array.from({ length: 9 }, () => range(rng, 0.75, 1.25)),
      name: names.length ? names.splice(Math.floor(rng() * names.length), 1)[0] : 'Unnamed Cay',
      palms: Math.floor(range(rng, 2, 6)),
    });
  }
  const reefs = [];
  for (let i = 0; i < 16; i++) {
    reefs.push({ x: range(rng, 200, CFG.WORLD_W - 200), y: range(rng, 200, CFG.WORLD_H - 200), r: range(rng, 26, 60) });
  }
  const krakens = [];
  for (let i = 0; i < 4; i++) {
    krakens.push({ x: range(rng, 300, CFG.WORLD_W - 300), y: range(rng, 300, CFG.WORLD_H - 300), s: range(rng, 0.8, 1.3) });
  }
  // Dashed trade routes linking islands, drawn on the parchment sea.
  const routes = [];
  for (let i = 0; i < islands.length - 1; i++) {
    routes.push({ ax: islands[i].x, ay: islands[i].y, bx: islands[i + 1].x, by: islands[i + 1].y });
  }
  const compasses = [
    { x: 700, y: 600 }, { x: CFG.WORLD_W - 700, y: CFG.WORLD_H - 650 },
    { x: CFG.WORLD_W / 2, y: 420 },
  ];
  return { islands, reefs, krakens, routes, compasses, rng };
}

// Circle collision against islands; returns the island hit or null.
export function islandHit(sea, x, y, r) {
  for (const isl of sea.islands) {
    if (Math.hypot(x - isl.x, y - isl.y) < isl.r * 0.92 + r) return isl;
  }
  return null;
}

export function reefHit(sea, x, y, r) {
  for (const rf of sea.reefs) {
    if (Math.hypot(x - rf.x, y - rf.y) < rf.r + r) return rf;
  }
  return null;
}

// Cargo drifting in the water after a sinking: {x, y, kind, amount}.
export function spawnLoot(rng, x, y) {
  const kinds = ['gold', 'rum', 'spice', 'wood'];
  return kinds.map((kind, i) => ({
    kind,
    amount: kind === 'gold' ? 25 + Math.floor(rng() * 40) : 2 + Math.floor(rng() * 4),
    x: x + Math.cos((i / kinds.length) * Math.PI * 2) * 46,
    y: y + Math.sin((i / kinds.length) * Math.PI * 2) * 46,
    bob: rng() * Math.PI * 2,
  }));
}

export function lootLabel(kind) {
  return { gold: 'Gold', rum: 'Rum', spice: 'Spice', wood: 'Wood' }[kind] || kind;
}
