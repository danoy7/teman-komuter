import assert from 'node:assert/strict';
import {
  muatUlang,
  akhiri,
  at,
  browser,
  buka,
  check,
  ctx,
  fakeTiles,
  fresh,
  jam,
  openForm,
  pw,
  server,
  tenang,
  wakeUp,
  waktu,
} from './alat.mjs';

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
    assert.match(await p7.textContent('#day .on'), /Akhir Pekan/);
    await openForm(p7);
    await jam(p7);
    await p7.fill('#t1', '23:30');
    await p7.fill('#t2', '23:59');
    await p7.click('#go');
    assert.match(
      await p7.textContent('#s'),
      /KA terakhir sudah berangkat pukul 2\d\.\d\d\. KA pertama berangkat pukul 0\d\.\d\d pada Sabtu, 26 Desember/,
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
  await tenang(p9); // kartu utama berpindah dari layar awal ke tempatnya di hasil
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
  // Lama perjalanan dan lencana tidak menimpa nama stasiun
  await q.locator('#o details[open] li.more button').first().click();
  const tumpuk = await q.locator('#o details[open] ol.d > li:visible').evaluateAll(
    (l) =>
      l.filter((li) => {
        const [n, e] = [li.querySelector(':scope > span'), li.querySelector(':scope > em')];
        if (!n || !e) return false;
        const [x, y] = [n.getBoundingClientRect(), e.getBoundingClientRect()];
        return (
          x.right > y.left + 1 &&
          y.right > x.left + 1 &&
          x.bottom > y.top + 1 &&
          y.bottom > x.top + 1
        );
      }).length,
  );
  assert.equal(tumpuk, 0, 'nama stasiun tertimpa');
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
  await p.fill('#pkq', 'makassar');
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
  await muatUlang(p);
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
    assert.equal(await p.textContent('#mif'), 'Berhenti mengikuti KA');
    // Jarak penanda KA dari tengah ruang di atas kartu rincian
    const off = async () => {
      await tenang(p, true);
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
    await tenang(p);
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
  assert.equal(await p.locator('.bts').count(), 6);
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
    await tenang(p);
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
    await tenang(p);
    if (m == 'vl') await p.click('#lns details.lnc > summary');
    await lebar(m);
  }
  await p.click('#mn [data-m="vc"]');
  await p.click('#nban .nbn');
  await tenang(p);
  await lebar('pemberitahuan');
  await c.close();
};
await check('semua ukuran layar: pemilih stasiun utuh dan tidak ada yang terpotong', async () => {
  for (let i = 0; i < LAYAR.length; i += 5) await Promise.all(LAYAR.slice(i, i + 5).map(layar));
});

const TIMUR = { last: { a: 'BBT', b: 'SGU' }, wil: 'Jawa Timur' };
await check('pemilih ditutup tanpa memilih: wilayah peta kembali ke wilayah rute', async () => {
  const p = await buka('12:40:00', '2027-01-04', TIMUR);
  const wil = () => p.evaluate(() => JSON.parse(localStorage.getItem('jkrl_wil')));
  const jabodetabek = () => p.click('#pks .wil >> text=Jabodetabek');
  for (const tutup of [() => p.click('#pkx'), () => p.keyboard.press('Escape'), () => p.goBack()]) {
    await p.click('#a');
    await jabodetabek();
    await tutup();
    await p.waitForSelector('#pk', { state: 'hidden' });
    assert.equal(await p.textContent('#a b'), 'Babat');
    assert.equal(await wil(), 'Jawa Timur');
    await p.waitForSelector('.ml.nk', { state: 'attached' });
  }
  // Asal di wilayah lain sudah dipilih, tetapi tujuannya tidak
  await p.click('#a');
  await jabodetabek();
  await p.fill('#pkq', 'Bekasi');
  await p.click('#pkl li[data-c="BKS"]');
  await p.waitForSelector('#pk', { state: 'visible' });
  await p.click('#pkx');
  assert.equal(await p.textContent('#a b'), 'Babat');
  assert.equal(await wil(), 'Jawa Timur');
  await p.context().close();
});

