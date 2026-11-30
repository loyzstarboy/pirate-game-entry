// Ships: the player's slim crimson-sailed sloop and the enemy black-sailed
// galleons. Silhouettes differ on purpose — you can tell friend from foe
// at a glance, even on the horizon. Sailing physics lives here.
import { CFG } from './config.js';
import { windFactor } from './wind.js';
import { islandHit, reefHit } from './sea.js';

export function createPlayer(x, y) {
  return {
    kind: 'player',
    x, y,
    heading: -Math.PI / 2, // nose up the chart
    speed: 0,
    sail: 0.6, // 0..1, set by W/S
    hp: CFG.PLAYER_MAX_HULL,
    maxHp: CFG.PLAYER_MAX_HULL,
    radius: 22,
    turnInput: 0,
    hitFlash: 0,
    sinking: 0,
  };
}

export function createEnemy(x, y, rng, wave) {
  return {
    kind: 'enemy',
    x, y,
    heading: rng() * Math.PI * 2,
    speed: 0,
    sail: 0.75,
    hp: CFG.ENEMY_HP + wave * 12,
    maxHp: CFG.ENEMY_HP + wave * 12,
    radius: 34, // galleon: bigger, heavier silhouette than the sloop
    fireIn: 2 + rng() * 3,
    hitFlash: 0,
    sinking: 0,
    lootDropped: false,
    wander: rng() * Math.PI * 2,
  };
}

// Player sailing: rudder turns the bow, sail setting + wind + load set speed.
// Returns nothing; mutates ship. `mods` = { loadFactor, sailFactor } from crew.
export function stepPlayer(ship, input, wind, mods, sea, dt, world) {
  const turn = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  ship.turnInput = turn;
  // Helm answers at once: turn rate scales with way on the ship, never zero.
  const way = 0.45 + 0.55 * Math.min(1, Math.abs(ship.speed) / CFG.PLAYER_BASE_SPEED);
  ship.heading += turn * CFG.PLAYER_TURN * way * dt;
  if (input.up) ship.sail = Math.min(1, ship.sail + 0.55 * dt);
  if (input.down) ship.sail = Math.max(0.12, ship.sail - 0.7 * dt);
  const target = CFG.PLAYER_BASE_SPEED * ship.sail * windFactor(ship.heading, wind) * mods.loadFactor * mods.sailFactor;
  const rate = target > ship.speed ? CFG.PLAYER_ACCEL : CFG.PLAYER_ACCEL * 1.6;
  ship.speed += Math.max(-rate * dt, Math.min(rate * dt, target - ship.speed));
  moveShip(ship, sea, dt, world, true);
  if (ship.hitFlash > 0) ship.hitFlash -= dt;
}

function moveShip(ship, sea, dt, world, isPlayer) {
  const nx = ship.x + Math.cos(ship.heading) * ship.speed * dt;
  const ny = ship.y + Math.sin(ship.heading) * ship.speed * dt;
  const isl = islandHit(sea, nx, ny, ship.radius);
  const rf = isl ? null : reefHit(sea, nx, ny, ship.radius);
  if (isl || rf) {
    // Run aground: scrape the hull, kill way, bounce off.
    ship.speed *= -0.25;
    ship.x += Math.cos(ship.heading) * ship.speed * dt;
    ship.y += Math.sin(ship.heading) * ship.speed * dt;
    if (isPlayer && world) {
      ship.hp -= 4;
      world.shake = Math.min(10, (world.shake || 0) + 5);
      if (world.addMessage) world.addMessage(isl ? 'Rammed aground!' : 'Reef! Hull scraped.');
    }
  } else {
    ship.x = Math.max(60, Math.min(CFG.WORLD_W - 60, nx));
    ship.y = Math.max(60, Math.min(CFG.WORLD_H - 60, ny));
  }
}

// Enemy AI: close to cannon range, hold a firing arc, shoot back.
// No rng calls here — fire timing was seeded at spawn and drifts by tick.
export function stepEnemy(e, player, wind, sea, dt, world) {
  if (e.sinking > 0) {
    e.sinking += dt;
    return;
  }
  const dx = player.x - e.x;
  const dy = player.y - e.y;
  const dist = Math.hypot(dx, dy) || 1;
  const want = Math.atan2(dy, dx);
  // Standoff: approach until ~300px, then circle the player broadside.
  const desired = dist > 320 ? want : want + Math.PI / 2.4;
  let diff = desired - e.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  e.heading += Math.max(-1.1 * dt, Math.min(1.1 * dt, diff));
  const target = CFG.ENEMY_BASE_SPEED * e.sail * windFactor(e.heading, wind);
  e.speed += Math.max(-60 * dt, Math.min(60 * dt, target - e.speed));
  moveShip(e, sea, dt, world, false);
  e.fireIn -= dt;
  if (e.fireIn <= 0 && dist < CFG.CANNON_RANGE && world.phase === 'play') {
    e.fireIn = 3.2 + ((e.x * 7 + e.y * 13) % 10) * 0.12;
    world.fireEnemyCannon(e, player);
  }
  if (e.hitFlash > 0) e.hitFlash -= dt;
}
