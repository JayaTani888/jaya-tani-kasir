// Service worker: menyimpan file aplikasi agar tetap bisa dibuka tanpa internet.
// PENTING: naikkan VERSION setiap kali file aplikasi diperbarui di hosting,
// supaya HP mengunduh versi baru.
// Angka ini juga tampil di Beranda ("Versi 2.0.0").
const VERSION = '2.0.0';
// Salinan uji (alamat berisi "-uji/") memakai simpanan sendiri dan tidak pernah menghapus
// simpanan aplikasi toko (semua repo GitHub Pages di satu akun berbagi simpanan browser).
const UJI = /-uji\//.test(self.location.pathname);
const PREFIX = UJI ? 'jaya-tani-kasir-uji-' : 'jaya-tani-kasir-';
const CACHE = `${PREFIX}${VERSION}`;
// Pengenal gambar untuk scan kamera (±14 MB dari internet). Disimpan terpisah dan tidak
// dihapus saat aplikasi diperbarui, supaya tidak perlu diunduh ulang.
const ML_CACHE = `${PREFIX}pengenal-1`;
const ML_HOSTS = ['cdn.jsdelivr.net', 'storage.googleapis.com'];
// Halaman utama disimpan dengan kunci './' (bukan 'index.html'), karena
// sebagian hosting (mis. Cloudflare Pages) mengalihkan /index.html ke /.
const PAGE = './';
const ASSETS = [
  PAGE,
  'manifest.webmanifest',
  'css/tokens.css',
  'css/components.css',
  'css/layout.css',
  'js/admin.js',
  'js/app.js',
  'js/cari.js',
  'js/db.js',
  'js/format.js',
  'js/nav.js',
  'js/printer.js',
  'js/store.js',
  'js/struk.js',
  'js/struk-ui.js',
  'js/sync.js',
  'js/ui.js',
  'js/version.js',
  'js/scan/kamera.js',
  'js/scan/pengenal.js',
  'js/screens/admin.js',
  'js/screens/barang.js',
  'js/screens/bon.js',
  'js/screens/gaya.js',
  'js/screens/home.js',
  'js/screens/kasir.js',
  'js/screens/riwayat.js',
  'js/screens/selesai.js',
  'js/screens/settings.js',
  'js/screens/stok.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'icons/logo-jaya-tani.png',
  'icons/sinnu-kredit.svg',
];

// Jawaban hasil pengalihan (redirect) tidak boleh dipakai untuk membuka halaman:
// browser akan menolaknya (ERR_FAILED). Salin menjadi jawaban biasa.
async function clean(res) {
  if (!res || !res.redirected) return res;
  const body = await res.blob();
  return new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers });
}

// Saat uji di komputer sendiri (localhost), ambil versi terbaru dulu.
const DEV = ['localhost', '127.0.0.1'].includes(self.location.hostname);

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await Promise.all(
        ASSETS.map(async (a) => {
          const res = await fetch(a, { cache: 'no-cache' });
          if (!res.ok) throw new Error(`Gagal menyimpan ${a}: ${res.status}`);
          await cache.put(a, await clean(res));
        }),
      );
      // Langsung aktif (tidak menunggu semua tab ditutup), agar versi lama yang
      // bermasalah segera tergantikan. Aplikasi akan menawarkan "Muat ulang".
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith(PREFIX) && k !== CACHE && k !== ML_CACHE)
          .filter((k) => UJI || !k.startsWith('jaya-tani-kasir-uji-'))
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
  else if (e.data && e.data.type === 'version' && e.ports[0]) e.ports[0].postMessage(VERSION);
});

// Pengenal gambar: ambil dari simpanan dulu; bila belum ada, unduh lalu simpan.
async function mlFetch(req) {
  const cache = await caches.open(ML_CACHE);
  const hit = await cache.match(req.url);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && (res.type === 'cors' || res.type === 'basic')) cache.put(req.url, res.clone());
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    // Hanya file pengenal gambar yang disimpan; Google Apps Script tidak.
    const ml = ML_HOSTS.includes(url.hostname)
      && (url.pathname.includes('/@mediapipe/tasks-vision@') || url.pathname.startsWith('/mediapipe-models/'));
    if (ml) e.respondWith(mlFetch(req));
    return;
  }
  if (url.pathname.includes('/dev/') || url.pathname.includes('/apps-script/') || url.pathname.includes('/docs/')) return;

  e.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const nav = req.mode === 'navigate';
      const key = nav ? PAGE : req;
      if (DEV) {
        try {
          const res = await clean(await fetch(nav ? req : new Request(req.url, { cache: 'no-cache' })));
          if (res.ok) cache.put(key, res.clone());
          return res;
        } catch {
          const hit = await cache.match(key, { ignoreSearch: true });
          return (await clean(hit)) || Response.error();
        }
      }
      const hit = await cache.match(key, { ignoreSearch: true });
      if (hit) return clean(hit);
      try {
        const res = await clean(await fetch(req));
        if (res.ok && res.type === 'basic') cache.put(key, res.clone());
        return res;
      } catch {
        return new Response('Offline', { status: 503, statusText: 'Offline' });
      }
    })(),
  );
});
