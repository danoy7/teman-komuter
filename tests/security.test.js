import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from '../scripts/build.js';
import { CSP, SECURITY, cspHeader } from '../scripts/headers.js';

// Folder sementara: dist/ yang sedang dipakai (npm run serve, uji browser) tidak terganggu.
const out = mkdtempSync(join(tmpdir(), 'teman-komuter-'));
after(() => rmSync(out, { recursive: true }));
const r = build({ out });
const dist = (p) => readFileSync(join(out, p), 'utf8');
const html = dist('index.html');

test('HTML: tanpa skrip inline dan tanpa penangan on*= (CSP script-src self berlaku)', () => {
  const scripts = html.match(/<script\b[^>]*>/g) ?? [];
  for (const s of scripts) assert.match(s, /\bsrc=/, 'skrip inline: ' + s);
  assert.ok(
    !/\son[a-z]+\s*=/i.test(html.replace(/<style[\s\S]*?<\/style>/g, '')),
    'penangan inline',
  );
  assert.match(html, /http-equiv="Content-Security-Policy"/);
});

test('CSP: ketat, tanpa eval, inline hanya untuk gaya', () => {
  const h = cspHeader();
  assert.ok(!h.includes('unsafe-eval'));
  assert.deepEqual(CSP['script-src'], ["'self'"]);
  assert.match(h, /frame-ancestors 'none'/);
  assert.match(h, /object-src 'none'/);
  assert.match(h, /base-uri 'none'/);
  assert.match(h, /connect-src 'self'/);
  // Satu-satunya sumber luar: gambar ubin OpenStreetMap.
  assert.deepEqual(h.match(/https?:[^ ;]+/g), ['https://tile.openstreetmap.org']);
  for (const [k, v] of Object.entries(CSP)) {
    if (k !== 'style-src') assert.ok(!v.includes("'unsafe-inline'"), k);
    assert.ok(!v.includes('*'), k);
  }
});

test('header keamanan ada di vercel.json dan _headers', () => {
  const vj = JSON.parse(dist('vercel.json'));
  const keys = vj.headers[0].headers.map((x) => x.key);
  const hf = dist('_headers');
  for (const k of Object.keys(SECURITY)) {
    assert.ok(keys.includes(k), 'vercel.json ' + k);
    assert.ok(hf.includes(k + ':'), '_headers ' + k);
  }
  for (const k of ['Content-Security-Policy', 'X-Content-Type-Options', 'Referrer-Policy']) {
    assert.ok(Object.hasOwn(SECURITY, k));
  }
});

test('version.json memuat SHA-256 yang cocok dengan berkas data', () => {
  const ver = JSON.parse(dist('data/version.json'));
  const data = readFileSync(join(out, 'data', ver.file));
  assert.equal(createHash('sha256').update(data).digest('hex'), ver.sha256);
  assert.ok(Buffer.byteLength(JSON.stringify(ver)) < 130);
  assert.ok(r.html > 0);
});