await check(
  'pemilih stasiun: nama stasiun terlihat di ponsel mendatar dan saat mengetik',
  async () => {
    for (const [width, height, n] of [
      [663, 240, 1],
      [752, 280, 2],
      [750, 342, 2],
      [360, 330, 1], // ponsel tegak, papan ketik terbuka
    ]) {
      const p = await buka('12:40:00', '2027-01-04', TIMUR, { viewport: { width, height } });
      await p.click('#a');
      await tenang(p);
      const utuh = await p.evaluate(() => {
        const s = document.querySelector('#pks').getBoundingClientRect();
        return [...document.querySelectorAll('#pkl li[data-c]')].filter((e) => {
          const r = e.getBoundingClientRect();
          return r.top >= s.top - 1 && r.bottom <= Math.min(s.bottom, innerHeight) + 1;
        }).length;
      });
      assert.ok(utuh >= n, `${width}x${height}: ${utuh} stasiun`);
      assert.ok(await p.locator('#pkq').isVisible());
      await p.context().close();
    }
  },
);

await check('ponsel mendatar dengan huruf 200%: menu tetap di kiri', async () => {
  const c = await browser.newContext({ viewport: { width: 752, height: 280 } });
  await fakeTiles(c);
  const p = await c.newPage();
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } });
  await p.goto(server.url);
  await p.waitForSelector('main:not(.booting)');
  const m = await p.locator('#mn').boundingBox();
  const isi = await p.locator('#vc').boundingBox();
  assert.ok(m.width < 120 && m.x + m.width <= isi.x, JSON.stringify([m, isi]));
  await c.close();
});

await check('layar sempit: ikon lin tetap di dalam kartu', async () => {
  const q = await buka('12:40:00', '2027-01-04', TIMUR, { viewport: { width: 320, height: 583 } });
  const lewat = await q.evaluate(() => {
    const k = document.querySelector('.route').getBoundingClientRect();
    const r = [...document.querySelectorAll('.route .ics > *')].map((e) =>
      e.getBoundingClientRect(),
    );
    return [r.length, Math.max(...r.map((x) => x.right)) - k.right];
  });
  assert.ok(lewat[0] > 5 && lewat[1] <= 0, String(lewat));
  await q.context().close();
});

// Tujuan yang panjang membuat bilah perjalanan dua baris, seperti pada huruf perangkat yang lebih lebar
const kartuKa = async (b) => {
  const p = await buka(
    '07:20:00',
    '2027-01-04',
    { last: { a: 'BKS', b } },
    { viewport: { width: 360, height: 672 } },
  );
  await p.click('#go');
  await p.locator('#o details.r > summary').first().click();
  await p.click('#o .jm');
  await p.click('#mn [data-m="vp"]');
  await p.waitForSelector('#mpi .mic');
  await tenang(p);
  const r = await p.evaluate(() => {
    const t = (s) => document.querySelector(s).getBoundingClientRect();
    const s = document.querySelector('#mpi .ktd small');
    return {
      kartu: t('#mpi .mic').bottom,
      menu: t('#mn').top,
      terpotong: s.scrollWidth > s.clientWidth,
      cubit: getComputedStyle(document.querySelector('#mpi .mic')).touchAction,
      gelap: getComputedStyle(document.documentElement).colorScheme,
    };
  });
  assert.ok(r.kartu <= r.menu, `${b}: ${r.kartu} > ${r.menu}`);
  assert.equal(r.terpotong, false);
  assert.equal(r.cubit, 'pan-x pan-y');
  assert.match(r.gelap, /only/);
  await p.context().close();
};
await check(
  'peta di ponsel: kartu KA Anda utuh di atas menu, juga saat bilah perjalanan tinggi',
  () => Promise.all(['SUD', 'BST'].map(kartuKa)),
);

await akhiri();
