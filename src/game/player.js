import { FLOOR, CEIL, GRAVITY, THRUST, MAX_VY, PLAYER_X } from './constants';

const OUT = '#1a1f17';
const FOOT = 42;   // body center to toes
const HEAD = 62;   // body center to top of the head
const S = 1.12;    // drawing scale

// Rest shapes (in body space) the tail and scarf spring back toward.
const TAIL_REST = [[-12, 10], [-20, 15], [-29, 16], [-37, 12], [-42, 4], [-43, -5], [-40, -13], [-44, -19]];
const SCARF_REST = [[-2, -22], [-9, -22], [-16, -21], [-23, -20], [-30, -19], [-37, -18], [-44, -17], [-51, -16]];

function chain(rest) {
  return rest.map(() => ({ x: 0, y: 0, px: 0, py: 0 }));
}

export class Player {
  constructor() {
    this.r = 24;
    this.reset();
  }

  reset() {
    this.x = PLAYER_X;
    this.y = FLOOR - FOOT;
    this.vy = 0;
    this.onFloor = true;
    this.thrusting = false;
    this.power = 0;      // jetpack output, spools up/down instead of snapping
    this.rot = 0;
    this.rotV = 0;       // angular velocity, so tilting overshoots and settles
    this.t = 0;
    this.squash = 0;
    this.landT = 99;     // frames since the last hard landing (knee bend)
    this.isDead = false;
    this.tail = chain(TAIL_REST);
    this.scarf = chain(SCARF_REST);
    this.chainsReady = false;
    this.cheerT = 0;     // fist pump timer (power-up)
    this.flipT = 0;      // backflip progress, 1 -> 0 (close call)
    this.bpm = 112;      // music tempo, for head nods
  }

  // Fist pump when grabbing a power-up.
  cheer() { this.cheerT = 45; }

  // Backflip on a close call (only in the air; on the ground he fist pumps instead).
  flip() {
    if (!this.onFloor && this.flipT <= 0) this.flipT = 1;
    else this.cheer();
  }

  // Extra rotation from the backflip, eased in and out.
  get spin() {
    if (this.flipT <= 0) return 0;
    const k = 1 - this.flipT;
    return -(k * k * (3 - 2 * k)) * Math.PI * 2;
  }

  get bottom() { return FLOOR - FOOT; }
  get top() { return CEIL + HEAD; }

  tilt(target, k = 0.12, damp = 0.72) {
    this.rotV += (target - this.rot) * k;
    this.rotV *= damp;
    this.rot += this.rotV;
  }

  update(thrust, lift) {
    this.t++;
    this.landT++;
    this.thrusting = thrust;
    // jetpack spools up quickly and tails off a little slower
    this.power += ((thrust ? 1 : 0) - this.power) * (thrust ? 0.38 : 0.3);
    const apex = !thrust && Math.abs(this.vy) < 1.6 && !this.onFloor; // brief hang at the top of an arc
    const g = GRAVITY * (lift ? 0.6 : 1) * (apex ? 0.7 : 1);
    const th = THRUST * (lift ? 0.78 : 1);
    this.vy -= th * this.power;
    this.vy += g;
    this.vy *= 0.995; // a touch of air drag
    const max = MAX_VY * (lift ? 0.75 : 1);
    this.vy = Math.max(-max, Math.min(max, this.vy));
    this.y += this.vy;
    let bumped = false;
    if (this.y < this.top) {
      // bonk off the canopy instead of sticking to it
      this.y = this.top;
      if (this.vy < -2) this.squash = Math.min(0.6, -this.vy / 14);
      this.vy = Math.abs(this.vy) * 0.25;
    }
    if (this.y >= this.bottom) {
      if (!this.onFloor && this.vy > 3) { this.squash = Math.min(1, this.vy / 9); this.landT = 0; }
      if (!this.onFloor && this.vy > 6) bumped = true;
      this.y = this.bottom;
      if (this.vy > 0) this.vy = 0;
      this.onFloor = true;
    } else {
      this.onFloor = false;
    }
    this.squash *= 0.8;
    // lean: nose up while climbing, dive forward when falling, slight forward lean on thrust
    const target = this.onFloor ? 0.06 : Math.max(-0.45, Math.min(0.5, this.vy * 0.035 + (thrust ? 0.1 : 0)));
    this.tilt(target);
    return bumped;
  }

  hoverTo(y) {
    this.t++;
    this.thrusting = true;
    this.power += (1 - this.power) * 0.3;
    this.vy = (y - this.y) * 0.08;
    this.y += this.vy;
    this.onFloor = false;
    this.tilt(0.22);
  }

