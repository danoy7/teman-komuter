// Kebutuhan pengguna baru dan lama: jangan salah naik, waktu pindah KA, sudah di dalam KA, nama tempat, dan pasang aplikasi.
import assert from 'node:assert/strict';
import { akhiri, buka, check, fresh, lama, maju, muatUlang, waktu } from './alat.mjs';

const cari = async (hash, t, o = {}) => {
  const p = await fresh(t, '2027-01-06', { hash, ...o });
  await p.waitForSelector('#o .r');
  return p;
};
const kartu = async (p) => {
  await p.locator('#o > .r > summary').first().click();
  await p.waitForSelector('#o .r[open] .jm');
};
const muat = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

await check(
  'jangan salah naik: KA bertujuan sama yang memutar, sampai KA itu berangkat',
  async () => {
    const p = await cari('#r=BKS-SUD', '07:28:05');
    await kartu(p);
    assert.equal(
      (await p.locator('.r[open] .awas').innerText()).replace(/\s+/g, ' ').trim(),
      'Jangan salah naik KA 6015 pukul 07.32 juga ke Kampung Bandan, tetapi memutar lewat Pasar Senen dan baru tiba di Sudirman pukul 08.45.',
    );
    await p.click('.r[open] .jm');
    assert.match(await p.locator('#jw').innerText(), /KA 6015 pukul 07\.32/);
    await maju(p, 5); // 07.33: KA 6015 sudah berangkat
    assert.equal(await p.locator('#jw .awas').count(), 0);
    await p.context().close();
  },
);

await check(
  'jangan salah naik: KA yang berakhir sebelum tujuan, dan kartu tanpa peringatan',
  async () => {
    const p = await cari('#r=THB-RK', '17:05:05', { viewport: { width: 320, height: 640 } });
    await kartu(p);
    assert.match(
      await p.locator('.r[open] .awas').innerText(),
      /KA 1738 pukul 17\.10 ke Tigaraksa dan tidak sampai Rangkasbitung\./,
    );
    assert.ok(await muat(p));
    await p.context().close();
    const q = await cari('#r=TNG-DU', '07:32:05');
    await kartu(q);
    assert.equal(await q.locator('.awas').count(), 0);
    await q.context().close();
  },
);

await check('waktu pindah KA: minimal 10 menit, diingat, dan hanya ada bila perlu', async () => {
  const p = await cari('#r=TNG-BOO', '07:32:05');
  const tunggu = async () => {
    await kartu(p);
    const l = await p.locator('#o .r[open] .xf').allInnerTexts();
    return l.map((x) => +x.match(/Tunggu (\d+) menit/)[1]);
  };
  assert.equal(await p.inputValue('.lga'), '4');
  assert.ok(Math.min(...(await tunggu())) < 10);
  await p.selectOption('.lga', '10');
  assert.equal(await p.evaluate(() => document.activeElement.className), 'lga');
  assert.ok(Math.min(...(await tunggu())) >= 10);
  await muatUlang(p);
  await p.waitForSelector('#o .r');
  assert.equal(await p.inputValue('.lga'), '10');
  await p.context().close();
  // Larut malam: tidak ada lagi yang pindahnya 10 menit, tetapi pilihannya tetap bisa dikembalikan
  const m = await buka('22:50:05', '2027-01-06', { last: { a: 'TNG', b: 'BOO' }, lega: true });
  await m.click('#go');
  assert.match(await m.textContent('#s'), /^Tidak ada jadwal/);
  await m.selectOption('.lga', '4');
  assert.equal(await m.evaluate(() => localStorage.jkrl_lega), 'false');
  await m.context().close();
  const q = await cari('#r=BKS-SUD', '07:28:05');
  assert.equal(await q.locator('.lga').count(), 0);
  await q.context().close();
});

