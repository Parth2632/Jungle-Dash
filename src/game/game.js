import { W, H, FLOOR, CEIL, PX_PER_M, MILESTONE, ZOOM, setWidth } from './constants';
import { Background } from './background';
import { Player } from './player';
import { Particles } from './particles';
import { Spawner, difficulty } from './spawner';
import { sfx, thrustSound, music } from './audio';

// each biome shifts the music key a little (semitones)
const BIOME_KEYS = [0, 2, -3, -5, 5];
const MENU_BPM = 112;
const MUSIC_MAX_BPM = 148;
import { writeSave, skinById, SKINS } from './save';
import { POWER_COLORS } from './entities';

const DURATION = { magnet: 480, turbo: 190, double: 600, lift: 480 };
const POWER_COLOR = POWER_COLORS;

export class Game {
  constructor(canvas, save) {
    // opaque canvas: the browser doesn't have to blend it with the page behind every frame
    this.g = canvas.getContext('2d', { alpha: false });
    this.save = save;
    this.bg = new Background(() => sfx.thunder());
    this.player = new Player();
    this.fx = new Particles();
    this.spawner = new Spawner();
    this.state = 'menu';
    this.paused = false;
    this.t = 0;
    this.toastId = 0;
    this.resetRun();
  }

  resetRun() {
    this.player.reset();
    this.spawner.reset();
    this.bg.setBiome(0, true);
    this.entities = [];
    this.meters = 0;
    this.coins = 0;
    this.speed = 3;
    this.level = 1;
    this.powers = { shield: false, magnet: 0, turbo: 0, double: 0, lift: 0 };
    this.grace = 0;
    this.shake = 0;
    this.banner = null;
    this.toasts = [];
    this.deathT = 0;
    this.streak = 0;
    this.lastCoinT = -99;
    this.newBest = false;
    this.nearMisses = 0;
  }

  start() {
    this.resetRun();
    this.state = 'playing';
    this.paused = false;
    this.toast('Hold to fly!');
    sfx.start();
    music.setKey(0);
    music.setMode(true);
    music.start(true);
  }

  toMenu() {
    this.resetRun();
    this.state = 'menu';
    this.paused = false;
    music.setMode(false);
    music.setKey(0);
    music.setTempo(MENU_BPM);
    music.start();
  }

  get skin() { return skinById(this.save.skin); }

  // ---------- shop ----------
  buyOrEquip(id) {
    const s = SKINS.find((k) => k.id === id);
    if (!s) return;
    if (!this.save.owned.includes(id)) {
      if (this.save.coins < s.price) return;
      this.save.coins -= s.price;
      this.save.owned = [...this.save.owned, id];
      sfx.power();
    } else sfx.click();
    this.save.skin = id;
    writeSave(this.save);
  }

  setPaused(p) {
    this.paused = p;
    thrustSound.set(false);
    if (p) music.stop(); else music.start();
  }

  toast(text, color = '#ffffff') {
    this.toasts.push({ text, color, ttl: 90, id: ++this.toastId });
    if (this.toasts.length > 3) this.toasts.shift();
  }

  // ---------- simulation ----------
  step(input) {
    this.t++;
    this.vel = 0;     // how far the world scrolled this step (used to draw smoothly between steps)
    this.bg.vel = 0;
    this.fx.moved = false;
    if (this.state === 'playing' && input.wasPressed('KeyP', 'Escape')) this.setPaused(!this.paused);
    if (this.paused) return;
    this.player.secondary(this.speed); // tail + scarf spring physics

    for (const t of this.toasts) t.ttl--;
    this.toasts = this.toasts.filter((t) => t.ttl > 0);
    if (this.banner && --this.banner.ttl <= 0) this.banner = null;
    if (this.shake > 0) this.shake *= 0.88;

    if (this.state === 'menu' || this.state === 'over') {
      this.speed += (3 - this.speed) * 0.05;
      this.player.idle();
      this.bg.update(this.speed);
      this.fx.update(this.speed);
      return;
    }
    if (this.state === 'dying') { this.stepDying(); return; }
    this.stepPlaying(input);
  }

