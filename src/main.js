import '@fontsource/modak/devanagari-400.css'; import '@fontsource/mukta/devanagari-500.css'; import '@fontsource/mukta/devanagari-700.css'; import '@fontsource/mukta/latin-500.css'; import '@fontsource/mukta/latin-700.css';
import './style.css';
import { DEMOS, DEMO_FIGHT } from './demos.js';
import { Scene, actor } from './scene.js';
import { canRecord, record } from './clip.js';
import { speak, stop, unlock, listen, loadVoice, ready, Recognition } from './voice.js';

const $ = (id) => document.getElementById(id);
const video = $('video'), still = $('still'), scene = new Scene($('scene'));
let cast = [], clip = null, endings = null, shown = null; // who is on screen, what they perform, how a fight can end, current beat
let rival = null; // the first fighter, while its opponent is being picked
let history = [], stream = null, job = 0, demo = 0, movie = null, toastTimer, warned = false, mute = false;

const screen = (s) => { document.body.dataset.screen = s; };
const now = () => document.body.dataset.screen;
function toast(msg) { $('toast').textContent = msg; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 5000); }

async function ask(body) {
  let res;
  try { res = await fetch('/api/talk', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(45000) }); }
  catch (e) { throw new Error(e.name === 'TimeoutError' ? 'That took too long. Try again.' : "You're offline. Check your connection."); }
  const out = await res.json().catch(() => ({}));
  if (!res.ok || !out.beats) throw new Error(out.error ?? 'Something broke. Try again.');
  return out;
}

function begin() { // first tap: unlock sound and fetch the voice once
  unlock();
  if (ready() || navigator.connection?.saveData) return;
  loadVoice((p) => { $('load').hidden = false; $('load').textContent = `Getting the Hindi voice, ${Math.round(p * 100)}%`; })
    .then(() => { $('load').hidden = true; refresh(); if (mute && clip) perform(); })
    .catch((e) => { console.error(e); $('load').hidden = true; toast("Couldn't get the Hindi voice. Using your device's voice for now."); });
}
async function openCamera() {
  begin();
  try {
    if (!stream?.active) stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } } });
    video.srcObject = stream; await video.play(); viewfinder();
  } catch (e) {
    stream = null; const photo = rival ? 'Tap Use a photo to add its rival.' : 'Use a photo instead.';
    toast(e.name === 'NotAllowedError' ? `Camera is blocked. ${photo}` : `No camera found. ${photo}`);
  }
}
function viewfinder() {
  job++; stop(); $('ring').hidden = true; $('hint').textContent = rival ? `Now tap a rival for ${rival.who.name}` : 'Tap the thing you want to hear from';
  if (stream?.active) { scene.clear(); screen('live'); } else if (rival) solo(rival); else { scene.clear(); screen('start'); }
}
function live() { rival = clip = endings = null; cast = []; history = []; viewfinder(); }

// Draws exactly what fills the screen, so the model's coordinates match what you see.
function freeze(src, sw, sh) {
  const w = innerWidth, h = innerHeight, k = Math.min(2, 1280 / Math.max(w, h));
  still.width = Math.round(w * k); still.height = Math.round(h * k);
  const s = Math.max(still.width / sw, still.height / sh);
  still.getContext('2d').drawImage(src, (still.width - sw * s) / 2, (still.height - sh * s) / 2, sw * s, sh * s);
}
function jpeg() {
  const c = document.createElement('canvas'), k = Math.min(1, 896 / Math.max(still.width, still.height));
  c.width = still.width * k; c.height = still.height * k; c.getContext('2d').drawImage(still, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .8).split(',')[1];
}
const card = ({ name, object, personality }) => ({ name, object, personality });

