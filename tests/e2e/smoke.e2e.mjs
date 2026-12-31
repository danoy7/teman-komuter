// Uji ujung-ke-ujung di browser sungguhan (Playwright). Jalankan: npm run build && npm run test:e2e
// Butuh paket "playwright" (devDependency); jam dibekukan agar hasil deterministik.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { startServer } from '../../scripts/serve.js';

const require = createRequire(import.meta.url);
let pw;
try {
  pw = require('playwright');
} catch {
  pw = require('/opt/node22/lib/node_modules/playwright');
}
const server = await startServer();
// Bagian satu baris KA (tujuan, keterangan, sisa waktu, lencana) yang saling menutupi atau keluar dari kartunya.
const TUMPUK = `window.tumpuk = (e) => {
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
const at = (t, d = '2026-12-07') => new Date(`${d}T${t}+07:00`); // Senin

const browser = await pw.chromium.launch();
// Permintaan lewat service worker tidak bisa dipalsukan; hanya uji "tanpa sinyal" yang mengizinkannya.
const newContext = browser.newContext.bind(browser);
browser.newContext = (o) => newContext({ serviceWorkers: 'block', ...o });
const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
// Ubin peta dipalsukan: uji tidak bergantung pada, dan tidak membebani, server OpenStreetMap.
const tiles = []; // Referer tiap permintaan ubin
const PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
// Pemberitahuan juga dipalsukan, supaya isi src/data/pemberitahuan.json bebas diubah kapan saja.
const NOTICES = {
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
      event: 'KLB Konser BTS',
      from: '2026-12-29',
      until: '2026-12-29',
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
const fakeTiles = async (c) => {
  await c.route('https://tile.openstreetmap.org/**', async (r) => {
    tiles.push((await r.request().allHeaders()).referer);
    await r.fulfill({ contentType: 'image/png', body: PX });
  });
  await c.route('**/data/pemberitahuan.json', (r) => r.fulfill({ json: NOTICES }));
};
await fakeTiles(ctx);
const page = await ctx.newPage();
const errors = [];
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

const check = async (name, fn) => {
  await fn();
  console.log('ok  -', name);
};
// Kartu Waktu dilipat menjadi satu baris; buka sebelum mengubah waktu atau tanggal.
const waktu = async (p) => {
  if (!(await p.locator('#tmf').evaluate((d) => d.open))) await p.click('#tmf > summary');
};
// Kolom jam baru tampil setelah "Pilih Jam" dipilih.
const jam = async (p) => {
  await waktu(p);
  if (!(await p.isVisible('#t1'))) await p.click('#tmk [data-k="d"]');
};
// Formulir menciut setelah ada hasil; buka lagi sebelum mengubah pencarian.
const openForm = async (p = page) => {
  if (await p.locator('#fsm').isVisible()) await p.click('#fsm');
};
const pick = async (btn, q, code) => {
  await openForm();
  await page.click(btn);
  await page.fill('#pkq', q);
  await page.click(`#pkl li[data-c="${code}"]`);
  assert.equal(await page.isHidden('#pk'), true);
};

await check('hari kerja dipilih otomatis pada hari Senin', async () => {
  assert.equal(await page.getAttribute('#day [data-d="K"]', 'aria-pressed'), 'true');
});

await check('KA langsung Bogor - Jakarta Kota: kartu, detail perhentian', async () => {
  await pick('#a', 'bogor', 'BOO');
  await pick('#b', 'jakarta kota', 'JAKK');
  await openForm();
  await jam(page);
  await page.fill('#t1', '07:00');
  await page.fill('#t2', '08:00');
  await page.click('#go');
  const n = await page.locator('#o details.r').count();
  assert.ok(n > 5, 'kartu ' + n);
  await page.click('#o details.r summary');
  assert.ok((await page.locator('#o details.r[open] ol.d li').count()) >= 20);
  assert.match(await page.textContent('#o details.r[open]'), /Naik[\s\S]*Turun/);
  assert.ok(!/Gambir/.test(await page.textContent('#o details.r summary')));
});

