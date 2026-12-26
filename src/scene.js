// Draws one character on its photo, or two in a split-screen fight. The screen and the video both use this.
import { Face, calm, pop } from './face.js';
const INK = '#160b18', clamp = (v, lo, hi) => Math.max(lo, Math.min(Math.max(lo, hi), v));

// The object's own colour, so its eyelids and shoes look like part of it.
export function colourOf(img, b) {
  const c = document.createElement('canvas'), n = 16; c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, (b.x + b.w * .2) * img.width, (b.y + b.h * .2) * img.height, Math.max(1, b.w * .6 * img.width), Math.max(1, b.h * .6 * img.height), 0, 0, n, n);
  const d = g.getImageData(0, 0, n, n).data; let r = 0, gr = 0, bl = 0, sum = 0;
  for (let i = 0; i < d.length; i += 4) { const w = 8 + Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]); r += d[i] * w; gr += d[i + 1] * w; bl += d[i + 2] * w; sum += w; }
  let rgb = [r, gr, bl].map((v) => v / sum); const lum = rgb[0] * .3 + rgb[1] * .59 + rgb[2] * .11;
  if (lum < 90) rgb = rgb.map((v) => v + (90 - lum)); else if (lum > 205) rgb = rgb.map((v) => v * 205 / lum);
  return `rgb(${rgb.map((v) => Math.round(clamp(v, 0, 255))).join(' ')})`;
}
export function actor(who, still) {
  const img = document.createElement('canvas'); img.width = still.width; img.height = still.height; img.getContext('2d').drawImage(still, 0, 0);
  const face = new Face(); face.lid = colourOf(img, who.box); return { who, img, face };
}

// Comic words that land with the sound effects: [text, burst colour, text colour].
const WORDS = {
  slap: ['चटाक!', '#e5197d', '#fff'], dhoom: ['धूम!', '#ffd21f', '#160b18'], whistle: ['सीईई!', '#fff8e3', '#a80d59'], ding: ['टिंग!', '#fff8e3', '#07363b'],
  boing: ['बोइंग!', '#ffd21f', '#a80d59'], crash: ['धड़ाम!', '#e5197d', '#fff'], sad: ['हाय!', '#9fd4dc', '#07363b'],
};
const SHAKY = { slap: 1, crash: 1, dhoom: .7 }, PETALS = ['#ff9d0a', '#ffb81f', '#f26a0c', '#ffd21f'];

