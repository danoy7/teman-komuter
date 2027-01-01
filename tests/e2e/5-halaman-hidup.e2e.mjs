import assert from 'node:assert/strict';
import {
  akhiri,
  at,
  browser,
  buka,
  check,
  fakeTiles,
  fresh,
  jalan,
  jam,
  lama,
  maju,
  rute,
  server,
  waktu,
} from './alat.mjs';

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
  assert.equal(await p.textContent('.posk'), 'KA menuju BekasiPerkiraan menurut jadwal');
  // Garis kedatangan: tiga stasiun terakhir dan stasiun naik; kereta maju menurut jadwal, tanpa melintas berulang
  assert.equal(await p.locator('.posg b').count(), 4);
  assert.equal(await p.locator('.posg b.tuju').count(), 1);
  const letak = () => p.$eval('.posg i', (e) => +e.style.getPropertyValue('--v'));
  const berulang = () =>
    p.evaluate(() =>
      document
        .getAnimations()
        .filter((a) => a.effect.getTiming().iterations == Infinity && a.playState == 'running')
        .map((a) => a.animationName),
    );
  assert.deepEqual(await berulang(), ['denyut']);
  const v = await letak();
  assert.ok(v > 0.3 && v <= 1, v);
  await maju(p, 0.25);
  assert.ok((await letak()) > v || (await letak()) == 1);
  await p.emulateMedia({ reducedMotion: 'reduce' });
  assert.deepEqual(await berulang(), []);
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
  assert.equal(await p.textContent('#mif'), 'Berhenti mengikuti KA');
  assert.ok((await p.textContent('#mpi')).includes(`KA ${no} →`));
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

await check(
  'hitung mundur berganti tepat pada menitnya, lalu KA berikutnya menggantikan',
  async () => {
    const p = await lama('17:43:20', '2027-01-06');
    const sisa = () => p.textContent('#aw .uta .cd');
    const warna = () => p.$eval('#aw .uta .cd', (e) => getComputedStyle(e).color);
    assert.match(await sisa(), /Berangkat 4 menit lagi$/);
    const biasa = await warna();
    await p.clock.runFor(45_000); // 17.44.05
    assert.match(await sisa(), /Segera berangkat, 3 menit lagi$/);
    assert.equal(await p.getAttribute('.gl', 'data-l'), '4 menit');
    await p.waitForFunction(
      (w) => getComputedStyle(document.querySelector('#aw .uta .cd')).color != w,
      biasa,
    );
    const y = (await p.locator('#aw .uta').boundingBox()).y;
    await maju(p, 4); // 17.48.10: KA 17.47 sudah berangkat
    await p.waitForFunction(() => document.querySelectorAll('#aw .uta').length == 1);
    assert.match(await p.textContent('#aw .uta'), /17\.53/);
    assert.ok(
      Math.abs((await p.locator('#aw .uta').boundingBox()).y - y) < 1,
      'kartu tidak bergeser',
    );
    assert.equal(await p.textContent('.posk span'), 'KA ini berawal dari Bekasi');
    assert.equal(await p.locator('.posg b').count(), 1);
    await p.context().close();
  },
);

await check('KA Berikutnya menyebut jam sibuk, akhir pekan, dan jarak antar-KA', async () => {
  for (const [t, d, teks] of [
    ['07:20:00', '2027-01-06', /^KA tiap ±\d+ menit · jam sibuk$/],
    ['12:10:00', '2027-01-06', /^KA tiap ±\d+ menit$/],
    ['17:20:00', '2027-01-09', /^KA tiap ±\d+ menit · akhir pekan$/],
    ['17:20:00', '2027-01-01', /^KA tiap ±\d+ menit · libur nasional$/],
    ['01:30:00', '2027-01-06', /^$/],
  ]) {
    const p = await buka(
      t,
      d,
      { last: { a: 'BKS', b: 'SUD' }, baru: 'x' },
      { viewport: { width: 360, height: 640 } },
    );
    await p.waitForSelector('#aw h2');
    assert.match(await p.textContent('.irm'), teks, t + d);
    // Tetap sebaris dengan judulnya; bila hurufnya lebar, jenis waktunya yang tidak tampil, bukan jarak antar-KA
    const h2 = await p.locator('#aw h2').boundingBox();
    assert.ok(h2.height < 30, `tinggi judul ${h2.height}`);
    if (await p.locator('.irm span').count()) {
      const jeda = await p.locator('.irm span').first().boundingBox();
      assert.ok(
        jeda.y >= h2.y - 1 && jeda.y + jeda.height <= h2.y + h2.height + 1,
        'jeda terlihat',
      );
      assert.ok(jeda.x + jeda.width <= 345, 'jeda tidak terpotong');
    }
    await p.context().close();
  }
});

await check(
  'ketukan: Tukar dan Lihat Jadwal bergerak sekali, dan tidak bila animasi dimatikan',
  async () => {
    const jumlah = (p, sel, wadah) =>
      p.evaluate(
        ([s, w]) => {
          document.querySelector(s).click();
          return document
            .getAnimations()
            .filter((a) => !a.animationName && !a.transitionProperty && a.effect.target.closest(w))
            .length;
        },
        [sel, wadah],
      );
    const p = await lama('17:40:00', '2027-01-06');
    assert.equal(await jumlah(p, '#sw', '#a, #b'), 2);
    assert.deepEqual(await rute(p), ['Sudirman', 'Bekasi']);
    assert.ok((await jumlah(p, '#go', '#o')) > 1);
    await p.context().close();
    const q = await lama('17:40:00', '2027-01-06');
    await q.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(await jumlah(q, '#sw', '#a, #b'), 0);
    assert.equal(await jumlah(q, '#go', '#o'), 0);
    assert.ok(await q.locator('#o .r').count());
    await q.context().close();
  },
);

await check(
  'langit: warnanya memudar saat waktunya berganti, bukan saat aplikasi dibuka',
  async () => {
    const p = await lama('18:29:10', '2027-01-06');
    const pudar = () =>
      p.evaluate(
        () => document.getAnimations().filter((a) => /^--hd/.test(a.transitionProperty)).length,
      );
    assert.equal(await pudar(), 0);
    await p.clock.runFor(70_000);
    assert.equal(await p.getAttribute('html', 'data-langit'), 'malam');
    assert.equal(
      await p.getAttribute('meta[name="theme-color"]', 'content'),
      await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--hd1')),
    );
    await p.waitForFunction(
      () =>
        getComputedStyle(document.querySelector('.hd')).getPropertyValue('--hd1') ==
        getComputedStyle(document.documentElement).getPropertyValue('--hd1'),
    );
    await p.context().close();
  },
);

await akhiri();
