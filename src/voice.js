import { playSound } from './sounds.js';
// One interface over two voices: the downloaded Hindi voice, and the device's own while that isn't ready.
const synth = window.speechSynthesis;
const hindi = () => synth?.getVoices().find((v) => /^hi\b/i.test(v.lang.replace('_', '-')));
synth?.getVoices(); // starts loading the list in Chrome

let ctx, bus, out, meter, tape, worker, loading, isReady = false, seq = 0;
const jobs = new Map();
export const ready = () => isReady;

// Phones only allow sound after a tap, so call this inside one.
export function unlock() {
  if (!ctx) {
    ctx = new AudioContext(); bus = ctx.createGain(); out = ctx.createGain(); meter = ctx.createAnalyser(); meter.fftSize = 512; tape = ctx.createMediaStreamDestination();
    bus.connect(meter); bus.connect(out); out.connect(ctx.destination); out.connect(tape); // sounds skip the meter, so they don't move mouths
  }
  ctx.resume();
  if (!isReady && synth && !synth.speaking) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); }
}
export const tapeTrack = () => tape.stream.getAudioTracks()[0];

export function loadVoice(onProgress) {
  return loading ??= new Promise((resolve, reject) => {
    worker = new Worker(new URL('./voice-worker.js', import.meta.url), { type: 'module' });
    const fail = (m) => { worker.terminate(); loading = null; isReady = false; jobs.forEach((j) => j.fail(new Error(m))); jobs.clear(); reject(new Error(m)); };
    worker.onerror = (e) => fail(e.message || 'Voice failed to start');
    worker.onmessage = ({ data: d }) => {
      if (d.progress != null) onProgress?.(d.progress);
      else if (d.ready) { isReady = true; resolve(); }
      else if (d.failed) fail(d.failed);
      else if (d.error) { jobs.get(d.id)?.fail(new Error(d.error)); jobs.delete(d.id); }
      else if (d.done) { jobs.get(d.id)?.end(); jobs.delete(d.id); }
      else jobs.get(d.id)?.chunk(d);
    };
    worker.postMessage({ load: true });
  });
}

const shape = (ch = ' ') => {
  if (/[आाऔौअऐै]/.test(ch)) return [1, 1.05];
  if (/[इिईीएे]/.test(ch)) return [.4, 1.25];
  if (/[उुऊूओो]/.test(ch)) return [.55, .55];
  if (/[पफबभम]/.test(ch)) return [0, .95];
  if (/[\s,.!?।]/.test(ch)) return [.03, 1];
  return [.45, .97];
};
let stopCurrent = () => {};
export const stop = () => stopCurrent();

// Performs clip.beats: [{ by, mood, line, sound }]. `cast[by]` has pitch and rate, `onBeat` fires as each one starts,
// `mouth(by, open, wide)` moves a face, `onSound` fires as a beat's sound effect plays. Resolves to 'done', 'stopped' or 'silent' (no Hindi voice available).
export function speak(clip, cast, onBeat, mouth, onSound) {
  stopCurrent();
  return isReady ? studio(clip, cast, onBeat, mouth, onSound) : device(clip, cast, onBeat, mouth, onSound);
}

