import assert from 'node:assert/strict';
import { akhiri, buka, bukaKartu, check, kalimat, klender, maju } from './alat.mjs';

await check('Cari Jadwal: mengganti rute langsung mencari dan menciutkan formulir', async () => {
  const p = await klender();
  const atas = async () => (await p.locator('#o .r').first().boundingBox()).y;
  const ciut = await atas();
  for (const ganti of [
    () => p.click('#sw'),
    async () => {
      await p.click('#b');
      await p.fill('#pkq', 'bogor');
      await p.keyboard.press('Enter');
    },
  ]) {
    await p.click('#fsm');
    assert.equal(await p.locator('#tmf').evaluate((d) => d.open), false, 'Waktu tetap dilipat');
    await ganti();
    await p.locator('#form').waitFor({ state: 'hidden' });
    // Rute dengan pindah KA punya satu baris lagi di atas hasilnya (waktu pindah)
    assert.ok(Math.abs((await atas()) - ciut) <= 40, `${await atas()} dari ${ciut}`);
    assert.equal(await p.evaluate(() => document.activeElement.id), 'fsm');
  }
  assert.match(await p.textContent('#fsmt'), /^Sudirman → Bogor/);
  await p.context().close();
});

await check('Cari Jadwal: peta kembali ke rute sesudah mengikuti KA', async () => {
  const p = await klender();
  await p.waitForSelector('.mt');
  await bukaKartu(p);
  // Kedua ujung rute berada di dalam peta
  const utuh = () =>
    p.waitForFunction(() => {
      const m = document.querySelector('#mpbox').getBoundingClientRect();
      const e = [...document.querySelectorAll('#mpbox .rt')].map((x) => x.getBoundingClientRect());
      return e.length == 2 && e.every((r) => r.left > m.left - 60 && r.right < m.right + 60);
    });
  const hilang = () =>
    p.waitForFunction(() => {
      const m = document.querySelector('#mpbox').getBoundingClientRect();
      return [...document.querySelectorAll('#mpbox .rt')].some(
        (x) => x.getBoundingClientRect().right < m.left - 60,
      );
    });
  await utuh();
  await p.click('.jpt');
  await p.waitForSelector('#mif');
  await hilang();
  // Tombol peta bukan biru penuh: itu hanya milik Lihat Jadwal
  const latar = (s) => p.$eval(s, (e) => getComputedStyle(e).backgroundColor);
  assert.equal(await latar('#mif'), await latar('.jm'));
  assert.equal(await p.textContent('#mif'), 'Berhenti mengikuti KA');
  await p.click('#mif');
  await utuh();
  // Kartu yang sama ditutup lalu dibuka lagi
  await p.click('#mif');
  await hilang();
  await p.locator('#o .r > summary').first().click();
  await p.locator('#o .r > summary').first().click();
  await utuh();
  await p.context().close();
});

await check('Cari Jadwal: satu kalimat posisi KA, di atas daftar, sampai KA tiba', async () => {
  const p = await klender();
  await p.waitForSelector('#o .posk');
  assert.equal(await kalimat(p, '#o .posk'), 'KA mendekati Klender');
  await bukaKartu(p);
  assert.equal(await kalimat(p, '#o .r[open] .pre .pt'), 'KA mendekati Klender');
  assert.equal(await p.locator('#o .posk').filter({ visible: true }).count(), 0);
  assert.equal(await p.locator('#vc').getByText('▼').filter({ visible: true }).count(), 0);
  await maju(p, 3); // hitung mundurnya "Berangkat sekarang"
  assert.equal(await kalimat(p, '#o .r[open] .pre .pt'), 'KA berangkat dari Klender');
  await maju(p, 2);
  assert.equal(await kalimat(p, '#o .r[open] .pre .pt'), 'KA mendekati Jatinegara');
  assert.equal(await p.locator('#o .trs').count(), 0);
  await maju(p, 60);
  assert.match(await p.locator('#o .r[open] .pre .pt').textContent(), /^Stasiun sebelum Klender/);
  await p.context().close();
  // Rute dengan pindah KA: sekali saja, di atas daftar KA yang pertama
  const q = await klender('#r=KLD-BOO');
  await bukaKartu(q);
  assert.equal(await q.locator('#o .r[open] .trs').count(), 1);
  assert.equal(await kalimat(q, '#o .r[open] .trs'), 'KA mendekati Klender');
  assert.equal(await q.locator('#o .posk').filter({ visible: true }).count(), 0);
  const [k, d] = [q.locator('#o .r[open] .trs'), q.locator('#o .r[open] ol.d').first()];
  assert.ok((await k.boundingBox()).y < (await d.boundingBox()).y);
  // Sesudah pindah, kalimatnya tentang KA kedua
  await maju(q, 24);
  assert.equal(await q.locator('#o .r[open] .trs').count(), 1);
  assert.match(
    await kalimat(q, '#o .r[open] .leg:last-of-type .trs'),
    /^KA (mendekati|berhenti di) /,
  );
  await q.context().close();
});

