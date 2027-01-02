import assert from 'node:assert/strict';
import {
  akhiri,
  at,
  browser,
  buka,
  check,
  diam,
  errors,
  fakeTiles,
  fresh,
  jam,
  lama,
  openForm,
  server,
  tenang,
  waktu,
} from './alat.mjs';

await check('muat ulang tetap di menu yang sama; Kembali tetap berurutan', async () => {
  const p = await fresh('07:20:00');
  await p.click('#mn [data-m="vs"]');
  await p.reload();
  await p.waitForSelector('main:not(.booting)');
  assert.equal(await p.isVisible('#vs'), true);
  await p.goBack();
  assert.equal(await p.isVisible('#vc'), true);
  await p.context().close();
});

await check('pindah menu: sorotan bergeser dan isi berganti halus, tanpa sisa', async () => {
  const p = await fresh('07:20:00');
  const seen = await p.evaluate(() => {
    document.querySelector('#mn [data-m="vl"]').click();
    const q = (s) => document.querySelector(s);
    return [q('#vc').className, q('#vl').className, q('#vc').hidden, q('#vl').hidden];
  });
  assert.deepEqual(seen, ['keluar', 'masuk', true, false]);
  await p.waitForFunction(() => !document.querySelector('.masuk, .keluar'));
  assert.equal(await p.isVisible('#vc'), false);
  await tenang(p);
  const gap = await p.evaluate(() => {
    const m = document.querySelector('#mn');
    const b = m.querySelector('.on').getBoundingClientRect();
    const s = getComputedStyle(m, '::before');
    const x = m.getBoundingClientRect().left + 5 + new DOMMatrix(s.transform).m41;
    return Math.abs(x - b.left);
  });
  assert.ok(gap < 2, 'sorotan meleset ' + gap);
  // Diketuk beruntun: hanya menu terakhir yang tersisa
  await p.evaluate(() =>
    ['vs', 'vp', 'vc', 'vs'].forEach((m) => document.querySelector(`#mn [data-m="${m}"]`).click()),
  );
  await p.waitForFunction(() => !document.querySelector('.masuk, .keluar'));
  const open = await p.$$eval('main > section', (l) =>
    l.filter((e) => e.offsetWidth).map((e) => e.id),
  );
  assert.deepEqual(open, ['vs']);
  // "Kurangi gerakan" di setelan ponsel dihormati
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.click('#mn [data-m="vc"]');
  assert.equal(await p.locator('.masuk, .keluar').count(), 0);
  await p.context().close();
});

await check('ponsel mendatar: ruang isi cukup dan tombol tidak menempel', async () => {
  const p = await fresh('07:20:00', undefined, { viewport: { width: 740, height: 360 } });
  const r = await p.evaluate(() => {
    const q = (s) => document.querySelector(s).getBoundingClientRect();
    return {
      isi: innerHeight - q('.hd').bottom,
      samping: q('main').left + 16 - q('#mn').right, // menu di sisi kiri, tidak menutupi isi
      menu: [q('#mn').top, innerHeight - q('#mn').bottom],
      go: getComputedStyle(document.getElementById('go')).position,
    };
  });
  assert.ok(r.isi >= 300, 'ruang isi ' + r.isi);
  assert.ok(r.samping >= 8, 'jarak menu ' + r.samping);
  assert.ok(Math.min(...r.menu) >= 0, 'menu terpotong ' + r.menu);
  assert.equal(r.go, 'static');
  await p.context().close();
});

await check(
  'larut malam: menawarkan KA pertama pagi berikutnya, termasuk rute pindah KA',
  async () => {
    const p = await fresh('00:30:00', '2026-12-29');
    await p.goto(server.url + '#r=BKS-JAKK');
    await p.reload();
    await p.waitForSelector('main:not(.booting)');
    assert.match(
      await p.textContent('#s'),
      /KA terakhir sudah berangkat pukul 23\.47\. KA pertama berangkat pukul 04\.25 pada Selasa, 29 Desember/,
    );
    assert.equal(
      await p.locator('.nila button').count(),
      1,
      'KA terakhir sudah tidak bisa dinaiki',
    );
    await p.click('.nila [data-at]');
    assert.match(await p.locator('#o .kjt').first().textContent(), /04\.25/);
    assert.match(await p.textContent('#fsmt'), /Hari Ini, 29 Desember · 04\.25–05\.25/);
    assert.equal((await p.locator('#o .cd').allTextContents()).join(''), '', 'tanpa hitung mundur');
    await p.context().close();
  },
);

await check('tidak memutar lewat Pasar Senen; hitung mundur menyebut waktu berangkat', async () => {
  const p = await fresh('09:39:00');
  for (const r of ['CKR-THB', 'THB-CKR', 'BKS-SUD', 'MRI-KPB']) {
    await p.goto(server.url + '#r=' + r);
    await p.reload();
    await p.waitForSelector('main:not(.booting)');
    const t = await p.locator('#o > details.r').allTextContents();
    assert.ok(t.length >= 2 && !/Pasar Senen/.test(t.join()), r + ' ' + t.length);
    const jam = await p.locator('#o .cd').evaluateAll((e) => e.map((x) => +x.dataset.x));
    assert.deepEqual(
      jam,
      [...jam].sort((x, y) => x - y),
      r,
    );
    // Rute pindah KA yang lebih cepat ikut tampil di "Semua Rute"
    if (r == 'CKR-THB') {
      const c = p.locator('#o > details.r').first();
      assert.match(await c.textContent(), /09\.42[\s\S]*Bekasi[\s\S]*1 kali pindah/);
      // Rata kiri dengan waktu berangkat: di atasnya pada kartu utama (di dalam bilah), di bawahnya pada kartu lain
      for (const [k, utama] of [
        [c, true],
        [p.locator('#o > details.r').nth(1), false],
      ]) {
        const jb = await k.locator('.kjt').first().boundingBox();
        const hm = await k.locator('.cdn').boundingBox();
        const [atas, bawah] = utama ? [hm, jb] : [jb, hm];
        assert.ok(
          Math.abs(jb.x - hm.x - (utama ? 14 : 0)) < 2 && bawah.y >= atas.y + atas.height - 2,
          'letak hitung mundur',
        );
      }
      assert.match(await c.locator('.cdn').textContent(), /Segera berangkat, 3 menit lagi$/);
    }
  }
  await p.context().close();
  // Kebalikannya: dari cabang Pasar Senen ke arah Bekasi tidak lewat Manggarai. Berganti-ganti rute
  // di halaman yang sama, supaya jaringan kedua aturan tidak tertukar.
  const s = await fresh('17:28:00');
  for (const [r, via] of [
    ['BKS-THB', 'Pasar Senen'],
    ['KMO-BKS', 'Manggarai'],
    ['PSE-CKR', 'Manggarai'],
    ['CKR-THB', 'Pasar Senen'],
  ]) {
    await s.evaluate((x) => (location.hash = '#r=' + x), r);
    await s.reload();
    await s.waitForSelector('#o > details.r');
    const t = (await s.locator('#o > details.r').allTextContents()).join();
    assert.ok(!t.includes(via), r + ' lewat ' + via);
    if (r == 'PSE-CKR') assert.match(t, /Kemayoran/);
  }
  await s.context().close();
  // Larut malam, sesudah pilihan lain habis, KA yang memutar ditampilkan beserta keterangannya.
  const m = await fresh('22:35:00');
  for (const [r, isi] of [
    ['KMO-BKS', /22\.48[\s\S]*23\.55[\s\S]*KA Terakhir/],
    ['KMO-CKR', /22\.48[\s\S]*00\.42[\s\S]*Kampung Bandan/],
    ['PSE-BKS', /22\.44[\s\S]*23\.55/],
  ]) {
    await m.evaluate((x) => (location.hash = '#r=' + x), r);
    await m.reload();
    await m.waitForSelector('#o > details.r');
    assert.equal(await m.locator('#o > details.r').count(), 1, r);
    const t = await m.textContent('#o > details.r > summary');
    assert.match(t, isi);
    assert.match(t, /Memutar lewat Manggarai: pilihan terakhir/);
  }
  await m.context().close();
  const k = await fresh('22:40:00');
  await k.goto(server.url + '#r=MRI-KPB');
  await k.reload();
  await k.waitForSelector('#o > details.r');
  assert.deepEqual(await k.locator('#o .lsw').allTextContents(), ['Memutar lewat Pasar Senen']);
  await k.clock.setFixedTime(at('23:10:00', '2026-12-28'));
  await k.reload();
  await k.waitForSelector('#o > details.r');
  const akhir = await k.textContent('#o > details.r > summary');
  assert.match(akhir, /23\.52[\s\S]*00\.35[\s\S]*Memutar lewat Pasar Senen: pilihan terakhir/);
  await k.context().close();
  // KA langsung dan rute pindah KA bercampur, urut jam berangkat
  const q = await fresh('13:57:00');
  await q.goto(server.url + '#r=CKR-THB');
  await q.reload();
  await q.waitForSelector('main:not(.booting)');
  assert.deepEqual(await q.locator('#o .kjt:first-child').allTextContents(), [
    'Berangkat 14.00',
    'Berangkat 14.28',
  ]);
  assert.equal(await q.locator('#o > details.r.j').count(), 1);
  await q.context().close();
});