await check('rute antarlintas Tangerang - Nambo disusun dengan pindah KA', async () => {
  await pick('#a', 'tangerang', 'TNG');
  await pick('#b', 'nambo', 'NMO');
  // Bila hasil sudah tampil, rute baru langsung dicari dan formulirnya menciut
  if (await page.isVisible('#go')) await page.click('#go');
  assert.match(await page.textContent('#s'), /pindah KA/);
  const j = page.locator('#o details.r.j').first();
  await j.locator(':scope > summary').click();
  assert.match(await j.textContent(), /Pindah KA di Duri/);
  assert.match(await j.textContent(), /Pindah KA di Manggarai/);
  assert.doesNotMatch(page.url(), /#/, 'rute tidak muncul di alamat');
});

await check('tukar asal dan tujuan', async () => {
  await openForm();
  await page.click('#sw');
  assert.equal(await page.getAttribute('#a', 'data-c'), 'NMO');
});

await check('pemilih stasiun bisa disaring per lintas dan ditutup dengan Escape', async () => {
  await openForm();
  await page.click('#a');
  await page.click('#pkf [data-f="P"]');
  const codes = await page.$$eval('#pkl li[data-c]', (l) => l.map((x) => x.dataset.c));
  assert.deepEqual(codes, ['AC', 'JIS', 'JAKK', 'KPB', 'TPK']); // urut abjad
  // Jakarta Kota tidak ditampilkan sebagai stasiun Lin Cikarang (ikon transit disembunyikan).
  await page.click('#pkf [data-f="K"]');
  const kc = await page.$$eval('#pkl li[data-c]', (l) => l.map((x) => x.dataset.c));
  assert.ok(!kc.includes('JAKK') && kc.includes('KPB'));
  await page.click('#pkf [data-f="P"]');
  const jk = page.locator('#pkl li[data-c="JAKK"]');
  assert.equal(await jk.locator('.ic[style*="#27AAE1" i]').count(), 0);
  await page.keyboard.press('Escape');
  assert.equal(await page.isHidden('#pk'), true);
});

await check('Sabtu/Minggu/libur: KA berakhiran F hilang', async () => {
  await pick('#a', 'bogor', 'BOO');
  await pick('#b', 'jakarta kota', 'JAKK');
  await openForm();
  await jam(page);
  await page.fill('#t1', '06:00');
  await page.fill('#t2', '06:30');
  await page.click('#go');
  assert.ok(await page.locator('#o details[data-no="1175F"]').count());
  await openForm();
  await waktu(page);
  await page.click('#dyd > summary');
  await page.click('#day [data-d="L"]');
  assert.equal(await page.locator('#o details[data-no="1175F"]').count(), 0);
  await page.click('#day [data-d="K"]');
});

await check('papan keberangkatan Manggarai per lintas dan arah', async () => {
  await page.click('#mn [data-m="vs"]');
  await page.click('#ps');
  await page.fill('#pkq', 'manggarai');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#pbd .fb');
  assert.equal(await page.locator('#pbd .fb').count(), 6); // Bogor, Cikarang, Bandara
  assert.equal(await page.locator('.fbg').count(), 0, 'tanpa baris judul kolom');
  assert.ok((await page.locator('#pbd .fbr').count()) >= 8);
  await page.click('#pm [data-pm="L"]');
  await page.waitForSelector('#pp .tr');
  assert.ok((await page.locator('#pp .tr').count()) > 50);
  assert.equal(await page.locator('#pp .tr.nxt').count(), 1);
});

await check('peta menampilkan KA berjalan dan detail saat diketuk', async () => {
  await page.click('#mn [data-m="vp"]');
  await page.waitForSelector('.mt');
  assert.ok((await page.locator('.mt').count()) > 40);
  assert.equal(await page.locator('.ms').count(), 105);
  assert.match(await page.textContent('#mpbox'), /OpenStreetMap/); // atribusi wajib
  assert.ok(tiles.length > 0);
  // OpenStreetMap menolak permintaan tanpa asal situs; yang dikirim hanya nama situsnya.
  for (const t of tiles) assert.equal(t, server.url);
  await page.locator('.mt').first().dispatchEvent('click');
  assert.match(await page.textContent('#mpi'), /KA \d{3,5}/);
  await page.click('#mix');
  await page.click('#mpf [data-l="T"]');
  const lines = await page.$$eval('.mt', (l) => [...new Set(l.map((e) => e.dataset.l))]);
  assert.deepEqual(lines, ['T']);
  assert.match(await page.textContent('#mpc'), /KA berjalan di Lin Tangerang$/);
  assert.equal(await page.getAttribute('#mpf [data-l=""]', 'aria-pressed'), 'false');
  await page.click('#mpf [data-l="T"]'); // kembali ke semua lin
  assert.match(await page.textContent('.mpw #mlg'), /Pudar: tidak dilayani/);
  // Rangkaian digambar di satu kanvas; tanpa kontrol cari stasiun dan jam.
  const cat = await page.evaluate(() => {
    const c = document.querySelector('.mtc');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++;
    return n;
  });
  assert.ok(cat > 800, 'piksel rangkaian ' + cat); // peta terbuka di sekitar stasiun asal, bukan pusat kota
  assert.equal(await page.locator('#vp input').count(), 0);
  assert.match(await page.textContent('#mpc'), /^\d\d\.\d\d · \d+ KA berjalan$/);
  // Ketuk stasiun membuka papan stasiun itu
  await page.locator('.ms[aria-label="Stasiun Bekasi"]').dispatchEvent('click');
  assert.equal(await page.isVisible('#vs'), true);
  assert.equal(await page.getAttribute('#ps', 'data-c'), 'BKS');
});

await check(
  'peta: tetap berguna tanpa gambar ubin, dan bisa dicoba lagi bila gagal dimuat',
  async () => {
    const c = await browser.newContext({ viewport: { width: 375, height: 812 } });
    let down = true;
    await c.route('https://tile.openstreetmap.org/**', (r) => r.abort());
    await c.route('**/assets/geo.*', (r) => (down ? r.abort() : r.continue()));
    const q = await c.newPage();
    await q.clock.install({ time: at('07:20:00') });
    await q.goto(server.url);
    await q.waitForSelector('main:not(.booting)');
    await q.click('#mn [data-m="vp"]');
    await q.waitForSelector('#mpm button');
    down = false;
    await q.click('#mpm button');
    await q.waitForSelector('.mt');
    await q.waitForSelector('#mpe:not([hidden])');
    assert.equal(await q.isHidden('#mpm'), true);
    await c.close();
  },
);

await check('layar lebar: menu di kiri, peta tetap di kanan dengan KA bergerak', async () => {
  const c = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await fakeTiles(c);
  const q = await c.newPage();
  await q.clock.install({ time: at('07:20:00') });
  await q.goto(server.url);
  await q.waitForSelector('.mt');
  const box = (s) => q.locator(s).boundingBox();
  const [nav, pane, map] = [await box('#mn'), await box('main'), await box('#vp')];
  assert.ok(nav.x === 0 && nav.height > 600, 'menu di kiri');
  assert.ok(pane.x >= nav.x + nav.width && map.x >= pane.x + pane.width, 'urutan kolom');
  assert.ok(map.x + map.width === 1280 && map.width > 600 && map.y + map.height === 800);
  assert.equal(await q.isHidden('#mn [data-m="vp"]'), true);
  // Peta tetap tampil di setiap menu, dan stasiun di peta membuka papan di panel kiri.
  for (const m of ['vs', 'vl', 'vc']) {
    await q.click(`#mn [data-m="${m}"]`);
    assert.ok((await q.isVisible('#' + m)) && (await q.isVisible('#mpbox')), m);
  }
  await q.locator('.ms[aria-label="Stasiun Bekasi"]').dispatchEvent('click');
  assert.ok((await q.isVisible('#vs')) && (await q.isVisible('#mpbox')));
  // KA bergerak seiring waktu
  const pos = () => q.$$eval('.mt', (l) => l.map((e) => e.dataset.no + e.style.transform));
  const p0 = await pos();
  await q.clock.runFor(20_000);
  const p1 = new Set(await pos());
  assert.ok(p0.filter((x) => !p1.has(x)).length > 20, 'KA tidak bergerak');
  // Panel kiri bergulir sendiri; Kembali memulihkan posisinya
  await q.click('#mn [data-m="vl"]');
  await q.evaluate(() => document.querySelector('main').scrollTo(0, 200));
  await q.click('#mn [data-m="vc"]');
  await q.goBack();
  assert.equal(await q.evaluate(() => document.querySelector('main').scrollTop), 200);
  // Disempitkan: kembali ke tata letak ponsel
  await q.setViewportSize({ width: 390, height: 800 });
  await q.waitForSelector('#vp', { state: 'hidden' });
  await q.click('#mn [data-m="vp"]');
  assert.equal(await q.isVisible('#mpbox'), true);
  await q.setViewportSize({ width: 1280, height: 800 });
  await q.waitForSelector('#vc:not([hidden])');
  assert.equal(await q.isVisible('#mpbox'), true);
  await c.close();
});

await check('daftar lin: headway, grafik per jam, dan stasiun membuka papan', async () => {
  await page.click('#mn [data-m="vl"]');
  assert.equal((await page.textContent('#mn [data-m="vl"]')).trim(), 'Daftar Lin');
  await page.waitForSelector('#lns .lnc');
  assert.equal(await page.title(), 'Daftar Lin · Teman Komuter');
  assert.equal(await page.locator('#lns .lnc').count(), 8);
  assert.match(await page.textContent('#lns .hwt'), /Rata-rata.*Sibuk Pagi 06\.00–09\.00\d+ menit/);
  assert.equal(await page.locator('#lns .ov').count(), 0);
  assert.equal(await page.locator('#lns .hwt').count(), 8); // Priok dan Bandara satu kalimat, Merak dan Walahar daftar jam
  assert.match(
    await page.textContent('#lns .lnc[data-l="W"] .hflat'),
    /Stasiun Cikarang, pukul 06\.14, 08\.05, 11\.03, 13\.25, 15\.34, 18\.50, 21\.05/,
  );
  // Kartu lin tertutup sampai diketuk.
  assert.equal(await page.locator('#lns details.lnc[open]').count(), 0);
  await page.click('#lns details.lnc[data-l="B"] > summary');
  assert.equal(await page.locator('#lns details.lnc[data-l="B"][open]').count(), 1);
  // Satu arah tampil; tombol arah menggantinya.
  assert.equal(await page.locator('#lns details.lnc[data-l="B"] .hd2:visible').count(), 1);
  await page.locator('#lns .lnc').first().locator('[data-s="g"] > summary').first().click();
  await page.locator('#lns .lnc').first().locator('.hb [data-h="7"]').first().click();
  assert.match(await page.textContent('#lns .lnc .hcap'), /^Pukul 07\.00–07\.59: \d+ KA/);
  // Stasiun hitungan bisa diganti: yang paling banyak KA, atau stasiun tertentu.
  await page.selectOption('#lns select[data-l="B"]', '');
  assert.match(await page.textContent('#lns .lnc .hsrc'), /berangkat dari Stasiun Citayam/);
  assert.ok((await page.locator('#lns .lnc').first().locator('.rel li').count()) >= 4);
  await page.selectOption('#lns select[data-l="B"]', 'BOO');
  assert.match(await page.innerText('#lns .lnc .lsum'), /^Tiap \d+–\d+ menit di Bogor$/);
  assert.equal(await page.locator('#lns details.lnc[data-l="B"][open]').count(), 1);
  // Lin dengan jadwal rata (Tanjung Priok) cukup satu kalimat, tanpa grafik.
  await page.locator('#lns details.lnc[data-l="P"] > summary').click();
  assert.match(
    await page.textContent('#lns details.lnc[data-l="P"]'),
    /KA datang kira-kira tiap \d+ menit sepanjang hari/,
  );
  // Jenis hari bisa diganti di sini; label "Sibuk" hanya untuk hari kerja.
  await page.click('#lday [data-d="L"]');
  assert.doesNotMatch(await page.textContent('#lns'), /Sibuk/);
  await page.click('#lday [data-d="K"]');
  assert.match(await page.textContent('#lns .hwt'), /Sibuk Pagi/);
  await page.locator('#lns .lnc').first().locator('[data-s="s"] > summary').click();
  await page.locator('#lns button[data-c="DP"]').click();
  assert.equal(await page.isVisible('#vs'), true);
  assert.equal(await page.getAttribute('#ps', 'data-c'), 'DP');
});

await check('pemberitahuan tampil untuk penumpang, tanpa menu pengelola', async () => {
  await page.click('#mn [data-m="vc"]');
  assert.equal(await page.locator('#nban .nbn').count(), 1);
  await page.click('#nban .nbn');
  assert.ok((await page.locator('#nls .nt').count()) >= 1);
  assert.equal(await page.locator('#nban .nbn.lama').count(), 1);
  assert.equal(await page.locator('.hd button').count(), 0);
  assert.equal(await page.locator('#nkf, #nkb').count(), 0);
});

await check('menu pengelola sudah tidak ada', async () => {
  for (const p of ['pengelola', 'pengelola/', 'pengelola/index.html'])
    assert.equal((await page.request.get(server.url + p)).status(), 404, p);
});

await check('KLB konser tampil pada malam acara saja, termasuk lewat tengah malam', async () => {
  const open = async (d, t) => {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await fakeTiles(c);
    const p = await c.newPage();
    await p.clock.install({ time: at(t, d) });
    await p.goto(server.url + '#r=JAKK-BOO');
    await p.waitForSelector('main:not(.booting)');
    if (!(await p.locator('#o .r').count())) await p.click('#go');
    return { c, p };
  };
  const klb = '#o .r[data-no="D1/10436"]';
  // Selasa 29 Desember 23.50 dan Rabu 30 Desember 00.10: malam operasi yang sama.
  for (const [d, t] of [
    ['2026-12-29', '23:50:00'],
    ['2026-12-30', '00:10:00'],
  ]) {
    const { c, p } = await open(d, t);
    assert.equal(await p.locator(klb).count(), 1, d);
    assert.match(await p.textContent(klb), /00\.20[\s\S]*01\.47/);
    await p.locator(klb + ' > summary').click();
    assert.match(await p.textContent(klb + ' .tg'), /KLB Konser BTS/);
    // Pemberitahuan bertanggal 29 tetap tampil sampai hari operasi berakhir pukul 03.00.
    assert.match(await p.textContent('#nban'), /Acara Malam/);
    // Memilih jenis hari lain berarti bukan malam ini: KLB tidak ikut.
    await p.evaluate(() => document.querySelector('#day [data-d="L"]').click());
    assert.equal(await p.locator(klb).count(), 0);
    await c.close();
  }
  for (const [d, t] of [
    ['2026-12-28', '23:50:00'],
    ['2026-12-30', '23:50:00'],
  ]) {
    const { c, p } = await open(d, t);
    assert.ok((await p.locator('#o').count()) == 1);
    assert.equal(await p.locator('#o .r[data-no^="D1/"]').count(), 0, d);
    assert.doesNotMatch(await p.textContent('#nban'), /Acara Malam/);
    await c.close();
  }
});

await check('KA tambahan Tahun Baru: hanya semalam, juga yang berganti nomor', async () => {
  const lihat = async (d, t, r) => {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await fakeTiles(c);
    const p = await c.newPage();
    await p.clock.install({ time: at(t, d) });
    await p.goto(server.url + '#r=' + r);
    await p.waitForSelector('main:not(.booting)');
    if (!(await p.locator('#o .r').count())) await p.click('#go');
    const s = await p.textContent('#o');
    await c.close();
    return s;
  };
  assert.match(await lihat('2026-12-31', '23:55:00', 'JAKK-BOO'), /D1\/10008/);
  assert.match(await lihat('2027-01-01', '00:20:00', 'JAKK-BOO'), /D1\/10008/);
  assert.match(await lihat('2027-01-01', '01:05:00', 'MRI-CKR'), /D1\/10024/);
  for (const [d, r] of [
    ['2026-12-30', 'JAKK-BOO'],
    ['2027-01-01', 'JAKK-BOO'],
    ['2027-01-01', 'CKR-MRI'],
  ])
    assert.doesNotMatch(await lihat(d, '23:35:00', r), /D1\//, d + r);
});

await check('rentang jam paling lama 1 jam', async () => {
  await page.click('#mn [data-m="vc"]');
  await openForm();
  await jam(page);
  await page.fill('#t1', '06:00');
  await page.fill('#t2', '09:00');
  await page.click('#go');
  assert.equal(await page.inputValue('#t2'), '07:00');
  assert.match(await page.textContent('#s'), /paling lama 1 jam/);
});

await check(
  'Tiba Sebelum menampilkan jam tiba; Sekarang menyembunyikannya, dan menu ada di bawah layar',
  async () => {
    await openForm();
    assert.equal(await page.locator('#t3').isVisible(), false);
    await waktu(page);
    await page.click('#tmk [data-k="a"]');
    await page.fill('#t3', '07:30');
    await page.click('#go');
    assert.match(await page.textContent('#s'), /^\d+ jadwal, dari yang tibanya paling dekat$/);
    assert.match(await page.textContent('#fsm'), /Tiba paling lambat pukul 07\.30/);
    await openForm();
    await waktu(page);
    await page.click('#tmk [data-k="n"]');
    assert.equal(await page.isVisible('#t1'), false);
    assert.equal(await page.locator('#t3').isVisible(), false);
    const nav = await page.locator('#mn').boundingBox();
    const vh = page.viewportSize().height;
    const sisa = vh - nav.y - nav.height;
    assert.ok(sisa >= 8 && sisa <= 24 && nav.x >= 8, 'menu utama mengambang di bawah: ' + sisa);
  },
);

await check('KA yang sedang berjalan dianimasikan di daftar perhentian', async () => {
  const p3 = await ctx.newPage();
  await p3.clock.install({ time: at('07:31:00') });
  await p3.goto(server.url + '#r=DP-JAKK');
  await p3.waitForSelector('#o details.r');
  await p3.locator('#o details.r').first().locator(':scope > summary').click();
  assert.equal(await p3.locator('#o details[open] details.pre[open]').count(), 0, 'dilipat');
  await p3.locator('#o details[open] details.pre > summary').click();
  await p3.waitForSelector('#o details[open] .trn');
  assert.equal(await p3.locator('#o .trn').count(), 1);
  assert.equal(await p3.locator('#o details[open] .sgm').count(), 1);
  assert.match(
    await p3.textContent('#o details.r[open] details.pre > summary'),
    /^KA menuju Citayam · perkiraan\. Stasiun sebelum Depok$/,
  );
  assert.equal(await p3.locator('#o details.r[open] .trs').count(), 0);
  assert.ok(
    (await p3.locator('#o details[open] li.lw').count()) > 0,
    'stasiun terlewati diredupkan',
  );
  await p3.locator('#o details.r').first().locator(':scope > summary').click();
  await p3.waitForTimeout(100);
  assert.equal(await p3.locator('#o .trn').count(), 0);
  await p3.close();
});

await check('tombol utama selalu terlihat dan hasil kosong punya jalan keluar', async () => {
  const c = await browser.newContext({ viewport: { width: 375, height: 667 } });
  await fakeTiles(c);
  const p = await c.newPage();
  await p.clock.install({ time: at('07:20:00') });
  await p.goto(server.url);
  await p.waitForSelector('main:not(.booting)');
  const top = (sel) => p.locator(sel).evaluate((e) => e.getBoundingClientRect().top);
  const go = await p.locator('#go').boundingBox();
  assert.ok(go.y + go.height <= (await top('#mn')), 'tertutup menu bawah');
  await jam(p);
  await p.fill('#t1', '02:00');
  await p.click('#go');
  assert.match(await p.textContent('#s'), /Tidak ada jadwal/);
  await p.click('.nila [data-at]');
  assert.match(await p.locator('#o details.r .kjt').first().textContent(), /04\.25/);
  assert.equal(await p.locator('#form').isVisible(), false);
  // jam tiba yang mustahil: tombol melepas batasnya
  await p.click('#fsm');
  await waktu(p);
  await p.click('#tmk [data-k="a"]');
  await p.fill('#t3', '03:10');
  await p.click('#go');
  await p.click('.nila [data-noar]');
  assert.equal(await p.inputValue('#t3'), '');
  assert.ok(await p.locator('#o details.r').count());
  // peta: kedelapan lin dalam satu baris, nama stasiun di atas ikon KRL
  await p.click('#mn [data-m="vp"]');
  await p.waitForSelector('.mt');
  const tops = await p
    .locator('#mpf button:visible')
    .evaluateAll((l) => l.map((e) => Math.round(e.getBoundingClientRect().top)));
  assert.equal(tops.length, 8);
  assert.equal(new Set(tops).size, 1, 'filter lin lebih dari satu baris');
  await p.locator('#mpf [data-l="P"]').click();
  const z = (sel) => p.locator(sel).evaluateAll((l) => l.map((e) => +getComputedStyle(e).zIndex));
  assert.ok(Math.min(...(await z('.ml'))) > Math.max(...(await z('.mt'))));
  await c.close();
});

await check(
  'rencana hari lain: tanpa stasiun pudar, ada peringatan, singgah dilipat, Langsung nonaktif',
  async () => {
    const p5 = await ctx.newPage();
    await p5.clock.install({ time: at('21:18:00', '2026-12-19') }); // Sabtu malam
    await p5.goto(server.url + '#r=TPK-JMU');
    await p5.waitForSelector('main:not(.booting)');
    await openForm(p5);
    await waktu(p5);
    await p5.click('#dyd > summary');
    await p5.click('#day [data-d="K"]');
    assert.match(await p5.textContent('#dayn'), /Bukan jadwal hari ini/);
    await jam(p5);
    await p5.fill('#t1', '07:16');
    await p5.fill('#t2', '08:16');
    await p5.click('#go');
    await p5.waitForSelector('#o details.r');
    assert.equal(await p5.isVisible('#g'), false, 'tidak ada pilihan, tidak ada saringan');
    await p5.locator('#o details.r').first().locator(':scope > summary').click();
    await p5.waitForTimeout(200);
    assert.equal(await p5.locator('#o details[open] li.lw').count(), 0, 'tidak ada stasiun pudar');
    assert.equal(await p5.locator('#o details[open] .trn').count(), 0);
    const more = p5.locator('#o details[open] li.more button').first();
    assert.match(await more.textContent(), /Lihat \d+ Stasiun Singgah/);
    const before = await p5.locator('#o details[open] ol.d > li:visible').count();
    await more.click();
    assert.ok((await p5.locator('#o details[open] ol.d > li:visible').count()) > before);
    assert.match(await p5.textContent('#o details[open]'), /Terhubung/);
    assert.match(await p5.textContent('#fsm.warn'), /Bukan jadwal hari ini: Hari Kerja/);
    await openForm(p5);
    await waktu(p5);
    await p5.click('#dayr');
    assert.doesNotMatch(await p5.textContent('#dayn'), /Bukan jadwal hari ini/);
    await p5.close();
  },
);

await check(
  'Per Stasiun: satu jam, judul arah sesuai isi, seharian mulai dari KA berikutnya',
  async () => {
    const p6 = await ctx.newPage();
    await p6.clock.install({ time: at('21:33:00', '2026-12-19') });
    await p6.addInitScript(() => localStorage.setItem('jkrl_st', JSON.stringify('MRI')));
    await p6.goto(server.url);
    await p6.waitForSelector('main:not(.booting)');
    await p6.click('#mn [data-m="vs"]');
    await p6.waitForSelector('#pbd .fb');
    assert.match(await p6.textContent('#pn .fbc'), /^21\.33\.\d\d$/);
    const heads = await p6.$$eval('#pbd .fbh b', (l) => l.map((x) => x.textContent.trim()));
    assert.ok(
      heads.every((h) => /Lin \S.* · ke /.test(h)),
      heads.join(' | '),
    );
    // Nama arahnya sama dengan di Daftar Lin: paling banyak dua tujuan
    assert.ok(
      heads.every((h) => !/dll/.test(h) && h.split('/').length <= 2),
      heads.join(' | '),
    );
    assert.match(await p6.textContent('#pbd .stt:not(.sg):not(.go)'), /^\d+ menit lagi$/);
    // KA yang lanjut: waktu tibanya di Kampung Bandan, dan rinciannya diteruskan sampai tujuan akhir
    const lanjut = p6.locator('#pbd .fbr[data-l]').first();
    const baris = await lanjut.textContent();
    assert.match(baris, /^\d\d\.\d\dKampung Bandan\s*KA \S+ · tiba\s\d\d\.\d\d/);
    const akhir = baris.match(/Tetap di kereta sampai (Bekasi|Cikarang|Manggarai)/)[1];
    await lanjut.locator('summary').click();
    assert.match(await lanjut.locator('li').last().textContent(), new RegExp(akhir));
    assert.match(
      await lanjut.textContent(),
      /Kampung BandanLanjut pukul \d\d\.\d\d sebagai KA \d+/,
    );
    await p6.click('#pm [data-pm="L"]');
    await p6.waitForSelector('#pp .tr');
    // Lin dan arah dalam satu daftar pilihan; mengganti pilihan mengganti ikon dan jadwalnya
    const pilih = p6.locator('#pg select');
    const opsi = await pilih.locator('option').allTextContents();
    assert.ok(opsi.length >= 5 && opsi.every((x) => /^\S.* · ke \S/.test(x)), opsi.join());
    const cikarang = opsi.find((x) => x.startsWith('Cikarang'));
    await pilih.selectOption({ label: cikarang });
    assert.equal(await pilih.locator('option:checked').textContent(), cikarang);
    assert.equal((await p6.textContent('#pg .ic')).trim(), 'C');
    // Penyegaran berkala tidak mengganti daftar yang mungkin sedang dibuka
    await pilih.evaluate((e) => (e.tanda = 1));
    await p6.evaluate(() => document.querySelector('#pm [data-pm="L"]').click());
    assert.equal(await pilih.evaluate((e) => e.tanda), 1);
    await pilih.selectOption({ index: 0 });
    await p6.evaluate(() => scrollTo(0, 0));
    assert.ok(
      (await p6.locator('#pp .tr').first().boundingBox()).y < 600,
      'jadwal langsung terlihat',
    );
    assert.equal(await p6.locator('#pp .tr.gone').count(), 0, 'KA yang sudah lewat disembunyikan');
    // Deretan jam mulai dari jam sekarang
    const kini = p6.locator('#pp .hj [aria-current]');
    assert.equal(await kini.textContent(), '21');
    assert.ok((await kini.boundingBox()).x >= 0);
    // KA terlewat: ditampilkan lalu disembunyikan lagi, dan KA berikutnya tidak bergeser di layar
    const y = async () => Math.round((await p6.locator('#pxb').boundingBox()).y);
    const y0 = await y();
    await p6.click('#pxb');
    assert.ok((await p6.locator('#pp .tr.gone').count()) > 100);
    assert.match(await p6.textContent('#pxb'), /^Sembunyikan \d+ KA Terlewat$/);
    assert.ok(Math.abs((await y()) - y0) <= 1);
    await p6.click('#pxb');
    assert.equal(await p6.locator('#pp .tr.gone').count(), 0);
    // Lompat ke jam yang sudah lewat: fokus ikut, barisnya tepat di bawah deretan jam yang tetap di atas
    await p6.emulateMedia({ reducedMotion: 'reduce' });
    await p6.click('#pp .hj button[data-j="08"]');
    assert.equal(await p6.locator('#pp .tr[data-h="08"]').count(), 1);
    assert.equal(
      await p6.evaluate(() => document.activeElement.parentElement.dataset.h),
      '08',
      'fokus pada KA pertama jam itu',
    );
    const hj = await p6.locator('#pp .hj').boundingBox();
    const r8 = await p6.locator('#pp .tr[data-h="08"]').boundingBox();
    assert.ok(hj.y >= 0 && Math.abs(r8.y - hj.y - hj.height) <= 2, `${hj.y} ${r8.y}`);
    // Laptop: deretan jamnya menempel di tepi atas panel, tepat di bawah kepala halaman
    await p6.setViewportSize({ width: 1280, height: 800 });
    await p6.click('#pp .hj button[data-j="09"]');
    const kep = await p6.locator('.hd').boundingBox();
    const hl = await p6.locator('#pp .hj').boundingBox();
    const r9 = await p6.locator('#pp .tr[data-h="09"]').boundingBox();
    assert.ok(Math.abs(hl.y - kep.y - kep.height) <= 1, `${hl.y}`);
    assert.ok(Math.abs(r9.y - hl.y - hl.height) <= 2, `${hl.y} ${r9.y}`);
    await p6.close();
  },
);

await check('masukan berbahaya di alamat & penyimpanan lokal diabaikan dengan aman', async () => {
  const p4 = await ctx.newPage();
  await p4.addInitScript(() => {
    localStorage.setItem('jkrl_last', JSON.stringify({ a: '__proto__', b: 'constructor' }));
    localStorage.setItem('jkrl_recent', JSON.stringify(['toString', 'BOO']));
    localStorage.setItem('jkrl_ndraft', JSON.stringify({ items: [{ id: 'x', level: 'evil' }] }));
    localStorage.setItem('jkrl_nseen', '{"a":1}');
  });
  await p4.goto(server.url + '#r=%3Cimg%20src=x%20onerror=alert(1)%3E');
  await p4.waitForSelector('main:not(.booting)');
  assert.equal(await p4.getAttribute('#a', 'data-c'), 'BKS'); // rute bawaan
  assert.equal(await p4.getAttribute('#b', 'data-c'), 'MRI');
  assert.equal(await p4.locator('img[src="x"]').count(), 0);
  await p4.close();
});

await check('KA yang belum berangkat dari stasiun awal tidak ditandai sudah lewat', async () => {
  const p5 = await ctx.newPage();
  await p5.clock.install({ time: at('16:05:00') });
  await p5.goto(server.url + '#r=CKI-BOO');
  await p5.waitForSelector('#o details.r');
  const card = p5.locator('#o details.r[data-no="1308"]');
  await card.locator(':scope > summary').click();
  const pre = card.locator('details.pre');
  if (!(await pre.evaluate((d) => d.open))) await pre.locator(':scope > summary').click();
  await p5.waitForTimeout(200);
  assert.equal(await card.locator('li.lw').count(), 0);
  assert.equal(await card.locator('.trn').count(), 0);
  assert.match(
    await card.locator('details.pre > summary').textContent(),
    /^KA belum berangkat dari Jakarta Kota · berangkat pukul 16\.12, 7 menit lagi\. Stasiun sebelum Cikini$/,
  );
  assert.equal(await card.locator('.trs').count(), 0);
  await p5.close();
});

await check('KA yang kalah tetap tampil redup dengan alasan (Cakung 05:36, Sabtu)', async () => {
  const p6 = await ctx.newPage();
  await p6.clock.install({ time: new Date('2026-12-19T05:00:00+07:00') });
  await p6.goto(server.url + '#r=CUK-RU');
  await p6.waitForSelector('main:not(.booting)');
  await openForm(p6);
  await jam(p6);
  await p6.fill('#t1', '05:00');
  await p6.fill('#t2', '06:00');
  await p6.click('#go');
  const hid = p6.locator('#o details.r.hid');
  assert.equal(await hid.count(), 1);
  assert.match(await hid.locator('.kjt').first().textContent(), /05\.36/);
  assert.match(await hid.locator('.hidn').textContent(), /Bisa berangkat pukul 05\.42, tiba tetap/);
  await p6.close();
});

await check(
  'libur nasional dipilih otomatis; rentang tanpa KA menyebut KA pertama & terakhir',
  async () => {
    const p7 = await ctx.newPage();
    await p7.clock.install({ time: new Date('2026-12-25T23:30:00+07:00') });
    await p7.goto(server.url + '#r=BOO-JAKK');
    await p7.waitForSelector('main:not(.booting)');
    assert.match(await p7.textContent('#dayn'), /libur nasional Natal/);
    assert.match(await p7.textContent('#day .on'), /Sabtu, Minggu/);
    await openForm(p7);
    await jam(p7);
    await p7.fill('#t1', '23:30');
    await p7.fill('#t2', '23:59');
    await p7.click('#go');
    assert.match(
      await p7.textContent('#s'),
      /KA terakhir sudah berangkat pukul 2\d\.\d\d\. KA pertama Sabtu, 26 Desember berangkat pukul 0\d\.\d\d/,
    );
    await p7.close();
  },
);

await check('KA langsung yang kalah ditandai; arah KA beda dari tujuan penumpang', async () => {
  const p8 = await ctx.newPage();
  await p8.clock.install({ time: at('16:26:00', '2026-12-27') }); // Minggu
  await p8.goto(server.url + '#r=BKS-DU');
  const card = p8.locator('#o details.r.hid', { hasText: 'KA 6057' });
  await card.waitFor();
  assert.match(
    await card.locator('.hidn').textContent(),
    /Berangkat pukul 16\.51, tiba lebih cepat/,
  );
  assert.match(await card.locator('.dh').first().textContent(), /Tujuan KA: .*→ Cikarang/);
  // Jam tiba sejajar di semua kartu.
  const xs = await p8.$$eval('#o .kjt:nth-of-type(2)', (l) =>
    l.map((e) => Math.round(e.getBoundingClientRect().x)),
  );
  assert.ok(xs.length > 3 && new Set(xs).size === 1, xs.join());
  // Kartu langsung tetap ringkas, dan judul kolom "Tiba" tepat di atas jamnya.
  // Judul itu hanya untuk daftar tanpa kartu utama, mis. jadwal besok.
  assert.equal(await p8.isVisible('#o .oh'), false);
  const tinggi = (await p8.locator('#o details.r:not(.hid):not(:has(.posk))').first().boundingBox())
    .height;
  assert.ok(tinggi <= 100, `tinggi kartu ${tinggi}`);
  await p8.click('#fsm');
  await waktu(p8);
  await p8.click('#dyd > summary');
  await p8.click('#dts [data-t="b"]');
  await p8.locator('#o .oh').filter({ visible: true }).waitFor();
  const head = await p8.locator('#o .oh span').nth(2).boundingBox();
  const jam = await p8.locator('#o .kjt:nth-of-type(2)').first().boundingBox();
  assert.ok(Math.abs(head.x - jam.x) <= 1, `${head.x} vs ${jam.x}`);
  await p8.close();
});

await check('formulir menciut setelah mencari; mengubah jam memperbarui hasil', async () => {
  const p9 = await ctx.newPage();
  await p9.clock.install({ time: at('05:50:00') });
  await p9.goto(server.url);
  await p9.waitForSelector('main:not(.booting)');
  assert.equal(await p9.locator('#fsm').isVisible(), false);
  await p9.click('#go');
  assert.equal(await p9.locator('#form').isVisible(), false);
  const box = await p9.locator('#o details.r').first().boundingBox();
  assert.ok(box.y < 450, 'kartu pertama langsung terlihat: ' + box.y);
  await p9.click('#fsm');
  await jam(p9);
  await p9.fill('#t1', '18:00');
  await p9.clock.runFor(1000);
  assert.match(await p9.locator('#o .kjt').first().textContent(), /18\.\d\d/);
  assert.doesNotMatch(await p9.textContent('#vn'), /berjalan sesuai jadwal/);
  await p9.close();
});

await check('tombol Kembali: antar-menu, pemilih stasiun, dan posisi gulir', async () => {
  const q = await ctx.newPage();
  await q.clock.install({ time: at('07:20:00') });
  await q.goto(server.url + '#r=BOO-JAKK');
  await q.waitForSelector('#o details.r');
  await q.evaluate(() => window.scrollTo(0, 300));
  await q.click('#mn [data-m="vs"]');
  await q.click('#mn [data-m="vl"]');
  await q.goBack();
  assert.equal(await q.isVisible('#vs'), true);
  assert.equal(await q.getAttribute('#mn [data-m="vs"]', 'aria-current'), 'page');
  // Kembali menutup pemilih stasiun, bukan pindah menu.
  await q.click('#ps');
  await q.goBack();
  assert.equal(await q.isHidden('#pk'), true);
  assert.equal(await q.isVisible('#vs'), true);
  await q.goBack();
  assert.equal(await q.isVisible('#vc'), true);
  assert.equal(await q.evaluate(() => window.scrollY), 300);
  assert.doesNotMatch(q.url(), /#/);
  // Memilih stasiun membuang entri pemilih, dan rute baru ikut tersimpan.
  await q.click('#fsm');
  await q.click('#b');
  await q.click('#pkl li[data-c="DP"]');
  await q.waitForFunction(() => !history.state.pk && history.state.r?.join() === 'BOO,DP');
  // Tautan Kembali di halaman Bantuan pulang ke menu asal.
  await q.click('#mn [data-m="vp"]');
  await q.click('#vp [data-go="vh"]');
  await q.click('#vh [data-back]');
  await q.waitForSelector('#vp:not([hidden])');
  // Alamat diganti saat aplikasi terbuka.
  await q.evaluate(() => (location.hash = '#r=BKS-THB'));
  await q.waitForFunction(() => document.querySelector('#a').dataset.c === 'BKS');
  assert.equal(await q.isVisible('#o'), true);
  await q.close();
});

await check('rute favorit: simpan, buka dari sekarang, arah pulang, hapus', async () => {
  const c = await browser.newContext({ viewport: { width: 375, height: 812 } });
  await fakeTiles(c);
  const q = await c.newPage();
  await q.clock.install({ time: at('07:20:00') });
  await q.goto(server.url + '#r=BKS-THB');
  await q.waitForSelector('#o details.r');
  assert.equal(await q.getAttribute('#fav', 'aria-pressed'), 'false');
  await q.click('#fav');
  assert.equal(await q.getAttribute('#fav', 'aria-pressed'), 'true');
  await q.goto('about:blank'); // kunjungan baru, bukan muat ulang
  await q.goto(server.url);
  // Rute yang sama dengan formulir tidak diulang; muncul lagi begitu tujuannya diganti
  await q.waitForSelector('#aw .uta');
  assert.equal(await q.isHidden('#favs'), true);
  assert.match(await q.textContent('#aw h2'), /Rute Favorit/);
  await q.click('#b');
  await q.locator('#pkl [data-c="MRI"]').click();
  await q.waitForSelector('#favs:not([hidden])');
  assert.doesNotMatch(await q.textContent('#aw h2'), /Rute Favorit/);
  await jam(q);
  await q.fill('#t1', '12:00');
  await q.click('#favl .fvr');
  assert.equal(await q.getAttribute('#a', 'data-c'), 'THB');
  assert.equal(await q.inputValue('#t1'), '07:20');
  assert.equal(await q.getAttribute('#fav', 'aria-pressed'), 'true', 'berlaku dua arah');
  assert.ok((await q.locator('#o details.r').count()) > 0);
  await q.click('#fav');
  await q.click('#fsm');
  assert.equal(await q.isHidden('#favs'), true);
  // Isi penyimpanan yang rusak diabaikan.
  await q.evaluate(() =>
    localStorage.setItem('jkrl_rute', '[null,{"a":"__proto__","b":"BOO"},{"a":"BOO","b":"DP"}]'),
  );
  await q.reload();
  await q.waitForSelector('main:not(.booting)');
  assert.equal(await q.locator('#favl li').count(), 1);
  await c.close();
});

await check('ukuran sentuh: semua tombol minimal 44 px', async () => {
  const c = await browser.newContext({ viewport: { width: 375, height: 812 } });
  await fakeTiles(c);
  const q = await c.newPage();
  await q.clock.install({ time: at('07:20:00') });
  await q.goto(server.url);
  await q.waitForSelector('main:not(.booting)');
  const small = () =>
    q.evaluate(() =>
      [...document.querySelectorAll('button, summary, select, input')]
        .filter((e) => e.checkVisibility() && e.getClientRects().length)
        .map((e) => [e, e.getBoundingClientRect(), 44])
        .filter(([, r, min]) => Math.round(r.height) < min || Math.round(r.width) < 40)
        .map(
          ([e, r]) => `${e.id || e.className || e.textContent.slice(0, 20)} ${r.width}x${r.height}`,
        ),
    );
  assert.deepEqual(await small(), [], 'formulir');
  await q.click('#go');
  await q.locator('#o details.r > summary').nth(1).click();
  assert.deepEqual(await small(), [], 'hasil');
  await q.click('#fsm');
  await q.click('#a');
  assert.deepEqual(await small(), [], 'pemilih stasiun');
  await q.click('#pkx');
  for (const m of ['vs', 'vp', 'vl']) {
    await q.click(`#mn [data-m="${m}"]`);
    if (m == 'vs') {
      await q.locator('#pbd .fbr > summary').first().click();
      assert.deepEqual(await small(), [], 'papan');
      await q.click('#pm [data-pm="L"]');
    }
    if (m == 'vl') {
      await q.click('#lns details.lnc > summary');
      await q.click('#lns .lsd > summary');
    }
    assert.deepEqual(await small(), [], m);
  }
  await c.close();
});

await check(
  'keyboard: fokus terkunci di pemilih, grafik bisa digeser, tombol merespons',
  async () => {
    const c = await browser.newContext({ viewport: { width: 375, height: 812 } });
    await fakeTiles(c);
    const q = await c.newPage();
    await q.clock.install({ time: at('07:20:00') });
    await q.goto(server.url);
    await q.waitForSelector('main:not(.booting)');
    await q.click('#a');
    for (let i = 0; i < 16; i++) {
      await q.keyboard.press('Tab');
      assert.ok(
        await q.evaluate(() => !document.activeElement.closest('main, .hd')),
        `fokus keluar setelah ${i + 1} Tab`,
      );
    }
    await q.keyboard.press('Escape');
    assert.equal(await q.evaluate(() => document.activeElement.id), 'a');
    assert.equal(await q.locator('[inert]').count(), 0);

    const bg = () =>
      q.evaluate(() => getComputedStyle(document.getElementById('b')).backgroundImage);
    await q.mouse.move(1, 1);
    assert.equal(await bg(), 'none');
    await q.hover('#b');
    await q.mouse.down();
    assert.match(await bg(), /0\.15/);
    await q.mouse.move(1, 1);
    await q.mouse.up();

    await q.click('#mn [data-m="vl"]');
    await q.click('#lns details.lnc > summary');
    await q.click('#lns [data-s="g"] > summary');
    const svg = q.locator('#lns .hb').first();
    await svg.focus();
    await q.keyboard.press('End');
    const last = +(await svg.getAttribute('aria-valuenow'));
    await q.keyboard.press('ArrowLeft');
    assert.equal(+(await svg.getAttribute('aria-valuenow')), last - 1);
    assert.match(await svg.getAttribute('aria-valuetext'), /\d+ KA, rata-rata/);
    await c.close();
  },
);

await check('huruf browser 200%: tidak ada gulir mendatar atau tombol terpotong', async () => {
  // Setelan huruf browser yang sebenarnya, supaya satuan rem di @container ikut diuji.
  const big = await pw.chromium.launch({ args: ['--blink-settings=defaultFontSize=32'] });
  const c = await big.newContext({ viewport: { width: 375, height: 812 } });
  await fakeTiles(c);
  const q = await c.newPage();
  await q.clock.install({ time: at('07:20:00') });
  await q.goto(server.url);
  await q.waitForSelector('main:not(.booting)');
  assert.equal(await q.evaluate(() => getComputedStyle(document.documentElement).fontSize), '32px');
  const bad = () =>
    q.evaluate(() => {
      const W = document.documentElement.clientWidth;
      return [
        ...(document.documentElement.scrollWidth > W ? ['halaman melebar'] : []),
        ...[...document.querySelectorAll('.hwt')]
          .filter((e) => e.offsetWidth > e.parentElement.offsetWidth)
          .map(() => 'tabel melewati kartu'),
        ...[...document.querySelectorAll('button, summary, h2, p, b')]
          .filter(
            (e) =>
              e.checkVisibility() &&
              // Judul pengumuman sengaja dipotong elipsis; lengkapnya di halaman Pemberitahuan.
              !e.closest('.sr, .hj, #mpf, .leaflet-container, .nbn b') &&
              e.clientWidth,
          )
          .filter((e) => {
            const r = e.getBoundingClientRect();
            return r.right > W + 1 || r.left < -1 || e.scrollWidth > e.clientWidth + 2;
          })
          .map((e) => (e.id || e.className || e.textContent).toString().slice(0, 30)),
      ];
    });
  assert.deepEqual(await bad(), [], 'formulir');
  await q.click('#go');
  await q.locator('#o details.r > summary').first().click();
  assert.deepEqual(await bad(), [], 'hasil');
  const jam = await q.evaluate(() =>
    [...document.querySelector('#o .kj').children].map((e) => e.getBoundingClientRect().toJSON()),
  );
  for (const [i, x] of jam.entries())
    for (const y of jam.slice(i + 1))
      assert.ok(
        x.right <= y.left + 1 ||
          y.right <= x.left + 1 ||
          x.bottom <= y.top + 1 ||
          y.bottom <= x.top + 1,
        'jam di kartu bertumpuk',
      );
  for (const m of ['vs', 'vp', 'vl']) {
    await q.click(`#mn [data-m="${m}"]`);
    if (m == 'vl') await q.click('#lns details.lnc > summary');
    assert.deepEqual(await bad(), [], m);
  }
  // Huruf bawaan sebagian ponsel dan Linux lebih lebar daripada di Mac. Lebarnya disamakan di semua
  // komputer dengan jarak antarhuruf: 0,56 em per huruf, selebar Verdana.
  await q.evaluate(() => {
    const g = document.createElement('canvas').getContext('2d');
    const text = 'Jadwal KRL Jabodetabek Rangkasbitung';
    g.font = '100px ' + getComputedStyle(document.body).fontFamily;
    const add = Math.max(0, 0.56 - g.measureText(text).width / 100 / text.length);
    const css = document.createElement('style');
    css.textContent = `body * { letter-spacing: ${add}em !important }`;
    document.head.append(css);
  });
  for (const m of ['vl', 'vs']) {
    await q.click(`#mn [data-m="${m}"]`);
    assert.deepEqual(await bad(), [], 'huruf lebar: ' + m);
  }
  await big.close();
});

await check('tautan rute (#r=) langsung mencari', async () => {
  const p2 = await ctx.newPage();
  await p2.clock.install({ time: at('07:20:00') });
  await p2.goto(server.url + '#r=RK-BKS');
  await p2.waitForSelector('#o details.r');
  assert.equal(await p2.getAttribute('#a', 'data-c'), 'RK');
  assert.doesNotMatch(p2.url(), /#/, 'alamat dibersihkan');
  // Muat ulang, juga dari menu lain, tetap menampilkan hasil rute yang sama
  await p2.click('#mn [data-m="vs"]');
  await p2.reload();
  await p2.waitForSelector('main:not(.booting)');
  assert.equal(await p2.isVisible('#vs'), true);
  await p2.click('#mn [data-m="vc"]');
  assert.ok((await p2.locator('#o details.r').count()) > 0);
  assert.equal(await p2.getAttribute('#b', 'data-c'), 'BKS');
  await p2.close();
});

// Halaman baru pada jam tertentu, dengan rute awal bawaan.
const fresh = async (t, d, { hash = '', ...o } = {}) => {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, ...o });
  await fakeTiles(c);
  const p = await c.newPage();
  p.on('pageerror', (e) => errors.push(String(e)));
  await p.clock.install({ time: at(t, d) });
  await p.goto(server.url + hash);
  await p.waitForSelector('main:not(.booting)');
  return p;
};
const wakeUp = (p) => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

await check('dibiarkan terbuka sampai besok: jenis hari dan hasil ikut berganti', async () => {
  const p = await fresh('17:00:00', '2026-12-11'); // Jumat
  await p.click('#go');
  await p.clock.fastForward('16:00:00');
  await wakeUp(p);
  assert.match(await p.textContent('#dyl'), /^Sabtu, 12 Desember · Akhir Pekan\/Libur$/);
  assert.match(await p.textContent('#fsmt'), /09\.00–10\.00 · Akhir Pekan/);
  assert.equal(await p.isHidden('#bas'), true);
  await p.context().close();
});

await check('pilihan jenis hari dari pengguna tidak ditimpa saat hari berganti', async () => {
  const p = await fresh('17:00:00', '2026-12-07');
  await waktu(p);
  await p.click('#dyd summary');
  await p.click('#day [data-d="L"]');
  await p.clock.fastForward('16:00:00');
  await wakeUp(p);
  assert.equal(await p.textContent('#dyl'), 'Selasa, 8 Desember · Akhir Pekan/Libur');
  await p.context().close();
});

await check('jam formulir mengikuti waktu sampai diubah pengguna', async () => {
  // Dua halaman berjalan bersamaan: yang satu dibiarkan, yang lain jamnya sudah diubah.
  const [p0, p] = await Promise.all([fresh('07:20:00'), fresh('07:20:00')]);
  await jam(p);
  await p.fill('#t1', '18:00');
  await Promise.all([p0.clock.runFor(3600e3), p.clock.runFor(3600e3)]);
  assert.equal(await p0.inputValue('#t1'), '08:20');
  await p0.context().close();
  assert.equal(await p.inputValue('#t1'), '18:00');
  await p.click('#go');
  assert.match(await p.textContent('#fsmt'), /18\.00–19\.00/);
  await p.context().close();
});

await check('hasil basi: ditandai, ditawari pembaruan, dan kartu terbuka dibiarkan', async () => {
  const p = await fresh('07:20:00');
  await p.click('#go');
  await p.locator('#o details.r > summary').first().click();
  await p.clock.runFor(1000);
  await p.clock.fastForward('03:00:00');
  await wakeUp(p);
  const n = await p.locator('#o .r').count();
  assert.equal(await p.locator('#o .r.gone').count(), n);
  assert.match(await p.textContent('#bast'), /Semua KA .* sudah berangkat/);
  await p.click('#basx');
  assert.match(await p.textContent('#fsmt'), /10\.20–11\.20/);
  assert.equal(await p.isHidden('#bas'), true);
  // Tanpa kartu terbuka: diperbarui sendiri saat dilihat lagi.
  await p.clock.fastForward('02:00:00');
  await wakeUp(p);
  assert.match(await p.textContent('#fsmt'), /12\.20–13\.20/);
  await p.context().close();
});

await check('pemilih stasiun menerima singkatan dan salah ketik', async () => {
  const p = await fresh('07:20:00');
  await p.click('#a');
  await p.fill('#pkq', 'mangarai');
  assert.equal(await p.locator('#pkl li[data-c]').first().getAttribute('data-c'), 'MRI');
  assert.match(await p.textContent('#pkl'), /Mungkin Maksud Anda/);
  await p.fill('#pkq', 'jkt kota');
  assert.equal(await p.locator('#pkl li[data-c]').count(), 1);
  await p.fill('#pkq', 'surabaya');
  assert.match(await p.textContent('#pkl'), /tidak ditemukan/);
  await p.click('.pk0 button');
  assert.equal(await p.inputValue('#pkq'), '');
  assert.ok((await p.locator('#pkl li[data-c]').count()) > 80);
  // Tidak ada di lin yang disaring: tunjukkan bahwa stasiunnya ada di lin lain
  await p.click('#pkf [data-f="T"]');
  await p.fill('#pkq', 'bogor');
  assert.match(await p.textContent('#pkl'), /Tidak ada di Lin Tangerang\. Ada di lin lain/);
  assert.equal(await p.locator('#pkl li[data-c]').first().getAttribute('data-c'), 'BOO');
  await p.context().close();
});

await check('rute pindah KA hanya menyuruh pindah ke KA berikutnya', async () => {
  const p = await fresh('17:45:00');
  await p.goto(server.url + '#r=BKS-JAKK');
  await p.reload();
  assert.equal(await p.isVisible('#g'), false, 'KA langsung baru ada pukul 21.09');
  assert.match(
    await p.textContent('#s'),
    /Tidak ada KA langsung pada waktu ini; berikutnya pukul 21\.09/,
  );
  await p.locator('#o details.j > summary').first().click();
  const r = await p.evaluate(() => {
    const legs = [...document.querySelectorAll('#o details.j[open] .leg')];
    const tx = (l, q) => l.querySelector(q + ' .sb')?.textContent ?? '';
    return legs.map((l) => ({
      ka: l.querySelector('.lgh b').textContent,
      naik: tx(l, 'li.o'),
      turun: tx(l, 'li.x'),
    }));
  });
  assert.ok(r.length > 1);
  r.forEach((l, n) => {
    assert.equal(l.naik, '');
    if (r[n + 1]) assert.equal(l.turun, ''); // cukup baris "Pindah KA di …" sesudahnya
  });
  await p.context().close();
});

await check('peta: rangkaian bergerak dan bisa diketuk di luar titik tengahnya', async () => {
  const p = await fresh('07:20:00');
  await p.click('#mn [data-m="vp"]');
  await p.waitForSelector('.mt');
  const shot = () => p.evaluate(() => document.querySelector('.mtc').toDataURL());
  const before = await shot();
  await p.clock.runFor(4000);
  assert.notEqual(await shot(), before);
  // Ketuk melingkar 24 px dari tengah satu rangkaian (sasaran .mt hanya 17 px): harus kena badannya.
  const c = await p.evaluate(() => {
    const m = document.getElementById('mpbox').getBoundingClientRect();
    const mid = (e) => {
      const r = e.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    };
    return [...document.querySelectorAll('.mt')]
      .map(mid)
      .find(([x, y]) => x > m.left + 60 && x < m.right - 60 && y > m.top + 60 && y < m.bottom - 60);
  });
  let hit = '';
  for (let i = 0; i < 12 && !hit; i++) {
    const t = (i * Math.PI) / 6;
    await p.evaluate(
      ([x, y]) => {
        const o = { bubbles: true, clientX: x, clientY: y };
        document.querySelector('#mpbox').dispatchEvent(new MouseEvent('click', o));
      },
      [c[0] + 24 * Math.cos(t), c[1] + 24 * Math.sin(t)],
    );
    hit = await p.textContent('#mpi');
  }
  assert.match(hit, /KA \d{4}/);
  await p.context().close();
});

await check('peta: Ikuti KA menjaga KA di tengah, dan berhenti saat peta digeser', async () => {
  for (const reducedMotion of ['no-preference', 'reduce']) {
    const p = await fresh('07:20:00', undefined, { reducedMotion });
    await p.click('#mn [data-m="vp"]');
    await p.waitForSelector('.mt[data-l="B"]');
    await p.locator('.mt[data-l="B"]').first().dispatchEvent('click');
    const no = await p.getAttribute('.mt.sel', 'data-no');
    await p.click('#mif');
    assert.equal(await p.textContent('#mif'), 'Berhenti Mengikuti');
    // Jarak penanda KA dari tengah ruang di atas kartu rincian
    const off = async () => {
      await p.waitForTimeout(400); // animasi CSS memakai waktu nyata
      return p.evaluate((n) => {
        const r = (s) => document.querySelector(s).getBoundingClientRect();
        const [t, m, c] = [r(`.mt[data-no="${n}"]`), r('#mpbox'), r('#mpi')];
        const dx = t.x + t.width / 2 - m.x - m.width / 2;
        const dy = t.y + t.height / 2 - (m.y + c.y) / 2;
        return Math.hypot(dx, dy);
      }, no);
    };
    for (let i = 0; i < 3; i++) {
      await p.clock.runFor(20000);
      const d = await off();
      assert.ok(d < 25, `${reducedMotion}: KA ${no} ${d} px dari tengah`);
    }
    await p.click('#zo'); // perbesaran pilihan pengguna dipertahankan
    await p.waitForTimeout(400);
    await p.clock.runFor(8000);
    assert.ok((await off()) < 25, 'lepas setelah diperkecil');
    const b = await p.locator('#mpbox').boundingBox();
    await p.mouse.move(b.x + 40, b.y + 40);
    await p.mouse.down();
    await p.mouse.move(b.x + 120, b.y + 100, { steps: 5 });
    await p.mouse.up();
    assert.equal(await p.textContent('#mif'), 'Ikuti KA');
    await p.clock.runFor(5000);
    assert.ok((await off()) > 40, 'peta kembali sendiri');
    await p.context().close();
  }
});

await check('layar awal ringkas: tombol Lihat Jadwal terlihat tanpa menggulir', async () => {
  const p = await fresh('07:20:00', undefined, { viewport: { width: 375, height: 667 } });
  const go = await p.locator('#go').evaluate((e) => {
    e.style.position = 'static'; // letak aslinya, bukan letak menempel
    return e.getBoundingClientRect().bottom;
  });
  assert.ok(go <= (await p.locator('#mn').boundingBox()).y, 'tombol di ' + go);
  assert.equal(await p.isVisible('#g'), false);
  const warna = await p.locator('#go').evaluate((e) => {
    const c = getComputedStyle(e);
    return [c.backgroundColor, c.color];
  });
  assert.notEqual(warna[0], warna[1], 'tulisan tombol utama harus terbaca');
  await p.click('#go');
  await p.waitForSelector('#o > details.r');
  assert.equal(await p.isVisible('#g'), false, 'Bekasi-Manggarai hanya punya KA langsung');
  // Menu Bantuan: bagian dilipat, yang pertama terbuka
  await p.locator('#vc [data-go="vh"]').click();
  assert.equal(await p.locator('.bts').count(), 5);
  assert.equal(await p.locator('.bts[open]').count(), 1);
  await p.context().close();
});

// Ukuran layar (piksel CSS) yang benar-benar terlihat: ponsel kecil sampai laptop, tegak dan mendatar,
// termasuk iPhone 17 dengan bilah alamat Chrome (402 × 690).
const LAYAR = [
  [320, 568],
  [344, 882],
  [360, 640],
  [375, 667],
  [390, 664],
  [393, 852],
  [402, 690],
  [402, 874],
  [412, 915],
  [440, 956],
  [568, 320],
  [667, 375],
  [874, 402],
  [956, 440],
  [600, 960],
  [768, 1024],
  [1024, 768],
  [1024, 1366],
  [1280, 720],
  [1920, 1080],
];
const layar = async ([width, height]) => {
  const touch = width < 1100;
  const nama = `${width}x${height}`;
  const c = await browser.newContext({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
  });
  await fakeTiles(c);
  const p = await c.newPage();
  await p.clock.install({ time: at('07:20:00', '2026-12-28') }); // ada spanduk pengumuman
  await p.goto(server.url);
  await p.waitForSelector('main:not(.booting)');
  const lebar = async (di) =>
    assert.deepEqual(
      await p.evaluate(() => {
        const W = document.documentElement.clientWidth;
        const luar = [...document.querySelectorAll('button, summary, h2, h3, p, b, small, input')]
          .filter((e) => e.checkVisibility() && !e.closest('.sr, .hj, #mpf, .leaflet-container'))
          .filter((e) => {
            const r = e.getBoundingClientRect();
            return r.width && (r.right > W + 1 || r.left < -1);
          })
          .map((e) => (e.id || e.className || e.textContent).toString().slice(0, 30));
        return document.documentElement.scrollWidth > W ? ['halaman melebar', ...luar] : luar;
      }),
      [],
      `${nama} ${di}`,
    );
  // Judul, tombol tutup, kolom cari, dan daftar harus utuh di dalam bagian layar yang terlihat.
  const pemilih = (di, atas, tinggi) =>
    p.evaluate(
      ([di, atas, tinggi]) => {
        const kotak = (id) => document.getElementById(id).getBoundingClientRect();
        for (const id of ['pkt', 'pkx', 'pkq']) {
          const r = kotak(id);
          if (
            r.top < atas - 1 ||
            r.bottom > atas + tinggi + 1 ||
            r.left < 0 ||
            r.right > innerWidth + 1
          )
            throw new Error(`${di}: #${id} terpotong ${JSON.stringify(r)}`);
        }
        const d = kotak('pks');
        if (d.bottom > atas + tinggi + 1 || d.height < 90)
          throw new Error(`${di}: daftar terpotong ${JSON.stringify(d)}`);
        const s = document.getElementById('pks');
        s.scrollTop = 1e6;
        const akhir = [...document.querySelectorAll('#pkl li')].at(-1).getBoundingClientRect();
        if (akhir.bottom > d.bottom + 1)
          throw new Error(`${di}: stasiun terakhir tidak terjangkau`);
        s.scrollTop = 0;
      },
      [`${nama} ${di}`, atas, tinggi],
    );
  await lebar('awal');
  for (const btn of ['#a', '#b']) {
    await p.click(btn);
    // tunggu gerakan membuka selesai
    await p.evaluate(() =>
      Promise.all(
        document
          .getElementById('pkb')
          .getAnimations()
          .map((x) => x.finished),
      ),
    );
    await p.waitForTimeout(60);
    await lebar('pemilih');
    await pemilih('pemilih', 0, height);
    // di layar sentuh papan ketik tidak langsung menutupi daftar
    const fokus = await p.evaluate(() => document.activeElement.id);
    assert.equal(fokus, touch ? 'pkb' : 'pkq', nama);
    if (touch) {
      // papan ketik terbuka: iPhone mengecilkan dan menggeser bagian yang terlihat
      const lihat = Math.max(200, Math.round(height * 0.55));
      await p.focus('#pkq');
      const ubah = (h, y) =>
        p.evaluate(
          ([h, y]) => {
            Object.defineProperty(visualViewport, 'height', { value: h, configurable: true });
            Object.defineProperty(visualViewport, 'offsetTop', { value: y, configurable: true });
            visualViewport.dispatchEvent(new Event('resize'));
          },
          [h, y],
        );
      await ubah(lihat, 60);
      await pemilih('papan ketik', 60, lihat);
      // tertutup lagi, tetapi iOS masih melaporkan geseran lama
      await ubah(height, 60);
      await pemilih('papan ketik ditutup', 0, height);
    }
    await p.click('#pkx');
    assert.equal(await p.evaluate(() => scrollY), 0, nama);
  }
  await p.click('#go');
  await p.locator('#o details.r > summary').first().click();
  await lebar('hasil');
  for (const m of ['vs', 'vp', 'vl']) {
    const t = p.locator(`#mn [data-m="${m}"]`);
    if (!(await t.isVisible())) continue; // peta selalu tampil di layar lebar
    await t.click();
    await p.waitForTimeout(250);
    if (m == 'vl') await p.click('#lns details.lnc > summary');
    await lebar(m);
  }
  await p.click('#mn [data-m="vc"]');
  await p.click('#nban .nbn');
  await p.waitForTimeout(250);
  await lebar('pemberitahuan');
  await c.close();
};
await check('semua ukuran layar: pemilih stasiun utuh dan tidak ada yang terpotong', async () => {
  for (let i = 0; i < LAYAR.length; i += 5) await Promise.all(LAYAR.slice(i, i + 5).map(layar));
});

await check('muat ulang tetap di menu yang sama; Kembali tetap berurutan', async () => {
  const p = await fresh('07:20:00');
  await p.click('#mn [data-m="vs"]');
  await p.reload();
  await p.waitForSelector('main:not(.booting)');
  assert.equal(await p.isVisible('#vs'), true);
  await p.goBack();
  assert.equal(await p.isVisible('#vc'), true);
  await p.context().close();
});

await check('pindah menu: sorotan bergeser dan isi berganti halus, tanpa sisa', async () => {
  const p = await fresh('07:20:00');
  const seen = await p.evaluate(() => {
    document.querySelector('#mn [data-m="vl"]').click();
    const q = (s) => document.querySelector(s);
    return [q('#vc').className, q('#vl').className, q('#vc').hidden, q('#vl').hidden];
  });
  assert.deepEqual(seen, ['keluar', 'masuk', true, false]);
  await p.waitForFunction(() => !document.querySelector('.masuk, .keluar'));
  assert.equal(await p.isVisible('#vc'), false);
  await p.waitForTimeout(400);
  const gap = await p.evaluate(() => {
    const m = document.querySelector('#mn');
    const b = m.querySelector('.on').getBoundingClientRect();
    const s = getComputedStyle(m, '::before');
    const x = m.getBoundingClientRect().left + 5 + new DOMMatrix(s.transform).m41;
    return Math.abs(x - b.left);
  });
  assert.ok(gap < 2, 'sorotan meleset ' + gap);
  // Diketuk beruntun: hanya menu terakhir yang tersisa
  await p.evaluate(() =>
    ['vs', 'vp', 'vc', 'vs'].forEach((m) => document.querySelector(`#mn [data-m="${m}"]`).click()),
  );
  await p.waitForFunction(() => !document.querySelector('.masuk, .keluar'));
  const open = await p.$$eval('main > section', (l) =>
    l.filter((e) => e.offsetWidth).map((e) => e.id),
  );
  assert.deepEqual(open, ['vs']);
  // "Kurangi gerakan" di setelan ponsel dihormati
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.click('#mn [data-m="vc"]');
  assert.equal(await p.locator('.masuk, .keluar').count(), 0);
  await p.context().close();
});

await check('ponsel mendatar: ruang isi cukup dan tombol tidak menempel', async () => {
  const p = await fresh('07:20:00', undefined, { viewport: { width: 740, height: 360 } });
  const r = await p.evaluate(() => {
    const q = (s) => document.querySelector(s).getBoundingClientRect();
    return {
      isi: innerHeight - q('.hd').bottom,
      samping: q('main').left + 16 - q('#mn').right, // menu di sisi kiri, tidak menutupi isi
      menu: [q('#mn').top, innerHeight - q('#mn').bottom],
      go: getComputedStyle(document.getElementById('go')).position,
    };
  });
  assert.ok(r.isi >= 300, 'ruang isi ' + r.isi);
  assert.ok(r.samping >= 8, 'jarak menu ' + r.samping);
  assert.ok(Math.min(...r.menu) >= 0, 'menu terpotong ' + r.menu);
  assert.equal(r.go, 'static');
  await p.context().close();
});

await check(
  'larut malam: menawarkan KA pertama pagi berikutnya, termasuk rute pindah KA',
  async () => {
    const p = await fresh('00:30:00', '2026-12-29');
    await p.goto(server.url + '#r=BKS-JAKK');
    await p.reload();
    await p.waitForSelector('main:not(.booting)');
    assert.match(
      await p.textContent('#s'),
      /KA terakhir sudah berangkat pukul 23\.47\. KA pertama Selasa, 29 Desember berangkat pukul 04\.25/,
    );
    assert.equal(
      await p.locator('.nila button').count(),
      1,
      'KA terakhir sudah tidak bisa dinaiki',
    );
    await p.click('.nila [data-at]');
    assert.match(await p.locator('#o .kjt').first().textContent(), /04\.25/);
    assert.match(await p.textContent('#fsmt'), /Hari Ini, 29 Desember · 04\.25–05\.25/);
    assert.equal((await p.locator('#o .cd').allTextContents()).join(''), '', 'tanpa hitung mundur');
    await p.context().close();
  },
);

await check('tidak memutar lewat Pasar Senen; hitung mundur menyebut waktu berangkat', async () => {
  const p = await fresh('09:39:00');
  for (const r of ['CKR-THB', 'THB-CKR', 'BKS-SUD', 'MRI-KPB']) {
    await p.goto(server.url + '#r=' + r);
    await p.reload();
    await p.waitForSelector('main:not(.booting)');
    const t = await p.locator('#o > details.r').allTextContents();
    assert.ok(t.length >= 2 && !/Pasar Senen/.test(t.join()), r + ' ' + t.length);
    const jam = await p.locator('#o .cd').evaluateAll((e) => e.map((x) => +x.dataset.x));
    assert.deepEqual(
      jam,
      [...jam].sort((x, y) => x - y),
      r,
    );
    // Rute pindah KA yang lebih cepat ikut tampil di "Semua Rute"
    if (r == 'CKR-THB') {
      const c = p.locator('#o > details.r').first();
      assert.match(await c.textContent(), /09\.42[\s\S]*Bekasi[\s\S]*1 kali pindah/);
      // Rata kiri dengan waktu berangkat: di atasnya pada kartu utama, di bawahnya pada kartu lain
      for (const [k, utama] of [
        [c, true],
        [p.locator('#o > details.r').nth(1), false],
      ]) {
        const jb = await k.locator('.kjt').first().boundingBox();
        const hm = await k.locator('.cdn').boundingBox();
        const [atas, bawah] = utama ? [hm, jb] : [jb, hm];
        assert.ok(
          Math.abs(jb.x - hm.x) < 2 && bawah.y >= atas.y + atas.height - 2,
          'letak hitung mundur',
        );
      }
      assert.match(await c.locator('.cdn').textContent(), /Berangkat 3 menit lagi$/);
    }
  }
  await p.context().close();
  // Kebalikannya: dari cabang Pasar Senen ke arah Bekasi tidak lewat Manggarai. Berganti-ganti rute
  // di halaman yang sama, supaya jaringan kedua aturan tidak tertukar.
  const s = await fresh('17:28:00');
  for (const [r, via] of [
    ['BKS-THB', 'Pasar Senen'],
    ['KMO-BKS', 'Manggarai'],
    ['PSE-CKR', 'Manggarai'],
    ['CKR-THB', 'Pasar Senen'],
  ]) {
    await s.evaluate((x) => (location.hash = '#r=' + x), r);
    await s.reload();
    await s.waitForSelector('#o > details.r');
    const t = (await s.locator('#o > details.r').allTextContents()).join();
    assert.ok(!t.includes(via), r + ' lewat ' + via);
    if (r == 'PSE-CKR') assert.match(t, /Kemayoran/);
  }
  await s.context().close();
  // Larut malam, sesudah pilihan lain habis, KA yang memutar ditampilkan beserta keterangannya.
  const m = await fresh('22:35:00');
  for (const [r, isi] of [
    ['KMO-BKS', /22\.48[\s\S]*23\.55[\s\S]*KA Terakhir/],
    ['KMO-CKR', /22\.48[\s\S]*00\.42[\s\S]*Kampung Bandan/],
    ['PSE-BKS', /22\.44[\s\S]*23\.55/],
  ]) {
    await m.evaluate((x) => (location.hash = '#r=' + x), r);
    await m.reload();
    await m.waitForSelector('#o > details.r');
    assert.equal(await m.locator('#o > details.r').count(), 1, r);
    const t = await m.textContent('#o > details.r > summary');
    assert.match(t, isi);
    assert.match(t, /Memutar lewat Manggarai: pilihan terakhir/);
  }
  await m.context().close();
  const k = await fresh('22:40:00');
  await k.goto(server.url + '#r=MRI-KPB');
  await k.reload();
  await k.waitForSelector('#o > details.r');
  assert.deepEqual(await k.locator('#o .lsw').allTextContents(), ['Memutar lewat Pasar Senen']);
  await k.clock.setFixedTime(at('23:10:00', '2026-12-28'));
  await k.reload();
  await k.waitForSelector('#o > details.r');
  const akhir = await k.textContent('#o > details.r > summary');
  assert.match(akhir, /23\.52[\s\S]*00\.35[\s\S]*Memutar lewat Pasar Senen: pilihan terakhir/);
  await k.context().close();
  // KA langsung dan rute pindah KA bercampur, urut jam berangkat
  const q = await fresh('13:57:00');
  await q.goto(server.url + '#r=CKR-THB');
  await q.reload();
  await q.waitForSelector('main:not(.booting)');
  assert.deepEqual(await q.locator('#o .kjt:first-child').allTextContents(), [
    'Berangkat 14.00',
    'Berangkat 14.28',
  ]);
  assert.equal(await q.locator('#o > details.r.j').count(), 1);
  await q.context().close();
});

await check('tanggal lain: KLB besok bisa dicari; papan dan peta tetap hari ini', async () => {
  const p = await fresh('17:10:00', '2026-12-28');
  await p.goto(server.url + '#r=DP-JAKK');
  await p.reload();
  await p.waitForSelector('main:not(.booting)');
  await openForm(p);
  await waktu(p);
  await p.click('#dyd > summary');
  await p.click('#dts [data-t="b"]');
  assert.equal(await p.isVisible('#t1'), true, 'beralih ke Pilih Jam');
  await p.fill('#t1', '23:20');
  await p.click('#go');
  assert.equal(await p.locator('#o .r[data-no^="D1/"]').count(), 2);
  assert.match(await p.textContent('#fsmt'), /Besok, 29 Desember · 23\.20–00\.20/);
  // Libur nasional dari kolom tanggal
  await openForm(p);
  await waktu(p);
  await p.click('#dts [data-t="l"]');
  await p.fill('#dt', '2027-01-01');
  assert.match(await p.textContent('#dyl'), /Jumat, 1 Januari · Akhir Pekan\/Libur/);
  assert.match(await p.textContent('#dayn'), /libur nasional Tahun Baru 2027/);
  await p.click('#mn [data-m="vs"]');
  assert.match(await p.textContent('#pbd'), /\d+ menit lagi/);
  assert.equal(await p.getAttribute('#ps', 'data-c'), 'DP', 'mengikuti asal pencarian');
  await p.click('#pm [data-pm="L"]');
  await p.waitForSelector('#pp .tr');
  assert.match(await p.textContent('#pn'), /^Jumat, 1 Januari/);
  assert.equal(await p.locator('#pp .tr.gone, #pp .tr.nxt').count(), 0);
  await p.click('#pnr');
  assert.match(await p.textContent('#pn'), /hari kerja/);
  assert.equal(await p.locator('#pp .tr.nxt').count(), 1);
  // "Sekarang" kembali ke hari ini
  await p.click('#mn [data-m="vc"]');
  await openForm(p);
  await p.click('#dts [data-t="b"]');
  await waktu(p);
  await p.click('#tmk [data-k="n"]');
  assert.match(await p.textContent('#dyl'), /^Senin, 28 Desember/);
  await p.context().close();
});

await check('Per Stasiun: KA bisa dibuka dan tetap terbuka saat papan diperbarui', async () => {
  const p = await fresh('17:10:00', '2026-12-28');
  await p.click('#mn [data-m="vs"]');
  const row = p.locator('#pbd .fbr').nth(2);
  const no = await row.getAttribute('data-no');
  await row.locator('summary').click();
  await row.locator('ol.d').waitFor();
  assert.ok((await row.locator('ol.d li').count()) > 3);
  await p.clock.runFor(70_000);
  const same = p.locator(`#pbd .fbr[data-no="${no}"]`);
  assert.ok((await same.locator('ol.d li').count()) > 3);
  assert.equal(
    await p.evaluate(() => document.activeElement.closest('details')?.dataset.no),
    no,
    'fokus tidak hilang',
  );
  await same.locator('summary').click();
  assert.equal(await p.locator('#pbd .fbr[open]').count(), 0);
  await p.context().close();
});

await check(
  'pengumuman acara: jam KA per lin; satu baris yang meredup setelah dibaca',
  async () => {
    const p = await fresh('17:10:00', '2026-12-29');
    // Berapa pun jumlahnya, cukup satu baris: judul singkat digabung, jumlah yang baru di lencana.
    const row = p.locator('#nban .nbn');
    assert.equal(await row.count(), 1);
    assert.match(await row.locator('b').textContent(), /^Acara Malam, Tarif Khusus, /);
    assert.equal(await row.locator('i').textContent(), '3');
    assert.ok((await row.boundingBox()).height <= 48);
    await row.click();
    assert.match(
      await p.locator('#nls .nt.tm-tahunbaru .nwh').textContent(),
      /^31 Desember 2026 dan 1 Januari 2027$/,
    );
    assert.equal(await p.locator('#nls .ntl').count(), 4);
    assert.equal(await p.locator('#nls .ntj b').count(), 13);
    assert.match(await p.textContent('#nls .nwh'), /Malam 26, 27, dan 29 Desember 2026/);
    assert.match(await p.textContent('#nls .ntl'), /Depok → Jakarta Kota23\.2723\.50/);
    assert.equal(await p.locator('#nls .ntu li').count(), 3);
    await p.click('#mn [data-m="vc"]');
    assert.equal(await p.locator('#nban .nbn.lama').count(), 1);
    assert.equal(await row.locator('i').count(), 0, 'lencana hilang setelah dibaca');
    await p.context().close();
  },
);

await check('Lin Merak: pindah di Rangkasbitung, dan keretanya bergerak di peta', async () => {
  const p = await fresh('05:30:00', '2026-12-28');
  await p.goto(server.url + '#r=BKS-MER');
  await p.waitForSelector('#o details.r');
  const o = await p.textContent('#o');
  assert.match(o, /Tanah Abang.*Rangkasbitung.*12\.15/);
  await p.locator('#o details.r > summary').first().click();
  assert.match(await p.textContent('#o'), /Pindah KA di Rangkasbitung/);
  await p.clock.setFixedTime(at('07:10:30', '2026-12-28'));
  await p.click('#mn [data-m="vp"]');
  await p.waitForSelector('.mt');
  await p.locator('#mpf [data-l="L"]').click();
  await p.waitForTimeout(600);
  const m = p.locator('.mt[data-no="358"]');
  const a = await m.boundingBox();
  const box = await p.locator('#mpbox').boundingBox();
  assert.ok(a.x > box.x && a.x < box.x + box.width, 'peta tidak bergeser ke Lin Merak');
  await p.clock.setFixedTime(at('07:16:30', '2026-12-28'));
  await p.waitForTimeout(100);
  await p.clock.runFor(2000);
  await p.waitForTimeout(400);
  const b = await m.boundingBox();
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 3, 'kereta Lin Merak tidak bergerak');
  await p.context().close();
});

await check('Lin Walahar: pindah di Cikarang, KA Jatiluhur, dan kereta di peta', async () => {
  const p = await fresh('05:00:00', '2026-12-28');
  await p.goto(server.url + '#r=BKS-PWK');
  await p.waitForSelector('#o details.r');
  await p.locator('#o details.r > summary').first().click();
  assert.match(await p.textContent('#o'), /Pindah KA di Cikarang/);
  await p.clock.setFixedTime(at('15:10:00', '2026-12-28'));
  await p.goto(server.url + '#r=CKR-CKP');
  await p.reload();
  await p.waitForSelector('#o details.r[data-no="382"]');
  assert.match(await p.textContent('#o details.r[data-no="382"]'), /Commuter Line Jatiluhur/);
  await p.clock.setFixedTime(at('15:55:00', '2026-12-28'));
  await p.click('#mn [data-m="vp"]');
  await p.waitForSelector('.mt');
  await p.locator('#mpf [data-l="W"]').click();
  await p.waitForTimeout(600);
  const m = await p.locator('.mt[data-no="382"]').boundingBox();
  const box = await p.locator('#mpbox').boundingBox();
  assert.ok(m.x > box.x && m.x < box.x + box.width, 'peta tidak bergeser ke Lin Walahar');
  await p.context().close();
});

await check(
  'tunggu lama: kartu menyebut berangkat paling lambat dan bisa langsung dibuka',
  async () => {
    const p = await fresh('12:59:00', '2026-12-28');
    await p.goto(server.url + '#r=BKS-PWK');
    await p.waitForSelector('#o details.j');
    assert.ok((await p.locator('#o details.j').count()) > 1);
    assert.equal(await p.locator('#o .sar', { hasText: '18.20' }).count(), 1, 'cukup sekali');
    assert.match(await p.innerText('#o .sar'), /18\.20 \(KA terakhir\)/);
    assert.equal(await p.locator('#o details.j .hidn').count(), 0);
    assert.doesNotMatch(await p.textContent('#o'), /tersingkat/);
    await p.click('#o .sar');
    await p.locator('#o details.j .kjt', { hasText: '18.20' }).first().waitFor();
    assert.doesNotMatch(await p.locator('#o details.j').first().textContent(), /Bisa berangkat/);
    await p.context().close();
  },
);

await check(
  'Lin Bandara: ditemukan dengan sebutan umum, ditawarkan untuk bandara atau bila satu-satunya KA langsung',
  async () => {
    const p = await fresh('13:30:00', '2026-12-28');
    await p.click('#b');
    await p.fill('#pkq', 'soetta');
    await p.locator('#pkl [data-c="BST"]').click();
    await p.click('#go');
    await p.waitForSelector('#o details.r');
    assert.match(await p.textContent('#s'), /Tidak ada KA langsung/);
    assert.doesNotMatch(await p.textContent('body'), /Rp ?\d|[Pp]erkiraan tarif/);
    await p.goto(server.url + '#r=MRI-DU');
    await p.waitForSelector('#o details.r');
    assert.doesNotMatch(await p.textContent('#o'), /KA 8\d\d\/8\d\d/);
    // Sudirman Baru-Bogor: KA Bandara satu-satunya yang langsung, tampil bersama rute KRL
    await p.clock.setFixedTime(at('18:34:00', '2026-12-28'));
    await p.goto(server.url + '#r=SUDB-BOO');
    await p.reload();
    await p.waitForSelector('#o > details.r');
    const ka = p.locator('#o > details.r', { hasText: 'KA 899/900' });
    assert.match(await ka.textContent(), /18\.38[\s\S]*19\.46[\s\S]*Memakai tiket KA Bandara/);
    assert.ok((await p.locator('#o > details.j').count()) > 1, 'rute KRL tetap tampil');
    assert.equal(await p.locator('#o .kb', { hasText: 'KA Terakhir' }).count(), 0);
    await p.click('#g [data-v="1"]');
    assert.equal(await p.locator('#o > details.r').count(), 1);
    // Pindah ke rute tanpa pilihan: saringan hilang dan kembali ke semua rute
    for (const x of ['BKS-BOO', 'MRI-BOO']) {
      await p.goto(server.url + '#r=' + x);
      await p.reload();
      await p.waitForSelector('#o > details.r');
      assert.equal(await p.isVisible('#g'), false, x);
    }
    await p.context().close();
  },
);

await check('layar awal: KA berikutnya tampil tanpa menekan Lihat Jadwal', async () => {
  const p = await fresh('17:40:00', '2026-12-28');
  const aw = p.locator('#aw .r');
  assert.equal(await aw.count(), 3);
  assert.match(await aw.first().textContent(), /17\.47.*18\.16.*Berangkat 7 menit lagi.*KA 5575/);
  // Mengikuti pilihan stasiun, dan hilang bila waktunya bukan sekarang
  await p.click('#b');
  await p.locator('#pkl [data-c="JAKK"]').click();
  assert.match(await aw.first().textContent(), /18\.44.*Manggarai.*Tunggu 5 menit/);
  await waktu(p);
  await p.click('#tmk [data-k="d"]');
  assert.equal(await p.isVisible('#aw'), false);
  await waktu(p);
  await p.click('#tmk [data-k="n"]');
  // Ketuk: semua hasil, dengan KA pertama yang sama
  await aw.first().click();
  assert.equal(await p.isVisible('#aw'), false);
  assert.match(await p.locator('#o > details.r').first().textContent(), /17\.47.*18\.44/);
  await p.click('#fsm');
  assert.equal(await p.isVisible('#aw'), false, 'hasil sudah tampil di bawah formulir');
  await p.context().close();
  // Sama dengan hasil pencarian untuk rute memutar, KA Bandara, dan larut malam; kosong bila tidak ada
  for (const [t, a, b, n] of [
    ['18:34:00', 'SUDB', 'BOO', 3],
    ['09:39:00', 'CKR', 'THB', 2],
    ['23:10:00', 'MRI', 'KPB', 1],
    ['01:30:00', 'BKS', 'MRI', 0],
  ]) {
    const q = await fresh(t, '2026-12-28');
    await q.evaluate((r) => localStorage.setItem('jkrl_last', JSON.stringify(r)), { a, b });
    await q.reload();
    await q.waitForSelector('main:not(.booting)');
    const awal = await q.locator('#aw .kjt').allTextContents();
    assert.equal(awal.length, n * 2, a + b);
    if (!n) {
      assert.match(await q.textContent('#aw'), /KA pertama Senin, 28 Desember .* 04\.25/);
      await q.locator('#aw button', { hasText: 'KA Pertama 04.25' }).click();
      assert.match(await q.textContent('#fsmt'), /Hari Ini, 28 Desember · 04\.25–05\.25/);
      assert.match(await q.locator('#o .kjt').first().textContent(), /04\.25/);
    } else {
      await q.click('#go');
      const hasil = await q.locator('#o > .r:not(.hid) .kjt').allTextContents();
      assert.deepEqual(awal, hasil.slice(0, n * 2), a + b);
    }
    await q.context().close();
  }
});

await check('stasiun terdekat, dan kembali ke semua lin dari saringan', async () => {
  const lokasi = { latitude: -6.195, longitude: 106.823 };
  const p = await fresh('07:20:00', undefined, {
    permissions: ['geolocation'],
    geolocation: lokasi,
  });
  await p.click('#a');
  assert.equal(await p.locator('#pkf button').count(), 8);
  await p.click('#pkf [data-f="T"]');
  assert.equal(await p.locator('#pkl li[data-c]').count(), 11);
  await p.click('#pku');
  assert.ok((await p.locator('#pkl li[data-c]').count()) > 80);
  assert.equal(await p.isVisible('#pku'), false);
  await p.click('#pkn');
  const dekat = p.locator('#pkl li[data-c]').first();
  await p.locator('#pkl .gh', { hasText: 'Stasiun Terdekat' }).waitFor();
  assert.match(await dekat.textContent(), /Sudirman.* · 800 m/);
  await dekat.click();
  assert.match(await p.getAttribute('#a', 'data-c'), /^SUDB?$/);
  await p.click('#mn [data-m="vp"]');
  await p.waitForSelector('.mt');
  await p.click('#mpf [data-l="T"]');
  await p.click('#mpa');
  assert.equal(await p.isVisible('#mpa'), false);
  assert.doesNotMatch(await p.textContent('#mpc'), / di Lin/);
  await p.context().close();
  const q = await fresh('07:20:00');
  await q.click('#a');
  await q.click('#pkn');
  await q.locator('#pkm', { hasText: 'Izin lokasi ditolak' }).waitFor();
  await q.context().close();
});

await check('dini hari: waktu pagi berarti hari ini, bukan hari operasi semalam', async () => {
  const cari = async (tgl, k, jamnya) => {
    const p = await fresh('00:30:00', tgl);
    await p.evaluate(() => localStorage.setItem('jkrl_last', '{"a":"BOO","b":"JAKK"}'));
    await p.reload();
    await p.waitForSelector('main:not(.booting)');
    await waktu(p);
    await p.click(`#tmk [data-k="${k}"]`);
    await p.fill(k == 'a' ? '#t3' : '#t1', jamnya);
    await p.click('#go');
    await p.waitForSelector('#o > .r');
    return p;
  };
  // Minggu malam ke Senin: jadwal hari kerja, termasuk KA yang tidak ada pada hari Minggu
  const p = await cari('2026-12-28', 'd', '06:00');
  assert.match(await p.textContent('#fsmt'), /Hari Ini, 28 Desember · 06\.00–07\.00/);
  assert.match(await p.textContent('#o'), /06\.11/);
  // Waktu diubah kembali ke sesudah tengah malam: hari operasi semalam
  await p.click('#fsm');
  await waktu(p);
  assert.match(await p.textContent('#dyl'), /Senin, 28 Desember · Hari Kerja/);
  await p.fill('#t1', '00:40');
  assert.match(await p.textContent('#dyl'), /Minggu, 27 Desember · Akhir Pekan/);
  // "Malam Ini" bersama waktu pagi tidak masuk akal: kembali ke Sekarang
  await p.fill('#t1', '06:00');
  await waktu(p);
  await p.click('#dyd > summary');
  await p.click('#dts [data-t="h"]');
  assert.equal(await p.getAttribute('#tmk [data-k="n"]', 'aria-pressed'), 'true');
  assert.match(await p.textContent('#dyl'), /Minggu, 27 Desember/);
  await p.context().close();
  // Jumat malam ke Sabtu: KA hari kerja tidak ditawarkan
  const q = await cari('2026-12-19', 'd', '06:00');
  assert.match(await q.textContent('#fsmt'), /Hari Ini, 19 Desember/);
  assert.doesNotMatch(await q.textContent('#o'), /06\.11/);
  await q.context().close();
  const r = await cari('2026-12-28', 'a', '07:30');
  assert.match(await r.textContent('#fsmt'), /Hari Ini, 28 Desember · Tiba paling lambat/);
  await r.context().close();
});

await check('waktu yang sudah lewat: ditandai, dan besok bisa dibuka sekali ketuk', async () => {
  const p = await fresh('17:40:00', '2026-12-28');
  await jam(p);
  await p.fill('#t1', '06:00');
  await p.click('#go');
  assert.match(await p.textContent('#fsmt'), /Hari Ini, 28 Desember · 06\.00–07\.00/);
  assert.equal(await p.locator('#o .r:not(.gone)').count(), 0);
  await p.click('#basb');
  assert.match(await p.textContent('#fsmt'), /Besok, 29 Desember · 06\.00–07\.00/);
  assert.equal(await p.locator('#o .r.gone').count(), 0);
  assert.equal(await p.isHidden('#bas'), true);
  await p.context().close();
});

await check('saringan Langsung/Pindah KA hanya bila keduanya ada pada waktu itu', async () => {
  const p = await fresh('20:40:00', '2026-12-28');
  await p.goto(server.url + '#r=BKS-JAKK');
  await p.reload();
  await p.waitForSelector('#o > .r');
  assert.equal(await p.isVisible('#g'), true);
  for (const v of ['1', '2']) {
    await p.click(`#g [data-v="${v}"]`);
    assert.ok(await p.locator('#o > .r').count(), 'tab ' + v + ' tidak boleh kosong');
  }
  await p.context().close();
});

await check('nama lin bisa ditampilkan; kode lin terbaca; menu tidak berubah tinggi', async () => {
  const p = await fresh('07:20:00', undefined, { viewport: { width: 320, height: 568 } });
  // Ikon lin tidak menimpa tulisan "Tujuan"
  const [t, i] = await p.evaluate(() =>
    ['#b small', '#b .ics'].map((s) => {
      const g = document.createRange();
      g.selectNodeContents(document.querySelector(s));
      return g.getBoundingClientRect().toJSON();
    }),
  );
  assert.ok(i.left >= t.right || i.top >= t.bottom, 'ikon menimpa label');
  await p.click('#a');
  assert.equal(await p.locator('#pkf .nl:visible').count(), 0);
  await p.click('#pkd');
  assert.equal(await p.locator('#pkf .nl:visible').count(), 8);
  const f = await p.locator('#pkf').boundingBox();
  assert.ok(f.y >= (await p.locator('#pkq').boundingBox()).y + 40, 'baris lin tetap terlihat');
  await p.click('#pkf [data-f="L"]');
  assert.equal(await p.locator('#pkf .nl:visible').count(), 0);
  await p.click('#pkx');
  await p.click('#mn [data-m="vp"]');
  await p.waitForSelector('.mt');
  await p.click('#mpn');
  assert.match(await p.locator('#mpf [data-l="W"]').innerText(), /LW\s*Walahar/);
  const kecil = await p.evaluate(() =>
    [...document.querySelectorAll('.ic, #mn span')]
      .filter((e) => e.checkVisibility() && parseFloat(getComputedStyle(e).fontSize) < 12)
      .map((e) => e.textContent),
  );
  assert.deepEqual(kecil, []);
  await p.context().close();
  const w = await fresh('07:20:00', undefined, { viewport: { width: 1366, height: 768 } });
  for (const m of ['vs', 'vl', 'vc']) {
    await w.click(`#mn [data-m="${m}"]`);
    const h = await w
      .locator('#mn button:visible')
      .evaluateAll((l) => l.map((e) => Math.round(e.offsetHeight)));
    assert.equal(new Set(h).size, 1, m + ' ' + h);
  }
  await w.context().close();
});

await check('KA terakhir untuk rute ini disebut di bawah hasil dan bisa dibuka', async () => {
  const p = await fresh('17:40:00', '2026-12-28');
  await p.click('#go');
  assert.match(
    await p.innerText('.akhir'),
    /^KA terakhir berangkat pukul 00\.17, tiba pukul 00\.45$/,
  );
  await p.click('.akhir');
  assert.match(await p.textContent('#fsmt'), /00\.17–01\.17/);
  assert.match(await p.textContent('#o .kb'), /^KA Terakhir$/);
  assert.equal(await p.locator('.akhir').count(), 0, 'sudah ada di daftar');
  // KA langsung terakhir, sedangkan dengan pindah KA masih bisa berangkat lebih malam
  await p.goto(server.url + '#r=PI-MRI');
  await p.reload();
  await p.waitForSelector('#o > .r');
  await openForm(p);
  await jam(p);
  await p.fill('#t1', '20:40');
  await p.click('#go');
  assert.match(await p.innerText('.akhir'), /^KA terakhir \(pindah KA\) berangkat pukul 22\.46/);
  assert.match(await p.textContent('#o .kb.lo'), /^Langsung Terakhir$/);
  await p.click('#g [data-v="1"]');
  assert.equal(await p.locator('.akhir').count(), 0);
  await p.context().close();
});

await check('layar awal: kepala menurut waktu, kartu utama, dan satu baris kabar', async () => {
  // [waktu, tanggal, langit, kabar]
  for (const [t, d, langit, kabar] of [
    ['05:20:00', '2026-12-29', 'fajar', null],
    ['13:05:00', '2026-12-31', 'siang', /^Besok libur nasional Tahun Baru 2027, /],
    ['17:20:00', '2027-01-03', 'senja', /^Besok hari kerja, /],
    ['20:40:00', '2026-12-29', 'malam', /^KA terakhir .*berangkat pukul \d\d\.\d\d/],
  ]) {
    const p = await fresh(t, d);
    await p.waitForSelector('#aw .uta');
    assert.equal(await p.getAttribute('html', 'data-langit'), langit);
    assert.equal(await p.textContent('.hi small'), 'Teman perjalanan Anda');
    assert.equal(
      await p.getAttribute('meta[name="theme-color"]', 'content'),
      await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--hd1')),
    );
    const k = p.locator('#aw .hidn');
    assert.equal(await k.count(), kabar ? 1 : 0, t);
    if (kabar) assert.match(await k.locator('span').textContent(), kabar);
    // Di kartu utama jam KA paling besar, sisa waktunya di atasnya; KA sesudahnya lebih ringkas
    const [sisa, jam, utama, baris] = await p.evaluate(() => {
      const q = (x) => document.querySelector(x);
      const px = (x) => parseFloat(getComputedStyle(q(x)).fontSize);
      return [
        px('#aw .uta .cdn'),
        px('#aw .uta .kjt'),
        q('#aw .uta').offsetHeight,
        q('#aw .rks .r').offsetHeight,
      ];
    });
    assert.ok(sisa < jam && sisa >= 16 && utama > baris * 1.5, [sisa, jam, utama, baris].join());
    await p.context().close();
  }
});

await check(
  'hasil: KA terdekat menjadi kartu utama; menu yang aktif membuka formulir',
  async () => {
    const p = await fresh('17:40:00', '2026-12-08');
    await p.click('#go');
    await p.waitForSelector('#o .cdn.on');
    const utama = p.locator('#o .r:has(> summary .cdn.on)');
    assert.equal(await utama.count(), 1);
    const px = (s) => p.$eval(s, (e) => parseFloat(getComputedStyle(e).fontSize));
    assert.ok((await px('#o .cdn.on')) < (await px('#o .kjt')));
    // Terbuka: posisi KA cukup sekali, dan semua huruf ada di dalam skala
    await utama.locator('> summary').click();
    await p.waitForSelector('#o .r[open] .jm');
    // Jam, nama stasiun, dan label Naik/Turun satu baris, walau di bawah namanya ada lin terhubung
    const miring = await p.$$eval('#o .r[open] li.e', (l) =>
      l.map((e) => {
        const tengah = (x) => {
          const q = document.createRange();
          q.selectNodeContents(x);
          const r = q.getBoundingClientRect();
          return r.top + r.height / 2;
        };
        const [b, n, em] = [
          e.querySelector('b'),
          e.querySelector('span').firstChild,
          e.querySelector('em'),
        ];
        const titik =
          e.getBoundingClientRect().top + parseFloat(getComputedStyle(e, '::after').top);
        return Math.max(...[b, n, em].map((x) => Math.abs(tengah(x) - titik)));
      }),
    );
    assert.ok(miring.length == 2 && Math.max(...miring) <= 2, miring.join());
    assert.equal(
      await p.locator('#o .r[open]:has(> .pre) .posk').filter({ visible: true }).count(),
      0,
    );
    const ganjil = await p.$$eval('#vc *', (l) =>
      l
        .filter((e) => e.checkVisibility() && !e.closest('.ic, svg') && e.textContent.trim())
        .map((e) => [getComputedStyle(e), e.className])
        .filter(
          ([c]) =>
            ![12, 13, 15, 16, 18, 20, 24].includes(parseFloat(c.fontSize)) || +c.fontWeight > 700,
        )
        .map(([c, k]) => `${k}: ${c.fontSize} ${c.fontWeight}`),
    );
    assert.deepEqual(ganjil, []);
    // Cari Jadwal diketuk lagi: formulir terbuka di dekat jempol tanpa mencari tombol Ubah
    assert.equal(await p.isVisible('#go'), false);
    await p.click('#mn [data-m=vc]');
    assert.equal(await p.isVisible('#go'), true);
    await p.context().close();
  },
);

await check(
  'peta di atas formulir: hanya bagi yang pernah mencari, tertutup saat digulir',
  async () => {
    const buka = async (simpan, o) => {
      const p = await fresh('17:40:00', '2026-12-08', o);
      await p.evaluate((x) => {
        for (const k in x) localStorage.setItem('jkrl_' + k, JSON.stringify(x[k]));
      }, simpan);
      await p.reload();
      await p.waitForSelector('main:not(.booting)');
      await p.clock.runFor(1000);
      return p;
    };
    const last = { a: 'BKS', b: 'SUD' };
    const p = await buka({ last });
    await p.waitForSelector('#ptx .mt', { state: 'attached' });
    assert.match(await p.textContent('#ptb'), /^\s*\d+ KA berjalan · perkiraan\s*Buka Peta ›/);
    assert.ok(await p.isVisible('.pta > a[href*="openstreetmap.org/copyright"]'));
    // Tombol utama dan jam KA terdekat terlihat tanpa menggulir
    const bawah = (s) => p.$eval(s, (e) => e.getBoundingClientRect().bottom);
    const menu = await p.$eval('#mn', (e) => e.getBoundingClientRect().top);
    assert.ok((await bawah('#go')) < menu && (await bawah('#aw .uta .kjt')) < menu);
    // Isi peta di sini tidak menjadi pemberhentian Tab
    assert.equal(await p.$eval('#ptx', (e) => e.inert), true);
    // Formulir menutupi peta seluruhnya
    await p.click('#ptn');
    await p.waitForFunction(
      () => Math.abs(document.querySelector('#lbr').getBoundingClientRect().top) < 2,
    );
    // Selama tertutup, kereta tidak digambar; begitu terlihat lagi, bergerak lagi
    const letak = () => p.$$eval('#ptx .mt', (l) => l.map((e) => e.style.transform).join());
    const diam = await letak();
    await p.clock.runFor(20000);
    assert.equal(await letak(), diam);
    await p.evaluate(() => scrollTo(0, 0));
    await p.clock.runFor(2000);
    assert.notEqual(await letak(), diam);
    // Ketuk peta: menu Peta memakai peta yang sama; kembali: dipinjam lagi
    await p.click('#ptb', { position: { x: 180, y: 70 } });
    assert.equal(await p.locator('#vp #mpbox').filter({ visible: true }).count(), 1);
    assert.equal(await p.$eval('#mpbox', (e) => !!e.closest('[inert]')), false);
    await p.click('#mn [data-m=vc]');
    assert.equal(await p.locator('#ptx #mpbox').count(), 1);
    // Hasil pencarian memakai seluruh layar
    await p.click('#go');
    await p.waitForSelector('#o .r');
    assert.equal(await p.isVisible('#pta'), false);
    const atas = await p.$eval('#fsr', (e) => e.getBoundingClientRect().top);
    assert.ok(atas >= 0 && atas < 200, 'letak hasil ' + atas);
    // Muat ulang tetap menampilkan hasil; membuka formulir lagi menampilkan petanya, lalu hilang saat dicari
    await p.reload();
    await p.waitForSelector('#o .r');
    await p.clock.runFor(1000);
    assert.equal(await p.isVisible('#pta'), false);
    await p.click('#mn [data-m=vc]');
    await p.waitForSelector('#ptx .mt', { state: 'attached' });
    assert.ok((await p.isVisible('#pta')) && (await p.isVisible('#a')));
    await p.click('#go');
    assert.equal(await p.isVisible('#pta'), false);
    await p.context().close();
    for (const [simpan, o] of [
      [{}],
      [{ last, rute: [{ a: 'BOO', b: 'JAKK' }] }],
      [{ last }, { viewport: { width: 320, height: 568 } }],
      [{ last }, { viewport: { width: 1200, height: 800 } }],
    ]) {
      const q = await buka(simpan, o);
      assert.equal(await q.isVisible('#pta'), false, JSON.stringify([simpan, o]));
      assert.equal(await q.locator('#ptx #mpbox').count(), 0);
      await q.context().close();
    }
  },
);

await check('layar awal menandai KA terakhir', async () => {
  const p = await fresh('23:38:00', '2026-12-28');
  assert.match(await p.innerText('#aw .r'), /00\.17[\s\S]*KA Terakhir/);
  await p.context().close();
  const q = await fresh('17:40:00', '2026-12-28');
  assert.equal(await q.locator('#aw .kb').count(), 0);
  await q.context().close();
});

await check('Per Stasiun: stasiun yang tampil bisa langsung menjadi asal pencarian', async () => {
  const p = await fresh('07:20:00', '2026-12-28');
  await p.click('#mn [data-m="vs"]');
  await p.click('#ps');
  await p.click('#pkl li[data-c="DP"]');
  await p.click('#dari');
  assert.equal(await p.textContent('#pkt'), 'Stasiun Tujuan');
  await p.click('#pkl li[data-c="TNG"]');
  assert.equal(await p.textContent('#a b'), 'Depok');
  assert.equal(await p.textContent('#b b'), 'Tangerang');
  assert.ok(await p.locator('#aw .r').count());
  await p.context().close();
});

await check(
  'tanggal di luar batas ditolak dengan alasan; tombol tidak menutupi kolomnya',
  async () => {
    const p = await fresh('17:40:00', '2026-12-28');
    await waktu(p);
    await p.click('#tmk [data-k="d"]');
    await waktu(p);
    await p.click('#dyd summary');
    await p.click('#dts [data-t="l"]');
    const pilih = (v) =>
      p.evaluate((x) => {
        const d = document.getElementById('dt');
        d.focus();
        d.value = x;
        d.dispatchEvent(new Event('change'));
        d.blur();
      }, v);
    await pilih('2026-12-03');
    assert.match(
      await p.textContent('#dte'),
      /^Tanggal 3 Desember 2026 sudah lewat\. .*Senin, 28 Desember 2026\.$/,
    );
    assert.equal(await p.inputValue('#dt'), '2026-12-28');
    const [pesan, menu] = [
      await p.locator('#dte').boundingBox(),
      await p.locator('#mn').boundingBox(),
    ];
    assert.ok(pesan.y + pesan.height <= menu.y, 'pesan tertutup menu bawah');
    await pilih('2028-01-03');
    assert.match(await p.textContent('#dte'), /paling jauh .* 31 Desember 2027\./);
    await pilih('2026-12-31');
    assert.equal(await p.textContent('#dte'), '');
    assert.match(await p.textContent('#dyl'), /Kamis, 31 Desember/);
    const [d, g] = [await p.locator('#dt').boundingBox(), await p.locator('#go').boundingBox()];
    assert.ok(g.y >= d.y + d.height, 'tombol menutupi kolom tanggal');
    await p.context().close();
  },
);

await check(
  'dini hari: Jadwal Seharian, Daftar Lin, dan Peta memakai hari yang akan dimulai',
  async () => {
    const p = await fresh('01:40:00', '2026-12-28'); // Senin dini hari, hari operasinya masih Minggu
    await p.click('#mn [data-m="vs"]');
    assert.match(
      await p.locator('.fbs').first().textContent(),
      /lagi malam ini\. KA pertama Senin, 28 Desember, pukul 04\.\d\d\./,
    );
    await p.click('#pm [data-pm="L"]');
    await p.waitForSelector('#pp .tr');
    assert.equal(await p.textContent('#pn'), 'Senin, 28 Desember');
    assert.equal(await p.locator('#pp .gone').count(), 0);
    await p.click('#mn [data-m="vl"]');
    const on = () => p.textContent('#lday .on');
    const sum = () => p.locator('.lnc').first().textContent(); // jumlah KA tiap rute
    assert.equal(await on(), 'Hari Kerja');
    const kerja = await sum();
    await p.click('#lday [data-d="L"]');
    assert.equal(await on(), 'Sabtu, Minggu, dan Libur');
    assert.notEqual(await sum(), kerja);
    await p.click('#lday [data-d="K"]');
    assert.equal(await sum(), kerja);
    await p.clock.fastForward('00:50:00'); // sesudah KLB konser selesai
    await p.click('#mn [data-m="vp"]');
    await p.waitForFunction(() => /Tidak ada/.test(document.getElementById('mpc').textContent));
    assert.match(
      await p.textContent('#mpc'),
      /Tidak ada KA berjalan\. KA berikutnya pukul 03\.45$/,
    );
    await p.context().close();
  },
);

await check(
  'sinyal lemah: ada pemberitahuan, dan pemuatan tetap selesai bila datanya tiba',
  async () => {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await fakeTiles(c);
    let lepas;
    const tunggu = new Promise((ok) => (lepas = ok));
    await c.route('**/data/version.json', async (r) => (await tunggu, r.continue()));
    const p = await c.newPage();
    await p.clock.install({ time: at('07:20:00') });
    await p.goto(server.url);
    await p.waitForFunction(() => window.vaq); // skrip aplikasi sudah berjalan
    assert.match(await p.textContent('#boot'), /Memuat jadwal/);
    await p.clock.runFor(9000);
    assert.match(await p.textContent('#boot'), /Koneksi lambat.*Coba Lagi/);
    lepas();
    await p.waitForSelector('main:not(.booting)');
    assert.equal(await p.locator('#boot').count(), 0);
    await c.close();
  },
);

await check('fokus: pindah ke judul Bantuan, lalu kembali ke tombolnya', async () => {
  const p = await fresh('07:20:00', '2026-12-28');
  const f = () => p.evaluate(() => document.activeElement.textContent.trim());
  await p.focus('#vc [data-go="vh"]');
  await p.keyboard.press('Enter');
  assert.equal(await f(), 'Arti Istilah dan Bantuan');
  assert.equal(await p.evaluate(() => document.activeElement.tagName), 'H2');
  await p.click('#vh [data-back]');
  await p.waitForSelector('#vc:not([hidden])');
  assert.equal(await p.evaluate(() => document.activeElement.dataset.go), 'vh');
  await p.context().close();
});

await check(
  'peta: stasiun dan KA masing-masing satu pemberhentian Tab, panah untuk berpindah',
  async () => {
    const p = await fresh('17:40:00', '2026-12-28');
    await p.click('#mn [data-m="vp"]');
    await p.waitForSelector('.mt');
    const tab = () =>
      p
        .locator('.ms[tabindex="0"], .mt[tabindex="0"]')
        .evaluateAll((l) => l.map((e) => e.className));
    assert.equal((await tab()).length, 2);
    const nama = () => p.evaluate(() => document.activeElement.getAttribute('aria-label'));
    await p.focus('.ms[tabindex="0"]');
    assert.equal(await nama(), 'Stasiun Manggarai');
    await p.keyboard.press('ArrowDown');
    assert.equal(await nama(), 'Stasiun Tebet');
    assert.equal((await tab()).length, 2);
    await p.context().close();
  },
);

await check(
  'tablet: judul sejajar dengan kartu; laptop: jam di Daftar Lin tidak terpotong',
  async () => {
    const p = await fresh('07:20:00', '2026-12-28', { viewport: { width: 768, height: 900 } });
    const x = (s) => p.locator(s).evaluate((e) => e.getBoundingClientRect().x);
    assert.equal(await x('.hi'), await x('.f.route'));
    await p.setViewportSize({ width: 1366, height: 768 });
    await p.click('#mn [data-m="vl"]');
    await p.click('.lnc[data-l="B"] > summary');
    const potong = await p
      .locator('.hwt :is(th, td):visible')
      .evaluateAll((l) => l.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent));
    assert.deepEqual(potong, []);
    await p.context().close();
  },
);

