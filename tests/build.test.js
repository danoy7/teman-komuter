import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, bundleJs, bundleTrip, siteUrl } from '../scripts/build.js';

const dist = (p) => join(out, p);
// Folder sementara: dist/ yang sedang dipakai (npm run serve, uji browser) tidak terganggu.
const out = mkdtempSync(join(tmpdir(), 'teman-komuter-'));
after(() => rmSync(out, { recursive: true }));
const r = build({ out });
const html = readFileSync(dist('index.html'), 'utf8');

test('index.html: kerangka kecil, tanpa penanda tersisa, merujuk aset berhash yang ada', () => {
  assert.ok(!html.includes('{{'));
  assert.ok(r.html < 19_600, `kerangka ${r.html} byte`); // isi Bantuan ikut di HTML
  for (const id of [
    'vc',
    'vs',
    'vp',
    'vl',
    'vn',
    'vh',
    'pbd',
    'mpbox',
    'go',
    'boot',
    'pk',
    'day',
  ]) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(html, /<html lang="id">/);
  for (const f of Object.values(r.name).filter((n) => n.startsWith('assets/'))) {
    assert.ok(html.includes(f), f);
    assert.ok(existsSync(dist(f)), f);
  }
});

test('peta dan Mode Perjalanan: berkasnya terpisah, dirujuk dari kode, tidak dimuat di halaman awal', () => {
  const js = readFileSync(dist(r.name.js), 'utf8');
  assert.ok(!js.includes('{{'));
  const files = js.match(/assets\/(leaflet|geo|jalan)\.[0-9a-f]{8}\.(json|js|css)/g);
  assert.equal(new Set(files).size, 5);
  for (const f of files) {
    assert.ok(existsSync(dist(f)), f);
    assert.ok(!html.includes(f), f);
  }
});

test('browser lama: gaya tersendiri tanpa color-mix, svh, dan dvh; kode tanpa perintah yang terlalu baru', () => {
  const js = readFileSync(dist(r.name.js), 'utf8');
  const [f] = js.match(/assets\/lama\.[0-9a-f]{8}\.css/);
  const css = readFileSync(dist(f), 'utf8');
  assert.doesNotMatch(css, /color-mix|\d[sd]vh/);
  assert.doesNotMatch(css, /NaN|undefined/);
  assert.ok(!html.includes(f), 'hanya dimuat bila perlu');
  const baru = /\.(findLast|findLastIndex|toSorted|toReversed|toSpliced|with)\(|Object\.groupBy/;
  for (const d of ['../src/js/', '../src/js/ui/', '../src/js/core/'])
    for (const n of readdirSync(new URL(d, import.meta.url)).filter((x) => x.endsWith('.js')))
      assert.doesNotMatch(readFileSync(new URL(d + n, import.meta.url), 'utf8'), baru, n);
});

test('data jadwal dipisah: tidak tertanam di JavaScript, dirujuk lewat version.json', () => {
  const js = readFileSync(dist(r.name.js), 'utf8');
  assert.ok(!js.includes('1125 B1 DP'), 'baris Gapeka masih tertanam di kode');
  const ver = JSON.parse(readFileSync(dist('data/version.json'), 'utf8'));
  assert.match(ver.file, /^jadwal\.[0-9a-f]{8}\.json$/);
  const data = JSON.parse(readFileSync(dist('data/' + ver.file), 'utf8'));
  assert.equal(data.rows.length, 1500);
  assert.ok(readFileSync(dist('data/version.json')).length < 130);
});

test('bundel JavaScript valid dan tanpa import/export tersisa', () => {
  const js = bundleJs();
  assert.doesNotThrow(() => new Function(js));
  assert.ok(!/^\s*(import|export)\s/m.test(js));
});

test('anggaran kuota: kunjungan pertama < 99,5 KB terkompresi; service worker kecil dan lengkap', () => {
  const wire = (f, text = true) => {
    const b = readFileSync(dist(f));
    return text ? gzipSync(b).length : b.length;
  };
  const total = [
    wire('index.html'),
    wire(r.name.css),
    wire(r.name.js),
    wire('data/' + r.name.data),
  ].reduce((a, b) => a + b, 0);
  // Semula 90.000; naik karena Lin Garut dan Bandung Raya (44 KA, 29 stasiun) menambah sekitar 1,8 KB data,
  // lalu karena wilayah Yogyakarta dan Jawa Timur (9 lin, 150 KA, 91 stasiun) menambah sekitar 7 KB.
  assert.ok(total < 99_500, `total ${total} byte`);
  const sw = readFileSync(dist('sw.js'), 'utf8');
  assert.ok(wire('sw.js') < 1_500, 'sw.js');
  assert.ok(!sw.includes('{{'));
  const files = sw
    .match(/"\.\/ [^"]+"/)[0]
    .slice(4, -1)
    .split(' ');
  for (const f of files) assert.ok(existsSync(dist(f)), f);
  for (const f of [r.name.css, r.name.js, 'data/' + r.name.data, 'data/version.json'])
    assert.ok(files.includes(f), f);
  assert.equal(files.filter((f) => /jalan\./.test(f)).length, 2);
});

test('pemberitahuan.json ikut ke dist dengan nama tetap dan tidak di-cache lama', async () => {
  const { readFileSync } = await import('node:fs');
  const { cacheControl: cacheFor } = await import('../scripts/headers.js');
  const d = JSON.parse(readFileSync(dist('data/pemberitahuan.json')));
  assert.ok(Array.isArray(d.items));
  if (cacheFor) assert.equal(cacheFor('/data/pemberitahuan.json'), 'no-cache');
});

test('identitas: satu nama, warna manifest sama dengan aplikasi, dan pratinjau tautan lengkap', () => {
  const m = JSON.parse(readFileSync(dist('manifest.webmanifest'), 'utf8'));
  const css = readFileSync(new URL('../src/css/base.css', import.meta.url), 'utf8');
  assert.equal(m.name, 'Teman Komuter');
  assert.equal(m.short_name, m.name);
  assert.ok(html.includes('Teman perjalanan Anda</small>'));
  // deskripsi pencarian, pratinjau tautan, dan manifest harus sama
  assert.equal(html.split(m.description).length, 3);
  assert.ok(html.includes(`<title>${m.name}`) && html.includes(`og:title" content="${m.name}"`));
  assert.ok(!html.includes('Jadwal KRL Jabodetabek') && !html.includes('Jadwal Commuter Line'));
  assert.ok(
    css.includes(`--hd1: ${m.theme_color};`) && css.includes(`--bg: ${m.background_color};`),
  );
  assert.ok(html.includes(`theme-color" content="${m.theme_color}"`));
  assert.match(html, /tidak\s+berafiliasi\s+dengan\s+KAI\s+Commuter/);
  for (const f of [
    '404.html',
    'robots.txt',
    'og.jpg',
    'favicon.svg',
    'logo.svg',
    'icon-192.png',
    'icon-512.png',
  ])
    assert.ok(existsSync(dist(f)), f);
  assert.equal(
    siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: 'contoh.vercel.app' }),
    'https://contoh.vercel.app/',
  );
  assert.equal(siteUrl({ SITE_HOST: 'x"><script>' }), '');
  assert.equal(siteUrl({}), '');
});