await check(
  'tanggal lain: KA tambahan besok bisa dicari; papan dan peta tetap hari ini',
  async () => {
    const p = await fresh('17:10:00', '2026-12-30');
    await p.goto(server.url + '#r=BOO-JAKK');
    await p.reload();
    await p.waitForSelector('main:not(.booting)');
    await openForm(p);
    await waktu(p);
    await p.click('#dyd > summary');
    await p.click('#dts [data-t="b"]');
    assert.equal(await p.isVisible('#t1'), true, 'beralih ke Pilih Jam');
    await p.fill('#t1', '23:15');
    await p.click('#go');
    assert.equal(await p.locator('#o .r[data-no^="D1/"]').count(), 2);
    assert.match(await p.textContent('#fsmt'), /Besok, 31 Desember · 23\.15–00\.15/);
    // Libur nasional dari kolom tanggal
    await openForm(p);
    await waktu(p);
    await p.click('#dts [data-t="l"]');
    await p.fill('#dt', '2027-01-01');
    assert.match(await p.textContent('#dyl'), /Jumat, 1 Januari · Akhir Pekan\/Libur/);
    assert.match(await p.textContent('#dayn'), /libur nasional Tahun Baru 2027/);
    await p.click('#mn [data-m="vs"]');
    assert.match(await p.textContent('#pbd'), /\d+ menit lagi/);
    assert.equal(await p.getAttribute('#ps', 'data-c'), 'BOO', 'mengikuti asal pencarian');
    await p.click('#pm [data-pm="L"]');
    await p.waitForSelector('#pp .tr');
    assert.match(await p.textContent('#pn'), /^Jumat, 1 Januari/);
    assert.equal(await p.locator('#pp .tr.gone, #pp .tr.nxt').count(), 0);
    await p.click('#pnr');
    assert.match(await p.textContent('#pn'), /Hari Kerja/);
    assert.equal(await p.locator('#pp .tr.nxt').count(), 1);
    // "Sekarang" kembali ke hari ini
    await p.click('#mn [data-m="vc"]');
    await openForm(p);
    await p.click('#dts [data-t="b"]');
    await waktu(p);
    await p.click('#tmk [data-k="n"]');
    assert.match(await p.textContent('#dyl'), /^Rabu, 30 Desember/);
    await p.context().close();
  },
);

await check('Per Stasiun: KA bisa dibuka dan tetap terbuka saat papan diperbarui', async () => {
  const p = await fresh('17:10:00', '2026-12-28');
  await p.click('#mn [data-m="vs"]');
  const row = p.locator('#pbd .fbr').nth(2);
  const no = await row.getAttribute('data-no');
  await row.locator('summary').click();
  await row.locator('ol.d').waitFor();
  assert.ok((await row.locator('ol.d li').count()) > 3);
  await p.clock.runFor(70_000);
  const same = p.locator(`#pbd .fbr[data-no="${no}"]`);
  assert.ok((await same.locator('ol.d li').count()) > 3);
  assert.equal(
    await p.evaluate(() => document.activeElement.closest('details')?.dataset.no),
    no,
    'fokus tidak hilang',
  );
  await same.locator('summary').click();
  assert.equal(await p.locator('#pbd .fbr[open]').count(), 0);
  await p.context().close();
});

await check(
  'pengumuman acara: jam KA per lin; satu baris yang meredup setelah dibaca',
  async () => {
    const p = await fresh('17:10:00', '2026-12-31');
    // Berapa pun jumlahnya, cukup satu baris: judul singkat digabung, jumlah yang baru di lencana.
    const row = p.locator('#nban .nbn');
    assert.equal(await row.count(), 1);
    assert.match(await row.locator('b').textContent(), /^Acara Malam, Tarif Khusus, /);
    assert.equal(await row.locator('i').textContent(), '3');
    assert.ok((await row.boundingBox()).height <= 48);
    await row.click();
    assert.match(
      await p.locator('#nls .nt.tm-tahunbaru .nwh').textContent(),
      /^31 Desember 2026 dan 1 Januari 2027$/,
    );
    assert.equal(await p.locator('#nls .ntl').count(), 5);
    assert.equal(await p.locator('#nls .ntj b').count(), 33);
    assert.match(await p.textContent('#nls .nwh'), /Malam 31 Desember 2026/);
    assert.match(await p.textContent('#nls .ntl'), /Bogor → Jakarta Kota23\.2100\.0900\.24/);
    assert.equal(await p.locator('#nls .ntu li').count(), 3);
    await p.click('#mn [data-m="vc"]');
    assert.equal(await p.locator('#nban .nbn.lama').count(), 1);
    assert.equal(await row.locator('i').count(), 0, 'lencana hilang setelah dibaca');
    await p.context().close();
  },
);

await check('Lin Merak: pindah di Rangkasbitung, dan keretanya bergerak di peta', async () => {
  const p = await fresh('05:30:00', '2026-12-28');
  await p.goto(server.url + '#r=BKS-MER');
  await p.waitForSelector('#o details.r');
  const o = await p.textContent('#o');
  assert.match(o, /Tanah Abang.*Rangkasbitung.*12\.15/);
  await p.locator('#o details.r > summary').first().click();
  assert.match(await p.textContent('#o'), /Pindah KA di Rangkasbitung/);
  await p.clock.setFixedTime(at('07:10:30', '2026-12-28'));
  await p.click('#mn [data-m="vp"]');
  await p.waitForSelector('.mt');
  await p.locator('#mpf [data-l="L"]').click();
  await diam(p, '.leaflet-map-pane');
  const m = p.locator('.mt[data-no="358"]');
  const a = await m.boundingBox();
  const box = await p.locator('#mpbox').boundingBox();
  assert.ok(a.x > box.x && a.x < box.x + box.width, 'peta tidak bergeser ke Lin Merak');
  await p.clock.setFixedTime(at('07:16:30', '2026-12-28'));
  await p.clock.runFor(2000);
  await tenang(p, true);
  const b = await m.boundingBox();
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 3, 'kereta Lin Merak tidak bergerak');
  await p.context().close();
});

await check('Lin Walahar: pindah di Cikarang, KA Jatiluhur, dan kereta di peta', async () => {
  const p = await fresh('05:00:00', '2026-12-28');
  await p.goto(server.url + '#r=BKS-PWK');
  await p.waitForSelector('#o details.r');
  await p.locator('#o details.r > summary').first().click();
  assert.match(await p.textContent('#o'), /Pindah KA di Cikarang/);
  await p.clock.setFixedTime(at('15:10:00', '2026-12-28'));
  await p.goto(server.url + '#r=CKR-CKP');
  await p.reload();
  await p.waitForSelector('#o details.r[data-no="382"]');
  assert.match(await p.textContent('#o details.r[data-no="382"]'), /Commuter Line Jatiluhur/);
  await p.clock.setFixedTime(at('15:55:00', '2026-12-28'));
  await p.click('#mn [data-m="vp"]');
  await p.waitForSelector('.mt');
  await p.locator('#mpf [data-l="W"]').click();
  await diam(p, '.leaflet-map-pane');
  const m = await p.locator('.mt[data-no="382"]').boundingBox();
  const box = await p.locator('#mpbox').boundingBox();
  assert.ok(m.x > box.x && m.x < box.x + box.width, 'peta tidak bergeser ke Lin Walahar');
  await p.context().close();
});

