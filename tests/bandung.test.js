import { test } from 'node:test';
import assert from 'node:assert/strict';
import { T, TC, forDay, ALFA, STL, lineSections } from '../src/js/core/trips.js';
import { LINES } from '../src/js/core/data.js';
import { network, journeys, direct } from '../src/js/core/route.js';
import { matchName } from '../src/js/core/cocok.js';

const day = forDay(T, 'L');
const net = network([...day, ...forDay(TC, 'L')]);
const KRL = ALFA.filter((c) => STL[c].some((k) => !LINES[k].extra));

test('semua stasiun KRL tersambung ke Bandung dan Garut lewat Purwakarta', () => {
  for (const c of KRL) {
    const pergi = journeys(net, c, 'GRT', 480, 840, { legs: 5 });
    assert.ok(pergi.length, c);
    for (const j of pergi) {
      const l = j.legs.at(-1);
      assert.deepEqual([l.t.no, l.t.st[l.i][0]], ['388', 'PWK'], c);
    }
    assert.ok(journeys(net, c, 'BD', 480, 840, { legs: 5 }).length, c);
  }
});

test('dari Garut ke Bekasi dan Jakarta hanya dengan KA 387, lalu Lin Walahar', () => {
  for (const c of ['BKS', 'MRI', 'JAKK']) {
    const J = journeys(net, 'GRT', c, 180, 1560, { legs: 5 });
    assert.ok(J.length, c);
    for (const j of J) assert.deepEqual([j.legs[0].t.no, j.legs[1].t.line], ['387', 'W'], c);
  }
});

test('Padalarang–Cicalengka: kedua lin langsung, dan KA malam sampai Purwakarta', () => {
  const Z = direct('PDL', 'CCL', day);
  assert.equal(Z.length, 22);
  assert.equal(Z.filter((z) => z.t.line == 'D').length, 19);
  const malam = direct('BD', 'PWK', day).map((z) => z.t.no);
  assert.deepEqual(malam, ['387', '403']);
});

test('stasiun Lin Garut dan Bandung Raya berurutan dan ditemukan dengan singkatannya', () => {
  const urut = (k) => lineSections(k).map((s) => s.st.map((x) => x[0]));
  assert.equal(urut('G').length, 1);
  assert.equal(urut('G')[0].length, 30);
  assert.deepEqual([urut('D')[0][0], urut('D')[0].at(-1), urut('D')[0].length], ['PDL', 'CCL', 13]);
  assert.equal(matchName('bdg', 'Bandung'), 0);
  assert.equal(matchName('haupugur', 'Haurpugur'), 1); // ejaan di PDF
});
