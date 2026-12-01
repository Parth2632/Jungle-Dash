import { glow, drawGlow } from './sprites';
import { W, H, FLOOR, CEIL } from './constants';

const OUT = '#1a1f17';

// A canvas that also works inside a Web Worker (where there is no document).
function makeCanvas(w, h) {
  if (typeof document === 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// ---------------------------------------------------------------------------
// Biomes: each level the run moves into a new zone with its own time of day,
// climate, plants and weather. They cycle after the last one.
// ---------------------------------------------------------------------------
export const BIOMES = [
  {
    id: 'dawn', calm: 0.3, haze: 'rgba(246,226,214,0.42)', name: 'Misty Dawn', weather: 'motes',
    sky: ['#7ab8d9', '#f5b9a8', '#ffe3b0'],
    orb: { kind: 'sun', x: 300, y: 470, r: 58, col: '#fff2c0', glow: 'rgba(255,190,170,0.75)' },
    rays: 'rgba(255,235,200,0.2)',
    clouds: { col: '#fff4ee', alpha: 0.6, n: 7, y: [150, 360] },
    far: { kind: 'volcano', ridge: '#a9cdb5', hill: '#86bfa0', peak: '#6fa98c', sil: '#5e9c7e' },
    trees: { style: 'round', darks: ['#2e8a50', '#2a8566', '#3a9a4b'], lights: ['#4fb86a', '#45b388', '#62c25a'], trunk: '#7a5232', trunkDark: '#5e3d22', fruit: '#ff7a59', vine: '#2f7f3e' },
    fern: ['#237a3c', '#2e9e54'],
    ground: { dirt: '#6e4a2c', dirtDark: '#5c3c22', grass: '#43b04a', grassLight: '#79d468', deco: 'flowers' },
    canopy: ['#1c6e38', '#2a8d4c', '#45ad5a'],
  },
  {
    id: 'noon', calm: 0.4, haze: 'rgba(255,232,190,0.42)', name: 'Blazing Afternoon', weather: 'pollen',
    sky: ['#e9962e', '#ffcf6e', '#fff1c4'],
    orb: { kind: 'sun', x: 960, y: 170, r: 70, col: '#fff8dc', glow: 'rgba(255,200,90,0.8)' },
    rays: 'rgba(255,245,200,0.16)',
    clouds: { col: '#fff7e0', alpha: 0.45, n: 3, y: [110, 220] },
    far: { kind: 'mesa', ridge: '#e6b87c', hill: '#cfa266', peak: '#b98552', sil: '#8f6a3a' },
    trees: { style: 'palm', darks: ['#5f9b2e', '#6aa232'], lights: ['#86c03e', '#9bcc4a'], trunk: '#a5783e', trunkDark: '#7c5528', fruit: '#6b4024', vine: '#6a8a2a' },
    fern: ['#6a8a2a', '#8fae3a'],
    ground: { dirt: '#a3703a', dirtDark: '#8a5c2c', grass: '#9cbf3a', grassLight: '#cfe06a', deco: 'rocks' },
    canopy: ['#4f7f24', '#6a9a2e', '#8fbd44'],
  },
  {
    id: 'monsoon', calm: 0.06, haze: 'rgba(70,84,96,0.4)', name: 'Monsoon Storm', weather: 'rain',
    sky: ['#2e3a4a', '#4f6170', '#7d8d8e'],
    orb: null,
    rays: null,
    clouds: { col: '#3e4b58', alpha: 0.95, n: 9, y: [100, 230], heavy: true },
    far: { kind: 'hills', ridge: '#4d6a63', hill: '#3e5d55', peak: '#35524a', sil: '#2c463f' },
    trees: { style: 'round', darks: ['#1d5a3a', '#1f5e48', '#245f32'], lights: ['#2f7a4c', '#2c7a5e', '#3a7d40'], trunk: '#4f3a28', trunkDark: '#3a2a1c', fruit: null, vine: '#1f5a32' },
    fern: ['#174c2c', '#226a3c'],
    ground: { dirt: '#4a3626', dirtDark: '#3a2a1c', grass: '#2f7d3e', grassLight: '#4c9a50', deco: 'puddles' },
    canopy: ['#123f26', '#1b5634', '#2a6e40'],
  },
  {
    id: 'night', calm: 0, haze: 'rgba(10,16,38,0.42)', name: 'Firefly Night', weather: 'fireflies',
    sky: ['#0b1030', '#1b2350', '#2c3a5a'],
    orb: { kind: 'moon', x: 980, y: 170, r: 46, col: '#f4f1d8', glow: 'rgba(170,200,255,0.35)' },
    rays: null,
    stars: true,
    clouds: { col: '#3a4a70', alpha: 0.5, n: 4, y: [120, 260] },
    far: { kind: 'volcano', ridge: '#1f3048', hill: '#1a2c3a', peak: '#162636', sil: '#132230', noWater: true },
    trees: { style: 'round', darks: ['#123a33', '#11352d', '#16402e'], lights: ['#1d5246', '#1b4d40', '#245a3e'], trunk: '#2e2620', trunkDark: '#1f1914', fruit: '#7cf0ff', vine: '#123a2a' },
    fern: ['#0f3024', '#174034'],
    ground: { dirt: '#2a2018', dirtDark: '#1f1812', grass: '#1d4a34', grassLight: '#2e6a48', deco: 'glowshrooms' },
    canopy: ['#0b2a1e', '#123828', '#1c4a34'],
  },
  {
    id: 'cloud', calm: 0.36, haze: 'rgba(222,232,238,0.45)', name: 'Cold Cloud Forest', weather: 'fog',
    sky: ['#9fb8c8', '#c7d6dc', '#e8eef0'],
    orb: { kind: 'sun', x: 820, y: 200, r: 50, col: '#fbfdff', glow: 'rgba(255,255,255,0.6)' },
    rays: null,
    clouds: { col: '#ffffff', alpha: 0.7, n: 8, y: [200, 420] },
    far: { kind: 'peaks', ridge: '#a9bcc6', hill: '#8aa2ae', peak: '#738e9a', sil: '#5f7a86' },
    trees: { style: 'treefern', darks: ['#3f7a62', '#3a7468'], lights: ['#5f9c80', '#5a9688'], trunk: '#5a4a3e', trunkDark: '#44382e', fruit: null, vine: '#7fae6a' },
    fern: ['#3a6e58', '#5a9078'],
    ground: { dirt: '#5a4a3e', dirtDark: '#4a3c32', grass: '#5f9a72', grassLight: '#8cc09a', deco: 'moss' },
    canopy: ['#2f5e4e', '#3f7462', '#5a907a'],
  },
];

// Draws a W-wide strip. With `seed`, the strip is drawn three times (shifted by -W, 0, +W)
// with the same random sequence, so anything crossing an edge continues on the other side
// and the layer tiles seamlessly while scrolling.
function layer(draw, seed = null) {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  if (seed === null) { draw(g); return c; }
  const paint = (pg) => {
    for (const dx of [-W, 0, W]) {
      let sd = seed;
      const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      pg.save();
      pg.translate(dx, 0);
      draw(pg, rnd);
      pg.restore();
    }
  };
  paint(g);
  const [y0, h] = usedRows(paint);
  if (h <= 0 || h >= H) { c.rows = [0, h <= 0 ? 0 : H]; c.y0 = 0; return c; }
  // Keep only the rows that hold anything. Most layers are mostly empty, so this cuts the
  // memory (and the GPU upload when a new biome first appears) to a fraction.
  const t = makeCanvas(W, h);
  t.getContext('2d').drawImage(c, 0, y0, W, h, 0, 0, W, h);
  c.width = 0; // free the full-size canvas right away
  t.rows = [y0, h];
  t.y0 = y0;
  return t;
}

// The rows of a layer that actually contain anything (most of each layer is transparent).
// Drawing only those rows saves a lot of GPU fill on phones. Found by painting the layer again
// at a tiny size on a CPU canvas and reading that, so the GPU never has to stop and wait.
const PROBE_X = 1 / 10;
const PROBE_Y = 1 / 4;
let probe = null;
function usedRows(paint) {
  try {
    const PW = Math.ceil(W * PROBE_X);
    const PH = Math.ceil(H * PROBE_Y);
    if (!probe) probe = makeCanvas(1, 1);
    probe.width = PW; // also resets the transform and clears it
    probe.height = PH;
    const pg = probe.getContext('2d', { willReadFrequently: true });
    pg.scale(PROBE_X, PROBE_Y);
    paint(pg);
    const a = pg.getImageData(0, 0, PW, PH).data;
    let top = PH;
    let bottom = -1;
    for (let y = 0; y < PH; y++) {
      const row = y * PW * 4;
      for (let x = 3; x < PW * 4; x += 4) {
        if (a[row + x] !== 0) { if (y < top) top = y; bottom = y; break; }
      }
    }
    if (bottom < top) return [0, 0];
    const y0 = Math.max(0, Math.floor((top - 1) / PROBE_Y));
    const y1 = Math.min(H, Math.ceil((bottom + 2) / PROBE_Y));
    return [y0, y1 - y0];
  } catch {
    return [0, H];
  }
}

function blob(g, x, y, r, col) {
  g.fillStyle = col;
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
}

function canopy(g, x, y, s, dark, light, fruit, rnd) {
  const puffs = [[0, 0, 1], [-0.8, 0.25, 0.75], [0.8, 0.2, 0.8], [-0.4, -0.45, 0.7], [0.45, -0.45, 0.72], [0, 0.45, 0.7]];
  g.fillStyle = OUT;
  for (const [dx, dy, r] of puffs) { g.beginPath(); g.arc(x + dx * s, y + dy * s, r * s + 3, 0, Math.PI * 2); g.fill(); }
  for (const [dx, dy, r] of puffs) blob(g, x + dx * s, y + dy * s, r * s, dark);
  for (const [dx, dy, r] of puffs) blob(g, x + dx * s - r * s * 0.18, y + dy * s - r * s * 0.22, r * s * 0.72, light);
  if (fruit && rnd() < 0.5) {
    for (let i = 0; i < 3; i++) blob(g, x + (rnd() - 0.5) * s * 1.4, y + (rnd() - 0.2) * s * 0.8, 5, fruit);
  }
}

function palmTree(g, x, h, b, rnd) {
  const top = FLOOR - h;
  const lean = (rnd() - 0.5) * 60;
  const trunk = () => { g.beginPath(); g.moveTo(x - 9, FLOOR); g.quadraticCurveTo(x + lean * 0.3, FLOOR - h * 0.5, x + lean, top); g.lineTo(x + lean + 8, top); g.quadraticCurveTo(x + lean * 0.3 + 10, FLOOR - h * 0.5, x + 9, FLOOR); g.closePath(); };
  trunk(); g.fillStyle = b.trees.trunk; g.fill(); g.strokeStyle = OUT; g.lineWidth = 3; g.stroke();
  g.strokeStyle = b.trees.trunkDark; g.lineWidth = 2;
  for (let k = 0.1; k < 1; k += 0.09) {
    const yy = FLOOR - h * k;
    const xx = x + lean * k * k + 2;
    g.beginPath(); g.moveTo(xx - 7, yy); g.lineTo(xx + 7, yy - 3); g.stroke();
  }
  const tx = x + lean + 4;
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI + (i / 6) * Math.PI + (rnd() - 0.5) * 0.2;
    const len = 60 + rnd() * 25;
    const ex = tx + Math.cos(a) * len;
    const ey = top + Math.sin(a) * len * 0.35 + 30;
    g.fillStyle = i % 2 ? b.trees.darks[0] : b.trees.lights[0];
    g.strokeStyle = OUT; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(tx, top); g.quadraticCurveTo((tx + ex) / 2, top - 30, ex, ey); g.quadraticCurveTo((tx + ex) / 2, top - 6, tx, top + 4); g.closePath(); g.fill(); g.stroke();
  }
  if (b.trees.fruit) for (let i = 0; i < 3; i++) blob(g, tx - 6 + i * 6, top + 8, 5, b.trees.fruit);
}

function treeFern(g, x, h, b, rnd) {
  const top = FLOOR - h;
  g.fillStyle = OUT; g.fillRect(x - 9, top, 18, h);
  g.fillStyle = b.trees.trunk; g.fillRect(x - 6, top, 12, h);
  // moss patches
  g.fillStyle = b.trees.vine;
  for (let y = top + 20; y < FLOOR - 10; y += 30 + rnd() * 30) { g.beginPath(); g.ellipse(x + (rnd() - 0.5) * 6, y, 8, 5, 0, 0, Math.PI * 2); g.fill(); }
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI + (i / 8) * Math.PI;
    const len = 55 + rnd() * 25;
    const ex = x + Math.cos(a) * len;
    const ey = top + Math.sin(a) * len * 0.45 + 26;
    const col = i % 2 ? b.trees.darks[0] : b.trees.lights[0];
    g.strokeStyle = OUT; g.lineWidth = 6;
    g.beginPath(); g.moveTo(x, top); g.quadraticCurveTo((x + ex) / 2, top - 28, ex, ey); g.stroke();
    g.strokeStyle = col; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x, top); g.quadraticCurveTo((x + ex) / 2, top - 28, ex, ey); g.stroke();
    // leaflets
    g.fillStyle = col;
    for (let k = 0.25; k < 1; k += 0.15) {
      const px = x + (ex - x) * k;
      const py = top + (ey - top) * k - Math.sin(k * Math.PI) * 14;
      g.beginPath(); g.ellipse(px, py + 4, 4, 7, a, 0, Math.PI * 2); g.fill();
    }
  }
}