await check('sudah di dalam KA: pilih KA-nya, lalu langsung dipandu', async () => {
  const p = await cari('#r=BKS-SUD', '07:42:05');
  await p.click('.dlm');
  const satu = p.locator('.dla button').first();
  assert.match(
    await satu.innerText(),
    /KA 5049 → Kampung Bandan\s+via Manggarai\s+Berangkat 07\.38 · KA mendekati Cakung/,
  );
  assert.match(await p.locator('.dla').innerText(), /perkiraan menurut jadwal/);
  assert.equal(await p.evaluate(() => document.activeElement.id), 'dlb');
  for (const h of await p.locator('.dla button').evaluateAll((l) => l.map((e) => e.offsetHeight)))
    assert.ok(h >= 44);
  await satu.click();
  assert.match(await p.textContent('#jt'), /^Turun di Sudirman, \d+ stasiun lagi$/);
  await p.context().close();
  // Rute dengan pindah KA: KA pertamanya yang dipilih
  const q = await cari('#r=TNG-BOO', '07:45:05');
  await q.click('.dlm');
  assert.match(await q.locator('.dla button').first().innerText(), /KA 2025 → Duri/);
  await q.locator('.dla button').first().click();
  assert.match(await q.textContent('#jt'), /^Turun di Duri/);
  await q.context().close();
  // Jadwal hari lain tidak punya KA yang sedang berjalan
  const s = await cari('#r=BKS-SUD', '07:42:05');
  await s.click('#fsm');
  await waktu(s);
  await s.click('#dyd > summary');
  await s.click('#dts [data-t="b"]');
  await s.waitForSelector('#o .r');
  assert.equal(await s.locator('.dlm').count(), 0);
  await s.context().close();
});

await check('nama tempat: menawarkan stasiun untuk menuju ke sana', async () => {
  const p = await lama('07:20:00', '2027-01-06');
  await p.waitForSelector('#kb:not(:empty)');
  await p.click('#b');
  const hasil = async (q) => {
    await p.fill('#pkq', q);
    return [
      (await p.locator('#pkl .gh').allTextContents()).join(' / '),
      (await p.locator('#pkl li[data-c] b').allTextContents()).join(', '),
    ];
  };
  assert.deepEqual(await hasil('kota tua'), ['Stasiun terdekat dari Kota Tua', 'Jakarta Kota']);
  assert.deepEqual(await hasil('Blok M'), [
    'Ke Blok M: turun di sini, lalu lanjut naik MRT',
    'Sudirman',
  ]);
  assert.deepEqual(await hasil('gambir'), [
    'KRL tidak berhenti di Gambir. Stasiun terdekatnya:',
    'Gondangdia, Juanda',
  ]);
  // Stasiun yang tepat tetap didahulukan
  const [, bekasi] = await hasil('bekasi');
  assert.match(bekasi, /^Bekasi/);
  assert.match((await hasil('zzzz'))[0], /^Stasiun tidak ditemukan$/);
  await hasil('monas');
  await p.keyboard.press('Enter');
  assert.equal(await p.textContent('#b b'), 'Juanda');
  await p.context().close();
});

await check('pasang aplikasi: di ponsel, mulai hari kedua atau sesudah ada favorit', async () => {
  const hp = { hasTouch: true, isMobile: true };
  const p = await lama('07:20:00', '2027-01-06', {}, hp);
  await p.waitForSelector('#kb:not(:empty)');
  await p.clock.runFor(200);
  assert.equal(await p.locator('.psg').count(), 0, 'hari pertama belum ditawarkan');
  await p.evaluate(() => localStorage.setItem('jkrl_pasang', '"2027-01-05"'));
  await muatUlang(p);
  await p.clock.runFor(200);
  await p.waitForSelector('.psg');
  assert.match(await p.textContent('.psg'), /Tambahkan ke layar utama/);
  assert.ok(await muat(p));
  await p.click('.psg [data-tutup]');
  await muatUlang(p);
  await p.waitForSelector('#kb:not(:empty)');
  await p.clock.runFor(200);
  assert.equal(await p.locator('.psg').count(), 0, 'sudah ditutup');
  await p.context().close();
  // iPhone: data di Layar Utama terpisah dari Safari, jadi favorit perlu disimpan lagi
  const r = await lama('07:20:00', '2027-01-06', { rute: [{ a: 'BKS', b: 'SUD' }] }, hp);
  await r.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => false }));
  await muatUlang(r);
  await r.waitForSelector('#kb:not(:empty)');
  await r.clock.runFor(200);
  assert.match(
    await r.textContent('.psg'),
    /Tambah ke Layar Utama\. Favorit .* simpan lagi di sana/,
  );
  await r.context().close();
  // Laptop tidak ditawari
  const q = await buka('07:20:00', '2027-01-06', {
    last: { a: 'BKS', b: 'SUD' },
    rute: [{ a: 'BKS', b: 'SUD' }],
    pasang: '2027-01-01',
  });
  await q.waitForSelector('#kb:not(:empty)');
  await q.clock.runFor(200);
  assert.equal(await q.locator('.psg').count(), 0);
  await q.context().close();
});

