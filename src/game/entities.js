import { W, H, FLOOR, CEIL, viewLeft, viewRight } from './constants';
import { glow, drawGlow, bake, stamp } from './sprites';

const OUT = '#1f2a1a';
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

function segDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

// Soft red glow drawn behind every hazard so it reads against any biome.
function dangerGlow(g, x, y, r) {
  drawGlow(g, glow('255,60,40', 0.38, 0.3), x, y, r);
}

// The banana and its glow are pre-rendered once (see sprites.js) and stamped every frame.
let bananaSprite = null;
const bananaGlow = () => glow('255,248,150', 0.85, 0.13);

// ---------------- bananas (the currency) ----------------
export class Banana {
  constructor(x, y) {
    this.kind = 'banana';
    this.x = x;
    this.y = y;
    this.t = Math.random() * 100;
    this.dead = false;
  }
  update(sp, p, pull) {
    this.t++;
    this.x -= sp;
    if (pull) {
      const d = dist(this.x, this.y, p.x, p.y);
      if (d < pull) {
        const k = Math.min(1, 14 / d);
        this.x += (p.x - this.x) * k;
        this.y += (p.y - this.y) * k;
      }
    }
  }
  get gone() { return this.x < -40; }
  touches(p) { return dist(this.x, this.y, p.x, p.y) < p.r + 16; }
  draw(g) {
    const flip = Math.cos(this.t * 0.07);
    const pulse = 1 + Math.sin(this.t * 0.12) * 0.12;
    drawGlow(g, bananaGlow(), this.x, this.y, 30 * pulse);
    if (!bananaSprite) bananaSprite = bake(100, 100, 50, 50, (bg) => { bg.rotate(-0.35); drawBanana(bg, 1.45); });
    g.save();
    g.translate(this.x, this.y);
    g.scale(Math.sign(flip) * Math.max(0.15, Math.abs(flip)), 1);
    stamp(g, bananaSprite);
    g.restore();
  }
}

export function drawBanana(g, s = 1) {
  g.save();
  g.scale(s, s);
  g.translate(0, -6);
  g.lineJoin = 'round';
  const shape = () => {
    g.beginPath();
    g.arc(0, -14, 26, Math.PI * 0.22, Math.PI * 0.78);
    g.arc(0, -24, 26, Math.PI * 0.74, Math.PI * 0.26, true);
    g.closePath();
  };
  shape();
  g.fillStyle = '#ffe14a';
  g.fill();
  g.strokeStyle = '#3a2600';
  g.lineWidth = 3;
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.6)';
  g.lineWidth = 2;
  g.beginPath(); g.arc(0, -18, 26, Math.PI * 0.35, Math.PI * 0.6); g.stroke();
  // brown tips
  g.fillStyle = '#5a3a12';
  g.beginPath(); g.arc(Math.cos(Math.PI * 0.78) * 26 - 1, -14 + Math.sin(Math.PI * 0.78) * 26 - 3, 2.6, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(Math.cos(Math.PI * 0.22) * 26 + 1, -14 + Math.sin(Math.PI * 0.22) * 26 - 3, 2, 0, Math.PI * 2); g.fill();
  g.restore();
}

// ---------------- power-ups ----------------
export const POWER_TYPES = ['shield', 'magnet', 'turbo', 'double', 'lift'];
export const POWER_COLORS = { shield: '#3fcf5a', magnet: '#ff4f6d', turbo: '#ff5a1f', double: '#ffd23f', lift: '#4fd2e0' };

