// Peta yang hidup: KA Anda, kartu KA, kartu stasiun, arti tanda, dan nama stasiun (ui/peta-hidup.js).
import assert from 'node:assert/strict';
import {
  akhiri,
  at,
  buka,
  check,
  diam,
  fakeTiles,
  fresh,
  jalan,
  lama,
  maju,
  pw,
  server,
  tenang,
} from './alat.mjs';

const keMenu = async (p) => {
  await p.click('#mn [data-m="vp"]');
  await p.waitForSelector('.mt', { state: 'attached' });
};
// Semua kotak berada di dalam peta, di atas kartunya
const diDalam = (p, sel) =>
  p.evaluate((sel) => {
    const m = document.querySelector('#mpbox').getBoundingClientRect();
    const k = document.querySelector('#mpi').getBoundingClientRect();
    return sel.map((s) => {
      const r = document.querySelector(s).getBoundingClientRect();
      return r.left >= m.left && r.right <= m.right && r.top >= m.top && r.bottom <= k.top + 1;
    });
  }, sel);

await check(
  'KA Anda: KA, sisa waktu, dan stasiun naiknya terlihat begitu Peta dibuka',
  async () => {
    for (const viewport of [
      { width: 360, height: 640 },
      { width: 402, height: 780 },
      { width: 874, height: 402 },
    ]) {
      const nama = JSON.stringify(viewport);
      const p = await buka(
        '07:21:10',
        '2027-01-06',
        { last: { a: 'MRI', b: 'BOO' } },
        { viewport },
      );
      const no = await p.locator('#aw .r').first().getAttribute('data-no');
      await keMenu(p);
      await p.waitForSelector('#mpi .kta');
      await diam(p, '.leaflet-map-pane');
      await tenang(p);
      if (no) assert.ok((await p.textContent('#mpi')).includes(`KA ${no} →`), nama);
      const sisa = (await p.textContent('#mpi .mis')).match(/^Tiba di Manggarai (\d+ menit) lagi$/);
      assert.ok(sisa, await p.textContent('#mpi .mis'));
      assert.equal(await p.textContent('.ppl.ka span'), `KA Anda · ${sisa[1]}`);
      assert.deepEqual(await diDalam(p, ['.ppl.ka', '.ml.nk > span']), [true, true], nama);
      // Tulisannya tidak menutupi nama stasiun naik
      const [a, b] = [
        await p.locator('.ppl.ka').boundingBox(),
        await p.locator('.ml.nk > span').boundingBox(),
      ];
      const tindih =
        a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
      assert.equal(tindih, false, nama);
      assert.equal(await p.isVisible('.mpc > small:last-child'), true);
      assert.match(await p.textContent('.mpc'), /Perkiraan menurut jadwal, bukan GPS$/);
      await p.context().close();
    }
  },
);

await check(
  'KA Anda: di luar layar tulisannya menempel di tepi, lalu membawa kembali',
  async () => {
    const p = await lama();
    await keMenu(p);
    await p.waitForSelector('#mpi .kta');
    await diam(p, '.leaflet-map-pane');
    const m = await p.locator('#mpbox').boundingBox();
    for (let i = 0; i < 3; i++) {
      await p.mouse.move(m.x + 40, m.y + 200);
      await p.mouse.down();
      await p.mouse.move(m.x + m.width - 20, m.y + 210, { steps: 6 });
      await p.mouse.up();
    }
    await p.waitForSelector('.ppl.ka.luar');
    const b = await p.locator('.ppl.ka').boundingBox();
    assert.ok(b.x >= m.x && b.x + b.width <= m.x + m.width, JSON.stringify(b));
    await p.click('.ppl.ka');
    await p.waitForSelector('.ppl.ka:not(.luar)');
    // Ditutup: tetap tertutup, dan tulisannya membukanya lagi
    await p.click('#mix');
    await p.clock.runFor(3000);
    assert.equal(await p.locator('#mpi .kt').count(), 0);
    await p.click('.ppl.ka');
    await p.waitForSelector('#mpi .kta');
    await p.context().close();
  },
);

await check('KA Anda: tanpa rute milik pengguna tidak ada', async () => {
  const p = await fresh('07:20:00');
  await keMenu(p);
  await p.clock.runFor(2000);
  assert.equal(await p.isVisible('.ppl.ka'), false);
  assert.equal(await p.locator('#mpi .kt').count(), 0);
  await p.context().close();
});

