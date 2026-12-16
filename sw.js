/* Gyrafold service worker: offline support.
 *
 * BUMP VERSION on every deploy that changes any file in SHELL below (pages,
 * content JSON, atlas-manifest.json, icons, fonts, three.js). A new VERSION
 * makes browsers fetch a fresh copy of the shell and delete the old shell
 * caches. The 3D models live in MODELS_CACHE, which is NOT tied to VERSION,
 * so returning visitors never download the ~54 MB of models twice. Change
 * MODELS_CACHE only if the .glb files themselves change. The two model packs
 * (models/*.gfpk) have a content hash in their names, so a new pack is a new URL.
 *
 * Same-origin GET requests only. Nothing here talks to any other host.
 */
const VERSION = "2026-12-15.review1";
const SHELL_CACHE = "gyrafold-shell-" + VERSION;
const RUNTIME_CACHE = "gyrafold-runtime-" + VERSION;
const MODELS_CACHE = "gyrafold-models-v1"; // also named in atlas-viewer.html
const NAV_TIMEOUT_MS = 3000;

const SHELL = [
  "./index.html",
  "./atlas-viewer.html",
  "./neuron.html",
  "./artificial.html",
  "./imaging.html",
  "./signal-demo.html",
  "./scans.html",
  "./open-scan.html", "./open-scan.js", "./open-scan-worker.js",   // brainchop itself (vendor/brainchop-*) is never saved, see fetch below
  "./nervous.html",
  "./privacy.html",
  "./brainstem.html",
  "./print.html",
  "./feedback.js",
  "./path.js",
  "./theme.css",
  "./motion.css",
  "./motion.js", "./story.js?v=17", "./assets/story-points.bin", "./assets/story-matcap.webp", "./assets/story-cog-a.bin",
  "./notes.js",
  "./manifest.webmanifest",
  "./assets/favicon.svg",
  "./assets/brain-lateral.webp",
  "./assets/brain-hero.bin",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/maskable-192.png",
  "./assets/icons/maskable-512.png",
  "./assets/icons/apple-touch-icon-180.png",
  "./vendor/fonts/atkinson-hyperlegible-next-var.woff2",
  "./vendor/fonts/bricolage-grotesque-var.woff2",
  "./vendor/three/build/three.module.js",
  "./vendor/three/examples/jsm/loaders/GLTFLoader.js",
  "./vendor/three/examples/jsm/controls/OrbitControls.js",
  "./vendor/three/examples/jsm/utils/BufferGeometryUtils.js",
  "./content/learning.json",
  "./content/neuron.json",
  "./content/ann.json",
  "./content/imaging.json",
  "./content/atlas-depth.json",
  "./content/nervous.json",
  "./content/cognition.json",
  "./content/lesions.json",
  "./content/brainstem.json",
  "./print/print-manifest.json",   // the zips themselves are downloaded only when asked for
  "./content/nervous-manifest.json",   // the nervous-system model pack is saved the first time the page is opened
  "./scans/scans.json",   // the scan images themselves are saved the first time the page is opened
  "./atlas-manifest.json",
  "./models/packs.json"   // lists the two model packs; needed to find them offline
];

// A redirected response cannot answer a navigation, so store a clean copy.
function clean(res) {
  if (!res.redirected) return Promise.resolve(res);
  return res.blob().then(body => new Response(body, {
    status: res.status, statusText: res.statusText, headers: res.headers
  }));
}

function cacheable(res) {
  return res && res.status === 200 && res.type === "basic";
}

function noSearch(url) {
  const u = new URL(url);
  u.search = "";
  u.hash = "";
  return u.href;
}

