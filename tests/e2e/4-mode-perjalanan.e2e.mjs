import assert from 'node:assert/strict';
import { TUMPUK, akhiri, check, fresh, jalan, maju, openForm, tenang, waktu } from './alat.mjs';

await check('Mode Perjalanan: posisi KA langsung tampil saat halamannya dibuka', async () => {
  const p = await jalan();
  await maju(p, 5);
  await p.locator('#o .r .jm').first().click();
  assert.ok((await p.locator('#jd .trn, #jd .sgm, #jd .fill').count()) > 0);
  await p.context().close();
});

await check(
  'Mode Perjalanan: garis perjalanan di kartu utama, terlihat tanpa menggulir, dan hemat',
  async () => {
    const p = await jalan({ viewport: { width: 360, height: 640 } });
    await p.click('.jm');
    await p.waitForSelector('#vj:not([hidden])');
    const letak = () =>
      p.evaluate(() => +document.querySelector('#jg i').style.getPropertyValue('--v'));
    const titik = () => p.locator('#jg b').count();
    assert.equal(await titik(), 4, 'menunggu: tiga stasiun terakhir dan stasiun naik');
    await maju(p, 9);
    const g = await p.locator('#jg').boundingBox();
    const menu = await p.locator('#mn').boundingBox();
    assert.ok(g.y > 0 && g.y + g.height < menu.y, `garis di ${g.y}`);
    assert.ok((await titik()) > 4, 'di dalam KA: dari stasiun naik sampai stasiun turun');
    const a = await letak();
    await maju(p, 6);
    const b = await letak();
    assert.ok(a > 0 && b > a && b < 1, `${a} ${b}`);
    // Paling banyak satu gerak berulang, dan tidak ada yang menggerakkan tata letak
    const ulang = () =>
      p.evaluate(() => {
        const l = document
          .getAnimations()
          .filter((x) => x.effect.getComputedTiming().iterations == Infinity)
          .filter((x) => x.effect.target.closest('#vj'));
        return l.map((x) => x.animationName);
      });
    assert.ok((await ulang()).length <= 1, (await ulang()).join());
    // Sisa waktu bergulir sekali saat menitnya berganti
    await maju(p, 1);
    assert.match(await p.getAttribute('#js .gl', 'data-l'), /^\d+ menit$/);
    await p.emulateMedia({ reducedMotion: 'reduce' });
    assert.deepEqual(await ulang(), []);
    await p.context().close();
  },
);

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
    await tenang(q);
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

await akhiri();
