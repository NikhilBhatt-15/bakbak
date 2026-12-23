// Draws one character on its photo, or two in a split-screen fight. The screen and the video both use this.
import { Face } from './face.js';
const INK = '#160b18', clamp = (v, lo, hi) => Math.max(lo, Math.min(Math.max(lo, hi), v));

// The object's own colour, so its eyelids and shoes look like part of it.
function colourOf(img, b) {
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

export class Scene {
  constructor(canvas) { this.el = canvas; this.g = canvas.getContext('2d'); this.actors = []; this.active = 0; this.focus = [1, 1]; }
  set(actors) { this.actors = actors; this.active = 0; this.focus = [1, 1]; if (!this.raf) this.raf = requestAnimationFrame((t) => this.tick(t)); }
  clear() { this.actors = []; cancelAnimationFrame(this.raf); this.raf = 0; }
  tick(t) {
    const W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (this.el.width !== w || this.el.height !== h) { this.el.width = w; this.el.height = h; }
    this.actors.forEach((a, i) => { a.face.update(t); this.focus[i] += ((this.actors.length === 1 || i === this.active ? 1 : 0) - this.focus[i]) * .15; });
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.draw(this.g, W, H, { top: 64, bottom: this.bottom ?? 330 });
    this.raf = requestAnimationFrame((n) => this.tick(n));
  }
  // `bottom` is the height covered by captions and buttons.
  draw(g, W, H, { top, bottom }) {
    g.fillStyle = '#07363b'; g.fillRect(0, 0, W, H);
    if (this.actors.length === 1) { this.panel(g, this.actors[0], 0, { x: 0, y: 0, w: W, h: H }, top, bottom, false); return; }
    const h = (H - bottom) / 2, line = Math.max(6, W * .018);
    this.actors.forEach((a, i) => this.panel(g, a, i, { x: 0, y: i * h, w: W, h }, i ? h * .08 : top, 0, true));
    g.fillStyle = INK; g.fillRect(0, h - line / 2, W, line); g.fillRect(0, h * 2 - line / 2, W, line);
    const r = W * .075; g.beginPath(); g.arc(W / 2, h, r, 0, 7); g.fillStyle = '#ffd21f'; g.fill(); g.lineWidth = line * .8; g.strokeStyle = INK; g.stroke();
    g.fillStyle = INK; g.font = `700 ${r}px Mukta`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('VS', W / 2, h + r * .08); g.textBaseline = 'alphabetic';
  }
  panel(g, { who, img, face }, i, r, top, bottom, duel) {
    const { box } = who, iw = img.width, ih = img.height, on = this.focus[i], cover = Math.max(r.w / iw, r.h / ih);
    let s = duel ? clamp(Math.min(r.w * .52 / (box.w * iw), r.h * .74 / (box.h * ih)), cover, cover * 2.6) : cover;
    s *= duel ? 1 + on * .05 : 1; s *= 1 + face.open * .012;
    const ox = clamp(r.w / 2 - (box.x + box.w / 2) * iw * s, r.w - iw * s, 0), oy = clamp(r.h / 2 - (box.y + box.h / 2) * ih * s, r.h - ih * s, 0);
    const rage = face.moodName === 'angry' ? face.open * r.w * .012 : 0, jx = Math.sin(face.t / 19) * rage, jy = Math.cos(face.t / 23) * rage;
    g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip(); g.translate(r.x + jx, r.y + jy);
    g.drawImage(img, ox - rage, oy - rage, iw * s + rage * 2, ih * s + rage * 2);
    if (duel && on < .98) { g.fillStyle = `rgb(7 54 59 / ${(1 - on) * .45})`; g.fillRect(-20, -20, r.w + 40, r.h + 40); }
    // Keep the body where arms, legs and captions all fit.
    const safe = r.h - top - bottom, side = r.w * .19;
    const x1 = clamp(ox + box.x * iw * s, side, r.w * .6), x2 = clamp(ox + (box.x + box.w) * iw * s, Math.max(x1 + r.w * .24, r.w * .4), r.w - side);
    const y1 = clamp(oy + box.y * ih * s, top, top + safe * .55), y2 = clamp(oy + (box.y + box.h) * ih * s, y1 + safe * .35, top + safe * (duel ? .78 : .86));
    const b = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }, size = Math.min(r.w * .66, b.w * .88, b.h * 1.05, safe * .85), hop = -face.open * size * .02;
    face.drawBody(g, b, size / 200); face.draw(g, b.x + b.w / 2, b.y + b.h * .47 + hop, size);
    g.restore();
  }
}
