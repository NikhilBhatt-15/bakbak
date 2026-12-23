// Records the performance as a vertical video with sound.
import { tapeTrack } from './voice.js';
const TYPES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'];
const type = () => TYPES.find((t) => window.MediaRecorder?.isTypeSupported(t));
export const canRecord = () => !!type() && 'captureStream' in HTMLCanvasElement.prototype;

function wrap(g, text, max) {
  const out = ['']; for (const w of text.split(/\s+/)) { const t = `${out.at(-1)} ${w}`.trim(); if (g.measureText(t).width > max && out.at(-1)) out.push(w); else out[out.length - 1] = t; }
  return out;
}
// `caption()` returns the { name, line } being spoken right now.
export async function record(scene, caption, perform) {
  const W = 720, H = 1280, FOOT = 330, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = H;
  const paint = () => {
    scene.draw(g, W, H, { top: 40, bottom: FOOT });
    const { name, line } = caption(); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    let size = 42, lines; do { size -= 2; g.font = `700 ${size}px Mukta`; lines = wrap(g, line, W - 130); } while (lines.length > 3 && size > 26);
    const box = 86 + lines.length * size * 1.35, y = H - 84 - box;
    g.fillStyle = '#ffd21f'; g.strokeStyle = '#160b18'; g.lineWidth = 6; g.beginPath(); g.roundRect(30, y, W - 60, box, 30); g.fill(); g.stroke();
    g.fillStyle = '#160b18'; lines.forEach((l, i) => g.fillText(l, 62, y + 66 + size * (.95 + i * 1.35)));
    g.fillStyle = '#a80d59'; g.font = '700 40px Mukta'; g.fillText(name, 62, y + 52, W - 124);
    g.textAlign = 'center'; g.font = '400 44px Modak'; g.lineWidth = 8; g.strokeText('बकबक', W / 2, H - 26); g.fillStyle = '#ffd21f'; g.fillText('बकबक', W / 2, H - 26);
  };
  paint(); const timer = setInterval(paint, 1000 / 30);
  const video = c.captureStream(30), stream = new MediaStream([...video.getVideoTracks(), tapeTrack()]);
  const rec = new MediaRecorder(stream, { mimeType: type(), videoBitsPerSecond: 3_500_000 }), parts = [];
  rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
  const done = new Promise((r, x) => { rec.onstop = r; rec.onerror = () => x(new Error("Couldn't record the video.")); });
  let how;
  try { rec.start(500); how = await perform(); await new Promise((r) => setTimeout(r, 500)); rec.stop(); await done; }
  finally { clearInterval(timer); video.getTracks().forEach((t) => t.stop()); }
  if (how !== 'done') return null;
  const mime = rec.mimeType.split(';')[0] || type().split(';')[0];
  return new File([new Blob(parts, { type: mime })], `bakbak.${mime.includes('mp4') ? 'mp4' : 'webm'}`, { type: mime });
}