// Builds a biome's scenery one layer per step (a generator), so it can be spread over idle
// time instead of freezing the game for one long build.
function* biomeSteps(b) {
  let seed = 23;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const sky = layer((g) => {
    const gr = g.createLinearGradient(0, 0, 0, FLOOR);
    gr.addColorStop(0, b.sky[0]);
    gr.addColorStop(0.55, b.sky[1]);
    gr.addColorStop(1, b.sky[2]);
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    if (b.stars) {
      for (let i = 0; i < 140; i++) {
        g.globalAlpha = 0.3 + rnd() * 0.7;
        blob(g, rnd() * W, rnd() * FLOOR * 0.6, 0.6 + rnd() * 1.4, '#ffffff');
      }
      g.globalAlpha = 1;
    }
    const o = b.orb;
    if (o) {
      const glow = g.createRadialGradient(o.x, o.y, o.r * 0.6, o.x, o.y, o.r * 4.5);
      glow.addColorStop(0, o.glow);
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = glow;
      g.fillRect(0, 0, W, H);
      blob(g, o.x, o.y, o.r, o.col);
      if (o.kind === 'moon') {
        g.globalAlpha = 0.18;
        for (const [dx, dy, r] of [[-14, -10, 10], [12, 8, 7], [-6, 18, 5], [18, -16, 4]]) blob(g, o.x + dx, o.y + dy, r, '#8a8fa8');
        g.globalAlpha = 1;
      }
    }
    if (b.rays) {
      g.fillStyle = b.rays;
      for (const [x0, w] of [[180, 70], [520, 50], [760, 90], [1100, 60]]) {
        g.beginPath(); g.moveTo(x0, 0); g.lineTo(x0 + w, 0); g.lineTo(x0 + w + 160, FLOOR); g.lineTo(x0 + 120, FLOOR); g.closePath(); g.fill();
      }
    }
  });
  yield;

  const clouds = layer((g, rnd) => {
    const c = b.clouds;
    g.globalAlpha = c.alpha;
    for (let i = 0; i < c.n; i++) {
      const cx = (i / c.n) * W + rnd() * 80;
      const cy = c.y[0] + rnd() * (c.y[1] - c.y[0]);
      const s = (c.heavy ? 1.1 : 0.55) + rnd() * 0.6;
      if (c.heavy) for (const [dx, dy, r] of [[0, 14, 40], [44, 6, 50], [92, 16, 38], [136, 10, 32]]) blob(g, cx + dx * s, cy + dy * s + 8, r * s, '#2a3440');
      for (const [dx, dy, r] of [[0, 4, 38], [40, -4, 46], [86, 6, 34], [130, 8, 28]]) blob(g, cx + dx * s, cy + dy * s, r * s, c.col);
    }
    g.globalAlpha = 1;
  }, 101);
  yield;

  const far = layer((g, rnd) => {
    const f = b.far;
    // misty back ridge
    for (let x = -40; x < W + 40; x += 46) blob(g, x, FLOOR - 250 - Math.sin(x * 0.01) * 40 - rnd() * 30, 40 + rnd() * 20, f.ridge);
    if (f.kind === 'peaks') {
      for (const [col, base, hgt, step] of [[f.ridge, 170, 330, 170], [f.hill, 120, 250, 130]]) {
        let x = -60;
        while (x < W + 60) {
          const w = step + rnd() * 80;
          const h = hgt * (0.6 + rnd() * 0.4);
          g.fillStyle = col;
          g.beginPath(); g.moveTo(x, FLOOR - base + 60); g.lineTo(x + w / 2, FLOOR - base - h + 60); g.lineTo(x + w, FLOOR - base + 60); g.fill();
          if (col === f.ridge) {
            g.fillStyle = '#f4f8fa';
            g.beginPath(); g.moveTo(x + w / 2, FLOOR - base - h + 60); g.lineTo(x + w / 2 - w * 0.13, FLOOR - base - h + 60 + h * 0.26); g.lineTo(x + w / 2, FLOOR - base - h + 60 + h * 0.2); g.lineTo(x + w / 2 + w * 0.13, FLOOR - base - h + 60 + h * 0.26); g.fill();
          }
          x += w * 0.7;
        }
      }
    }
    // rolling hills
    g.fillStyle = f.hill;
    g.beginPath();
    g.moveTo(0, FLOOR);
    const TAU = (Math.PI * 2) / W; // periodic over the strip so the hills meet at the seam
    for (let x = 0; x <= W; x += 20) g.lineTo(x, FLOOR - 140 - Math.sin(x * TAU * 2) * 60 - Math.sin(x * TAU * 6) * 25);
    g.lineTo(W, FLOOR);
    g.fill();
    if (f.kind === 'volcano') {
      g.fillStyle = f.peak;
      g.beginPath(); g.moveTo(300, FLOOR - 160); g.lineTo(420, FLOOR - 330); g.lineTo(470, FLOOR - 330); g.lineTo(600, FLOOR - 160); g.fill();
    }
    if (f.kind === 'mesa') {
      g.fillStyle = f.peak;
      for (const [x, w, h] of [[120, 260, 210], [700, 340, 250], [1080, 220, 180]]) {
        g.beginPath(); g.moveTo(x, FLOOR - 120); g.lineTo(x + 30, FLOOR - 120 - h); g.lineTo(x + w - 30, FLOOR - 120 - h); g.lineTo(x + w, FLOOR - 120); g.fill();
        g.fillStyle = 'rgba(0,0,0,0.08)';
        for (let k = 1; k < 4; k++) g.fillRect(x + 20, FLOOR - 120 - h + k * h / 4, w - 40, 6);
        g.fillStyle = f.peak;
      }
    }
    // distant silhouettes: flat-top acacias in the heat, palms elsewhere
    g.strokeStyle = f.sil;
    g.fillStyle = f.sil;
    for (let i = 0; i < 11; i++) {
      const x = 20 + i * 118 + rnd() * 50;
      const top = FLOOR - 220 - rnd() * 60;
      g.lineWidth = 6;
      g.beginPath(); g.moveTo(x, FLOOR - 100); g.quadraticCurveTo(x + 14, (FLOOR + top) / 2, x + 6, top); g.stroke();
      if (f.kind === 'mesa') {
        g.beginPath(); g.ellipse(x + 6, top, 50, 12, 0, 0, Math.PI * 2); g.fill();
      } else if (f.kind === 'peaks') {
        g.beginPath(); g.moveTo(x + 6, top - 50); g.lineTo(x - 20, top + 30); g.lineTo(x + 32, top + 30); g.fill();
      } else {
        for (let k = 0; k < 5; k++) {
          const a = -Math.PI + (k / 4) * Math.PI;
          g.beginPath(); g.ellipse(x + 6 + Math.cos(a) * 24, top + Math.sin(a) * 8 + 6, 26, 7, a, 0, Math.PI * 2); g.fill();
        }
      }
    }
  }, 202);
  yield;

  const mid = layer((g, rnd) => {
    const tr = b.trees;
    let x = 30;
    while (x < W - 60) {
      const s = 55 + rnd() * 35;
      const trunkH = 130 + rnd() * 120;
      if (tr.style === 'palm') {
        palmTree(g, x, trunkH + 60, b, rnd);
      } else if (tr.style === 'treefern') {
        treeFern(g, x, trunkH + 20, b, rnd);
      } else {
        const top = FLOOR - trunkH;
        g.fillStyle = OUT;
        g.fillRect(x - 13, top, 26, trunkH);
        g.fillStyle = tr.trunk;
        g.fillRect(x - 10, top, 20, trunkH);
        g.fillStyle = tr.trunkDark;
        for (let y = top + 20; y < FLOOR; y += 26) g.fillRect(x - 10, y, 20, 4);
        const k = (rnd() * tr.darks.length) | 0;
        canopy(g, x, top, s, tr.darks[k], tr.lights[k], tr.fruit, rnd);
        if (rnd() < 0.6) {
          g.strokeStyle = tr.vine;
          g.lineWidth = 4;
          const vx = x + (rnd() - 0.5) * s;
          g.beginPath(); g.moveTo(vx, top + s * 0.4); g.quadraticCurveTo(vx + 14, top + s + 40, vx, top + s + 80); g.stroke();
          blob(g, vx, top + s + 80, 6, tr.lights[0]);
        }
      }
      x += s * 1.9 + 40 + rnd() * 60;
    }
    // ferns along the ground
    for (let fx = 20; fx < W; fx += 90 + rnd() * 80) {
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + (k - 2) * 0.45;
        const len = 40 + rnd() * 25;
        g.strokeStyle = b.fern[0];
        g.lineWidth = 3;
        g.beginPath(); g.moveTo(fx, FLOOR); g.quadraticCurveTo(fx + Math.cos(a) * len * 0.6, FLOOR + Math.sin(a) * len, fx + Math.cos(a) * len, FLOOR + Math.sin(a) * len * 0.6); g.stroke();
        g.fillStyle = b.fern[1];
        g.beginPath(); g.ellipse(fx + Math.cos(a) * len * 0.6, FLOOR + Math.sin(a) * len * 0.75, len * 0.45, 7, a, 0, Math.PI * 2); g.fill();
      }
    }
  }, 303);
  yield;

  const floor = layer((g, rnd) => {
    const gd = b.ground;
    g.fillStyle = gd.dirt;
    g.fillRect(0, FLOOR, W, H - FLOOR);
    g.fillStyle = gd.dirtDark;
    for (let i = 0; i < 40; i++) {
      g.beginPath(); g.ellipse(rnd() * W, FLOOR + 30 + rnd() * 50, 8 + rnd() * 10, 4 + rnd() * 4, 0, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = OUT;
    g.fillRect(0, FLOOR - 4, W, 20);
    g.fillStyle = gd.grass;
    g.fillRect(0, FLOOR - 2, W, 14);
    g.fillStyle = gd.grassLight;
    g.fillRect(0, FLOOR - 2, W, 4);
    for (let x = 6; x < W; x += 22 + rnd() * 20) {
      g.fillStyle = gd.grass;
      g.beginPath(); g.moveTo(x, FLOOR); g.lineTo(x + 5, FLOOR - 12 - rnd() * 8); g.lineTo(x + 10, FLOOR); g.fill();
    }
    for (let i = 0; i < 6; i++) {
      const x = 60 + i * 210 + rnd() * 80;
      const alt = rnd() < 0.5;
      switch (gd.deco) {
        case 'flowers':
          if (alt) {
            g.fillStyle = '#f3e6d0'; g.fillRect(x - 3, FLOOR - 14, 6, 14);
            g.fillStyle = '#ff5a5f'; g.beginPath(); g.arc(x, FLOOR - 14, 11, Math.PI, 0); g.fill();
            blob(g, x - 4, FLOOR - 19, 2.2, '#ffffff'); blob(g, x + 4, FLOOR - 17, 2, '#ffffff');
          } else {
            g.strokeStyle = '#2f8a3e'; g.lineWidth = 2.5;
            g.beginPath(); g.moveTo(x, FLOOR); g.lineTo(x, FLOOR - 18); g.stroke();
            for (let k = 0; k < 5; k++) blob(g, x + Math.cos(k * 1.26) * 5, FLOOR - 20 + Math.sin(k * 1.26) * 5, 3.5, '#ffd23f');
            blob(g, x, FLOOR - 20, 3, '#ff8a3d');
          }
          break;
        case 'rocks':
          g.fillStyle = '#c9a070'; g.strokeStyle = OUT; g.lineWidth = 2.5;
          g.beginPath(); g.ellipse(x, FLOOR - 6, 16 + rnd() * 10, 10, 0, Math.PI, 0); g.fill(); g.stroke();
          if (alt) { g.strokeStyle = '#c9a24a'; g.lineWidth = 2; for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(x + 30 + k * 3, FLOOR); g.lineTo(x + 30 + k * 6, FLOOR - 22); g.stroke(); } }
          break;
        case 'puddles':
          g.fillStyle = '#6f8290';
          g.beginPath(); g.ellipse(x, FLOOR + 6, 30 + rnd() * 20, 5, 0, 0, Math.PI * 2); g.fill();
          g.fillStyle = 'rgba(255,255,255,0.35)';
          g.fillRect(x - 12, FLOOR + 5, 16, 2);
          break;
        case 'glowshrooms':
          for (let k = 0; k < 3; k++) {
            const mx = x + k * 12;
            const mh = 8 + k * 4;
            const glow = g.createRadialGradient(mx, FLOOR - mh, 2, mx, FLOOR - mh, 22);
            glow.addColorStop(0, 'rgba(124,240,255,0.55)');
            glow.addColorStop(1, 'rgba(124,240,255,0)');
            g.fillStyle = glow; g.fillRect(mx - 22, FLOOR - mh - 22, 44, 44);
            g.fillStyle = '#d9fbff'; g.fillRect(mx - 2, FLOOR - mh, 4, mh);
            g.fillStyle = '#7cf0ff'; g.beginPath(); g.arc(mx, FLOOR - mh, 7, Math.PI, 0); g.fill();
          }
          break;
        case 'moss':
          g.fillStyle = '#9aa6a8'; g.strokeStyle = OUT; g.lineWidth = 2.5;
          g.beginPath(); g.ellipse(x, FLOOR - 6, 18, 11, 0, Math.PI, 0); g.fill(); g.stroke();
          g.fillStyle = gd.grassLight;
          g.beginPath(); g.ellipse(x - 2, FLOOR - 14, 12, 4, 0, 0, Math.PI * 2); g.fill();
          break;
        default:
          break;
      }
    }
    // canopy ceiling with dangling leaves and vines
    const [cb, cp, cl] = b.canopy;
    g.fillStyle = OUT;
    g.fillRect(0, 0, W, CEIL - 10);
    g.fillStyle = cb;
    g.fillRect(0, 0, W, CEIL - 13);
    for (let x = -20; x < W + 20; x += 34) {
      const r = 20 + rnd() * 10;
      blob(g, x, CEIL - 18, r + 3, OUT);
      blob(g, x, CEIL - 18, r, cp);
      blob(g, x - 4, CEIL - 22, r * 0.7, cl);
    }
    for (let x = 50; x < W; x += 130 + rnd() * 90) {
      const len = 20 + rnd() * 45;
      g.strokeStyle = b.trees.vine; g.lineWidth = 4;
      g.beginPath(); g.moveTo(x, CEIL - 6); g.quadraticCurveTo(x + 8, CEIL + len / 2, x, CEIL + len); g.stroke();
      g.fillStyle = cl;
      g.beginPath(); g.ellipse(x + 6, CEIL + len * 0.5, 7, 4, 0.6, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(x - 2, CEIL + len, 6, 3.5, -0.4, 0, Math.PI * 2); g.fill();
    }
  }, 404);
  yield;

  // Bake the atmospheric haze into everything behind the floor layer once, instead of
  // painting a full-screen translucent rectangle every frame.
  for (const c of [sky, clouds, far, mid]) {
    const g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, -(c.y0 || 0)); // cropped layers: draw in world coordinates
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = b.haze;
    g.fillRect(0, 0, W, FLOOR);
  }
  // Calm the scenery down: a dull blue-grey wash makes the backdrop darker and less saturated
  // than the monkey, bananas and hazards, so the things you play against stand out and the
  // bright biomes are easier on the eyes. Strongest on the sunny biomes, none at night.
  if (b.calm) {
    for (const c of [sky, clouds, far, mid, floor]) {
      const g = c.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, -(c.y0 || 0));
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = `rgba(36,48,56,${c === floor ? b.calm * 0.45 : b.calm})`;
      g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'source-over';
    }
  }
  yield;
  const layers = [clouds, far, mid, floor];
  return { sky, layers, rows: layers.map((c) => c.rows) };
}

