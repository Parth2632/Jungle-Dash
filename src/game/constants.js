// Logical canvas size (scaled to fit the window with CSS). Simulation runs at a fixed 60 Hz.
// The height is fixed; the width follows the shape of the visible window (16:9 up to about
// 2.6:1), so wide laptop windows and phone screens are filled edge to edge. It is re-picked
// whenever the window changes shape (address bar, fullscreen, rotating, resizing); every
// module reads the live value of W.
export function pickWidth() {
  try {
    const vv = window.visualViewport;
    const w = vv ? vv.width : window.innerWidth;
    const h = vv ? vv.height : window.innerHeight;
    const aspect = w / h;
    if (!Number.isFinite(aspect) || aspect <= 0) return 1280; // hidden or not laid out yet
    const px = Math.min(1880, Math.max(1280, 720 * aspect));
    return Math.round(px / 2) * 2;
  } catch {
    return 1280;
  }
}
// eslint-disable-next-line import/no-mutable-exports
export let W = pickWidth();
export function setWidth(w) { W = w; }
export const H = 720;
// The view is zoomed in slightly around the middle of the play area, so the monkey, bananas
// and hazards look bigger. 1 = no zoom. The edges of the 720-high world are trimmed a little.
export const ZOOM = 1.2;
// Left and right edges of what's actually on screen, in world coordinates.
export const viewLeft = () => W / 2 - W / (2 * ZOOM);
export const viewRight = () => W / 2 + W / (2 * ZOOM);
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
