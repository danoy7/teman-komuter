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
    assert.match(
      await p.textContent('#jf'),
      /^Lalu pindah ke KA \S+ pukul 17\.38, .*sampai di Bogor pukul \d\d\.\d\d$/,
    );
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

await check(
  'Mode Perjalanan: angka sisa waktu tetap besar dan jelas saat menit berganti',
  async () => {
    const p = await jalan();
    await p.click('.jm');
    await p.waitForSelector('#vj:not([hidden])');
    const periksa = async (tahap) => {
      await maju(p, 1);
      await p.waitForSelector('#js .gl');
      await tenang(p);
      const [angka, sekitar] = await p.evaluate(() =>
        ['#js .gl', '#js .jsw'].map((s) => {
          const { fontSize, color } = getComputedStyle(document.querySelector(s));
          return fontSize + color;
        }),
      );
      assert.equal(angka, sekitar, tahap);
      assert.match(angka, /^24px/);
    };
    await maju(p, 5);
    await periksa('di dalam KA');
    await maju(p, 21);
    await periksa('bersiap turun');
    await p.context().close();
  },
);

await check(
  'Mode Perjalanan: letak KA, langkah berikutnya, dan waktu sampai di kartu utama',
  async () => {
    const p = await jalan({ viewport: { width: 360, height: 640 } });
    await p.click('.jm');
    await p.waitForSelector('#vj:not([hidden])');
    assert.match(await p.textContent('#jz'), /^KA .+Bekasi$/);
    assert.match(
      await p.textContent('#jf'),
      /^Turun di Manggarai pukul 17\.\d\d, sampai di Bogor pukul 18\.\d\d$/,
    );
    // Belum tertinggal: KA penggantinya cukup satu baris, dan bisa dibuka
    assert.equal(await p.isVisible('#jw button'), false);
    await p.click('#jw summary');
    assert.equal(await p.isVisible('#jw button'), true);
    // Pada menit keberangkatan, kartu ini dan Per Stasiun sama-sama menulis "Sekarang"
    await maju(p, 2);
    assert.equal(await p.textContent('#js .jsw'), 'Sekarang');
    const no = (await p.textContent('#jt')).match(/KA (\S+)/)[1];
    await p.click('#mn [data-m="vs"]');
    assert.equal(await p.textContent(`#pbd .fbr[data-no="${no}"] .stt`), 'Sekarang');
    await p.click('#jb');
    await maju(p, 6);
    const letak = (await p.textContent('#jz')).match(/^KA (mendekati|berhenti di) ([^·]+) /);
    assert.ok(letak, await p.textContent('#jz'));
    assert.ok((await p.textContent('#jd .trs')).includes(letak[2]), 'kartu dan daftar sama');
    assert.ok((await p.locator('#jg .lalu').count()) > 0, 'stasiun yang sudah lewat terisi');
    const kartu = await p.locator('#jp').boundingBox();
    const menu = await p.locator('#mn').boundingBox();
    assert.ok(kartu.y + kartu.height < menu.y, 'seluruh kartu terlihat tanpa menggulir');
    await p.context().close();
  },
);

