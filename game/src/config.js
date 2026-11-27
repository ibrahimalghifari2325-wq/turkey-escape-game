// Every tuning number and colour for Turkey Escape, in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on the
// screen size. Distance is measured in metres: 25 pixels of running is one metre.

export const FIELD = { width: 1280, height: 720, groundY: 600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Pixels of running that make one metre of escape distance. */
export const PX_PER_METRE = 25;

/** The whole escape: farmyard, then barn, then kitchen, then freedom. */
export const ESCAPE_METRES = 1200;
export const STAGES = [
  { name: 'FARMYARD', from: 0, to: 400 },
  { name: 'BARN', from: 400, to: 800 },
  { name: 'KITCHEN', from: 800, to: 1200 },
];

export const TURKEY = {
  /** Screen x where the turkey starts; it can run left and right from here. */
  x: 320,
  /** How far left and right the turkey can run, in screen pixels. */
  minX: 100,
  maxX: 900,
  /** Pixels per second the turkey runs left or right. */
  moveSpeed: 420,
  width: 64,
  height: 58,
  /** Pixels per second of running at the base speed; stages add a little. */
  runSpeed: 300,
  speedPerStage: 34,
  jumpVelocity: 1050,
  gravity: 2100,
  /** Dash: a burst of speed, paid for from the dash meter. */
  dashSpeed: 1.6,
  dashSeconds: 0.8,
  dashCost: 35,
  dashRefillPerSecond: 12,
  /** Seconds of flashing safety after a hit. */
  invulnerable: 1.6,
};

export const LIVES = 3;

/** The farmer behind you. The gap is in metres: clean running widens it, stumbles close it. */
export const FARMER = {
  startGap: 10,
  /** How fast the gap grows while you run cleanly, metres per second. */
  widenPerSecond: 0.25,
  /** How fast the farmer gains on you even while you run, metres per second. */
  passiveGain: 0.15,
  /** How much of the gap a hit costs, in metres. */
  hitCost: 2.5,
  /** How much of the gap a good hide buys back, in metres. */
  hideReward: 5,
  /** Below this gap the farmer is on your tail: warning, heartbeat, faster music. */
  closeGap: 3.5,
  /** Pixels on screen per metre of gap, for drawing the farmer behind the turkey. */
  pxPerMetre: 28,
};

export const HIDE = {
  /** Seconds the turkey can stay tucked in a haystack. */
  maxSeconds: 3,
  /** Seconds before the same haystack can hide you again. */
  cooldown: 8,
};

export const OBSTACLE = {
  /** Seconds between spawns at the start; it shrinks as the run goes on. */
  interval: 1.15,
  intervalScale: 0.96,
  minInterval: 0.7,
  /** How far ahead of the turkey, in pixels, things appear. */
  spawnX: 1420,
  /** The least space, in pixels, between two spawned obstacles: a jump must always fit. */
  minGap: 420,
};

export const CORN = {
  size: 22,
  points: 10,
  goldenPoints: 25,
  goldenDash: 25,
  interval: 1.6,
  intervalJitter: 0.9,
};

export const KNIFE = {
  width: 26,
  height: 44,
  fallSpeed: 520,
  fallSpeedPerStage: 40,
  /** Only in the kitchen: seconds between falling knives — slow enough that one falls at a time. */
  interval: 2.0,
  intervalScale: 0.97,
  minInterval: 1.2,
};

/** How many moving things can exist at once; the pools are allocated once, at boot. */
export const POOL_SIZE = 72;

export const PALETTE = {
  backdrop: '#241708',
  // Farmyard: warm morning.
  skyTop: '#ff9e4f',
  skyBottom: '#ffd98a',
  sun: '#fff3c4',
  hillFar: '#c98a4b',
  hillNear: '#a86a35',
  ground: '#7a4a22',
  dirt: '#8f5a2a',
  grass: '#7d9b3a',
  // Barn: dark wood.
  barnSkyTop: '#5a3a22',
  barnSkyBottom: '#8a5a30',
  barnWall: '#6b4226',
  barnBeam: '#4a2c17',
  barnGround: '#3d2716',
  // Kitchen: warm tiles and cream.
  kitchenSkyTop: '#eec184',
  kitchenSkyBottom: '#dda95c',
  kitchenWall: '#c39a5e',
  kitchenTileA: '#bd9257',
  kitchenTileB: '#a87c46',
  kitchenGround: '#96692f',
  // The turkey, the farmer and the things that hurt.
  turkeyBody: '#8a5230',
  turkeyDark: '#6b3d22',
  tail: ['#a0522d', '#d2691e', '#e8a33c'],
  turkeyHead: '#e8e0d0',
  beak: '#f2a93b',
  wattle: '#e5534b',
  farmerShirt: '#4a7ab5',
  farmerOveralls: '#2f4a6b',
  farmerHat: '#d9b380',
  farmerSkin: '#e8b98a',
  farmerBeard: '#f2ead8',
  pitchfork: '#8a8f96',
  oven: '#3a3a3a',
  ovenGlow: '#ff7a2a',
  knife: '#d7dce2',
  knifeHandle: '#7a4a26',
  rollingPin: '#c89a62',
  fence: '#a06a35',
  hay: '#e8c25a',
  hayDark: '#c9a13a',
  corn: '#f2c94c',
  goldenCorn: '#ffd700',
  mud: '#5a3a1a',
  pumpkin: '#e8722a',
  pumpkinStem: '#4a7a2a',
  crate: '#9a6a35',
  // Interface.
  panel: '#2a1c0e',
  panelEdge: '#e8a33c',
  text: '#fff6e0',
  muted: '#d9c49a',
  heart: '#e5534b',
  heartEmpty: '#5a4632',
  dash: '#7fd4ff',
  danger: '#ff5a3c',
  safe: '#7fd47a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'turkey-escape.best';
