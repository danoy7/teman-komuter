// Server uji lokal (scripts/serve.js): hanya membuka isi foldernya, dan tidak mati karena alamat cacat.
import test from 'node:test';
import assert from 'node:assert/strict';
import { connect } from 'node:net';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startServer } from '../scripts/serve.js';

// Lewat soket: fetch merapikan "../" sebelum mengirim.
const minta = (url, jalur) =>
  new Promise((ok, gagal) => {
    let isi = '';
    const s = connect(new URL(url).port, '127.0.0.1', () =>
      s.write(`GET ${jalur} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`),
    );
    s.on('data', (d) => (isi += d));
    s.on('end', () => ok(isi));
    s.on('error', gagal);
  });

test('server lokal: folder di luar dist/ tertutup, dan alamat cacat dijawab 400', async () => {
  const induk = mkdtempSync(join(tmpdir(), 'teman-komuter-server-'));
  mkdirSync(join(induk, 'dist'));
  mkdirSync(join(induk, 'dist-lain'));
  writeFileSync(join(induk, 'dist/a.txt'), 'publik');
  writeFileSync(join(induk, 'dist-lain/x.txt'), 'rahasia');
  writeFileSync(join(induk, 'y.txt'), 'rahasia');
  const s = await startServer({ dir: join(induk, 'dist') });
  try {
    for (const jalur of ['/..%2fdist-lain/x.txt', '/..%2fy.txt', '/../y.txt', '/%2e%2e/y.txt']) {
      const r = await minta(s.url, jalur);
      assert.match(r, /^HTTP\/1\.1 404/, jalur);
      assert.ok(!r.includes('rahasia'), jalur);
    }
    for (const jalur of ['/%', '/%E0%A4%A', '//'])
      assert.match(await minta(s.url, jalur), /^HTTP\/1\.1 400/, jalur);
    // Sesudah semua itu, servernya masih melayani
    assert.match(await minta(s.url, '/a.txt'), /^HTTP\/1\.1 200[\s\S]*publik$/);
  } finally {
    await s.close();
    rmSync(induk, { recursive: true });
  }
});