async function wake(tap) {
  const id = ++job, first = rival; screen('thinking'); $('ring').hidden = false;
  $('ring').style.left = `${(tap?.x ?? .5) * 100}%`; $('ring').style.top = `${(tap?.y ?? .4) * 100}%`;
  try {
    const c = await ask({ image: jpeg(), tap, ...(first && { rival: card(first.who) }) });
    if (id !== job) return;
    c.box ??= { x: Math.max(0, (tap?.x ?? .5) - .2), y: Math.max(0, (tap?.y ?? .4) - .12), w: .4, h: .24 };
    if (first) fight(first, actor(c, still), c); else meet(actor(c, still));
  } catch (e) { if (id === job) { viewfinder(); toast(e.message); } }
}
function solo(a) { cast = [a]; scene.set(cast); screen('talk'); $('talk').dataset.mode = 'solo'; $('ring').hidden = true; refresh(); measure(); }
function meet(a) { rival = endings = null; history = []; solo(a); say(a.who.beats); }
function say(beats) { clip = { beats }; movie = null; history.push({ text: beats.map((b) => b.line).join(' ') }); refresh(); return perform(); }

async function fight(a, b, { beats, endings: ends }) {
  // Both use the same recorded voice, so keep their pitches well apart.
  const pa = a.who.pitch; if (Math.abs(pa - b.who.pitch) < .32) b.who.pitch = pa > 1.12 ? pa - .36 : pa + .36;
  rival = null; history = []; endings = ends; movie = null; cast = [a, b]; clip = { beats };
  scene.set(cast); $('ring').hidden = true; $('talk').dataset.mode = 'fight'; $('verdict').hidden = true; screen('talk'); refresh();
  $('winA').textContent = a.who.name; $('winB').textContent = b.who.name;
  const mine = clip, how = await perform(); if (mine === clip && how !== 'stopped') verdict();
}
function verdict() { if (endings) { $('verdict').hidden = false; measure(); } }
function judge(i) {
  const end = endings?.[i]; if (!end) return;
  unlock(); stop(); endings = null; movie = null; $('verdict').hidden = true;
  const said = clip; clip = { beats: end }; refresh(); const mine = clip;
  perform().then(() => { // replays and the video include the whole fight
    if (mine !== clip) return;
    const whole = said.audio?.length === said.beats.length && mine.audio?.length === end.length;
    clip = { beats: [...said.beats, ...end], ...(whole && { audio: [...said.audio, ...mine.audio] }) }; refresh();
  });
}

function onBeat(b) {
  const a = cast[b.by]; if (!a) return;
  shown = { name: a.who.name, line: b.line }; scene.active = b.by; a.face.setMood(b.mood); $('name').textContent = a.who.name;
  $('line').textContent = cast.length > 1 ? b.line : clip.beats.map((x) => x.line).join(' ');
  measure();
}
const mouth = (i, open, wide) => { if (cast[i]) cast[i].face.target = { open, wide }; };
function measure() { scene.bottom = cast.length > 1 ? Math.max(260, innerHeight * .36) : $('talk').offsetHeight; }
async function perform() {
  if (!clip) return 'stopped';
  onBeat(clip.beats[0]); // show the words at once; the voice can take a moment
  try {
    const how = await speak(clip, cast.map((a) => a.who), onBeat, mouth); mute = how === 'silent';
    if (mute && !warned) { warned = true; toast(navigator.connection?.saveData ? 'Data saver is on, so the Hindi voice was not downloaded.' : 'It will speak as soon as the voice finishes downloading.'); }
    return how;
  } catch (e) { console.error(e); toast('The voice stumbled. Tap Say it again.'); return 'failed'; }
}
function refresh() {
  const b = $('share'); b.hidden = !canRecord(); b.disabled = !ready();
  b.textContent = movie ? (navigator.canShare?.({ files: [movie] }) ? 'Send video' : 'Save video') : 'Make video';
}

