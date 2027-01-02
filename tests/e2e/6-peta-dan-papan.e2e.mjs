import assert from 'node:assert/strict';
import {
  buka,
  fakeTiles,
  TUMPUK,
  akhiri,
  at,
  browser,
  check,
  diam,
  errors,
  fresh,
  jam,
  lama,
  maju,
  muatUlang,
  server,
  tenang,
  waktu,
} from './alat.mjs';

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
  // Stasiun yang titiknya tertutup sasaran ketuk sebuah KA. Dihitung ulang tiap kali: keretanya terus bergerak.
  const tertutup = () =>
    p.evaluate(() => {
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
  // Dari agak jauh supaya banyak stasiun yang tertutup KA
  await p.waitForSelector('#mpi .kta');
  for (let i = 0; i < 3; i++) {
    await diam(p, '.leaflet-map-pane');
    await p.click('#zo');
  }
  const sudah = [];
  while (sudah.length < 3) {
    await tenang(p);
    await diam(p, '.leaflet-map-pane');
    const [nama, x, y] = (await tertutup()).find((s) => !sudah.includes(s[0])) ?? [];
    assert.ok(nama, 'ada stasiun yang tertutup KA');
    await p.mouse.click(x, y);
    await p.waitForSelector('#mjs');
    assert.equal(await p.textContent('#mpi .mis'), nama);
    sudah.push(nama);
    await p.click('#mix');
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
    // Sisa waktu dan garis kemajuannya maju sendiri
    assert.match(await p.textContent('#jb .jbs'), /^(\d+ menit lagi|Sekarang)$/);
    const maju0 = await p.$eval('#jb', (e) => +e.style.getPropertyValue('--v'));
    await maju(p, 20);
    const maju1 = await p.$eval('#jb', (e) => +e.style.getPropertyValue('--v'));
    assert.ok(maju0 < 0.2 && maju1 > maju0 && maju1 < 1, `${maju0} ke ${maju1}`);
    await p.click('#jb');
    await maju(p, 55);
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
    await p.waitForLoadState('networkidle');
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
    assert.ok(await p.$eval('.hi img', (e) => e.decode().then(() => e.naturalWidth)), 'logo');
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
    assert.match(
      await m.textContent('#pp .fbs'),
      /^KA pertama \d jam( \d+ menit)? lagi\s*Rabu, 9 Desember pukul 0\d\.\d\d$/,
    );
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

await check(
  'peta tanpa sinyal: pesannya jelas dan petunjuknya tidak menutupi peta kosong',
  async () => {
    const c = await browser.newContext({
      viewport: { width: 390, height: 844 },
      serviceWorkers: 'allow',
    });
    await fakeTiles(c);
    const q = await c.newPage();
    await q.goto(server.url);
    await q.waitForSelector('main:not(.booting)');
    await q.waitForFunction(() => navigator.serviceWorker.controller);
    await c.setOffline(true);
    await q.click('#mn [data-m="vp"]');
    await q.waitForSelector('#mpm button');
    assert.match(await q.textContent('#mpm'), /^Peta belum tersimpan di perangkat ini\./);
    assert.equal(await q.locator('[data-tip=peta]').count(), 0, 'petunjuk menunggu peta siap');
    await c.setOffline(false);
    await q.click('#mpm button');
    await q.waitForSelector('[data-tip=peta]');
    assert.equal(await q.isVisible('#mpm'), false);
    await c.close();
  },
);

await check(
  'peta di atas formulir: paling banyak empat gambar peta; jam, nomor, dan arah KA di atas menu',
  async () => {
    // Dari Cikarang, tujuan KA-nya "Kampung Bandan via Manggarai", dua baris di layar sempit
    for (const [width, height, a = 'BKS', nama = 'Bekasi'] of [
      [360, 640],
      [360, 640, 'CKR', 'Cikarang'],
      [375, 667],
      [375, 667, 'CKR', 'Cikarang'],
      [390, 664],
      [390, 844],
      [430, 932],
    ]) {
      const p = await buka(
        '07:20:00',
        '2026-12-08',
        { last: { a, b: 'SUD' }, baru: '2027-01-03' },
        { viewport: { width, height } },
      );
      // Tanpa pemberitahuan: di layar pendek, barisnya membuat petanya tidak tampil.
      await p.route('**/data/pemberitahuan.json', (r) => r.fulfill({ json: { items: [] } }));
      await muatUlang(p);
      await p.waitForSelector('#ptx .mt', { state: 'attached' });
      assert.ok((await p.locator('#ptx .leaflet-tile').count()) <= 4, `${width}x${height}`);
      const peta = await p.locator('#ptx').boundingBox();
      const st = await p.locator(`#ptx .ms[aria-label="Stasiun ${nama}"]`).boundingBox();
      assert.ok(st.x > peta.x && st.x + st.width < peta.x + peta.width, 'stasiun asal terlihat');
      // Garis posisi KA di bagian bawah kartu boleh tertutup sampai halaman digulir
      const garis = await p.locator('#aw .uta .posg').boundingBox();
      const menu = await p.locator('#mn').boundingBox();
      assert.ok(garis.y <= menu.y + 1, `${width}x${height}: ${garis.y} > ${menu.y}`);
      await p.context().close();
    }
  },
);

await check(
  'Per Stasiun: KA yang berangkat melaju keluar sekali, dan tidak bila animasi dimatikan',
  async () => {
    for (const reducedMotion of ['no-preference', 'reduce']) {
      const p = await fresh('07:20:10', '2027-01-06', { reducedMotion });
      await p.evaluate(() => {
        window.pergi = [];
        new MutationObserver((l) => {
          for (const x of l)
            for (const e of x.addedNodes)
              if (e.classList?.contains('pgi')) window.pergi.push(e.dataset.no);
        }).observe(document.getElementById('pbd'), { childList: true, subtree: true });
      });
      await p.click('#mn [data-m="vs"]');
      await p.waitForSelector('#pbd .fbr');
      // Satu baris dibuka: garis dan posisi KA ada di dalamnya
      const no = await p.locator('#pbd .fbr').nth(1).getAttribute('data-no');
      await p.locator('#pbd .fbr > summary').nth(1).click();
      const pos = p.locator(`#pbd .fbr[data-no="${no}"] .pbk`);
      await pos.locator('.posg i svg').waitFor();
      assert.match(await pos.locator('.posk').textContent(), /^KA /);
      const awal = await p.locator('#pbd .fbr').first().getAttribute('data-no');
      assert.deepEqual(await p.evaluate(() => window.pergi), []);
      for (
        let i = 0;
        i < 20 && (await p.locator(`#pbd .fbr:not(.pgi)[data-no="${awal}"]`).count());
        i++
      )
        await p.clock.runFor(60_000);
      const pergi = await p.evaluate(() => window.pergi);
      if (reducedMotion == 'reduce') assert.deepEqual(pergi, []);
      else assert.ok(pergi.includes(awal), pergi.join());
      await p.waitForFunction(() => !document.querySelector('.pgi'));
      await p.context().close();
    }
  },
);

await check('Per Stasiun: Segera menyebut menitnya, sama dengan di halaman awal', async () => {
  const p = await fresh('07:20:10', '2027-01-06');
  await p.click('#mn [data-m="vs"]');
  await p.click('#ps');
  await p.fill('#pkq', 'manggarai');
  await p.click('#pkl li[data-c="MRI"]');
  const l = await p.locator('#pbd .stt.sg').allTextContents();
  assert.ok(l.length > 0);
  for (const x of l) assert.match(x, /^Segera, [123] menit$/);
  await p.context().close();
});

await check('peta: kartu KA menyebut sisa waktu ke stasiun yang dituju', async () => {
  const p = await fresh('07:20:10', '2027-01-06');
  await p.click('#mn [data-m="vp"]');
  await p.waitForSelector('.mt');
  await p.locator('.mt').first().dispatchEvent('click');
  const t = await p.textContent('#mpi .mis');
  assert.match(t, /^Tiba di \S.* (\d+ menit lagi|sekarang)$/);
  // Tanpa rute milik pengguna, yang disebut stasiun berikutnya
  assert.ok(
    (await p.textContent('#mpi .ktg')).includes(t.match(/^Tiba di (.*?) (\d|sekarang)/)[1]),
  );
  // Penanda ketuk yang tidak terlihat tidak ikut dianimasikan
  await p.clock.runFor(3000);
  assert.equal(
    await p.evaluate(
      () => document.getAnimations().filter((a) => a.effect.target.closest('.mt')).length,
    ),
    0,
  );
  await p.context().close();
});

await check(
  'peta: dasarnya abu-abu, jalurnya lembut, dan KA sewarna linnya bertepi gelap',
  async () => {
    const p = await fresh('07:20:10', '2027-01-06');
    await p.click('#mn [data-m="vp"]');
    await p.waitForSelector('.mt');
    assert.match(
      await p.$eval('#mpbox .leaflet-tile-pane', (e) => getComputedStyle(e).filter),
      /^grayscale\(1\)/,
    );
    const pekat = () =>
      p.$$eval('#mpbox .leaflet-overlay-pane path', (l) =>
        [...new Set(l.map((e) => e.getAttribute('stroke-opacity')))].sort(),
      );
    assert.deepEqual(await pekat(), ['0.55']);
    await p.click('#mpf [data-l="B"]');
    assert.deepEqual(await pekat(), ['0.15', '0.7'], 'lin yang dipilih lebih tegas');
    // Hanya KA Lin Bogor yang tergambar: badannya merah, tepinya gelap, tidak ada lagi atap perak.
    const warna = await p.evaluate(() => {
      const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
      const badan = rgb('#E21F26');
      const perak = rgb(getComputedStyle(document.documentElement).getPropertyValue('--bd').trim());
      const c = document.querySelector('.mtc');
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      const n = { badan: 0, tepi: 0, perak: 0 };
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 250) continue;
        const sama = (w) => w.every((v, j) => Math.abs(v - d[i + j]) < 4);
        if (sama(badan)) n.badan++;
        else if (sama(perak)) n.perak++;
        // tepinya kurang dari satu piksel, jadi tercampur dengan warna di sebelahnya
        else if (Math.max(d[i], d[i + 1], d[i + 2]) < 130) n.tepi++;
      }
      return n;
    });
    assert.ok(warna.badan > 100 && warna.tepi > 20, JSON.stringify(warna));
    assert.ok(warna.perak < warna.badan / 20, JSON.stringify(warna));
    // Gaya kolom pilihan stasiun (.sel) tidak menambahkan panah pada KA yang dipilih
    await p.locator('.mt').first().dispatchEvent('click');
    assert.equal(await p.$eval('.mt.sel', (e) => getComputedStyle(e, '::after').content), 'none');
    await p.context().close();
  },
);

await akhiri();
