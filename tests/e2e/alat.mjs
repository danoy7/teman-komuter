// Alat bersama untuk uji di browser sungguhan (Playwright): server, browser, jam yang dibekukan, dan langkah yang berulang.
// Butuh paket "playwright" (devDependency); jam dibekukan agar hasil deterministik.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { startServer } from '../../scripts/serve.js';

const require = createRequire(import.meta.url);
export let pw;
try {
  pw = require('playwright');
} catch {
  pw = require('/opt/node22/lib/node_modules/playwright');
}
export const server = await startServer();
// Bagian satu baris KA (tujuan, keterangan, sisa waktu, lencana) yang saling menutupi atau keluar dari kartunya.
export const TUMPUK = `window.tumpuk = (e) => {
  const kotak = [...e.querySelectorAll('.ti, .dn b, .dn small, .stt, .tbt > *')].map((x) => {
    if (!x.matches('.dn b, .dn small')) return x.getBoundingClientRect();
    const r = document.createRange();
    r.selectNodeContents(x);
    return r.getBoundingClientRect();
  });
  const k = e.getBoundingClientRect();
  return kotak.some((a, i) => a.right > k.right + 1 || kotak.slice(i + 1).some(
    (b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1));
};`;
export const at = (t, d = '2026-12-07') => new Date(`${d}T${t}+07:00`); // Senin

export const browser = await pw.chromium.launch();
// Permintaan lewat service worker tidak bisa dipalsukan; hanya uji "tanpa sinyal" yang mengizinkannya.
export const newContext = browser.newContext.bind(browser);
browser.newContext = (o) => newContext({ serviceWorkers: 'block', ...o });
export const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
// Ubin peta dipalsukan: uji tidak bergantung pada, dan tidak membebani, server OpenStreetMap.
export const tiles = []; // Referer tiap permintaan ubin
export const PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
// Pemberitahuan juga dipalsukan, supaya isi src/data/pemberitahuan.json bebas diubah kapan saja.
export const NOTICES = {
  updated: '2026-12-06',
  items: [
    {
      id: 'uji-info',
      level: 'info',
      title: 'Jadwal Mengikuti Gapeka 2026 yang Berlaku sejak 1 Desember 2026',
    },
    {
      id: 'uji-malam',
      level: 'penting',
      title: 'Acara Malam',
      body: 'Kereta tambahan.\n- satu\n- dua',
      event: 'KA Tambahan Tahun Baru',
      from: '2026-12-31',
      until: '2026-12-31',
    },
    {
      id: 'uji-tarif',
      level: 'penting',
      title: 'Tarif Khusus Dua Hari',
      short: 'Tarif Khusus',
      body: 'Isi.\n- satu',
      dates: ['2026-12-31', '2027-01-01'],
      theme: 'tahunbaru',
      from: '2026-12-29',
      until: '2027-01-01',
    },
  ],
};
export const fakeTiles = async (c) => {
  await c.route('https://tile.openstreetmap.org/**', async (r) => {
    tiles.push((await r.request().allHeaders()).referer);
    await r.fulfill({ contentType: 'image/png', body: PX });
  });
  await c.route('**/data/pemberitahuan.json', (r) => r.fulfill({ json: NOTICES }));
};
await fakeTiles(ctx);
export const page = await ctx.newPage();
export const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  if (/\/_vercel\//.test(m.location().url)) return; // analitik hanya ada di Vercel
  if (m.type() === 'error' || /Content Security Policy/i.test(m.text())) {
    errors.push(m.text() + ' ' + m.location().url);
  }
});
await page.clock.install({ time: at('07:20:00') });
await page.goto(server.url);
await page.waitForSelector('main:not(.booting)');
await page.clock.pauseAt(at('07:20:30'));