export function buildBiome(b) {
  const it = biomeSteps(b);
  for (;;) { const r = it.next(); if (r.done) return r.value; }
}

// ---------------------------------------------------------------------------
// Weather: live particles drawn over the whole scene.
// ---------------------------------------------------------------------------
class Weather {
  constructor(kind, onThunder) {
    this.kind = kind;
    this.onThunder = onThunder;
    this.p = [];
    this.flash = 0;
    this.bolt = null;
    this.nextStrike = 180 + Math.random() * 240;
    this.t = 0;
    const n = { rain: 160, fireflies: 45, pollen: 50, motes: 40, fog: 10 }[kind] || 0;
    for (let i = 0; i < n; i++) this.p.push(this.spawn(true));
  }

  spawn(anywhere) {
    const x = Math.random() * (W + 200);
    const y = anywhere ? Math.random() * H : -20;
    switch (this.kind) {
      case 'rain': return { x, y, v: 16 + Math.random() * 8, l: 14 + Math.random() * 14 };
      case 'fireflies': return { x: Math.random() * W, y: CEIL + 40 + Math.random() * (FLOOR - CEIL - 60), ph: Math.random() * 6, s: 0.4 + Math.random() * 0.8 };
      case 'pollen': return { x, y: Math.random() * H, ph: Math.random() * 6, r: 1.5 + Math.random() * 2.5 };
      case 'motes': return { x, y: Math.random() * H, ph: Math.random() * 6, r: 1 + Math.random() * 2 };
      case 'fog': return { x: Math.random() * (W + 600) - 300, y: CEIL + 60 + Math.random() * (FLOOR - CEIL - 60), r: 90 + Math.random() * 120, v: 0.3 + Math.random() * 0.6 };
      default: return {};
    }
  }

