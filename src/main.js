import '@fontsource/modak/devanagari-400.css'; import '@fontsource/mukta/devanagari-500.css'; import '@fontsource/mukta/devanagari-700.css'; import '@fontsource/mukta/latin-500.css'; import '@fontsource/mukta/latin-700.css';
import './style.css';
import { DEMOS, FIGHTS } from './demos.js';
import { Shelf } from './shelf.js';
import { calm } from './face.js';
import { Scene, actor } from './scene.js';
import { canRecord, record } from './clip.js';
import { speak, stop, unlock, listen, loadVoice, ready, Recognition } from './voice.js';

const $ = (id) => document.getElementById(id);
const video = $('video'), still = $('still'), frame = $('frame'), wide = matchMedia('(min-width: 860px) and (min-aspect-ratio: 1/1)'), scene = new Scene($('scene'));
let cast = [], clip = null, endings = null, shown = null; // who is on screen, what they perform, how a fight can end, current beat
let rival = null; // the first fighter, while its opponent is being picked
let history = [], stream = null, job = 0, demo = 0, movie = null, toastTimer, warned = false, mute = false;

// Changes screen. With `at`, the new one opens as a circle from that point.
let want = 'start';
const now = () => want;
function screen(s, at) {
  const from = want; want = s;
  const go = () => { document.body.dataset.screen = want; shelf.run(want === 'start'); measure(); };
  if (from === s || !at || calm.matches || !document.startViewTransition) return go();
  const root = document.documentElement.style; root.setProperty('--x', `${at.x}px`); root.setProperty('--y', `${at.y}px`);
  const v = document.startViewTransition(go); v.ready.catch(() => {}); v.finished.catch(() => {});
}
const middle = (el) => { const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
function toast(msg) { $('toast').textContent = msg; $('toast').classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), 5000); }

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
  loadVoice((p) => { $('load').hidden = false; $('load').firstChild.textContent = `Getting the Hindi voice, ${Math.round(p * 100)}%`; $('load').style.setProperty('--p', p); })
    .then(() => { $('load').hidden = true; refresh(); if (mute && clip) perform(); })
    .catch((e) => { console.error(e); $('load').hidden = true; toast("Couldn't get the Hindi voice. Using your device's voice for now."); });
}
async function openCamera() {
  begin();
  try {
    if (!stream?.active) stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } } });
    video.srcObject = stream; await video.play(); viewfinder(middle($('open')));
  } catch (e) {
    stream = null; const photo = rival ? 'Tap Use a photo to add its rival.' : 'Use a photo instead.';
    toast(e.name === 'NotAllowedError' ? `Camera is blocked. ${photo}` : `No camera found. ${photo}`);
  }
}
function viewfinder(at) {
  job++; stop(); $('ring').hidden = true; $('hint').textContent = rival ? `Now pick a rival for ${rival.who.name}` : wide.matches ? 'Click the thing you want to hear from' : 'Tap the thing you want to hear from';
  if (stream?.active) { scene.clear(); screen('live', at); } else if (rival) solo(rival); else { scene.clear(); screen('start', at); }
}
function live(at) { rival = clip = endings = null; cast = []; history = []; viewfinder(at); }

// Draws exactly what fills the screen, so the model's coordinates match what you see.
function freeze(src, sw, sh) {
  const w = frame.clientWidth, h = frame.clientHeight, k = Math.min(2, 1280 / Math.max(w, h));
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
  const id = ++job, first = rival; $('hint').textContent = 'Waking it up'; screen('thinking', tap === null && now() === 'start' && middle(frame)); $('ring').hidden = false;
  $('ring').style.left = `${(tap?.x ?? .5) * 100}%`; $('ring').style.top = `${(tap?.y ?? .4) * 100}%`;
  try {
    const c = await ask({ image: jpeg(), tap, ...(first && { rival: card(first.who) }) });
    if (id !== job) return;
    c.box ??= { x: Math.max(0, (tap?.x ?? .5) - .2), y: Math.max(0, (tap?.y ?? .4) - .12), w: .4, h: .24 };
    if (first) fight(first, actor(c, still), c); else meet(actor(c, still));
  } catch (e) { if (id === job) { viewfinder(); toast(e.message); } }
}
function solo(a, at) { cast = [a]; scene.set(cast); $('talk').dataset.mode = 'solo'; $('who').textContent = a.who.name; $('trait').textContent = a.who.personality; $('ring').hidden = true; refresh(); screen('talk', at); }
function meet(a, at) { rival = endings = null; history = []; clearLog(); a.face.birth = null; a.face.delay = at ? 260 : 0; solo(a, at); say(a.who.beats); }
function say(beats) { clip = { beats }; movie = null; history.push({ text: beats.map((b) => b.line).join(' ') }); refresh(); return perform(); }

