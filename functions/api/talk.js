import { talk, Oops } from '../../server/brain.js';

const PER_MINUTE = 12;
const json = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });

// Best effort: counts per visitor in the nearest Cloudflare data centre.
async function tooMany(request) {
  const ip = request.headers.get('cf-connecting-ip') ?? 'local';
  const slot = new Request(`https://limit.bakbak/${encodeURIComponent(ip)}/${Math.floor(Date.now() / 60000)}`);
  const cache = caches.default;
  const n = Number(await (await cache.match(slot))?.text() ?? 0) + 1;
  await cache.put(slot, new Response(String(n), { headers: { 'cache-control': 'max-age=60' } }));
  return n > PER_MINUTE;
}

export async function onRequestPost({ request, env }) {
  try {
    if (request.headers.get('origin') !== new URL(request.url).origin) throw new Oops(403, 'Open Bakbak to use this.');
    if (Number(request.headers.get('content-length') ?? 0) > 2_100_000) throw new Oops(413, 'That photo is too big.');
    if (await tooMany(request)) throw new Oops(429, 'Slow down a little. Try again in a minute.');
    return json(await talk(env.GEMINI_API_KEY, await request.json().catch(() => null)));
  } catch (e) {
    if (!(e instanceof Oops)) console.error(e);
    return json({ error: e instanceof Oops ? e.message : 'Something broke. Try again.' }, e.status ?? 500);
  }
}