// UJI=0-12 hanya menjalankan uji ke-0 sampai ke-11 di berkas itu.
const [dari, sampai] = (process.env.UJI || '0-999').split('-').map(Number);
let ke = 0;
export const check = async (name, fn) => {
  const n = ke++;
  if (n < dari || n >= sampai) return;
  await fn();
  console.log('ok  -', name);
};
// Dipanggil di akhir setiap berkas.
export async function akhiri() {
  assert.deepEqual(errors, [], 'ada error konsol atau pelanggaran CSP');
  console.log('ok  - tidak ada error konsol atau pelanggaran CSP');
  await browser.close();
  await server.close();
  process.exit(0);
}
const jeda = (ms) => new Promise((ok) => setTimeout(ok, ms));
// Menunggu keadaan, bukan waktu: gerak CSS yang sedang berjalan sudah berhenti. Kereta di peta terus bergerak, jadi
// hanya ditunggu (satu langkahnya) bila `ka` diminta. Diperiksa berkala, sebab janji `finished` bisa tidak terpenuhi.
export const tenang = async (p, ka = false) => {
  const gerak = await p.evaluateHandle(
    (ka) =>
      document
        .getAnimations()
        .filter(
          (a) =>
            a.playState == 'running' &&
            a.effect.getComputedTiming().endTime < 5000 &&
            (ka || !a.effect.target.closest('.mt')),
        ),
    ka,
  );
  // Gerak yang waktunya habis belum tentu sudah dibereskan: di komputer yang tersendat, menu lama masih berkelas .keluar
  // (tak terlihat, tetapi bergeser) sampai layar berikutnya digambar.
  const belum = (l) =>
    l.some((a) => a.playState == 'running') ||
    [...document.querySelectorAll('.masuk, .keluar')].some((e) => e.checkVisibility());
  for (let i = 0; await gerak.evaluate(belum); i++) {
    assert.ok(i < 200, 'gerak CSS tidak kunjung selesai');
    await jeda(50);
  }
  await gerak.dispose();
};
// Menunggu sampai letak sebuah elemen tidak berubah lagi (peta digeser dengan JavaScript, bukan gerak CSS).
export const diam = async (p, sel) => {
  let lalu = '';
  for (let sama = 0, i = 0; sama < 3; i++) {
    assert.ok(i < 200, sel + ' tidak kunjung diam');
    const kini = JSON.stringify(await p.locator(sel).first().boundingBox());
    sama = kini == lalu ? sama + 1 : 0;
    lalu = kini;
    await jeda(60);
  }
};
// Kartu Waktu dilipat menjadi satu baris; buka sebelum mengubah waktu atau tanggal.
export const waktu = async (p) => {
  if (!(await p.locator('#tmf').evaluate((d) => d.open))) await p.click('#tmf > summary');
};
// Kolom jam baru tampil setelah "Pilih Jam" dipilih.
export const jam = async (p) => {
  await waktu(p);
  if (!(await p.isVisible('#t1'))) await p.click('#tmk [data-k="d"]');
};
// Formulir menciut setelah ada hasil; buka lagi sebelum mengubah pencarian.
export const openForm = async (p = page) => {
  if (await p.locator('#fsm').isVisible()) await p.click('#fsm');
};
export const pick = async (btn, q, code) => {
  await openForm();
  await page.click(btn);
  await page.fill('#pkq', q);
  await page.click(`#pkl li[data-c="${code}"]`);
  assert.equal(await page.isHidden('#pk'), true);
};
// Halaman baru pada jam tertentu, dengan rute awal bawaan.
export const fresh = async (t, d, { hash = '', ...o } = {}) => {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, ...o });
  await fakeTiles(c);
  const p = await c.newPage();
  p.on('pageerror', (e) => errors.push(String(e)));
  await p.clock.install({ time: at(t, d) });
  await p.goto(server.url + hash);
  await p.waitForSelector('main:not(.booting)');
  return p;
};
export const wakeUp = (p) =>
  p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
// Cari Bekasi-Bogor pukul 17.00, buka kartu pertama (KA 17.02, pindah di Manggarai).
export const jalan = async (opt) => {
  const p = await fresh('17:00:00', '2026-12-08', { hash: '#r=BKS-BOO', ...opt });
  await p.waitForSelector('#o .r');
  await p.locator('#o .r summary').first().click();
  return p;
};
export const maju = async (p, m) => {
  await p.clock.fastForward(m * 60000);
  await p.clock.runFor(5000);
};
// Pengguna lama: isi penyimpanan perangkat, lalu buka lagi.
export const buka = async (t, d, isi, opt) => {
  const p = await fresh(t, d, opt);
  await p.evaluate((o) => {
    localStorage.clear();
    for (const k in o) localStorage.setItem('jkrl_' + k, JSON.stringify(o[k]));
  }, isi);
  await p.reload();
  await p.waitForSelector('main:not(.booting)');
  return p;
};
export const rute = async (p) => [await p.textContent('#a b'), await p.textContent('#b b')];
// Rute BKS–SUD milik pengguna lama, dengan formulir terbuka
export const lama = (t = '07:20:00', d = '2026-12-08', isi = {}, opt) =>
  buka(t, d, { last: { a: 'BKS', b: 'SUD' }, baru: '2027-01-02', sapa: 1, ...isi }, opt);
export const muatUlang = async (p) => {
  await p.reload();
  await p.waitForSelector('main:not(.booting)');
};
// ===== Cari Jadwal di laptop: hasil sudah tampil dan satu kartu terbuka =====
export const klender = async (hash = '#r=KLD-SUD', t = '16:34:05') => {
  const p = await fresh(t, '2026-12-08', { hash, viewport: { width: 1280, height: 720 } });
  await p.waitForSelector('#o .r');
  return p;
};
export const bukaKartu = async (p) => {
  await p.locator('#o .r > summary').first().click();
  await p.waitForSelector('#o .r[open] .jm');
  // Petunjuk yang hanya muncul sekali
  if (await p.locator('.tip [data-tutup]').count()) await p.click('.tip [data-tutup]');
};
export const kalimat = async (p, sel) =>
  (await p.locator(sel).first().textContent()).split(/ · |\. |Per/)[0];