await check(
  'Lin Garut dan Bandung Raya: rute, KA langsung, papan, dan kereta di peta',
  async () => {
    const p = await fresh('12:00:00', '2026-12-28');
    await p.goto(server.url + '#r=BKS-GRT');
    await p.waitForSelector('#o details.r');
    await p.locator('#o details.r > summary').first().click();
    const o = await p.textContent('#o');
    assert.match(o, /Pindah KA di Cikarang/);
    assert.match(o, /Pindah KA di Purwakarta/);
    assert.match(o, /21\.38/); // KA 388 tiba di Garut
    await p.goto(server.url + '#r=GRT-MER');
    await p.reload();
    await p.waitForFunction(() =>
      /tidak bisa selesai dalam satu hari/.test(document.body.innerText),
    );
    await p.clock.setFixedTime(at('17:10:00', '2026-12-28'));
    await p.goto(server.url + '#r=PDL-CCL');
    await p.reload();
    await p.waitForSelector('#o details.r[data-no="402"]');
    assert.ok(await p.locator('#o details.r[data-no="388"]').count(), 'KA Lin Garut ditawarkan');
    await p.click('#mn [data-m="vp"]');
    await p.waitForSelector('.mt');
    await p.locator('#mpf [data-l="D"]').click();
    await p.clock.setFixedTime(at('17:35:00', '2026-12-28'));
    await p.clock.runFor(2000);
    await diam(p, '.leaflet-map-pane');
    const m = await p.locator('.mt[data-no="402"]').boundingBox();
    const box = await p.locator('#mpbox').boundingBox();
    assert.ok(m.x > box.x && m.x < box.x + box.width, 'peta tidak bergeser ke Lin Bandung Raya');
    await p.context().close();
  },
);

await check(
  'tunggu lama: kartu menyebut berangkat paling lambat dan bisa langsung dibuka',
  async () => {
    const p = await fresh('12:59:00', '2026-12-28');
    await p.goto(server.url + '#r=BKS-PWK');
    await p.waitForSelector('#o details.j');
    assert.ok((await p.locator('#o details.j').count()) > 1);
    assert.equal(await p.locator('#o .sar', { hasText: '18.20' }).count(), 1, 'cukup sekali');
    assert.match(await p.innerText('#o .sar'), /18\.20 \(KA terakhir\)/);
    assert.equal(await p.locator('#o details.j .hidn').count(), 0);
    assert.doesNotMatch(await p.textContent('#o'), /tersingkat/);
    await p.click('#o .sar');
    await p.locator('#o details.j .kjt', { hasText: '18.20' }).first().waitFor();
    assert.doesNotMatch(await p.locator('#o details.j').first().textContent(), /Bisa berangkat/);
    await p.context().close();
  },
);

await check(
  'Lin Bandara: ditemukan dengan sebutan umum, ditawarkan untuk bandara atau bila satu-satunya KA langsung',
  async () => {
    const p = await fresh('13:30:00', '2026-12-28');
    await p.click('#b');
    await p.fill('#pkq', 'soetta');
    await p.locator('#pkl [data-c="BST"]').click();
    await p.click('#go');
    await p.waitForSelector('#o details.r');
    assert.match(await p.textContent('#s'), /Tidak ada KA langsung/);
    assert.doesNotMatch(await p.textContent('body'), /Rp ?\d|[Pp]erkiraan tarif/);
    await p.goto(server.url + '#r=MRI-DU');
    await p.waitForSelector('#o details.r');
    assert.doesNotMatch(await p.textContent('#o'), /KA 8\d\d\/8\d\d/);
    // Sudirman Baru-Bogor: KA Bandara satu-satunya yang langsung, tampil bersama rute KRL
    await p.clock.setFixedTime(at('18:34:00', '2026-12-28'));
    await p.goto(server.url + '#r=SUDB-BOO');
    await p.reload();
    await p.waitForSelector('#o > details.r');
    const ka = p.locator('#o > details.r', { hasText: 'KA 899/900' });
    assert.match(await ka.textContent(), /18\.38[\s\S]*19\.46[\s\S]*Memakai tiket KA Bandara/);
    assert.ok((await p.locator('#o > details.j').count()) > 1, 'rute KRL tetap tampil');
    assert.equal(await p.locator('#o .kb', { hasText: 'KA Terakhir' }).count(), 0);
    await p.click('#g [data-v="1"]');
    assert.equal(await p.locator('#o > details.r').count(), 1);
    // Pindah ke rute tanpa pilihan: saringan hilang dan kembali ke semua rute
    for (const x of ['BKS-BOO', 'MRI-BOO']) {
      await p.goto(server.url + '#r=' + x);
      await p.reload();
      await p.waitForSelector('#o > details.r');
      assert.equal(await p.isVisible('#g'), false, x);
    }
    await p.context().close();
  },
);

await check('layar awal: KA berikutnya tampil tanpa menekan Lihat Jadwal', async () => {
  const p = await fresh('17:40:00', '2026-12-28');
  const aw = p.locator('#aw .r');
  assert.equal(await aw.count(), 3);
  assert.match(await aw.first().textContent(), /17\.47.*18\.16.*Berangkat 7 menit lagi.*KA 5575/);
  // Mengikuti pilihan stasiun, dan hilang bila waktunya bukan sekarang
  await p.click('#b');
  await p.locator('#pkl [data-c="JAKK"]').click();
  assert.match(await aw.first().textContent(), /18\.44.*Manggarai.*Tunggu 5 menit/);
  await waktu(p);
  await p.click('#tmk [data-k="d"]');
  assert.equal(await p.isVisible('#aw'), false);
  await waktu(p);
  await p.click('#tmk [data-k="n"]');
  // Ketuk: semua hasil, dengan KA pertama yang sama
  await aw.first().click();
  assert.equal(await p.isVisible('#aw'), false);
  assert.match(await p.locator('#o > details.r').first().textContent(), /17\.47.*18\.44/);
  await p.click('#fsm');
  assert.equal(await p.isVisible('#aw'), false, 'hasil sudah tampil di bawah formulir');
  await p.context().close();
  // Sama dengan hasil pencarian untuk rute memutar, KA Bandara, dan larut malam; kosong bila tidak ada
  for (const [t, a, b, n] of [
    ['18:34:00', 'SUDB', 'BOO', 3],
    ['09:39:00', 'CKR', 'THB', 2],
    ['23:10:00', 'MRI', 'KPB', 1],
    ['01:30:00', 'BKS', 'MRI', 0],
  ]) {
    const q = await fresh(t, '2026-12-28');
    await q.evaluate((r) => localStorage.setItem('jkrl_last', JSON.stringify(r)), { a, b });
    await q.reload();
    await q.waitForSelector('main:not(.booting)');
    const awal = await q.locator('#aw .kjt').allTextContents();
    assert.equal(awal.length, n * 2, a + b);
    if (!n) {
      assert.match(
        await q.textContent('#aw'),
        /KA Pertama 2 jam 55 menit lagi\D*04\.25 pada Senin, 28 Desember\. KA terakhir/,
      );
      await q.locator('#aw button', { hasText: 'KA Pertama 04.25' }).click();
      assert.match(await q.textContent('#fsmt'), /Hari Ini, 28 Desember · 04\.25–05\.25/);
      assert.match(await q.locator('#o .kjt').first().textContent(), /04\.25/);
    } else {
      await q.click('#go');
      const hasil = await q.locator('#o > .r:not(.hid) .kjt').allTextContents();
      assert.deepEqual(awal, hasil.slice(0, n * 2), a + b);
    }
    await q.context().close();
  }
});