  update(speed) {
    this.t++;
    for (const q of this.p) {
      const ox = q.x;
      const oy = q.y;
      switch (this.kind) {
        case 'rain':
          q.y += q.v; q.x -= 4 + speed * 0.6;
          if (q.y > FLOOR) Object.assign(q, this.spawn(false));
          break;
        case 'fireflies':
          q.ph += 0.03;
          q.x += Math.cos(q.ph * 1.3) * 0.8 - speed * 0.25 * q.s;
          q.y += Math.sin(q.ph) * 0.6;
          if (q.x < -20) { q.x = W + 20; q.y = CEIL + 40 + Math.random() * (FLOOR - CEIL - 60); }
          break;
        case 'pollen':
        case 'motes':
          q.ph += 0.02;
          q.x -= speed * 0.35 + 0.3;
          q.y += Math.sin(q.ph) * 0.4 + (this.kind === 'pollen' ? 0.15 : -0.1);
          if (q.x < -10 || q.y > H || q.y < -10) Object.assign(q, this.spawn(true), { x: W + 10 });
          break;
        case 'fog':
          q.x -= speed * 0.5 * q.v + 0.2;
          if (q.x < -q.r - 50) { Object.assign(q, this.spawn(true)); q.x = W + q.r; }
          break;
        default:
          break;
      }
      // how far it moved this step (zero if it just wrapped around), for smooth drawing
      q.dx = Math.abs(q.x - ox) < 60 ? q.x - ox : 0;
      q.dy = Math.abs(q.y - oy) < 60 ? q.y - oy : 0;
    }
    if (this.kind === 'rain') {
      this.flash *= 0.88;
      if (this.bolt && --this.bolt.ttl <= 0) this.bolt = null;
      if (--this.nextStrike <= 0) {
        this.nextStrike = 240 + Math.random() * 360;
        this.flash = 0.35;
        const pts = [];
        let x = 200 + Math.random() * (W - 400);
        for (let y = 0; y < FLOOR - 200; y += 30) { pts.push([x, y]); x += (Math.random() - 0.5) * 50; }
        this.bolt = { pts, ttl: 8 };
        if (this.onThunder) this.onThunder();
      }
    }
  }