$('stage').addEventListener('click', (e) => {
  if (now() !== 'live' || e.target.closest('button') || !video.videoWidth) return;
  unlock(); freeze(video, video.videoWidth, video.videoHeight); wake({ x: e.clientX / innerWidth, y: e.clientY / innerHeight });
});
$('open').onclick = openCamera;
async function demoActor(d) {
  const img = new Image(); img.src = d.photo; await img.decode();
  const c = document.createElement('canvas'), x = c.getContext('2d'), W = c.width = innerWidth * 2, H = c.height = innerHeight * 2, { spot } = d;
  // Put the object above the buttons, and mirror the photo to fill any gap over or under it.
  const s = Math.max(W / img.width, Math.min(W * .62 / (spot.w * img.width), H * .36 / (spot.h * img.height))), w = img.width * s, h = img.height * s;
  const ox = Math.max(W - w, Math.min(0, W / 2 - (spot.x + spot.w / 2) * w)), oy = H * .33 - (spot.y + spot.h / 2) * h;
  for (let i = -Math.ceil(oy / h); oy + i * h < H; i++) { x.save(); x.translate(ox, oy + i * h + (i % 2 ? h : 0)); x.scale(1, i % 2 ? -1 : 1); x.drawImage(img, 0, 0, w, h + 1); x.restore(); }
  freeze(c, W, H);
  return actor({ ...d, demo: true, box: { x: (ox + spot.x * w) / W, y: (oy + spot.y * h) / H, w: spot.w * w / W, h: spot.h * h / H } }, still);
}
async function showDemo(picks, play) {
  begin(); stop(); const id = ++job;
  try { const actors = []; for (const d of picks) actors.push(await demoActor(d)); if (id === job) play(...actors); }
  catch (e) { console.error(e); if (id === job) toast("Couldn't load the demo. Check your connection."); }
}
$('demo').onclick = () => showDemo([DEMOS[demo++ % DEMOS.length]], meet);
$('demofight').onclick = () => showDemo(DEMO_FIGHT.cast.map((i) => DEMOS[i]), (a, b) => fight(a, b, DEMO_FIGHT));
$('fight').onclick = () => { if (!cast[0]) return; stop(); rival = cast[0]; openCamera(); };
$('winA').onclick = () => judge(0); $('winB').onclick = () => judge(1);
$('next').onclick = () => (cast.length === 1 && cast[0].who.demo && !stream ? $('demo').onclick() : live());
$('home').onclick = () => { stream?.getTracks().forEach((t) => t.stop()); stream = null; live(); };
$('again').onclick = async () => { unlock(); $('verdict').hidden = true; const mine = clip; if (await perform() !== 'stopped' && mine === clip) verdict(); };
$('share').onclick = async () => {
  unlock(); const b = $('share');
  if (movie) {
    if (navigator.canShare?.({ files: [movie] })) { try { await navigator.share({ files: [movie], title: 'बकबक' }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(movie), download: movie.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return;
  }
  const mine = clip; b.disabled = true; b.textContent = 'Recording'; $('verdict').hidden = true;
  shown = { name: cast[mine.beats[0].by].who.name, line: mine.beats[0].line };
  try { const f = await record(scene, () => shown, perform); if (mine === clip) movie = f; } catch (e) { console.error(e); toast("Couldn't make the video. Try again."); }
  refresh(); if (mine === clip) verdict();
};
$('photo').onclick = () => { begin(); $('file').click(); };
$('file').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const b = await createImageBitmap(f); job++; stop(); freeze(b, b.width, b.height); } catch { toast("Couldn't open that photo. Try a JPG or PNG."); return; }
  wake(null);
};
$('about').onclick = () => $('info').showModal();

async function reply(text) {
  if (!text || cast.length !== 1) return;
  rival = null; const id = ++job, w = cast[0].who; stop(); history.push({ me: true, text }); $('text').value = ''; $('line').textContent = '…';
  try { const a = await ask({ who: card(w), history }); if (id === job) say(a.beats); }
  catch (e) { if (id === job) { history.pop(); $('text').value = text; $('line').textContent = clip.beats.map((b) => b.line).join(' '); toast(e.message); } }
}
$('reply').onsubmit = (e) => { e.preventDefault(); unlock(); $('text').blur(); reply($('text').value.trim()); };
$('mic').hidden = !Recognition;
$('mic').onclick = async () => {
  unlock(); stop(); $('mic').textContent = 'Listening'; $('mic').disabled = true;
  try { await reply((await listen()).trim()); } catch (e) { toast(e.message); }
  $('mic').textContent = 'Speak'; $('mic').disabled = false;
};
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else if (now() === 'live' && !stream?.active) openCamera(); });