const layar = { viewport: { width: 360, height: 740 } };
const rapat = async (p, s) => (await p.locator(s).first().innerText()).replace(/\s+/g, ' ').trim();

await check('KA terakhir: dua arah sejak pukul 12.00, terlihat tanpa menggulir', async () => {
  const pagi = await lama('11:59:00', '2027-01-06', {}, layar);
  await pagi.waitForSelector('#aw .uta');
  await pagi.clock.runFor(300);
  assert.equal(await pagi.locator('.kbr').count(), 0, 'sebelum pukul 12.00');
  await pagi.context().close();
  const p = await lama('14:00:00', '2027-01-06', {}, layar);
  await p.waitForSelector('.kbr');
  assert.equal(await rapat(p, '.kbr'), 'KA Terakhir ke Sudirman 22.41 ke Bekasi 00.13');
  const [bawah, menu] = await p
    .evaluate(() => ['.kbr', '#mn'].map((s) => document.querySelector(s).getBoundingClientRect()))
    .then(([a, b]) => [a.bottom, b.top]);
  assert.ok(bawah <= menu, `${bawah} di bawah menu ${menu}`);
  assert.ok(await muat(p));
  // Arah pulang langsung terbuka pada KA terakhirnya
  await p.locator('.kbr button').nth(1).click();
  assert.match(await rapat(p, '#fsmt'), /^Sudirman → Bekasi .*00\.13/);
  assert.match(await p.textContent('#o .r .kjt'), /00\.13/);
  await p.context().close();
  // Lin yang KA terakhirnya sore: disebut sudah berangkat, dan tidak dapat diketuk
  const q = await lama('16:30:00', '2027-01-06', { last: { a: 'RK', b: 'MER' } }, layar);
  await q.clock.runFor(300);
  const lewat = await q.locator('.kbr > span').allInnerTexts();
  const aktif = await q.locator('.kbr > button b').allInnerTexts();
  assert.ok(
    aktif.every((x) => x >= '16.30' || x < '03.00'),
    aktif.join(),
  );
  assert.ok(lewat.every((x) => /sudah berangkat/.test(x)));
  await q.context().close();
});

await check('besok pagi: satu ketukan, arah dan waktunya menurut catatan', async () => {
  const pulang = { last: { a: 'SUD', b: 'BKS' } };
  const p = await lama('21:30:00', '2027-01-06', pulang, layar);
  await p.waitForSelector('.bsk');
  assert.equal(await rapat(p, '.bsk'), 'Besok pagi: Bekasi → Sudirman mulai pukul 06.00');
  await p.click('.bsk');
  assert.match(await rapat(p, '#fsmt'), /^Bekasi → Sudirman Besok, 7 Januari · 06\.00–07\.00$/);
  await p.context().close();
  const ka = [['5047', 'K', 'BKS', 'SUD', 445, 480]];
  const catat = ['2027-01-04', '2027-01-05'].map((d) => [d, 'BKS', 'SUD', 35, ka]);
  const q = await lama('21:30:00', '2027-01-06', { ...pulang, catat }, layar);
  await q.waitForSelector('.bsk');
  assert.match(await rapat(q, '.bsk'), /mulai pukul 07\.00$/);
  await q.context().close();
  // Lewat tengah malam, yang dimaksud pagi hari yang sama
  const r = await lama('00:02:00', '2027-01-07', pulang, layar);
  await r.waitForSelector('.bsk');
  assert.match(await rapat(r, '.bsk'), /^Pagi ini: Bekasi → Sudirman/);
  await r.context().close();
});

