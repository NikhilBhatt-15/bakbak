// A character's animated state and how it is drawn: eyes, brows, mouth, arms and legs.
const MOOD = { // brow angle, brow lift, upper lid, mouth curve
  angry: [16, 5, .22, -9], smug: [-7, -3, .38, 9], sad: [-17, -4, .25, -11],
  dramatic: [-12, -10, 0, 3], sleepy: [-3, 3, .52, -2], happy: [-5, -7, 0, 13],
};
const ARMS = { // [out, down] of each hand from its shoulder: left, right
  angry: [[34, 34], [44, -62]], smug: [[34, 32], [34, 32]], sad: [[12, 62], [12, 62]],
  dramatic: [[10, 22], [48, -78]], sleepy: [[10, 60], [16, 58]], happy: [[44, -50], [44, -50]],
};
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
// A springy 0 to 1 that overshoots once. `t` is in seconds.
export const pop = (t) => (t <= 0 ? 0 : calm.matches ? 1 : 1 - Math.exp(-7 * t) * (Math.cos(13 * t) + .54 * Math.sin(13 * t)));
const INK = '#160b18', TAU = Math.PI * 2, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

export class Face {
  constructor() {
    this.target = { open: 0, wide: 1 }; this.open = 0; this.wide = 1; this.look = [0, 0]; this.gaze = [0, 0]; this.lid = '#ffd21f';
    this.blinkAt = 0; this.t = 0; this.squash = 0; this.speed = 0; this.birth = null; this.delay = 0; this.follow = null; this.setMood('happy'); this.pose = [...this.mood]; this.arms = ARMS.happy.map((a) => [...a]);
  }
  // A push that squashes the face, then springs back.
  kick(v = 3) { if (!calm.matches) this.speed += v; }
  grown(ms) { return this.birth === null ? 0 : pop((this.t - this.birth - this.delay - ms) / 1000); }
  setMood(m) { if (m !== this.moodName && this.t) this.kick(); this.moodName = MOOD[m] ? m : 'happy'; this.mood = MOOD[this.moodName]; }
  update(t) {
    const dt = Math.min(.033, (t - this.t) / 1000 || 0); this.t = t; this.birth ??= t;
    this.speed += (-300 * this.squash - 12 * this.speed) * dt; this.squash += this.speed * dt;
    this.open += (this.target.open - this.open) * .4; this.wide += (this.target.wide - this.wide) * .3;
    this.pose = mix(this.pose, this.mood, .18); this.arms = this.arms.map((a, i) => mix(a, ARMS[this.moodName][i], .14));
    if (t > this.blinkAt + 140) { this.blinkAt = t + 1800 + Math.random() * 3000; this.gaze = [(Math.random() - .5) * 18, (Math.random() - .5) * 12]; }
    this.blinking = t > this.blinkAt; this.look = mix(this.look, this.follow ?? this.gaze, .16);
  }
  // Rubber-hose limbs around `b`, the object's rectangle. `u` is the face's scale.
  drawBody(g, b, u) {
    const arm = this.grown(260), leg = this.grown(360); if (arm <= .01) return;
    const wave = Math.sin(this.t / 70) * this.open * 14, sway = Math.sin(this.t / 600) * 3, y = b.y + b.h * .56;
    const limb = (x0, y0, cx, cy, x1, y1) => { for (const [w, c] of [[17, '#fff8e3'], [11, INK]]) { g.lineWidth = w * u; g.strokeStyle = c; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1); g.stroke(); } };
    g.save(); g.lineCap = 'round';
    this.arms.forEach(([ax, ay], i) => {
      const dx = ax * arm, dy = ay * arm;
      const s = i ? 1 : -1, x = i ? b.x + b.w : b.x, hx = x + s * dx * u, hy = y + (dy + (i ? wave : -wave * .5) + sway) * u;
      limb(x - s * 4 * u, y, x + s * (dx + 26 * arm) * u, y + (dy > 0 ? dy * .4 : 12 * arm) * u, hx, hy);
      g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 5 * u; g.beginPath(); g.arc(hx, hy, 14 * u * Math.min(1.2, arm), 0, TAU); g.fill(); g.stroke();
    });
    if (leg > .01) for (const s of [-1, 1]) {
      const x = b.x + b.w / 2 + s * Math.min(b.w * .22, 46 * u), y0 = b.y + b.h - 4 * u, fy = y0 + 34 * u * leg - Math.max(0, s * wave) * .5 * u;
      limb(x, y0, x + s * 5 * u, y0 + 18 * u * leg, x + s * 3 * u, fy);
      g.fillStyle = this.lid; g.strokeStyle = INK; g.lineWidth = 5 * u; g.beginPath(); g.ellipse(x + s * 11 * u, fy + 5 * u, 20 * u * leg, 11 * u * leg, 0, 0, TAU); g.fill(); g.stroke();
    }
    g.restore();
  }
  // Centred on x, y. `width` is the face's width.
  draw(g, x0, y0, width) {
    const [angle, lift, lid, curve] = this.pose, shut = this.blinking ? 1 : lid, k = width / 200, squash = this.open * .07 - this.squash;
    g.save(); g.translate(x0, y0); g.scale(k * (1 - squash * .6), k * (1 + squash)); g.translate(-100, -80);
    const zoom = (x, y, v) => { g.translate(x, y); g.scale(v, v); g.translate(-x, -y); }, eyes = [this.grown(0), this.grown(90)], lips = this.grown(190);
    if (eyes[1] > .9) for (const x of [60, 140]) { g.fillStyle = 'rgb(22 11 24 / .22)'; g.beginPath(); g.ellipse(x + 5, 71, 35, 38, 0, 0, TAU); g.fill(); }
    g.lineWidth = 6; g.strokeStyle = INK; g.lineJoin = g.lineCap = 'round';
    for (const x of [60, 140]) {
      const big = eyes[x < 100 ? 0 : 1]; if (big <= .01) continue; g.save(); zoom(x, 62, big);
      const eye = new Path2D(); eye.ellipse(x, 62, 31, 35, 0, 0, TAU);
      g.fillStyle = '#fff'; g.fill(eye); g.save(); g.clip(eye);
      const px = x + this.look[0], py = 64 + this.look[1];
      g.fillStyle = INK; g.beginPath(); g.arc(px, py, 15, 0, TAU); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(px + 5, py - 6, 5, 0, TAU); g.fill();
      if (shut > .02) { const y = 26 + shut * 73; g.fillStyle = this.lid; g.fillRect(x - 36, 20, 72, y - 20); g.beginPath(); g.moveTo(x - 36, y); g.lineTo(x + 36, y); g.stroke(); }
      g.restore(); g.stroke(eye);
      g.save(); g.translate(x, 16 + lift - this.open * 5); g.rotate((x < 100 ? 1 : -1) * angle * Math.PI / 180);
      g.fillStyle = INK; g.beginPath(); g.roundRect(-30, -6, 60, 12, 6); g.fill(); g.restore(); g.restore();
    }
    if (lips <= .01) { g.restore(); return; } zoom(100, 122, lips);
    const w = 36 * this.wide, o = this.open * 38, y = 122, m = new Path2D();
    m.moveTo(100 - w, y - curve * .5); m.quadraticCurveTo(100, y + curve - o * .25, 100 + w, y - curve * .5); m.quadraticCurveTo(100, y + curve + o * 1.7 + 3, 100 - w, y - curve * .5); m.closePath();
    g.fillStyle = '#6d0f2d'; g.fill(m);
    if (this.open > .2) { g.save(); g.clip(m); g.fillStyle = '#ff6f91'; g.beginPath(); g.ellipse(100, y + curve + o * .95 + 8, 20, 13, 0, 0, TAU); g.fill(); g.restore(); }
    g.stroke(m); g.restore();
  }
}
