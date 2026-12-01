// Staged scenes for screenshots (?shot=cover|broadside|chart|crew) and the
// autopilot (?autopilot=1). A scene starts from a fresh world and steps the
// sim forward N ticks with scripted inputs — deterministic, same seed =
// same frame. The render loop then freezes on that frame.
//
// REV variant B — "CLOSE DUEL" (seed 7): the fight is pulled tight into the
// middle of the frame — foe1 inside cannon range, foe2 whole inside the
// frame (never clipped by an edge), gold/kills/wave already on the board
// so no shot reads as a fresh game, and every shot shows the cannon arc.
import { CFG } from './config.js';
import { step, firePlayerCannon } from './world.js';
import { blankInput } from './input.js';

function runTicks(world, n, input) {
  for (let i = 0; i < n; i++) step(world, input, CFG.DT);
}

// Step the sim while holding one foe on its mark: the staged cannonball
// then lands exactly where it was aimed, so a "broadside landing" shot
// always shows a hit instead of depending on the foe's wander.
function runTicksPinned(world, n, foe, fx, fy) {
  for (let i = 0; i < n; i++) {
    step(world, blankInput(), CFG.DT);
    foe.x = fx;
    foe.y = fy;
  }
}

function sailToward(world, tx, ty, ticks) {
  const input = blankInput();
  input.up = true;
  for (let i = 0; i < ticks; i++) {
    const p = world.player;
    const want = Math.atan2(ty - p.y, tx - p.x);
    let diff = want - p.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    input.left = diff < -0.05;
    input.right = diff > 0.05;
    step(world, input, CFG.DT);
  }
}

// Loot drifting near the player: fills empty water, says "charted sea".
function dropLoot(world, spots) {
  for (const [dx, dy, kind] of spots) {
    const p = world.player;
    world.loot.push({ kind, amount: kind === 'gold' ? 40 : 3, x: p.x + dx, y: p.y + dy, bob: (dx * 7 + dy * 13) % 6 });
  }
}

export function stageShot(world, name) {
  world.phase = 'play';
  const p = world.player;
  if (name === 'cover') {
    // COVER: tight duel — foe1 close inside cannon range, foe2 whole in
    // frame, Tortuga + trade route in frame, arc + ball mid-flight.
    const isl = world.sea.islands[0];
    p.x = isl.x - isl.r - 320;
    p.y = isl.y + 60;
    p.heading = -Math.PI / 2.4;
    p.sail = 0.95;
    world.crew.rum = 9;
    world.crew.spice = 6;
    world.crew.wood = 7;
    world.crew.gold = 135;
    world.kills = 1;
    world.wave = 2;
    world.crew.assignment = 'guns';
    sailToward(world, p.x + 150, p.y - 200, 120);
    const foe = world.enemies[0];
    foe.x = p.x + 280;
    foe.y = p.y - 130;
    foe.heading = Math.PI * 0.75;
    const foe2 = world.enemies[1];
    foe2.x = p.x + 430;
    foe2.y = p.y - 300;
    foe2.heading = Math.PI * 0.6;
    dropLoot(world, [[120, 150, 'gold'], [-140, 190, 'rum']]);
    world.aim = { x: foe.x, y: foe.y };
    firePlayerCannon(world);
    runTicks(world, 26, blankInput()); // ball mid-flight, arc still drawn
    world.addMessage('Fire! Broadside away.');
  } else if (name === 'broadside') {
    // A broadside landing on a nearly-sunk galleon (46 HP -> 12 after the
    // hit: red HP bar, ship still afloat and readable, not buried in blast).
    p.heading = -Math.PI / 2;
    p.sail = 0.8;
    world.crew.gold = 135;
    world.kills = 1;
    world.wave = 2;
    world.crew.assignment = 'guns';
    const foe = world.enemies[0];
    foe.x = p.x + 250;
    foe.y = p.y - 120;
    foe.heading = Math.PI * 0.6;
    foe.hp = 46;
    sailToward(world, p.x + 120, p.y - 140, 90);
    world.aim = { x: foe.x, y: foe.y };
    firePlayerCannon(world);
    runTicksPinned(world, 52, foe, foe.x, foe.y); // ball lands: splash + blast
    runTicks(world, 26, blankInput()); // blast half-faded, galleon readable again
    world.reloadIn = 0; // staging: reloaded for the second ball
    world.aim = { x: foe.x + 40, y: foe.y + 20 };
    firePlayerCannon(world);
    runTicks(world, 16, blankInput()); // second ball in the air
  } else if (name === 'chart') {
    // Open-water exploration: islands, compass rose, dashed routes, sails
    // far off — now with the cannon arc drawn and loot in the water.
    p.heading = Math.PI * 0.15;
    p.sail = 1;
    world.crew.gold = 210;
    world.kills = 2;
    world.wave = 3;
    const isl = world.sea.islands[0];
    p.x = isl.x + isl.r + 260;
    p.y = isl.y + 120;
    const foe = world.enemies[0];
    foe.x = p.x + 560;
    foe.y = p.y - 260;
    const foe2 = world.enemies[1];
    foe2.x = p.x - 480;
    foe2.y = p.y + 300;
    sailToward(world, p.x + 500, p.y - 100, 300);
    p.y += 150; // drop the camera so the compass rose sits whole in frame
    dropLoot(world, [[-160, -120, 'gold'], [200, 140, 'spice']]);
    world.aim = { x: foe.x, y: foe.y }; // arc drawn, no shot fired
  } else if (name === 'crew') {
    // Crew panel focus: heavy hold, patched hull, gun crew, island close by.
    p.heading = -Math.PI / 2;
    p.sail = 0.5;
    p.hp = 72;
    world.crew.rum = 10;
    world.crew.spice = 8;
    world.crew.wood = 6;
    world.crew.gold = 240;
    world.kills = 2;
    world.wave = 3;
    world.crew.assignment = 'guns';
    const isl = world.sea.islands[0];
    p.x = isl.x + isl.r + 200;
    p.y = isl.y + 90;
    runTicks(world, 20, blankInput());
    p.y += 150; // drop the camera so the compass rose sits whole in frame
    // Foe placed after the nudge, relative to the final player position,
    // and lowered: the whole galleon (mast + HP bar) stays inside the frame.
    const foe = world.enemies[0];
    foe.x = Math.min(p.x + 300, CFG.WORLD_W - 60);
    foe.y = p.y - 200;
    foe.heading = Math.PI * 0.6;
    dropLoot(world, [[-180, 130, 'wood']]);
    world.addMessage('Carpenters patched the hull (+22).');
    world.aim = { x: foe.x, y: foe.y };
    runTicks(world, 40, blankInput());
  } else {
    runTicks(world, 120, blankInput());
  }
  world.frozen = true; // render loop draws this frame, sim does not advance
  return world;
}

// Autopilot: sail at the nearest enemy, keep the wind, fire in range.
// Reads state directly — exact, deterministic, no pixel reading.
export function autopilotInput(world) {
  const input = blankInput();
  const p = world.player;
  const foe = world.enemies.filter((e) => e.sinking === 0)
    .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  const tx = foe ? foe.x : p.x + 400;
  const ty = foe ? foe.y : p.y - 300;
  const want = Math.atan2(ty - p.y, tx - p.x);
  let diff = want - p.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  input.left = diff < -0.08;
  input.right = diff > 0.08;
  input.up = true;
  if (foe) {
    const d = Math.hypot(foe.x - p.x, foe.y - p.y);
    world.aim = { x: foe.x, y: foe.y };
    input.fire = d < CFG.CANNON_RANGE && world.reloadIn <= 0;
  }
  return input;
}