await check('hari libur: disebut sama atau berbeda menurut jadwal rutenya', async () => {
  for (const [a, b, kata] of [
    ['BKS', 'SUD', 'sama'],
    ['BOO', 'JAKK', 'berbeda'],
  ]) {
    const p = await lama('14:00:00', '2027-01-04', { last: { a, b } }, layar);
    await p.waitForSelector('.bsk');
    assert.equal(
      await rapat(p, '.bsk'),
      `Besok libur nasional Isra Mikraj. Jadwal rute ini ${kata}.`,
    );
    await p.click('.bsk');
    await p.waitForSelector('#n7 li');
    assert.equal(await p.locator('#n7 li').count(), 7);
    assert.equal(await p.locator('#n7 em:not(:empty)').count(), kata == 'sama' ? 0 : 3);
    await p.locator('#n7 button').nth(1).click();
    assert.match(await rapat(p, '#fsmt'), /5 Januari/);
    await p.context().close();
  }
});

await check('pemberitahuan: tetap dapat dibuka, dengan tempat memeriksa gangguan', async () => {
  const p = await lama('07:20:00', '2027-01-06', {}, layar);
  await p.click('#vc [data-go=vn]');
  await p.waitForSelector('#n7 li');
  assert.match(await p.innerText('#vn'), /tidak memantau gangguan dan keterlambatan/);
  assert.equal(await p.getAttribute('#vn a', 'href'), 'https://www.kci.id/');
  assert.ok(await muat(p));
  await p.context().close();
});

await check('jalur tidak disebut bila sama dengan stasiun akhirnya', async () => {
  const p = await lama('22:20:00', '2027-01-06', { last: { a: 'CKR', b: 'MRI' } }, layar);
  await p.click('#go');
  await p.waitForSelector('#o .r');
  const ka = (await p.locator('#o .kix').allInnerTexts()).join(' ');
  assert.match(ka, /→ Manggarai/);
  assert.doesNotMatch(ka, /Manggarai\s+via Manggarai/);
  await p.context().close();
});

await check('pembaca layar: nama lin, sekali saja', async () => {
  const p = await lama('07:20:00', '2027-01-06', {}, layar);
  await p.click('#go');
  await p.waitForSelector('#o .r');
  assert.match(await p.locator('#o .r summary').first().ariaSnapshot(), /Lin Cikarang/);
  await p.click('#mn [data-m=vs]');
  const judul = await p.locator('#pbd [role=heading]').first().ariaSnapshot();
  assert.equal(judul.match(/Lin Cikarang/g)?.length, 1, judul);
  await p.context().close();
});

await check('catatan: KA yang biasa dinaiki, atau KA berikutnya bila belum ada', async () => {
  const p = await lama('07:20:00', '2027-01-06', {}, layar);
  await p.click('#kb');
  await p.waitForSelector('#ky:not([hidden])');
  assert.match(await rapat(p, '#ky'), /^KA berikutnya pada rute Anda Berangkat 5 menit lagi/);
  await p.context().close();
  const ka = [['5049', 'K', 'BKS', 'SUD', 458, 496]];
  const catat = ['2027-01-04', '2026-12-30'].map((d) => [d, 'BKS', 'SUD', 38, ka]);
  const q = await lama('07:20:00', '2027-01-06', { catat }, layar);
  await q.click('#kb');
  await q.waitForSelector('#ky:not([hidden])');
  assert.match(
    await rapat(q, '#ky'),
    /^KA yang biasa Anda naiki pagi hari Berangkat 18 menit lagi/,
  );
  await q.clock.fastForward('00:01:00');
  await q.clock.runFor(5200);
  assert.match(await rapat(q, '#ky'), /Berangkat 17 menit lagi/);
  await q.click('#ky');
  assert.equal(await q.getAttribute('#o details.r[open]', 'data-no'), '5049');
  await q.context().close();
});

