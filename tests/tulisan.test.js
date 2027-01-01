// Penulisan teks antarmuka: lihat "Huruf kapital" di docs/panduan-merek.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const baca = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
const berkas = [
  'index.html',
  'js/boot.js',
  ...readdirSync(new URL('../src/js/ui', import.meta.url)).map((f) => 'js/ui/' + f),
];
const bersih = (s) => {
  s = s.replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$|["']\d\d:\d\d["']/gm, '');
  for (let a; a != s; ) [a, s] = [s, s.replace(/\$\{[^{}`]*\}/g, '$')];
  return s;
};
const teks = berkas.map((f) => [f, bersih(baca(f))]);
const TUGAS = new Set('di ke dari dan atau yang untuk pada dengan per sampai'.split(' '));

test('istilah di luar panduan merek tidak dipakai', () => {
  const larang =
    /\b(tekan|klik|tap|supaya|setelah|sambungan internet|transit lin)\b|\bjam \d|[^\d.]\d\d:\d\d\b/i;
  const salah = [];
  for (const [f, s] of teks)
    for (const b of s.split('\n')) if (larang.test(b)) salah.push(`${f}: ${b.match(larang)[0]}`);
  assert.deepEqual(salah, []);
});

test('judul, tombol, dan lencana: kapital di tiap kata, kecuali kata tugas dan pertanyaan', () => {
  const salah = [];
  const pola = /<(h[1-3]|button|dt)\b[^>]*>([^<$`]{3,})<|class="kb[^"]*">([^<$`]{3,})(?=<|\$)/g;
  for (const [f, s] of teks)
    for (const m of s.matchAll(pola)) {
      const t = (m[2] || m[3]).replace(/\s+/g, ' ').trim();
      if (/\?$/.test(t)) continue;
      t.split(' ').forEach((k, i) => {
        if (/^[a-z]/.test(k)) (i && TUGAS.has(k)) || salah.push(`${f}: ${t}`);
        else if (i && TUGAS.has(k.toLowerCase())) salah.push(`${f}: ${t}`);
      });
    }
  assert.deepEqual([...new Set(salah)], []);
});