test('kode aplikasi tidak memakai eval, new Function, document.write', () => {
  const js = dist(r.name.js);
  assert.ok(!/\beval\s*\(/.test(js));
  assert.ok(!/new Function\s*\(/.test(js));
  assert.ok(!/document\.write\s*\(/.test(js));
});

test('CSP & header tambahan: tanpa on*=, tanpa frame/plugin, upgrade ke HTTPS, HSTS', () => {
  const h = cspHeader();
  assert.match(h, /script-src-attr 'none'/);
  assert.match(h, /frame-src 'none'/);
  assert.match(h, /upgrade-insecure-requests/);
  assert.match(SECURITY['Strict-Transport-Security'], /max-age=31536000/);
  assert.equal(SECURITY['X-Frame-Options'], 'DENY');
  assert.match(SECURITY['Permissions-Policy'], /camera=\(\).*geolocation=\(self\)/);
});

test('security.txt (RFC 9116) tersedia dengan Contact dan Expires', () => {
  const t = dist('.well-known/security.txt');
  assert.match(t, /^Contact: https:\/\//m);
  const exp = /^Expires: (.+)$/m.exec(t);
  assert.ok(exp && new Date(exp[1]) > new Date());
});

test('tidak ada server, basis data, atau kueri SQL di aplikasi (SQL injection tidak berlaku)', () => {
  const js = dist(r.name.js);
  assert.ok(!/\b(SELECT|INSERT|UPDATE|DELETE)\s+(\*|INTO|FROM)\b/i.test(js));
  // Semua permintaan jaringan hanya ke berkas statis milik sendiri.
  const urls = [...js.matchAll(/fetch\(\s*["'`]([^"'`]+)/g)].map((m) => m[1]);
  for (const u of urls) assert.ok(!/^https?:/i.test(u), u);
  const vj = JSON.parse(dist('vercel.json'));
  assert.ok(!vj.rewrites && !vj.functions, 'tidak ada fungsi server');
  // Tidak ada kode server sama sekali: menu pengelola beserta middleware.js sudah dihapus.
  for (const f of ['../middleware.js', '../src/pengelola.html'])
    assert.ok(!existsSync(new URL(f, import.meta.url)), f);
  assert.ok(!existsSync(join(out, 'pengelola')));
});

test('vercel.json di akar repo sinkron dengan scripts/headers.js dan tanpa fungsi server', async () => {
  const { rootVercelJson } = await import('../scripts/headers.js');
  const root = readFileSync(new URL('../vercel.json', import.meta.url), 'utf8');
  assert.equal(root, rootVercelJson(), 'jalankan npm run build lalu commit vercel.json');
  const vj = JSON.parse(root);
  assert.equal(vj.outputDirectory, 'dist');
  assert.equal(vj.buildCommand, 'npm run build');
  assert.ok(!vj.rewrites && !vj.functions && !vj.redirects);
  const keys = vj.headers[0].headers.map((x) => x.key);
  for (const k of Object.keys(SECURITY)) assert.ok(keys.includes(k), k);
});

// Leaflet disalin ke src/vendor/, jadi npm audit dan Dependabot tidak memantaunya. Bila versinya diganti:
// cocokkan dengan paket resmi di registry.npmjs.org, lalu perbarui kedua angka ini.
test('Leaflet: sama persis dengan rilis resmi 1.9.4, dan isi HTML mentah tidak dipakai', () => {
  const resmi = {
    'leaflet.js': 'db49d009c841f5ca34a888c96511ae936fd9f5533e90d8b2c4d57596f4e5641a',
    'leaflet.css': 'a7837102824184820dfa198d1ebcd109ff6d0ff9a2672a074b9a1b4d147d04c6',
  };
  const src = new URL('../src/', import.meta.url);
  for (const [f, sha] of Object.entries(resmi)) {
    const isi = readFileSync(new URL('vendor/' + f, src));
    assert.equal(createHash('sha256').update(isi).digest('hex'), sha, f);
  }
  // CVE-2025-69993: keduanya menampilkan teks sebagai HTML tanpa disaring.
  for (const d of ['js/', 'js/core/', 'js/ui/'])
    for (const f of readdirSync(new URL(d, src)).filter((x) => x.endsWith('.js')))
      assert.doesNotMatch(
        readFileSync(new URL(d + f, src), 'utf8'),
        /\b(bindPopup|bindTooltip|setPopupContent|setTooltipContent|openPopup|openTooltip)\b|\bL\.(popup|tooltip)\b/,
        f,
      );
});

test('CI: setiap Actions dikunci ke commit', () => {
  const yml = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
  const pakai = yml.match(/uses: .*/g);
  assert.ok(pakai.length);
  for (const u of pakai) assert.match(u, /@[0-9a-f]{40} # v\d/, u);
});
