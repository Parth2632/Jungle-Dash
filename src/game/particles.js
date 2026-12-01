// Small particle system: dots, smoke puffs, sparks, rings, twinkle stars and tumbling leaves.
const MAX = 700;

export class Particles {
  constructor() {
    this.list = [];
  }

  add(p) {
    if (this.list.length >= MAX) this.list.shift();
    this.list.push({ g: 0, drag: 1, grow: 0, life: 30, size: 4, type: 'dot', ...p, max: p.life || 30 });
  }

  burst(x, y, n, color, { speed = 6, life = 30, size = 5, g = 0.15, type = 'dot' } = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.8);
      this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g, drag: 0.96, life: life * (0.6 + Math.random() * 0.6), size: size * (0.6 + Math.random() * 0.8), color, type });
    }
  }

  ring(x, y, color, r0 = 10, r1 = 60, life = 20, width = 6) {
    this.add({ x, y, vx: 0, vy: 0, type: 'ring', color, r0, r1, life, width });
  }

  update(scroll = 0) {
    this.scroll = scroll;
    this.moved = true;
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i];
      p.x += p.vx - (p.scroll ? scroll : 0);
      p.y += p.vy;
      p.vy += p.g;
      p.vx *= p.drag;
      p.vy *= p.drag;
      p.size += p.grow;
      if (--p.life <= 0) L.splice(i, 1);
    }
  }

  // `lead` (0..1): fraction of a game step since the last update. Each particle is drawn that
  // much further along its path so it moves smoothly on screens faster than 60 Hz.
  draw(g, lead = 0) {
    if (!this.moved) lead = 0;
    for (const p of this.list) {
      // draw ahead by shifting the particle in place for this draw, then putting it back
      const ox = lead ? (p.vx - (p.scroll ? this.scroll : 0)) * lead : 0;
      const oy = lead ? p.vy * lead : 0;
      p.x += ox;
      p.y += oy;
      const k = Math.max(0, p.life / p.max);
      g.globalAlpha = p.type === 'smoke' ? k * 0.45 : Math.min(1, k * 1.5);
      if (p.type === 'ring') {
        g.strokeStyle = p.color;
        g.lineWidth = p.width * k;
        g.beginPath();
        g.arc(p.x, p.y, p.r0 + (p.r1 - p.r0) * (1 - k), 0, Math.PI * 2);
        g.stroke();
      } else if (p.type === 'spark') {
        g.strokeStyle = p.color;
        g.lineWidth = p.size * 0.6;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(p.x - p.vx * 2, p.y - p.vy * 2);
        g.stroke();
      } else if (p.type === 'star') {
        const s = p.size * (0.5 + k);
        g.fillStyle = p.color;
        g.beginPath();
        g.moveTo(p.x, p.y - s);
        g.quadraticCurveTo(p.x, p.y, p.x + s, p.y);
        g.quadraticCurveTo(p.x, p.y, p.x, p.y + s);
        g.quadraticCurveTo(p.x, p.y, p.x - s, p.y);
        g.quadraticCurveTo(p.x, p.y, p.x, p.y - s);
        g.fill();
      } else if (p.type === 'leaf') {
        // tumbling leaf
        const a = (p.max - p.life) * 0.25 + p.x * 0.05;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(a);
        g.fillStyle = p.color;
        g.beginPath(); g.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(31,60,20,0.6)';
        g.lineWidth = 1;
        g.beginPath(); g.moveTo(-p.size, 0); g.lineTo(p.size, 0); g.stroke();
        g.restore();
      } else {
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, Math.max(0.5, p.size), 0, Math.PI * 2);
        g.fill();
      }
      p.x -= ox;
      p.y -= oy;
    }
    g.globalAlpha = 1;
  }
}
