/*
 * Offline support for the installed app. It only caches this site's own files:
 * nothing is sent anywhere, and plans, progress, notes and the tasbih count stay in
 * localStorage as before.
 *
 * - Pages: network first (a new deploy shows at once), cached copy when offline.
 * - /_astro/ and /fonts/ files: cache first (their names change with their content).
 * - On install, the home, checklist and tasbih pages of each language are cached with
 *   the scripts, styles and fonts they use, so they open offline right after installing.
 */
const VERSION = 'v2';
const PAGES_CACHE = `pages-${VERSION}`;
const ASSETS_CACHE = `assets-${VERSION}`;
const LANGS = ['fr', 'ar', 'en'];
const PAGES = LANGS.flatMap((l) => [`/${l}/`, `/${l}/checklist/`, `/${l}/tasbeeh/`]);
const STATIC = [
  '/favicon.svg',
  '/icons/icon-192.png',
  ...LANGS.map((l) => `/manifest-${l}.webmanifest`),
];

const ASSET_RE = /\/_astro\/[^"'()\s]+?\.(?:js|css|woff2?|ttf|svg|png)/g;
/** Static imports between script chunks ("./x.js"). Dynamic import("./x.js") is left out on
 *  purpose: the PDF engine is large and is cached the first time someone makes a PDF. */
const STATIC_IMPORT_RE = /(?:from\s*|import\s*)["']\.\/([\w.-]+\.js)["']/g;

/** Same-origin files the given file needs, as absolute paths. */
function dependencies(text) {
  const out = [...text.matchAll(ASSET_RE)].map((m) => m[0]);
  for (const m of text.matchAll(STATIC_IMPORT_RE)) out.push(`/_astro/${m[1]}`);
  return out;
}

async function precache() {
  const pages = await caches.open(PAGES_CACHE);
  const assets = await caches.open(ASSETS_CACHE);
  const queue = [];
  const seen = new Set();
  const add = (url) => {
    if (!seen.has(url)) {
      seen.add(url);
      queue.push(url);
    }
  };

  for (const url of PAGES) {
    try {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) continue;
      dependencies(await res.clone().text()).forEach(add);
      await pages.put(url, res);
    } catch {
      // Cached later, when visited.
    }
  }
  STATIC.forEach(add);

  // Follow scripts and styles to the chunks and fonts they load. One file at a time
  // may fail without stopping the app from installing.
  while (queue.length > 0) {
    const url = queue.shift();
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      if (/\.(?:js|css)$/.test(url)) dependencies(await res.clone().text()).forEach(add);
      await assets.put(url, res);
    } catch {
      // Fetched again later, when a page asks for it.
    }
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== PAGES_CACHE && k !== ASSETS_CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request) {
  const cache = await caches.open(PAGES_CACHE);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(request, res.clone());
    return res;
  } catch {
    const url = new URL(request.url);
    const lang = LANGS.find((l) => url.pathname.startsWith(`/${l}/`)) ?? 'fr';
    return (
      (await cache.match(request, { ignoreSearch: true, ignoreVary: true })) ??
      (await cache.match(`/${lang}/`)) ??
      Response.error()
    );
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(ASSETS_CACHE);
  // ignoreVary: scripts and fonts are requested with an Origin header the install-time
  // copies lack; ignoreSearch: Astro retries a failed chunk with ?astro-retry=…
  const hit = await cache.match(request, { ignoreVary: true, ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
  } else if (
    url.pathname.startsWith('/_astro/') ||
    url.pathname.startsWith('/fonts/') ||
    url.pathname.startsWith('/icons/')
  ) {
    event.respondWith(cacheFirst(request));
  }
});