await check('KA Anda mengikuti Mode Perjalanan: naik, pindah, lalu turun', async () => {
  const p = await jalan();
  await p.click('.jm');
  await p.waitForSelector('#vj:not([hidden])');
  const no = (await p.textContent('#jt')).match(/KA (\S+)/)[1];
  await keMenu(p);
  await p.waitForSelector('#mpi .kta');
  assert.ok((await p.textContent('#mpi')).includes(`KA ${no} →`));
  assert.match(await p.textContent('#mpi .mis'), /Bekasi/);
  const nama = (k) => p.locator(`.ml.${k}`).allTextContents();
  assert.match((await nama('nk')).join(), /^Bekasi/);
  assert.match((await nama('pd')).join(), /^Manggarai/);
  assert.match((await nama('tr')).join(), /^Bogor/);
  await maju(p, 14); // sudah di dalam KA
  assert.match(await p.textContent('#mpi .mis'), /^Turun di Manggarai \d+ menit lagi$/);
  assert.match(await p.textContent('.ppl.ka'), /turun \d+ menit/);
  assert.equal((await nama('nk')).length, 0);
  // Keterlambatan menurut isian pengguna ikut di kartunya
  await p.click('#jb');
  for (let i = 0; i < 3; i++) await p.click('#jl [data-n="1"]');
  await keMenu(p);
  await p.clock.runFor(1500);
  assert.match(await p.textContent('#mpi'), /Terlambat 3 menit, menurut isian Anda/);
  await p.context().close();
});

await check(
  'kartu KA: beberapa stasiun berikutnya, arahnya, dan kereta pada garisnya',
  async () => {
    const p = await lama();
    await keMenu(p);
    await p.locator('.mt[data-l="B"]').first().dispatchEvent('click');
    await p.waitForSelector('#mpi .ktg li');
    const jam = await p.locator('#mpi .ktg li b').allTextContents();
    assert.ok(jam.length >= 2 && jam.length <= 5);
    assert.deepEqual([...jam].sort(), jam);
    assert.match(await p.textContent('#mpi small'), /KA \S+ → \S.* \d\d\.\d\d$/);
    // Tiap nama tepat di bawah titiknya
    const geser = await p.evaluate(() => {
      const x = (e) => e.getBoundingClientRect().left + e.getBoundingClientRect().width / 2;
      const t = [...document.querySelectorAll('.ktg .posg b')].map(x);
      return [...document.querySelectorAll('.ktg li')].map((e, i) => Math.abs(x(e) - t[i]));
    });
    assert.ok(Math.max(...geser) < 2, geser.join());
    await p.context().close();
  },
);

await check('kartu stasiun: KA berikutnya ke tiap arah, dan ketukan membuka KA-nya', async () => {
  const p = await lama();
  await keMenu(p);
  await p.locator('.ms[aria-label="Stasiun Manggarai"]').dispatchEvent('click');
  await p.waitForSelector('#mpi .kts button');
  assert.ok((await p.locator('#mpi .kts button').count()) >= 4);
  for (const b of await p.locator('#mpi .kts button').all())
    assert.match(await b.innerText(), /(\d+ (menit|jam)|Sekarang)/);
  assert.equal(await p.isVisible('#vp'), true, 'tetap di Peta');
  const kecil = await p.$$eval('#mpi button', (l) =>
    l.filter((e) => e.getBoundingClientRect().height < 43.5).map((e) => e.id || e.className),
  );
  assert.deepEqual(kecil, []);
  const arah = p.locator('#mpi .kts button').first();
  const no = await arah.getAttribute('data-ka');
  await arah.click();
  await p.waitForSelector('#mpi .ktg, #mpi .ktb');
  assert.ok((await p.textContent('#mpi')).includes(`KA ${no} →`));
  // Fokus papan ketik tetap di kartunya
  assert.equal(await p.evaluate(() => document.activeElement.closest('#mpi') != null), true);
  await p.context().close();
});

