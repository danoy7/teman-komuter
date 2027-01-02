import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TEMPAT, cariTempat } from '../src/js/core/tempat.js';

const baca = (f) => JSON.parse(readFileSync(new URL('../src/data/' + f, import.meta.url), 'utf8'));
const { rows, stations } = baca('jadwal.json');
const nama = (q) => cariTempat(q).map((t) => t.nama);

test('tempat: semua stasiunnya ada, dan disinggahi KRL', () => {
  const isi = JSON.stringify(rows);
  assert.ok(isi.length > 1000);
  const ulang = new Set();
  for (const t of TEMPAT) {
    for (const c of t.st) {
      assert.ok(stations[c], `${t.nama}: ${c}`);
      assert.notEqual(c, 'GMR', 'KRL tidak berhenti di Gambir');
    }
    assert.ok(['', 'kendaraan', 'MRT', 'LRT'].includes(t.naik), t.nama);
    for (const k of t.kunci) {
      assert.ok(!ulang.has(k), `${k} dua kali`);
      ulang.add(k);
    }
  }
});

test('tempat: dicari dengan sebutan sehari-hari', () => {
  assert.deepEqual(nama('kota tua'), ['Kota Tua']);
  assert.deepEqual(nama('GBK'), ['Gelora Bung Karno']);
  assert.deepEqual(nama('blok m'), ['Blok M']);
  assert.deepEqual(nama('lebak bulus'), ['Lebak Bulus']);
  assert.deepEqual(nama('mrt'), ['MRT Jakarta']);
  assert.deepEqual(nama('tmii'), ['Taman Mini']);
  assert.deepEqual(nama('stasiun gambir'), ['Gambir']);
  assert.deepEqual(nama('kp melayu'), ['Kampung Melayu']);
  assert.deepEqual(nama('mangga dua'), ['Mangga Dua']);
  assert.deepEqual(nama('bsd'), ['BSD']);
  assert.deepEqual(nama('bo'), []);
  assert.deepEqual(nama(''), []);
  assert.deepEqual(nama('xyzabc'), []);
});