await check('Mode Perjalanan: KA Belum Datang, Saya Sudah Naik, dan Samakan stasiun', async () => {
  const p = await jalan();
  await p.click('.jm');
  await p.waitForSelector('#vj:not([hidden])');
  assert.equal(await p.locator('#jy *').count(), 0, 'belum waktunya berangkat');
  await maju(p, 2);
  await p.click('[data-y="tahan"]');
  await maju(p, 4);
  assert.match(await p.textContent('#jt'), /^Menunggu KA \S+ di Bekasi$/);
  assert.equal(await p.textContent('#js .jsw'), 'Terlambat 4 menit');
  assert.match(await p.textContent('#jz'), /^Belum datang, menurut Anda/);
  assert.equal(
    await p.locator('#jd .trs').count(),
    0,
    'daftar tidak menganggap KA sudah berangkat',
  );
  assert.equal(
    await p.evaluate(() => document.querySelector('#jg i').style.getPropertyValue('--v')),
    '-0.5',
  );
  await p.reload(); // tetap menunggu, dan keterlambatannya tetap dihitung
  await p.waitForSelector('#vj:not([hidden])');
  await maju(p, 1);
  assert.equal(await p.textContent('#jn'), '5 menit');
  await p.click('[data-y="naik"]');
  assert.match(await p.textContent('#jt'), /^Turun di Manggarai, \d stasiun lagi$/);
  assert.equal(await p.textContent('#jn'), '4 menit');
  await maju(p, 9);
  // Penumpang melihat KA-nya ternyata baru berhenti di Kranji
  const kranji = await p.locator('#jy option', { hasText: 'Kranji' }).getAttribute('value');
  await p.selectOption('#jy select', kranji);
  assert.match(await p.textContent('#jz'), /^KA mendekati Cakung/, 'langkah sesudah Kranji');
  assert.match(await p.textContent('#jn'), /^1\d menit$/);
  assert.equal(await p.inputValue('#jy select'), '', 'siap dipakai lagi');
  await p.context().close();
});

await check('Mode Perjalanan: keterlambatan sama di Peta dan Per Stasiun', async () => {
  const p = await jalan();
  await p.click('.jm');
  await p.waitForSelector('#vj:not([hidden])');
  const no = (await p.textContent('#jt')).match(/KA (\S+)/)[1];
  for (let i = 0; i < 5; i++) await p.click('#jl [data-n="1"]');
  assert.match(await p.textContent('#js .br'), /^Berangkat pukul \d\d\.\d\d, terlambat 5 menit$/);
  await p.click('#mn [data-m="vs"]');
  const baris = p.locator(`#pbd .fbr[data-no="${no}"]`);
  await baris.locator('.tlt').waitFor();
  assert.equal(await p.locator('#pbd .ut').count(), 1, 'hanya satu KA yang berlatar penuh');
  assert.match(await baris.textContent(), /^17\.07.*Terlambat 5 menit, isian Anda/);
  await baris.locator('summary').click();
  assert.match(await baris.locator('ol li').first().textContent(), /^17\.07/);
  await p.click('#jb');
  await maju(p, 14);
  const [, stasiun] = (await p.textContent('#jz')).match(/^KA (?:mendekati|berhenti di) ([^·]+) /);
  await p.click('#mn [data-m="vp"]');
  await p.locator(`.mt[data-no="${no}"]`).dispatchEvent('click');
  await p.waitForSelector('#mpi .mis');
  assert.ok((await p.textContent('#mpi')).includes(stasiun), await p.textContent('#mpi'));
  assert.match(await p.textContent('#mpi'), /Terlambat 5 menit, menurut isian Anda/);
  // Perjalanan diakhiri: Peta kembali ke jadwal
  await p.click('#jb');
  await p.click('#je');
  await p.click('#mn [data-m="vp"]');
  await maju(p, 1);
  assert.doesNotMatch(await p.textContent('#mpi'), /Terlambat/);
  await p.context().close();
});

