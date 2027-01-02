// Lin di wilayah Yogyakarta dan Jawa Timur: cuplikan waktu dicocokkan dengan gambar halaman PDF.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { T, TC, ALFA, STL, forDay, lineSections, serves } from '../src/js/core/trips.js';
import { N, LINES, THR } from '../src/js/core/data.js';
import { matchName } from '../src/js/core/cocok.js';
import { network, journeys, direct } from '../src/js/core/route.js';

const DAY = '2027-01-06';
const trips = [...forDay(T, 'K', DAY), ...forDay(TC, 'K', DAY)];
const net = network(trips);
const area = (c) => LINES[STL[c][0]].area || 'Jabodetabek';
const at = (no, c) => T.find((x) => x.no == no).st.find((z) => z[0] == c)?.[1];
const jam = (h, m) => h * 60 + m;

test('wilayah tidak berbagi stasiun, dan di dalamnya semua stasiun tersambung', () => {
  for (const [c, ls] of Object.entries(STL))
    assert.equal(new Set(ls.map((k) => LINES[k].area)).size, 1, c);
  for (const [w, pusat] of [
    ['Yogyakarta', 'YK'],
    ['Jawa Timur', 'SGU'],
  ])
    for (const c of ALFA.filter((x) => area(x) == w && x != pusat))
      for (const [a, b] of [
        [c, pusat],
        [pusat, c],
      ])
        assert.ok(journeys(net, a, b, 0, 1560, { legs: 5 }).length, `${a}-${b}`);
  assert.equal(journeys(net, 'MRI', 'YK', 0, 1560, { legs: 5 }).length, 0);
  assert.equal(journeys(net, 'YK', 'SGU', 0, 1560, { legs: 5 }).length, 0);
});

test('cuplikan sesuai PDF Yogyakarta, Bandara YIA, dan Wilayah 8', () => {
  assert.equal(at('515', 'YK'), jam(6, 40));
  assert.equal(at('515', 'WT'), jam(7, 7));
  assert.equal(at('515', 'PTN'), null);
  assert.equal(at('522', 'KM'), jam(4, 55));
  assert.equal(at('435', 'KTS'), jam(6, 47));
  assert.equal(at('436', 'SB'), jam(14, 45));
  assert.equal(at('475', 'SB'), jam(2, 18)); // KA paling pagi: hari operasi harus sudah mulai
  assert.equal(at('475', 'PB'), jam(4, 10));
  assert.equal(at('506', 'SDA'), undefined);
  assert.equal(at('494', 'SDA'), jam(20, 20));
  assert.equal(at('494', 'SBI'), jam(21, 28));
  assert.ok(T.filter((t) => t.line == 'Y').length == 34);
});

test('KA berganti nomor di Kertosono dan Surabaya Pasar Turi menjadi satu perjalanan', () => {
  const jatim = Object.entries(THR).filter(([a]) => /^4\d\d$/.test(a));
  assert.equal(jatim.length, 12);
  for (const [a, b] of jatim) {
    assert.equal(T.find((t) => t.no == a).st.at(-1)[0], /^4[67]/.test(a) ? 'SBI' : 'KTS');
    assert.ok(TC.some((t) => t.no == `${a} → ${b}`));
  }
  assert.ok(direct('JG', 'KD', forDay(TC, 'K')).length >= 3);
});

test('Lin Arjonegoro: waktu tiba dan berangkat di Surabaya Pasar Turi dibedakan', () => {
  for (const [a, b, tiba, lanjut] of [
    ['466', '467', jam(6, 30), jam(6, 38)],
    ['470', '471', jam(14, 38), jam(15, 17)],
  ]) {
    const ke = (x, y) => direct(x, y, trips, forDay(TC, 'K', DAY)).find((z) => z.t.no.includes(a));
    assert.equal(ke('BBT', 'SBI').y, tiba);
    assert.equal(ke('TES', 'SBI').y, tiba);
    assert.equal(at(b, 'SBI'), lanjut);
    // Sampai Sidoarjo tetap satu perjalanan, tanpa pindah KA
    const z = ke('BBT', 'SDA');
    assert.equal(z.t.no, `${a} → ${b}`);
    assert.equal(z.y, at(b, 'SDA'));
  }
});

test('Bandara YIA: pengenal sesuai arah dan waktu berangkat, Xpress tidak berhenti di Wates', () => {
  const I = T.filter((t) => t.line == 'I');
  for (const t of I) {
    const [, d, h, m] = t.no.match(/^Y([1-4])(\d\d)(\d\d)$/);
    assert.equal(t.st[0][1] % 1440, h * 60 + +m, t.no);
    assert.equal(t.st.at(-1)[0], d % 2 ? 'YIA' : 'YK', t.no);
    assert.equal(t.st.find((s) => s[0] == 'WT')[1] == null, d > 2, t.no);
  }
  assert.ok(!serves('I', 'PTN') && serves('I', 'WT'));
});

test('KA tambahan akhir tahun hanya pada tanggalnya', () => {
  const n = (d) => forDay(T, 'L', d).filter((t) => t.line == 'Y').length;
  assert.deepEqual(
    ['2026-12-17', '2026-12-18', '2026-12-26', '2027-01-03', '2027-01-04'].map(n),
    [27, 31, 34, 31, 27],
  );
});

test('Daftar Lin memuat semua stasiun yang dilayani tiap lin di kedua wilayah', () => {
  for (const k of Object.keys(LINES).filter((x) => LINES[x].area)) {
    const ada = new Set(lineSections(k).flatMap((x) => x.st.map(([c]) => c)));
    for (const c of ALFA.filter((x) => serves(k, x))) assert.ok(ada.has(c), `${k} ${N[c]}`);
  }
});

test('singkatan dan sebutan lain stasiun di kedua wilayah', () => {
  for (const [q, n] of [
    ['jogja', 'Yogyakarta'],
    ['sby kota', 'Surabaya Kota'],
    ['mlg', 'Malang'],
    ['kulon progo', 'Bandara YIA'],
  ])
    assert.equal(matchName(q, n), 0, q);
});