await check(
  'rute jauh: ke JIS dengan 4 KA, dan Tiba Sebelum untuk perjalanan lebih dari 3 jam',
  async () => {
    const p = await fresh('17:40:00', '2026-12-30', { hash: '#r=BOI-JIS' });
    await p.waitForSelector('#o .r, #o .nila');
    assert.ok((await p.locator('#o .r').count()) || (await p.locator('#o .nila button').count()));
    assert.match(await p.innerText('#o'), /pukul \d\d\.\d\d|\d\d\.\d\d/);
    await p.context().close();
    const q = await fresh('04:30:00', '2026-12-30', { hash: '#r=RK-NMO' });
    await openForm(q);
    await waktu(q);
    await q.click('#tmk [data-k="a"]');
    await q.fill('#t3', '10:00');
    await q.click('#go');
    await q.waitForSelector('#o .r');
    assert.match(await q.textContent('#o .r .kj'), /05\.34[\s\S]*08\.53/);
    await q.context().close();
  },
);

await check(
  'waktu dikosongkan atau di-reset: kembali ke waktu sekarang, bukan pukul 00.00',
  async () => {
    const p = await fresh('17:40:00', '2026-12-30');
    await jam(p);
    await p.fill('#t1', '08:00');
    assert.equal(await p.evaluate(() => document.getElementById('t1').defaultValue), '17:40');
    await p.fill('#t1', '');
    await p.click('#go');
    assert.match(await p.innerText('#fsm'), /17\.40–18\.40/);
    await openForm(p);
    await waktu(p);
    await p.click('#tmk [data-k="a"]');
    await p.fill('#t3', '');
    await p.click('#go');
    assert.match(await p.innerText('#fsm'), /Tiba paling lambat pukul 19\.45/);
    await p.context().close();
  },
);

