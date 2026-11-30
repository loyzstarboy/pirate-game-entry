// World: the sim coordinator. createWorld / step / snapshot.
// Pure sim state only — no DOM, no canvas. Fixed timestep 1/60, seeded rng.
import { CFG } from './config.js';
import { mulberry32 } from './random.js';
import { createWind, stepWind } from './wind.js';
import { generateSea, spawnLoot } from './sea.js';
import { createPlayer, createEnemy, stepPlayer, stepEnemy } from './ship.js';
import { createBall, stepBalls, spawnParticles } from './cannon.js';
import { createCrew, loadFactor, sailFactor, reloadSeconds, repairHull, dumpCargo, toggleAssignment, loadCargo } from './crew.js';

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    rng,
    tick: 0,
    phase: 'title', // title | play | pause | over
    wind: createWind(rng),
    sea: generateSea(rng),
    player: createPlayer(CFG.WORLD_W / 2, CFG.WORLD_H / 2),
    crew: createCrew(),
    enemies: [],
    balls: [],
    particles: [],
    loot: [],
    wave: 1,
    waveIn: 60 * 2,
    reloadIn: 0,
    shake: 0,
    messages: [],
    kills: 0,
    aim: null, // {x, y} world point under the mouse, or null
    audio: null, // wired by main.js (no-op stub until then)
    autopilot: false,
  };
  world.audio = { boom() {}, splash() {}, coin() {}, click() {} };
  world.addMessage = (text) => {
    world.messages.push({ text, tick: world.tick });
    if (world.messages.length > 4) world.messages.shift();
  };
  world.addParticles = (x, y, kind, n) => spawnParticles(world, x, y, kind, n);
  world.fireEnemyCannon = (e, target) => {
    const from = { x: e.x, y: e.y };
    const dx = target.x - e.x;
    const dy = target.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    const r = Math.min(d, CFG.CANNON_RANGE);
    const tx = e.x + (dx / d) * r + (world.rng() - 0.5) * 90;
    const ty = e.y + (dy / d) * r + (world.rng() - 0.5) * 90;
    world.balls.push(createBall(from, { x: tx, y: ty }, 'enemy'));
    world.addParticles(e.x, e.y, 'smoke', 6);
  };
  world.sinkEnemy = (e) => {
    e.sinking = 0.001;
    world.kills += 1;
    const bounty = 60 + world.wave * 15;
    world.crew.gold += bounty;
    world.loot.push(...spawnLoot(world.rng, e.x, e.y));
    world.addMessage(`Prize taken! +${bounty} gold.`);
    world.audio.coin();
  };
  spawnWave(world);
  return world;
}

function spawnWave(world) {
  const p = world.player;
  const n = world.wave === 1 ? 2 : 3;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + world.rng() * 1.2;
    const d = 780 + world.rng() * 260;
    const x = Math.max(120, Math.min(CFG.WORLD_W - 120, p.x + Math.cos(a) * d));
    const y = Math.max(120, Math.min(CFG.WORLD_H - 120, p.y + Math.sin(a) * d));
    world.enemies.push(createEnemy(x, y, world.rng, world.wave));
  }
  world.addMessage(`Wave ${world.wave}: ${n} galleons on the horizon!`);
}

export function firePlayerCannon(world) {
  if (world.reloadIn > 0 || !world.aim || world.phase !== 'play') return false;
  const p = world.player;
  const dx = world.aim.x - p.x;
  const dy = world.aim.y - p.y;
  const d = Math.hypot(dx, dy) || 1;
  if (d < 40) return false;
  const r = Math.min(d, CFG.CANNON_RANGE);
  const tx = p.x + (dx / d) * r;
  const ty = p.y + (dy / d) * r;
  world.balls.push(createBall({ x: p.x, y: p.y }, { x: tx, y: ty }, 'player'));
  // Recoil: the shot shoves the sloop backwards — cannon fire has weight.
  p.speed = Math.max(-40, p.speed - 16);
  p.x -= (dx / d) * 3;
  p.y -= (dy / d) * 3;
  world.reloadIn = reloadSeconds(world.crew);
  world.shake = Math.min(12, world.shake + 4);
  world.addParticles(p.x + (dx / d) * 30, p.y + (dy / d) * 30, 'smoke', 8);
  world.audio.boom();
  return true;
}

export function applyPanelAction(world, action) {
  const c = world.crew;
  const p = world.player;
  let msg = '';
  if (action === 'toggle-crew') msg = toggleAssignment(c);
  else if (action === 'repair') msg = repairHull(c, p);
  else if (action === 'dump') msg = dumpCargo(c);
  else if (action === 'load') {
    const near = world.loot.find((l) => Math.hypot(l.x - p.x, l.y - p.y) < 120);
    msg = near ? loadCargo(c, near) : 'No cargo in reach — sink a galleon first.';
    if (near && msg.startsWith('Loaded')) {
      world.loot.splice(world.loot.indexOf(near), 1);
      world.audio.coin();
    }
  }
  if (msg) world.addMessage(msg);
  world.audio.click();
}

export function step(world, input, dt) {
  if (world.phase !== 'play') return;
  world.tick += 1;
  stepWind(world.wind, dt);
  const mods = { loadFactor: loadFactor(world.crew), sailFactor: sailFactor(world.crew) };
  stepPlayer(world.player, input, world.wind, mods, world.sea, dt, world);
  for (const e of world.enemies) stepEnemy(e, world.player, world.wind, world.sea, dt, world);
  if (input.fire) firePlayerCannon(world);
  if (world.reloadIn > 0) world.reloadIn -= dt;
  stepBalls(world, dt);
  // Particles drift and fade (render-time life is fine, but keep it in sim for determinism).
  for (const pt of world.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.96;
    pt.vy *= 0.96;
    pt.life -= dt;
  }
  world.particles = world.particles.filter((pt) => pt.life > 0);
  // Loot pickup: sail over a drifting barrel to haul it aboard.
  for (let i = world.loot.length - 1; i >= 0; i--) {
    const l = world.loot[i];
    if (Math.hypot(l.x - world.player.x, l.y - world.player.y) < 52) {
      const msg = loadCargo(world.crew, l);
      world.loot.splice(i, 1);
      world.addMessage(msg);
      world.audio.coin();
    }
  }
  // Sinking ships go down over ~2.5 s, then leave the field.
  world.enemies = world.enemies.filter((e) => e.sinking === 0 || e.sinking < 2.5);
  // Next wave once the sea is clear.
  if (world.enemies.length === 0) {
    world.waveIn -= dt;
    if (world.waveIn <= 0) {
      world.wave += 1;
      world.waveIn = 60 * 14;
      spawnWave(world);
    }
  } else {
    world.waveIn = 60 * 3;
  }
  if (world.shake > 0) world.shake = Math.max(0, world.shake - 30 * dt);
  if (world.player.hp <= 0 && world.phase === 'play') {
    world.phase = 'over';
    world.addMessage('The Blacktide goes down with all hands...');
  }
}

export function snapshot(world) {
  return JSON.stringify({
    tick: world.tick,
    phase: world.phase,
    px: Math.round(world.player.x),
    py: Math.round(world.player.y),
    heading: world.player.heading.toFixed(3),
    hp: Math.round(world.player.hp),
    gold: world.crew.gold,
    wave: world.wave,
    enemies: world.enemies.map((e) => [Math.round(e.x), Math.round(e.y), Math.round(e.hp)]),
    wind: [world.wind.angle.toFixed(3), world.wind.strength.toFixed(3)],
  });
}