await check('peta larut malam: hitung mundur ke KA pertama pada rute pengguna', async () => {
  const p = await lama('01:20:00', '2027-01-07', { last: { a: 'SUD', b: 'BKS' } }, layar);
  await p.click('#mn [data-m=vp]');
  await p.waitForSelector('#mpi .mic');
  assert.match(await rapat(p, '#mpi'), /^Sudirman → Bekasi pukul 05\.20 KA pertama 4 jam lagi/);
  await p.click('#mix');
  await p.clock.runFor(1200);
  assert.equal(await p.locator('#mpi .mic').count(), 0, 'tetap tertutup');
  await p.context().close();
});

await check('daftar lin: siluet KA per jam, jam ini ditandai', async () => {
  const p = await lama('07:58:00', '2027-01-06', {}, layar);
  await p.click('#mn [data-m=vl]');
  await p.waitForSelector('.lsp');
  assert.equal(await p.locator('.lsp').count(), 10);
  const jam = () => p.locator('.lnc[data-l=K] .lsp .on').getAttribute('data-h');
  assert.equal(await jam(), '7');
  await p.clock.fastForward('00:03:00');
  await p.clock.runFor(5200);
  assert.equal(await jam(), '8');
  await p.context().close();
});

await check('bantuan: bagian kartu dapat diketuk, juga saat hasil tampil', async () => {
  const p = await lama('07:20:00', '2027-01-06', {}, layar);
  const coba = async () => {
    await p.click('#vc [data-go=vh]');
    await p.waitForSelector('#bc .bcb button');
    await p.click('.bcb button:has-text("KA yang dinaiki")');
    assert.match(await p.textContent('.bcx'), /^Cocokkan nama/);
    assert.equal(await p.locator('#bc .kix.tj').count(), 1);
    assert.ok(await muat(p));
  };
  await p.waitForSelector('#aw .uta');
  await coba();
  await p.click('#mn [data-m=vc]');
  await p.click('#go');
  await p.waitForSelector('#o .r');
  await coba();
  await p.context().close();
});

await check('logo nama: dibaca sebagai judul, termuat, dan tidak menyentuh kereta', async () => {
  for (const [width, height] of [
    [320, 640],
    [360, 740],
    [740, 360],
    [1280, 720],
  ]) {
    // Tanpa gerak: kereta langsung diam di tempatnya, tidak diukur saat meluncur masuk
    const p = await lama(
      '14:00:00',
      '2027-01-06',
      {},
      { viewport: { width, height }, reducedMotion: 'reduce' },
    );
    assert.equal(await p.getByRole('heading', { level: 1, name: 'Teman Komuter' }).count(), 1);
    const [logo, tag, muka, asli] = await p.evaluate(() => {
      const kanan = (s) => document.querySelector(s).getBoundingClientRect().right;
      const r = document.createRange();
      r.selectNodeContents(document.querySelector('.hi small'));
      return [
        kanan('.hi img'),
        r.getBoundingClientRect().right,
        document.querySelector('.ha .ha-o').getBoundingClientRect().left,
        document.querySelector('.hi img').naturalWidth,
      ];
    });
    assert.ok(asli > 0, 'logo termuat');
    assert.ok(Math.max(logo, tag) < muka, `${width}: ${logo}, ${tag}, kereta mulai ${muka}`);
    await p.context().close();
  }
});

await check('logo nama: terlihat pada mode kontras tinggi, terang dan gelap', async () => {
  for (const [colorScheme, filter] of [
    ['light', 'invert(1)'],
    ['dark', 'none'],
  ]) {
    const p = await lama('14:00:00', '2027-01-06', {}, { forcedColors: 'active', colorScheme });
    await p.waitForFunction(
      (f) => window.getComputedStyle(document.querySelector('.hi img')).filter == f,
      filter,
    );
    await p.context().close();
  }
});