await check('dini hari: KA terakhir dari hasil pagi ini tetap pada tanggal yang sama', async () => {
  const p = await fresh('01:00:00', '2026-12-30');
  await jam(p);
  await p.fill('#t1', '05:00');
  await p.click('#go');
  await p.click('#o .akhir');
  assert.match(await p.innerText('#fsm'), /Hari Ini, 30 Desember · 00\.17–01\.17/);
  assert.doesNotMatch(await p.innerText('#o'), /Sudah berangkat/);
  await p.context().close();
});

await check(
  'daftar lin: mulai dari stasiun dan arah pengguna, dengan KA pertama dan terakhir',
  async () => {
    const p = await fresh('07:20:00', '2027-01-06');
    const buka = async () => {
      await p.click('#mn [data-m="vl"]');
      await p.waitForSelector('#lns .lnc');
    };
    const bogor = p.locator('#lns .lnc[data-l="B"]');
    // Belum pernah mencari: rute bawaan bukan milik pengguna, jadi memakai stasiun dengan KA terbanyak.
    await buka();
    assert.equal(await bogor.locator('select').inputValue(), '');
    await p.evaluate(() => localStorage.setItem('jkrl_last', '{"a":"NMO","b":"DP"}'));
    await p.reload();
    await p.waitForSelector('main:not(.booting)');
    await buka();
    assert.equal(await bogor.locator('select').inputValue(), 'NMO');
    assert.equal(await bogor.locator('.lsum').innerText(), 'Tiap 63 menit di Nambo');
    await bogor.locator('summary').first().click();
    assert.equal(await bogor.locator('.ldir [aria-pressed="true"]').innerText(), 'ke Jakarta Kota');
    assert.match(
      (await bogor.locator('.hfl:visible').innerText()).replace(/\s+/g, ' '),
      /^KA Pertama 04\.55 sampai Jakarta Kota KA Terakhir 22\.50 sampai Depok$/,
    );
    // Satu kalimat cukup; tabel hanya untuk jadwal yang tidak rata.
    assert.equal(await bogor.locator('.hwt:visible').count(), 0);
    // Arah lainnya: penandanya, kepala kartu, dan isinya ikut berganti.
    await bogor.locator('.ldir [data-dir="1"]').click();
    assert.equal(await bogor.locator('.ldir [aria-pressed="true"]').innerText(), 'ke Bogor/Nambo');
    assert.match(await bogor.locator('.hfl:visible').innerText(), /KA Terakhir Tiba/);
    // Lin yang tidak melewati stasiun pengguna tetap memakai stasiun dengan KA terbanyak.
    assert.equal(await p.locator('#lns .lnc[data-l="T"] select').inputValue(), '');
    // Lipatan diingat per lin: tidak ikut terbuka di lin lain sesudah hari diganti.
    await bogor.locator('[data-s="s"] > summary').click();
    await p.click('#lday [data-d="L"]');
    assert.equal(await p.locator('#lns [data-s="s"][open]').count(), 1);
    // Hari libur, malam Lin Bandara lebih jarang: tidak disebut sama sepanjang hari.
    assert.equal(await p.locator('#lns .lnc[data-l="A"] .hflat').count(), 0);
    assert.match(
      await p.innerText('#lns .lnc[data-l="A"] .lsum'),
      /^Tiap 30–60 menit di Manggarai$/,
    );
    await p.context().close();
  },
);

