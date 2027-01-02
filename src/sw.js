// Service worker: aplikasi tetap bisa dibuka tanpa sinyal. Dibangun menjadi dist/sw.js oleh scripts/build.js, yang
// mengisi daftar berkasnya. Jadwal terbaru selalu didahulukan: salinan hanya dipakai bila jaringan gagal atau
// belum menjawab dalam 4 detik, dan aplikasi memberi tahu pengguna (header X-Salinan dibaca js/boot.js).
const BERKAS = '{{BERKAS}}'.split(' ');
const NAMA = 'tk-{{VERSI}}';
const TUNGGU = 4000;

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(NAMA).then((c) => c.addAll(BERKAS)));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((l) => Promise.all(l.filter((k) => k != NAMA).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function unduh(kunci, req) {
  const r = await fetch(req);
  if (r.ok && !r.redirected) await (await caches.open(NAMA)).put(kunci, r.clone());
  return r;
}
// Berkas bernama berhash tidak pernah berubah isinya: salinan didahulukan.
const berhash = async (url, req = url) => (await caches.match(url)) || unduh(url, req);
// Halaman dan version.json menyebut nama berkas berhashnya. Yang baru dipakai sesudah semua berkas itu tersimpan:
// bila sinyal putus di tengah pembaruan, versi lama yang masih lengkap tetap bisa dibuka.
async function lengkap(kunci, req) {
  const r = await fetch(req);
  if (!r.ok || r.redirected) return r;
  const nama = (await r.clone().text()).match(/assets\/app\.\w+\.\w+|jadwal\.\w+\.json/g) || [];
  await Promise.all(
    nama.map(async (f) => {
      const x = await berhash(self.registration.scope + (f[0] == 'j' ? 'data/' : '') + f);
      if (!x.ok) throw Error(f);
    }),
  );
  await (await caches.open(NAMA)).put(kunci, r.clone());
  return r;
}
// Halaman, version.json, pemberitahuan, dan logo: jaringan didahulukan.
async function terbaru(e, kunci) {
  const jaringan = lengkap(kunci, e.request);
  e.waitUntil(jaringan.catch(() => {}));
  const batas = new Promise((ok) => setTimeout(ok, TUNGGU));
  const r = await Promise.race([jaringan, batas]).catch(() => {});
  if (r?.ok) return r;
  const s = await caches.match(kunci);
  if (!s) return jaringan;
  const headers = new Headers(s.headers);
  headers.set('X-Salinan', '1');
  return new Response(s.body, { headers });
}

self.addEventListener('fetch', (e) => {
  const { method, url, mode } = e.request;
  const akar = self.registration.scope;
  if (method != 'GET' || !url.startsWith(akar)) return;
  const jalur = url.slice(akar.length).split(/[?#]/)[0];
  if (/^(assets\/|data\/jadwal\.)/.test(jalur)) e.respondWith(berhash(url, e.request));
  else if (/^data\/|^logo\.svg$/.test(jalur)) e.respondWith(terbaru(e, akar + jalur));
  else if (mode == 'navigate' && /^(index\.html)?$/.test(jalur)) e.respondWith(terbaru(e, akar));
});
