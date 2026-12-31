import { test } from 'node:test';
import assert from 'node:assert/strict';
import { T, STL, forDay } from '../src/js/core/trips.js';
import { N } from '../src/js/core/data.js';
import { departures, groups, boardRows, rowStatus, menuju } from '../src/js/core/board.js';
import { positions } from '../src/js/core/position.js';

const K = forDay(T, 'K');

test('groups: Manggarai punya kelompok per lintas dan arah', () => {
  const g = groups('MRI', K).map((x) => x.line + ' ' + x.dir);
  assert.deepEqual(g, [
    'B Bogor/Nambo',
    'B Jakarta Kota',
    'K Bekasi/Cikarang',
    'K Kampung Bandan/Jakarta Kota',
    'A Bandara Soekarno-Hatta',
    'A Manggarai/Bogor',
  ]);
});

test('departures: KA yang berakhir di stasiun itu tidak ikut, Gambir tidak disebut Ls', () => {
  const d = departures('JAKK', K);
  assert.ok(d.every((x) => x.e != 'JAKK'));
  assert.ok(d.every((x) => !x.ls.includes('Gambir')));
  const d2 = departures('THB', K);
  const x = d2.find((z) => z.t.no == '5505');
  assert.equal(x.thr.no, '5506');
});

test('boardRows: KA berikutnya, status, dan KA terakhir', () => {
  const n = 8 * 60;
  const G = boardRows('MRI', n + 0.2, K);
  for (const g of G) {
    assert.ok(g.rows.length <= 4);
    for (const r of g.rows) assert.ok(r.m > n - 1);
  }
  const late = boardRows('BOO', 24 * 60 + 30, K);
  assert.ok(late.every((g) => g.rows.length == 0 || g.rows.at(-1).la));
});

test('arah: nama resmi lin, tanpa bagian yang tidak dituju dari stasiun itu', () => {
  const arah = (o) => groups(o, K).map((g) => g.lab);
  assert.deepEqual(arah('KLD'), ['Bekasi/Cikarang', 'Kampung Bandan/Jakarta Kota']);
  assert.deepEqual(arah('BKS'), ['Cikarang', 'Kampung Bandan/Jakarta Kota']);
  assert.deepEqual(arah('NMO'), ['Jakarta Kota']);
  for (const o of Object.keys(STL))
    for (const g of groups(o, K)) {
      const n = g.lab.split('/');
      assert.ok(n.length <= 2 && !n.includes(N[o]), o + ' ' + g.lab);
      for (const x of n)
        assert.ok(
          menuju(g, (c) => N[c] == x),
          o + ' ' + x,
        );
    }
});

test('KA terakhir: juga ke tujuan yang KA terakhirnya lebih awal', () => {
  const akhir = (o, dir) => {
    const g = groups(o, K).find((x) => x.dir == dir);
    return g.list.filter((d) => d.la || d.lk).map((d) => [N[d.e], !!d.la]);
  };
  assert.deepEqual(akhir('NMO', 'Jakarta Kota'), [
    ['Jakarta Kota', false],
    ['Depok', true],
  ]);
  for (const o of ['BKS', 'MRI', 'THB', 'BOO', 'KLD'])
    for (const { list } of groups(o, K)) {
      assert.ok(list.at(-1).la && list.filter((d) => d.la).length == 1);
      list.forEach((d, k) => {
        const lagi = list
          .slice(k + 1)
          .some((x) => x.t.st.some(([c, m], n) => n > x.i && c == d.e && m != null));
        assert.equal(!!(d.la || d.lk), !lagi, `${o} KA ${d.t.no}`);
      });
    }
});

test('rowStatus', () => {
  assert.deepEqual(rowStatus(100, 100), ['now', 'Sekarang']);
  assert.deepEqual(rowStatus(103, 100), ['sg', 'Segera']);
  assert.deepEqual(rowStatus(130, 100), ['', '30 menit lagi']);
});

test('positions: KA berada di antara dua perhentian berurutan', () => {
  const P = positions(K, 8 * 60 + 0.5);
  assert.ok(P.length > 50);
  for (const p of P) {
    assert.ok(p.f >= 0 && p.f <= 1);
    const s = p.t.st.filter((z) => z[1] != null).map((z) => z[0]);
    assert.equal(s.indexOf(p.b), s.indexOf(p.a) + 1);
  }
});
