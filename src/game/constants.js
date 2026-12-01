// Logical canvas size (scaled to fit the window with CSS). Simulation runs at a fixed 60 Hz.
// The height is fixed; the width stretches to match the screen's shape (16:9 up to about 2.4:1)
// so wide phone screens are filled edge to edge instead of showing bars at the sides.
export function pickWidth() {
  try {
    let aspect;
    if (window.matchMedia('(pointer: coarse)').matches) {
      // phones/tablets: use the screen itself, the same in either orientation and in fullscreen
      const { width, height } = window.screen;
      aspect = Math.max(width, height) / Math.min(width, height);
    } else {
      aspect = window.innerWidth / window.innerHeight;
    }
    const w = Math.min(1720, Math.max(1280, 720 * aspect));
    return Math.round(w / 2) * 2;
  } catch {
    return 1280;
  }
}
export const W = pickWidth();
export const H = 720;
export const FLOOR = 640;   // y of the jungle floor
export const CEIL = 78;     // y of the bottom of the ceiling pipe
export const STEP_MS = 1000 / 60;

export const GRAVITY = 0.5;
export const THRUST = 1.12;
export const MAX_VY = 10;

export const BASE_SPEED = 6.5;   // px per frame
export const MAX_SPEED = 19;
export const PX_PER_M = 24;      // distance shown in meters
export const PLAYER_X = 260;
export const MILESTONE = 350;    // meters per level (and per biome)
