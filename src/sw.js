// 룬 캐스터 service worker: offline play. Bump VERSION on every release (keep in sync with
// js/ui/text.js VERSION); the new worker precaches into a fresh cache and drops the old ones.
const VERSION = '2.2.0-1';
const CACHE = `rune-caster-${VERSION}`;
// The app shell the UI team owns: every file is listed (tests/e2e checks the list against the tree).
// Other teams' modules (data/, js/art/, js/duel/) are cached from the page's resource list after the
// first load (see the 'cache-urls' message below), so their file lists can change freely.
const CORE = [
  './', 'index.html', 'manifest.webmanifest',
  'css/base.css', 'css/duel.css', 'css/menus.css', 'css/run.css', 'css/screens.css', 'fonts/Galmuri11-Bold.woff2',
  'fonts/Galmuri11.woff2', 'fonts/Galmuri9.woff2', 'icons/favicon-32.png', 'icons/icon-180.png',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'js/main.js', 'js/contract.js',
  'js/audio/ambience.js', 'js/audio/bind.js', 'js/audio/cast.js', 'js/audio/index.js',
  'js/audio/instruments.js', 'js/audio/mixer.js', 'js/audio/music.js', 'js/audio/score.js', 'js/audio/sfx.js',
  'js/audio/stingers.js', 'js/audio/synth.js', 'js/audio/tracks.js', 'js/input/geom.js', 'js/input/gesture.js',
  'js/input/index.js', 'js/input/recognizer.js', 'js/input/templates.js', 'js/input/trail.js', 'js/input/tuning.js',
  'js/ui/achievements.js', 'js/ui/data.js', 'js/ui/dom.js', 'js/ui/hud.js', 'js/ui/intent-icons.js',
  'js/ui/juice.js', 'js/ui/modes.js', 'js/ui/modules.js', 'js/ui/pad.js', 'js/ui/platform.js', 'js/ui/relic-bar.js',
  'js/ui/run-flow.js', 'js/ui/run-map.js', 'js/ui/rune-guide.js', 'js/ui/save.js', 'js/ui/scenes.js',
  'js/ui/screens/achv.js', 'js/ui/screens/backdrop.js', 'js/ui/screens/book.js', 'js/ui/screens/duel.js',
  'js/ui/screens/home.js', 'js/ui/screens/index.js', 'js/ui/screens/overlays.js', 'js/ui/screens/picker.js',
  'js/ui/screens/practice.js', 'js/ui/screens/quiz.js', 'js/ui/screens/result.js', 'js/ui/screens/run.js',
  'js/ui/screens/settings.js', 'js/ui/screens/summary.js', 'js/ui/screens/title.js', 'js/ui/stubs/stub-art-duel.js',
  'js/ui/stubs/stub-art.js', 'js/ui/stubs/stub-data-m2.js', 'js/ui/stubs/stub-data.js', 'js/ui/stubs/stub-game.js',
  'js/ui/stubs/stub-input.js', 'js/ui/stubs/stub-run.js', 'js/ui/text.js', 'js/ui/tutorial-panel.js',
  'js/ui/view.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // one missing file must not break the install
    await Promise.allSettled(CORE.map((u) => cache.add(new Request(u, { cache: 'reload' }))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('rune-caster-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

// The page sends every URL it loaded (sub-modules, stubs) so the whole app works offline.
self.addEventListener('message', (e) => {
  const d = e.data || {};
  if (d.type !== 'cache-urls' || !Array.isArray(d.urls)) return;
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const scope = self.registration.scope;
    const urls = [...new Set(d.urls.slice(0, 400).filter((u) => typeof u === 'string' && u.startsWith(scope)).map((u) => u.split('#')[0].split('?')[0]))];
    await Promise.all(urls.map(async (u) => {
      if (await cache.match(u)) return;
      try { const r = await fetch(u); if (r.ok) await cache.put(u, r); } catch { /* offline */ }
    }));
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    // network first for the page itself so updates are seen; cached shell when offline
    e.respondWith((async () => {
      try {
        const r = await fetch(req);
        const cache = await caches.open(CACHE); cache.put('index.html', r.clone());
        return r;
      } catch {
        return (await caches.match('index.html', { ignoreSearch: true })) || (await caches.match('./')) || Response.error();
      }
    })());
    return;
  }
  e.respondWith((async () => {
    const hit = await caches.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const r = await fetch(req);
      if (r.ok && r.type === 'basic') { const cache = await caches.open(CACHE); cache.put(req.url.split('?')[0], r.clone()); }
      return r;
    } catch {
      return new Response('', { status: 504, statusText: 'offline' });
    }
  })());
});
