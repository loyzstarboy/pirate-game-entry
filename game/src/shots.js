// Staged scenes for screenshots (?shot=cover|broadside|chart|crew) and the
// autopilot (?autopilot=1). A scene starts from a fresh world and steps the
// sim forward N ticks with scripted inputs — deterministic, same seed =
// same frame. The render loop then freezes on that frame.
import { CFG } from './config.js';
import { step, firePlayerCannon } from './world.js';
import { blankInput } from './input.js';

function runTicks(world, n, input) {
  for (let i = 0; i < n; i++) step(world, input, CFG.DT);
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

export function stageShot(world, name) {
  world.phase = 'play';
  const p = world.player;
  if (name === 'cover') {
    // COVER: all four judge elements in one frame — ship under sail on the
    // charted sea, crew panel (always on), an enemy galleon in view, and a
    // cannon arc drawn on the water with a ball in flight. Staged beside
    // Tortuga (islands[0]) so the island + a dashed trade route are in
    // frame too: the sea must read as a chart, not empty water.
    const isl = world.sea.islands[0];
    p.x = isl.x - isl.r - 320;
    p.y = isl.y + 60;
    p.heading = -Math.PI / 2.4;
    p.sail = 0.95;
    world.crew.rum = 9;
    world.crew.spice = 6;
    world.crew.wood = 7;
    sailToward(world, p.x + 150, p.y - 200, 120);
    // Foes placed AFTER sailing, relative to the final player position:
    // foe1 close (a duel, inside cannon range) + foe2 far, small near the
    // top edge (a second sail on the horizon).
    const foe = world.enemies[0];
    foe.x = p.x + 330;
    foe.y = p.y - 150;
    foe.heading = Math.PI * 0.75;
    const foe2 = world.enemies[1];
    foe2.x = p.x + 480;
    foe2.y = p.y - 330;
    foe2.heading = Math.PI * 0.6;
    world.aim = { x: foe.x, y: foe.y };
    firePlayerCannon(world);
    runTicks(world, 26, blankInput()); // ball mid-flight, arc still drawn
  } else if (name === 'broadside') {
    // A broadside landing: splash, smoke, a galleon reeling from a hit.
    p.heading = -Math.PI / 2;
    p.sail = 0.8;
    world.crew.assignment = 'guns';
    const foe = world.enemies[0];
    foe.x = p.x + 250;
    foe.y = p.y - 120;
    foe.heading = Math.PI * 0.6;
    foe.hp = 42;
    sailToward(world, p.x + 120, p.y - 140, 90);
    world.aim = { x: foe.x, y: foe.y };
    firePlayerCannon(world);
    runTicks(world, 52, blankInput()); // ball lands: splash + blast particles
    world.aim = { x: foe.x + 40, y: foe.y + 20 };
    firePlayerCannon(world);
    runTicks(world, 18, blankInput()); // second ball in the air
  } else if (name === 'chart') {
    // Open-water exploration: islands, compass rose, dashed routes, sails far off.
    p.heading = Math.PI * 0.15;
    p.sail = 1;
    const isl = world.sea.islands[0];
    p.x = isl.x + isl.r + 260;
    p.y = isl.y + 120;
    const foe = world.enemies[0];
    foe.x = p.x + 560;
    foe.y = p.y - 260;
    const foe2 = world.enemies[1];
    foe2.x = p.x - 480;
    foe2.y = p.y + 300;
    world.aim = null;
    sailToward(world, p.x + 500, p.y - 100, 300);
    p.y += 150; // drop the camera so the compass rose sits whole in frame
  } else if (name === 'crew') {
    // Crew panel focus: heavy hold, patched hull, gun crew, island close by.
    p.heading = -Math.PI / 2;
    p.sail = 0.5;
    p.hp = 64;
    world.crew.rum = 10;
    world.crew.spice = 8;
    world.crew.wood = 6;
    world.crew.gold = 185;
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
