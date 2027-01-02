// Aplikasi tetap bisa dipakai saat keadaannya tidak ideal: unduhan putus, penyimpanan penuh, isi yang rusak, huruf sangat
// besar, dan mode kontras tinggi.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { akhiri, at, browser, check, errors, fakeTiles, lama, pw, server } from './alat.mjs';

const dist = (f) => readFileSync(new URL('../../dist/' + f, import.meta.url));
const html = String(dist('index.html'));
const versi = JSON.parse(dist('data/version.json'));
const JENIS = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'text/json' };
// Server tiruan yang bisa menerbitkan versi baru: ubah(alamat) memberi isi lain, atau null untuk sambungan yang putus.
const terbit = async () => {
  const s = { ubah: () => undefined };
  const web = createServer((q, a) => {
    const u = q.url.slice(1) || 'index.html';
    const baru = s.ubah(u);
    if (baru === null) return q.socket.destroy();
    try {
      const isi = baru ?? dist(u);
      a.writeHead(200, { 'content-type': JENIS[u.split('.').pop()] || 'image/svg+xml' }).end(isi);
    } catch {
      a.writeHead(404).end();
    }
  });
  await new Promise((ok) => web.listen(0, '127.0.0.1', ok));
  s.url = `http://localhost:${web.address().port}/`;
  s.tutup = () => web.close();
  return s;
};

for (const [nama, ubah] of [
  [
    'jadwal',
    (u) =>
      u == 'data/version.json'
        ? JSON.stringify({ ...versi, file: 'jadwal.aaaaaaaa.json' })
        : /aaaaaaaa/.test(u)
          ? null
          : undefined,
  ],
  [
    'aplikasi',
    (u) =>
      u == 'index.html'
        ? html.replace(/app\.\w+\.js/, 'app.aaaaaaaa.js')
        : /aaaaaaaa/.test(u)
          ? null
          : undefined,
  ],
])
  await check(`versi ${nama} baru terputus di tengah: versi lama tetap terbuka`, async () => {
    const s = await terbit();
    const c = await browser.newContext({ serviceWorkers: 'allow' });
    await fakeTiles(c);
    const p = await c.newPage();
    await p.goto(s.url);
    await p.waitForSelector('main:not(.booting)');
    await p.evaluate(() => navigator.serviceWorker.ready);
    await p.waitForFunction(() => navigator.serviceWorker.controller);
    s.ubah = ubah;
    await p.reload();
    await p.waitForSelector('main:not(.booting)');
    await c.setOffline(true);
    await p.reload();
    await p.waitForSelector('main:not(.booting)');
    await c.close();
    s.tutup();
  });

await check('kunjungan pertama tanpa berkas aplikasi: ada tautan Coba Lagi', async () => {
  const c = await browser.newContext();
  let putus = true;
  await c.route('**/assets/app.*.js', (r) => (putus ? r.abort() : r.continue()));
  await fakeTiles(c);
  const p = await c.newPage();
  await p.goto(server.url);
  const a = p.locator('#boot a');
  assert.equal(await a.isVisible(), false);
  await a.waitFor({ timeout: 15000 }); // sesudah 10 detik, tanpa skrip
  assert.ok((await a.boundingBox()).height >= 44);
  putus = false;
  await a.click();
  await p.waitForSelector('main:not(.booting)');
  await c.close();
});

await check('hasil kosong: dicari lagi begitu KA berikutnya kurang dari 1 jam', async () => {
  const p = await lama('11:30:00', '2027-01-04', { last: { a: 'RK', b: 'MER' } });
  await p.click('#go');
  const kosong = await p.textContent('#s');
  assert.match(kosong, /berikutnya berangkat/);
  const [, h, m] = kosong.match(/berikutnya berangkat pukul (\d\d)\.(\d\d)/);
  const t = +at(`${h}:${m}:00`, '2027-01-04');
  const ke = async (menit) => {
    await p.clock.setSystemTime(new Date(t + menit * 60000));
    await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await p.clock.runFor(61000);
  };
  await ke(-80);
  assert.equal(await p.locator('#o .r').count(), 0);
  await ke(-40);
  assert.ok(await p.locator('#o .r').count());
  assert.ok((await p.locator('#o .r').first().innerText()).includes(`${h}.${m}`));
  await p.context().close();
});