export class Scene {
  constructor(canvas) { this.el = canvas; this.g = canvas.getContext('2d'); this.actors = []; this.heads = []; this.top = 64; this.bottom = 330; this.reset(); }
  reset() { this.active = 0; this.focus = [1, 1]; this.fx = this.party = null; this.start = null; }
  set(actors) { this.actors = actors; this.reset(); if (!this.raf) this.raf = requestAnimationFrame((t) => this.tick(t)); }
  clear() { this.actors = []; this.fx = this.party = null; cancelAnimationFrame(this.raf); this.raf = 0; }
  burst(name, by) { if (WORDS[name]) this.fx = { name, by, at: this.t }; this.actors[by]?.face.kick(name === 'sad' ? 2 : 4); }
  celebrate(by) {
    if (calm.matches) return;
    this.party = { by, at: this.t, petals: Array.from({ length: 90 }, () => ({ x: Math.random(), wait: Math.random() * 2.2, v: .24 + Math.random() * .2, sway: Math.random() * 6, spin: 1 + Math.random() * 4, r: .6 + Math.random() * .8, c: PETALS[Math.floor(Math.random() * 4)] })) };
  }
  look(x, y) { this.pointer = { x, y, at: this.t ?? 0 }; }
  tick(t) {
    this.t = t; this.start ??= t;
    const W = this.el.clientWidth, H = this.el.clientHeight, dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (this.el.width !== w || this.el.height !== h) { this.el.width = w; this.el.height = h; }
    const wide = W > H * 1.05, near = this.pointer && t - this.pointer.at < 2500;
    this.actors.forEach((a, i) => {
      const hd = this.heads[i]; a.face.follow = null;
      if (this.actors.length > 1) a.face.follow = wide ? [i ? -12 : 12, 2] : [0, i ? -12 : 12]; // glare at each other
      else if (near && hd) { const dx = this.pointer.x - hd.x, dy = this.pointer.y - hd.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 160); a.face.follow = [dx / d * 13 * k, dy / d * 14 * k]; }
      a.face.update(t); this.focus[i] += ((this.actors.length === 1 || i === this.active ? 1 : 0) - this.focus[i]) * .15;
    });
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.draw(this.g, W, H, { top: this.top, bottom: this.bottom });
    this.raf = requestAnimationFrame((n) => this.tick(n));
  }
  // `bottom` is the height covered by captions and buttons.
  draw(g, W, H, { top, bottom }) {
    const t = calm.matches ? 9 : (this.t - this.start) / 1000 || 0, fx = this.fx, fxt = fx ? (this.t - fx.at) / 1000 : 9;
    g.fillStyle = '#07363b'; g.fillRect(0, 0, W, H); g.save();
    let quake = SHAKY[fx?.name] ? Math.exp(-9 * fxt) * SHAKY[fx.name] : 0;
    if (this.actors.length === 2 && t > .62) quake += Math.exp(-9 * (t - .62)); // when VS lands
    if (quake > .01 && !calm.matches) g.translate(Math.sin(this.t / 13) * quake * W * .012, Math.cos(this.t / 17) * quake * W * .012);
    if (this.actors.length === 1) this.panel(g, this.actors[0], 0, { x: 0, y: 0, w: W, h: H }, top, bottom, null);
    else if (this.actors.length) this.duel(g, W, H, top, bottom, t);
    if (this.party) this.shower(g, W, H, bottom);
    if (fxt < .95) this.shout(g, W, H - bottom, fxt);
    g.restore();
  }
  duel(g, W, H, top, bottom, t) {
    const A = H - bottom, wide = W > A * 1.05, m = Math.min(W, A), sl = wide ? W * .045 : W * .05, cx = W / 2, cy = A / 2, line = Math.max(5, m * .014);
    const r = wide ? [{ x: 0, y: 0, w: cx + sl, h: A }, { x: cx - sl, y: 0, w: cx + sl, h: A }] : [{ x: 0, y: 0, w: W, h: cy + sl }, { x: 0, y: cy - sl, w: W, h: cy + sl }];
    const cut = wide ? [[[0, 0], [cx + sl, 0], [cx - sl, A], [0, A]], [[cx + sl, 0], [W, 0], [W, A], [cx - sl, A]]] : [[[0, 0], [W, 0], [W, cy - sl], [0, cy + sl]], [[0, cy + sl], [W, cy - sl], [W, A], [0, A]]];
    const away = Math.pow(1 - Math.min(1, t / .5), 4) * W * .6; // both slide in from their own side
    this.actors.forEach((a, i) => { g.save(); g.translate(i ? away : -away, 0); this.panel(g, a, i, r[i], i || wide ? top * (wide ? 1 : .35) + (wide ? 0 : sl) : top, wide ? A * .05 : sl * (i ? .4 : 1.6), cut[i]); g.restore(); });
    g.strokeStyle = INK; g.lineWidth = line; g.lineCap = 'butt';
    if (away < 2) { g.beginPath(); if (wide) { g.moveTo(cx + sl * 1.1, -A * .05); g.lineTo(cx - sl * 1.1, A * 1.05); } else { g.moveTo(-9, cy + sl * 1.02); g.lineTo(W + 9, cy - sl * 1.02); g.moveTo(-9, A); g.lineTo(W + 9, A); } g.stroke(); }
    const v = clamp((t - .4) / .22, 0, 1); if (!v) return;
    const s = 1 + 1.6 * Math.pow(1 - v, 3), rad = m * .068;
    g.save(); g.globalAlpha = v; g.translate(cx, cy); g.scale(s, s); g.rotate(-.12);
    g.beginPath(); g.arc(0, 0, rad, 0, 7); g.fillStyle = '#ffd21f'; g.fill(); g.lineWidth = line; g.stroke();
    g.fillStyle = INK; g.font = `700 ${rad}px Mukta`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('VS', 0, rad * .08); g.restore();
  }
  // `cut` is the slanted outline of a fighter's half; without one the character has the whole frame.
  panel(g, { who, img, face }, i, r, top, bottom, cut) {
    const { box } = who, iw = img.width, ih = img.height, on = this.focus[i], cover = Math.max(r.w / iw, r.h / ih);
    let s = cut ? clamp(Math.min(r.w * .62 / (box.w * iw), r.h * .74 / (box.h * ih)), cover, cover * 2.6) : cover;
    s *= cut ? 1 + on * .05 : 1; s *= 1 + face.open * .012;
    const fx = this.fx; if (fx?.name === 'dhoom' && fx.by === i && !calm.matches) s *= 1 + .1 * Math.exp((fx.at - this.t) / 260);
    const ox = clamp(r.w / 2 - (box.x + box.w / 2) * iw * s, r.w - iw * s, 0), oy = clamp(r.h / 2 - (box.y + box.h / 2) * ih * s, r.h - ih * s, 0);
    const rage = face.moodName === 'angry' && !calm.matches ? face.open * r.w * .012 : 0, jx = Math.sin(face.t / 19) * rage, jy = Math.cos(face.t / 23) * rage;
    g.save(); g.beginPath(); if (cut) { cut.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); } else g.rect(r.x, r.y, r.w, r.h); g.clip(); g.translate(r.x + jx, r.y + jy);
    g.drawImage(img, ox - rage, oy - rage, iw * s + rage * 2, ih * s + rage * 2);
    if (cut && on < .98) { g.fillStyle = `rgb(7 54 59 / ${(1 - on) * .45})`; g.fillRect(-20, -20, r.w + 40, r.h + 40); }
    // Keep the body where arms, legs and captions all fit.
    const safe = r.h - top - bottom, side = r.w * .19;
    const x1 = clamp(ox + box.x * iw * s, side, r.w * .6), x2 = clamp(ox + (box.x + box.w) * iw * s, Math.max(x1 + r.w * (who.demo ? .1 : .24), who.demo ? 0 : r.w * .4), r.w - side);
    const y1 = clamp(oy + box.y * ih * s, top, top + safe * .55), y2 = clamp(oy + (box.y + box.h) * ih * s, y1 + safe * (who.demo ? .1 : .35), top + safe * (!cut ? .86 : r.h > r.w * 1.05 ? .9 : .78));
    const b = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }, size = Math.min(r.w * .66, b.w * .88, b.h * 1.05, safe * .85), hop = -face.open * size * .02;
    this.heads[i] = { x: r.x + b.x + b.w / 2, y: r.y + b.y + b.h * .47, size, r };
    face.drawBody(g, b, size / 200); face.draw(g, b.x + b.w / 2, b.y + b.h * .47 + hop, size);
    g.restore();
  }
  shout(g, W, H, t) {
    const { name, by } = this.fx, h = this.heads[by]; if (!h) return;
    const [text, fill, ink] = WORDS[name], R = clamp(h.size * .34, 44, Math.min(W, H) * .2), s = pop(t * 1.5);
    g.save(); g.globalAlpha = clamp((.95 - t) / .18, 0, 1);
    g.translate(clamp(h.x + h.size * .5, R * 1.5, W - R * 1.5), clamp(h.y - h.size * .5, R * 1.25, H - R)); g.rotate(-.14); g.scale(s, s);
    g.beginPath(); for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, k = (i % 2 ? .78 : 1 + (i % 3) * .07) * R; g.lineTo(Math.cos(a) * k * 1.4, Math.sin(a) * k); } g.closePath();
    g.lineJoin = 'round'; g.lineWidth = R * .1; g.strokeStyle = INK; g.stroke(); g.fillStyle = fill; g.fill();
    g.font = `400 ${R * .74}px Modak`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink; g.fillText(text, 0, R * .04, R * 2.1); g.restore();
  }
  // Marigold petals for the winner.
  shower(g, W, H, bottom) {
    const { by, at, petals } = this.party, t = (this.t - at) / 1000, r = this.heads[by]?.r; if (!r || t > 6.5) { this.party = null; return; }
    const u = Math.min(W, H) * .013;
    for (const p of petals) {
      const k = (t - p.wait) * p.v; if (k < 0 || k > 1) continue;
      g.save(); g.translate(r.x + (p.x + Math.sin(t * 1.6 + p.sway) * .03) * r.w, r.y - 20 + k * (r.h + 40)); g.rotate(t * p.spin + p.sway); g.scale(1, .35 + Math.abs(Math.sin(t * p.spin)) * .65);
      g.globalAlpha = Math.min(1, (1 - k) * 5); g.fillStyle = p.c; g.beginPath(); g.ellipse(0, 0, u * p.r * 1.5, u * p.r, 0, 0, 7); g.fill(); g.restore();
    }
  }
}