  draw(g, alpha, lead = 0) {
    if (alpha <= 0.01) return;
    if (lead) for (const q of this.p) { q.x += (q.dx || 0) * lead; q.y += (q.dy || 0) * lead; }
    this.drawNow(g, alpha);
    if (lead) for (const q of this.p) { q.x -= (q.dx || 0) * lead; q.y -= (q.dy || 0) * lead; }
  }

  drawNow(g, alpha) {
    g.save();
    g.globalAlpha = alpha;
    switch (this.kind) {
      case 'rain':
        g.strokeStyle = 'rgba(200,220,240,0.55)';
        g.lineWidth = 1.6;
        g.beginPath();
        for (const q of this.p) { g.moveTo(q.x, q.y); g.lineTo(q.x + q.l * 0.3, q.y - q.l); }
        g.stroke();
        if (this.bolt) {
          g.strokeStyle = '#f4f8ff';
          g.lineWidth = 3;
          g.beginPath();
          this.bolt.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
          g.stroke();
        }
        if (this.flash > 0.02) {
          g.globalAlpha = alpha * this.flash * 0.4;
          g.fillStyle = '#eef4ff';
          g.fillRect(0, 0, W, H);
        }
        break;
      case 'fireflies':
        for (const q of this.p) {
          const k = 0.5 + 0.5 * Math.sin(q.ph * 3);
          g.globalAlpha = alpha * k;
          drawGlow(g, glow('230,255,120', 0.9), q.x, q.y, 14);
          g.fillStyle = '#ffffdc';
          g.fillRect(q.x - 1.6, q.y - 1.6, 3.2, 3.2);
        }
        break;
      case 'pollen':
        g.fillStyle = 'rgba(255,250,220,0.55)';
        for (const q of this.p) { g.beginPath(); g.arc(q.x, q.y, q.r, 0, Math.PI * 2); g.fill(); }
        // heat haze at the bottom
        g.fillStyle = 'rgba(255,200,120,0.08)';
        g.fillRect(0, FLOOR - 120, W, 120);
        break;
      case 'motes':
        for (const q of this.p) {
          g.fillStyle = `rgba(255,240,210,${0.4 + 0.4 * Math.sin(q.ph * 2)})`;
          g.beginPath(); g.arc(q.x, q.y, q.r, 0, Math.PI * 2); g.fill();
        }
        break;
      case 'fog':
        for (const q of this.p) {
          drawGlow(g, glow('255,255,255', 0.22), q.x, q.y, q.r);
        }
        break;
      default:
        break;
    }
    g.restore();
  }
}