await check('stasiun terdekat, dan kembali ke semua lin dari saringan', async () => {
  const lokasi = { latitude: -6.195, longitude: 106.823 };
  const p = await fresh('07:20:00', undefined, {
    permissions: ['geolocation'],
    geolocation: lokasi,
  });
  await p.click('#a');
  assert.equal(await p.locator('#pkf button').count(), 10);
  await p.click('#pkf [data-f="T"]');
  assert.equal(await p.locator('#pkl li[data-c]').count(), 11);
  await p.click('#pku');
  assert.ok((await p.locator('#pkl li[data-c]').count()) > 80);
  assert.equal(await p.isVisible('#pku'), false);
  await p.click('#pkn');
  const dekat = p.locator('#pkl li[data-c]').first();
  await p.locator('#pkl .gh', { hasText: 'Stasiun Terdekat' }).waitFor();
  assert.match(await dekat.textContent(), /Sudirman.* · 800 m/);
  await dekat.click();
  assert.match(await p.getAttribute('#a', 'data-c'), /^SUDB?$/);
  await p.click('#mn [data-m="vp"]');
  await p.waitForSelector('.mt');
  await p.click('#mpf [data-l="T"]');
  await p.click('#mpa');
  assert.equal(await p.isVisible('#mpa'), false);
  assert.doesNotMatch(await p.textContent('#mpc'), / di Lin/);
  await p.context().close();
  const q = await fresh('07:20:00');
  await q.click('#a');
  await q.click('#pkn');
  await q.locator('#pkm', { hasText: 'Izin lokasi ditolak' }).waitFor();
  await q.context().close();
});

await check('dini hari: waktu pagi berarti hari ini, bukan hari operasi semalam', async () => {
  const cari = async (tgl, k, jamnya) => {
    const p = await fresh('00:30:00', tgl);
    await p.evaluate(() => localStorage.setItem('jkrl_last', '{"a":"BOO","b":"JAKK"}'));
    await p.reload();
    await p.waitForSelector('main:not(.booting)');
    await waktu(p);
    await p.click(`#tmk [data-k="${k}"]`);
    await p.fill(k == 'a' ? '#t3' : '#t1', jamnya);
    await p.click('#go');
    await p.waitForSelector('#o > .r');
    return p;
  };
  // Minggu malam ke Senin: jadwal hari kerja, termasuk KA yang tidak ada pada hari Minggu
  const p = await cari('2026-12-28', 'd', '06:00');
  assert.match(await p.textContent('#fsmt'), /Hari Ini, 28 Desember · 06\.00–07\.00/);
  assert.match(await p.textContent('#o'), /06\.11/);
  // Waktu diubah kembali ke sesudah tengah malam: hari operasi semalam
  await p.click('#fsm');
  await waktu(p);
  assert.match(await p.textContent('#dyl'), /Senin, 28 Desember · Hari Kerja/);
  await p.fill('#t1', '00:40');
  assert.match(await p.textContent('#dyl'), /Minggu, 27 Desember · Akhir Pekan/);
  // "Malam Ini" bersama waktu pagi tidak masuk akal: kembali ke Sekarang
  await p.fill('#t1', '06:00');
  await waktu(p);
  await p.click('#dyd > summary');
  await p.click('#dts [data-t="h"]');
  assert.equal(await p.getAttribute('#tmk [data-k="n"]', 'aria-pressed'), 'true');
  assert.match(await p.textContent('#dyl'), /Minggu, 27 Desember/);
  await p.context().close();
  // Jumat malam ke Sabtu: KA hari kerja tidak ditawarkan
  const q = await cari('2026-12-19', 'd', '06:00');
  assert.match(await q.textContent('#fsmt'), /Hari Ini, 19 Desember/);
  assert.doesNotMatch(await q.textContent('#o'), /06\.11/);
  await q.context().close();
  const r = await cari('2026-12-28', 'a', '07:30');
  assert.match(await r.textContent('#fsmt'), /Hari Ini, 28 Desember · Tiba paling lambat/);
  await r.context().close();
});

await check('waktu yang sudah lewat: ditandai, dan besok bisa dibuka sekali ketuk', async () => {
  const p = await fresh('17:40:00', '2026-12-28');
  await jam(p);
  await p.fill('#t1', '06:00');
  await p.click('#go');
  assert.match(await p.textContent('#fsmt'), /Hari Ini, 28 Desember · 06\.00–07\.00/);
  assert.equal(await p.locator('#o .r:not(.gone)').count(), 0);
  await p.click('#basb');
  assert.match(await p.textContent('#fsmt'), /Besok, 29 Desember · 06\.00–07\.00/);
  assert.equal(await p.locator('#o .r.gone').count(), 0);
  assert.equal(await p.isHidden('#bas'), true);
  await p.context().close();
});

await check('saringan Langsung/Pindah KA hanya bila keduanya ada pada waktu itu', async () => {
  const p = await fresh('20:40:00', '2026-12-28');
  await p.goto(server.url + '#r=BKS-JAKK');
  await p.reload();
  await p.waitForSelector('#o > .r');
  assert.equal(await p.isVisible('#g'), true);
  for (const v of ['1', '2']) {
    await p.click(`#g [data-v="${v}"]`);
    assert.ok(await p.locator('#o > .r').count(), 'tab ' + v + ' tidak boleh kosong');
  }
  await p.context().close();
});

await check('nama lin bisa ditampilkan; kode lin terbaca; menu tidak berubah tinggi', async () => {
  const p = await fresh('07:20:00', undefined, { viewport: { width: 320, height: 568 } });
  // Ikon lin tidak menimpa tulisan "Tujuan"
  const [t, i] = await p.evaluate(() =>
    ['#b small', '#b .ics'].map((s) => {
      const g = document.createRange();
      g.selectNodeContents(document.querySelector(s));
      return g.getBoundingClientRect().toJSON();
    }),
  );
  assert.ok(i.left >= t.right || i.top >= t.bottom, 'ikon menimpa label');
  await p.click('#a');
  assert.equal(await p.locator('#pkf .nl:visible').count(), 0);
  await p.click('#pkd');
  assert.equal(await p.locator('#pkf .nl:visible').count(), 10);
  const f = await p.locator('#pkf').boundingBox();
  assert.ok(f.y >= (await p.locator('#pkq').boundingBox()).y + 40, 'baris lin tetap terlihat');
  await p.click('#pkf [data-f="L"]');
  assert.equal(await p.locator('#pkf .nl:visible').count(), 0);
  await p.click('#pkx');
  await p.click('#mn [data-m="vp"]');
  await p.waitForSelector('.mt');
  await p.click('#mpn');
  assert.match(await p.locator('#mpf [data-l="W"]').innerText(), /LW\s*Walahar/);
  const kecil = await p.evaluate(() =>
    [...document.querySelectorAll('.ic, #mn span')]
      .filter((e) => e.checkVisibility() && parseFloat(getComputedStyle(e).fontSize) < 12)
      .map((e) => e.textContent),
  );
  assert.deepEqual(kecil, []);
  await p.context().close();
  const w = await fresh('07:20:00', undefined, { viewport: { width: 1366, height: 768 } });
  for (const m of ['vs', 'vl', 'vc']) {
    await w.click(`#mn [data-m="${m}"]`);
    const h = await w
      .locator('#mn button:visible')
      .evaluateAll((l) => l.map((e) => Math.round(e.offsetHeight)));
    assert.equal(new Set(h).size, 1, m + ' ' + h);
  }
  await w.context().close();
});

await check('KA terakhir untuk rute ini disebut di bawah hasil dan bisa dibuka', async () => {
  const p = await fresh('17:40:00', '2026-12-28');
  await p.click('#go');
  assert.match(
    await p.innerText('.akhir'),
    /^KA terakhir berangkat pukul 00\.17, tiba pukul 00\.45$/,
  );
  await p.click('.akhir');
  assert.match(await p.textContent('#fsmt'), /00\.17–01\.17/);
  assert.match(await p.textContent('#o .kb'), /^KA Terakhir$/);
  assert.equal(await p.locator('.akhir').count(), 0, 'sudah ada di daftar');
  // KA langsung terakhir, sedangkan dengan pindah KA masih bisa berangkat lebih malam
  await p.goto(server.url + '#r=PI-MRI');
  await p.reload();
  await p.waitForSelector('#o > .r');
  await openForm(p);
  await jam(p);
  await p.fill('#t1', '20:40');
  await p.click('#go');
  assert.match(await p.innerText('.akhir'), /^KA terakhir \(pindah KA\) berangkat pukul 22\.46/);
  assert.match(await p.textContent('#o .kb.lo'), /^Langsung Terakhir$/);
  await p.click('#g [data-v="1"]');
  assert.equal(await p.locator('.akhir').count(), 0);
  await p.context().close();
});

