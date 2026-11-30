// Crew & cargo: the panel model. Every number here changes how the ship
// sails or shoots — the panel is a control room, not decoration.
//   - Full cargo slows the hull (load factor).
//   - Crew on guns reloads faster but sails slower; crew on sails is the reverse.
//   - Wood repairs the hull, at the cost of cargo space.
import { CFG } from './config.js';

export function createCrew() {
  return {
    crew: 14,
    maxCrew: 18,
    rum: 6,
    spice: 4,
    wood: 8,
    gold: 0,
    assignment: 'sails', // 'sails' | 'guns'
  };
}

export function cargoWeight(crew) {
  return crew.rum + crew.spice + crew.wood;
}

// 1.0 empty, down to ~0.62 fully laden.
export function loadFactor(crew) {
  return Math.max(0.62, 1 - cargoWeight(crew) * 0.022);
}

// Sail crew: full sail speed. Gun crew: sails at 82%, reload much faster.
export function sailFactor(crew) {
  return crew.assignment === 'guns' ? 0.82 : 1;
}

export function reloadSeconds(crew) {
  return crew.assignment === 'guns' ? CFG.CANNON_COOLDOWN_GUNS : CFG.CANNON_COOLDOWN_SAILS;
}

export function canRepair(crew, player) {
  return crew.wood >= 2 && player.hp < player.maxHp;
}

// Repair: 2 wood -> +22 hull. Returns a message for the log.
export function repairHull(crew, player) {
  if (player.hp >= player.maxHp) return 'Hull already sound.';
  if (crew.wood < 2) return 'Need 2 wood to repair!';
  crew.wood -= 2;
  player.hp = Math.min(player.maxHp, player.hp + 22);
  return 'Carpenters patched the hull (+22).';
}

// Load cargo from a drifting loot barrel: +cargo, capped by hold size.
export function loadCargo(crew, loot) {
  const cap = 24;
  const room = cap - cargoWeight(crew);
  if (room <= 0) return 'Hold is full — dump cargo first.';
  const take = Math.min(room, loot.amount);
  crew[loot.kind === 'gold' ? 'gold' : loot.kind] += take;
  return `Loaded ${take} ${loot.kind}.`;
}

export function dumpCargo(crew) {
  if (cargoWeight(crew) <= 0) return 'Hold is empty.';
  const dumped = Math.min(4, cargoWeight(crew));
  // Dump the heaviest non-gold cargo first.
  if (crew.wood >= dumped) crew.wood -= dumped;
  else if (crew.rum >= dumped) crew.rum -= dumped;
  else crew.spice = Math.max(0, crew.spice - dumped);
  return `Dumped ${dumped} cargo — ship rides lighter.`;
}

export function toggleAssignment(crew) {
  crew.assignment = crew.assignment === 'sails' ? 'guns' : 'sails';
  return crew.assignment === 'guns'
    ? 'Crew to the guns! Reload faster, sails slower.'
    : 'Crew to the sails! Full speed ahead.';
}