await check('Cari Jadwal: stasiun naik dan turun terlihat bersama di laptop kecil', async () => {
  const p = await klender();
  await bukaKartu(p);
  const [naik, turun] = [p.locator('#o .r[open] li.o'), p.locator('#o .r[open] li.x')];
  const [a, b] = [await naik.first().boundingBox(), await turun.first().boundingBox()];
  assert.ok(a.y > 0 && b.y + 40 <= 720, `Naik ${a.y}, Turun ${b.y}`);
  // Stasiun yang hanya dilewati: ikon saja, tetap bernama; stasiun turun: nama lengkap, semuanya sejajar
  const lewat = p.locator('#o .r[open] li.in:not(.e) .hub').first();
  assert.equal(await lewat.locator('.xc').count(), 0);
  assert.equal(await lewat.locator('.ic[aria-label="Lin Bogor"]').count(), 1);
  assert.match(await turun.first().locator('.hub').textContent(), /MRT Jakarta.*LRT Jabodebek/);
  const sejajar = () =>
    p.$$eval('#o .r[open] li.x', ([e]) => {
      const r = document.createRange();
      r.selectNodeContents(e.querySelector('span').firstChild);
      return [r, e.querySelector('.xl'), e.querySelector('.xc')].map(
        (x) => x.getBoundingClientRect().left,
      );
    });
  for (const jarak of ['', '0.05em', '0.3em']) {
    // Huruf di Linux dan sebagian ponsel lebih lebar daripada di Mac
    await p.$eval('#o', (e, j) => (e.style.letterSpacing = j), jarak);
    const kiri = await sejajar();
    assert.ok(Math.max(...kiri) - Math.min(...kiri) <= 1, kiri.join());
  }
  await p.context().close();
  // Jumlah stasiun singgah ada di tombol pembukanya
  const q = await klender('#r=KLD-SUD', '16:40:00');
  await bukaKartu(q);
  assert.equal(await q.locator('#o .r[open] .dh').count(), 0);
  assert.equal(await q.locator('#o .r[open] li.in.more').textContent(), 'Lihat 3 Stasiun Singgah');
  await q.context().close();
});

await check('Cari Jadwal: fokus papan ketik kembali sesudah Kembali dan Maju', async () => {
  const p = await buka('16:34:05', '2026-12-08', { last: { a: 'KLD', b: 'SUD' }, baru: 'x' });
  await p.click('#go');
  await p.waitForSelector('#o .r');
  await p.goBack();
  await p.goForward();
  await p.waitForFunction(() => document.activeElement.id == 'fsm');
  // Kembali dari peta: ke tombol yang membukanya
  await bukaKartu(p);
  await p.focus('.jpt');
  await p.keyboard.press('Enter');
  await p.waitForSelector('#mif');
  await p.goBack();
  await p.waitForFunction(() => document.activeElement.matches('.jpt'));
  await p.context().close();
});