await check('dini hari: rute memutar yang tiba lebih awal ikut ditawarkan', async () => {
  const p = await lama('05:00:00', '2027-01-04', { last: { a: 'KPB', b: 'MRI' } });
  const awal = (await p.locator('#aw .uta').innerText()).replace(/\s+/g, ' ');
  assert.match(awal, /05\.01.*05\.38.*Memutar lewat Pasar Senen/);
  await p.click('#go');
  const isi = (await p.locator('#o').innerText()).replace(/\s+/g, ' ');
  assert.match(isi, /05\.01.*05\.38.*Memutar lewat Pasar Senen.*05\.53.*06\.22/);
  await p.context().close();
});

await check('Surabaya Pasar Turi: waktu tiba, bukan waktu berangkat lagi', async () => {
  const p = await lama('13:30:00', '2027-01-04', { last: { a: 'LMG', b: 'SBI' } });
  await p.click('#go');
  const r = p.locator('#o .r', { hasText: 'KA 470' });
  assert.match((await r.innerText()).replace(/\s+/g, ' '), /14\.38/);
  await r.locator('summary').first().click();
  assert.doesNotMatch(await p.locator('#o .r[open] ol.d').last().innerText(), /15\.17/);
  await p.context().close();
});

await check('penyimpanan penuh: pengguna diberi tahu saat perjalanan dimulai', async () => {
  const p = await lama('08:00:00', '2027-01-04', { last: { a: 'BKS', b: 'SUD' } });
  await p.evaluate(() => {
    window.Storage.prototype.setItem = () => {
      throw Error('penuh');
    };
  });
  await p.click('#go');
  await p.locator('#o .r summary').first().click();
  await p.locator('.r[open] .jm').click();
  assert.match(await p.textContent('#ju'), /Penyimpanan penuh atau diblokir/);
  await p.context().close();
});

await check('Catatan Perjalanan: catatan bertanggal rusak dilewati', async () => {
  const p = await lama('08:00:00', '2027-01-04', {
    catat: [
      ['2027-13-45', 'BKS', 'SUD', 30],
      ['2027-01-02', 'BKS', 'SUD', 35],
    ],
  });
  await p.click('#kb');
  await p.waitForSelector('#vk:not([hidden])');
  assert.match(await p.textContent('#kk'), /Bekasi/);
  await p.context().close();
});

await check('aplikasi tidak resmi: tertulis di bawah setiap menu dan Bantuan', async () => {
  const p = await lama('08:00:00', '2027-01-04', {});
  for (const v of ['vc', 'vs', 'vp', 'vl']) {
    await p.click(`#mn [data-m=${v}]`);
    const f = p.locator(`#${v} [data-foot]`);
    await f.waitFor();
    assert.match(await f.innerText(), /Aplikasi tidak resmi/, v);
  }
  await p.click('#vl [data-go=vh]');
  assert.match(await p.locator('#vh [data-foot]').innerText(), /Aplikasi tidak resmi/);
  await p.context().close();
});

await check('Daftar Lin: grafik per jam memuat KA sebelum pukul 04.00', async () => {
  const p = await lama('08:00:00', '2027-01-05', {});
  await p.click('#mn [data-m=vl]');
  await p.click('#vl [data-w="Jawa Timur"]');
  const jam1 = (l) => p.locator(`.lnc[data-l=${l}] .lsp i`).first().getAttribute('data-h');
  assert.equal(await jam1('U'), '2');
  await p.click('#vl [data-w="Jabodetabek"]');
  assert.equal(await jam1('K'), '4');
  await p.context().close();
});

await check('kontras tinggi: pilihan aktif dan tombol bergaris tepi', async () => {
  const p = await lama('08:00:00', '2027-01-04', {}, { forcedColors: 'active' });
  const garis = (s) =>
    p.locator(s).evaluate((e) => {
      const { outlineStyle, outlineWidth } = window.getComputedStyle(e);
      return outlineStyle == 'solid' ? parseFloat(outlineWidth) : 0;
    });
  assert.equal(await garis('#mn [data-m=vc]'), 3);
  assert.equal(await garis('#mn [data-m=vs]'), 1);
  await p.context().close();
});

