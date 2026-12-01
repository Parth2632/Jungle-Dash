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
    const c = Math.cos(this.rot);
    const s = Math.sin(this.rot);
    return [this.x + ax * c - ay * s, this.y + p.bob + ax * s + ay * c];
  }

  // Spring/verlet simulation for the tail and scarf. Called once per game step.
  secondary(speed) {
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

    g.save();
    g.globalAlpha = alpha;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    // scarf and tail are simulated in screen space, drawn behind the body
    if (this.chainsReady) {
      drawScarf(g, this.scarf, skin.band, t);
      drawTail(g, this.tail, skin.fur);
    }

    g.translate(this.x, this.y + bob);
    g.rotate(this.rot);
    g.translate(0, FOOT * (1 - sy));
    g.scale(S * sx, S * sy);

    const fur = skin.fur;
    const back = shade(fur, 0.72);

    // jetpack: two coconut thrusters on a bamboo frame
    if (this.power > 0.05) { flame(g, -31, 8, t, this.power); flame(g, -21, 12, t + 7, this.power); }
    pack(g);

    // far limbs
    const crouch = run && this.landT < 10 ? 1 - this.landT / 10 : 0;
    const legs = legPose(run, this.thrusting, ph, t, dead, crouch);
    const arms = armPose(run, this.thrusting, ph, t, dead, this.vy);
    limb(g, -4, 12, legs[1], back, 15, 15, 8, true, skin.face);
    limb(g, -2, -8, arms[1], back, 13, 13, 7, false, skin.face);

    // lean torso, leaning forward
    fill(g, () => {
      g.beginPath();
      g.moveTo(-12, -14);
      g.quadraticCurveTo(-4, -24, 10, -16);
      g.quadraticCurveTo(18, 0, 10, 16);
      g.quadraticCurveTo(-2, 22, -12, 12);
      g.quadraticCurveTo(-18, 0, -12, -14);
      g.closePath();
    }, fur);
    g.fillStyle = skin.face;
    g.beginPath(); g.ellipse(6, 2, 6.5, 12, 0.25, 0, Math.PI * 2); g.fill();
    // fur shading along the back
    g.strokeStyle = back; g.lineWidth = 3;
    g.beginPath(); g.moveTo(-12, -8); g.quadraticCurveTo(-15, 2, -10, 12); g.stroke();
    // harness strap
    g.strokeStyle = OUT; g.lineWidth = 5;
    g.beginPath(); g.moveTo(-14, -12); g.lineTo(12, 10); g.stroke();
    g.strokeStyle = '#3b2b1d'; g.lineWidth = 2.6;
    g.beginPath(); g.moveTo(-14, -12); g.lineTo(12, 10); g.stroke();
    g.fillStyle = '#c9a24a';
    g.fillRect(-2, -3, 4, 4);

    // near leg
    limb(g, 4, 12, legs[0], fur, 15, 15, 9, true, skin.face);

    head(g, this, dead, skin, t);

    // near arm
    limb(g, 6, -8, arms[0], fur, 13, 13, 8, false, skin.face);
    g.restore();
  }
}

// ---------------- drawing helpers ----------------
function fill(g, path, col, w = 2.6) {
  path();
  g.fillStyle = col;
  g.fill();
  g.strokeStyle = OUT;
  g.lineWidth = w;
  g.stroke();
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
  g.lineWidth = 2.4;
  g.stroke();
  // forked scarf tip
  const e = nodes[nodes.length - 1];
  const f = nodes[nodes.length - 2];
  g.save();
  g.translate(e.x, e.y);
  g.rotate(Math.atan2(e.y - f.y, e.x - f.x));
  g.beginPath(); g.moveTo(-2, -4); g.lineTo(9, -6 + Math.sin(t * 0.5) * 2); g.lineTo(5, 0); g.lineTo(9, 6); g.lineTo(-2, 4); g.closePath();
  g.fillStyle = col; g.fill(); g.strokeStyle = OUT; g.lineWidth = 2; g.stroke();
  g.restore();
}

function drawTail(g, nodes, fur) {
  const path = () => {
    g.beginPath();
    g.moveTo(nodes[0].x, nodes[0].y);
    for (let i = 1; i < nodes.length - 1; i++) {
      const mx = (nodes[i].x + nodes[i + 1].x) / 2;
      const my = (nodes[i].y + nodes[i + 1].y) / 2;
      g.quadraticCurveTo(nodes[i].x, nodes[i].y, mx, my);
    }
    const l = nodes[nodes.length - 1];
    g.lineTo(l.x, l.y);
  };
  path(); g.strokeStyle = OUT; g.lineWidth = 8.5; g.stroke();
  path(); g.strokeStyle = fur; g.lineWidth = 4.6; g.stroke();
}