  idle() {
    this.t++;
    this.landT++;
    this.thrusting = false;
    this.power *= 0.7;
    this.y = this.bottom;
    this.vy = 0;
    this.onFloor = true;
    this.isDead = false;
    this.tilt(0.06);
    this.squash *= 0.8;
  }

  updateDead(speed) {
    this.t++;
    this.isDead = true;
    this.thrusting = false;
    this.power *= 0.8;
    this.vy += GRAVITY;
    this.y += this.vy;
    this.rot += speed * 0.025 + 0.02;
    if (this.y >= this.bottom) {
      this.y = this.bottom;
      this.vy = -this.vy * 0.45;
      if (Math.abs(this.vy) < 1.5) this.vy = 0;
    }
    return this.vy === 0 && this.y >= this.bottom;
  }

  // Body squash/stretch and run bob, shared by drawing and the chain anchors.
  pose(dead = this.isDead) {
    const run = this.onFloor && !dead;
    const ph = this.t * 0.3;
    const bob = run ? -Math.abs(Math.sin(ph)) * 4 : 0;
    let sx = 1;
    let sy = 1;
    if (this.squash > 0.02) { sx = 1 + this.squash * 0.2; sy = 1 - this.squash * 0.16; }
    else if (this.power > 0.3 && !dead) { sx = 1 - 0.04 * this.power; sy = 1 + 0.05 * this.power; }
    return { run, ph, bob, sx, sy };
  }

  // body-space point -> screen point
  toWorld(lx, ly, p) {
    const ax = lx * S * p.sx;
    const ay = ly * S * p.sy + FOOT * (1 - p.sy);
    const c = Math.cos(this.rot + this.spin);
    const s = Math.sin(this.rot + this.spin);
    return [this.x + ax * c - ay * s, this.y + p.bob + ax * s + ay * c];
  }

  // Spring/verlet simulation for the tail and scarf. Called once per game step.
  secondary(speed) {
    if (this.cheerT > 0) this.cheerT--;
    if (this.flipT > 0) this.flipT = Math.max(0, this.flipT - 1 / 34);
    const p = this.pose();
    const sim = (nodes, rest, { k, damp, wind, grav, flutter }) => {
      const seg = rest.map((r, i) => (i ? Math.hypot(r[0] - rest[i - 1][0], r[1] - rest[i - 1][1]) * S : 0));
      nodes.forEach((n, i) => {
        const [tx, ty] = this.toWorld(rest[i][0], rest[i][1], p);
        if (!this.chainsReady || i === 0) { n.x = n.px = tx; n.y = n.py = ty; return; }
        const vx = (n.x - n.px) * damp;
        const vy = (n.y - n.py) * damp;
        n.px = n.x; n.py = n.y;
        n.x += vx - wind * (i / nodes.length);
        n.y += vy + grav + (flutter ? Math.sin(this.t * 0.45 - i * 0.9) * flutter * (i / nodes.length) : 0);
        n.x += (tx - n.x) * k;
        n.y += (ty - n.y) * k;
      });
      // keep segment lengths
      for (let it = 0; it < 2; it++) {
        for (let i = 1; i < nodes.length; i++) {
          const a = nodes[i - 1];
          const b = nodes[i];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 1;
          const f = (d - seg[i]) / d;
          if (i === 1) { b.x -= dx * f; b.y -= dy * f; }
          else { a.x += dx * f * 0.5; a.y += dy * f * 0.5; b.x -= dx * f * 0.5; b.y -= dy * f * 0.5; }
        }
      }
    };
    const air = Math.min(1.5, speed * 0.08);
    sim(this.tail, TAIL_REST, { k: 0.16, damp: 0.82, wind: air * 0.6, grav: 0.25, flutter: 0 });
    sim(this.scarf, SCARF_REST, { k: 0.05, damp: 0.9, wind: air * 1.6, grav: 0.35, flutter: 0.9 + this.power * 0.8 });
    this.chainsReady = true;
  }

