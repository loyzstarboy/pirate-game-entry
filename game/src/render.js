// Render: everything the eye sees — charted sea, ships, cannon arc,
// particles, HUD and the crew panel. Reads state, never mutates it.
// Camera follows the player; the panel is always on the right.
import { CFG } from './config.js';
import { arcPoints, ballPos } from './cannon.js';
import { cargoWeight, loadFactor } from './crew.js';
import { windLabel } from './wind.js';

const PAL = CFG.PAL;
const PANEL_X = CFG.SEA_W;
const PANEL_W = CFG.PANEL_W;

// Panel buttons: shared layout — render draws them, main hit-tests them.
export function panelButtons() {
  const x = PANEL_X + 16;
  const w = PANEL_W - 32;
  return [
    { id: 'toggle-crew', y: 322, h: 44, label: 'Crew: SAILS / GUNS', sub: 'tap to reassign the crew' },
    { id: 'repair', y: 374, h: 44, label: 'Repair hull  (−2 wood)', sub: 'carpenters patch +22 hull' },
    { id: 'load', y: 426, h: 44, label: 'Load nearby cargo', sub: 'haul a drifting barrel aboard' },
    { id: 'dump', y: 478, h: 44, label: 'Dump cargo  (−4)', sub: 'lighter hold = faster ship' },
  ].map((b) => ({ ...b, rect: { x, y: b.y, w, h: b.h } }));
}