function pack(g) {
  // bamboo frame
  fill(g, () => { g.beginPath(); g.roundRect(-30, -20, 6, 30, 2); }, '#c8b45a', 2.2);
  g.strokeStyle = '#8a7a30'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(-30, -8); g.lineTo(-24, -8); g.moveTo(-30, 2); g.lineTo(-24, 2); g.stroke();
  // coconut thrusters
  for (const [x, y, r] of [[-31, -6, 9.5], [-21, -1, 9]]) {
    fill(g, () => { g.beginPath(); g.ellipse(x, y, r, r * 1.15, 0, 0, Math.PI * 2); }, '#6b4024', 2.4);
    g.strokeStyle = '#4a2a14'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(x - r * 0.5, y - r * 0.6); g.lineTo(x + r * 0.2, y + r * 0.4); g.moveTo(x + r * 0.4, y - r * 0.7); g.lineTo(x + r * 0.5, y + r * 0.2); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.22)';
    g.beginPath(); g.ellipse(x - r * 0.35, y - r * 0.45, r * 0.25, r * 0.15, -0.6, 0, Math.PI * 2); g.fill();
    fill(g, () => { g.beginPath(); g.roundRect(x - 4, y + r * 1.05, 8, 5, 1.5); }, '#3a3530', 2);
  }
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
function armPose(run, thrust, ph, t, dead, vy = 0) {
  if (dead) return [[-1.3, 0.3], [-1.7, 0.3]];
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

function limb(g, x, y, [a, bend], col, l1, l2, w, isLeg, palm) {
  const jx = x + Math.sin(a) * l1;
  const jy = y + Math.cos(a) * l1;
  const b = isLeg ? a - bend : a + bend;
  const ex = jx + Math.sin(b) * l2;
  const ey = jy + Math.cos(b) * l2;
  g.strokeStyle = OUT; g.lineWidth = w + 4;
  g.beginPath(); g.moveTo(x, y); g.lineTo(jx, jy); g.lineTo(ex, ey); g.stroke();
  g.strokeStyle = col; g.lineWidth = w;
  g.beginPath(); g.moveTo(x, y); g.lineTo(jx, jy); g.lineTo(ex, ey); g.stroke();
  if (isLeg) {
    g.save();
    g.translate(ex, ey);
    g.rotate(-b * 0.4);
    fill(g, () => { g.beginPath(); g.ellipse(4, 0, 7, 3.6, 0, 0, Math.PI * 2); }, shade(palm, 0.85), 2.2);
    g.restore();
  } else {
    fill(g, () => { g.beginPath(); g.arc(ex + Math.sin(b) * 1.5, ey + Math.cos(b) * 1.5, 4, 0, Math.PI * 2); }, shade(palm, 0.85), 2);
  }
}

function head(g, p, dead, skin, t) {
  g.save();
  g.translate(7, -30);
  g.rotate(-0.05);
  g.scale(1.25, 1.25);

  // skull: rounded, slightly elongated
  fill(g, () => {
    g.beginPath();
    g.moveTo(-10, -10);
    g.quadraticCurveTo(-2, -18, 10, -13);
    g.quadraticCurveTo(16, -8, 15, 0);
    g.lineTo(-11, 8);
    g.quadraticCurveTo(-15, -2, -10, -10);
    g.closePath();
  }, skin.fur);
  // round monkey ear on the side of the head
  fill(g, () => { g.beginPath(); g.ellipse(-7, 0, 5, 6, -0.2, 0, Math.PI * 2); }, skin.fur, 2.2);
  g.fillStyle = shade(skin.face, 0.85);
  g.beginPath(); g.ellipse(-6.5, 0.5, 2.6, 3.6, -0.2, 0, Math.PI * 2); g.fill();
  // face mask + forward muzzle
  fill(g, () => {
    g.beginPath();
    g.moveTo(-3, -6);
    g.quadraticCurveTo(6, -11, 13, -6);
    g.quadraticCurveTo(22, -2, 21, 5);
    g.quadraticCurveTo(19, 12, 9, 12);
    g.quadraticCurveTo(-4, 12, -5, 3);
    g.quadraticCurveTo(-6, -3, -3, -6);
    g.closePath();
  }, skin.face, 2.2);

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
    g.strokeStyle = OUT; g.lineWidth = 2.6;
    g.beginPath();
    if (falling) { g.moveTo(3, -11); g.quadraticCurveTo(8, -14, 14, -11); }
    else { g.moveTo(3, -9); g.lineTo(14, -7.5); }
    g.stroke();
    sunglasses(g, t, p.thrusting);
  }

  // nostril
  g.fillStyle = OUT;
  g.beginPath(); g.ellipse(19, 3, 1.1, 0.8, 0.4, 0, Math.PI * 2); g.fill();

  // mouth
  g.strokeStyle = OUT; g.lineWidth = 1.8;
  g.beginPath();
  if (dead) { g.moveTo(9, 9); g.quadraticCurveTo(13, 7, 17, 9); }
  else if (falling) { g.ellipse(14, 9, 2, 1.6, 0, 0, Math.PI * 2); }
  else if (p.thrusting) {
    // confident grin
    g.moveTo(8, 7); g.quadraticCurveTo(14, 11, 19, 6.5); g.stroke();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.moveTo(10, 7.6); g.quadraticCurveTo(14, 9.6, 17.5, 7.2); g.lineTo(17, 6.6); g.quadraticCurveTo(14, 8, 10.4, 7); g.closePath(); g.fill();
    g.beginPath();
  } else { g.moveTo(10, 8.5); g.quadraticCurveTo(15, 9.5, 18.5, 6.5); } // smirk
  g.stroke();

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
