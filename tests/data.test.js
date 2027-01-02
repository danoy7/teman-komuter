import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  N,
  LINES,
  PAT,
  FR,
  THR,
  WD,
  EV,
  NT,
  ROWS,
  MCODE,
  TRN,
  HIDEL,
  LNM,
} from '../src/js/core/data.js';
import { T, TC, forDay, ALFA, STL } from '../src/js/core/trips.js';

const JABO = ALFA.filter((c) => !LINES[STL[c][0]].area);

test('data: jumlah perjalanan per tabel PDF (berkas 26 Desember 2026)', () => {
  assert.equal(ROWS.length, 1498);
  // KA acara (KLB) tidak dihitung di sini.
  const cnt = (line, dir) => T.filter((t) => t.line == line && t.dir == dir && !t.ev).length;
  assert.equal(cnt('B', 'Jakarta Kota'), 197);
  assert.equal(cnt('B', 'Bogor/Nambo'), 194);
  assert.equal(cnt('K', 'Kampung Bandan/Jakarta Kota'), 194);
  assert.equal(cnt('K', 'Bekasi/Cikarang'), 197);
  assert.equal(cnt('R', 'Tanah Abang'), 104);
  assert.equal(cnt('R', 'Parung Panjang/Rangkasbitung'), 101);
  assert.equal(cnt('T', 'Duri'), 61);
  assert.equal(cnt('T', 'Tangerang'), 61);
  assert.equal(cnt('P', 'Tanjung Priok'), 32);
  assert.equal(cnt('P', 'Jakarta Kota'), 32);
  assert.equal(cnt('A', 'Bandara Soekarno-Hatta'), 35);
  assert.equal(cnt('A', 'Manggarai/Bogor'), 35);
  assert.equal(cnt('L', 'Merak'), 7);
  assert.equal(cnt('L', 'Rangkasbitung'), 7);
  assert.equal(cnt('W', 'Cikampek/Purwakarta'), 7);
  assert.equal(cnt('W', 'Cikarang'), 7);
  assert.equal(cnt('G', 'Cibatu/Garut'), 3);
  assert.equal(cnt('G', 'Padalarang/Purwakarta'), 3);
  assert.equal(cnt('D', 'Cicalengka'), 19);
  assert.equal(cnt('D', 'Padalarang/Purwakarta'), 19);
  const daerah = Object.entries({ Y: 27, X: 10, I: 50, H: 13, N: 13, V: 5, O: 4, U: 8, J: 13 });
  for (const [k, n] of daerah) assert.equal(T.filter((t) => t.line == k && !t.ev).length, n, k);
});

test('data: nomor KA unik dan semua kode stasiun dikenal', () => {
  assert.equal(new Set(T.map((t) => t.no)).size, T.length);
  for (const t of T) for (const [c] of t.st) assert.ok(N[c], `KA ${t.no}: kode ${c}`);
});

test('data: jam setiap KA tidak mundur, awal dan akhir bukan Ls', () => {
  for (const t of T) {
    const m = t.st.map((s) => s[1]).filter((x) => x != null);
    assert.ok(m.length >= 2, `KA ${t.no} kurang dari dua perhentian`);
    for (let i = 1; i < m.length; i++) assert.ok(m[i] >= m[i - 1], `KA ${t.no} jam mundur`);
    assert.notEqual(t.st[0][1], null, `KA ${t.no}`);
    assert.notEqual(t.st.at(-1)[1], null, `KA ${t.no}`);
    assert.ok(
      m.at(-1) - m[0] < ({ G: 370, H: 540, N: 540, V: 260 }[t.line] || 240),
      `KA ${t.no} terlalu lama`,
    );
  }
});