export class PowerUp {
  constructor(x, y, type) {
    this.kind = 'power';
    this.type = type;
    this.x = x;
    this.y0 = y;
    this.y = y;
    this.t = 0;
    this.dead = false;
  }
  update(sp) {
    this.t++;
    this.x -= sp * 0.85;
    this.y = this.y0 + Math.sin(this.t * 0.06) * 26;
  }
  get gone() { return this.x < -60; }
  touches(p) { return dist(this.x, this.y, p.x, p.y) < p.r + 28; }
  draw(g) {
    const c = POWER_COLORS[this.type];
    const pulse = 1 + Math.sin(this.t * 0.15) * 0.06;
    g.save();
    g.translate(this.x, this.y);
    g.scale(pulse, pulse);
    // floating in a big dewdrop bubble
    const gr = g.createRadialGradient(-8, -10, 4, 0, 0, 32);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)');
    gr.addColorStop(1, c + '66');
    g.fillStyle = gr;
    g.beginPath(); g.arc(0, 0, 30, 0, Math.PI * 2); g.fill();
    g.strokeStyle = c;
    g.lineWidth = 4;
    g.stroke();
    drawPowerIcon(g, this.type, c);
    g.restore();
  }
}

export function drawPowerIcon(g, type, c) {
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = OUT;
  g.lineWidth = 3;
  g.fillStyle = c;
  switch (type) {
    case 'shield': // big leaf
      g.beginPath();
      g.moveTo(-12, 14); g.quadraticCurveTo(-18, -10, 12, -16); g.quadraticCurveTo(16, 10, -12, 14); g.closePath();
      g.fill(); g.stroke();
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(-14, 17); g.quadraticCurveTo(-2, 2, 10, -12); g.stroke();
      break;
    case 'magnet':
      g.lineWidth = 11;
      g.beginPath(); g.arc(0, -2, 10, Math.PI, 0, true); g.lineTo(10, 10); g.moveTo(-10, -2); g.lineTo(-10, 10); g.stroke();
      g.lineWidth = 6;
      g.strokeStyle = c;
      g.beginPath(); g.arc(0, -2, 10, Math.PI, 0, true); g.lineTo(10, 8); g.moveTo(-10, -2); g.lineTo(-10, 8); g.stroke();
      g.fillStyle = '#ffd93b';
      g.fillRect(-13, 7, 6, 7); g.fillRect(7, 7, 6, 7);
      break;
    case 'turbo': // hot chili pepper
      g.beginPath();
      g.moveTo(-8, -10); g.quadraticCurveTo(14, -12, 12, 4); g.quadraticCurveTo(8, 16, -6, 18);
      g.quadraticCurveTo(4, 8, 2, 0); g.quadraticCurveTo(-4, -4, -8, -10); g.closePath();
      g.fill(); g.stroke();
      g.fillStyle = '#3fcf5a';
      g.beginPath(); g.ellipse(-8, -12, 6, 4, -0.3, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(-10, -15); g.quadraticCurveTo(-14, -20, -10, -22); g.stroke();
      break;
    case 'double':
      g.font = '800 22px Fredoka, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 5;
      g.strokeText('x2', 0, 1);
      g.fillText('x2', 0, 1);
      break;
    case 'lift': // parrot feather
      g.beginPath();
      g.moveTo(-14, 14); g.quadraticCurveTo(-12, -8, 14, -16); g.quadraticCurveTo(10, 6, -14, 14); g.closePath();
      g.fill(); g.stroke();
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(-17, 17); g.lineTo(10, -12); g.stroke();
      break;
    default:
      break;
  }
}

// ---------------- hazards ----------------

// Thorny vine strung between two wooden knots. Can also spin like a thrown branch.
export class ThornVine {
  constructor(x, y, len, ang, rot = 0) {
    this.kind = 'vine';
    this.hazard = true;
    this.x = x;
    this.y = y;
    this.len = len;
    this.ang = ang;
    this.rot = rot;
    this.t = Math.random() * 100;
    this.minD = Infinity;
    this.dead = false;
    // keep the whole vine inside the play area
    const half = len / 2;
    this.y = Math.max(CEIL + 30 + Math.abs(Math.sin(ang)) * half, Math.min(FLOOR - 30 - Math.abs(Math.sin(ang)) * half, y));
    if (rot) this.y = Math.max(CEIL + 30 + half, Math.min(FLOOR - 30 - half, y));
  }
  ends() {
    const c = (Math.cos(this.ang) * this.len) / 2;
    const s = (Math.sin(this.ang) * this.len) / 2;
    return [this.x - c, this.y - s, this.x + c, this.y + s];
  }
  update(sp) { this.t++; this.x -= sp; this.ang += this.rot; }
  get right() { return this.x + this.len / 2 + 20; }
  get gone() { return this.right < -40; }
  distTo(p) { const [a, b, c, d] = this.ends(); return segDist(p.x, p.y, a, b, c, d); }
  hits(p) { return this.distTo(p) < p.r + 4; }
  draw(g) {
    const [x1, y1, x2, y2] = this.ends();
    const nx = -Math.sin(this.ang);
    const ny = Math.cos(this.ang);
    const n = Math.max(6, (this.len / 16) | 0);
    // points along a gently swaying vine
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const w = Math.sin(k * Math.PI) * Math.sin(this.t * 0.08 + k * 6) * 5;
      pts.push([x1 + (x2 - x1) * k + nx * w, y1 + (y2 - y1) * k + ny * w]);
    }
    const line = () => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };
    g.lineCap = 'round';
    g.lineJoin = 'round';
    // red danger halo along the whole vine
    line(); g.strokeStyle = 'rgba(255,50,40,0.28)'; g.lineWidth = 46; g.stroke();
    line(); g.strokeStyle = 'rgba(255,50,40,0.25)'; g.lineWidth = 30; g.stroke();
    // thorns
    g.fillStyle = '#ff3b2a';
    g.strokeStyle = OUT;
    g.lineWidth = 2.5;
    for (let i = 1; i < n; i++) {
      const [x, y] = pts[i];
      const side = i % 2 ? 1 : -1;
      const tx = x + nx * side * 20;
      const ty = y + ny * side * 20;
      const ax = Math.cos(this.ang) * 6;
      const ay = Math.sin(this.ang) * 6;
      g.beginPath(); g.moveTo(x - ax, y - ay); g.lineTo(tx, ty); g.lineTo(x + ax, y + ay); g.closePath();
      g.fill(); g.stroke();
    }
    // vine body
    line(); g.strokeStyle = OUT; g.lineWidth = 15; g.stroke();
    line(); g.strokeStyle = '#6a2a3a'; g.lineWidth = 10; g.stroke();
    line(); g.strokeStyle = 'rgba(255,140,150,0.55)'; g.lineWidth = 2; g.stroke();
    // a few withered leaves
    g.fillStyle = '#b5532e';
    for (let i = 2; i < n; i += 3) {
      const [x, y] = pts[i];
      g.save();
      g.translate(x, y);
      g.rotate(this.ang + (i % 2 ? 0.8 : -0.8));
      g.beginPath(); g.ellipse(8, 0, 8, 3.5, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = OUT; g.lineWidth = 1.5; g.stroke();
      g.restore();
    }
    // wooden knot anchors
    for (const [x, y] of [[x1, y1], [x2, y2]]) {
      g.fillStyle = '#8a5a34';
      g.strokeStyle = OUT;
      g.lineWidth = 3;
      g.beginPath(); g.arc(x, y, 16, 0, Math.PI * 2); g.fill(); g.stroke();
      g.strokeStyle = '#5e3a1e';
      g.lineWidth = 2;
      g.beginPath(); g.arc(x, y, 10, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(x, y, 4.5, 0, Math.PI * 2); g.stroke();
    }
  }
}

// Angry hornet: buzzes at the edge (homing on the player), then charges across.
export class Hornet {
  constructor(y, delay = 0, homing = true) {
    this.kind = 'hornet';
    this.hazard = true;
    this.y = y;
    this.x = W + 70;
    this.t = -delay;
    this.warn = 70;
    this.homing = homing;
    this.minD = Infinity;
    this.dead = false;
    this.warned = false;
  }
  update(sp, p, sfx) {
    this.t++;
    if (this.t < 0) return;
    if (this.t < this.warn) {
      if (!this.warned) { this.warned = true; sfx && sfx.warn(); }
      if (this.homing && this.t < this.warn - 20) this.y += (p.y - this.y) * 0.05;
      this.y = Math.max(CEIL + 30, Math.min(FLOOR - 30, this.y));
    } else {
      this.x -= sp + 10;
    }
  }
  get active() { return this.t >= this.warn; }
  get right() { return this.x + 30; }
  get gone() { return this.x < -80; }
  distTo(p) { return this.active ? dist(this.x, this.y, p.x, p.y) : Infinity; }
  hits(p) { return this.active && this.distTo(p) < p.r + 20; }
  draw(g) {
    if (this.t < 0) return;
    if (!this.active) {
      // wooden warning sign
      const blink = Math.floor(this.t / 6) % 2 === 0;
      const sx = viewRight() - 46; // pinned to the visible right edge
      g.strokeStyle = OUT;
      g.lineWidth = 3;
      g.fillStyle = blink ? '#ffd23f' : '#ff8a3d';
      g.beginPath();
      g.moveTo(sx, this.y - 24); g.lineTo(sx + 26, this.y + 20); g.lineTo(sx - 26, this.y + 20); g.closePath();
      g.fill(); g.stroke();
      g.fillStyle = OUT;
      g.font = '800 26px Fredoka, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('!', sx, this.y + 6);
      return;
    }
    dangerGlow(g, this.x + 8, this.y, 58);
    g.save();
    g.translate(this.x, this.y + Math.sin(this.t * 0.6) * 3);
    g.scale(1.3, 1.3);
    const x = 0;
    const y = 0;
    g.lineJoin = 'round';
    g.strokeStyle = OUT;
    g.lineWidth = 3;
    // wings (blurry flap)
    const flap = Math.abs(Math.sin(this.t * 1.1));
    g.fillStyle = 'rgba(220,245,255,0.75)';
    for (const dx of [2, 12]) {
      g.beginPath(); g.ellipse(x + dx, y - 16 - flap * 4, 9, 15 * (0.5 + flap * 0.5), 0.5, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    // stinger
    g.fillStyle = OUT;
    g.beginPath(); g.moveTo(x + 26, y - 4); g.lineTo(x + 40, y + 2); g.lineTo(x + 26, y + 6); g.fill();
    // striped abdomen
    g.save();
    g.beginPath(); g.ellipse(x + 12, y + 1, 17, 12, 0.1, 0, Math.PI * 2);
    g.fillStyle = '#ffc61a'; g.fill();
    g.clip();
    g.fillStyle = OUT;
    for (const sx of [4, 14, 24]) g.fillRect(x + sx, y - 14, 5, 30);
    g.restore();
    g.beginPath(); g.ellipse(x + 12, y + 1, 17, 12, 0.1, 0, Math.PI * 2); g.stroke();
    // head
    g.fillStyle = '#ffc61a';
    g.beginPath(); g.arc(x - 10, y - 1, 11, 0, Math.PI * 2); g.fill(); g.stroke();
    // angry eye + brow
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(x - 14, y - 3, 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = OUT;
    g.beginPath(); g.arc(x - 16, y - 2, 2.5, 0, Math.PI * 2); g.fill();
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(x - 20, y - 10); g.lineTo(x - 9, y - 6); g.stroke();
    // antennae
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(x - 12, y - 11); g.quadraticCurveTo(x - 18, y - 22, x - 24, y - 20); g.stroke();
    g.restore();
  }
}

// Giant python that lunges out of a bush and shoots across a whole lane.
export class Python {
  constructor(y, delay = 0) {
    this.kind = 'snake';
    this.hazard = true;
    this.y = y;
    this.t = -delay;
    this.warnT = 75;
    this.fireT = 48;
    this.dead = false;
    this.nearChecked = false;
  }
  update(sp, p, sfx) {
    this.t++;
    if (this.t === 1 && sfx) sfx.warn();
    if (this.t === this.warnT && sfx) sfx.hiss();
  }
  get firing() { return this.t >= this.warnT && this.t < this.warnT + this.fireT; }
  get gone() { return this.t > this.warnT + this.fireT + 30; }
  // head sweeps from the right bush to off-screen left in ~12 frames
  get headX() { return W + 30 - Math.max(0, this.t - this.warnT) * 110; }
  get tailX() { return W + 30 - Math.max(0, this.t - this.warnT - this.fireT) * 70; }
  distTo(p) { return this.firing && p.x + p.r > this.headX ? Math.abs(p.y - this.y) : Infinity; }
  hits(p) { return this.firing && p.x + p.r > this.headX - 20 && Math.abs(p.y - this.y) < p.r * 0.8 + 10; }
  draw(g) {
    if (this.t < 0) return;
    const end = this.warnT + this.fireT;
    let slide = 1;
    if (this.t < 16) slide = this.t / 16;
    else if (this.t > end) slide = Math.max(0, 1 - (this.t - end) / 26);
    const out = this.t >= this.warnT;

    if (!out) {
      // rustling warning line
      const k = this.t / this.warnT;
      g.strokeStyle = `rgba(255,40,30,${0.5 + 0.5 * (Math.floor(this.t / 5) % 2)})`;
      g.lineWidth = 3 + k * 5;
      g.setLineDash([18, 14]);
      g.beginPath(); g.moveTo(0, this.y); g.lineTo(W, this.y); g.stroke();
      g.setLineDash([]);
    } else {
      const hx = Math.max(-80, this.headX);
      const tx = Math.min(W + 40, this.tailX);
      if (tx > hx) {
        const wave = (x) => this.y + Math.sin(x * 0.03 + this.t * 0.6) * 6;
        const body = () => {
          g.beginPath();
          for (let x = hx; x <= tx; x += 12) (x === hx ? g.moveTo(x, wave(x)) : g.lineTo(x, wave(x)));
          g.lineTo(tx, wave(tx));
        };
        g.lineCap = 'round';
        g.lineJoin = 'round';
        body(); g.strokeStyle = 'rgba(255,50,40,0.3)'; g.lineWidth = 60; g.stroke();
        body(); g.strokeStyle = OUT; g.lineWidth = 32; g.stroke();
        body(); g.strokeStyle = '#e0a52e'; g.lineWidth = 26; g.stroke();
        body(); g.strokeStyle = '#fbe9b0'; g.lineWidth = 6; g.save(); g.translate(0, 7); g.stroke(); g.restore();
        // diamond pattern
        g.fillStyle = '#4a2a12';
        for (let x = Math.ceil(hx / 34) * 34 + 40; x < tx - 10; x += 34) {
          const y = wave(x) - 3;
          g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x, y - 7); g.lineTo(x + 9, y); g.lineTo(x, y + 6); g.closePath(); g.fill();
        }
        if (this.headX > -80) drawSnakeHead(g, this.headX, wave(this.headX), this.t);
      }
    }

    // bushes on both edges
    for (const [x, dir] of [[viewLeft() - 50 + 70 * slide, 1], [viewRight() + 50 - 70 * slide, -1]]) {
      const shake = !out && dir === -1 ? Math.sin(this.t * 1.4) * 3 * (this.t / this.warnT) : 0;
      bush(g, x + shake, this.y);
    }
  }
}

function drawSnakeHead(g, x, y, t) {
  g.save();
  g.translate(x, y);
  g.strokeStyle = OUT;
  g.lineWidth = 3;
  // forked tongue
  if (Math.floor(t / 4) % 2) {
    g.strokeStyle = '#e8364f';
    g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(-26, 4); g.lineTo(-42, 4); g.lineTo(-48, -1); g.moveTo(-42, 4); g.lineTo(-48, 9); g.stroke();
    g.strokeStyle = OUT;
    g.lineWidth = 3;
  }
  g.fillStyle = '#e0a52e';
  g.beginPath(); g.ellipse(-8, 0, 24, 18, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = '#fbe9b0';
  g.beginPath(); g.ellipse(-12, 8, 15, 6, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffd23f';
  g.beginPath(); g.arc(-14, -6, 6, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = OUT;
  g.beginPath(); g.ellipse(-14, -6, 1.6, 5, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(-28, -1, 1.5, 0, Math.PI * 2); g.fill();
  g.restore();
}

function bush(g, x, y) {
  g.strokeStyle = OUT;
  g.lineWidth = 3;
  for (const [dx, dy, r, c] of [[0, 14, 24, '#2e8a3e'], [-12, -10, 20, '#3aa64b'], [12, -14, 19, '#2e9e54'], [0, -26, 16, '#4cbf5f']]) {
    g.fillStyle = c;
    g.beginPath(); g.arc(x + dx, y + dy, r, 0, Math.PI * 2); g.fill(); g.stroke();
  }
  g.fillStyle = '#ff7a59';
  g.beginPath(); g.arc(x - 6, y - 4, 3.5, 0, Math.PI * 2); g.arc(x + 10, y + 10, 3, 0, Math.PI * 2); g.fill();
}

// Hairy spider dangling from the canopy on a silk thread, bobbing up and down.
export class Spider {
  constructor(x, y) {
    this.kind = 'spider';
    this.hazard = true;
    this.x = x;
    this.y0 = y;
    this.y = y;
    this.ph = Math.random() * 6;
    this.t = 0;
    this.minD = Infinity;
    this.dead = false;
  }
  update(sp) {
    this.t++;
    this.x -= sp;
    this.y = this.y0 + Math.sin(this.ph + this.t * 0.05) * 34;
  }
  get right() { return this.x + 26; }
  get gone() { return this.x < -60; }
  distTo(p) { return dist(this.x, this.y, p.x, p.y); }
  hits(p) { return this.distTo(p) < p.r + 17; }
  draw(g) {
    const { x, y, t } = this;
    dangerGlow(g, x, y, 56);
    // silk thread
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(x, CEIL - 10); g.lineTo(x, y - 18); g.stroke();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    // 8 wiggly legs
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < 4; i++) {
        const wig = Math.sin(t * 0.25 + i * 1.3 + side) * 0.18;
        const a = (-0.75 + i * 0.5 + wig) * 1;
        const kx = x + side * Math.cos(a) * 22;
        const ky = y + Math.sin(a) * 22 - 10;
        const fx = x + side * Math.cos(a) * 34;
        const fy = ky + 18;
        g.strokeStyle = OUT; g.lineWidth = 6;
        g.beginPath(); g.moveTo(x, y); g.lineTo(kx, ky); g.lineTo(fx, fy); g.stroke();
        g.strokeStyle = '#a465d6'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(x, y); g.lineTo(kx, ky); g.lineTo(fx, fy); g.stroke();
      }
    }
    g.strokeStyle = OUT;
    g.lineWidth = 3;
    // body
    g.fillStyle = '#8a48c0';
    g.beginPath(); g.arc(x, y - 6, 16, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#ff5a3c';
    g.beginPath(); g.moveTo(x, y - 16); g.lineTo(x + 5, y - 8); g.lineTo(x, y - 2); g.lineTo(x - 5, y - 8); g.closePath(); g.fill();
    // head
    g.fillStyle = '#9d5cd0';
    g.beginPath(); g.arc(x, y + 12, 11, 0, Math.PI * 2); g.fill(); g.stroke();
    // eyes (blinking angry)
    const blink = Math.floor((t + this.ph * 20) / 8) % 18 === 0;
    for (const ex of [-4.5, 4.5]) {
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(x + ex, y + 12, blink ? 0.8 : 3.8, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ff3b3b';
      if (!blink) { g.beginPath(); g.arc(x + ex, y + 13, 1.8, 0, Math.PI * 2); g.fill(); }
    }
    // fangs
    g.fillStyle = '#ffffff';
    g.beginPath(); g.moveTo(x - 4, y + 20); g.lineTo(x - 2, y + 26); g.lineTo(x, y + 20); g.fill();
    g.beginPath(); g.moveTo(x, y + 20); g.lineTo(x + 2, y + 26); g.lineTo(x + 4, y + 20); g.fill();
  }
}

export { FLOOR, CEIL, H };