  stepPlaying(input) {
    const p = this.player;
    const pw = this.powers;
    const d = difficulty(this.meters);
    const target = d.speed * (pw.turbo > 0 ? 2.1 : 1);
    this.speed += (target - this.speed) * (pw.turbo > 0 ? 0.08 : 0.03);
    // music speeds up steadily with distance: +4 BPM every level (350 m), from 118 at the
    // start to a ceiling of 148, reached at 2625 m (level 8), so it never gets frantic
    const bpm = Math.min(MUSIC_MAX_BPM, 118 + (this.meters / MILESTONE) * 4);
    music.setTempo(bpm);
    this.player.bpm = bpm;
    this.meters += this.speed / PX_PER_M;

    // player
    const thrust = input.thrust;
    if (pw.turbo > 0) {
      p.hoverTo((FLOOR + 78) / 2);
    } else if (p.update(thrust, pw.lift > 0)) {
      sfx.bump();
      this.fx.burst(p.x, FLOOR - 4, 8, '#a07a4a', { speed: 3, size: 5, g: 0.1 });
    }
    thrustSound.set(p.thrusting);
    if (p.thrusting) {
      const r = p.rot;
      const nx = p.x - 30 * Math.cos(r) - 30 * Math.sin(r);
      const ny = p.y + 34 * Math.cos(r) - 30 * Math.sin(r);
      this.fx.add({ x: nx, y: ny + 20, vx: -this.speed * 0.6 + (Math.random() - 0.5), vy: 2 + Math.random() * 2, life: 32, size: 7, grow: 0.5, color: '#eaf8ff', type: 'smoke' });
      if (Math.random() < 0.6) this.fx.add({ x: nx, y: ny + 14, vx: (Math.random() - 0.5) * 3, vy: 4 + Math.random() * 3, life: 14, size: 4, color: '#9fdcf5', type: 'spark' });
    } else if (p.onFloor && this.t % 6 === 0) {
      this.fx.add({ x: p.x - 10, y: FLOOR - 4, vx: -this.speed * 0.5, vy: -0.6, life: 18, size: 4, grow: 0.3, color: '#b08a5a', type: 'smoke' });
    }

    // level milestones
    const lvl = Math.floor(this.meters / MILESTONE) + 1;
    if (lvl > this.level) {
      this.level = lvl;
      this.bg.setBiome(lvl - 1);
      music.setKey(BIOME_KEYS[this.bg.index] || 0);
      this.banner = { text: this.bg.biome.name, sub: `Level ${lvl} · speed up!`, ttl: 150, id: lvl };
      this.spawner.calm = 2;
      sfx.level();
    }

    // spawn
    const hasPower = this.entities.some((e) => e.kind === 'power') || pw.turbo > 0;
    this.vel = this.speed;
    const spawned = this.spawner.update(this.speed, this.meters, hasPower);
    if (spawned) this.entities.push(...spawned);

    // entities
    const pull = pw.turbo > 0 ? 420 : pw.magnet > 0 ? 260 : 0;
    const invincible = pw.turbo > 0 || this.grace > 0;
    for (const e of this.entities) {
      if (e.kind === 'banana') e.update(this.speed, p, pull);
      else e.update(this.speed, p, sfx);
      if (e.dead) continue;
      if (e.kind === 'banana') {
        if (e.touches(p)) this.collectCoin(e);
      } else if (e.kind === 'power') {
        if (e.touches(p)) this.collectPower(e);
      } else if (e.hazard) {
        if (e.hits(p)) {
          if (invincible) {
            if (pw.turbo > 0 && e.kind !== 'snake') this.smash(e);
            continue;
          }
          if (pw.shield) { this.popShield(e); continue; }
          this.die(e);
          return;
        }
        this.checkNearMiss(e, p);
      }
    }
    this.entities = this.entities.filter((e) => !e.dead && !e.gone);

    // timers
    for (const k of ['magnet', 'double', 'lift']) if (pw[k] > 0) pw[k]--;
    if (pw.turbo > 0 && --pw.turbo === 0) { this.grace = 70; this.toast('Chili rush over'); }
    if (this.grace > 0) this.grace--;
    if (this.t - this.lastCoinT > 40) this.streak = 0;

    this.bg.update(this.speed);
    this.fx.update(this.speed);
  }

  collectCoin(e) {
    e.dead = true;
    const v = this.powers.double > 0 ? 2 : 1;
    this.coins += v;
    this.streak++;
    this.lastCoinT = this.t;
    if (this.t % 2 === 0 || this.streak < 3) sfx.coin(this.streak);
    for (let i = 0; i < 3; i++) {
      this.fx.add({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 4, vy: (Math.random() - 0.5) * 4, life: 18, size: 7, color: '#fff3b0', type: 'star' });
    }
    if (this.streak > 0 && this.streak % 25 === 0) this.toast(`${this.streak} banana streak!`, '#ffd23f');
  }