// The conversation. A solo turn is one bubble with a span per sentence; in a fight every sentence has its own.
let spans = new Map();
function clearLog() { $('log').replaceChildren(); spans = new Map(); }
function bubble(kind, name, parts) {
  const li = document.createElement('li'), who = document.createElement('strong'); li.className = kind; li.lang = 'hi'; who.textContent = name; li.append(who, ...parts); $('log').append(li); focusOn(li); return li;
}
function focusOn(li) { $('log').querySelector('.now')?.classList.remove('now', 'live'); li.classList.add('now'); $('log').scrollTo({ top: li.offsetTop + li.offsetHeight, behavior: calm.matches ? 'auto' : 'smooth' }); }
function show(b, name) {
  if (!spans.has(b)) {
    const group = cast.length > 1 ? [b] : clip.beats, parts = group.flatMap((x) => { const s = document.createElement('span'); s.textContent = x.line; spans.set(x, s); return [s, ' ']; });
    bubble(cast.length > 1 && b.by ? 'b' : 'a', name, parts);
  }
  const s = spans.get(b), li = s.parentElement; if (!li.classList.contains('now')) focusOn(li);
  li.classList.toggle('live', cast.length === 1 && clip.beats.length > 1); li.querySelectorAll('.on').forEach((x) => x.classList.remove('on')); s.classList.add('on');
}

async function fight(a, b, { beats, endings: ends }, at) {
  // Both use the same recorded voice, so keep their pitches well apart.
  const pa = a.who.pitch; if (Math.abs(pa - b.who.pitch) < .32) b.who.pitch = pa > 1.12 ? pa - .36 : pa + .36;
  rival = null; history = []; endings = ends?.map((e, i) => e.map((x, n) => (n ? x : { ...x, party: i }))); movie = null; cast = [a, b]; clearLog(); clip = { beats };
  scene.set(cast); $('ring').hidden = true; $('talk').dataset.mode = 'fight'; $('verdict').hidden = true; $('who').replaceChildren(a.who.name, Object.assign(document.createElement('small'), { textContent: 'vs' }), b.who.name); $('trait').textContent = 'Listen to both sides, then pick a winner.'; refresh(); screen('talk', at);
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
  shown = { name: a.who.name, line: b.line }; scene.active = b.by; a.face.setMood(b.mood); a.face.kick();
  if (b.party != null) scene.celebrate(b.party);
  show(b, a.who.name); measure();
}
const mouth = (i, open, wide) => { if (cast[i]) cast[i].face.target = { open, wide }; };
const sound = (b) => scene.burst(b.sound, b.by);
function measure() { // how much of the scene the controls cover
  scene.top = wide.matches ? 24 : 64;
  scene.bottom = wide.matches ? (cast.length > 1 ? 0 : 18) : cast.length > 1 ? Math.max(260, innerHeight * .36) : $('talk').offsetHeight;
}
async function perform() {
  if (!clip) return 'stopped';
  onBeat(clip.beats[0]); // show the words at once; the voice can take a moment
  try {
    const how = await speak(clip, cast.map((a) => a.who), onBeat, mouth, sound); mute = how === 'silent';
    if (mute && !warned) { warned = true; toast(navigator.connection?.saveData ? 'Data saver is on, so the Hindi voice was not downloaded.' : 'It will speak as soon as the voice finishes downloading.'); }
    if (how !== 'stopped') $('log').querySelector('.live')?.classList.remove('live');
    return how;
  } catch (e) { console.error(e); toast('The voice stumbled. Tap Say it again.'); return 'failed'; }
}
function refresh() {
  const b = $('share'); b.hidden = !canRecord(); b.disabled = !ready();
  b.textContent = movie ? (navigator.canShare?.({ files: [movie] }) ? 'Send video' : 'Save video') : 'Make video';
}