await check(
  'grafik KA per jam: semua KA termuat, hurufnya tetap, dan jamnya bisa digeser',
  async () => {
    // 31 Desember: KA Tambahan berjalan sampai lewat pukul 01.00.
    const p = await fresh('12:00:00', '2026-12-31', { viewport: { width: 768, height: 1024 } });
    await p.click('#mn [data-m="vl"]');
    await p.click('#lns .lnc[data-l="B"] > summary');
    const arah = p.locator('#lns .lnc[data-l="B"] .hd2:visible');
    assert.match(await arah.locator('.hsrc').innerText(), /Termasuk \d+ KA Tambahan .*31 Desember/);
    await arah.locator('[data-s="g"] > summary').click();
    const hb = arah.locator('.hb');
    const jam = await hb.locator('[data-h]').evaluateAll((l) => l.map((x) => +x.dataset.h));
    assert.ok(jam[0] <= 4 && jam.at(-1) >= 25, jam.join());
    const huruf = (s) =>
      hb
        .locator(s)
        .first()
        .evaluate((e) => getComputedStyle(e).fontSize);
    assert.equal(await huruf('small'), '12px');
    // Angka hanya satu, dan berpindah ke jam yang dipilih.
    await hb.scrollIntoViewIfNeeded();
    const b = await hb.boundingBox();
    const x = (h) => b.x + ((h - jam[0] + 0.5) / jam.length) * b.width;
    await p.mouse.move(x(8), b.y + 60);
    await p.mouse.down();
    await p.mouse.move(x(15), b.y + 60, { steps: 6 });
    await p.mouse.up();
    assert.equal(await hb.locator('.on').count(), 1);
    assert.equal(await hb.locator('.on').getAttribute('data-h'), '15');
    assert.match(await arah.locator('.hcap').innerText(), /^Pukul 15\.00–15\.59: \d+ KA/);
    await p.context().close();
  },
);