test('data: cuplikan sesuai PDF', () => {
  const at = (no, c) => {
    const t = T.find((x) => x.no == no);
    const s = t.st.find((z) => z[0] == c);
    return s && s[1];
  };
  assert.equal(at('1125', 'DP'), 4 * 60 + 5); // Bogor hal. 1 baris 1
  assert.equal(at('1125', 'GMR'), null); // Ls Gambir
  assert.equal(at('1125', 'JAKK'), 5 * 60 + 4);
  assert.equal(at('1501', 'NMO'), 4 * 60 + 55);
  assert.equal(at('1443', 'JAKK'), 24 * 60 + 7); // lewat tengah malam
  assert.equal(at('5505', 'MRI'), 5 * 60 + 3);
  assert.equal(at('5500', 'PSE'), null); // Ls Pasar Senen
  assert.equal(at('1615', 'RK'), 3 * 60 + 55);
  assert.equal(at('1615', 'THB'), 5 * 60 + 39);
  assert.equal(at('2124', 'TNG'), 24 * 60 + 16);
  assert.equal(at('2203', 'JIS'), null);
  assert.equal(at('2265', 'JAKK'), 21 * 60 + 18);
  assert.equal(at('5200A', 'CKR'), 19 * 60 + 13); // Cikarang hal. 8 baris 145
  assert.equal(at('6075A', 'CKR'), 19 * 60 + 2);
  assert.equal(at('1462A', 'BOO'), 18 * 60 + 53);
  assert.equal(at('809/810', 'BOO'), 4 * 60 + 52);
  assert.equal(at('809/810', 'BST'), 6 * 60 + 46);
  assert.equal(at('809/810', 'TEB'), null); // dilintasi tanpa berhenti
  assert.equal(at('939/940', 'MRI'), 23 * 60 + 43);
  assert.equal(at('358', 'MER'), 7 * 60 + 30);
  assert.equal(at('369', 'RK'), 23 * 60 + 6);
  assert.equal(at('372', 'PWK'), 7 * 60 + 51);
  assert.equal(at('384', 'CKP'), 22 * 60 + 33);
  assert.equal(at('384', 'PWK'), undefined); // Jatiluhur berakhir di Cikampek
  assert.equal(at('381', 'KLI'), null);
  assert.equal(at('375', 'KW'), null);
  assert.equal(at('386', 'PWK'), 4 * 60 + 25); // Garut hal. 1 baris 1
  assert.equal(at('386', 'GRT'), 10 * 60 + 8);
  assert.equal(at('388', 'CCL'), 19 * 60 + 47);
  assert.equal(at('387', 'BD'), 14 * 60 + 48);
  assert.equal(at('389', 'PWK'), undefined); // berakhir di Padalarang
  assert.equal(at('403', 'GK'), null);
  assert.equal(at('403', 'PWK'), 24 * 60 + 14); // lewat tengah malam
  assert.equal(at('414', 'GK'), null); // Bandung Raya hal. 2
  assert.equal(at('428', 'KAC'), 17 * 60 + 58);
  assert.equal(at('430', 'CCL'), 23 * 60);
  assert.equal(at('431', 'PDL'), 23 * 60 + 59);
  for (const n of ['6057', '5571', '5573', '6061', '6075', '5758', '5572', '5760', '5132', '5574'])
    assert.ok(!T.some((t) => t.no == n), n + ' sudah diganti');
});

test('data: KA batal Sabtu/Minggu ditandai, Full Racket dan lanjutan merujuk KA yang ada', () => {
  assert.equal(WD.length, 35); // 29 KRL dan 6 KA Bandara
  for (const n of WD) assert.ok(/([AF]|\d{3}F\/\d{3}F)$/.test(n), n);
  const nos = new Set(T.map((t) => t.no));
  for (const n of FR) assert.ok(nos.has(n), `FR ${n}`);
  for (const n of Object.keys(NT)) assert.ok(nos.has(n), `catatan ${n}`);
  for (const [a, b] of Object.entries(THR)) {
    const A = T.find((t) => t.no == a);
    const B = T.find((t) => t.no == b);
    assert.ok(A && B, `${a} -> ${b}`);
    assert.equal(A.st.at(-1)[0], B.st[0][0], `${a} -> ${b} stasiun sambungan`);
    assert.ok(B.st[0][1] >= A.st.at(-1)[1], `${a} -> ${b} jam`);
  }
  assert.equal(TC.length, Object.keys(THR).length);
  assert.equal(THR['2115'], '5776');
  assert.equal(THR['5747'], '2124');
});

test('data: KA acara (KLB) hanya ikut pada tanggalnya, dan yang lewat tengah malam ikut malam itu', () => {
  assert.equal(EV.length, 3);
  const klb = T.filter((t) => t.no.startsWith('D1/'));
  assert.equal(klb.length, 33);
  assert.ok(klb.every((t) => t.ev.name == 'KA Tambahan Tahun Baru'));
  assert.equal(forDay(T, 'K').length, 1498 - 33 - 7); // tanpa tanggal (melihat jenis hari lain): tidak tampil
  assert.equal(forDay(T, 'L').length, 1498 - 33 - 7 - 35);
  assert.equal(T.find((t) => t.no == 'D1/10008').st[0][1], 1440 + 35);
  for (const t of T)
    assert.ok(t.st[0][1] >= 120, `KA ${t.no} berangkat sebelum hari operasi mulai`);
});

test('data: KA tambahan Tahun Baru hanya pada malam 31 Desember 2026, termasuk yang berganti nomor', () => {
  const ev = EV.find((e) => e.name == 'KA Tambahan Tahun Baru');
  assert.deepEqual(ev.dates, ['2026-12-31']);
  const n = (trips, day, date) => forDay(trips, day, date).filter((t) => t.ev == ev).length;
  assert.equal(n(T, 'K', '2026-12-31'), 33);
  assert.equal(n(TC, 'K', '2026-12-31'), 3);
  for (const d of ['2026-12-30', '2027-01-01', '2027-12-31', '']) {
    assert.equal(n(T, 'L', d), 0, d);
    assert.equal(n(TC, 'L', d), 0, d);
  }
  // Berangkat dan tiba menurut poster KAI Commuter (Cikarang-Kampung Bandan-Cikarang 23.41-02.21).
  const c = TC.find((t) => t.no == 'D1/10023 → D1/10022');
  assert.deepEqual(
    [c.st[0], c.st.at(-1)],
    [
      ['CKR', 1421],
      ['CKR', 1440 + 141],
    ],
  );
  const jam = (no) => T.find((t) => t.no == 'D1/' + no).st.flatMap((s) => s[1] ?? []);
  assert.deepEqual([jam(10003)[0], jam(10003).at(-1)], [1401, 1440 + 52]);
  assert.deepEqual([jam(10016)[0], jam(10016).at(-1)], [1440 + 102, 1440 + 206]);
});