await check('huruf browser 200%: jumlah jadwal dan letak KA tidak tertutup', async () => {
  for (const px of [24, 28, 32]) {
    const besar = await pw.chromium.launch({
      args: [`--blink-settings=defaultFontSize=${px}`],
    });
    const c = await besar.newContext({
      viewport: { width: 390, height: 844 },
      serviceWorkers: 'block',
    });
    await fakeTiles(c);
    const p = await c.newPage();
    await p.clock.install({ time: at('07:20:00', '2027-01-04') });
    await p.goto(server.url + '#r=BKS-SUD');
    await p.waitForSelector('#o .r');
    const tindih = await p.evaluate(() => {
      const kotak = (e) => {
        const r = document.createRange();
        r.selectNodeContents(e);
        return r.getBoundingClientRect();
      };
      const kena = (a, b) =>
        a.right > b.left + 1 &&
        b.right > a.left + 1 &&
        a.bottom > b.top + 1 &&
        b.bottom > a.top + 1;
      const x = [];
      if (kena(kotak(document.querySelector('#s')), kotak(document.querySelector('.dlm'))))
        x.push('jumlah jadwal');
      for (const e of document.querySelectorAll('.posk'))
        if (e.checkVisibility())
          for (const s of e.querySelectorAll('small span')) {
            const k = e.querySelector('small').getBoundingClientRect();
            const q = kotak(s);
            if (
              q.top < k.bottom - 2 &&
              (kena(q, kotak(e.firstElementChild)) || q.left < k.left - 1)
            )
              x.push('letak KA: ' + e.innerText);
          }
      return x;
    });
    assert.deepEqual(tindih, [], px + ' px');
    await besar.close();
  }
});

await check('browser lama: gaya tanpa color-mix dimuat, warna dan petanya tetap sama', async () => {
  const warna = async (tiru) => {
    const c = await browser.newContext({ viewport: { width: 390, height: 664 } });
    await fakeTiles(c);
    const p = await c.newPage();
    p.on('pageerror', (e) => errors.push(String(e)));
    if (tiru) {
      await p.addInitScript(() => {
        const asli = CSS.supports.bind(CSS);
        CSS.supports = (...x) => !/color-mix/.test(x.join()) && asli(...x);
        delete Array.prototype.findLast;
        delete Array.prototype.findLastIndex;
      });
      // Deklarasi yang tidak dikenal dibuang browser lama
      for (const f of ['app', 'jalan', 'leaflet'])
        await c.route(`**/assets/${f}.*.css`, async (r) => {
          const isi = await (await r.fetch()).text();
          await r.fulfill({
            contentType: 'text/css',
            body: isi.replace(/[\w-]+:[^;{}]*(color-mix\(|\d[sd]vh)[^;{}]*;?/g, ''),
          });
        });
    }
    await p.clock.install({ time: at('12:00:00') });
    await p.goto(server.url);
    await p.waitForSelector('main:not(.booting)');
    assert.equal(await p.locator('link[href*="assets/lama."]').count(), tiru ? 1 : 0);
    if (tiru)
      await p.waitForFunction(() =>
        [...document.styleSheets].some((x) => x.href?.includes('/lama.')),
      );
    await p.click('#mn [data-m="vl"]');
    await p.waitForSelector('#lns details.lnc');
    await p.click('#lns details.lnc > summary');
    await p.waitForSelector('#lns .hsel');
    await p.click('#mn [data-m="vp"]');
    await p.waitForSelector('#mpbox .mt', { state: 'attached' });
    const r = await p.evaluate(() => {
      const g = (s, k) => getComputedStyle(document.querySelector(s))[k];
      return {
        kepala: g('.hd', 'backgroundImage') != 'none',
        peta: document.querySelector('#mpbox').clientHeight,
        menu: g('#mn [aria-current], #mn [aria-selected="true"], #mn .on', 'backgroundColor'),
      };
    });
    await c.close();
    return r;
  };
  const [baru, lawas] = await Promise.all([warna(false), warna(true)]);
  assert.equal(lawas.kepala, true);
  assert.ok(lawas.peta >= 180, `tinggi peta ${lawas.peta}`);
  const angka = (w) =>
    w
      .match(/[\d.]+/g)
      .slice(0, 3)
      .map((x) => Math.round(/srgb/.test(w) ? x * 255 : +x));
  angka(lawas.menu).forEach((x, i) =>
    assert.ok(Math.abs(x - angka(baru.menu)[i]) < 2, `${lawas.menu} bukan ${baru.menu}`),
  );
});

await akhiri();