await check('jenis hari di Daftar Lin tidak mengubah pencarian, papan, dan peta', async () => {
  const p = await fresh('17:40:00', '2027-01-02'); // Sabtu
  const papan = async () => {
    await p.click('#mn [data-m="vs"]');
    return p.locator('#pbd .fbr .ti').allTextContents();
  };
  const awal = await papan();
  await p.click('#mn [data-m="vl"]');
  await p.click('#lday [data-d="K"]');
  assert.equal(await p.textContent('#lday .on'), 'Hari Kerja');
  assert.deepEqual(await papan(), awal);
  await p.click('#mn [data-m="vc"]');
  assert.equal(await p.getAttribute('#day [data-d="L"]', 'aria-pressed'), 'true');
  assert.equal(await p.locator('#aw .r').count(), 3);
  // Jenis hari yang diganti di Cari Jadwal pun tidak mengubah papan, yang selalu tentang saat ini.
  await waktu(p);
  await p.click('#dyd summary');
  await p.click('#day [data-d="K"]');
  assert.deepEqual(await papan(), awal);
  await p.context().close();
});

await check(
  'browser terlalu lama: ada penjelasan, tidak berhenti di "Memuat jadwal…"',
  async () => {
    const c = await browser.newContext();
    await c.addInitScript('delete Array.prototype.flatMap');
    const p = await c.newPage();
    await p.goto(server.url);
    await p.waitForSelector('#bootRetry');
    assert.match(await p.textContent('#boot'), /perbarui browser/);
    await c.close();
  },
);

// Cari Bekasi-Bogor pukul 17.00, buka kartu pertama (KA 17.02, pindah di Manggarai).
const jalan = async (opt) => {
  const p = await fresh('17:00:00', '2026-12-08', { hash: '#r=BKS-BOO', ...opt });
  await p.waitForSelector('#o .r');
  await p.locator('#o .r summary').first().click();
  return p;
};
const maju = async (p, m) => {
  await p.clock.fastForward(m * 60000);
  await p.clock.runFor(5000);
};

await check('Mode Perjalanan: posisi KA langsung tampil saat halamannya dibuka', async () => {
  const p = await jalan();
  await maju(p, 5);
  await p.locator('#o .r .jm').first().click();
  assert.ok((await p.locator('#jd .trn, #jd .sgm, #jd .fill').count()) > 0);
  await p.context().close();
});

await check(
  'Mode Perjalanan: naik, bersiap turun, pindah, tiba, dan bertahan saat dimuat ulang',
  async () => {
    const p = await jalan();
    assert.match(
      await p.textContent('p.jt'),
      /^Jika tertinggal, naik KA \S+ pukul 17\.46, tiba di Bogor pukul \d\d\.\d\d\.$/,
    );
    await p.click('.jm');
    await p.waitForSelector('#vj:not([hidden])');
    const judul = () => p.textContent('#jt');
    assert.match(await judul(), /^Naik ke KA \S+ di Bekasi$/);
    assert.match(await p.textContent('#js .jsw'), /^(\d+ menit lagi|Sekarang)$/);
    await maju(p, 9);
    assert.match(await judul(), /^Turun di Manggarai, \d stasiun lagi$/);
    assert.equal(await p.isVisible('#jw button'), false);
    await maju(p, 23);
    assert.equal(await judul(), 'Bersiap turun di Manggarai');
    assert.match(await p.textContent('#js'), /Lalu pindah ke Lin Bogor/);
    await p.reload();
    await p.waitForSelector('#vj:not([hidden])');
    assert.equal(await judul(), 'Bersiap turun di Manggarai');
    await maju(p, 3);
    assert.match(await judul(), /^Pindah ke KA \S+ di Manggarai$/);
    await maju(p, 63);
    assert.equal(await judul(), 'Bersiap turun di Bogor');
    await maju(p, 4);
    assert.equal(await judul(), 'Anda sudah tiba di Bogor');
    await p.click('#je');
    await p.waitForSelector('#vc:not([hidden])');
    assert.equal(await p.isVisible('#jb'), false);
    await p.context().close();
  },
);

await check(
  'Mode Perjalanan: KA terlambat, sambungan tidak terkejar, dan KA pengganti dipakai',
  async () => {
    const p = await jalan();
    await p.click('.jm');
    await p.waitForSelector('#vj:not([hidden])');
    for (let i = 0; i < 6; i++) await p.click('#jl [data-n="1"]');
    assert.match(await p.locator('#jd ol').first().textContent(), /^17\.08Bekasi/);
    assert.match(
      await p.textContent('#jw'),
      /Karena terlambat, KA \S+ pukul 17\.38 di Manggarai tidak terkejar/,
    );
    await p.click('#jw button');
    assert.equal(await p.textContent('#jn'), '6 menit', 'keterlambatan KA pertama tetap');
    assert.doesNotMatch(await p.textContent('#jw'), /terkejar/);
    assert.match(await p.locator('#jd ol').nth(1).textContent(), /^17\.46Manggarai/);
    // Baris di Cari Jadwal membuka halamannya kembali
    await p.click('#jc');
    await p.click('#jb');
    assert.equal(await p.isVisible('#vj'), true);
    await p.context().close();
  },
);

await check(
  'Mode Perjalanan: tidak ada untuk jenis hari lain, dan gagal diunduh tidak merusak kartu',
  async () => {
    const p = await fresh('17:00:00', '2026-12-08', { hash: '#r=BKS-BOO' });
    await p.waitForSelector('#o .r');
    await openForm(p);
    await waktu(p);
    await p.click('#dyd summary');
    await p.click('#day [data-d="L"]');
    await p.locator('#o .r summary').first().click();
    await p.waitForSelector('p.jt');
    assert.equal(await p.locator('.jm').count(), 0);
    await p.context().close();
    const q = await fresh('17:00:00', '2026-12-08');
    await q.route('**/assets/jalan.*', (r) => r.abort());
    await q.reload();
    await q.waitForSelector('main:not(.booting)');
    assert.ok((await q.locator('#aw .r').count()) > 0);
    await q.click('#go');
    await q.locator('#o .r summary').first().click();
    await q.waitForTimeout(200);
    assert.ok(await q.isVisible('#o .r[open] > ol'));
    assert.equal(await q.locator('.jm').count(), 0);
    await q.context().close();
  },
);

await check('rute favorit: KA berikutnya tampil dan berganti setelah berangkat', async () => {
  const p = await fresh('17:00:00', '2026-12-08');
  await p.click('#go');
  await p.click('#fav');
  await p.reload();
  await p.click('#fsm'); // hasil dipulihkan, jadi formulirnya menciut
  await p.waitForSelector('#favl small', { state: 'attached' });
  const isi = () => p.textContent('#favl small');
  const awal = await isi();
  assert.match(awal, /^17\.\d\d–17\.\d\d · Berangkat (\d+ menit lagi|sekarang)$/);
  await maju(p, 15);
  await p.clock.runFor(20000);
  assert.notEqual((await isi()).slice(0, 5), awal.slice(0, 5));
  await p.context().close();
  const q = await fresh('02:00:00', '2026-12-09');
  await q.evaluate(
    () => (localStorage.jkrl_rute = '[{"a":"MRI","b":"BKS"},{"a":"BKS","b":"MRI"}]'),
  );
  await q.reload();
  await q.waitForSelector('#favl small', { state: 'attached' });
  assert.match(
    await q.locator('#favl small').first().textContent(),
    /^KA pertama Rabu, 9 Desember: \d\d\.\d\d$/,
  );
  // Rute yang sedang dipilih juga menyebut waktunya
  assert.match(await q.locator('#favl small').last().textContent(), /\d\d\.\d\d/);
  await q.context().close();
});

await check('jalur: kartu dan papan membedakan via Manggarai dan via Pasar Senen', async () => {
  const p = await fresh('09:18:00', '2026-12-08', { hash: '#r=BKS-AK' });
  await p.waitForSelector('#o .r');
  const n = await p.locator('#o .r').count();
  assert.equal(await p.locator('#o .r .via').count(), n, 'setiap kartu diberi jalur');
  const warna = (c) =>
    p
      .locator(`#o .via.${c}`)
      .first()
      .evaluate((e) => getComputedStyle(e).backgroundColor);
  assert.notEqual(await warna('MRI'), await warna('PSE'));
  assert.match(
    await p.locator('.r', { hasText: 'KA 6025' }).locator('.via').textContent(),
    /^via Pasar Senen$/,
  );
  // Jalur menggantikan tujuan KA di baris yang sama; tujuannya ada di dalam kartu.
  const k = p.locator('#o .r').first();
  assert.ok((await k.boundingBox()).height <= ((await k.locator('.posk').count()) ? 150 : 115));
  assert.match(await k.locator('.kix').textContent(), /^C? ?KA \S+ via Manggarai$/);
  await k.locator('summary').first().click();
  assert.match(await k.locator('.dh').first().textContent(), /^Tujuan KA: (Kampung Bandan|Angke)$/);
  // Papan stasiun di layar tersempit: tidak menabrak kolom sebelahnya
  await p.setViewportSize({ width: 320, height: 700 });
  await p.click('#mn [data-m="vs"]');
  await p.waitForSelector('#pbd .via.PSE');
  await p.evaluate(TUMPUK);
  const tabrak = await p
    .locator('#pbd .fbr')
    .evaluateAll((l) => l.filter((e) => tumpuk(e)).map((e) => e.innerText));
  assert.deepEqual(tabrak, []);
  await p.context().close();
  // Hanya satu jalur: kartu tetap ringkas
  const q = await fresh('09:18:00', '2026-12-08', { hash: '#r=BKS-MRI' });
  await q.waitForSelector('#o .r');
  assert.equal(await q.locator('.via').count(), 0);
  await q.context().close();
});

// Pengguna lama: isi penyimpanan perangkat, lalu buka lagi.
const buka = async (t, d, isi, opt) => {
  const p = await fresh(t, d, opt);
  await p.evaluate((o) => {
    localStorage.clear();
    for (const k in o) localStorage.setItem('jkrl_' + k, JSON.stringify(o[k]));
  }, isi);
  await p.reload();
  await p.waitForSelector('main:not(.booting)');
  return p;
};
const rute = async (p) => [await p.textContent('#a b'), await p.textContent('#b b')];

