import { W, FLOOR, CEIL, BASE_SPEED, MAX_SPEED } from './constants';
import { Banana, ThornVine, Hornet, Python, Spider, PowerUp, POWER_TYPES } from './entities';

const TOP = CEIL + 70;
const BOT = FLOOR - 70;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const startX = () => W + 80; // read live: the width can change

export function difficulty(m) {
  return {
    speed: Math.min(MAX_SPEED, BASE_SPEED + m * 0.0065),
    gap: Math.max(170, 560 - m * 0.16),
    hornets: m > 300,
    rotate: m > 600,
    pythons: m > 900,
    spiders: m > 1200,
    combo: m > 1500,
    hornetCount: m > 2200 ? 3 : m > 1300 ? 2 : 1,
  };
}

// ---------------- banana shapes ----------------
const HEART = [];
for (let i = 0; i < 22; i++) {
  const t = (i / 22) * Math.PI * 2;
  HEART.push([16 * Math.sin(t) ** 3 * 5, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 5]);
}
const ARROW = [[0, 0], [40, 0], [80, 0], [120, 0], [160, 0], [200, 0], [160, -40], [120, -80], [160, 40], [120, 80]];

function bananaShape(kind, x, y) {
  const pts = [];
  switch (kind) {
    case 'line': for (let i = 0; i < 9; i++) pts.push([i * 42, 0]); break;
    case 'wave': for (let i = 0; i < 16; i++) pts.push([i * 40, Math.sin(i * 0.55) * 80]); break;
    case 'arc': for (let i = 0; i < 11; i++) { const a = Math.PI + (i / 10) * Math.PI; pts.push([180 + Math.cos(a) * 180, Math.sin(a) * 140 + 70]); } break;
    case 'grid': for (let r = 0; r < 3; r++) for (let c = 0; c < 7; c++) pts.push([c * 40, r * 40 - 40]); break;
    case 'heart': HEART.forEach((p) => pts.push([p[0] + 90, p[1]])); break;
    case 'arrow': ARROW.forEach((p) => pts.push(p)); break;
    case 'zig': for (let i = 0; i < 14; i++) pts.push([i * 40, (i % 6 < 3 ? i % 6 : 6 - (i % 6)) * 45 - 70]); break;
    default: break;
  }
  const minY = Math.min(...pts.map((p) => p[1]));
  const maxY = Math.max(...pts.map((p) => p[1]));
  const cy = Math.max(TOP - minY, Math.min(BOT - maxY, y));
  const bananas = pts.map(([dx, dy]) => new Banana(x + dx, cy + dy));
  const width = Math.max(...pts.map((p) => p[0])) + 40;
  return { bananas, width };
}
const SHAPES = ['line', 'wave', 'arc', 'grid', 'heart', 'arrow', 'zig'];

// ---------------- patterns ----------------
const PATTERNS = {
  bananas() {
    const s = bananaShape(pick(SHAPES), startX(), rand(TOP + 60, BOT - 60));
    return { items: s.bananas, width: s.width };
  },
  vine(d) {
    const ang = pick([0, Math.PI / 2, Math.PI / 4, -Math.PI / 4, Math.PI / 2]);
    const len = rand(150, 250);
    const y = rand(TOP, BOT);
    const items = [new ThornVine(startX() + 120, y, len, ang)];
    // reward bananas on the safe side
    const cy = y > (TOP + BOT) / 2 ? rand(TOP, y - len / 2 - 60) : rand(y + len / 2 + 60, BOT);
    if (Math.random() < 0.6) items.push(...bananaShape('line', startX(), cy).bananas);
    return { items, width: 320 };
  },
  vinePair() {
    const high = Math.random() < 0.5;
    const len = rand(170, 240);
    return {
      items: [
        new ThornVine(startX() + 100, high ? TOP + 60 : BOT - 60, len, Math.PI / 2),
        new ThornVine(startX() + 400, high ? BOT - 60 : TOP + 60, len, Math.PI / 2),
      ],
      width: 560,
    };
  },
  vineSpin() {
    const len = rand(190, 250);
    return { items: [new ThornVine(startX() + 140, rand(TOP + 100, BOT - 100), len, Math.random() * Math.PI, pick([-1, 1]) * rand(0.018, 0.032))], width: 360 };
  },
  gauntlet() {
    const items = [];
    for (let i = 0; i < 4; i++) {
      const top = i % 2 === 0;
      items.push(new ThornVine(startX() + 80 + i * 250, top ? TOP + 50 : BOT - 50, rand(200, 260), Math.PI / 2));
    }
    return { items, width: 1050 };
  },
  hornets(d) {
    const n = d.hornetCount;
    const items = [];
    for (let i = 0; i < n; i++) items.push(new Hornet(rand(TOP, BOT), i * 34, i === 0));
    return { items, width: 260 + n * 60, screen: true };
  },
  pythons(d) {
    const lanes = [TOP + 10, (TOP + BOT) / 2, BOT - 10];
    const safe = (Math.random() * 3) | 0;
    const items = [];
    const n = d.combo ? 2 : 1;
    const order = [0, 1, 2].filter((i) => i !== safe).sort(() => Math.random() - 0.5).slice(0, n);
    order.forEach((i, k) => items.push(new Python(lanes[i], k * 20)));
    return { items, width: d.speed * 150, screen: true };
  },
  spiders() {
    const items = [];
    const n = 3 + ((Math.random() * 3) | 0);
    for (let i = 0; i < n; i++) items.push(new Spider(startX() + 60 + i * rand(140, 200), rand(TOP + 20, BOT - 20)));
    return { items, width: n * 190 + 60 };
  },
  combo(d) {
    const z = PATTERNS.vine(d);
    const dr = new Hornet(rand(TOP, BOT), 30, true);
    return { items: [...z.items, dr], width: z.width + 80 };
  },
};

export class Spawner {
  constructor() {
    this.reset();
  }

  reset() {
    this.gap = 700;
    this.calm = 1;
    this.sincePower = 0;
  }

  choose(d) {
    if (this.calm > 0) { this.calm--; return 'bananas'; }
    const w = [['bananas', 3], ['vine', 5], ['vinePair', 3]];
    if (d.hornets) w.push(['hornets', 3]);
    if (d.rotate) w.push(['vineSpin', 3]);
    if (d.pythons) w.push(['pythons', 2]);
    if (d.spiders) w.push(['spiders', 2]);
    if (d.combo) w.push(['gauntlet', 2], ['combo', 3]);
    const total = w.reduce((s, [, n]) => s + n, 0);
    let r = Math.random() * total;
    for (const [name, n] of w) { if ((r -= n) < 0) return name; }
    return 'vine';
  }

  // Returns new entities when it's time to spawn, else null.
  update(speed, meters, hasPower) {
    this.gap -= speed;
    if (this.gap > 0) return null;
    const d = difficulty(meters);
    const name = this.choose(d);
    const pat = PATTERNS[name](d);
    this.gap = pat.width + d.gap * rand(0.8, 1.2);
    this.sincePower++;
    if (!hasPower && name !== 'pythons' && name !== 'hornets' && this.sincePower > 6 && Math.random() < 0.3) {
      this.sincePower = 0;
      pat.items.push(new PowerUp(startX() + pat.width + d.gap * 0.4, rand(TOP + 40, BOT - 40), pick(POWER_TYPES)));
    }
    return pat.items;
  }
}
