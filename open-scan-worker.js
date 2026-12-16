/* Runs brainchop for open-scan.html, off the page's main thread.
 * The page starts one of these per job and ends it with terminate(), so Cancel
 * ends the worker. Memory reclamation depends on the browser.
 * The scan arrives by postMessage and the labels go back the same way. The only
 * requests made from here are for brainchop's own files, from this site.
 */
import { segment, checkSupport, checkWebgl2Support, MODELS } from "./vendor/brainchop-1.1.7/index.js";

// Which ways of running a model this computer offers, best first. Skip known software
// renderers. Some browsers do not expose enough information to identify them.
let small = false;                 // a check failed on a size limit or a failed allocation of the graphics hardware
const note = r => { if (!r.supported && (r.reasons || []).some(t => /allocate|MiB/.test(t))) small = true; };
async function waysToRun(model) {
  const ways = [];
  try { const r = await checkSupport(model); note(r); if (r.supported && !r.software) ways.push("webgpu"); } catch (e) {}
  try { const r = checkWebgl2Support(model); note(r); if (r.supported && r.software !== true) ways.push("webgl2"); } catch (e) {}
  return ways;
}

self.onmessage = async event => {
  const m = event.data;
  try {
    if (m.type === "check") {
      const ways = {};
      for (const model of m.models) ways[model] = await waysToRun(model);
      self.postMessage({ type: "checked", ways, small });
    } else if (m.type === "run") {
      const { image, backend, elapsedMs } = await segment(m.scan, {
        model: m.model, backend: m.backend, worker: false, gzipOutput: false, timeoutMs: m.timeoutMs,
        onProgress: p => self.postMessage({ type: "progress", stage: p.stage, progress: p.progress })
      });
      const { R, G, B, labels } = MODELS[m.model].colormap;
      self.postMessage({ type: "done", image, backend, elapsedMs, colormap: { R, G, B, labels } }, [image]);
    }
  } catch (e) {
    self.postMessage({ type: "failed", code: (e && e.code) || "unknown", message: String((e && e.message) || e) });
  }
};