  collectPower(e) {
    e.dead = true;
    const pw = this.powers;
    const names = { shield: 'Leaf shield!', magnet: 'Banana magnet!', turbo: 'CHILI RUSH!', double: 'Double bananas!', lift: 'Feather glide!' };
    if (e.type === 'shield') pw.shield = true;
    else pw[e.type] = DURATION[e.type];
    this.toast(names[e.type], POWER_COLOR[e.type]);
    this.player.cheer();
    this.fx.ring(e.x, e.y, POWER_COLOR[e.type], 20, 90, 24, 8);
    this.fx.burst(e.x, e.y, 20, POWER_COLOR[e.type], { speed: 7, size: 5, g: 0 });
    sfx.power();
  }

  smash(e) {
    e.dead = true;
    const x = e.x ?? this.player.x + 40;
    this.fx.burst(x, e.y, 24, '#6cc04a', { speed: 9, size: 7, type: 'leaf', g: 0.2 });
    this.fx.ring(x, e.y, '#fff1a8', 10, 70, 18);
    this.coins += 2;
    this.shake = Math.max(this.shake, 3);
    sfx.smash();
  }

  popShield(e) {
    this.powers.shield = false;
    this.grace = 80;
    if (e.kind !== 'snake') e.dead = true;
    const p = this.player;
    this.fx.ring(p.x, p.y, '#3fcf5a', 30, 120, 26, 10);
    this.fx.burst(p.x, p.y, 30, '#7cdc5a', { speed: 9, size: 7, g: 0.05, type: 'leaf' });
    this.shake = 7;
    this.toast('Leaf shield shredded!', POWER_COLOR.shield);
    sfx.shieldPop();
  }

  checkNearMiss(e, p) {
    if (e.nearChecked) return;
    const dd = e.distTo(p);
    if (dd < e.minD) e.minD = dd;
    const passed = e.kind === 'snake' ? e.t >= e.warnT + e.fireT : e.right !== undefined && e.right < p.x - p.r;
    if (passed) {
      e.nearChecked = true;
      if (e.minD < p.r + 38) {
        const bonus = 5;
        this.coins += bonus;
        this.nearMisses++;
        this.toast(`+${bonus} Close call!`, '#7cf06b');
        this.player.flip();
        sfx.near();
      }
    }
  }

  die(e) {
    const p = this.player;
    this.state = 'dying';
    music.setMode(false); // drums drop out on a crash
    music.setTempo(MENU_BPM);
    this.deathT = 0;
    p.vy = -9;
    thrustSound.set(false);
    this.shake = 12;
    this.fx.burst(p.x, p.y, 36, '#6cc04a', { speed: 10, size: 8, type: 'leaf', g: 0.25 });
    this.fx.burst(p.x, p.y, 20, '#c9a46a', { speed: 4, size: 12, type: 'smoke', g: -0.05, life: 50 });
    this.fx.ring(p.x, p.y, '#ffffff', 10, 110, 22, 10);
    if (e.kind === 'vine') sfx.thorn();
    sfx.crash();
  }

  stepDying() {
    this.deathT++;
    if (this.deathT < 50 && this.deathT % 3 !== 0) return; // slow motion
    this.speed *= 0.975;
    this.vel = this.speed;
    const rest = this.player.updateDead(this.speed);
    const wasAir = this.player.y < this.player.bottom;
    for (const e of this.entities) e.update(this.speed, this.player, null);
    this.bg.update(this.speed);
    this.fx.update(this.speed);
    if (wasAir && this.player.y >= this.player.bottom && Math.abs(this.player.vy) > 2) {
      this.fx.burst(this.player.x, FLOOR - 4, 8, '#a07a4a', { speed: 3, size: 5, g: 0.1 });
      this.shake = Math.max(this.shake, 3);
      sfx.bump();
    }
    if ((rest && this.speed < 0.6) || this.deathT > 400) this.finish();
  }

  finish() {
    this.state = 'over';
    const m = Math.floor(this.meters);
    this.newBest = m > this.save.best;
    if (this.newBest) this.save.best = m;
    this.save.coins += this.coins;
    writeSave(this.save);
  }

  // ---------- rendering ----------
  // Change the game width to fit a new window shape, keeping the current run going.
  resize(w) {
    if (w === W) return;
    setWidth(w);
    this.g.canvas.width = w; // also clears the canvas; the next frame redraws everything
    this.bg.rebuild();
  }