await check('layar awal: kepala menurut waktu, kartu utama, dan kabar', async () => {
  // [waktu, tanggal, langit, kabar]: rutenya sama, yang berubah hanya waktunya
  for (const [t, d, langit, kabar] of [
    ['05:20:00', '2026-12-29', 'fajar', []],
    [
      '13:05:00',
      '2026-12-31',
      'siang',
      [/^Besok libur nasional Tahun Baru 2027\. Jadwal rute ini (sama|berbeda)\.$/],
    ],
    ['17:20:00', '2027-01-03', 'senja', [/^Besok hari kerja\. Jadwal rute ini (sama|berbeda)\.$/]],
    [
      '20:40:00',
      '2026-12-29',
      'malam',
      [/^KA terakhir .*berangkat pukul \d\d\.\d\d/, /^Besok pagi: .* mulai pukul 06\.00$/],
    ],
  ]) {
    const p = await fresh(t, d);
    await p.waitForSelector('#aw .uta');
    assert.equal(await p.getAttribute('html', 'data-langit'), langit);
    assert.equal(await p.textContent('.hi small'), 'Teman perjalanan Anda');
    assert.equal(
      await p.getAttribute('meta[name="theme-color"]', 'content'),
      await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--hd1')),
    );
    const k = p.locator('#aw .hidn');
    assert.equal(await k.count(), kabar.length, t);
    for (const [i, r] of kabar.entries())
      assert.match(await k.nth(i).locator('span').textContent(), r);
    // Di kartu utama sisa waktunya di bilah penuh, jadi hurufnya tidak perlu besar; KA sesudahnya lebih ringkas
    const [sisa, jam, utama, baris] = await p.evaluate(() => {
      const q = (x) => document.querySelector(x);
      const px = (x) => parseFloat(getComputedStyle(q(x)).fontSize);
      return [
        px('#aw .uta .cdn'),
        px('#aw .uta .kjt'),
        q('#aw .uta').offsetHeight,
        q('#aw .rks .r').offsetHeight,
      ];
    });
    assert.ok(sisa < jam && sisa == 15 && utama > baris * 1.5, [sisa, jam, utama, baris].join());
    await p.context().close();
  }
});

await check('bilah sisa waktu: satu ukuran huruf, tiga keadaan, dan tetap menonjol', async () => {
  const keadaan = [
    ['07:32:20', 'Berangkat', '6 menit lagi', '--tx'],
    ['07:37:10', 'Segera berangkat', '1 menit lagi', '--warn'],
    ['07:38:10', 'Berangkat', 'sekarang', '--ok'],
  ];
  const hasil = await Promise.all(
    keadaan.map(async ([t]) => {
      const p = await buka(t, '2027-01-06', { last: { a: 'BKS', b: 'SUD' } });
      await p.waitForSelector('#aw .cdn.on');
      const r = await p.evaluate(() => {
        const e = document.querySelector('#aw .cdn.on');
        const [x, k] = [e, e.closest('.r')].map((z) => z.getBoundingClientRect());
        const uji = document.body.appendChild(document.createElement('i'));
        const warna = Object.fromEntries(
          ['--tx', '--warn', '--ok'].map((v) => {
            uji.style.color = `var(${v})`;
            return [getComputedStyle(uji).color, v];
          }),
        );
        uji.remove();
        return {
          teks: e.textContent,
          tepi: [e.firstElementChild.nextSibling, e.lastElementChild].map((z) => {
            const q = document.createRange();
            q.selectNodeContents(z);
            return q.getBoundingClientRect();
          }),
          huruf: new Set(
            [e, ...e.querySelectorAll('span:not(.sr)')].map((z) => getComputedStyle(z).fontSize),
          ).size,
          latar: warna[getComputedStyle(e).backgroundColor],
          penuh: Math.abs(x.left - k.left) + Math.abs(x.right - k.right) + Math.abs(x.top - k.top),
          bilah: document.querySelectorAll('#aw .cdn.on').length,
        };
      });
      await p.context().close();
      return r;
    }),
  );
  hasil.forEach((r, i) => {
    const [, kiri, kanan, latar] = keadaan[i];
    assert.ok(r.teks.includes(kiri) && r.teks.endsWith(kanan), r.teks);
    assert.equal(r.huruf, 1, 'sama besar');
    assert.equal(r.latar, latar);
    assert.ok(r.penuh < 1, 'bilah sampai ke tepi kartu');
    assert.ok(r.tepi[0].right < r.tepi[1].left, 'di kedua ujung');
    assert.equal(r.bilah, 1);
  });
});

await check(
  'hasil: garis posisi tetap di kartu utama sampai menit berangkatnya lewat',
  async () => {
    const p = await buka('07:37:30', '2027-01-06', { last: { a: 'BKS', b: 'SUD' } });
    await p.click('#go');
    const kartu = () =>
      p.$$eval('#o .r', (l) =>
        ['.cdn.on', '.posk'].map((s) =>
          l.filter((e) => e.querySelector(s)).map((e) => e.dataset.k),
        ),
      );
    for (const [maju, sisa] of [
      [0, /1 menit lagi$/],
      [45_000, /Berangkat sekarang$/], // 07.38.27
      [60_000, /Berangkat \d+ menit lagi$/], // 07.39.21
    ]) {
      await p.clock.runFor(maju + 6000);
      assert.match(await p.textContent('#o .cdn.on'), sisa);
      const [bilah, posisi] = await kartu();
      assert.equal(bilah.length, 1);
      assert.deepEqual(posisi, bilah, String(sisa));
    }
    await p.context().close();
  },
);

await check(
  'hasil: KA terdekat menjadi kartu utama; menu yang aktif membuka formulir',
  async () => {
    const p = await fresh('17:40:00', '2026-12-08');
    await p.click('#go');
    await p.waitForSelector('#o .cdn.on');
    const utama = p.locator('#o .r:has(> summary .cdn.on)');
    assert.equal(await utama.count(), 1);
    const px = (s) => p.$eval(s, (e) => parseFloat(getComputedStyle(e).fontSize));
    assert.ok((await px('#o .cdn.on')) < (await px('#o .kjt')));
    // Terbuka: posisi KA cukup sekali, dan semua huruf ada di dalam skala
    await utama.locator('> summary').click();
    await p.waitForSelector('#o .r[open] .jm');
    // Jam, nama stasiun, dan label Naik/Turun satu baris, walau di bawah namanya ada lin terhubung
    const miring = await p.$$eval('#o .r[open] li.e', (l) =>
      l.map((e) => {
        const tengah = (x) => {
          const q = document.createRange();
          q.selectNodeContents(x);
          const r = q.getBoundingClientRect();
          return r.top + r.height / 2;
        };
        const [b, n, em] = [
          e.querySelector('b'),
          e.querySelector('span').firstChild,
          e.querySelector('em'),
        ];
        const titik =
          e.getBoundingClientRect().top + parseFloat(getComputedStyle(e, '::after').top);
        return Math.max(...[b, n, em].map((x) => Math.abs(tengah(x) - titik)));
      }),
    );
    assert.ok(miring.length == 2 && Math.max(...miring) <= 2, miring.join());
    assert.equal(
      await p.locator('#o .r[open]:has(> .pre) .posk').filter({ visible: true }).count(),
      0,
    );
    const ganjil = await p.$$eval('#vc *', (l) =>
      l
        .filter((e) => e.checkVisibility() && !e.closest('.ic, svg') && e.textContent.trim())
        .map((e) => [getComputedStyle(e), e.className])
        .filter(
          ([c]) =>
            ![12, 13, 15, 16, 18, 20, 24].includes(parseFloat(c.fontSize)) || +c.fontWeight > 700,
        )
        .map(([c, k]) => `${k}: ${c.fontSize} ${c.fontWeight}`),
    );
    assert.deepEqual(ganjil, []);
    // Cari Jadwal diketuk lagi: formulir terbuka di dekat jempol tanpa mencari tombol Ubah
    assert.equal(await p.isVisible('#go'), false);
    await p.click('#mn [data-m=vc]');
    assert.equal(await p.isVisible('#go'), true);
    await p.context().close();
  },
);

