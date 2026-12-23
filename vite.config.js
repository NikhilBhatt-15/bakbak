import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { talk } from './server/brain.js';

const headers = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'credentialless' };
// Runs the same API code during `npm run dev`. The key is re-read each time, so no restart after pasting it.
const api = {
  name: 'api',
  configureServer(server) {
    server.middlewares.use('/api/talk', async (req, res) => {
      let raw = ''; for await (const c of req) raw += c;
      let status = 200, out;
      try {
        const vars = readFileSync(new URL('.dev.vars', import.meta.url), 'utf8');
        out = await talk(vars.match(/^GEMINI_API_KEY=[ \t"']*([^\s"']+)/m)?.[1], JSON.parse(raw));
      } catch (e) { status = e.status ?? 500; out = { error: e.status ? e.message : 'Something broke. Try again.' }; if (!e.status) console.error(e); }
      res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(out));
    });
  },
};
export default defineConfig({
  plugins: [api], server: { headers }, preview: { headers },
  worker: { format: 'es' }, build: { target: 'es2022' },
  optimizeDeps: { exclude: ['onnxruntime-web', 'espeak-ng'] },
});