export function cameraFor(world) {
  const p = world.player;
  const cx = Math.max(CFG.SEA_W / 2, Math.min(CFG.WORLD_W - CFG.SEA_W / 2, p.x));
  const cy = Math.max(CFG.VIEW_H / 2, Math.min(CFG.WORLD_H - CFG.VIEW_H / 2, p.y));
  return { x: cx - CFG.SEA_W / 2, y: cy - CFG.VIEW_H / 2 };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCompass(ctx, x, y, r, tick) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(232,213,164,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + tick * 0.0002;
    const len = i % 2 === 0 ? r : r * 0.55;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(232,213,164,0.75)';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -r - 6);
  ctx.restore();
}

function drawIsland(ctx, isl, tick) {
  ctx.save();
  ctx.translate(isl.x, isl.y);
  ctx.beginPath();
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const rr2 = isl.r * isl.bumps[i % isl.bumps.length];
    const px = Math.cos(a) * rr2;
    const py = Math.sin(a) * rr2 * 0.82;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = PAL.parchment;
  ctx.fill();
  ctx.strokeStyle = PAL.parchmentDark;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#7da05c';
  ctx.beginPath();
  ctx.ellipse(0, 0, isl.r * 0.55, isl.r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Palm trees.
  ctx.strokeStyle = '#3d5a2a';
  ctx.lineWidth = 2;
  for (let i = 0; i < isl.palms; i++) {
    const a = (i / isl.palms) * Math.PI * 2 + 0.7;
    const px = Math.cos(a) * isl.r * 0.4;
    const py = Math.sin(a) * isl.r * 0.3;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px, py - 12);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, py - 14, 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Island name in bright parchment with a dark outline: readable on the
  // dark sea even when the shot is shrunk to a contact sheet.
  ctx.font = 'bold italic 16px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(20,12,4,0.9)';
  ctx.strokeText(isl.name, 0, isl.r * 0.82 + 16);
  ctx.fillStyle = '#f5e9c8';
  ctx.fillText(isl.name, 0, isl.r * 0.82 + 16);
  ctx.restore();
}

function drawShip(ctx, s, tick) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.heading + Math.PI / 2); // hull points up at heading 0
  const sink = s.sinking > 0 ? Math.min(1, s.sinking / 2.5) : 0;
  ctx.globalAlpha = 1 - sink * 0.85;
  ctx.rotate(sink * 0.5);
  ctx.translate(0, sink * 26);
  const isPlayer = s.kind === 'player';
  const L = isPlayer ? 78 : 114; // hull length (big: must read at 768px cover scale)
  const W = isPlayer ? 25 : 40; // hull beam
  const sailCol = isPlayer ? PAL.crimson : PAL.blackSail;
  const sailLight = isPlayer ? PAL.crimsonLight : '#33333d';
  // Wake foam.
  ctx.fillStyle = 'rgba(217,242,236,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, L * 0.72, W * 0.75, 12 + Math.sin(tick * 0.1) * 3, 0, 0, Math.PI * 2);
  ctx.fill();
  // Hull: slim sloop vs broad galleon, with a stern castle on the galleon.
  ctx.fillStyle = isPlayer ? PAL.hullWood : PAL.hullDark;
  ctx.beginPath();
  ctx.moveTo(0, -L / 2);
  ctx.quadraticCurveTo(W, -L * 0.2, W * 0.8, L * 0.32);
  ctx.quadraticCurveTo(W * 0.6, L / 2, 0, L / 2);
  ctx.quadraticCurveTo(-W * 0.6, L / 2, -W * 0.8, L * 0.32);
  ctx.quadraticCurveTo(-W, -L * 0.2, 0, -L / 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PAL.gold;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (!isPlayer) {
    ctx.fillStyle = PAL.hullWood;
    ctx.fillRect(-W * 0.55, L * 0.22, W * 1.1, 12); // stern castle
    ctx.fillRect(-W * 0.4, -L * 0.42, W * 0.8, 8); // forecastle
  }
  // Masts + sails: crimson for the player, black for the galleon.
  const masts = isPlayer ? [-18, 15] : [-34, 0, 32];
  for (const my of masts) {
    const sw = isPlayer ? 19 : 25;
    const sh = isPlayer ? 32 : 37;
    ctx.fillStyle = sailLight;
    ctx.beginPath();
    ctx.moveTo(-sw, my - sh * 0.4);
    ctx.quadraticCurveTo(0, my - sh, sw, my - sh * 0.4);
    ctx.lineTo(sw * 0.85, my + sh * 0.5);
    ctx.quadraticCurveTo(0, my + sh * 0.15, -sw * 0.85, my + sh * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.strokeStyle = '#3a2410';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, my - sh - 4);
    ctx.lineTo(0, my + sh * 0.6);
    ctx.stroke();
  }
  // Jolly Roger on the galleon, crimson pennant on the sloop.
  ctx.fillStyle = isPlayer ? PAL.crimsonLight : '#111';
  ctx.beginPath();
  ctx.moveTo(0, -L / 2 - 16);
  ctx.lineTo(16, -L / 2 - 10);
  ctx.lineTo(0, -L / 2 - 4);
  ctx.closePath();
  ctx.fill();
  if (s.hitFlash > 0) {
    ctx.globalAlpha = Math.min(0.7, s.hitFlash * 2.4) * (1 - sink);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(0, 0, W, L / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1 - sink * 0.85;
  }
  ctx.restore();
  // Hull bar over enemies (bigger, higher: clears the bigger sails).
  if (!isPlayer && s.sinking === 0) {
    const w = 76;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(s.x - w / 2, s.y - 74, w, 8);
    ctx.fillStyle = s.hp / s.maxHp > 0.5 ? '#7dc383' : '#e4572e';
    ctx.fillRect(s.x - w / 2, s.y - 74, w * (s.hp / s.maxHp), 8);
  }
}

function drawArc(ctx, world, cam) {
  if (!world.aim || world.phase !== 'play') return;
  const p = world.player;
  const dx = world.aim.x - p.x;
  const dy = world.aim.y - p.y;
  const d = Math.hypot(dx, dy) || 1;
  const r = Math.min(d, CFG.CANNON_RANGE);
  const to = { x: p.x + (dx / d) * r, y: p.y + (dy / d) * r };
  const pts = arcPoints(p, to);
  ctx.save();
  ctx.strokeStyle = 'rgba(242,183,5,0.95)';
  ctx.lineWidth = 4; // thick: the arc must survive the 768px contact sheet
  ctx.setLineDash([14, 9]);
  ctx.beginPath();
  pts.forEach((pt, i) => {
    const lift = pt.h * 34; // the lob rises off the water toward the viewer
    const sx = pt.x; // ctx is already translated by -cam: world coords here
    const sy = pt.y - lift;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  // Fall point: ring + cross on the water.
  const fx = to.x;
  const fy = to.y;
  ctx.strokeStyle = PAL.gold;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(fx, fy, 18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(fx - 26, fy);
  ctx.lineTo(fx + 26, fy);
  ctx.moveTo(fx, fy - 26);
  ctx.lineTo(fx, fy + 26);
  ctx.stroke();
  ctx.fillStyle = PAL.gold;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(d > CFG.CANNON_RANGE ? 'MAX RANGE' : `${Math.round(d)} yd`, fx, fy - 30);
  ctx.restore();
}

function drawPanel(ctx, world) {
  const c = world.crew;
  const p = world.player;
  ctx.save();
  ctx.fillStyle = '#141210';
  ctx.fillRect(PANEL_X, 0, PANEL_W, CFG.VIEW_H);
  ctx.fillStyle = PAL.parchment;
  ctx.fillRect(PANEL_X + 8, 8, PANEL_W - 16, CFG.VIEW_H - 16);
  ctx.strokeStyle = PAL.gold;
  ctx.lineWidth = 2;
  ctx.strokeRect(PANEL_X + 8, 8, PANEL_W - 16, CFG.VIEW_H - 16);
  const x = PANEL_X + 24;
  ctx.fillStyle = PAL.ink;
  ctx.textAlign = 'left';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText('CREW & CARGO', x, 44);
  ctx.font = 'italic 13px Georgia, serif';
  ctx.fillStyle = '#6b5433';
  ctx.fillText('The Blacktide · sloop', x, 64);
  // Hull bar.
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = PAL.ink;
  ctx.fillText(`HULL  ${Math.max(0, Math.round(p.hp))} / ${p.maxHp}`, x, 96);
  ctx.fillStyle = '#3a2a16';
  ctx.fillRect(x, 104, PANEL_W - 48, 14);
  ctx.fillStyle = p.hp > 50 ? '#4e9b47' : p.hp > 25 ? PAL.gold : PAL.danger;
  ctx.fillRect(x, 104, (PANEL_W - 48) * Math.max(0, p.hp / p.maxHp), 14);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = PAL.ink;
  const rows = [
    ['Crew aboard', `${c.crew} / ${c.maxCrew}`],
    ['Assignment', c.assignment === 'guns' ? 'GUNS — fast reload' : 'SAILS — full speed'],
    ['Cannons', '6 × 12-pdr'],
    ['Sail set', `${Math.round(p.sail * 100)}%`],
    ['— Cargo —', ''],
    ['Rum', `${c.rum} casks`],
    ['Spice', `${c.spice} crates`],
    ['Wood', `${c.wood} planks`],
    ['GOLD (score)', `${c.gold}`],
    ['Hold weight', `${cargoWeight(c)} / 24 · ×${loadFactor(c).toFixed(2)}`],
  ];
  let y = 142;
  for (const [k, v] of rows) {
    ctx.font = k.startsWith('—') || k === 'GOLD (score)' ? 'bold 15px system-ui, sans-serif' : '15px system-ui, sans-serif';
    ctx.fillStyle = k === 'GOLD (score)' ? '#8a6d00' : PAL.ink;
    ctx.fillText(k, x, y);
    if (v) {
      ctx.textAlign = 'right';
      ctx.fillText(v, PANEL_X + PANEL_W - 24, y);
      ctx.textAlign = 'left';
    }
    y += 19;
  }
  // Buttons.
  for (const b of panelButtons()) {
    const r = b.rect;
    const active = b.id === 'toggle-crew' && c.assignment === 'guns';
    ctx.fillStyle = active ? PAL.crimson : PAL.ink;
    rr(ctx, r.x, r.y, r.w, r.h, 6);
    ctx.fill();
    ctx.fillStyle = '#f5e9c8';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.id === 'toggle-crew' ? `Crew: ${c.assignment === 'guns' ? 'GUNS ✓' : 'SAILS ✓'}` : b.label, r.x + r.w / 2, r.y + 19);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(245,233,200,0.75)';
    ctx.fillText(b.sub, r.x + r.w / 2, r.y + 35);
    ctx.textAlign = 'left';
  }
  ctx.font = 'italic 12px Georgia, serif';
  ctx.fillStyle = '#6b5433';
  ctx.fillText('A/D steer · W/S sails · mouse aims', x, 546);
  ctx.fillText('click fires · P pause · R restart', x, 564);
  ctx.fillText('Heavy hold slows the ship.', x, 582);
  ctx.fillText('Guns reload fast, sails go slow.', x, 600);
  ctx.restore();
}

export function render(ctx, world, input) {
  const tick = world.tick;
  const cam = cameraFor(world);
  const shx = world.shake ? (Math.sin(tick * 1.7) * world.shake) : 0;
  const shy = world.shake ? (Math.cos(tick * 2.3) * world.shake) : 0;
  ctx.save();
  ctx.translate(shx, shy);
  // Sea: deep teal with a faint chart grid.
  ctx.fillStyle = PAL.seaDeep;
  ctx.fillRect(-20, -20, CFG.SEA_W + 40, CFG.VIEW_H + 40);
  ctx.strokeStyle = 'rgba(232,213,164,0.12)';
  ctx.lineWidth = 1;
  const gs = 160;
  for (let gx = -((cam.x % gs) + gs) % gs; gx < CFG.SEA_W; gx += gs) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, CFG.VIEW_H);
    ctx.stroke();
  }
  for (let gy = -((cam.y % gs) + gs) % gs; gy < CFG.VIEW_H; gy += gs) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(CFG.SEA_W, gy);
    ctx.stroke();
  }
  // Swell: soft moving bands of lighter teal.
  ctx.strokeStyle = 'rgba(23,112,138,0.5)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 9; i++) {
    const wy = ((i * 173 + tick * 0.35) % (CFG.VIEW_H + 120)) - 60;
    ctx.beginPath();
    for (let sx = 0; sx <= CFG.SEA_W; sx += 40) {
      const yy = wy + Math.sin(sx * 0.02 + i * 1.3 + tick * 0.02) * 7;
      if (sx === 0) ctx.moveTo(sx, yy);
      else ctx.lineTo(sx, yy);
    }
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  // Dashed trade routes.
  ctx.strokeStyle = 'rgba(232,213,164,0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 10]);
  for (const r of world.sea.routes) {
    ctx.beginPath();
    ctx.moveTo(r.ax, r.ay);
    ctx.lineTo(r.bx, r.by);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const cp of world.sea.compasses) drawCompass(ctx, cp.x, cp.y, 90, tick);
  // "Here be krakens" marks.
  ctx.fillStyle = 'rgba(232,213,164,0.8)';
  ctx.font = 'italic 15px Georgia, serif';
  ctx.textAlign = 'center';
  for (const k of world.sea.krakens) {
    ctx.fillText('~ Here be krakens ~', k.x, k.y);
    ctx.beginPath();
    ctx.arc(k.x, k.y + 14, 10 * k.s, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(232,213,164,0.6)';
    ctx.stroke();
  }
  for (const isl of world.sea.islands) drawIsland(ctx, isl, tick);
  // Reefs: jagged dark rocks with foam.
  for (const rf of world.sea.reefs) {
    ctx.fillStyle = '#274b57';
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const rr2 = rf.r * (0.7 + ((i * 37) % 10) / 22);
      const px = rf.x + Math.cos(a) * rr2;
      const py = rf.y + Math.sin(a) * rr2;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(217,242,236,0.6)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // Drifting loot barrels.
  for (const l of world.loot) {
    const bob = Math.sin(tick * 0.05 + l.bob) * 3;
    ctx.fillStyle = l.kind === 'gold' ? PAL.gold : '#8a5a2b';
    ctx.beginPath();
    ctx.arc(l.x, l.y + bob, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = PAL.ink;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(l.kind === 'gold' ? '$' : l.kind[0].toUpperCase(), l.x, l.y + bob + 4);
  }
  // Ships, balls, particles.
  for (const e of world.enemies) drawShip(ctx, e, tick);
  drawShip(ctx, world.player, tick);
  drawArc(ctx, world, cam);
  for (const b of world.balls) {
    const pos = ballPos(b);
    const sx = pos.x;
    const sy = pos.y - pos.h * 34;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(sx, sy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(242,183,5,0.8)';
    ctx.beginPath();
    ctx.arc(sx, sy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const pt of world.particles) {
    const a = Math.max(0, pt.life);
    if (pt.kind === 'splash') {
      ctx.fillStyle = `rgba(217,242,236,${a})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (1.6 - a * 0.6), 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.kind === 'blast') {
      ctx.fillStyle = `rgba(228,87,46,${a})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(200,200,200,${a * 0.7})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  // ---- HUD (screen space) ----
  ctx.fillStyle = 'rgba(10,20,24,0.72)';
  rr(ctx, 12, 12, 330, 92, 8);
  ctx.fill();
  ctx.fillStyle = PAL.gold;
  ctx.font = 'bold 22px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(`⚓  ${world.crew.gold} gold`, 26, 42);
  ctx.fillStyle = '#f5e9c8';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(`Wave ${world.wave}  ·  ${world.kills} galleons sunk`, 26, 66);
  ctx.fillText(`Sail ${Math.round(world.player.sail * 100)}%  ·  ${Math.round(Math.abs(world.player.speed))} kn`, 26, 88);
  // Wind dial, top-left under the score box.
  ctx.fillStyle = 'rgba(10,20,24,0.72)';
  rr(ctx, 12, 114, 330, 56, 8);
  ctx.fill();
  ctx.save();
  ctx.translate(44, 142);
  ctx.strokeStyle = PAL.parchment;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(world.wind.angle);
  ctx.strokeStyle = PAL.gold;
  ctx.beginPath();
  ctx.moveTo(-10, 0);
  ctx.lineTo(12, 0);
  ctx.lineTo(6, -5);
  ctx.moveTo(12, 0);
  ctx.lineTo(6, 5);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#f5e9c8';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(windLabel(world.wind), 70, 138);
  ctx.fillText(world.reloadIn > 0 ? `Cannons reloading… ${world.reloadIn.toFixed(1)}s` : 'Cannons ready — click to fire', 70, 160);
  // Messages, bottom-left of the sea area.
  ctx.font = 'italic 15px Georgia, serif';
  let my = CFG.VIEW_H - 18;
  for (let i = world.messages.length - 1; i >= 0; i--) {
    const m = world.messages[i];
    if (world.tick - m.tick > 60 * 5) continue;
    ctx.fillStyle = 'rgba(10,20,24,0.7)';
    const w = ctx.measureText(m.text).width + 18;
    rr(ctx, 12, my - 17, w, 22, 5);
    ctx.fill();
    ctx.fillStyle = '#f5e9c8';
    ctx.fillText(m.text, 21, my);
    my -= 28;
  }
  drawPanel(ctx, world);
  ctx.restore();
  // ---- Overlays ----
  if (world.phase === 'title') {
    ctx.fillStyle = 'rgba(6,18,24,0.82)';
    ctx.fillRect(0, 0, CFG.VIEW_W, CFG.VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = PAL.gold;
    ctx.font = 'bold 72px Georgia, serif';
    ctx.fillText('BLACKTIDE', CFG.VIEW_W / 2, 250);
    ctx.fillStyle = PAL.parchment;
    ctx.font = 'italic 26px Georgia, serif';
    ctx.fillText('A pirate game on a charted sea', CFG.VIEW_W / 2, 300);
    ctx.fillStyle = '#f5e9c8';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Sail with the wind. Mind your cargo. Sink the black-sailed galleons.', CFG.VIEW_W / 2, 360);
    ctx.fillText('A / D steer   ·   W / S set the sails   ·   Mouse aims the cannon, click fires', CFG.VIEW_W / 2, 392);
    ctx.fillText('Work the crew panel on the right — guns reload fast, sails go slow.', CFG.VIEW_W / 2, 420);
    ctx.fillStyle = PAL.gold;
    ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText('— Click or press Enter to set sail —', CFG.VIEW_W / 2, 490);
    ctx.font = 'italic 15px Georgia, serif';
    ctx.fillStyle = 'rgba(245,233,200,0.7)';
    ctx.fillText('Gold is the score. Hull at zero and the Blacktide goes down.', CFG.VIEW_W / 2, 530);
  } else if (world.phase === 'pause') {
    ctx.fillStyle = 'rgba(6,18,24,0.7)';
    ctx.fillRect(0, 0, CFG.VIEW_W, CFG.VIEW_H);
    ctx.fillStyle = PAL.parchment;
    ctx.font = 'bold 48px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('BECALMED — PAUSED', CFG.VIEW_W / 2, 380);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Press P to sail on', CFG.VIEW_W / 2, 420);
  } else if (world.phase === 'over') {
    ctx.fillStyle = 'rgba(20,4,4,0.82)';
    ctx.fillRect(0, 0, CFG.VIEW_W, CFG.VIEW_H);
    ctx.fillStyle = PAL.gold;
    ctx.font = 'bold 54px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE BLACKTIDE GOES DOWN', CFG.VIEW_W / 2, 340);
    ctx.fillStyle = '#f5e9c8';
    ctx.font = '22px Georgia, serif';
    ctx.fillText(`Final plunder: ${world.crew.gold} gold  ·  ${world.kills} galleons sunk  ·  Wave ${world.wave}`, CFG.VIEW_W / 2, 400);
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Press R to sail again', CFG.VIEW_W / 2, 460);
  }
}
