// The start screen's characters: real objects that stand on a shelf, watch the pointer, and can be tapped, thrown or dropped on each other.
import { Face, calm } from './face.js';
import { colourOf } from './scene.js';
import { DEMOS, SHELF } from './demos.js';
const GRAVITY = 3400, INK = '#160b18';

export class Shelf {
  // `onPick(i, x, y)` when one is tapped, `onFight(i, j, x, y)` when `i` is dropped on `j`.
  constructor({ canvas, area, buttons, bubble, onPick, onFight }) {
    Object.assign(this, { el: canvas, g: canvas.getContext('2d'), area, bubble, onPick, onFight, talkAt: 0, turn: 0 });
    this.everyone = SHELF.map((i, n) => ({ d: DEMOS[i], i, button: buttons[n], face: new Face(), x: 0, y: 0, vx: 0, vy: 0, tilt: 0, spin: 0, home: 0, air: true, ready: false }));
    this.lead = Math.floor(Math.random() * SHELF.length); // small screens fit three, starting from a random one
    this.everyone.forEach((p) => { p.button.setAttribute('aria-label', `Hear the ${p.d.object}`); p.face.setMood(p.d.idle); this.grab(p); this.load(p); }); this.all = this.everyone;
    addEventListener('pointermove', (e) => { this.pointer = { x: e.clientX, y: e.clientY, at: performance.now() }; });
    addEventListener('resize', () => { this.w = 0; });
  }
  async load(p) {
    const img = new Image(); img.src = p.d.cut; await img.decode(); p.img = img; p.face.lid = colourOf(img, { x: .2, y: .3, w: .6, h: .5 }); p.ready = true;
  }
  run(on) {
    if (on && !this.raf) { this.last = 0; this.raf = requestAnimationFrame((t) => this.tick(t)); }
    if (!on) { cancelAnimationFrame(this.raf); this.raf = 0; this.held = null; this.bubble.classList.remove('on'); }
  }
  grab(p) {
    const b = p.button; let from = null;
    b.addEventListener('pointerdown', (e) => { if (e.button) return; p.dropped = false; b.setPointerCapture(e.pointerId); from = { x: e.clientX, y: e.clientY, dx: e.clientX - p.x, dy: e.clientY - p.y, moved: false }; });
    b.addEventListener('pointermove', (e) => {
      if (!from) return;
      if (!from.moved && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 9) { from.moved = true; this.held = p; p.face.setMood('dramatic'); b.classList.add('held'); }
      if (from.moved) p.goal = { x: e.clientX - from.dx, y: e.clientY - from.dy };
    });
    const drop = (e) => {
      const f = from; from = null; if (!f?.moved) return;
      b.classList.remove('held'); this.held = null; p.air = true; p.face.setMood(p.d.idle); p.dropped = true;
      const foe = e.type === 'pointerup' && this.under({ ...p, ...p.goal }, p); this.all.forEach((q) => q.face.setMood(q.d.idle));
      p.vx = Math.max(-1800, Math.min(1800, p.vx)); p.vy = Math.max(-1800, Math.min(1800, p.vy));
      if (foe) this.onFight(p.i, foe.i, (p.x + foe.x) / 2, foe.y - foe.h / 2);
    };
    b.addEventListener('pointerup', drop); b.addEventListener('pointercancel', drop);
    // Browsers also send a click when a drag ends; keyboard clicks have no detail.
    b.addEventListener('click', (e) => { if (!p.dropped || !e.detail) this.onPick(p.i, p.x, p.y - p.h / 2); });
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !p.air && !this.held && !calm.matches) { p.vy = -430; p.air = true; } });
  }
  under(p, self = p) { return this.all.find((q) => q !== self && Math.abs(q.x - p.x) < (q.w + p.w) * .34 && Math.abs(q.y - p.y) < Math.max(q.h, p.h) * .6); }
  layout() {
    const a = this.area.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), first = !this.placed;
    this.w = innerWidth; this.h = innerHeight; this.floor = a.bottom; this.dpr = dpr;
    this.el.width = this.w * dpr; this.el.height = this.h * dpr;
    const n = this.everyone.length; this.all = a.width < 560 ? [0, 1, 2].map((k) => this.everyone[(this.lead + k) % n]) : this.everyone;
    this.everyone.forEach((p) => { p.button.hidden = !this.all.includes(p); });
    const share = a.width / this.all.reduce((s, p) => s + p.d.room, 0); let left = a.left;
    this.all.forEach((p, i) => {
      const cell = share * p.d.room; left += cell;
      const k = Math.min(cell * (a.width < 560 ? .88 : 1.04) / p.img.width, Math.min(a.height * .92, a.height - 66) / p.img.height);
      p.w = p.img.width * k; p.h = p.img.height * k; p.u = p.w * p.d.face[2] / 200; p.leg = Math.max(6, 42 * p.u - p.h * (1 - p.d.body[1] - p.d.body[3])); p.home = left - cell / 2;
      if (first) { p.x = p.home; p.y = calm.matches ? this.floor : -40 - i * a.height * .75; p.face.delay = calm.matches ? 0 : 420 + i * 130; } else { p.x = p.home; p.y = this.floor; }
      Object.assign(p.button.style, { width: `${p.w}px`, height: `${p.h + p.leg}px` });
    });
    this.placed = true; if (!this.all.includes(this.who)) this.who = null;
  }
  move(p, dt) {
    if (this.held === p && p.goal) {
      const k = 1 - Math.exp(-22 * dt), nx = p.x + (p.goal.x - p.x) * k, ny = Math.min(this.floor, p.y + (p.goal.y - p.y) * k);
      p.vx = p.vx * .6 + (nx - p.x) / dt * .4; p.vy = p.vy * .6 + (ny - p.y) / dt * .4; p.x = nx; p.y = ny;
    } else if (p.air) {
      p.vy += GRAVITY * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.x < p.w / 2 || p.x > this.w - p.w / 2) { p.x = Math.max(p.w / 2, Math.min(this.w - p.w / 2, p.x)); p.vx *= -.6; }
      if (p.y >= this.floor) {
        p.y = this.floor; const hit = p.vy; p.face.kick(Math.min(6, hit / 260)); p.stretch = Math.min(5, hit / 330);
        if (hit > 520) { p.vy = -hit * .34; p.vx *= .6; } else { p.vy = p.vx = 0; p.air = false; }
      }
    } else {
      const off = p.home - p.x; // hop back to its own spot
      if (calm.matches) p.x = p.home; else if (Math.abs(off) > 3) { p.vy = -Math.min(620, 260 + Math.abs(off)); p.vx = off / Math.max(1, Math.abs(off) / 190) / (2 * -p.vy / GRAVITY); p.air = true; }
    }
    // Lean into movement, and squash on landing.
    const lean = calm.matches ? 0 : Math.max(-.5, Math.min(.5, p.vx / 2600)); p.spin += ((lean - p.tilt) * 190 - p.spin * 13) * dt; p.tilt += p.spin * dt;
    p.sv = (p.sv ?? 0) + (p.stretch ?? 0); p.stretch = 0; p.sv += (-300 * (p.sq ?? 0) - 14 * p.sv) * dt; p.sq = (p.sq ?? 0) + p.sv * dt;
  }
  paint(p) {
    const { g } = this, { face, w, h, u, leg } = p, sq = calm.matches ? 0 : Math.max(-.2, Math.min(.28, p.sq ?? 0)), [fx, fy, fw] = p.d.face, [bx, by, bw, bh] = p.d.body;
    const up = Math.min(1, (this.floor - p.y) / 260), foot = p.x + (bx + bw / 2 - .5) * w;
    g.fillStyle = `rgb(22 11 24 / ${.3 * (1 - up * .8)})`; g.beginPath(); g.ellipse(foot, this.floor + 3, w * bw * (.48 - up * .16), 7 - up * 3, 0, 0, 7); g.fill();
    g.save(); g.translate(p.x, p.y); g.scale(1 + sq, 1 - sq); g.translate(0, -(h / 2 + leg)); g.rotate(p.tilt); g.translate(-w / 2, -h / 2);
    face.drawBody(g, { x: w * bx, y: h * by, w: w * bw, h: h * bh }, u); g.drawImage(p.img, 0, 0, w, h); face.draw(g, w * fx, h * fy, w * fw); g.restore();
  }
  chatter(t) {
    const b = this.bubble; if (this.held || !this.talkAt) { this.talkAt ||= t + 2600; b.classList.remove('on'); if (this.held) this.talkAt = t + 2500; return; }
    if (t > this.talkAt) { this.who = this.all[this.turn++ % this.all.length]; b.textContent = this.who.d.tease; b.classList.add('on'); this.quietAt = t + 2600; this.talkAt = t + 5200; this.who.face.kick(2.5); }
    if (t > this.quietAt) b.classList.remove('on');
    const p = this.who; if (!p) return;
    p.face.target.open = b.classList.contains('on') && t < this.quietAt - 1100 ? .35 + .35 * Math.sin(t / 62) : 0;
    const half = b.offsetWidth / 2 + 12, x = Math.max(half, Math.min(this.w - half, p.x)); b.style.translate = `${x}px ${p.y - p.h - p.leg - 16}px`; b.style.setProperty('--tail', `${p.x - x}px`);
  }
  tick(t) {
    this.raf = requestAnimationFrame((n) => this.tick(n));
    if (!this.all.every((p) => p.ready)) return;
    if (!this.w) this.layout();
    const dt = Math.min(.033, (t - (this.last || t - 16)) / 1000); this.last = t;
    const foe = this.held && this.under({ ...this.held, ...this.held.goal }, this.held);
    if (foe !== this.foe) { this.foe?.face.setMood(this.foe.d.idle); foe?.face.setMood('angry'); this.held?.face.setMood(foe ? 'angry' : 'dramatic'); this.foe = foe; }
    const near = this.pointer && t - this.pointer.at < 4000, { g } = this;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.clearRect(0, 0, this.w, this.h);
    for (const p of this.all) {
      this.move(p, dt);
      const at = this.held && this.held !== p ? { x: this.held.x, y: this.held.y - this.held.h / 2 } : near ? this.pointer : null;
      if (at) { const dx = at.x - p.x, dy = at.y - (p.y - p.h * (1 - p.d.face[1]) - p.leg), d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 90); p.face.follow = [dx / d * 13 * k, dy / d * 15 * k]; } else p.face.follow = null;
      p.face.update(t); p.button.style.translate = `${p.x - p.w / 2}px ${p.y - p.h - p.leg}px`;
    }
    [...this.all].sort((a, b) => (a === this.held) - (b === this.held)).forEach((p) => this.paint(p));
    this.chatter(t);
  }
}