test('gaya: ukuran huruf, sudut, dan jarak hanya memakai skala', () => {
  const dir = new URL('../src/css/', import.meta.url);
  for (const f of readdirSync(dir)) {
    const css = readFileSync(new URL(f, dir), 'utf8');
    for (const [, v] of css.matchAll(/font-size:\s*([^;]+);/g))
      assert.match(
        v,
        /^(var\(--f-|min\(var\(--f-|calc|max\(calc\(var\(--s|inherit)/,
        `${f}: font-size ${v}`,
      );
    for (const [, v] of css.matchAll(/border-radius:\s*([^;]+);/g))
      assert.match(v, /^(0|50%|var\(--r-|inherit)/, `${f}: border-radius ${v}`);
    // jarak genap; 1px untuk garis tipis, nilai negatif dan calc() untuk penempatan khusus
    for (const [, v] of css.matchAll(
      /\s(?:padding|margin|gap|row-gap|column-gap)[a-z-]*:\s*([^;(]+);/g,
    ))
      for (const [, n] of v.matchAll(/(?<![-\d.])(\d+)px/g))
        assert.ok([0, 1, 2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 28].includes(+n), `${f}: jarak ${v}`);
  }
});

test('warna dan skala: kode warna hanya di daftar token, dan semua token terdefinisi serta terpakai', () => {
  const dir = new URL('../src/css/', import.meta.url);
  const files = readdirSync(dir).map((f) => [
    f,
    readFileSync(new URL(f, dir), 'utf8').replace(/\/\*[^]*?\*\//g, ''),
  ]);
  const js = bundleJs() + bundleTrip();
  const all = files.map(([, c]) => c).join('\n');
  const root = /:root \{([^}]*)\}/.exec(files.find(([f]) => f == 'base.css')[1])[1];
  for (const [f, css] of files) {
    const body = css.replace(root, '');
    assert.deepEqual(
      body.match(/#[0-9a-f]{3,8}(?=[\s;,)])|\b(rgb|hsl)a?\(/gi) || [],
      [],
      `${f}: warna langsung`,
    );
    for (const [, v] of body.matchAll(/[\s;{]opacity:\s*([^;]+);/g))
      assert.match(v, /^([01]$|var\(--o-)/, `${f}: opacity ${v}`);
    // Transparansi menurunkan kontras: hanya untuk yang nonaktif, titik peta, grafik, ikon, dan animasi sesaat.
    for (const [, sel] of body.matchAll(
      /([^{};]+)\{[^{}]*[\s;]opacity:\s*var\(--o-(?:mati|redup)\)/g,
    ))
      assert.match(sel, /:disabled|\.ms\.fd|\.k-st\.fd|\.hb|\.ic\s*$|from/, `${f}: ${sel.trim()}`);
    for (const [, v] of body.matchAll(/line-height:\s*([^;]+);/g))
      assert.match(v, /^var\(--l-/, `${f}: line-height ${v}`);
    for (const [, v] of body.matchAll(
      /border(?:-(?:top|right|bottom|left))?:\s*([\d.]+px) (?:solid|dashed) var\(--bd\)/g,
    ))
      assert.match(v, /^[12]px$/, `${f}: garis ${v}`);
    for (const [, v] of body.matchAll(/font-weight:\s*([^;]+);/g))
      assert.match(v, /^[4-7]00$/, `${f}: font-weight ${v}`);
    for (const [, v] of body.matchAll(/z-index:\s*([^;]+);/g))
      assert.match(v, /^([1-5]$|var\(--z-)/, `${f}: z-index ${v}`);
  }
  // --c dan --w diisi langsung oleh kode tampilan
  for (const [, name] of all.matchAll(/var\((--[\w-]+)/g))
    assert.ok(all.includes(`${name}:`) || js.includes(`${name}:`), `${name} tidak terdefinisi`);
  for (const [, name] of root.matchAll(/(--[\w-]+):/g))
    assert.ok(all.includes(`var(${name}`), `${name} tidak terpakai`);
});

test('gerak: lamanya memakai token, kecuali gerak berulang dan yang mengikuti posisi KA', () => {
  const dir = new URL('../src/css/', import.meta.url);
  for (const f of readdirSync(dir)) {
    const css = readFileSync(new URL(f, dir), 'utf8').replace(/\/\*[^]*?\*\//g, '');
    for (const [, v] of css.matchAll(/(?:transition|animation):\s*([^;]+);/g))
      if (!/linear|^(datang|lambat|go) /.test(v))
        assert.match(v, /^none|var\(--g-/, `${f}: gerak ${v}`);
  }
});

test('kontras token: teks minimal 4,5:1, batas kolom dan garis fokus minimal 3:1', () => {
  const css = readFileSync(new URL('../src/css/base.css', import.meta.url), 'utf8');
  const hex = (n) => {
    const v = new RegExp(`--${n}: #([0-9a-f]+);`).exec(css)[1];
    return v.length == 3 ? [...v].map((x) => x + x).join('') : v;
  };
  const lum = (n) => {
    const [r, g, b] = [0, 2, 4]
      .map((i) => parseInt(hex(n).slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  for (const [min, a, on] of [
    [4.5, 'on', ['hd1', 'hd2', 'fajar-1', 'fajar-2', 'senja-1', 'senja-2', 'malam-1', 'malam-2']],
    [4.5, 'tx', ['card', 'bg', 'soft', 'yel', 'yel-m']],
    [4.5, 'mu', ['card', 'bg', 'soft']],
    [4.5, 'hl', ['card', 'bg', 'soft']],
    [4.5, 'warn', ['card', 'soft']],
    [4.5, 'on', ['pri', 'hd1', 'hd2', 'ok', 'warn', 'bad', 'ungu', 'thb-4', 'thb-5']],
    [3, 'bdk', ['card', 'bg']],
  ])
    for (const b of on)
      assert.ok(ratio(a, b) >= min, `--${a} di atas --${b}: ${ratio(a, b).toFixed(2)}`);
});

test('gambar pratinjau tautan cukup kecil untuk WhatsApp', () => {
  assert.ok(readFileSync(new URL('../public/og.jpg', import.meta.url)).length < 300_000);
});

test('tidak ada berkas uji yang kosong', () => {
  const dir = new URL('./', import.meta.url);
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.test.js')))
    assert.match(readFileSync(new URL(f, dir), 'utf8'), /\btest\(/, f);
});
