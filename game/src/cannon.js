// Cannon: aiming, the drawn trajectory arc, flying balls, splashes.
// The arc is the promise of the shot — dashed, with a marked fall point —
// drawn on the water before you fire, so every shot is a decision.
import { CFG } from './config.js';

// Points along the lobbed arc from `from` to `to`, with a height profile
// (0 at both ends, 1 mid-flight) so the renderer can lift the ball.
export function arcPoints(from, to, steps = 26) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push({
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t,
      h: 4 * t * (1 - t), // lob height, 0..1
    });
  }
  return pts;
}

export function createBall(from, to, owner) {
  return {
    owner, // 'player' | 'enemy'
    fx: from.x, fy: from.y,
    tx: to.x, ty: to.y,
    t: 0,
    dur: CFG.CANNON_FLIGHT,
    done: false,
  };
}

export function ballPos(ball) {
  const t = Math.min(1, ball.t / ball.dur);
  return {
    x: ball.fx + (ball.tx - ball.fx) * t,
    y: ball.fy + (ball.ty - ball.fy) * t,
    h: 4 * t * (1 - t),
    t,
  };
}

// Advance balls; on landing, splash in open water or damage a ship.
// Mutates world (particles, messages, hull, loot) — the only place hits land.
export function stepBalls(world, dt) {
  const p = world.player;
  for (const b of world.balls) {
    if (b.done) continue;
    b.t += dt;
    if (b.t < b.dur) continue;
    b.done = true;
    const pos = { x: b.tx, y: b.ty };
    if (b.owner === 'player') {
      const hit = world.enemies.find((e) => e.sinking === 0 && Math.hypot(e.x - pos.x, e.y - pos.y) < e.radius + 26);
      if (hit) {
        hit.hp -= CFG.BALL_DAMAGE;
        hit.hitFlash = 0.25;
        world.addParticles(pos.x, pos.y, 'blast', 16);
        world.shake = Math.min(12, world.shake + 5);
        world.addMessage(hit.hp <= 0 ? 'Galleon sunk! Loot the wreck.' : 'Hit! Galleon hull cracking.');
        world.audio.boom();
        if (hit.hp <= 0) world.sinkEnemy(hit);
      } else {
        world.addParticles(pos.x, pos.y, 'splash', 10);
        world.audio.splash();
      }
    } else {
      if (Math.hypot(p.x - pos.x, p.y - pos.y) < p.radius + 26) {
        p.hp -= 14;
        p.hitFlash = 0.3;
        world.addParticles(pos.x, pos.y, 'blast', 14);
        world.shake = Math.min(12, world.shake + 6);
        world.addMessage('Hull hit! Return fire!');
        world.audio.boom();
      } else {
        world.addParticles(pos.x, pos.y, 'splash', 10);
        world.audio.splash();
      }
    }
  }
  world.balls = world.balls.filter((b) => !b.done);
}

export function spawnParticles(world, x, y, kind, n) {
  for (let i = 0; i < n; i++) {
    const a = world.rng() * Math.PI * 2;
    const sp = kind === 'blast' ? 60 + world.rng() * 140 : 30 + world.rng() * 70;
    world.particles.push({
      x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.5 + world.rng() * 0.5, max: 1,
      kind,
      size: kind === 'blast' ? 5 + world.rng() * 7 : 3 + world.rng() * 5,
    });
  }
}
