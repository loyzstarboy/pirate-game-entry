// Keyboard + mouse input. One job: turn DOM events into a plain input
// state the sim reads. No game logic here.
export function createInput(canvas) {
  const input = {
    left: false,
    right: false,
    up: false,
    down: false,
    mouse: { x: 0, y: 0, down: false, clicked: false },
    fire: false, // consumed by the sim each tick
    panelAction: null, // consumed by main.js each frame
    paused: false,
  };
  const keys = {};
  function updateKeys() {
    input.left = !!(keys.ArrowLeft || keys.KeyA);
    input.right = !!(keys.ArrowRight || keys.KeyD);
    input.up = !!(keys.ArrowUp || keys.KeyW);
    input.down = !!(keys.ArrowDown || keys.KeyS);
  }
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    keys[e.code] = true;
    updateKeys();
    if (e.code === 'KeyP' || e.code === 'Escape') input.paused = !input.paused;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    updateKeys();
  });
  function pos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
  }
  canvas.addEventListener('mousemove', (e) => {
    const p = pos(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = pos(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    input.mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => {
    input.mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return input;
}

// A synthetic input for staged shots and the autopilot: same shape as live input.
export function blankInput() {
  return {
    left: false, right: false, up: false, down: false,
    mouse: { x: 0, y: 0, down: false, clicked: false },
    fire: false, panelAction: null, paused: false,
  };
}
