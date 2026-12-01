/*
 * مُرتِّل — Service Worker للعمل دون اتصال.
 *
 * يجعل التطبيق قابلاً للاستخدام بدون شبكة:
 *   • نص القرآن المُضمَّن (quran/*.json) والخط المحلي يُحفظ عند التثبيت؛
 *   • صوت التلاوة (everyayah.com / verses.quran.com) يُحفظ عند تشغيله أول مرة
 *     فيعمل بعدها دون اتصال؛
 *   • هيكل التطبيق (JS/CSS) يُخدَم من الذاكرة ويُحدَّث في الخلفية.
 */
const CACHE = 'murattil-v1';
const AUDIO_HOSTS = new Set(['everyayah.com', 'verses.quran.com']);
const PRECACHE = [
  './index.html',
  './quran/hafs.json',
  './quran/warsh.json',
  './quran/UthmanicWarsh-v-3.0.ttf',
  './fonts/fonts.css',
];

async function precache(cache) {
  await cache.addAll(PRECACHE).catch(() => undefined);

  // The web fonts are content-hashed, so their file names are discovered from
  // the stylesheet rather than listed here.
  try {
    const response = await fetch('./fonts/fonts.css');
    const css = await response.text();
    const files = [...new Set(css.match(/url\(([^)]+\.woff2)\)/g) ?? [])].map((entry) =>
      entry.slice(4, -1),
    );
    await Promise.all(files.map((file) => cache.add(file).catch(() => undefined)));
  } catch {
    // Offline install: the fonts will be cached on first load instead.
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => precache(cache))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

function isAudioRequest(url) {
  return AUDIO_HOSTS.has(url.hostname) || url.hostname.endsWith('.everyayah.com');
}

// A 200 body or an opaque (cross-origin, no-CORS) audio response can be stored;
// partial (206) responses cannot.
function isCacheable(response) {
  return response.status === 200 || response.type === 'opaque';
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (isCacheable(response)) cache.put(request, response.clone()).catch(() => undefined);
  return response;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);

  const network = fetch(request)
    .then((response) => {
      if (isCacheable(response)) cache.put(request, response.clone()).catch(() => undefined);
      return response;
    })
    .catch(() => undefined);

  if (cached) return cached;
  return (await network) || Response.error();
}

async function handleNavigation(request) {
  const cache = await caches.open(CACHE);
  try {
    return await fetch(request);
  } catch {
    return (await cache.match('./index.html')) || (await cache.match(request)) || Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(request));
    return;
  }

  if (isAudioRequest(url) || url.pathname.includes('/quran/')) {
    event.respondWith(cacheFirst(request));
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith(staleWhileRevalidate(request));
  }
});