await check(
  'peta di atas formulir: hanya bagi yang pernah mencari, tertutup saat digulir',
  async () => {
    const buka = async (simpan, o) => {
      const p = await fresh('17:40:00', '2026-12-08', o);
      await p.evaluate((x) => {
        for (const k in x) localStorage.setItem('jkrl_' + k, JSON.stringify(x[k]));
      }, simpan);
      await p.reload();
      await p.waitForSelector('main:not(.booting)');
      await p.clock.runFor(1000);
      return p;
    };
    const last = { a: 'BKS', b: 'SUD' };
    const p = await buka({ last });
    await p.waitForSelector('#ptx .mt', { state: 'attached' });
    assert.match(await p.textContent('#ptb'), /^\s*\d+ KA berjalan · perkiraan\s*Buka Peta ›/);
    assert.ok(await p.isVisible('.pta > a[href*="openstreetmap.org/copyright"]'));
    assert.ok((await p.$eval('#pta', (e) => e.offsetHeight)) >= 200, 'tinggi peta');
    // Tombol utama dan jam KA terdekat terlihat tanpa menggulir
    const bawah = (s) => p.$eval(s, (e) => e.getBoundingClientRect().bottom);
    const menu = await p.$eval('#mn', (e) => e.getBoundingClientRect().top);
    assert.ok((await bawah('#go')) < menu && (await bawah('#aw .uta .kjt')) < menu);
    // Isi peta di sini tidak menjadi pemberhentian Tab
    assert.equal(await p.$eval('#ptx', (e) => e.inert), true);
    // Formulir menutupi peta seluruhnya
    await p.click('#ptn');
    await p.waitForFunction(
      () => Math.abs(document.querySelector('#lbr').getBoundingClientRect().top) < 2,
    );
    // Selama tertutup, kereta tidak digambar; begitu terlihat lagi, bergerak lagi
    const letak = () => p.$$eval('#ptx .mt', (l) => l.map((e) => e.style.transform).join());
    const diam = await letak();
    await p.clock.runFor(20000);
    assert.equal(await letak(), diam);
    await p.evaluate(() => scrollTo(0, 0));
    await p.clock.runFor(2000);
    assert.notEqual(await letak(), diam);
    // Ketuk peta: menu Peta memakai peta yang sama; kembali: dipinjam lagi
    await p.click('#ptb', { position: { x: 180, y: 70 } });
    assert.equal(await p.locator('#vp #mpbox').filter({ visible: true }).count(), 1);
    assert.equal(await p.$eval('#mpbox', (e) => !!e.closest('[inert]')), false);
    await p.click('#mn [data-m=vc]');
    assert.equal(await p.locator('#ptx #mpbox').count(), 1);
    // Hasil pencarian memakai seluruh layar
    await p.click('#go');
    await p.waitForSelector('#o .r');
    assert.equal(await p.isVisible('#pta'), false);
    const atas = await p.$eval('#fsr', (e) => e.getBoundingClientRect().top);
    assert.ok(atas >= 0 && atas < 200, 'letak hasil ' + atas);
    // Muat ulang tetap menampilkan hasil; membuka formulir lagi menampilkan petanya, lalu hilang saat dicari
    await p.reload();
    await p.waitForSelector('#o .r');
    await p.clock.runFor(1000);
    assert.equal(await p.isVisible('#pta'), false);
    await p.click('#mn [data-m=vc]');
    await p.waitForSelector('#ptx .mt', { state: 'attached' });
    assert.ok((await p.isVisible('#pta')) && (await p.isVisible('#a')));
    await p.click('#go');
    assert.equal(await p.isVisible('#pta'), false);
    await p.context().close();
    for (const [simpan, o] of [
      [{}],
      [{ last, rute: [{ a: 'BOO', b: 'JAKK' }] }],
      [{ last }, { viewport: { width: 320, height: 568 } }],
      [{ last }, { viewport: { width: 1200, height: 800 } }],
    ]) {
      const q = await buka(simpan, o);
      assert.equal(await q.isVisible('#pta'), false, JSON.stringify([simpan, o]));
      assert.equal(await q.locator('#ptx #mpbox').count(), 0);
      await q.context().close();
    }
  },
);

await check('layar awal menandai KA terakhir', async () => {
  const p = await fresh('23:38:00', '2026-12-28');
  assert.match(await p.innerText('#aw .r'), /00\.17[\s\S]*KA Terakhir/);
  await p.context().close();
  const q = await fresh('17:40:00', '2026-12-28');
  assert.equal(await q.locator('#aw .kb').count(), 0);
  await q.context().close();
});

await check('Per Stasiun: stasiun yang tampil bisa langsung menjadi asal pencarian', async () => {
  const p = await fresh('07:20:00', '2026-12-28');
  await p.click('#mn [data-m="vs"]');
  await p.click('#ps');
  await p.click('#pkl li[data-c="DP"]');
  await p.click('#dari');
  assert.equal(await p.textContent('#pkt'), 'Stasiun Tujuan');
  await p.click('#pkl li[data-c="TNG"]');
  assert.equal(await p.textContent('#a b'), 'Depok');
  assert.equal(await p.textContent('#b b'), 'Tangerang');
  assert.ok(await p.locator('#aw .r').count());
  await p.context().close();
});

await check(
  'tanggal di luar batas ditolak dengan alasan; tombol tidak menutupi kolomnya',
  async () => {
    const p = await fresh('17:40:00', '2026-12-28');
    await waktu(p);
    await p.click('#tmk [data-k="d"]');
    await waktu(p);
    await p.click('#dyd summary');
    await p.click('#dts [data-t="l"]');
    const pilih = (v) =>
      p.evaluate((x) => {
        const d = document.getElementById('dt');
        d.focus();
        d.value = x;
        d.dispatchEvent(new Event('change'));
        d.blur();
      }, v);
    await pilih('2026-12-03');
    assert.match(
      await p.textContent('#dte'),
      /^Tanggal 3 Desember 2026 sudah lewat\. .*Senin, 28 Desember 2026\.$/,
    );
    assert.equal(await p.inputValue('#dt'), '2026-12-28');
    const [pesan, menu] = [
      await p.locator('#dte').boundingBox(),
      await p.locator('#mn').boundingBox(),
    ];
    assert.ok(pesan.y + pesan.height <= menu.y, 'pesan tertutup menu bawah');
    await pilih('2028-01-03');
    assert.match(await p.textContent('#dte'), /paling jauh .* 31 Desember 2027\./);
    await pilih('2026-12-31');
    assert.equal(await p.textContent('#dte'), '');
    assert.match(await p.textContent('#dyl'), /Kamis, 31 Desember/);
    const [d, g] = [await p.locator('#dt').boundingBox(), await p.locator('#go').boundingBox()];
    assert.ok(g.y >= d.y + d.height, 'tombol menutupi kolom tanggal');
    await p.context().close();
  },
);

await check(
  'dini hari: Jadwal Seharian, Daftar Lin, dan Peta memakai hari yang akan dimulai',
  async () => {
    const p = await fresh('01:40:00', '2026-12-28'); // Senin dini hari, hari operasinya masih Minggu
    await p.click('#mn [data-m="vs"]');
    assert.match(
      await p.locator('.fbs').first().textContent(),
      /^KA pertama 2 jam \d+ menit lagi\s*Senin, 28 Desember pukul 04\.\d\d$/,
    );
    await p.click('#pm [data-pm="L"]');
    await p.waitForSelector('#pp .tr');
    assert.equal(await p.textContent('#pn'), 'Senin, 28 Desember');
    assert.equal(await p.locator('#pp .gone').count(), 0);
    await p.click('#mn [data-m="vl"]');
    const on = () => p.textContent('#lday .on');
    const sum = () => p.locator('.lnc').first().textContent(); // jumlah KA tiap rute
    assert.equal(await on(), 'Hari Kerja');
    const kerja = await sum();
    await p.click('#lday [data-d="L"]');
    assert.equal(await on(), 'Akhir Pekan/Libur');
    assert.notEqual(await sum(), kerja);
    await p.click('#lday [data-d="K"]');
    assert.equal(await sum(), kerja);
    await p.clock.fastForward('00:50:00'); // sesudah KA terakhir tiba
    await p.click('#mn [data-m="vp"]');
    await p.waitForFunction(() => /Tidak ada/.test(document.getElementById('mpc').textContent));
    assert.match(
      await p.textContent('#mpc'),
      /Tidak ada KA berjalan\. KA berikutnya pukul 03\.45$/,
    );
    await p.context().close();
  },
);

