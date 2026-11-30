// BLACKTIDE boot + fixed-timestep loop + input wiring.
// Sim and render stay separate: main only moves input into the sim and
// the sim's state into the renderer, 60 ticks a second, no exceptions.
import { CFG } from './config.js';
import { createWorld, step, snapshot, firePlayerCannon, applyPanelAction } from './world.js';
import { createInput, blankInput } from './input.js';
import { render, cameraFor, panelButtons } from './render.js';
import { stageShot, autopilotInput } from './shots.js';
import { createAudio } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '7') || 7;
const shotName = params.get('shot');
const autopilot = params.get('autopilot') === '1';

const canvas = document.getElementById('game');
canvas.width = CFG.VIEW_W;
canvas.height = CFG.VIEW_H;
const ctx = canvas.getContext('2d');

const audio = createAudio();
if (params.get('sound') === '1') audio.setEnabled(true);
const input = createInput(canvas);
let world = createWorld(seed);
world.audio = audio;

function startGame() {
  if (world.phase === 'title' || world.phase === 'over') {
    if (world.phase === 'over') {
      world = createWorld(seed);
      world.audio = audio;
    }
    world.phase = 'play';
    world.addMessage('Set sail! The wind is fair.');
    audio.unlock();
  }
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Enter' || e.code === 'Space') startGame();
  if (e.code === 'KeyR' && world.phase === 'over') startGame();
});

function screenToWorld(mx, my) {
  const cam = cameraFor(world);
  return { x: mx + cam.x, y: my + cam.y };
}

// One fixed tick: resolve clicks, run the sim, clear one-shot flags.
function tickOnce(inp) {
  if (input.mouse.clicked) {
    input.mouse.clicked = false;
    audio.unlock();
    const mx = input.mouse.x;
    const my = input.mouse.y;
    if (world.phase === 'title' || world.phase === 'over') {
      startGame();
      return;
    }
    if (world.phase === 'play') {
      const btn = panelButtons().find((b) => mx >= b.rect.x && mx <= b.rect.x + b.rect.w && my >= b.rect.y && my <= b.rect.y + b.rect.h);
      if (btn) {
        applyPanelAction(world, btn.id);
        return;
      }
      if (mx < CFG.SEA_W) {
        world.aim = screenToWorld(mx, my);
        inp.fire = true;
      }
    }
  }
  if (world.phase === 'play') {
    if (input.paused) {
      world.phase = 'pause';
    } else if (autopilot) {
      step(world, autopilotInput(world), CFG.DT);
    } else {
      // Live aim: the cannon arc follows the mouse over the sea.
      if (input.mouse.x < CFG.SEA_W) world.aim = screenToWorld(input.mouse.x, input.mouse.y);
      step(world, inp, CFG.DT);
    }
  } else if (world.phase === 'pause' && !input.paused) {
    world.phase = 'play';
  }
  inp.fire = false;
}

if (shotName) {
  stageShot(world, shotName);
} else if (autopilot) {
  world.phase = 'play';
}

let last = performance.now();
let acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (world.frozen) {
    render(ctx, world, input);
    return;
  }
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  acc += elapsed;
  let n = 0;
  while (acc >= CFG.DT && n < 5) {
    tickOnce(input);
    acc -= CFG.DT;
    n += 1;
  }
  if (n === 5) acc = 0;
  render(ctx, world, input);
}
requestAnimationFrame(frame);

// Hooks for recorders and smoke tests.
window.__game = {
  get world() { return world; },
  snapshot: () => snapshot(world),
  seed,
};
window.__stepOnce = () => { tickOnce(blankInput()); render(ctx, world, input); };
Object.defineProperty(window, '__captureDone', {
  get() { return world.phase === 'over' || !!world.frozen; },
});