await check('sambutan: hanya untuk pengguna baru, dan hilang setelah ditutup', async () => {
  const p = await fresh('07:10:00', '2026-12-08', { viewport: { width: 375, height: 667 } });
  await p.waitForSelector('.sapa');
  assert.equal(await p.locator('.baru').count(), 0);
  await p.click('#sp2');
  await p.click('#pkl li[data-c="TB"]');
  // Tujuan langsung ditanyakan; bila ditutup, sambutannya menawarkan lagi
  await p.waitForFunction(() => document.getElementById('pkt').textContent == 'Stasiun Tujuan');
  assert.equal(await p.isVisible('#pk'), true);
  await p.click('#pkx');
  assert.equal(await p.textContent('.sapa b'), 'Dari Tambun mau ke mana?');
  await p.click('#sp3');
  assert.equal(await p.locator('#pkl li[data-c="TB"]').count(), 0);
  await p.click('#pkl li[data-c="THB"]');
  assert.deepEqual(await rute(p), ['Tambun', 'Tanah Abang']);
  assert.equal(await p.locator('.sapa').count(), 0);
  await p.reload();
  await p.waitForSelector('main:not(.booting)');
  await p.waitForSelector('.posk');
  assert.equal(await p.locator('.sapa, .baru').count(), 0);
  await p.context().close();
});

await check('Hal Baru pada Aplikasi: tampil untuk pengguna lama sampai ditutup', async () => {
  const p = await buka('07:10:00', '2026-12-08', { last: { a: 'BKS', b: 'SUD' } });
  await p.waitForSelector('.baru');
  assert.equal(await p.textContent('.baru summary'), 'Hal Baru pada Aplikasi');
  assert.match(await p.textContent('#vc [data-foot]'), /Aplikasi tidak resmi/);
  assert.match(await p.textContent('#vc [data-foot]'), /Versi \d+\.\d+(\.\d+)?$/);
  assert.equal(await p.locator('.sapa').count(), 0);
  await p.reload();
  await p.click('.baru [data-tutup]');
  assert.equal(await p.locator('.baru').count(), 0);
  await p.reload();
  await p.waitForSelector('.posk');
  assert.equal(await p.locator('.baru').count(), 0);
  await p.context().close();
});

await check('arah otomatis: dipelajari dari dua pagi, lalu berbalik pada sore hari', async () => {
  const isi = { last: { a: 'BKS', b: 'SUD' }, rute: [{ a: 'BKS', b: 'SUD' }] };
  let p = await buka('17:30:00', '2026-12-08', isi);
  assert.deepEqual(await rute(p), ['Bekasi', 'Sudirman']); // belum ada kebiasaan
  await p.context().close();
  p = await buka('07:10:00', '2026-12-08', isi);
  await p.waitForSelector('.posk');
  await p.click('#go');
  await p.click('#fsm');
  await p.click('#go'); // pagi yang sama hanya dihitung sekali
  const arah = () => p.evaluate(() => JSON.parse(localStorage.jkrl_arah)['BKS-SUD']);
  assert.deepEqual(await arah(), [1, 0]);
  await p.context().close();
  p = await buka('17:30:00', '2026-12-09', { ...isi, arah: { 'BKS-SUD': [2, 0] } });
  assert.deepEqual(await rute(p), ['Sudirman', 'Bekasi']);
  assert.match(await p.textContent('#favl'), /Sudirman → Bekasi/);
  // Kebiasaan sore yang berlawanan mengalahkannya
  await p.context().close();
  p = await buka('17:30:00', '2026-12-09', { ...isi, arah: { 'BKS-SUD': [2, 2] } });
  assert.deepEqual(await rute(p), ['Bekasi', 'Sudirman']);
  await p.context().close();
});

await check('kartu hidup: keterangan posisi KA berganti, hanya di kartu teratas', async () => {
  const p = await buka('07:07:30', '2026-12-08', { last: { a: 'BKS', b: 'SUD' }, baru: 'x' });
  await p.waitForSelector('.posg svg');
  assert.equal(await p.locator('#aw .r').first().locator('.posk').count(), 1);
  assert.equal(await p.textContent('.posk'), 'KA menuju BekasiPerkiraan');
  const gerak = () => p.$eval('.posg i', (e) => getComputedStyle(e).animationName);
  assert.equal(await gerak(), 'laju');
  await p.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await gerak(), 'none');
  await maju(p, 11); // KA itu sudah berangkat: kartu teratas berganti
  assert.equal(await p.locator('.posk').count(), 1);
  // "Perkiraan" hanya untuk posisi KA; stasiun awal dan waktu berangkat adalah jadwal.
  const teks = await p.innerText('.posk');
  assert.match(teks, /^KA (menuju|berhenti di|berangkat dari|ini berawal dari) /);
  assert.equal(/Perkiraan/.test(teks), /^KA (menuju|berhenti)/.test(teks));
  await p.context().close();
});

await check('hasil pencarian: posisi KA ada di kartu terdekat yang belum berangkat', async () => {
  const p = await buka('10:19:00', '2026-12-29', { last: { a: 'BUA', b: 'AK' } });
  await p.waitForSelector('.posk');
  await p.click('#go');
  await p.waitForSelector('#o .posk');
  assert.equal(await p.isVisible('.baru'), false);
  const kartu = () => p.$eval('.posk', (e) => e.closest('.r').querySelector('.kj').textContent);
  const awal = await kartu();
  assert.match(awal, /10\.23/);
  assert.ok((await p.locator('#o .r:has(.posk)').boundingBox()).height <= 150);
  await maju(p, 6);
  assert.equal(await p.locator('.posk').count(), 1);
  assert.notEqual(await kartu(), awal);
  // Jadwal hari lain: tidak ada posisi
  await p.click('#fsm');
  await waktu(p);
  await p.click('#dyd summary');
  await p.click('#dts [data-t="b"]');
  await p.waitForSelector('.posk', { state: 'detached' });
  await p.context().close();
});

await check('petunjuk sekali tampil, dan Lihat di Peta langsung mengikuti KA', async () => {
  const p = await buka('07:10:00', '2026-12-08', { last: { a: 'BKS', b: 'SUD' }, baru: 'x' });
  await p.waitForSelector('.posk');
  await p.click('#go');
  const kartu = p.locator('#o .r > summary');
  await kartu.first().click();
  await p.waitForSelector('.tip[data-tip="kartu"]');
  await p.click('.tip [data-tutup]');
  assert.equal(await p.locator('.tip').count(), 0);
  const no = await p.locator('#o .r').first().getAttribute('data-no');
  await p.click('.jpt');
  await p.waitForSelector('#mif');
  assert.equal(await p.textContent('#mif'), 'Berhenti Mengikuti');
  assert.equal(await p.textContent('#mpi .mih b'), 'KA ' + no);
  assert.equal(await p.locator('.tip').count(), 0); // tidak menimpa rincian KA
  await p.click('#mn [data-m="vc"]');
  await kartu.nth(1).click();
  await p.waitForSelector('#o .r:nth-of-type(2) .jm, #o .r[open] ~ .r[open] .jm');
  assert.equal(await p.locator('.tip').count(), 0);
  await p.context().close();
});

await check('catatan perjalanan: bertambah sekali saat tiba, dan bisa dihapus', async () => {
  const p = await jalan();
  await p.click('.jm');
  await p.waitForSelector('#vj:not([hidden])');
  assert.equal(await p.locator('.ctt').count(), 0);
  for (let k = 0; k < 40 && !/sudah tiba/.test(await p.textContent('#jt')); k++) await maju(p, 5);
  await maju(p, 5);
  await p.click('#jc');
  assert.match(
    await p.textContent('.ctt summary'),
    /^Catatan PerjalananBulan ini 1 perjalanan, 1 jam( \d+ menit)? di kereta$/,
  );
  await p.reload();
  await p.waitForSelector('.ctt');
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.jkrl_catat).length), 1);
  await p.evaluate(() => (document.querySelector('.ctt').open = true));
  await p.click('#chp');
  await p.click('#chp');
  assert.equal(await p.locator('.ctt').count(), 0);
  await p.context().close();
});

await check(
  'catatan perjalanan: angka, grafik per hari, ganti bulan, dan rute tersering',
  async () => {
    const catat = [
      ['2026-11-18', 'BKS', 'MRI', 28],
      ['2026-12-07', 'BKS', 'SUD', 34],
      ['2026-12-07', 'SUD', 'BKS', 36],
      ['2026-12-08', 'BKS', 'BOO', 100],
      ['rusak', 'BKS', 'BOO', 100],
      ['2026-12-08', 'XXX', 'BOO', 100],
    ];
    const p = await buka('10:00:00', '2026-12-08', {
      catat,
      last: { a: 'BKS', b: 'MRI' },
      baru: 'x',
    });
    await p.click('.ctt summary');
    assert.deepEqual(await p.locator('.ca b').allTextContents(), ['3', '2 jam 50 menit', '2']);
    const baca = () => p.textContent('.ck b');
    assert.equal(await baca(), 'Selasa, 8 Desember: 1 jam 40 menit');
    assert.equal(await p.locator('.cg i').count(), 31);
    await p.focus('.cg');
    await p.keyboard.press('ArrowLeft');
    assert.equal(await baca(), 'Senin, 7 Desember: 1 jam 10 menit');
    assert.equal(await p.locator('.ck span').count(), 2);
    await p.locator('.cg i').first().click();
    assert.equal(await baca(), 'Selasa, 1 Desember: tidak ada perjalanan');
    assert.equal(await p.locator('.cr button').first().locator('small').textContent(), '2 kali');
    await p.click('.cb [aria-label="Bulan sebelumnya"]');
    assert.equal(await p.textContent('.cb h3'), 'November 2026');
    assert.equal(await p.locator('.cg i').count(), 30);
    assert.ok(await p.locator('.cb [aria-label="Bulan sebelumnya"]').isDisabled());
    await p.click('.cr button');
    await p.waitForSelector('#o .r');
    assert.match(await p.textContent('#fsmt'), /^Bekasi → Manggarai/);
    await p.context().close();
  },
);

await check('kartu: stasiun di luar perjalanan dilipat, yang terlewati tetap terbaca', async () => {
  const p = await fresh('07:20:30', '2026-12-08', { hash: '#r=BKS-SUD' });
  await p.waitForSelector('#o .r');
  await p.locator('#o .r > summary').first().click();
  const k = p.locator('#o .r[open]');
  assert.equal(await k.locator('li.pre:visible, li.post:not(.more):visible').count(), 0);
  const btn = k.locator('li.post.more button');
  assert.match(await btn.textContent(), /^\d+ Stasiun Sesudah Sudirman$/);
  const n = parseInt(await btn.textContent());
  await btn.click();
  assert.equal(await k.locator('li.post:visible').count(), n);
  await k.locator('details.pre > summary').click();
  await p.clock.runFor(6000);
  const lw = k.locator('li.lw:visible');
  assert.ok((await lw.count()) > 0);
  assert.equal(await lw.first().evaluate((e) => getComputedStyle(e).opacity), '1');
  await p.context().close();
});

await check('Per Stasiun: sisa waktu dan lencana satu baris di ponsel', async () => {
  const layar = { viewport: { width: 360, height: 740 } };
  const satuBaris = async (p, pilih) => {
    const l = p.locator(pilih);
    assert.ok((await l.count()) > 0, pilih);
    for (const e of await l.all()) {
      const t = await e.evaluate((x) => {
        const g = getComputedStyle(x);
        const isi = x.clientHeight - parseFloat(g.paddingTop) - parseFloat(g.paddingBottom);
        return [x.textContent, isi / parseFloat(g.fontSize), x.scrollWidth - x.clientWidth];
      });
      assert.ok(t[1] < 2 && t[2] <= 0, t.join(' | '));
    }
  };
  const p = await buka('22:50:00', '2026-12-31', { st: 'JAKK' }, layar);
  await p.click('#mn [data-m="vs"]');
  await satuBaris(p, '#pbd .stt');
  await satuBaris(p, '#pbd .kb');
  await p.context().close();
  // Jarang ada KA: sisa waktunya lebih dari 1 jam
  const q = await buka('09:00:00', '2026-12-08', { st: 'MER' }, layar);
  await q.click('#mn [data-m="vs"]');
  assert.match(await q.textContent('#pbd'), /\d jam \d+ menit lagi/);
  await satuBaris(q, '#pbd .stt');
  await q.context().close();
});

await check(
  'Jadwal Seharian: KA yang sudah lewat diredupkan dengan warna yang terbaca',
  async () => {
    const p = await fresh('07:20:00', '2026-12-08');
    await p.click('#mn [data-m="vs"]');
    await p.click('#pm [data-pm="L"]');
    await p.click('#pxb');
    const gaya = await p
      .locator('.tr.gone')
      .first()
      .evaluate((e) => {
        const w = getComputedStyle(document.documentElement).getPropertyValue('--mu').trim();
        const c = document.createElement('i');
        c.style.color = w;
        document.body.append(c);
        const mu = getComputedStyle(c).color;
        c.remove();
        const teks = [...e.querySelectorAll('summary b, summary small')];
        return [
          getComputedStyle(e).opacity,
          teks.length,
          teks.every((x) => getComputedStyle(x).color == mu),
        ];
      });
    assert.equal(gaya[0], '1');
    assert.ok(gaya[1] >= 3 && gaya[2]);
    await p.context().close();
  },
);

await check(
  'respons sentuh: tombol, baris lipat, dan kartu menggelap dengan cara yang sama',
  async () => {
    const p = await fresh('07:20:00', '2026-12-08', { hash: '#r=BKS-SUD' });
    // Ditekan: latarnya diberi lapisan --tekan dan tidak memudar. kartu: yang menggelap seluruh kartunya.
    const tekan = async (q, kartu = false) => {
      const l = p.locator(q).filter({ visible: true }).first();
      await l.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      const b = await l.boundingBox();
      await p.mouse.move(b.x + b.width / 2, b.y + 12);
      await p.mouse.down();
      const [im, op, kursor] = await l.evaluate((e, f) => {
        const g = getComputedStyle(f ? e.parentElement : e);
        return [g.backgroundImage, getComputedStyle(e).opacity, getComputedStyle(e).cursor];
      }, kartu);
      await p.mouse.move(1, 1);
      await p.mouse.up();
      assert.match(im, /0\.15/, `${q}: ${im}`);
      assert.deepEqual([op, kursor], ['1', 'pointer'], q);
    };
    await p.waitForSelector('#o .r');
    assert.equal(await p.locator('#o .r.first, #o .r.last').count(), 0);
    // Hanya KA terdekat yang hitung mundurnya ditonjolkan
    assert.equal(await p.locator('#o .cdn.on').count(), 1);
    assert.equal(await p.locator('#o .r').first().locator('.cdn.on').count(), 1);
    await tekan('#o .r:not([open]) > summary', true);
    await p.locator('#o .r > summary').first().click();
    await tekan('#o .r[open] > summary', true);
    // Kartu terbuka tetap putih walau mouse masih di atasnya
    await p.hover('#o .r[open] > summary .kjt');
    assert.equal(
      await p.locator('#o .r[open]').evaluate((e) => getComputedStyle(e).backgroundImage),
      'none',
    );
    // Tombol di daftar stasiun tidak ikut redup bersama barisnya
    await p.waitForSelector('#o li.post.more button');
    assert.equal(
      await p
        .locator('#o li.post.more')
        .first()
        .evaluate((e) => getComputedStyle(e).opacity),
      '1',
    );
    await p.click('#mn [data-m="vs"]');
    await p.click('#pm [data-pm="L"]');
    await p.waitForSelector('#pp .tr');
    await tekan('.tr > summary');
    await p.context().close();
  },
);

await check('kartu dan peta web: Tersingkat dan nama lin tertulis', async () => {
  const p = await fresh('07:20:00', '2026-12-08', {
    hash: '#r=BKS-SUD',
    viewport: { width: 1440, height: 900 },
  });
  await p.waitForSelector('#o .r');
  assert.match(await p.innerText('#o .kjd.fast small'), /^\d+ menit\s+Tersingkat$/);
  const nama = p.locator('#mpf .nl');
  assert.equal(await nama.count(), 8);
  for (const e of await nama.all()) assert.ok(await e.isVisible());
  const [x, y] = [p.locator('#mpf button').nth(1), p.locator('#mpf button').last()];
  assert.equal((await x.boundingBox()).y, (await y.boundingBox()).y, 'satu baris');
  await p.context().close();
});

await check('kartu Waktu: satu baris yang menyebut pilihan waktu dan tanggalnya', async () => {
  const p = await fresh('07:20:00', '2026-12-08');
  assert.equal(await p.isVisible('#tmk'), false);
  assert.equal(await p.textContent('#tmr'), 'Sekarang · Selasa, 8 Desember');
  await jam(p);
  await p.fill('#t1', '18:00');
  assert.equal(await p.textContent('#tmr'), '18.00–19.00 · Selasa, 8 Desember');
  await p.click('#tmk [data-k="a"]');
  await p.fill('#t3', '09:30');
  assert.equal(await p.textContent('#tmr'), 'Tiba sebelum 09.30 · Selasa, 8 Desember');
  await p.click('#tmk [data-k="n"]');
  await p.click('#dyd summary');
  await p.click('#day [data-d="L"]');
  assert.match(await p.textContent('#tmr'), /^Sekarang · .* · Jadwal Akhir Pekan\/Libur$/);
  await p.context().close();
});

await check(
  'peta di layar lebar menonjolkan rute yang dicari; Semua mengembalikannya',
  async () => {
    const c = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await fakeTiles(c);
    const p = await c.newPage();
    await p.clock.install({ time: at('07:20:00') });
    await p.goto(server.url + '#r=BKS-SUD');
    await p.waitForSelector('.ml.rt > span');
    const semua = () => p.getAttribute('#mpf [data-l=""]', 'aria-pressed');
    const redup = () => p.locator('#mpbox path[stroke-opacity="0.25"]').count();
    assert.deepEqual((await p.locator('.ml.rt').allTextContents()).sort(), ['Bekasi', 'Sudirman']);
    assert.equal(await semua(), 'false');
    assert.ok(
      (await redup()) > 0 && (await p.locator('#mpbox path[stroke-opacity="1"]').count()) > 0,
    );
    const kotak = await p.locator('#mpbox').boundingBox();
    for (const st of ['Bekasi', 'Sudirman']) {
      const b = await p.locator(`.ms[aria-label="Stasiun ${st}"]`).boundingBox();
      assert.ok(b.x > kotak.x && b.x + b.width < kotak.x + kotak.width, st + ' terlihat');
      assert.ok(b.y > kotak.y && b.y + b.height < kotak.y + kotak.height, st + ' terlihat');
    }
    await p.click('#mpf [data-l=""]');
    assert.equal(await semua(), 'true');
    assert.equal((await redup()) + (await p.locator('.ml.rt').count()), 0);
    await c.close();
  },
);

// Rute BKS–SUD milik pengguna lama, dengan formulir terbuka
const lama = (t = '07:20:00', d = '2026-12-08', isi = {}) =>
  buka(t, d, { last: { a: 'BKS', b: 'SUD' }, baru: '2026-12-31', sapa: 1, ...isi });
const muatUlang = async (p) => {
  await p.reload();
  await p.waitForSelector('main:not(.booting)');
};

await check('muat ulang mempertahankan waktu, tanggal, dan jenis hari yang dicari', async () => {
  const p = await lama();
  await waktu(p);
  await p.click('#dyd summary');
  await p.click('#dts [data-t="b"]');
  await p.fill('#t1', '06:00');
  await p.click('#go');
  const besok = await p.textContent('#fsmt');
  assert.match(besok, /Besok, 9 Desember · 06\.00–07\.00/);
  const kartu = await p.locator('#o .kjt').allTextContents();
  await muatUlang(p);
  assert.equal(await p.textContent('#fsmt'), besok);
  assert.deepEqual(await p.locator('#o .kjt').allTextContents(), kartu);
  // Tiba Sebelum, dengan jenis hari pilihan sendiri
  await p.click('#fsm');
  await waktu(p);
  await p.click('#tmk [data-k="a"]');
  await p.fill('#t3', '09:30');
  await p.click('#day [data-d="L"]');
  await p.click('#go');
  const tiba = await p.textContent('#fsmt');
  assert.match(tiba, /Tiba paling lambat pukul 09\.30 · Bukan jadwal .*Akhir Pekan/);
  await muatUlang(p);
  assert.equal(await p.textContent('#fsmt'), tiba);
  // Rencana untuk tanggal yang sudah lewat tidak dipakai lagi
  await p.evaluate(() => {
    const s = history.state;
    s.w[4] = '2026-12-07';
    history.replaceState(s, '');
  });
  await muatUlang(p);
  assert.match(await p.textContent('#fsmt'), /^Bekasi → Sudirman07\.2\d–08\.2\d · Hari Kerja$/);
  await p.context().close();
});

await check('Kembali dari hasil membuka formulirnya; Maju menampilkan hasilnya lagi', async () => {
  const p = await lama();
  await p.click('#go');
  assert.equal(await p.isVisible('#fsr'), true);
  const hasil = await p.locator('#o .kjt').allTextContents();
  await p.click('#mn [data-m="vs"]');
  await p.goBack();
  assert.equal(await p.isVisible('#fsr'), true, 'dari menu lain kembali ke hasil');
  await p.goBack();
  await p.waitForSelector('#form', { state: 'visible' });
  assert.equal(await p.locator('#o .r').count(), 0);
  assert.equal(await p.locator('#aw .r').count(), 3);
  assert.equal(await p.isVisible('#fsr'), false);
  assert.equal(await p.evaluate(() => scrollY), 0);
  await p.goForward();
  await p.waitForSelector('#o .r');
  assert.deepEqual(await p.locator('#o .kjt').allTextContents(), hasil);
  assert.equal(await p.isVisible('#form'), false);
  await p.context().close();
});

await check('KA Berikutnya: KA yang diketuk langsung terbuka di hasil', async () => {
  for (const n of [0, 2]) {
    const p = await lama();
    const jam = await p.locator('#aw .r').nth(n).locator('.kjt').allTextContents();
    await p.locator('#aw .r').nth(n).click();
    const d = p.locator('#o .r[open]');
    assert.equal(await d.count(), 1);
    const ada = await d.locator('summary').first().locator('.kjt').allTextContents();
    assert.deepEqual(
      ada.map((x) => x.replace(/\D+/, '')),
      jam.map((x) => x.replace(/\D+/, '')),
    );
    const k = await d.locator('summary').first().boundingBox();
    assert.ok(k.y >= 0 && k.y + k.height < 780, 'kartunya terlihat');
    await p.context().close();
  }
});

