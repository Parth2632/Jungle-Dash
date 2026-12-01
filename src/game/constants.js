// Logical canvas size (scaled to fit the window with CSS). Simulation runs at a fixed 60 Hz.
export const W = 1280;
export const H = 720;
export const FLOOR = 640;   // y of the jungle floor
export const CEIL = 78;     // y of the bottom of the ceiling pipe
export const STEP_MS = 1000 / 60;

export const GRAVITY = 0.55;
export const THRUST = 1.15;
export const MAX_VY = 10;

export const BASE_SPEED = 6.5;   // px per frame
export const MAX_SPEED = 19;
export const PX_PER_M = 24;      // distance shown in meters
export const PLAYER_X = 260;
export const MILESTONE = 350;    // meters per level (and per biome)