  draw(g, skin, opts = {}) {
    const { dead = false, alpha = 1 } = opts;
    const t = this.t;
    const p = this.pose(dead);
    const { run, ph, bob, sx, sy } = p;
    const pal = palette(skin);

    g.save();
    g.globalAlpha = alpha;
    g.lineJoin = 'round';
    g.lineCap = 'round';

    // soft contact shadow on the ground, fading as he climbs
    if (!dead) {
      const k = Math.max(0, 1 - Math.max(0, FLOOR - FOOT - this.y) / 260);
      if (k > 0.02) {
        g.fillStyle = `rgba(20,30,15,${0.24 * k})`;
        g.beginPath(); g.ellipse(this.x - 4, FLOOR + 3, 28 * (0.55 + 0.45 * k), 5.5 * (0.55 + 0.45 * k), 0, 0, Math.PI * 2); g.fill();
      }
    }

    // scarf and tail are simulated in screen space, drawn behind the body
    if (this.chainsReady) {
      drawScarf(g, this.scarf, skin.band, t);
      drawTail(g, this.tail, pal);
    }

    g.translate(this.x, this.y + bob);
    g.rotate(this.rot + this.spin);
    g.translate(0, FOOT * (1 - sy));
    g.scale(S * sx, S * sy);

    // jetpack: two coconut thrusters with metal nozzles on a bamboo frame
    if (this.power > 0.05) { flame(g, -31, 9.5, t, this.power); flame(g, -22, 15, t + 7, this.power); }
    pack(g);

    // far limbs (darker, they sit in shadow)
    const crouch = run && this.landT < 10 ? 1 - this.landT / 10 : 0;
    const legs = legPose(run, this.thrusting, ph, t, dead, crouch);
    const arms = armPose(run, this.thrusting, ph, t, dead, this.vy, this.cheerT);
    limb(g, -4, 12, legs[1], pal.furDark, 15, 15, 10, true, pal, true);
    limb(g, -2, -8, arms[1], pal.furDark, 14, 13, 7.5, false, pal, true);

    // lean athletic torso
    const torso = () => {
      g.beginPath();
      g.moveTo(-12, -14);
      g.quadraticCurveTo(-4, -25, 10, -17);
      g.quadraticCurveTo(18, 0, 10, 16);
      g.quadraticCurveTo(-2, 22, -12, 12);
      g.quadraticCurveTo(-18, 0, -12, -14);
      g.closePath();
    };
    // fluffy tufts along the back, drawn first so the body overlaps their roots
    for (const [x, y, a, l] of [[-14, -7, -2.7, 4], [-16, 1, -3.05, 4.4], [-14.5, 8.5, 2.85, 4]]) tuft(g, x, y, a, l, pal.fur);
    shaded(g, torso, pal.fur, [[pal.furDark, -11, 9, 11, 17]], [[pal.furLight, 6, -13, 7, 4]]);
    furStrokes(g, torso, pal.furDark, [[-8, -8], [-11, 0], [-9, 7], [-4, -14], [-6, 12]]);
    // lighter belly and chest
    g.save();
    torso(); g.clip();
    g.fillStyle = pal.belly;
    g.beginPath(); g.ellipse(7, 3, 7, 13, 0.25, 0, Math.PI * 2); g.fill();
    g.fillStyle = pal.bellyDark;
    g.beginPath(); g.ellipse(6, 13, 7, 5, 0.25, 0, Math.PI * 2); g.fill();
    g.restore();
    torso(); g.strokeStyle = OUT; g.lineWidth = 2.4; g.stroke();
    // fur tuft at the neck
    g.fillStyle = pal.belly;
    g.beginPath(); g.moveTo(2, -15); g.lineTo(5, -11); g.lineTo(7, -15.5); g.lineTo(9, -11.5); g.lineTo(11, -14.5); g.lineTo(9, -9); g.lineTo(3, -9); g.closePath(); g.fill();
    // harness strap with a brass buckle
    g.strokeStyle = OUT; g.lineWidth = 4.6;
    g.beginPath(); g.moveTo(-14, -12); g.quadraticCurveTo(0, -1, 11, 11); g.stroke();
    g.strokeStyle = '#4a3423'; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(-14, -12); g.quadraticCurveTo(0, -1, 11, 11); g.stroke();
    fill(g, () => { g.beginPath(); g.roundRect(-3, -4, 5, 4.5, 1); }, '#d8b04a', 1.4);

    // near leg
    limb(g, 4, 12, legs[0], pal.fur, 15, 15, 11, true, pal, false);

    head(g, this, dead, skin, pal, t);

    // near arm
    limb(g, 6, -8, arms[0], pal.fur, 14, 13, 9, false, pal, false);
    g.restore();
  }
}

