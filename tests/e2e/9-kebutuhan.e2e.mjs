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
      'Jangan salah naik KA 6015 pukul 07.32 juga tujuan Kampung Bandan, tetapi memutar lewat Pasar Senen dan baru tiba di Sudirman pukul 08.45.',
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
      /KA 1738 pukul 17\.10 tujuan Tigaraksa dan tidak sampai Rangkasbitung\./,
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
    /KA 5049 → Kampung Bandan\s+via Manggarai\s+Berangkat 07\.38 · KA menuju Cakung/,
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

await akhiri();
