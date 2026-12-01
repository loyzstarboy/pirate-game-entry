// BLACKTIDE — pirate chart game: shared constants and palette.
// One job: every number the sim and the renderer agree on lives here.
export const CFG = {
  VIEW_W: 1280,
  VIEW_H: 800,
  PANEL_W: 280,
  SEA_W: 1000, // world view width (view minus crew panel)
  WORLD_W: 4600,
  WORLD_H: 3400,
  DT: 1 / 60,
  PLAYER_TURN: 1.9, // rad per second at full rudder
  PLAYER_BASE_SPEED: 150, // px per second, full sail, fair wind
  PLAYER_ACCEL: 90,
  ENEMY_BASE_SPEED: 108,
  CANNON_RANGE: 430,
  CANNON_FLIGHT: 0.85, // seconds a ball spends in the air
  CANNON_COOLDOWN_SAILS: 2.6,
  CANNON_COOLDOWN_GUNS: 1.5,
  BALL_DAMAGE: 34,
  ENEMY_HP: 100,
  PLAYER_MAX_HULL: 100,
  WAVE_GAP_TICKS: 60 * 14,
  // Parchment-chart palette: deep teal sea, parchment map, gold, crimson vs black sails.
  PAL: {
    seaDeep: '#124f60', // lifted again (was #0d4553): black sails on a dark sea
    // read as dark-on-dark at 768px — the sea must be light enough for
    // the galleon's silhouette to separate from it (criterion 4).
    sea: '#14617a',
    seaLight: '#1b7d99',
    parchment: '#e8d5a4',
    parchmentDark: '#c9ad72',
    ink: '#2b1d0e',
    gold: '#f2b705',
    goldDim: '#b98a1d',
    crimson: '#a31621',
    crimsonLight: '#d62839',
    blackSail: '#1c1c22',
    hullWood: '#6b4423',
    hullDark: '#4a2c14',
    foam: '#d9f2ec',
    danger: '#e4572e',
  },
};