await check(
  'wilayah: satu pilihan untuk Peta, Daftar Lin, dan pemilih stasiun, serta diingat',
  async () => {
    const p = await fresh('07:20:00', '2027-01-06', { hash: '#r=MRI-BOO' });
    await p.waitForSelector('#o .r');
    await p.click('#mn [data-m="vl"]');
    await p.waitForSelector('#lns .lnc');
    assert.equal(await p.locator('#lns .lnc').count(), 10);
    await p.click('#vl [data-w="Jawa Timur"]');
    await p.waitForFunction(() => document.querySelectorAll('#lns .lnc').length == 6);
    await p.click('#mn [data-m="vp"]');
    await p.waitForSelector('#mpbox .ms', { state: 'attached' });
    assert.equal(await p.locator('.ms').count(), 64);
    assert.equal(await p.locator('#mpf [data-l]:not([data-l=""])').count(), 6);
    // Lin yang disaring kembali ke semua saat wilayahnya diganti
    await p.click('#mpf [data-l="U"]');
    await p.click('#vp [data-w="Yogyakarta"]');
    assert.equal(await p.locator('.ms').count(), 27);
    assert.equal(await p.getAttribute('#mpf [data-l=""]', 'aria-pressed'), 'true');
    assert.equal(await p.getAttribute('#vp [data-w="Yogyakarta"]', 'aria-pressed'), 'true');
    await p.click('#vp [data-w="Jabodetabek"]');
    assert.equal(await p.locator('.ms').count(), 134);
    await p.click('#vp [data-w="Yogyakarta"]');
    // Mengetik nama hanya mencari di wilayah yang dipilih; wilayah lain disebut dan tinggal dipilih
    await p.click('#mn [data-m="vs"]');
    await p.click('#ps');
    assert.equal(await p.locator('#pkf button').count(), 3);
    await p.fill('#pkq', 'sidoarjo');
    const baris = p.locator('#pkl [data-c="SDA"]').first();
    assert.equal(await baris.count(), 0);
    assert.match(await p.innerText('#pkl'), /Tidak ada di Yogyakarta, tetapi ada di Jawa Timur/);
    await p.click('#pk [data-w="Jawa Timur"]');
    await baris.click();
    await p.waitForSelector('#pbd .fbr');
    assert.equal(await p.evaluate(() => JSON.parse(localStorage.jkrl_wil)), 'Jawa Timur');
    await p.context().close();
  },
);

await check('wilayah: pencarian stasiun dan rute tidak melewati batas wilayah', async () => {
  const p = await buka('08:00:00', '2027-01-04', {
    last: { a: 'BBT', b: 'SGU' },
    wil: 'Jawa Timur',
  });
  const rute = () => p.$$eval('#a, #b', (l) => l.map((e) => e.dataset.c));
  const isi = () => p.$$eval('#pkl [data-c]', (l) => l.map((e) => e.dataset.c));
  const tik = async (q) => {
    await p.fill('#pkq', q);
    await p.waitForFunction(() => document.querySelector('#pkl').children.length);
  };
  // "pasar" hanya Surabaya Pasar Turi, bukan Pasar Minggu atau Pasar Senen
  await p.click('#b');
  await tik('pasar');
  assert.deepEqual(await isi(), ['SBI']);
  // Tujuan mengikuti wilayah asalnya: pilihan wilayah tidak ditawarkan, dan alasannya disebut
  assert.equal(await p.locator('#pk .wil').isVisible(), false);
  for (const q of ['bekasi', 'lempuyangan']) {
    await tik(q);
    assert.deepEqual(await isi(), []);
    assert.match(await p.innerText('#pkl'), /tidak tersambung dengan stasiun asal/);
  }
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => !history.state.pk);
  // Asal di wilayah lain: tujuannya langsung ditanyakan; batal berarti rute lama tetap
  const asalBekasi = async () => {
    await p.click('#a');
    await p.click('#pk [data-w="Jabodetabek"]');
    await tik('bekasi');
    await p.click('#pkl [data-c="BKS"]');
    await p.waitForFunction(() => document.querySelector('#pkt').textContent == 'Stasiun Tujuan');
    assert.match(await p.innerText('#pk'), /Bekasi ada di Jabodetabek\. Pilih tujuan/);
    await tik('gubeng');
    assert.deepEqual(await isi(), []);
  };
  await asalBekasi();
  await p.keyboard.press('Escape');
  await p.waitForSelector('#pk', { state: 'hidden' });
  await p.waitForFunction(() => !history.state.pk);
  assert.deepEqual(await rute(), ['BBT', 'SGU']);
  await asalBekasi();
  await tik('sudirman');
  await p.click('#pkl [data-c="SUD"]');
  await p.waitForSelector('#pk', { state: 'hidden' });
  assert.deepEqual(await rute(), ['BKS', 'SUD']);
  await p.click('#go');
  await p.waitForSelector('#o .r');
  // Dari Per Stasiun: asal di wilayah lain juga menanyakan tujuannya dahulu
  await p.click('#mn [data-m="vs"]');
  await p.click('#ps');
  await p.click('#pk [data-w="Yogyakarta"]');
  await p.click('#pkl [data-c="YK"]');
  await p.waitForSelector('#pk', { state: 'hidden' });
  await p.click('#dari');
  await p.waitForSelector('#pk:not([hidden])');
  await tik('palur');
  await p.click('#pkl [data-c="PL"]');
  await p.waitForSelector('#pk', { state: 'hidden' });
  assert.deepEqual(await rute(), ['YK', 'PL']);
  await p.context().close();
});