await check(
  'Mode Perjalanan: waktu pindah singkat, KA yang lebih awal, dan KA terakhir',
  async () => {
    const p = await jalan();
    await p.click('.jm');
    await p.waitForSelector('#vj:not([hidden])');
    const tambah = (n) =>
      p.evaluate((n) => {
        while (n--) document.querySelector('#jl [data-n="1"]').click();
      }, n);
    assert.doesNotMatch(await p.textContent('#jf'), /hanya/);
    await tambah(3);
    assert.match(await p.textContent('#jf'), /waktu pindah hanya [1-3] menit/);
    await maju(p, 12);
    assert.match(
      await p.textContent('#jw'),
      /^Jika tertinggal KA \S+, penggantinya KA \S+ pukul 17\.46/,
    );
    assert.equal(await p.locator('#jw button').count(), 0, 'belum ada yang perlu diganti');
    await p.context().close();
    // Rute langsung: KA yang ditunggu terlambat sampai didahului KA sesudahnya
    const q = await fresh('21:00:00', '2026-12-08', { hash: '#r=KLD-SUD' });
    await q.locator('#o .r:not(.gone) summary').first().click();
    await q.click('.jm');
    await q.waitForSelector('#vj:not([hidden])');
    const berangkat = async () => (await q.textContent('#js')).match(/pukul (\d\d\.\d\d)/)[1];
    let awal = '';
    for (let i = 0; i < 40 && !awal; i++) {
      await q.click('#jl [data-n="1"]');
      const w = await q.textContent('#jw');
      const lain = w.match(/KA \S+ pukul (\d\d\.\d\d)/)[1];
      if (/lebih awal/.test(w)) awal = w;
      assert.equal(lain < (await berangkat()), !!awal, w);
    }
    assert.match(awal, /^Ada KA yang lebih awal: KA/);
    assert.equal(await q.isVisible('#jw button'), true);
    await q.context().close();
    const z = await fresh('23:50:00', '2026-12-08', { hash: '#r=JAKK-BOO' });
    await z.locator('#o .r:not(.gone) summary').last().click();
    await z.locator('.jm').last().click();
    await z.waitForSelector('#vj:not([hidden])');
    assert.equal(await z.textContent('#jw'), 'KA terakhir ke Bogor hari ini.');
    await z.context().close();
  },
);

await check('Mode Perjalanan: Urungkan, dan rute baru saat terlewat atau salah KA', async () => {
  const p = await jalan();
  await p.click('.jm');
  await p.waitForSelector('#vj:not([hidden])');
  const judul = () => p.textContent('#jt');
  const awal = await judul();
  assert.equal(await p.isVisible('#jr'), false, 'belum naik');
  await p.click('#jw summary');
  await p.click('#jw button');
  assert.notEqual(await judul(), awal);
  await p.click('#ju button');
  assert.equal(await judul(), awal);
  await p.click('#je');
  assert.equal(await p.isVisible('#jb'), false);
  await p.click('#ju button');
  await p.waitForSelector('#vj:not([hidden])');
  assert.equal(await judul(), awal);
  await p.click('#je');
  await p.clock.runFor(6100);
  assert.equal(await p.locator('#ju *').count(), 0, 'hilang sesudah 6 detik');
  await p.context().close();
  const q = await jalan();
  await q.click('.jm');
  await maju(q, 40);
  const lama = await q.textContent('#jt');
  await q.click('#jr');
  await q.fill('#pkq', 'Tebet');
  await q.locator('#pkl li[data-c="TEB"]').click();
  assert.match(await q.textContent('#jt'), /^Naik ke KA \S+ di Tebet$/);
  assert.equal(await q.textContent('#jh'), 'Perjalanan ke Bogor');
  assert.match(await q.textContent('#ju'), /^Rute baru dari Tebet\./);
  await q.click('#ju button');
  assert.equal(await q.textContent('#jt'), lama);
  await q.context().close();
});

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
  const q = await fresh('01:50:00', '2026-12-09');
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
  // Rutenya hanya lewat Manggarai, tetapi dari Bekasi ada KA searah lewat Pasar Senen: jalurnya menyertai tujuan KA
  const q = await fresh('09:18:00', '2026-12-08', { hash: '#r=BKS-MRI' });
  await q.waitForSelector('#o .r');
  assert.match(
    await q.locator('#o .kix').first().textContent(),
    /^C? ?KA \S+ (tujuan )?→ (Kampung Bandan|Angke) via Manggarai$/,
  );
  await q.context().close();
  // Semua KA lewat jalur yang sama: kartu tetap ringkas
  const s = await fresh('09:18:00', '2026-12-08', { hash: '#r=MRI-BOO' });
  await s.waitForSelector('#o .r');
  assert.equal(await s.locator('.via').count(), 0);
  await s.context().close();
});

await akhiri();