await check(
  'sinyal lemah: ada pemberitahuan, dan pemuatan tetap selesai bila datanya tiba',
  async () => {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await fakeTiles(c);
    let lepas;
    const tunggu = new Promise((ok) => (lepas = ok));
    await c.route('**/data/version.json', async (r) => (await tunggu, r.continue()));
    const p = await c.newPage();
    await p.clock.install({ time: at('07:20:00') });
    await p.goto(server.url);
    await p.waitForFunction(() => window.vaq); // skrip aplikasi sudah berjalan
    assert.match(await p.textContent('#boot'), /Memuat jadwal/);
    await p.clock.runFor(9000);
    assert.match(await p.textContent('#boot'), /Koneksi lambat.*Coba Lagi/);
    lepas();
    await p.waitForSelector('main:not(.booting)');
    assert.equal(await p.locator('#boot').count(), 0);
    await c.close();
  },
);

await check('fokus: pindah ke judul Bantuan, lalu kembali ke tombolnya', async () => {
  const p = await fresh('07:20:00', '2026-12-28');
  const f = () => p.evaluate(() => document.activeElement.textContent.trim());
  await p.focus('#vc [data-go="vh"]');
  await p.keyboard.press('Enter');
  assert.equal(await f(), 'Arti Istilah dan Bantuan');
  assert.equal(await p.evaluate(() => document.activeElement.tagName), 'H2');
  await p.click('#vh [data-back]');
  await p.waitForSelector('#vc:not([hidden])');
  assert.equal(await p.evaluate(() => document.activeElement.dataset.go), 'vh');
  await p.context().close();
});

await check(
  'peta: stasiun dan KA masing-masing satu pemberhentian Tab, panah untuk berpindah',
  async () => {
    const p = await fresh('17:40:00', '2026-12-28');
    await p.click('#mn [data-m="vp"]');
    await p.waitForSelector('.mt');
    const tab = () =>
      p
        .locator('.ms[tabindex="0"], .mt[tabindex="0"]')
        .evaluateAll((l) => l.map((e) => e.className));
    assert.equal((await tab()).length, 2);
    const nama = () => p.evaluate(() => document.activeElement.getAttribute('aria-label'));
    await p.focus('.ms[tabindex="0"]');
    assert.equal(await nama(), 'Stasiun Manggarai');
    await p.keyboard.press('ArrowDown');
    assert.equal(await nama(), 'Stasiun Tebet');
    assert.equal((await tab()).length, 2);
    await p.context().close();
  },
);

await check(
  'tablet: judul sejajar dengan kartu; laptop: jam di Daftar Lin tidak terpotong',
  async () => {
    const p = await fresh('07:20:00', '2026-12-28', { viewport: { width: 768, height: 900 } });
    const x = (s) => p.locator(s).evaluate((e) => e.getBoundingClientRect().x);
    assert.equal(await x('.hi'), await x('.f.route'));
    await p.setViewportSize({ width: 1366, height: 768 });
    await p.click('#mn [data-m="vl"]');
    await p.click('.lnc[data-l="B"] > summary');
    const potong = await p
      .locator('.hwt :is(th, td):visible')
      .evaluateAll((l) => l.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent));
    assert.deepEqual(potong, []);
    await p.context().close();
  },
);

await check('Tiba Sebelum: KA langsung tidak disebut pindah KA', async () => {
  const p = await lama('17:10:00', '2027-01-02', { last: { a: 'BBT', b: 'SBI' } });
  await waktu(p);
  await p.click('#tmk [data-k="a"]');
  await p.fill('#t3', '19:15');
  await p.click('#go');
  assert.equal(await p.textContent('#s'), '2 jadwal, dari yang waktu tibanya paling dekat');
  assert.match(await p.locator('#o').innerText(), /KA 464[^]*14\.38[^]*KA 470/);
  // Rute yang memang harus pindah KA tetap disebut begitu
  const q = await lama('17:10:00', '2027-01-04', { last: { a: 'BKS', b: 'BOO' } });
  await waktu(q);
  await q.click('#tmk [data-k="a"]');
  await q.click('#go');
  assert.match(await q.textContent('#s'), /^Tidak ada KA langsung\. Pilihan dengan pindah KA:$/);
  await p.context().close();
  await q.context().close();
});

await check(
  'rute jauh: ke JIS dengan 4 KA, dan Tiba Sebelum untuk perjalanan lebih dari 3 jam',
  async () => {
    const p = await fresh('17:40:00', '2026-12-30', { hash: '#r=BOI-JIS' });
    await p.waitForSelector('#o .r, #o .nila');
    assert.ok((await p.locator('#o .r').count()) || (await p.locator('#o .nila button').count()));
    assert.match(await p.innerText('#o'), /pukul \d\d\.\d\d|\d\d\.\d\d/);
    await p.context().close();
    const q = await fresh('04:30:00', '2026-12-30', { hash: '#r=RK-NMO' });
    await openForm(q);
    await waktu(q);
    await q.click('#tmk [data-k="a"]');
    await q.fill('#t3', '10:00');
    await q.click('#go');
    await q.waitForSelector('#o .r');
    assert.match(await q.textContent('#o .r .kj'), /05\.34[\s\S]*08\.53/);
    await q.context().close();
  },
);

await check(
  'waktu dikosongkan atau di-reset: kembali ke waktu sekarang, bukan pukul 00.00',
  async () => {
    const p = await fresh('17:40:00', '2026-12-30');
    await jam(p);
    await p.fill('#t1', '08:00');
    assert.equal(await p.evaluate(() => document.getElementById('t1').defaultValue), '17:40');
    await p.fill('#t1', '');
    await p.click('#go');
    assert.match(await p.innerText('#fsm'), /17\.40–18\.40/);
    await openForm(p);
    await waktu(p);
    await p.click('#tmk [data-k="a"]');
    await p.fill('#t3', '');
    await p.click('#go');
    assert.match(await p.innerText('#fsm'), /Tiba paling lambat pukul 19\.45/);
    await p.context().close();
  },
);

await check('dini hari: KA terakhir dari hasil pagi ini tetap pada tanggal yang sama', async () => {
  const p = await fresh('01:00:00', '2026-12-30');
  await jam(p);
  await p.fill('#t1', '05:00');
  await p.click('#go');
  await p.click('#o .akhir');
  assert.match(await p.innerText('#fsm'), /Hari Ini, 30 Desember · 00\.17–01\.17/);
  assert.doesNotMatch(await p.innerText('#o'), /Sudah berangkat/);
  await p.context().close();
});

await check(
  'daftar lin: mulai dari stasiun dan arah pengguna, dengan KA pertama dan terakhir',
  async () => {
    const p = await fresh('07:20:00', '2027-01-06');
    const buka = async () => {
      await p.click('#mn [data-m="vl"]');
      await p.waitForSelector('#lns .lnc');
    };
    const bogor = p.locator('#lns .lnc[data-l="B"]');
    // Belum pernah mencari: rute bawaan bukan milik pengguna, jadi memakai stasiun dengan KA terbanyak.
    await buka();
    assert.equal(await bogor.locator('select').inputValue(), '');
    await p.evaluate(() => localStorage.setItem('jkrl_last', '{"a":"NMO","b":"DP"}'));
    await p.reload();
    await p.waitForSelector('main:not(.booting)');
    await buka();
    assert.equal(await bogor.locator('select').inputValue(), 'NMO');
    assert.equal(await bogor.locator('.lsum').innerText(), 'KA berikutnya 08.00 di Nambo');
    await bogor.locator('summary').first().click();
    assert.equal(await bogor.locator('.ldir [aria-pressed="true"]').innerText(), 'ke Jakarta Kota');
    assert.match(
      (await bogor.locator('.hfl:visible').innerText()).replace(/\s+/g, ' '),
      /^KA Pertama 04\.55 sampai Jakarta Kota KA Terakhir 22\.50 sampai Depok$/,
    );
    // Satu kalimat cukup; tabel hanya untuk jadwal yang tidak rata.
    assert.equal(await bogor.locator('.hwt:visible').count(), 0);
    // Arah lainnya: penandanya, kepala kartu, dan isinya ikut berganti.
    await bogor.locator('.ldir [data-dir="1"]').click();
    assert.equal(await bogor.locator('.ldir [aria-pressed="true"]').innerText(), 'ke Bogor/Nambo');
    assert.match(await bogor.locator('.hfl:visible').innerText(), /KA Terakhir Tiba/);
    // Lin yang tidak melewati stasiun pengguna tetap memakai stasiun dengan KA terbanyak.
    assert.equal(await p.locator('#lns .lnc[data-l="T"] select').inputValue(), '');
    // Lipatan diingat per lin: tidak ikut terbuka di lin lain sesudah hari diganti.
    await bogor.locator('[data-s="s"] > summary').click();
    await p.click('#lday [data-d="L"]');
    assert.equal(await p.locator('#lns [data-s="s"][open]').count(), 1);
    // Hari libur, malam Lin Bandara lebih jarang: tidak disebut sama sepanjang hari.
    assert.equal(await p.locator('#lns .lnc[data-l="A"] .hflat').count(), 0);
    assert.match(
      await p.innerText('#lns .lnc[data-l="A"] .lsum'),
      /^Tiap 30–60 menit di Manggarai$/,
    );
    await p.context().close();
  },
);