await check(
  'Cari Jadwal: rute pindah KA yang tiba lebih awal ikut di Semua Rute dan KA Berikutnya',
  async () => {
    // Pukul 20.20 KA langsung Bekasi–Jakarta Kota baru ada pukul 21.09, sedangkan pindah di Manggarai jauh lebih cepat.
    const p = await buka('20:20:00', '2026-12-08', { last: { a: 'BKS', b: 'JAKK' }, baru: 'x' });
    assert.match(await p.textContent('#aw .uta'), /20\.27[\s\S]*21\.31[\s\S]*Manggarai/);
    await p.click('#go');
    await p.waitForSelector('#o .r');
    assert.equal(await p.getAttribute('#g .on', 'data-v'), '');
    const jam = await p
      .locator('#o > details.r')
      .evaluateAll((l) =>
        l.map((e) =>
          [...e.querySelectorAll('.kj .kjt')].map((x) => x.textContent.match(/\d\d\.\d\d/)[0]),
        ),
      );
    assert.deepEqual(jam[0], ['20.27', '21.31']);
    assert.ok(
      jam.some(([x]) => x == '21.09'),
      'KA langsungnya tetap ada',
    );
    // KA langsung pertama bukan KA pertama hari itu
    const langsung = p.locator('#o > details.r[data-no="6089"]');
    assert.match(await langsung.locator('.kb').textContent(), /^Langsung Pertama$/);
    // Bila KA langsung sudah yang tercepat, rute pindah KA tidak ikut.
    const q = await buka('07:20:00', '2026-12-08', { last: { a: 'BKS', b: 'SUD' }, baru: 'x' });
    await q.click('#go');
    await q.waitForSelector('#o .r');
    assert.equal(await q.locator('#o > details.r.j').count(), 0);
    await p.context().close();
    await q.context().close();
  },
);

const hasil = async (jam, a, b, isi = {}) => {
  const p = await buka(jam, '2027-01-04', { last: { a, b }, baru: 'x', ...isi });
  await p.click('#go');
  await p.waitForSelector('#o .r');
  return p;
};

await check('KA terakhir dengan pindah KA diberi lencana, yang bukan terakhir tidak', async () => {
  const p = await hasil('22:30:00', 'AK', 'DAR');
  const kartu = await p
    .locator('#o > details.r')
    .evaluateAll((l) =>
      l.map((e) => [
        e.querySelector('.kjt').textContent.match(/\d\d\.\d\d/)[0],
        e.querySelector('.kb')?.textContent || '',
      ]),
    );
  assert.deepEqual(kartu.at(-1), ['23.03', 'KA Terakhir']);
  assert.ok(kartu.slice(0, -1).every((k) => k[1] == ''));
  await p.context().close();
});

await check('KA terakhir mengikuti waktu pindah yang dipilih', async () => {
  const p = await hasil('17:00:00', 'AC', 'KEN', { lega: true });
  const terakhir = async () =>
    (await p.textContent('#o'))
      .match(/pukul (\d\d\.\d\d) \(KA terakhir\)|KA terakhir berangkat pukul (\d\d\.\d\d)/)
      .slice(1)
      .find(Boolean);
  assert.equal(await terakhir(), '18.09');
  await p.selectOption('.lga', '4');
  assert.equal(await terakhir(), '18.39');
  await p.selectOption('.lga', '10');
  assert.equal(await terakhir(), '18.09');
  await p.context().close();
});

await check('KA langsung yang memutar berjam-jam tidak disarankan', async () => {
  // KA 439 berangkat pukul 12.00 dan baru tiba pukul 22.03; yang berangkat pukul 13.09 tiba pukul 14.09
  const p = await buka('12:00:00', '2027-01-04', { last: { a: 'SPJ', b: 'TGA' }, baru: 'x' });
  await p.waitForSelector('#aw [data-at]');
  assert.match(await p.textContent('#aw'), /13\.09/);
  assert.doesNotMatch(await p.textContent('#aw'), /22\.03/);
  await p.click('#go');
  await p.waitForSelector('#o .r');
  assert.match(
    await p.textContent('#o .r.hid'),
    /Berangkat pukul 13\.09, tiba lebih cepat, yaitu pukul 14\.09/,
  );
  await p.context().close();
});

await check(
  'tanggal lain: batas sesudah tengah malam sama dengan hitungannya (pukul 02.00)',
  async () => {
    const p = await hasil('12:00:00', 'SB', 'SGU');
    await p.evaluate(() => {
      for (const d of document.querySelectorAll('#form, #form details')) d.open = true;
      document.querySelector('#form').hidden = false;
      const e = document.querySelector('#dt');
      e.value = '2027-01-08';
      e.dispatchEvent(new Event('change', { bubbles: true }));
    });
    assert.match(await p.textContent('#dayn'), /Pukul 00\.00–01\.59 berarti sesudah tengah malam/);
    await p.context().close();
  },
);

await akhiri();
