// Small pre-rendered sprites. Building a radial gradient every frame for every banana,
// hazard, firefly and fog puff is one of the most expensive things a 2D canvas can do,
// so each glow is painted once into an offscreen canvas and then just stamped with drawImage.

const cache = new Map();

// A soft round glow: `rgb` like '255,60,40', alpha `a` at the inner radius fading to 0 at the edge.
// `inner` is where the fade starts, as a fraction of the radius.
export function glow(rgb, a, inner = 0) {
  const key = `${rgb}|${a}|${inner}`;
  let c = cache.get(key);
  if (!c) {
    const R = 64;
    c = document.createElement('canvas');
    c.width = R * 2;
    c.height = R * 2;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(R, R, R * inner, R, R, R);
    gr.addColorStop(0, `rgba(${rgb},${a})`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, R * 2, R * 2);
    cache.set(key, c);
  }
  return c;
}

// Stamp a glow sprite centred on (x, y) with radius r.
export function drawGlow(g, sprite, x, y, r) {
  g.drawImage(sprite, x - r, y - r, r * 2, r * 2);
}

// Render something once into an offscreen canvas of size w x h, with (ox, oy) as the origin.
export function bake(w, h, ox, oy, paint, scale = 2) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * scale);
  c.height = Math.ceil(h * scale);
  const g = c.getContext('2d');
  g.scale(scale, scale);
  g.translate(ox, oy);
  paint(g);
  c.ox = ox;
  c.oy = oy;
  c.w = w;
  c.h = h;
  return c;
}

// Draw a baked sprite with its origin at the current transform's (0, 0).
export function stamp(g, sprite) {
  g.drawImage(sprite, -sprite.ox, -sprite.oy, sprite.w, sprite.h);
}