// ---------------------------------------------------------------------------
const SPEEDS = [0.06, 0.18, 0.42, 1];
const FADE_FRAMES = 100; // 1.7 s: during a fade both biomes are drawn, so keep it short

// One background thread for building biomes, created on first use. If the browser lacks
// workers or OffscreenCanvas 2D (or the worker fails), biomes are built on the main thread.
let bgWorker;
function workerFailed() {
  if (bgWorker) bgWorker.terminate();
  bgWorker = null;
}
function getWorker() {
  if (bgWorker !== undefined) return bgWorker;
  bgWorker = null;
  try {
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return null;
    if (!new OffscreenCanvas(1, 1).getContext('2d')) return null;
    bgWorker = new Worker(new URL('./bgWorker.js', import.meta.url), { type: 'module' });
    bgWorker.onerror = workerFailed;
  } catch {
    bgWorker = null;
  }
  return bgWorker;
}

export class Background {
  constructor(onThunder) {
    this.onThunder = onThunder;
    this.cache = new Map();
    this.off = SPEEDS.map(() => 0);
    this.index = -1;
    this.setBiome(0, true);
  }

  get biome() { return BIOMES[this.index]; }

  // The game width changed: rebuild the scenery strips at the new width.
  rebuild() {
    this.cache.clear();
    this.pending = null;
    this.warm = [];
    this.prev = null;
    this.fade = 1;
    this.off = this.off.map((o) => o % W);
    this.cur = this.built(this.index);
    this.prepare((this.index + 1) % BIOMES.length);
  }