test('data: jaringan, jarak, peta, dan transit lengkap', () => {
  assert.equal(JABO.length, 133); // 134 stasiun, Gambir selalu Ls
  assert.ok(!ALFA.includes('GMR'));
  // stasiun pindah antarlin; Lin Garut dan Bandung Raya berbagi semua stasiun Purwakarta–Cicalengka
  assert.equal(ALFA.filter((c) => STL[c].join('') == 'GD').length, 21);
  assert.deepEqual(STL.PWK, ['W', 'G', 'D']);
  const hubs = JABO.filter((c) => STL[c].length > 1 && !STL[c].includes('D'));
  assert.deepEqual(hubs, [
    'BPR',
    'BOO',
    'CKR',
    'DPB',
    'DU',
    'JAKK',
    'KPB',
    'MRI',
    'RK',
    'RW',
    'SUDB',
    'THB',
  ]);
  const pairs = new Set(
    JSON.parse(readFileSync('src/data/jadwal.json', 'utf8')).distance.map(([a, b]) =>
      [a, b].sort().join('|'),
    ),
  );
  for (const [k, p] of Object.entries(PAT)) {
    assert.ok(LINES[p.line], k);
    for (let i = 0; i < p.st.length - 1; i++)
      assert.ok(
        pairs.has([p.st[i], p.st[i + 1]].sort().join('|')),
        `${k} ${p.st[i]}-${p.st[i + 1]}`,
      );
  }
  // setiap stasiun punya kode peta resmi untuk tiap lin yang melayaninya; peta itu tidak memberi
  // nomor untuk lin di luar jaringan KRL
  for (const [c, ls] of Object.entries(STL))
    for (const k of ls.filter((x) => !LINES[x].extra))
      assert.ok((MCODE[c] || {})[k] || (HIDEL[c] || []).includes(k), `kode ${c} ${k}`);
  assert.equal(MCODE.MRI.B, 'B9');
  assert.equal(MCODE.MRI.K, 'C13');
  assert.deepEqual(HIDEL, { JAKK: ['K'] });
  for (const [c, ks] of Object.entries(HIDEL))
    for (const k of ks) assert.ok(STL[c].includes(k), c + k);
  for (const [c, m] of Object.entries(TRN)) {
    assert.ok(STL[c], c);
    m.forEach((x) => assert.ok(LNM[x], x));
  }
});

test('geo.json: setiap stasiun dan petak rel ada, bersambung, dan panjangnya masuk akal', () => {
  const geo = JSON.parse(readFileSync(new URL('../src/data/geo.json', import.meta.url), 'utf8'));
  const km = (a, b) => Math.hypot((a[0] - b[0]) * 110.57, (a[1] - b[1]) * 110);
  assert.deepEqual(Object.keys(geo.stations).sort(), Object.keys(N).sort());
  const wilayah = {};
  for (const p of Object.values(PAT))
    for (const c of p.st) wilayah[c] = LINES[p.line].area || 'Jabodetabek';
  for (const [c, [lat, lon]] of Object.entries(geo.stations))
    assert.ok(
      {
        Jabodetabek: lat > -7.25 && lat < -5.9 && lon > 105.95 && lon < 108.05,
        Yogyakarta: lat > -7.95 && lat < -7.5 && lon > 109.6 && lon < 110.95,
        'Jawa Timur': lat > -8.25 && lat < -7 && lon > 111.55 && lon < 113.25,
      }[wilayah[c]],
      c,
    );
  for (const p of Object.values(PAT))
    p.st.slice(1).forEach((b, i) => {
      const a = p.st[i];
      const t = geo.tracks[`${a}-${b}`] || [...(geo.tracks[`${b}-${a}`] || [])].reverse();
      assert.ok(t.length >= 2, `${a}-${b}`);
      assert.deepEqual(t[0], geo.stations[a]);
      assert.deepEqual(t.at(-1), geo.stations[b]);
      const len = t.slice(1).reduce((s, q, j) => s + km(t[j], q), 0);
      // rel bandara memang memutar ke barat lewat Tanah Tinggi sebelum masuk area bandara
      // dan rel Purwakarta–Padalarang–Nagreg–Leles berkelok mengikuti pegunungan
      const max = [a, b].includes('BST') || [a, b].includes('CA') ? 2.4 : 1.7;
      assert.ok(len < max * km(t[0], t.at(-1)), `${a}-${b} memutar: ${len}`);
    });
});
