// Hindi text -> phonemes (eSpeak NG) -> speech (Piper voice "Rohan"), all on this device.
import * as ort from 'onnxruntime-web/wasm';
import ortWasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import ortLoader from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url';
import ESpeakNg from 'espeak-ng';
import espeakWasm from 'espeak-ng/dist/espeak-ng.wasm?url';

const BASE = 'https://huggingface.co/rhasspy/piper-voices/resolve/97f2183611472245675bc257b5849a85ad0e853e/hi/hi_IN/rohan/medium/hi_IN-rohan-medium.onnx';
const SIZE = 63221984;
ort.env.wasm.wasmPaths = { mjs: ortLoader, wasm: ortWasm }; // the loader must be its own file: threads start from it
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(3, Math.max(1, (navigator.hardwareConcurrency ?? 2) - 1)) : 1;
let session, config, espeak;

async function get(url, onBytes) {
  const cache = await self.caches?.open('bakbak-voice-1').catch(() => null);
  const hit = await cache?.match(url);
  if (hit) return hit.arrayBuffer();
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Voice download failed (${res.status})`);
  const parts = []; let n = 0;
  for (const r = res.body.getReader(); ;) { const { done, value } = await r.read(); if (done) break; parts.push(value); n += value.length; onBytes?.(n); }
  const blob = new Blob(parts);
  await cache?.put(url, new Response(blob)).catch(() => {}); // storage full: it still works, just downloads again
  return blob.arrayBuffer();
}
async function load() {
  const [model, conf, es] = await Promise.all([
    get(BASE, (n) => postMessage({ progress: Math.min(1, n / SIZE) })),
    get(`${BASE}.json`), fetch(espeakWasm).then((r) => r.arrayBuffer()).then((b) => WebAssembly.compile(b)),
  ]);
  config = JSON.parse(new TextDecoder().decode(conf)); espeak = es;
  session = await ort.InferenceSession.create(model, { executionProviders: ['wasm'] });
  postMessage({ ready: true });
}
async function phonemes(text) {
  const m = await ESpeakNg({
    arguments: ['--phonout', 'out', '-q', '-b', '1', '--ipa=1', '-v', 'hi', '-f', 'in'],
    preRun: [(x) => x.FS.writeFile('in', text)],
    instantiateWasm: (imports, done) => { WebAssembly.instantiate(espeak, imports).then((i) => done(i, espeak)); return {}; },
  });
  return m.FS.readFile('out', { encoding: 'utf8' }).trim().replace(/\([a-z-]+\)|[_\u200d]/g, '').replace(/\s+/g, ' ');
}
async function synth(text, stretch) {
  const map = config.phoneme_id_map, ids = [...map['^'], ...map._];
  let ph = '';
  for (const bit of text.match(/[^,;।.!?…]+[,;।.!?…]*/g) ?? []) {
    if (!/[\p{L}\p{N}]/u.test(bit)) continue;
    const end = bit.trim().match(/[,;।.!?…]$/)?.[0] ?? '';
    ph += (await phonemes(bit.replace(/[,;।.!?…]+\s*$/, ''))) + ({ '।': '.', '…': '.' }[end] ?? end) + ' ';
  }
  for (const ch of ph.trim().normalize('NFD')) if (map[ch]) ids.push(...map[ch], ...map._);
  ids.push(...map.$);
  const big = (a) => BigInt64Array.from(a, BigInt);
  const out = await session.run({
    input: new ort.Tensor('int64', big(ids), [1, ids.length]), input_lengths: new ort.Tensor('int64', big([ids.length]), [1]),
    scales: new ort.Tensor('float32', Float32Array.from([.5, stretch, .333]), [3]),
  });
  return Float32Array.from(Object.values(out)[0].data);
}
let ready, queue = Promise.resolve(), cancelled = 0;
onmessage = ({ data }) => {
  if (data.load) { ready = load(); ready.catch((e) => postMessage({ failed: e.message })); return; }
  if (data.cancel) { cancelled = data.cancel; return; }
  queue = queue.then(async () => {
    try {
      await ready;
      for (const { text, stretch } of data.items) {
        if (data.id <= cancelled) return;
        const pcm = await synth(text, stretch);
        postMessage({ id: data.id, text, pcm, rate: config.audio.sample_rate }, [pcm.buffer]);
      }
      postMessage({ id: data.id, done: true });
    } catch (e) { postMessage({ id: data.id, error: e.message }); }
  });
};