  store(i, set) {
    this.cache.set(i, set);
    // keep memory bounded: only hold the current, previous and next zones
    for (const k of this.cache.keys()) {
      if (this.cache.size <= 3) break;
      if (k !== i && k !== this.index && k !== this.prevIndex) this.cache.delete(k);
    }
  }

  built(i) {
    if (!this.cache.has(i)) {
      if (this.pending && this.pending.i === i && this.pending.worker) {
        // the background thread isn't done yet: build it here and ignore its late result
        this.pending = null;
        this.store(i, buildBiome(BIOMES[i]));
      } else if (this.pending && this.pending.i === i) {
        // it was being prepared in idle time: finish it now
        const { it } = this.pending;
        this.pending = null;
        for (;;) { const r = it.next(); if (r.done) { this.store(i, r.value); break; } }
      } else {
        this.store(i, buildBiome(BIOMES[i]));
      }
    }
    return this.cache.get(i);
  }

  // Build biome i ahead of time so the next level-up doesn't hitch. Where the browser allows
  // it, the whole build happens on a background thread (a Web Worker drawing on an
  // OffscreenCanvas), so none of the drawing work lands on the game's frames. Otherwise it
  // is built here, one layer per idle moment.
  prepare(i) {
    if (this.cache.has(i) || (this.pending && this.pending.i === i)) return;
    const worker = getWorker();
    if (worker) {
      const job = { i, w: W, worker: true };
      this.pending = job;
      worker.onmessage = (e) => {
        const r = e.data;
        if (this.pending !== job || r.i !== i || r.w !== W) return; // stale (width changed, or built already)
        this.pending = null;
        if (r.error) { workerFailed(); this.prepare(i); return; }
        const set = { sky: r.sky, layers: r.layers, rows: r.rows };
        this.store(i, set);
        this.warmUp(set);
      };
      worker.postMessage({ i, w: W });
      return;
    }
    const job = { i, it: biomeSteps(BIOMES[i]) };
    this.pending = job;
    const idle = window.requestIdleCallback
      ? (f) => window.requestIdleCallback(f, { timeout: 800 })
      : (f) => setTimeout(f, 60);
    const step = () => {
      if (this.pending !== job) return; // cancelled or finished elsewhere
      const r = job.it.next();
      if (r.done) { this.pending = null; this.store(i, r.value); this.warmUp(r.value); return; }
      idle(step);
    };
    idle(step);
  }