async function studio(clip, cast, onBeat, mouth, onSound) {
  const { beats } = clip, nodes = [], parts = [], audio = clip.audio ??= [], id = ++seq, have = audio.length;
  let stopped = false, finish, crash, at = 0, shown = -1, heard = -1;
  const over = new Promise((r, x) => { finish = r; crash = x; });
  const samples = new Float32Array(meter.fftSize);
  const timer = setInterval(() => {
    const now = ctx.currentTime, i = parts.findLastIndex((p) => now >= p.at), p = parts[i];
    if (i > shown) { if (shown >= 0) mouth(beats[shown].by, 0, 1); shown = i; onBeat(beats[i], i); }
    if (p && i > heard && now >= p.at + p.len) { heard = i; if (beats[i].sound !== 'none') onSound(beats[i]); }
    if (p && now < p.at + p.len) {
      meter.getFloatTimeDomainData(samples);
      const loud = Math.sqrt(samples.reduce((s, v) => s + v * v, 0) / samples.length);
      mouth(beats[i].by, Math.min(1, loud * 6), shape(beats[i].line[Math.floor((now - p.at) / p.len * beats[i].line.length)])[1]);
    } else if (p) mouth(beats[i].by, 0, 1);
    if (parts.length === beats.length && now > at) finish();
  }, 33);
  stopCurrent = () => { stopped = true; worker?.postMessage({ cancel: id }); jobs.delete(id); nodes.forEach((s) => { try { s.stop(); } catch { /* already over */ } }); finish(); };

  const play = ({ pcm, rate: sr }) => {
    const { by, sound } = beats[parts.length], pitch = cast[by].pitch;
    const b = ctx.createBuffer(1, pcm.length, sr); b.copyToChannel(pcm, 0);
    const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = pitch; s.connect(bus);
    at = Math.max(at, ctx.currentTime + .05); s.start(at); nodes.push(s);
    const len = b.duration / pitch; parts.push({ at, len }); at += len + .06;
    if (sound !== 'none') { const fx = playSound(ctx, out, sound, at); nodes.push(...fx.nodes); at += fx.len; }
    at += .1;
  };
  audio.forEach(play);
  if (have < beats.length) {
    jobs.set(id, { chunk: (d) => { audio.push(d); play(d); }, end: () => {}, fail: crash });
    // Playing back at `pitch` also speeds speech up; stretching it first cancels that out.
    worker.postMessage({ id, items: beats.slice(have).map((b) => ({ text: b.line, stretch: cast[b.by].pitch / cast[b.by].rate })) });
  }
  try { await over; } finally { clearInterval(timer); cast.forEach((_, i) => mouth(i, 0, 1)); }
  return stopped ? 'stopped' : 'done';
}

async function device({ beats }, cast, onBeat, mouth, onSound) {
  let stopped = false, finish = () => {};
  stopCurrent = () => { stopped = true; synth?.cancel(); finish(); };
  for (let i = 0; synth && !hindi() && i < 8; i++) await new Promise((r) => setTimeout(r, 100));
  const v = hindi();
  for (const [n, b] of beats.entries()) {
    if (stopped) return 'stopped';
    const { pitch, rate } = cast[b.by], text = b.line, cps = 13 * rate; let t0 = 0, base = 0, guard;
    const over = new Promise((r) => { finish = r; }); onBeat(b, n);
    const timer = setInterval(() => {
      if (!t0) return;
      const i = Math.floor(base + (performance.now() - t0) / 1000 * cps); mouth(b.by, ...(i < text.length ? shape(text[i]) : [0, 1]));
      if (!v && i >= text.length) finish();
    }, 40);
    if (v) {
      const u = new SpeechSynthesisUtterance(text); Object.assign(u, { voice: v, lang: 'hi-IN', pitch, rate });
      u.onstart = () => { t0 = performance.now(); }; u.onboundary = (e) => { base = e.charIndex; t0 = performance.now(); };
      u.onend = u.onerror = () => finish(); if (!n) synth.cancel(); synth.speak(u);
      guard = setTimeout(finish, 6000 + text.length / cps * 2500); // some engines never fire onend
    } else t0 = performance.now();
    await over; clearInterval(timer); clearTimeout(guard); mouth(b.by, 0, 1);
    if (!stopped && b.sound !== 'none') { onSound(b); const fx = playSound(ctx, out, b.sound, ctx.currentTime); await new Promise((r) => { finish = r; setTimeout(r, fx.len * 1000); }); }
  }
  return stopped ? 'stopped' : v ? 'done' : 'silent';
}

export const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
export function listen() {
  return new Promise((resolve, reject) => {
    const r = new Recognition(); r.lang = 'hi-IN'; let got = '';
    r.onresult = (e) => { got = e.results[0][0].transcript; };
    r.onerror = (e) => reject(new Error(e.error === 'not-allowed' ? 'Microphone is blocked. Allow it, or type instead.' : "Didn't catch that. Try again or type it."));
    r.onend = () => resolve(got); r.start();
  });
}