function shoot(tap) { if (now() !== 'live' || !video.videoWidth) return; unlock(); freeze(video, video.videoWidth, video.videoHeight); wake(tap); }
frame.addEventListener('click', (e) => { const b = frame.getBoundingClientRect(); shoot({ x: (e.clientX - b.x) / b.width, y: (e.clientY - b.y) / b.height }); });
$('shoot').onclick = () => shoot(null);
frame.addEventListener('pointermove', (e) => { const b = frame.getBoundingClientRect(); scene.look(e.clientX - b.x, e.clientY - b.y); });
$('open').onclick = openCamera;
// Stands a character's cutout in front of its soft backdrop.
async function demoActor(d) {
  const [cut, back] = await Promise.all([d.cut, d.back].map(async (src) => { const i = new Image(); i.src = src; await i.decode(); return i; }));
  const c = document.createElement('canvas'), x = c.getContext('2d'), W = c.width = frame.clientWidth * 2, H = c.height = frame.clientHeight * 2, side = Math.max(W, H);
  x.imageSmoothingQuality = 'high'; x.drawImage(back, (W - side) / 2, (H - side) / 2, side, side);
  const [bx, by, bw, bh] = d.body, [top, foot] = wide.matches ? [.1, .86] : [.12, .5]; // on a phone the controls cover the bottom
  const s = Math.min(H * (foot - top) / cut.height, W * (wide.matches ? .58 : .66) / cut.width), w = cut.width * s, h = cut.height * s;
  const ox = Math.max(0, Math.min(W - w, W / 2 - (bx + bw / 2) * w)), oy = H * foot - h;
  x.save(); x.shadowColor = 'rgb(22 11 24 / .35)'; x.shadowBlur = side * .03; x.shadowOffsetY = side * .012; x.drawImage(cut, ox, oy, w, h); x.restore(); freeze(c, W, H);
  return actor({ ...d, demo: true, box: { x: (ox + bx * w) / W, y: (oy + by * h) / H, w: bw * w / W, h: bh * h / H } }, still);
}
async function showDemo(picks, play) {
  begin(); stop(); const id = ++job;
  try { const actors = []; for (const d of picks) actors.push(await demoActor(d)); if (id === job) play(...actors); }
  catch (e) { console.error(e); if (id === job) toast("Couldn't load the demo. Check your connection."); }
}
const roast = (i, at) => { demo = i + 1; return showDemo([DEMOS[i]], (a) => meet(a, at)); };
function versus(i, j, at) { const f = FIGHTS.find((x) => x.cast.includes(i) && x.cast.includes(j)); return showDemo(f.cast.map((n) => DEMOS[n]), (a, b) => fight(a, b, f, at)); }
let bout = 0;
$('demofight').onclick = (e) => versus(...FIGHTS[bout++ % FIGHTS.length].cast, middle(e.currentTarget));
const shelf = new Shelf({ canvas: $('cast'), area: $('shelf'), buttons: [...document.querySelectorAll('.puppet')], bubble: $('tease'), onPick: (i, x, y) => roast(i, { x, y }), onFight: (i, j, x, y) => versus(i, j, { x, y }) });
document.fonts.ready.then(() => shelf.run(now() === 'start'));
document.querySelectorAll('h1 span').forEach((s) => s.addEventListener('pointerenter', () => { if (calm.matches) return; s.style.transform = `translateY(-.12em) rotate(${Math.random() < .5 ? -7 : 7}deg)`; setTimeout(() => { s.style.transform = ''; }, 160); }));
$('fight').onclick = () => { if (!cast[0]) return; stop(); rival = cast[0]; openCamera(); };
$('winA').onclick = () => judge(0); $('winB').onclick = () => judge(1);
$('next').onclick = () => (cast.length === 1 && cast[0].who.demo && !stream ? roast(demo % DEMOS.length) : live());
$('home').onclick = (e) => { stream?.getTracks().forEach((t) => t.stop()); stream = null; live(middle(e.currentTarget)); };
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
$('photo').onclick = $('pick').onclick = () => { begin(); $('file').click(); };
async function usePhoto(f) {
  try { const b = await createImageBitmap(f); job++; stop(); freeze(b, b.width, b.height); } catch { toast("Couldn't open that photo. Try a JPG or PNG."); return; }
  wake(null);
}
$('file').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) usePhoto(f); };
// Laptops can also drop or paste a photo.
const dragging = (e) => e.dataTransfer?.types.includes('Files');
addEventListener('dragover', (e) => { if (dragging(e)) { e.preventDefault(); $('drop').classList.add('on'); } });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('drop').classList.remove('on'); });
addEventListener('drop', (e) => { if (!dragging(e)) return; e.preventDefault(); $('drop').classList.remove('on'); if (e.dataTransfer.files[0]) { begin(); usePhoto(e.dataTransfer.files[0]); } });
addEventListener('paste', (e) => { const f = [...e.clipboardData.files].find((x) => x.type.startsWith('image/')); if (f) { begin(); usePhoto(f); } });
addEventListener('resize', measure);
$('about').onclick = () => $('info').showModal();

async function reply(text) {
  if (!text || cast.length !== 1) return;
  rival = null; const id = ++job, w = cast[0].who; stop(); history.push({ me: true, text }); $('text').value = '';
  const mine = bubble('me', 'You', [text]), wait = bubble('a wait', w.name, ['…']); measure();
  try { const a = await ask({ who: card(w), history }); wait.remove(); if (id === job) say(a.beats); }
  catch (e) { wait.remove(); mine.remove(); if (id === job) { history.pop(); $('text').value = text; const last = $('log').lastElementChild; if (last) focusOn(last); toast(e.message); } }
}
$('reply').onsubmit = (e) => { e.preventDefault(); unlock(); $('text').blur(); reply($('text').value.trim()); };
$('mic').hidden = !Recognition;
$('mic').onclick = async () => {
  unlock(); stop(); $('mic').textContent = 'Listening'; $('mic').disabled = true;
  try { await reply((await listen()).trim()); } catch (e) { toast(e.message); }
  $('mic').textContent = 'Speak'; $('mic').disabled = false;
};
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else if (now() === 'live' && !stream?.active) openCamera(); });
