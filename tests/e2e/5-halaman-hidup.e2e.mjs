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
  assert.equal(await p.locator('#vc .baru').count(), 0);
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
  assert.equal(await p.locator('.sapa, #vc .baru').count(), 0);
  await p.context().close();
});

await check('Hal Baru pada Aplikasi: hanya di Bantuan, tidak di halaman utama', async () => {
  const p = await buka('07:10:00', '2026-12-08', { last: { a: 'BKS', b: 'SUD' } });
  await p.waitForSelector('.posk');
  assert.equal(await p.locator('#vc .baru').count(), 0);
  assert.match(await p.textContent('#vc [data-foot]'), /Aplikasi tidak resmi/);
  assert.match(await p.textContent('#vc [data-foot]'), /Versi \d+\.\d+(\.\d+)?$/);
  assert.equal(await p.locator('.sapa').count(), 0);
  await p.locator('[data-go=vh]').first().click();
  const b = p.locator('#vh .baru');
  assert.equal(await b.locator('li').first().isVisible(), false);
  await b.locator('summary').click();
  assert.equal(await b.locator('li').first().isVisible(), true);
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
  assert.equal(await p.textContent('.posk'), 'KA mendekati BekasiPerkiraan menurut jadwal');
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
  assert.match(teks, /^KA (mendekati|berhenti di|berangkat dari|ini berawal dari) /);
  assert.equal(/Perkiraan/.test(teks), /^KA (mendekati|berhenti)/.test(teks));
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

const tersimpan = (p) => p.evaluate(() => JSON.parse(localStorage.jkrl_catat || '[]'));
const CATAT = [
  ['2026-11-18', 'BKS', 'MRI', 28],
  ['2026-12-07', 'BKS', 'SUD', 34],
  ['2026-12-07', 'SUD', 'BKS', 36],
  ['2026-12-08', 'BKS', 'SUD', 35, [['5047', 'K', 'BKS', 'SUD', 445, 480]]],
  ['2026-12-08', 'BKS', 'BOO', 100, [['5051', 'ZZ', 'BKS', 'BOO', 1, 2]]], // KA rusak: perjalanannya tetap dihitung
  ['rusak', 'BKS', 'BOO', 100],
  ['2026-12-08', 'XXX', 'BOO', 100],
];
const catatan = (tgl, catat = CATAT, ls = {}) =>
  buka('10:00:00', tgl, { catat, last: { a: 'BKS', b: 'MRI' }, baru: 'x', ...ls });

await check('catatan: tercatat sekali saat tiba, diberitahukan, dan bisa dihapus', async () => {
  const p = await jalan();
  await p.click('.jm');
  await p.waitForSelector('#vj:not([hidden])');
  assert.ok(await p.locator('#jct').isHidden());
  for (let k = 0; k < 40 && !/sudah tiba/.test(await p.textContent('#jt')); k++) await maju(p, 5);
  await maju(p, 5);
  assert.match(await p.textContent('#jct > b'), /^Perjalanan pertama Anda tercatat$/);
  const [x, ...lain] = await tersimpan(p);
  assert.equal(lain.length, 0);
  // Nomor KA, lin, stasiun, dan jamnya ikut disimpan; lamanya jumlah lama tiap KA
  assert.ok(x[4].length > 0);
  for (const k of x[4]) assert.ok(k.length == 6 && /^\w+$/.test(k[0]) && k[5] > k[4]);
  assert.equal(
    x[3],
    x[4].reduce((s, k) => s + k[5] - k[4], 0),
  );
  await p.click('#jcb');
  assert.ok(await p.locator('#jct').isHidden());
  assert.equal((await tersimpan(p)).length, 0);
  await p.getByRole('button', { name: 'Urungkan' }).click();
  assert.equal((await tersimpan(p)).length, 1);
  await p.click('#jcl');
  await p.waitForSelector('#vk:not([hidden])');
  await p.reload();
  await p.waitForSelector('#kb');
  assert.equal((await tersimpan(p)).length, 1);
  await p.context().close();
});

await check('catatan: belum ada perjalanan tetap mudah ditemukan dan dijelaskan', async () => {
  const p = await catatan('2026-12-08', []);
  assert.match(await p.textContent('#kb'), /Terisi sendiri setiap kali Anda tiba/);
  await p.click('#kb');
  assert.match(await p.textContent('#kk'), /Belum ada perjalanan.*Mulai Perjalanan/);
  await p.click('#kc');
  assert.ok(await p.locator('#vc').isVisible());
  await p.context().close();
});

await check('catatan: kalender, rincian tanggal, hapus satu, dan urungkan', async () => {
  const p = await catatan('2026-12-08');
  assert.match(await p.textContent('#kb small'), /^4 perjalanan bulan ini$/);
  await p.focus('#kb');
  await p.keyboard.press('Enter');
  assert.equal(await p.textContent('.ct-ks .ct-kj'), '4 perjalanan dalam 2 hari');
  assert.match(await p.textContent('.ct-kr small'), /^Rute utama, 3 perjalanan$/);
  assert.equal(await p.locator('.ct-kt [data-t]').count(), 31);
  const hari = (t) => p.locator(`[data-t="2026-12-${t}"]`);
  assert.match(
    await hari('08').getAttribute('aria-label'),
    /^Selasa, 8 Desember, hari ini, 2 perjalanan$/,
  );
  assert.ok(await hari('09').isDisabled());
  assert.match(await p.textContent('#kd'), /07\.25–08\.00.*KA 5047/);
  await hari('07').click();
  assert.equal(await p.locator('#kd li').count(), 2);
  await p.locator('#kd li button').first().click();
  assert.equal(await p.locator('#kd li').count(), 1);
  // Hanya satu yang hilang; yang rusak pun tidak ikut terbuang
  assert.equal((await tersimpan(p)).length, CATAT.length - 1);
  await p.getByRole('button', { name: 'Urungkan' }).click();
  assert.deepEqual(await tersimpan(p), CATAT);
  await p.click('.ct-kr');
  await p.waitForSelector('#o .r');
  assert.match(await p.textContent('#fsmt'), /Bekasi|Sudirman/);
  await p.context().close();
});

await check('catatan: ganti bulan, cerita bulan, dan tampilan setahun', async () => {
  const p = await catatan('2026-12-20');
  await p.click('#kb');
  const cerita = await p.locator('.ct-kf li').allTextContents();
  assert.ok(cerita.length <= 3);
  assert.match(cerita[0], /^Pertama kali tercatat di Sudirman dan Bogor$/);
  assert.match(cerita.at(-1), /^Sampai tanggal yang sama bulan lalu: 1 perjalanan$/);
  await p.click('.ct-kb1 [aria-label="Bulan sebelumnya"]');
  assert.equal(await p.textContent('.ct-kb1 h3'), 'November 2026');
  assert.equal(await p.locator('.ct-kt [data-t]').count(), 30);
  assert.ok(await p.locator('.ct-kb1 [aria-label="Bulan sebelumnya"]').isDisabled());
  await p.click('.ct-kthn');
  assert.equal(await p.textContent('.ct-kb1 h3'), '2026');
  assert.equal(await p.textContent('.ct-ks .ct-kj'), '5 perjalanan dalam 3 hari');
  assert.equal(await p.locator('.ct-kbl button:enabled').count(), 2);
  await p.click('.ct-kbl [data-b="2026-11"]');
  assert.equal(await p.textContent('.ct-kb1 h3'), 'November 2026');
  await p.context().close();
});

await check('catatan: hapus semua menyebut jumlahnya, bisa dibatalkan dan diurungkan', async () => {
  const p = await catatan('2026-12-08');
  await p.click('#kb');
  await p.click('#kx button');
  assert.match(await p.textContent('#kx p'), /^Hapus 5 perjalanan dari perangkat ini\?$/);
  await p.click('#kx [data-x="2"]');
  assert.equal((await tersimpan(p)).length, CATAT.length);
  await p.click('#kx button');
  await p.click('#kx [data-x="3"]');
  assert.equal((await tersimpan(p)).length, 0);
  assert.match(await p.textContent('#kk'), /Belum ada perjalanan/);
  await p.getByRole('button', { name: 'Urungkan' }).click();
  assert.equal((await tersimpan(p)).length, CATAT.length);
  await p.context().close();
});

await check(
  'catatan: jejak stasiun tergambar, dan daftarnya tetap ada tanpa data peta',
  async () => {
    const p = await catatan('2026-12-08');
    await p.click('#kb');
    await p.waitForSelector('#kj svg');
    assert.equal(await p.locator('#kj circle').count(), 4);
    assert.match(
      await p.textContent('#kj'),
      /di 4 stasiun.*Kontributor OpenStreetMap.*Bekasi 5 kali/,
    );
    await p.context().close();
    const q = await catatan('2026-12-08');
    await q.route(/geo\.\w+\.json/, (r) => r.abort());
    await q.click('#kb');
    assert.match(await q.textContent('#kj'), /Bekasi 5 kali/);
    assert.equal(await q.locator('#kj svg').count(), 0);
    await q.context().close();
  },
);

await check('catatan: perjalanan yang ditinggalkan ditanyakan dahulu', async () => {
  for (const [jawab, n] of [
    ['Ya, Catat', 1],
    ['Tidak', 0],
  ]) {
    const p = await catatan('2026-12-09', [], {
      jalan: { m: 35, d: '2026-12-08', late: [], legs: [['5047', 5, 14, 'BKS', 'SUD']] },
    });
    await p.waitForSelector('#kt:not([hidden])');
    assert.match(
      await p.textContent('#kt p'),
      /^Jadi naik Bekasi → Sudirman pada Selasa, 8 Desember\?$/,
    );
    assert.equal((await tersimpan(p)).length, 0);
    await p.click(`#kt >> text="${jawab}"`);
    assert.ok(await p.locator('#kt').isHidden());
    assert.equal((await tersimpan(p)).length, n);
    await p.context().close();
  }
});

await check('catatan: kilas tahun dan bulan ditawarkan sekali', async () => {
  const p = await catatan('2027-01-02');
  assert.match(await p.textContent('#kb'), /^Kilas 2026Paling sering Bekasi ⇄ Sudirman$/);
  await p.click('#kb');
  assert.equal(await p.textContent('.ct-kb1 h3'), '2026');
  assert.match(await p.textContent('.ct-kf'), /Catatan pertama Anda Rabu, 18 November/);
  await p.click('#kc');
  assert.match(await p.textContent('#kb'), /^Catatan PerjalananTerakhir /);
  await p.context().close();
  const nov = [2, 3, 4, 5, 6].map((d) => [`2026-11-0${d}`, 'BKS', 'SUD', 35]);
  const q = await catatan('2026-12-02', nov);
  assert.match(await q.textContent('#kb'), /^Kilas November/);
  await q.context().close();
  const r = await catatan('2026-12-09', nov); // lewat tanggal 7: tidak ditawarkan lagi
  assert.match(await r.textContent('#kb'), /^Catatan Perjalanan/);
  await r.context().close();
});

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
  assert.equal(await nama.count(), 10);
  for (const e of await nama.all()) assert.ok(await e.isVisible());
  const [x, y] = [p.locator('#mpf button').nth(1), p.locator('#mpf button').last()];
  assert.equal((await x.boundingBox()).y, (await y.boundingBox()).y, 'satu baris');
  // Laptop kecil: dua baris, enam lalu lima
  await p.setViewportSize({ width: 1280, height: 800 });
  const ys = await p
    .locator('#mpf button')
    .evaluateAll((l) => l.map((e) => Math.round(e.getBoundingClientRect().top)));
  assert.equal(ys.filter((v) => v == ys[0]).length, 6);
  assert.equal(new Set(ys).size, 2, 'dua baris');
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
    const warna = () => p.$eval('#aw .uta .cd', (e) => getComputedStyle(e).backgroundColor);
    assert.match(await sisa(), /Berangkat 4 menit lagi$/);
    const biasa = await warna();
    await p.clock.runFor(45_000); // 17.44.05
    assert.match(await sisa(), /Segera berangkat, 3 menit lagi$/);
    assert.equal(await p.getAttribute('.gl', 'data-l'), '4 menit');
    await p.waitForFunction(
      (w) => getComputedStyle(document.querySelector('#aw .uta .cd')).backgroundColor != w,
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