// ---------------- colours ----------------
function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a, b, k) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`;
}
// Derived shades for one skin, cached because draw() runs every frame.
const PAL = new Map();
function palette(skin) {
  const key = skin.fur + skin.face;
  if (!PAL.has(key)) {
    PAL.set(key, {
      fur: skin.fur,
      furDark: shade(skin.fur, 0.76),
      furDeep: shade(skin.fur, 0.6),
      furLight: mix(skin.fur, '#ffffff', 0.28),
      belly: mix(skin.fur, '#fff1d6', 0.58),
      bellyDark: mix(skin.fur, '#fff1d6', 0.38),
      face: skin.face,
      faceDark: shade(skin.face, 0.84),
      faceLight: mix(skin.face, '#ffffff', 0.35),
      palm: shade(skin.face, 0.86),
    });
  }
  return PAL.get(key);
}

// ---------------- drawing helpers ----------------
function fill(g, path, col, w = 2.4) {
  path();
  g.fillStyle = col;
  g.fill();
  g.strokeStyle = OUT;
  g.lineWidth = w;
  g.stroke();
}

// Fill a shape, paint soft shadow/highlight ellipses clipped inside it, then outline it.
function shaded(g, path, base, darks = [], lights = [], w = 2.4) {
  path();
  g.fillStyle = base;
  g.fill();
  g.save();
  path();
  g.clip();
  for (const [col, x, y, rx, ry] of darks) { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); }
  g.globalAlpha *= 0.85;
  for (const [col, x, y, rx, ry] of lights) { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, -0.3, 0, Math.PI * 2); g.fill(); }
  g.restore();
  path();
  g.strokeStyle = OUT;
  g.lineWidth = w;
  g.stroke();
}

// A pointed fur tuft from (x, y) in direction a; drawn before the body so only the tip shows.
function tuft(g, x, y, a, len, col) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const w = len * 0.6;
  g.beginPath();
  g.moveTo(x - s * w, y + c * w);
  g.quadraticCurveTo(x + c * len * 0.5 - s * w * 0.4, y + s * len * 0.5 + c * w * 0.4, x + c * len, y + s * len);
  g.quadraticCurveTo(x + c * len * 0.5 + s * w * 0.6, y + s * len * 0.5 - c * w * 0.6, x + s * w, y - c * w);
  g.closePath();
  g.fillStyle = col;
  g.fill();
  g.strokeStyle = OUT;
  g.lineWidth = 1.8;
  g.stroke();
}

// Short curved fur strokes clipped inside a shape.
function furStrokes(g, path, col, spots, len = 3.2) {
  g.save();
  path();
  g.clip();
  g.strokeStyle = col;
  g.lineWidth = 1.1;
  g.lineCap = 'round';
  g.beginPath();
  for (const [x, y] of spots) {
    for (let k = -1; k <= 1; k++) {
      const ox = x + k * 1.8;
      const oy = y + Math.abs(k) * 0.8;
      g.moveTo(ox, oy);
      g.quadraticCurveTo(ox - len * 0.3, oy + len * 0.5, ox - len * 0.15, oy + len);
    }
  }
  g.stroke();
  g.restore();
}

function drawScarf(g, nodes, col, t) {
  // ribbon around the simulated centre line
  const top = [];
  const bot = [];
  nodes.forEach((n, i) => {
    const a = nodes[Math.min(i + 1, nodes.length - 1)];
    const b = nodes[Math.max(i - 1, 0)];
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const d = Math.hypot(dx, dy) || 1;
    const w = 4.2 - (i / nodes.length) * 1.2;
    top.push([n.x - (dy / d) * w, n.y + (dx / d) * w]);
    bot.push([n.x + (dy / d) * w, n.y - (dx / d) * w]);
  });
  g.beginPath();
  [...top, ...bot.reverse()].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = col;
  g.fill();
  g.strokeStyle = OUT;
  g.lineWidth = 2.2;
  g.stroke();
  // forked scarf tip
  const e = nodes[nodes.length - 1];
  const f = nodes[nodes.length - 2];
  g.save();
  g.translate(e.x, e.y);
  g.rotate(Math.atan2(e.y - f.y, e.x - f.x));
  g.beginPath(); g.moveTo(-2, -4); g.lineTo(9, -6 + Math.sin(t * 0.5) * 2); g.lineTo(5, 0); g.lineTo(9, 6); g.lineTo(-2, 4); g.closePath();
  g.fillStyle = col; g.fill(); g.strokeStyle = OUT; g.lineWidth = 1.8; g.stroke();
  g.restore();
}

// Tapered tail: thick at the base, thin at the curled tip.
function drawTail(g, nodes, pal) {
  const n = nodes.length;
  const seg = (i, w) => {
    g.lineWidth = w;
    g.beginPath(); g.moveTo(nodes[i].x, nodes[i].y); g.lineTo(nodes[i + 1].x, nodes[i + 1].y); g.stroke();
  };
  g.strokeStyle = OUT;
  for (let i = 0; i < n - 1; i++) seg(i, 10.5 - (i / (n - 1)) * 5);
  g.strokeStyle = pal.fur;
  for (let i = 0; i < n - 1; i++) seg(i, 6.6 - (i / (n - 1)) * 3.8);
  g.strokeStyle = pal.furLight;
  for (let i = 0; i < n - 3; i++) seg(i, 1.6);
  const tip = nodes[n - 1];
  const prev = nodes[n - 2];
  const ang = Math.atan2(tip.y - prev.y, tip.x - prev.x);
  for (const d of [-0.6, 0, 0.6]) tuft(g, tip.x, tip.y, ang + d, 5.5, pal.furDark);
  fill(g, () => { g.beginPath(); g.arc(tip.x, tip.y, 2.9, 0, Math.PI * 2); }, pal.furDark, 1.8);
}

function coconut(g, x, y, r, dark) {
  const base = dark ? '#53311a' : '#70432a';
  shaded(g, () => { g.beginPath(); g.ellipse(x, y, r, r * 1.15, 0, 0, Math.PI * 2); },
    base, [['#3c2312', x - r * 0.5, y + r * 0.5, r * 0.8, r * 0.9]], [['#a8724a', x + r * 0.25, y - r * 0.55, r * 0.45, r * 0.25]], 2.2);
  // husk fibres
  g.strokeStyle = 'rgba(30,15,5,0.55)'; g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(x - r * 0.5, y - r * 0.5); g.quadraticCurveTo(x - r * 0.1, y, x - r * 0.2, y + r * 0.6);
  g.moveTo(x + r * 0.35, y - r * 0.7); g.quadraticCurveTo(x + r * 0.6, y - r * 0.1, x + r * 0.35, y + r * 0.5);
  g.stroke();
  // metal nozzle
  const ny = y + r * 1.05;
  shaded(g, () => { g.beginPath(); g.moveTo(x - 3, ny - 1); g.lineTo(x + 3, ny - 1); g.lineTo(x + 4.2, ny + 4.5); g.lineTo(x - 4.2, ny + 4.5); g.closePath(); },
    '#8b8f94', [['#5e6266', x - 3, ny + 3, 3, 3]], [['#d9dde0', x + 1, ny, 1.2, 2]], 1.8);
}

function pack(g) {
  // bamboo frame
  shaded(g, () => { g.beginPath(); g.roundRect(-29, -20, 6, 31, 2); }, '#cdb860', [['#a8923e', -29, 0, 3, 20]], [], 2);
  g.strokeStyle = '#8a7a30'; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(-29, -9); g.lineTo(-23, -9); g.moveTo(-29, 2); g.lineTo(-23, 2); g.stroke();
  coconut(g, -31, -5, 8.6, true);
  coconut(g, -22, 0, 9.2, false);
}

function flame(g, x, y, t, power = 1) {
  const len = (22 + Math.sin(t * 1.4) * 4 + Math.random() * 6) * (0.4 + power * 0.6);
  const gr = g.createLinearGradient(0, y, 0, y + len);
  gr.addColorStop(0, '#ffffff');
  gr.addColorStop(0.35, '#bdeeff');
  gr.addColorStop(1, 'rgba(160,230,255,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(x - 4, y);
  g.quadraticCurveTo(x - 9, y + len * 0.55, x, y + len);
  g.quadraticCurveTo(x + 9, y + len * 0.55, x + 4, y);
  g.closePath();
  g.fill();
}

// [hipAngle, kneeBend] — 0 = straight down, + = forward
function legPose(run, thrust, ph, t, dead, crouch = 0) {
  if (dead) return [[1.2, 0.3], [0.9, 0.5]];
  if (crouch > 0) return [[0.2 + 0.9 * crouch, 0.3 + 1.9 * crouch], [0.7 * crouch, 0.3 + 1.8 * crouch]]; // knees absorb a hard landing
  if (run) {
    const s = Math.sin(ph);
    return [[0.15 + s * 0.8, 0.4 + Math.max(0, -s) * 1.2], [0.15 - s * 0.8, 0.4 + Math.max(0, s) * 1.2]];
  }
  if (thrust) return [[0.5, 1.2], [0.1, 0.9]]; // tucked, streamlined
  const sw = Math.sin(t * 0.1) * 0.1;
  return [[0.3 + sw, 0.7], [0 - sw, 0.9]];
}

// [shoulderAngle, elbowBend]
function armPose(run, thrust, ph, t, dead, vy = 0, cheer = 0) {
  if (dead) return [[-1.3, 0.3], [-1.7, 0.3]];
  if (cheer > 0) {
    // near arm pumps a fist overhead, far arm stays tucked
    const pump = Math.abs(Math.sin(t * 0.32)) * 0.45; // elbow yanks down and back: "Yes!"
    return [[0.15 + pump, 2.45 - pump * 0.4], [0.8, 0.9]];
  }
  if (!run && !thrust && vy > 4) {
    const w = Math.sin(t * 0.6) * 0.3; // arms up while dropping
    return [[2.6 + w, 0.3], [2.9 - w, 0.2]];
  }
  if (run) {
    const s = Math.sin(ph);
    return [[-s * 0.9, 0.9], [s * 0.9, 0.9]];
  }
  if (thrust) return [[1.7, -0.2], [1.3, -0.1]]; // superhero reach forward
  return [[0.9, 0.7], [0.6, 0.8]];
}

// Tapered two-segment limb ending in a grasping monkey hand or foot.
function limb(g, x, y, [a, bend], col, l1, l2, w, isLeg, pal, far) {
  const jx = x + Math.sin(a) * l1;
  const jy = y + Math.cos(a) * l1;
  const b = isLeg ? a - bend : a + bend;
  const ex = jx + Math.sin(b) * l2;
  const ey = jy + Math.cos(b) * l2;
  const w2 = w * 0.8;
  const seg = (x1, y1, x2, y2, lw) => { g.lineWidth = lw; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  // outlines first so the joint stays seamless
  g.strokeStyle = OUT;
  seg(x, y, jx, jy, w + 4);
  seg(jx, jy, ex, ey, w2 + 4);
  g.strokeStyle = col;
  seg(x, y, jx, jy, w);
  seg(jx, jy, ex, ey, w2);
  // soft highlight along the front edge
  if (!far) {
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    const ox = Math.cos(a) * w * 0.24;
    const oy = -Math.sin(a) * w * 0.24;
    seg(x + ox, y + oy, jx + ox, jy + oy, w * 0.28);
  }
  const skin = far ? shade_(pal.palm, 0.85) : pal.palm;
  g.save();
  g.translate(ex, ey);
  if (isLeg) {
    // long grasping foot: sole, big toe and toe creases
    g.rotate(-b * 0.4);
    fill(g, () => { g.beginPath(); g.ellipse(0.5, 2.6, 2.4, 1.8, 0.3, 0, Math.PI * 2); }, skin, 1.6);
    fill(g, () => { g.beginPath(); g.ellipse(4.5, 0, 8, 3.8, 0, 0, Math.PI * 2); }, skin, 2);
    g.strokeStyle = 'rgba(26,31,23,0.55)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(9, -2); g.lineTo(9, 2); g.moveTo(11, -1.6); g.lineTo(11, 1.6); g.stroke();
    // fur cuff over the ankle
    fill(g, () => { g.beginPath(); g.ellipse(-1, -2.4, 3.6, 2.4, 0, Math.PI, 0); g.closePath(); }, col, 1.6);
  } else {
    // hand along the forearm: palm, thumb and curled fingers
    g.rotate(Math.atan2(Math.cos(b), Math.sin(b)));
    fill(g, () => { g.beginPath(); g.ellipse(2.2, -3.2, 1.9, 1.4, -0.5, 0, Math.PI * 2); }, skin, 1.5);
    fill(g, () => { g.beginPath(); g.ellipse(3.4, 0, 4.6, 3.6, 0, 0, Math.PI * 2); }, skin, 1.9);
    g.strokeStyle = 'rgba(26,31,23,0.55)'; g.lineWidth = 0.9;
    g.beginPath(); g.moveTo(5.8, -1.8); g.lineTo(7.2, -1.2); g.moveTo(6.2, 0.4); g.lineTo(7.7, 0.6); g.moveTo(5.8, 2.2); g.lineTo(7.1, 2.6); g.stroke();
  }
  g.restore();
}

function shade_(c, f) {
  // shade() for either "#hex" or "rgb(...)" inputs
  if (c[0] === '#') return shade(c, f);
  const [r, gg, b] = c.match(/\d+/g).map(Number);
  return `rgb(${Math.round(r * f)},${Math.round(gg * f)},${Math.round(b * f)})`;
}

function head(g, p, dead, skin, pal, t) {
  g.save();
  // nod to the music: a firm nod on the beat while running, a gentle sway in the air
  const beat = (t * p.bpm) / 3600; // beats elapsed (60 steps per second)
  let nod = 0;
  if (!dead) nod = p.onFloor ? Math.pow(Math.abs(Math.sin(beat * Math.PI)), 3) * 0.16 : Math.sin(beat * Math.PI * 2) * 0.035;
  g.translate(4, -21);   // pivot at the neck
  g.rotate(nod);
  g.translate(3, -9);
  g.rotate(-0.05);
  g.scale(1.25, 1.25);

  // skull, darker toward the back
  const skull = () => {
    g.beginPath();
    g.moveTo(-10, -10);
    g.quadraticCurveTo(-2, -18.5, 10, -13.5);
    g.quadraticCurveTo(16, -8, 15, 0);
    g.lineTo(-11, 8);
    g.quadraticCurveTo(-15.5, -2, -10, -10);
    g.closePath();
  };
  // swept-back fur at the back and top of the head
  for (const [x, y, a, l] of [[-12.5, -6, -2.7, 3.4], [-14, 0, -3.0, 3.2]]) tuft(g, x, y, a, l, pal.fur);
  shaded(g, skull, pal.fur, [[pal.furDark, -12, 3, 7, 10]], [[pal.furLight, 2, -14.5, 7, 2.6]], 2.2);
  furStrokes(g, skull, pal.furDark, [[-9, -4], [-5, -11], [-11, 3]], 2.6);
  // round ear with a shaded inner bowl
  shaded(g, () => { g.beginPath(); g.ellipse(-7, 0, 5, 6, -0.2, 0, Math.PI * 2); }, pal.fur, [[pal.furDark, -9, 2, 3, 5]], [], 2);
  fill(g, () => { g.beginPath(); g.ellipse(-6.4, 0.6, 2.7, 3.7, -0.2, 0, Math.PI * 2); }, pal.faceDark, 1.1);
  // face mask + forward muzzle, shaded under the jaw
  const mask = () => {
    g.beginPath();
    g.moveTo(-3, -6);
    g.quadraticCurveTo(6, -11, 13, -6);
    g.quadraticCurveTo(22, -2, 21, 5);
    g.quadraticCurveTo(19, 12, 9, 12);
    g.quadraticCurveTo(-4, 12, -5, 3);
    g.quadraticCurveTo(-6, -3, -3, -6);
    g.closePath();
  };
  shaded(g, mask, pal.face, [[pal.faceDark, 6, 13, 13, 4.5], [pal.faceDark, -6, 4, 3, 8]], [[pal.faceLight, 16, -1.5, 4.5, 2.4]], 2);

  // eyes hidden behind cool sunglasses
  const falling = !p.onFloor && p.vy > 6 && !p.thrusting && !dead;
  if (dead) {
    // X eyes, shades knocked crooked down onto the muzzle
    g.strokeStyle = OUT; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(5, -5); g.lineTo(11, 1); g.moveTo(11, -5); g.lineTo(5, 1); g.stroke();
    g.save();
    g.translate(3, 6);
    g.rotate(0.35);
    sunglasses(g, t, false);
    g.restore();
  } else {
    // brow peeking over the frame: raised when dropping, flat and confident otherwise
    g.strokeStyle = pal.furDeep; g.lineWidth = 2.8;
    g.beginPath();
    if (falling) { g.moveTo(3, -11); g.quadraticCurveTo(8, -14, 14, -11); }
    else { g.moveTo(3, -9); g.lineTo(14, -7.5); }
    g.stroke();
    sunglasses(g, t, p.thrusting);
  }
  // headphones over the ear, drawn after the shades so the arm tucks under the cup
  headphones(g, skin.band, beat, dead);

  // nostrils
  g.fillStyle = OUT;
  g.beginPath(); g.ellipse(19, 3, 1.1, 0.8, 0.4, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(16.6, 3.6, 0.8, 0.6, 0.4, 0, Math.PI * 2); g.fill();

  // mouth
  g.strokeStyle = OUT; g.lineWidth = 1.8;
  g.beginPath();
  if (dead) { g.moveTo(9, 9); g.quadraticCurveTo(13, 7, 17, 9); }
  else if (falling) { g.ellipse(14, 9, 2, 1.6, 0, 0, Math.PI * 2); }
  else if (p.thrusting || p.cheerT > 0 || p.flipT > 0) {
    // confident grin
    g.moveTo(8, 7); g.quadraticCurveTo(14, 11, 19, 6.5); g.stroke();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.moveTo(10, 7.6); g.quadraticCurveTo(14, 9.6, 17.5, 7.2); g.lineTo(17, 6.6); g.quadraticCurveTo(14, 8, 10.4, 7); g.closePath(); g.fill();
    g.beginPath();
  } else { g.moveTo(10, 8.5); g.quadraticCurveTo(15, 9.5, 18.5, 6.5); } // smirk
  g.stroke();

  g.restore();
}

// Over-ear headphones: band over the crown, a padded cup on the near ear, and a light that pulses on the beat.
function headphones(g, accent, beat, dead) {
  const band = () => { g.beginPath(); g.moveTo(-8.5, -4); g.quadraticCurveTo(-10.5, -23, 7.5, -16.5); };
  g.lineCap = 'round';
  g.strokeStyle = OUT; g.lineWidth = 5.4; band(); g.stroke();
  g.strokeStyle = '#2f333b'; g.lineWidth = 2.8; band(); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 0.9;
  g.beginPath(); g.moveTo(-8.6, -10); g.quadraticCurveTo(-8.4, -18.6, 0, -18.8); g.stroke();
  // cushion against the head, then the shell
  fill(g, () => { g.beginPath(); g.ellipse(-5.8, 0.6, 4, 6.6, -0.2, 0, Math.PI * 2); }, '#1d2025', 1.6);
  shaded(g, () => { g.beginPath(); g.ellipse(-8, 0.6, 4.8, 6.4, -0.2, 0, Math.PI * 2); },
    '#363b44', [['#24272d', -10.5, 3.5, 3, 5]], [['#737a86', -6.8, -3, 2, 1.3]], 2);
  // coloured ring that matches the scarf
  g.strokeStyle = accent; g.lineWidth = 1.5;
  g.beginPath(); g.ellipse(-8, 0.6, 2.8, 4, -0.2, 0, Math.PI * 2); g.stroke();
  // beat light: flashes on each beat, then fades
  const pulse = dead ? 0 : Math.pow(1 - (beat % 1), 3);
  g.save();
  g.globalAlpha *= 0.35 + pulse * 0.65;
  g.fillStyle = accent;
  g.beginPath(); g.arc(-8, 0.6, 1.2 + pulse * 0.7, 0, Math.PI * 2); g.fill();
  g.restore();
}

// Dark mirrored shades in 3/4 view: near lens, a peek of the far lens, and the arm to the ear.
function sunglasses(g, t, shine) {
  // arm back to the ear
  g.strokeStyle = OUT; g.lineWidth = 2.4;
  g.beginPath(); g.moveTo(2, -5); g.lineTo(-5, -2.5); g.stroke();
  const lens = (path) => {
    path();
    const gr = g.createLinearGradient(0, -7, 0, 2);
    gr.addColorStop(0, '#141a2e');
    gr.addColorStop(0.55, '#2c3a78');
    gr.addColorStop(1, '#6a4fb0');
    g.fillStyle = gr;
    g.fill();
    g.strokeStyle = OUT;
    g.lineWidth = 2;
    g.stroke();
  };
  // far lens peeking past the nose bridge
  lens(() => { g.beginPath(); g.moveTo(16.5, -5.8); g.lineTo(21, -5.6); g.quadraticCurveTo(21.5, -1, 19.5, 0.5); g.quadraticCurveTo(17, 0.6, 16.5, -2); g.closePath(); });
  // bridge
  g.strokeStyle = OUT; g.lineWidth = 2;
  g.beginPath(); g.moveTo(14.5, -5.2); g.quadraticCurveTo(15.5, -6.2, 16.8, -5.2); g.stroke();
  // near lens
  const near = () => { g.beginPath(); g.moveTo(1.5, -6.5); g.lineTo(15, -6.2); g.quadraticCurveTo(15.6, -0.5, 12.5, 1.6); g.quadraticCurveTo(6, 2.6, 3, 0.8); g.quadraticCurveTo(1, -2, 1.5, -6.5); g.closePath(); };
  lens(near);
  // thick top bar
  g.strokeStyle = OUT; g.lineWidth = 3.2;
  g.beginPath(); g.moveTo(1.2, -6.6); g.lineTo(15.2, -6.2); g.moveTo(16.4, -5.9); g.lineTo(21.2, -5.7); g.stroke();
  // glint: sweeps across while flying, sits still otherwise
  g.save();
  near();
  g.clip();
  const gx = shine ? ((t * 0.6) % 30) - 8 : 5;
  g.fillStyle = 'rgba(255,255,255,0.75)';
  g.beginPath(); g.moveTo(gx, -7); g.lineTo(gx + 3, -7); g.lineTo(gx - 2, 3); g.lineTo(gx - 5, 3); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.beginPath(); g.moveTo(gx + 5, -7); g.lineTo(gx + 6.5, -7); g.lineTo(gx + 1.5, 3); g.lineTo(gx, 3); g.closePath(); g.fill();
  g.restore();
}

export function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f);
  const gg = Math.round(((n >> 8) & 255) * f);
  const b = Math.round((n & 255) * f);
  return `rgb(${r},${gg},${b})`;
}
