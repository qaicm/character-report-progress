/* Service worker: aplikasi terbuka seketika dari cache, diperbarui di belakang layar. Data API tidak pernah di-cache di sini. */
const VERSION = 'crp-v6';
const V = '?v=2.3.1'; // samakan dengan ?v= di index.html
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png',
  'fonts/plus-jakarta-sans-latin-400-normal.woff2', 'fonts/plus-jakarta-sans-latin-500-normal.woff2',
  'fonts/plus-jakarta-sans-latin-600-normal.woff2', 'fonts/plus-jakarta-sans-latin-700-normal.woff2']
  .concat(['css/style.css', 'js/config.js',
    'js/icons.js',
    'js/ui.js',
    'js/store.js',
    'js/api.js',
    'js/charts.js',
    'js/report.js',
    'js/xlsx.js',
    'js/pwa.js',
    'js/app.js',
    'js/pages/student.js',
    'js/pages/teacher.js',
    'js/pages/leader.js',
    'js/pages/reports.js',
    'js/pages/admin.js',
    'js/pages/messaging.js',
    'js/pages/crm.js',
    'js/pages/system.js',
    'js/main.js'].map(u => u + V));

const fresh = url => fetch(url, { cache: 'no-cache' });

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(SHELL.map(u => fresh(u).then(r => { if (!r.ok) throw new Error(u); return c.put(u, r); })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // panggilan GAS lewat apa adanya
  e.respondWith(caches.open(VERSION).then(async cache => {
    // halaman: abaikan query; aset: query ?v= ikut menentukan, agar versi baru tidak tertukar dengan yang lama
    const page = e.request.mode === 'navigate';
    const key = page ? 'index.html' : e.request;
    const hit = await cache.match(key, { ignoreSearch: page });
    const network = fresh(e.request.url).then(r => { if (r.ok) cache.put(key, r.clone()); return r; });
    // config.js memuat alamat backend: utamakan jaringan agar perubahan langsung berlaku
    if (url.pathname.endsWith('/js/config.js')) return network.catch(() => hit || cache.match(e.request, { ignoreSearch: true }));
    if (hit) { e.waitUntil(network.catch(() => {})); return hit; }
    return network;
  }));
});