  // `lead` (0..1) is the time since the last game step, as a fraction of a step. The world is
  // drawn that far ahead so motion stays smooth when the screen refreshes faster than 60 Hz.
  draw(lead = 0) {
    const g = this.g;
    if (this.paused) lead = 0;
    g.save();
    if (this.shake > 0.5) {
      g.fillStyle = '#0b1f12'; // the canvas is opaque, so cover the edge the shake uncovers
      g.fillRect(0, 0, W, H);
      g.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }
    // zoom in around the centre of the play area (between the canopy and the floor)
    const zy = (CEIL + FLOOR) / 2;
    g.translate(W / 2, zy);
    g.scale(ZOOM, ZOOM);
    g.translate(-W / 2, -zy);
    this.bg.draw(g, lead);

    const pw = this.powers;
    if (pw.turbo > 0) {
      g.strokeStyle = 'rgba(255,255,255,0.3)';
      g.lineWidth = 3;
      for (let i = 0; i < 14; i++) {
        const y = (i * 53 + this.t * 7) % H;
        const x = (i * 197 + this.t * 40) % (W + 300) - 150;
        g.beginPath(); g.moveTo(W - x, y); g.lineTo(W - x + 160, y); g.stroke();
      }
    }

    const shift = (this.vel || 0) * lead;
    g.save();
    g.translate(-shift, 0);
    for (const e of this.entities) if (e.kind === 'banana') e.draw(g);
    for (const e of this.entities) if (e.kind !== 'banana') e.draw(g);
    g.restore();

    const p = this.player;
    // the monkey's height, carried forward by his vertical speed in the same way
    let dy = 0;
    if (this.state === 'playing' && this.vel > 0 && pw.turbo <= 0) {
      dy = Math.max(p.top, Math.min(p.bottom, p.y + p.vy * lead)) - p.y;
    }
    g.save();
    // magnet aura
    if (pw.magnet > 0 && this.state === 'playing') {
      g.strokeStyle = `rgba(255,210,63,${0.25 + 0.15 * Math.sin(this.t * 0.2)})`;
      g.lineWidth = 3;
      g.setLineDash([8, 10]);
      g.beginPath(); g.arc(p.x, p.y + dy, 70 + (this.t % 30), 0, Math.PI * 2); g.stroke();
      g.setLineDash([]);
    }
    if (pw.turbo > 0) {
      // speed trail: draw the monkey once into a spare canvas, then stamp faded copies of it
      const tc = this.trailCanvas || (this.trailCanvas = document.createElement('canvas'));
      if (tc.width !== 240) { tc.width = 240; tc.height = 240; }
      const tg = tc.getContext('2d');
      tg.setTransform(1, 0, 0, 1, 0, 0);
      tg.clearRect(0, 0, 240, 240);
      tg.translate(120 - p.x, 140 - p.y);
      p.draw(tg, this.skin);
      g.save();
      g.globalAlpha = 0.15;
      for (let i = 1; i <= 4; i++) g.drawImage(tc, p.x - 120 - i * 26, p.y - 140);
      g.restore();
    }
    const blink = this.grace > 0 && Math.floor(this.grace / 5) % 2 === 0;
    p.draw(g, this.skin, { dead: this.state === 'dying' || this.state === 'over', alpha: blink ? 0.35 : 1, dy });
    if (pw.shield && this.state === 'playing') {
      const gr = g.createRadialGradient(p.x, p.y + dy - 10, 20, p.x, p.y + dy - 10, 60);
      gr.addColorStop(0, 'rgba(63,207,90,0)');
      gr.addColorStop(1, 'rgba(63,207,90,0.45)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(p.x, p.y + dy - 10, 60, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(170,240,140,0.9)';
      g.lineWidth = 3;
      g.stroke();
    }
    g.restore();
    this.fx.draw(g, lead);
    this.bg.drawWeather(g, lead);
    g.restore();
  }

  getHud() {
    const pw = this.powers;
    const active = [];
    if (pw.shield) active.push({ type: 'shield', frac: 1, color: POWER_COLOR.shield });
    for (const k of ['magnet', 'turbo', 'double', 'lift']) {
      if (pw[k] > 0) active.push({ type: k, frac: pw[k] / DURATION[k], color: POWER_COLOR[k] });
    }
    return {
      state: this.state,
      paused: this.paused,
      meters: Math.floor(this.meters),
      coins: this.coins,
      best: this.save.best,
      bank: this.save.coins,
      owned: this.save.owned,
      skin: this.save.skin,
      level: this.level,
      speed: this.speed,
      powers: active,
      banner: this.banner,
      toasts: this.toasts.map((t) => ({ text: t.text, color: t.color, id: t.id })),
      newBest: this.newBest,
      nearMisses: this.nearMisses,
    };
  }
}
