import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sibuk } from '../src/js/core/time.js';
import { T, forDay } from '../src/js/core/trips.js';
import {
  PERIODS,
  headway,
  hourly,
  lineHeadway,
  rata,
  refStation,
  departuresAt,
} from '../src/js/core/headway.js';

test('headway: rata-rata dan selang terpanjang dalam rentang', () => {
  assert.deepEqual(headway([360, 370, 380, 400, 600], 360, 420), { avg: 13, max: 20, n: 4 });
  assert.equal(headway([360], 360, 420), null);
});

test('hourly: lewat tengah malam tetap berurutan', () => {
  const h = hourly([300, 359, 1445]);
  assert.equal(h[5], 2);
  assert.equal(h[24], 1);
});

test('lineHeadway: setiap lin punya dua arah dengan data masuk akal', () => {
  const K = forDay(T, 'K');
  for (const k of ['B', 'K', 'R', 'T', 'P', 'A']) {
    const ds = lineHeadway(K, k);
    assert.equal(ds.length, 2, k);
    for (const d of ds) {
      assert.ok(d.ref, k + ' stasiun acuan');
      assert.equal(
        d.hours.reduce((s, x) => s + x, 0),
        departuresAt(
          K.filter((t) => t.line == k && t.dir == d.dir),
          d.ref,
        ).length,
      );
      const pagi = d.periods[0].hw;
      assert.ok(pagi && pagi.avg >= 3 && pagi.avg <= 30, `${k} ${d.dir} ${pagi && pagi.avg}`);
    }
  }
  // Lin Bogor arah Jakarta: acuan di ruas bersama Bogor dan Nambo, sibuk pagi tiap ±6 menit.
  const b = lineHeadway(K, 'B').find((d) => d.dir == 'Jakarta Kota');
  assert.equal(b.ref, refStation(K.filter((t) => t.line == 'B' && t.dir == 'Jakarta Kota')));
  assert.ok(b.periods[0].hw.avg <= 7);
  // Tanjung Priok: tiap 30 menit.
  for (const d of lineHeadway(K, 'P')) assert.equal(d.periods[1].hw.avg, 30);
});

test('relasi: semua KA arah itu tercatat dan yang tidak lewat stasiun acuan ditandai', () => {
  const K = forDay(T, 'K');
  for (const k of ['B', 'K']) {
    for (const d of lineHeadway(K, k)) {
      assert.equal(
        d.rel.reduce((s, r) => s + r.n, 0),
        d.trips,
        `${k} ${d.dir}: jumlah relasi = jumlah KA`,
      );
      assert.equal(
        d.rel.reduce((s, r) => s + r.via, 0),
        d.counted,
        `${k} ${d.dir}: yang dihitung = yang lewat acuan`,
      );
    }
  }
  // Lin Bogor arah Jakarta: KA dari Depok tidak lewat Citayam.
  const b = lineHeadway(K, 'B').find((d) => d.dir == 'Jakarta Kota');
  assert.equal(b.rel.find((r) => r.from == 'DP' && r.to == 'JAKK').via, 0);
});

test('headway di stasiun pilihan; stasiun ujung memakai kedatangan', () => {
  const K = forDay(T, 'K');
  const [toJ, toB] = ['Jakarta Kota', 'Bogor/Nambo'].map((x) =>
    lineHeadway(K, 'B', 'BOO').find((d) => d.dir == x),
  );
  assert.equal(toJ.ref, 'BOO');
  assert.equal(toJ.arrive, false);
  assert.equal(toB.ref, 'BOO');
  assert.equal(toB.arrive, true);
  assert.ok(toJ.counted < toJ.trips);
  // Stasiun yang bukan milik lin: kembali ke stasiun tersibuk.
  const x = lineHeadway(K, 'B', 'TNG')[0];
  assert.equal(x.auto, true);
});

test('KA pertama dan terakhir: waktunya di stasiun hitungan, beserta tujuan atau asalnya', () => {
  const K = forDay(T, 'K');
  const di = (at, dir) => lineHeadway(K, 'B', at).find((d) => d.dir == dir);
  const nambo = di('NMO', 'Jakarta Kota');
  assert.deepEqual([nambo.first, nambo.firstTo], [4 * 60 + 55, 'JAKK']);
  assert.deepEqual([nambo.last, nambo.lastTo], [22 * 60 + 50, 'DP']); // KA terakhir tidak sampai Jakarta Kota
  // Di stasiun ujung yang dihitung kedatangan: yang disebut asalnya.
  const bogor = di('BOO', 'Bogor/Nambo');
  assert.equal(bogor.arrive, true);
  assert.notEqual(bogor.lastTo, 'BOO');
});

test('jadwal rata hanya bila keempat waktunya hampir sama', () => {
  const [K, L] = [forDay(T, 'K'), forDay(T, 'L')];
  for (const k of ['P', 'A']) for (const d of lineHeadway(K, k)) assert.equal(rata(d), 30, k);
  // Hari libur, Lin Bandara tiap 30 menit tetapi malamnya 50-60 menit: bukan "sepanjang hari".
  for (const d of lineHeadway(L, 'A')) assert.equal(rata(d), 0);
  for (const d of lineHeadway(K, 'B')) assert.equal(rata(d), 0);
  assert.equal(rata(lineHeadway(K, 'B', 'NMO')[0]), 63);
});

test('jam sibuk di layar awal sama dengan jam sibuk di Daftar Lin', () => {
  for (const { label, from, to } of PERIODS)
    for (const m of [from, to - 1]) assert.equal(sibuk(m), label.startsWith('Sibuk'), label);
  assert.equal(sibuk(540) || sibuk(1140), false);
});