  // Queue a freshly built biome's images to be touched once each, one per frame, so the
  // browser moves them to the GPU ahead of time instead of all at once on the level-up frame.
  warmUp(set) {
    this.warm = [...(this.warm || []), set.sky, ...set.layers];
  }

  // Move to a biome. `instant` skips the crossfade (used on reset/menu).
  setBiome(n, instant = false) {
    const i = ((n % BIOMES.length) + BIOMES.length) % BIOMES.length;
    if (i === this.index && instant) { this.prev = null; this.fade = 1; return; }
    if (i === this.index) return;
    this.prevIndex = this.index;
    this.prev = instant || this.index < 0 ? null : { set: this.cur, weather: this.weather };
    this.index = i;
    this.cur = this.built(i);
    this.weather = new Weather(BIOMES[i].weather, this.onThunder);
    this.fade = this.prev ? 0 : 1;
    // prepare the next zone once this transition is over (or now, if there isn't one)
    if (!this.prev) this.prepare((i + 1) % BIOMES.length);
  }

  update(speed) {
    this.vel = speed;
    for (let k = 0; k < SPEEDS.length; k++) this.off[k] = (this.off[k] + speed * SPEEDS[k]) % W;
    if (this.fade < 1) {
      this.fade = Math.min(1, this.fade + 1 / FADE_FRAMES);
      if (this.fade >= 1) {
        this.prev = null;
        this.prepare((this.index + 1) % BIOMES.length);
      }
    }
    this.weather.update(speed);
    if (this.prev) this.prev.weather.update(speed);
  }

  // `lead` (0..1) is how far we are between two game steps; layers are drawn that much further
  // along so scrolling stays smooth on high refresh-rate screens. No pixel snapping, so slow
  // layers glide instead of stepping one pixel at a time.
  drawSet(g, set, alpha, lead) {
    g.globalAlpha = alpha;
    g.drawImage(set.sky, 0, 0);
    set.layers.forEach((img, k) => {
      const [y0, h] = set.rows[k];
      if (h <= 0) return;
      const o = (this.off[k] + (this.vel || 0) * SPEEDS[k] * lead) % W;
      g.drawImage(img, 0, 0, W, h, -o, y0, W, h);
      g.drawImage(img, 0, 0, W, h, W - o - 0.5, y0, W, h); // half-pixel overlap hides the seam
    });
    g.globalAlpha = 1;
  }

  draw(g, lead = 0) {
    // (drawn under the sky, so it never shows)
    if (this.warm && this.warm.length) { const c = this.warm.shift(); if (c.width && c.height) g.drawImage(c, 0, 0, 1, 1, 0, 0, 1, 1); }
    if (this.prev) this.drawSet(g, this.prev.set, 1, lead);
    this.drawSet(g, this.cur, this.prev ? this.fade : 1, lead);
  }

  // Weather goes on top of everything else.
  drawWeather(g, lead = 0) {
    if (!this.vel) lead = 0; // the scene didn't move on the last step (paused, slow motion)
    if (this.prev) this.prev.weather.draw(g, 1 - this.fade, lead);
    this.weather.draw(g, this.prev ? this.fade : 1, lead);
  }
}
