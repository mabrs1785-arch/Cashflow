import { pipeline, env } from './vendor/transformers.min.js';
env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.wasmPaths = new URL('./vendor/', self.location).href;
env.backends.onnx.wasm.numThreads = 1;
const P = {};
function get(model) {
  if (!P[model]) {
    P[model] = pipeline('translation', model, {
      dtype: 'q8',
      progress_callback: d => self.postMessage({ type: 'progress', model, d })
    }).catch(e => { delete P[model]; throw e; });
  }
  return P[model];
}
self.onmessage = async ({ data }) => {
  const { id, type, model, text } = data;
  try {
    const tr = await get(model);
    if (type === 'load') return self.postMessage({ id, ok: true });
    const parts = text.match(/[^.!?]+[.!?]*/g) || [text];
    const out = [];
    for (const p of parts) {
      const s = p.trim(); if (!s) continue;
      const r = await tr(s, { max_new_tokens: 256 });
      out.push(r[0].translation_text);
    }
    self.postMessage({ id, ok: true, text: out.join(' ') });
  } catch (e) {
    self.postMessage({ id, ok: false, err: String(e && e.message || e) });
  }
};
