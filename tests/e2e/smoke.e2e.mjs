// Menjalankan semua uji browser, beberapa berkas sekaligus. Jalankan: npm run build && npm run test:e2e
// Sebagian saja: npm run test:e2e -- 1 4        (berkas 1-… dan 4-…)
// Satu rentang:  UJI=0-5 npm run test:e2e -- 3  (uji ke-0 sampai ke-4 di berkas 3-…)
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('./', import.meta.url));
const pilih = process.argv.slice(2);
const antre = readdirSync(dir)
  .filter((f) => /^\d-.*\.e2e\.mjs$/.test(f))
  .filter((f) => !pilih.length || pilih.some((x) => f.startsWith(x)))
  .sort();
const gagal = [];
const jalankan = (f) =>
  new Promise((ok) => {
    const p = spawn(process.execPath, [dir + f], { stdio: ['ignore', 'pipe', 'pipe'] });
    let teks = '';
    for (const s of [p.stdout, p.stderr]) s.on('data', (d) => (teks += d));
    p.on('close', (kode) => {
      console.log(`# ${f}\n${teks.trimEnd()}`);
      if (kode) {
        gagal.push(f);
        // Di GitHub, sebabnya tampil di ringkasan pull request, tanpa membuka catatan lengkapnya.
        const sebab = teks
          .split('\n')
          .filter((l) => !l.startsWith('ok  -'))
          .join('\n')
          .trim();
        const isi = sebab.slice(0, 1500).replace(/%/g, '%25').replace(/\n/g, '%0A');
        if (process.env.GITHUB_ACTIONS) console.log(`::error title=${f}::${isi}`);
      }
      ok();
    });
  });
const pekerja = async () => {
  while (antre.length) await jalankan(antre.shift());
};
if (!antre.length) gagal.push('tidak ada berkas uji yang cocok');
// Paling banyak empat sekaligus, supaya waktu animasi di browser tetap wajar.
const n = Math.min(4, Math.max(1, Math.floor(availableParallelism() / 2)));
await Promise.all(Array.from({ length: n }, pekerja));
if (gagal.length) {
  console.error('GAGAL: ' + gagal.join(', '));
  process.exitCode = 1;
}