await check('peta: ketukan tepat di titik stasiun membuka stasiunnya, walau ada KA', async () => {
  const p = await lama();
  await p.click('#mn [data-m="vp"]');
  await p.waitForSelector('.mt', { state: 'attached' });
  await p.waitForTimeout(400);
  // Stasiun yang titiknya tertutup sasaran ketuk sebuah KA
  const st = await p.evaluate(() => {
    const box = document.getElementById('mpbox').getBoundingClientRect();
    return [...document.querySelectorAll('.ms[tabindex]')]
      .map((e) => {
        const r = e.getBoundingClientRect();
        return [e.getAttribute('aria-label').slice(8), r.x + r.width / 2, r.y + r.height / 2];
      })
      .filter(
        ([, x, y]) =>
          y > box.top + 10 &&
          y < box.bottom - 30 &&
          document.elementFromPoint(x, y)?.classList.contains('mt'),
      );
  });
  assert.ok(st.length > 3, 'ada stasiun yang tertutup KA');
  for (const [nama, x, y] of st.slice(0, 3)) {
    await p.mouse.click(x, y);
    assert.equal(await p.textContent('#ps b'), nama);
    assert.equal(await p.isVisible('#vs'), true);
    await p.goBack();
    await p.waitForSelector('#vp:not([hidden])');
    await p.waitForTimeout(350);
  }
  await p.context().close();
});

await check(
  'Mode Perjalanan: penandanya di semua menu; terlambat bisa diisi setelah tiba',
  async () => {
    const p = await lama();
    await p.locator('#aw .r').first().click();
    await p.click('.jm');
    await p.waitForSelector('#vj:not([hidden])');
    assert.equal(await p.isVisible('#jb'), false, 'halamannya sendiri sedang terbuka');
    for (const m of ['vc', 'vs', 'vp', 'vl']) {
      await p.click(`#mn [data-m="${m}"]`);
      assert.equal(await p.isVisible('#jb'), true, m);
    }
    await p.click('#jb');
    await maju(p, 75);
    assert.match(await p.textContent('#jt'), /^Anda sudah tiba di Sudirman$/);
    assert.match(await p.textContent('#jq'), /^Belum sampai/);
    await p.click('#jl [data-n="1"]');
    assert.match(await p.textContent('#jt'), /Sudirman/);
    assert.doesNotMatch(await p.textContent('#jt'), /sudah tiba/);
    assert.match(await p.textContent('#jn'), /^\d+ menit$/);
    await p.context().close();
  },
);

await check(
  'satu tombol biru penuh saat tidak ada jadwal; dini hari disebut malamnya',
  async () => {
    const p = await lama('00:30:00', '2026-12-09');
    assert.equal(await p.textContent('#tmr'), 'Sekarang · Malam Ini (jadwal 8 Desember)');
    await p.click('#go');
    await p.waitForSelector('.nila button');
    const biru = await p.evaluate(() => {
      const pri = getComputedStyle(document.getElementById('go')).backgroundColor;
      return [...document.querySelectorAll('#vc button')].filter(
        (e) => e.checkVisibility() && getComputedStyle(e).backgroundColor == pri,
      ).length;
    });
    assert.equal(biru, 1);
    await p.context().close();
  },
);

await check('papan ketik: yang difokus tidak tertutup menu bawah', async () => {
  const p = await lama();
  await p.click('#go');
  for (const m of ['vc', 'vs']) {
    await p.click(`#mn [data-m="${m}"]`);
    for (let i = 0; i < 18; i++) {
      await p.keyboard.press('Tab');
      const [nama, bawah, menu] = await p.evaluate(() => {
        const e = document.activeElement;
        const mn = document.getElementById('mn');
        if (e == document.body || mn.contains(e)) return ['', 0, 0];
        const r = e.getBoundingClientRect();
        return [
          e.textContent.slice(0, 30),
          Math.min(r.bottom, r.top + 60),
          mn.getBoundingClientRect().top,
        ];
      });
      assert.ok(bawah <= menu + 1, `${m}: ${nama} ${bawah} > ${menu}`);
    }
  }
  await p.context().close();
});

await check(
  'peta di atas formulir: selebar layar di tablet, dan tidak dimuat di ruang sempit',
  async () => {
    const t = await lama();
    await t.setViewportSize({ width: 768, height: 1024 });
    const k = await t.locator('#pta').boundingBox();
    assert.deepEqual([k.x, k.width], [0, 768]);
    assert.equal(await t.evaluate(() => document.documentElement.scrollWidth), 768);
    const f = await t.locator('#go').boundingBox();
    assert.deepEqual([f.x, f.width], [80, 608]);
    await t.context().close();
    // Layar kecil yang juga memuat pemberitahuan
    const p = await fresh('07:20:00', '2026-12-31', { viewport: { width: 390, height: 664 } });
    const minta = [];
    p.on('request', (r) => minta.push(r.url()));
    await p.evaluate(() => localStorage.setItem('jkrl_last', '{"a":"BKS","b":"SUD"}'));
    await muatUlang(p);
    await p.waitForSelector('.nbn');
    await p.clock.fastForward(2000);
    await p.waitForTimeout(300);
    assert.equal(await p.isVisible('#pta'), false);
    assert.ok(!minta.some((u) => /leaflet|geo\.|openstreetmap/.test(u)), 'peta tidak diunduh');
    // Tombol lin di menu Peta tetap 44 px di layar 360 px
    await p.setViewportSize({ width: 360, height: 740 });
    await p.click('#mn [data-m="vp"]');
    for (const e of await p.locator('#mpf button:visible').all())
      assert.ok((await e.boundingBox()).width >= 44);
    await p.context().close();
  },
);

await check(
  'tanpa sinyal: aplikasi terbuka dari salinan, lalu kembali normal saat tersambung',
  async () => {
    const c = await browser.newContext({
      viewport: { width: 390, height: 844 },
      serviceWorkers: 'allow',
    });
    const p = await c.newPage();
    p.on('pageerror', (e) => errors.push(String(e)));
    await p.goto(server.url);
    await p.waitForSelector('main:not(.booting)');
    await p.evaluate(() => navigator.serviceWorker.ready);
    await p.waitForFunction(() => navigator.serviceWorker.controller);
    assert.equal(await p.locator('.lur').count(), 0);
    await c.setOffline(true);
    await muatUlang(p);
    await p.waitForSelector('.lur');
    await jam(p);
    await p.fill('#t1', '07:00');
    await p.click('#go');
    assert.ok((await p.locator('#o .r').count()) > 3);
    await p.locator('#o .r summary').first().click();
    assert.ok(await p.locator('#o .r[open] ol.d li').count());
    await c.setOffline(false);
    await p.waitForSelector('.lur', { state: 'detached' });
    await c.close();
  },
);

await check(
  'Per Stasiun: arah rute terakhir paling atas, lalu yang berangkat lebih dahulu',
  async () => {
    const buka = async (st, last) => {
      const c = await browser.newContext({ viewport: { width: 360, height: 740 } });
      const p = await c.newPage();
      p.on('pageerror', (e) => errors.push(String(e)));
      await p.clock.install({ time: at('16:03:00', '2026-12-08') });
      await p.addInitScript(
        ([s, l]) => {
          localStorage.setItem('jkrl_st', JSON.stringify(s));
          if (l) localStorage.setItem('jkrl_last', JSON.stringify(l));
        },
        [st, last],
      );
      await p.goto(server.url);
      await p.waitForSelector('main:not(.booting)');
      await p.click('#mn [data-m="vs"]');
      await p.waitForSelector('#pbd .fb');
      return p;
    };
    const arah = (p) => p.locator('#pbd .fbh b').allTextContents();
    const jam1 = (p) =>
      p.$$eval('#pbd .fb', (l) => l.map((e) => e.querySelector('.ti')?.textContent || '99'));
    const urut = (a) => assert.deepEqual(a, [...a].sort());
    // Belum pernah mencari rute: menurut waktu berangkat
    const a = await buka('MRI');
    urut(await jam1(a));
    await a.context().close();
    // Bekasi–Sudirman: di Bekasi ke barat, di Sudirman pulang ke timur, juga di Jadwal Seharian
    const rute = { a: 'BKS', b: 'SUD' };
    for (const [st, re] of [
      ['BKS', /ke Kampung Bandan/],
      ['KLD', /ke Kampung Bandan/],
      ['SUD', /ke Bekasi/],
    ]) {
      const p = await buka(st, rute);
      assert.match((await arah(p))[0], re, st);
      urut((await jam1(p)).slice(1));
      // Urutannya tetap selama papan dibuka
      const mula = await arah(p);
      await p.clock.fastForward(600_000);
      await p.waitForFunction(() => document.querySelector('.fbc').textContent.startsWith('16.13'));
      assert.deepEqual(await arah(p), mula);
      await p.click('#pm [data-pm="L"]');
      await p.waitForSelector('#pp .tr');
      assert.match(await p.textContent('#pg .on'), re, st);
      await p.context().close();
    }
  },
);

await check('Per Stasiun: tidak ada yang bertumpuk di semua stasiun, 320 dan 360 px', async () => {
  const c = await browser.newContext({ viewport: { width: 320, height: 640 } });
  const p = await c.newPage();
  p.on('pageerror', (e) => errors.push(String(e)));
  await p.clock.install({ time: at('16:03:00', '2026-12-08') });
  await p.goto(server.url);
  await p.waitForSelector('main:not(.booting)');
  await p.evaluate(TUMPUK);
  await p.click('#mn [data-m="vs"]');
  await p.click('#ps');
  const semua = await p.$$eval('#pkl li[data-c]', (l) => [...new Set(l.map((e) => e.dataset.c))]);
  assert.ok(semua.length > 90, `${semua.length} stasiun`);
  await p.keyboard.press('Escape');
  for (const width of [320, 360]) {
    await p.setViewportSize({ width, height: 640 });
    const salah = await p.evaluate(async (l) => {
      const s = [];
      const $ = (x) => document.querySelector(x);
      const tunggu = async (f) => {
        while (!f()) await new Promise((r) => requestAnimationFrame(r));
      };
      for (const st of l) {
        await tunggu(() => $('#pk').hidden);
        $('#ps').click();
        $(`#pkl li[data-c="${st}"]`).click();
        await tunggu(() => $('#ps').dataset.c == st);
        for (const e of document.querySelectorAll('#pbd .fbr'))
          if (window.tumpuk(e)) s.push(st + ' ' + e.innerText);
        if (document.documentElement.scrollWidth > innerWidth) s.push(st + ' melebar');
      }
      return s;
    }, semua);
    assert.deepEqual(salah, [], `${width} px`);
  }
  await c.close();
});

await check(
  'Jadwal Seharian: satu arah tanpa pilihan, KA habis, dan sisa KA malam ini',
  async () => {
    const buka = async (jam, tgl, st) => {
      const c = await browser.newContext({ viewport: { width: 360, height: 740 } });
      const p = await c.newPage();
      p.on('pageerror', (e) => errors.push(String(e)));
      await p.clock.install({ time: at(jam, tgl) });
      await p.addInitScript((s) => localStorage.setItem('jkrl_st', JSON.stringify(s)), st);
      await p.goto(server.url);
      await p.waitForSelector('main:not(.booting)');
      await p.click('#mn [data-m="vs"]');
      await p.click('#pm [data-pm="L"]');
      await p.waitForSelector('#pp .hfl');
      return p;
    };
    // Merak: satu arah saja, dan KA terakhirnya sudah berangkat
    const m = await buka('21:30:00', '2026-12-08', 'MER');
    assert.equal(await m.locator('#pg button, #pg select').count(), 0);
    assert.match(await m.textContent('#pp .fbh'), /Lin Merak · ke Rangkasbitung/);
    assert.match(await m.textContent('#pp .hfl'), /KA Pertama \d\d\.\d\d.*KA Terakhir \d\d\.\d\d/);
    assert.match(await m.textContent('#pp .fbs'), /lagi hari ini\. KA pertama Rabu, 9 Desember/);
    await m.context().close();
    // Lewat tengah malam: KA yang belum berangkat malam ini dahulu, baru jadwal hari berikutnya
    const d = await buka('00:10:00', '2026-12-09', 'BKS');
    assert.deepEqual(await d.locator('#pp .hrb').allTextContents(), [
      'Masih Malam Ini',
      'Rabu, 9 Desember',
    ]);
    const jam = await d.$$eval('#pp .hrb, #pp .tr', (l) =>
      l.map((e) => e.querySelector('.ti')?.textContent || '|').join(' '),
    );
    assert.match(jam, /^\| 00\.\d\d .*\| 04\.\d\d /);
    assert.equal(await d.locator('#pp .tr.nxt').count(), 1);
    assert.match(await d.textContent('#pp .tr.nxt .stt'), /menit lagi|Segera|Sekarang/);
    await d.context().close();
  },
);

await check('Per Stasiun: KA terakhir yang masih sampai tujuan utama ikut ditandai', async () => {
  const p = await fresh('22:30:00', '2026-12-08');
  await p.click('#mn [data-m="vs"]');
  await p.click('#ps');
  await p.fill('#pkq', 'nambo');
  await p.keyboard.press('Enter');
  await p.click('#pm [data-pm="L"]');
  await p.waitForSelector('#pxb');
  await p.click('#pxb');
  assert.equal(await p.locator('#pp .kb.lo', { hasText: /^KA Terakhir$/ }).count(), 1);
  assert.equal(
    await p.locator('#pp .kb.lo', { hasText: /^KA Terakhir ke Jakarta Kota$/ }).count(),
    1,
  );
  await p.context().close();
});

// ===== Cari Jadwal di laptop: hasil sudah tampil dan satu kartu terbuka =====
const klender = async (hash = '#r=KLD-SUD', t = '16:34:05') => {
  const p = await fresh(t, '2026-12-08', { hash, viewport: { width: 1280, height: 720 } });
  await p.waitForSelector('#o .r');
  return p;
};
const bukaKartu = async (p) => {
  await p.locator('#o .r > summary').first().click();
  await p.waitForSelector('#o .r[open] .jm');
  // Petunjuk yang hanya muncul sekali
  if (await p.locator('.tip [data-tutup]').count()) await p.click('.tip [data-tutup]');
};
const kalimat = async (p, sel) =>
  (await p.locator(sel).first().textContent()).split(/ · |\. |Per/)[0];

await check('Cari Jadwal: mengganti rute langsung mencari dan menciutkan formulir', async () => {
  const p = await klender();
  const atas = async () => (await p.locator('#o .r').first().boundingBox()).y;
  const ciut = await atas();
  for (const ganti of [
    () => p.click('#sw'),
    async () => {
      await p.click('#b');
      await p.fill('#pkq', 'bogor');
      await p.keyboard.press('Enter');
    },
  ]) {
    await p.click('#fsm');
    assert.equal(await p.locator('#tmf').evaluate((d) => d.open), false, 'Waktu tetap dilipat');
    await ganti();
    await p.locator('#form').waitFor({ state: 'hidden' });
    assert.ok(Math.abs((await atas()) - ciut) <= 24, `${await atas()} dari ${ciut}`);
    assert.equal(await p.evaluate(() => document.activeElement.id), 'fsm');
  }
  assert.match(await p.textContent('#fsmt'), /^Sudirman → Bogor/);
  await p.context().close();
});

await check('Cari Jadwal: peta kembali ke rute sesudah mengikuti KA', async () => {
  const p = await klender();
  await p.waitForSelector('.mt');
  await bukaKartu(p);
  // Kedua ujung rute berada di dalam peta
  const utuh = () =>
    p.waitForFunction(() => {
      const m = document.querySelector('#mpbox').getBoundingClientRect();
      const e = [...document.querySelectorAll('#mpbox .rt')].map((x) => x.getBoundingClientRect());
      return e.length == 2 && e.every((r) => r.left > m.left - 60 && r.right < m.right + 60);
    });
  const hilang = () =>
    p.waitForFunction(() => {
      const m = document.querySelector('#mpbox').getBoundingClientRect();
      return [...document.querySelectorAll('#mpbox .rt')].some(
        (x) => x.getBoundingClientRect().right < m.left - 60,
      );
    });
  await utuh();
  await p.click('.jpt');
  await p.waitForSelector('#mif');
  await hilang();
  // Tombol peta bukan biru penuh: itu hanya milik Lihat Jadwal
  const latar = (s) => p.$eval(s, (e) => getComputedStyle(e).backgroundColor);
  assert.equal(await latar('#mif'), await latar('.jm'));
  assert.equal(await p.textContent('#mif'), 'Berhenti Mengikuti');
  await p.click('#mif');
  await utuh();
  // Kartu yang sama ditutup lalu dibuka lagi
  await p.click('#mif');
  await hilang();
  await p.locator('#o .r > summary').first().click();
  await p.locator('#o .r > summary').first().click();
  await utuh();
  await p.context().close();
});

await check('Cari Jadwal: satu kalimat posisi KA, di atas daftar, sampai KA tiba', async () => {
  const p = await klender();
  await p.waitForSelector('#o .posk');
  assert.equal(await kalimat(p, '#o .posk'), 'KA menuju Klender');
  await bukaKartu(p);
  assert.equal(await kalimat(p, '#o .r[open] .pre .pt'), 'KA menuju Klender');
  assert.equal(await p.locator('#o .posk').filter({ visible: true }).count(), 0);
  assert.equal(await p.locator('#vc').getByText('▼').filter({ visible: true }).count(), 0);
  await maju(p, 3); // hitung mundurnya "Berangkat sekarang"
  assert.equal(await kalimat(p, '#o .r[open] .pre .pt'), 'KA berangkat dari Klender');
  await maju(p, 2);
  assert.equal(await kalimat(p, '#o .r[open] .pre .pt'), 'KA menuju Jatinegara');
  assert.equal(await p.locator('#o .trs').count(), 0);
  await maju(p, 60);
  assert.match(await p.locator('#o .r[open] .pre .pt').textContent(), /^Stasiun sebelum Klender/);
  await p.context().close();
  // Rute dengan pindah KA: sekali saja, di atas daftar KA yang pertama
  const q = await klender('#r=KLD-BOO');
  await bukaKartu(q);
  assert.equal(await q.locator('#o .r[open] .trs').count(), 1);
  assert.equal(await kalimat(q, '#o .r[open] .trs'), 'KA menuju Klender');
  assert.equal(await q.locator('#o .posk').filter({ visible: true }).count(), 0);
  const [k, d] = [q.locator('#o .r[open] .trs'), q.locator('#o .r[open] ol.d').first()];
  assert.ok((await k.boundingBox()).y < (await d.boundingBox()).y);
  // Sesudah pindah, kalimatnya tentang KA kedua
  await maju(q, 24);
  assert.equal(await q.locator('#o .r[open] .trs').count(), 1);
  assert.match(await kalimat(q, '#o .r[open] .leg:last-of-type .trs'), /^KA (menuju|berhenti di) /);
  await q.context().close();
});

await check('Cari Jadwal: stasiun naik dan turun terlihat bersama di laptop kecil', async () => {
  const p = await klender();
  await bukaKartu(p);
  const [naik, turun] = [p.locator('#o .r[open] li.o'), p.locator('#o .r[open] li.x')];
  const [a, b] = [await naik.first().boundingBox(), await turun.first().boundingBox()];
  assert.ok(a.y > 0 && b.y + 40 <= 720, `Naik ${a.y}, Turun ${b.y}`);
  // Stasiun yang hanya dilewati: ikon saja, tetap bernama; stasiun turun: nama lengkap, semuanya sejajar
  const lewat = p.locator('#o .r[open] li.in:not(.e) .hub').first();
  assert.equal(await lewat.locator('.xc').count(), 0);
  assert.equal(await lewat.locator('.ic[aria-label="Lin Bogor"]').count(), 1);
  assert.match(await turun.first().locator('.hub').textContent(), /MRT Jakarta.*LRT Jabodebek/);
  const kiri = await p.$$eval('#o .r[open] li.x', ([e]) => {
    const r = document.createRange();
    r.selectNodeContents(e.querySelector('span').firstChild);
    return [r, e.querySelector('.xl'), e.querySelector('.xc')].map(
      (x) => x.getBoundingClientRect().left,
    );
  });
  assert.ok(Math.max(...kiri) - Math.min(...kiri) <= 1, kiri.join());
  await p.context().close();
  // Jumlah stasiun singgah ada di tombol pembukanya
  const q = await klender('#r=KLD-SUD', '16:40:00');
  await bukaKartu(q);
  assert.equal(await q.locator('#o .r[open] .dh').count(), 0);
  assert.equal(await q.locator('#o .r[open] li.in.more').textContent(), 'Lihat 3 Stasiun Singgah');
  await q.context().close();
});

await check('Cari Jadwal: fokus papan ketik kembali sesudah Kembali dan Maju', async () => {
  const p = await buka('16:34:05', '2026-12-08', { last: { a: 'KLD', b: 'SUD' }, baru: 'x' });
  await p.click('#go');
  await p.waitForSelector('#o .r');
  await p.goBack();
  await p.goForward();
  await p.waitForFunction(() => document.activeElement.id == 'fsm');
  // Kembali dari peta: ke tombol yang membukanya
  await bukaKartu(p);
  await p.focus('.jpt');
  await p.keyboard.press('Enter');
  await p.waitForSelector('#mif');
  await p.goBack();
  await p.waitForFunction(() => document.activeElement.matches('.jpt'));
  await p.context().close();
});

await check('tidak ada error konsol atau pelanggaran CSP', async () => {
  assert.deepEqual(errors, []);
});

await browser.close();
await server.close?.();
process.exit(0);
