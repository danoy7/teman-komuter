import assert from 'node:assert/strict';
import {
  akhiri,
  at,
  browser,
  check,
  ctx,
  fakeTiles,
  jam,
  openForm,
  page,
  pick,
  server,
  tenang,
  tiles,
  waktu,
} from './alat.mjs';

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
  assert.equal(await page.locator('.ms').count(), 134);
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
  // Arti tanda cukup satu baris sampai dibuka
  assert.equal(await page.isVisible('#mks'), false);
  await page.click('#mka');
  assert.match(await page.innerText('#mks'), /Pudar: tidak dilayani/);
  await page.click('#mka');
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
  // Ketuk stasiun: KA berikutnya tampil di peta; tombol Jadwal membuka papan stasiun itu
  await page.locator('.ms[aria-label="Stasiun Bekasi"]').dispatchEvent('click');
  assert.match(await page.textContent('#mpi .mis'), /^Bekasi$/);
  assert.equal(await page.isVisible('#vs'), false);
  await page.click('#mjs');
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
  // Peta tetap tampil di setiap menu, dan tombol Jadwal pada stasiun di peta membuka papan di panel kiri.
  for (const m of ['vs', 'vl', 'vc']) {
    await q.click(`#mn [data-m="${m}"]`);
    assert.ok((await q.isVisible('#' + m)) && (await q.isVisible('#mpbox')), m);
  }
  await q.locator('.ms[aria-label="Stasiun Bekasi"]').dispatchEvent('click');
  await q.click('#mjs');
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
  assert.equal(await page.locator('#lns .lnc').count(), 10);
  assert.match(await page.textContent('#lns .hwt'), /Rata-rata.*Sibuk Pagi 06\.00–09\.00\d+ menit/);
  assert.equal(await page.locator('#lns .ov').count(), 0);
  assert.equal(await page.locator('#lns .hwt').count(), 10); // Priok dan Bandara satu kalimat; Merak, Walahar, dan Garut daftar jam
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
  assert.match(await page.innerText('#lns .lnc .lsum'), /^Kini tiap ±\d+ menit di Bogor$/);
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

await check('KA acara tampil pada malam acara saja, termasuk lewat tengah malam', async () => {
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
  const klb = '#o .r[data-no="D1/10008"]';
  // Kamis 31 Desember 23.50 dan Jumat 1 Januari 00.10: malam operasi yang sama.
  for (const [d, t] of [
    ['2026-12-31', '23:50:00'],
    ['2027-01-01', '00:10:00'],
  ]) {
    const { c, p } = await open(d, t);
    assert.equal(await p.locator(klb).count(), 1, d);
    assert.match(await p.textContent(klb), /00\.35[\s\S]*02\.04/);
    await p.locator(klb + ' > summary').click();
    assert.match(await p.textContent(klb + ' .tg'), /KA Tambahan Tahun Baru/);
    // Pemberitahuan bertanggal 31 tetap tampil sampai hari operasi berakhir pukul 03.00.
    assert.match(await p.textContent('#nban'), /Acara Malam/);
    // Memilih jenis hari lain berarti bukan malam ini: KA itu tidak ikut.
    await p.evaluate(() => document.querySelector('#day [data-d="L"]').click());
    assert.equal(await p.locator(klb).count(), 0);
    await c.close();
  }
  for (const [d, t] of [
    ['2026-12-30', '23:50:00'],
    ['2027-01-01', '23:50:00'],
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
    assert.match(
      await page.textContent('#s'),
      /^\d+ jadwal, dari yang waktu tibanya paling dekat$/,
    );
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
    /^KA mendekati Citayam · perkiraan\. Stasiun sebelum Depok$/,
  );
  assert.equal(await p3.locator('#o details.r[open] .trs').count(), 0);
  assert.ok(
    (await p3.locator('#o details[open] li.lw').count()) > 0,
    'stasiun terlewati diredupkan',
  );
  await p3.locator('#o details.r').first().locator(':scope > summary').click();
  await tenang(p3);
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
  // peta: kesepuluh lin dalam dua baris, lima sebaris; nama stasiun di atas ikon KRL
  await p.click('#mn [data-m="vp"]');
  await p.waitForSelector('.mt');
  const tops = await p
    .locator('#mpf button:visible')
    .evaluateAll((l) => l.map((e) => Math.round(e.getBoundingClientRect().top)));
  assert.equal(tops.length, 10);
  assert.equal(new Set(tops).size, 2, 'saringan lin bukan dua baris');
  assert.equal(tops.filter((y) => y == tops[0]).length, 5);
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
    await tenang(p5);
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
    const akhir = baris.match(/Tetap di Kereta sampai (Bekasi|Cikarang|Manggarai)/)[1];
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
  await tenang(p5);
  assert.equal(await card.locator('li.lw').count(), 0);
  assert.equal(await card.locator('.trn').count(), 0);
  assert.match(
    await card.locator('details.pre > summary').textContent(),
    /^KA belum berangkat dari Jakarta Kota · berangkat pukul 16\.12, 7 menit lagi\. Stasiun sebelum Cikini$/,
  );
  assert.equal(await card.locator('.trs').count(), 0);
  await p5.close();
});

await akhiri();