await check('Daftar Lin menyebut keadaan saat ini, dan berganti menurut waktu', async () => {
  const p = await fresh('08:59:00', '2027-01-06');
  await p.click('#mn [data-m="vl"]');
  const kartu = p.locator('#lns .lnc[data-l="B"]');
  const kepala = () => kartu.locator('.lsum').innerText();
  const baris = () => kartu.locator('tr[aria-current="time"]:visible').allInnerTexts();
  assert.match(await kepala(), /^Kini tiap ±\d+ menit di \S/);
  await kartu.locator('summary').first().click();
  await kartu.locator('[data-s="g"]:visible > summary').click();
  const jam = () => kartu.locator('.hb:visible .on').getAttribute('data-h');
  assert.match((await baris()).join('|'), /^Sibuk Pagi[^|]*$/);
  assert.equal(await jam(), '8');
  // Menit berganti: baris dan jamnya ikut, tanpa menulis ulang kartunya
  await kartu.evaluate((e) => (e.tanda = 1));
  await p.clock.runFor(70_000);
  assert.equal(await jam(), '9');
  assert.equal((await baris()).length, 0, 'di antara dua masa tidak ada yang ditandai');
  assert.equal(await kartu.evaluate((e) => e.tanda), 1);
  // Jam yang dipilih pengguna tidak dipindahkan
  await kartu.locator('.hb:visible [data-h="7"]').click();
  await p.clock.runFor(61_000);
  assert.equal(await jam(), '7');
  // Jenis hari lain: ringkasan seharian, tanpa "kini"
  await p.click('#lday [data-d="L"]');
  assert.match(await kepala(), /^Tiap \d+(–\d+)? menit di /);
  assert.equal((await baris()).length, 0);
  await p.context().close();
  // Dini hari: KA pertama; larut malam di lin yang sudah habis: KA terakhir
  const q = await fresh('02:40:00', '2027-01-06');
  await q.click('#mn [data-m="vl"]');
  const semua = await q.locator('#lns .lsum .lf:visible').allInnerTexts();
  assert.equal(semua.length, 10);
  for (const x of semua) assert.match(x, /^KA pertama( tiba)? 0\d\.\d\d di /);
  await q.context().close();
  const r = await fresh('22:40:00', '2027-01-06');
  await r.click('#mn [data-m="vl"]');
  assert.match(
    await r.innerText('#lns .lnc[data-l="W"] .lsum'),
    /^KA terakhir sudah (berangkat|tiba) pukul 2\d\.\d\d di /,
  );
  await r.context().close();
});

await check('berkas kedua lambat: layarnya menyebut sedang memuat, lalu terisi', async () => {
  for (const [menu, kotak, teks, isi] of [
    ['vl', '#lns', 'Memuat daftar lin…', '.lnc'],
    ['vs', '#pp', 'Memuat jadwal…', '.tr'],
  ]) {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await fakeTiles(c);
    let lepas;
    const tahan = new Promise((ok) => (lepas = ok));
    await c.route(/assets\/jalan\.[^/]*js$/, async (r) => (await tahan, r.continue()));
    const p = await c.newPage();
    p.on('pageerror', (e) => errors.push(String(e)));
    await p.clock.install({ time: at('07:20:00', '2027-01-06') });
    await p.goto(server.url);
    await p.waitForSelector('main:not(.booting)');
    await p.click(`#mn [data-m="${menu}"]`);
    if (menu == 'vs') await p.click('#pm [data-pm="L"]');
    assert.equal(await p.textContent(`${kotak} [role="status"]`), teks);
    lepas();
    await p.waitForSelector(`${kotak} ${isi}`);
    assert.equal(await p.locator('.tunggu').count(), 0);
    await c.close();
  }
});

await check(
  'grafik KA per jam: semua KA termuat, hurufnya tetap, dan jamnya bisa digeser',
  async () => {
    // 31 Desember: KA Tambahan berjalan sampai lewat pukul 01.00.
    const p = await fresh('12:00:00', '2026-12-31', { viewport: { width: 768, height: 1024 } });
    await p.click('#mn [data-m="vl"]');
    await p.click('#lns .lnc[data-l="B"] > summary');
    const arah = p.locator('#lns .lnc[data-l="B"] .hd2:visible');
    assert.match(await arah.locator('.hsrc').innerText(), /Termasuk \d+ KA Tambahan .*31 Desember/);
    await arah.locator('[data-s="g"] > summary').click();
    const hb = arah.locator('.hb');
    const jam = await hb.locator('[data-h]').evaluateAll((l) => l.map((x) => +x.dataset.h));
    assert.ok(jam[0] <= 4 && jam.at(-1) >= 25, jam.join());
    const huruf = (s) =>
      hb
        .locator(s)
        .first()
        .evaluate((e) => getComputedStyle(e).fontSize);
    assert.equal(await huruf('small'), '12px');
    // Angka hanya satu, dan berpindah ke jam yang dipilih.
    await hb.scrollIntoViewIfNeeded();
    await tenang(p); // menu yang masih bergeser masuk membuat letaknya meleset satu jam
    const b = await hb.boundingBox();
    const x = (h) => b.x + ((h - jam[0] + 0.5) / jam.length) * b.width;
    await p.mouse.move(x(8), b.y + 60);
    await p.mouse.down();
    await p.mouse.move(x(15), b.y + 60, { steps: 6 });
    await p.mouse.up();
    assert.equal(await hb.locator('.on').count(), 1);
    assert.equal(await hb.locator('.on').getAttribute('data-h'), '15');
    assert.match(await arah.locator('.hcap').innerText(), /^Pukul 15\.00–15\.59: \d+ KA/);
    await p.context().close();
  },
);

await check('jenis hari di Daftar Lin tidak mengubah pencarian, papan, dan peta', async () => {
  const p = await fresh('17:40:00', '2027-01-02'); // Sabtu
  const papan = async () => {
    await p.click('#mn [data-m="vs"]');
    return p.locator('#pbd .fbr .ti').allTextContents();
  };
  const awal = await papan();
  await p.click('#mn [data-m="vl"]');
  await p.click('#lday [data-d="K"]');
  assert.equal(await p.textContent('#lday .on'), 'Hari Kerja');
  assert.deepEqual(await papan(), awal);
  await p.click('#mn [data-m="vc"]');
  assert.equal(await p.getAttribute('#day [data-d="L"]', 'aria-pressed'), 'true');
  assert.equal(await p.locator('#aw .r').count(), 3);
  // Jenis hari yang diganti di Cari Jadwal pun tidak mengubah papan, yang selalu tentang saat ini.
  await waktu(p);
  await p.click('#dyd summary');
  await p.click('#day [data-d="K"]');
  assert.deepEqual(await papan(), awal);
  await p.context().close();
});

await check(
  'browser terlalu lama: ada penjelasan, tidak berhenti di "Memuat jadwal…"',
  async () => {
    const c = await browser.newContext();
    await c.addInitScript('delete Array.prototype.flatMap');
    const p = await c.newPage();
    await p.goto(server.url);
    await p.waitForSelector('#bootRetry');
    assert.match(await p.textContent('#boot'), /perbarui browser/);
    await c.close();
  },
);

await akhiri();