// Install: fetch the whole shell first, then store it. If any file fails, the
// install fails loudly and the previous worker (and its cache) stays in charge.
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const fetched = await Promise.all(SHELL.map(async url => {
      const res = await fetch(new Request(url, { cache: "reload" }));
      if (!res.ok) throw new Error("Gyrafold precache failed: " + url + " (HTTP " + res.status + ")");
      return [url, await clean(res)];
    }));
    const cache = await caches.open(SHELL_CACHE);
    await Promise.all(fetched.map(([url, res]) => cache.put(url, res)));
    // If this device already saved a nervous-system pack, save the pack the new
    // manifest names too, so the page keeps working offline after an update.
    // Best effort: a failure here never fails the install.
    try {
      const models = await caches.open(MODELS_CACHE);
      const had = (await models.keys()).some(r => /\/models_nervous\/[^/]+\.gfpk$/.test(new URL(r.url).pathname));
      const manRes = had && fetched.find(([url]) => url === "./content/nervous-manifest.json");
      if (manRes) {
        const man = await manRes[1].clone().json();
        const file = man && man.pack && (man.pack.file || man.pack.url || man.pack);
        if (typeof file === "string" && /^[\w.\-/]+\.gfpk$/.test(file)) {
          const packUrl = new URL(file.includes("/") ? file : "./models_nervous/" + file, self.location).href;
          if (!(await models.match(packUrl))) {
            const res = await fetch(packUrl);
            if (cacheable(res)) await models.put(packUrl, res);
          }
        }
      }
    } catch (e) {}
    // The new shell is complete, so take over now: pages and their assets
    // then always come from the same version.
    await self.skipWaiting();
  })());
});

// Activate: drop caches from older versions, keep the models cache.
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keep = new Set([SHELL_CACHE, RUNTIME_CACHE, MODELS_CACHE]);
    const names = await caches.keys();
    await Promise.all(names
      .filter(n => n.startsWith("gyrafold-") && !keep.has(n))
      .map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

// A page may ask a waiting worker to take over now.
self.addEventListener("message", event => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.headers.has("range")) return; // let the network handle partial requests
  if (url.pathname.includes("/vendor/brainchop-")) return; // scan-labeling models: skip Cache Storage, normal HTTP caching still applies

  if (req.mode === "navigate") {
    event.respondWith(networkFirst(event));
  } else if (url.pathname.endsWith(".glb") || url.pathname.endsWith(".gfpk")) {
    event.respondWith(cacheFirst(event, MODELS_CACHE));
  } else if (url.pathname.endsWith(".json") || url.pathname.endsWith(".webmanifest")) {
    event.respondWith(networkFirst(event, true));
  } else {
    event.respondWith(cacheFirst(event, RUNTIME_CACHE));
  }
});

// Pages: try the network for up to NAV_TIMEOUT_MS so deploys show up at once;
// fall back to the cached page (query strings ignored), then to index.html.
// Lesson JSON and the manifest use the same strategy (isData), so a freshly
// deployed page never runs against the previous deploy's lesson content. Data
// requests never fall back to index.html.
async function networkFirst(event, isData) {
  const req = event.request;
  // The fresh page is returned at once; saving a copy happens on the side and
  // can never fail the page load.
  const network = fetch(req).then(res => {
    if (cacheable(res)) {
      const copy = res.clone();
      event.waitUntil(clean(copy)
        .then(c => caches.open(SHELL_CACHE).then(cache => cache.put(noSearch(req.url), c)))
        .catch(() => {}));
    }
    return res;
  });
  event.waitUntil(network.catch(() => {}));

  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), NAV_TIMEOUT_MS);
  });
  try {
    const res = await Promise.race([network, timeout]);
    if (isData && !res.ok) {            // server error: a saved copy beats an error page
      const saved = await caches.match(req, { ignoreSearch: true });
      if (saved) return saved;
    }
    return res;
  } catch (e) {
    const cached = await caches.match(req, { ignoreSearch: true });
    if (cached) return cached;
    try {
      return await network; // slow but alive: keep waiting
    } catch (e2) {
      if (isData) {
        return Response.error();        // the page's own fetch error handling takes over
      }
      const home = await caches.match("./index.html");
      if (home) return home;
      return new Response("Gyrafold is offline and this page is not saved yet.", {
        status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" }
      });
    }
  } finally {
    clearTimeout(timer);
  }
}

// Fonts, scripts, images, icons, models: cached copy first, else network
// (and keep a copy).
async function cacheFirst(event, cacheName) {
  const req = event.request;
  const cached = cacheName === MODELS_CACHE
    ? await (await caches.open(MODELS_CACHE)).match(req)
    : await caches.match(req);
  if (cached) return cached;
  const res = await fetch(req);
  if (cacheable(res)) {
    const copy = res.clone();
    event.waitUntil(caches.open(cacheName).then(c => c.put(req, copy)).catch(() => {}));
  }
  return res;
}
