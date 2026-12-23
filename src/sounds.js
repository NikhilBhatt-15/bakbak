// Comic sound effects, synthesised so there is nothing to download or license.
let hiss;
const noise = (ctx) => {
  if (!hiss) { hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(); s.buffer = hiss; return s;
};
export function playSound(ctx, out, name, t) {
  const nodes = [];
  const env = (at, len, vol, attack = .005) => { const g = ctx.createGain(); g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + attack); g.gain.exponentialRampToValueAtTime(.0001, at + len); g.connect(out); return g; };
  const tone = (type, at, len, vol, from, to = from, attack) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + len); o.connect(env(at, len, vol, attack)); o.start(at); o.stop(at + len); nodes.push(o); return o; };
  const burst = (at, len, vol, type, freq, attack) => { const s = noise(ctx), f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; s.connect(f); f.connect(env(at, len, vol, attack)); s.start(at); s.stop(at + len); nodes.push(s); };
  const make = {
    whistle() { burst(t, 1.1, .35, 'highpass', 3500, .15); tone('sine', t + .08, 1, .16, 1900, 2350, .12); tone('sine', t + .08, 1, .08, 2500, 3050, .12); return 1.15; },
    slap() { burst(t, .13, 1, 'bandpass', 1500, .002); tone('sine', t, .1, .5, 260, 90); return .4; },
    dhoom() { [0, .28, .42].forEach((d, i) => { tone('sine', t + d, .35, .9, i ? 150 : 120, 45); burst(t + d, .07, .4, 'lowpass', 900); }); [220, 261.6, 329.6].forEach((f) => tone('sawtooth', t + .56, .75, .09, f, f, .03)); tone('sine', t + .56, .8, .8, 110, 40); return 1.35; },
    sad() { [311, 293, 277].forEach((f, i) => tone('sawtooth', t + i * .3, .28, .13, f, f * .98, .03)); tone('sawtooth', t + .9, .8, .14, 261, 225, .03); return 1.7; },
    ding() { [1, 2.76, 5.4].forEach((k, i) => tone('sine', t, 1 - i * .25, .3 / (i + 1), 880 * k)); return .75; },
    boing() { tone('triangle', t, .18, .4, 140, 520); tone('triangle', t + .16, .2, .3, 480, 190); tone('triangle', t + .34, .22, .2, 210, 420); return .6; },
    crash() { [0, .12, .2, .37].forEach((d, i) => { burst(t + d, .3, .4 / (i + 1), 'highpass', 2500); [1370, 2110, 3290].forEach((f) => tone('square', t + d, .25, .035, f * (1 + i * .13))); }); return .8; },
  }[name];
  return { nodes, len: make ? make() : 0 };
}