await check(
  'kartu stasiun: nama arah yang panjang tidak terpotong, juga pada huruf 200%',
  async () => {
    for (const huruf of [16, 32]) {
      const b = await pw.chromium.launch({ args: [`--blink-settings=defaultFontSize=${huruf}`] });
      const c = await b.newContext({ viewport: { width: 360, height: 740 } });
      await fakeTiles(c);
      const p = await c.newPage();
      await p.clock.install({ time: at('22:10:05', '2027-01-02') });
      await p.goto(server.url);
      await p.waitForSelector('main:not(.booting)');
      await keMenu(p);
      for (const st of ['Tanah Abang', 'Cikarang', 'Manggarai']) {
        await p.locator(`.ms[aria-label="Stasiun ${st}"]`).dispatchEvent('click');
        await p.waitForFunction((s) => document.querySelector('.kth .mis')?.textContent == s, st);
        const buruk = await p.$eval('#mpi .kts', (k) => {
          const kanan = k.getBoundingClientRect().right + 0.5;
          return [...k.children]
            .filter(
              (e) =>
                e.getBoundingClientRect().right > kanan ||
                e.scrollWidth > e.clientWidth ||
                e.lastElementChild.getBoundingClientRect().right > e.getBoundingClientRect().right,
            )
            .map((e) => e.innerText);
        });
        assert.deepEqual(buruk, [], `${st}, huruf ${huruf}px`);
      }
      await b.close();
    }
  },
);

await check('nama stasiun tidak bertindih, dari seluruh jaringan sampai satu stasiun', async () => {
  for (const viewport of [
    { width: 360, height: 640 },
    { width: 1366, height: 820 },
  ]) {
    const p = await buka('07:21:10', '2027-01-06', { last: { a: 'MRI', b: 'BOO' } }, { viewport });
    if (viewport.width < 1000) await keMenu(p);
    await p.waitForSelector('#mpi .kta');
    await diam(p, '.leaflet-map-pane');
    for (let z = 0; z < 8 && (await p.isEnabled('#zo')); z++) {
      await p.click('#zo');
      await diam(p, '.leaflet-map-pane');
      await p.clock.runFor(1500);
      const tindih = await p.evaluate(() => {
        const L = [...document.querySelectorAll('.ml > span')]
          .filter((e) => e.checkVisibility({ visibilityProperty: true }))
          .map((e) => [e.textContent, e.getBoundingClientRect()]);
        return L.flatMap(([a, r], i) =>
          L.slice(i + 1)
            .filter(
              ([, q]) =>
                r.left < q.right - 1 &&
                q.left < r.right - 1 &&
                r.top < q.bottom - 1 &&
                q.top < r.bottom - 1,
            )
            .map(([b]) => a + ' x ' + b),
        );
      });
      assert.deepEqual(tindih, [], `${viewport.width}, diperkecil ${z + 1} kali`);
      assert.equal(await p.locator('.ml.nk.tmp, .ml.tr.tmp').count(), 0);
    }
    assert.equal(await p.isDisabled('#zo'), true);
    await p.context().close();
  }
});

await check('satu lin: seberapa sering KA datang; arti tanda dibuka bila perlu', async () => {
  const p = await lama();
  await keMenu(p);
  assert.equal(await p.isVisible('#mpj'), false);
  await p.click('#mpf [data-l="B"]');
  await p.clock.runFor(1500);
  assert.match(await p.textContent('#mpj'), /^Tiap ±\d+ menit di \S/);
  await p.click('#mpf [data-l="B"]');
  await p.clock.runFor(1500);
  assert.equal(await p.isVisible('#mpj'), false);
  assert.ok((await p.locator('#mlg').boundingBox()).height < 48, 'satu baris');
  await p.click('#mka');
  assert.equal(await p.getAttribute('#mka', 'aria-expanded'), 'true');
  assert.match(await p.innerText('#mks'), /Arah jalan KA[^]*KA berhenti di stasiun/);
  await p.context().close();
});

await check('malam: dasar peta lebih gelap, nama stasiun tetap di atas putih', async () => {
  const warna = async (t) => {
    const p = await lama(t, '2027-01-06');
    await keMenu(p);
    const r = await p.evaluate(() => [
      getComputedStyle(document.querySelector('#mpbox')).backgroundColor,
      getComputedStyle(document.querySelector('.ml:not(.nk, .pd, .tr) > span')).backgroundColor,
    ]);
    await p.context().close();
    return r;
  };
  const [siang, malam] = await Promise.all([warna('12:00:00'), warna('20:30:00')]);
  assert.notEqual(malam[0], siang[0]);
  assert.equal(malam[1], siang[1]);
});

await akhiri();