await check('label Asal dan Tujuan tidak tertutup ikon lin, di lebar apa pun', async () => {
  const p = await buka('08:00:00', '2027-01-04', { last: { a: 'WO', b: 'SGU' } });
  for (const width of [320, 360, 402, 1280]) {
    await p.setViewportSize({ width, height: 800 });
    const tindih = await p.$$eval(
      '#a, #b',
      (l) =>
        l.filter((e) => {
          const r = document.createRange();
          r.selectNodeContents(e.querySelector('small'));
          const [x, y] = [
            r.getBoundingClientRect(),
            e.querySelector('.ics').getBoundingClientRect(),
          ];
          return x.right > y.left && x.left < y.right && x.bottom > y.top && x.top < y.bottom;
        }).length,
    );
    assert.equal(tindih, 0, `lebar ${width}`);
  }
  await p.context().close();
});

await check(
  'wilayah: rute yang tidak tersambung dijelaskan, dan KA YIA disebut dengan waktunya',
  async () => {
    const p = await fresh('07:20:00', '2027-01-06', { hash: '#r=MRI-YK' });
    await p.waitForFunction(() =>
      /Wilayah Jabodetabek dan Yogyakarta tidak tersambung/.test(
        document.querySelector('#s').textContent,
      ),
    );
    await p.context().close();
    const q = await fresh('07:20:00', '2027-01-06', { hash: '#r=YK-YIA' });
    await q.waitForSelector('#o .r');
    assert.match(await q.innerText('#o .r'), /YIA Xpress 07\.35/);
    assert.doesNotMatch(await q.textContent('#o'), /Y\d{5}|Patukan/);
    await q.context().close();
  },
);

await check('wilayah: KA Anda dan kartu stasiun hanya tampil di peta wilayahnya', async () => {
  // siang: KA Anda; menjelang tengah malam: hitung mundur ke KA pertama besok
  for (const jam of ['07:20:00', '23:58:00']) {
    const p = await lama(jam, '2027-01-06', { last: { a: 'BOO', b: 'MRI' } });
    await p.click('#mn [data-m="vp"]');
    await p.waitForSelector('#mpi .mic');
    const awal = (await p.innerText('#mpi')).slice(0, 12);
    for (const w of ['Yogyakarta', 'Jawa Timur']) {
      await p.click(`#vp [data-w="${w}"]`);
      await p.clock.runFor(2000);
      assert.equal(await p.locator('#mpi .mic').count(), 0, `${jam} ${w}`);
      assert.equal(await p.locator('.ppl.ka:visible').count(), 0, `${jam} ${w}`);
    }
    await p.click('#vp [data-w="Jabodetabek"]');
    await p.clock.runFor(1000);
    assert.equal((await p.innerText('#mpi')).slice(0, 12), awal, jam);
    await p.locator('.ms[aria-label="Stasiun Manggarai"]').dispatchEvent('click');
    await p.waitForSelector('#mpi #mjs');
    await p.click('#vp [data-w="Yogyakarta"]');
    await p.clock.runFor(1000);
    assert.equal(await p.locator('#mpi .mic').count(), 0, `kartu stasiun ${jam}`);
    await p.context().close();
  }
});

await akhiri();
