// Membuat ikon aplikasi (icon-192/512.png) dan gambar pratinjau tautan (og.jpg) dari favicon.svg dan logo.
// Jalankan dari akar proyek: node tools/merek.mjs (butuh Playwright, lihat devDependencies).
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const svg = readFileSync('public/favicon.svg', 'utf8');
const b = await chromium.launch();
const shot = async (w, h, body, path) => {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.setContent(
    `<body style="margin:0;font-family:system-ui,-apple-system,sans-serif">${body}`,
  );
  await p.screenshot(path.endsWith('.jpg') ? { path, quality: 88 } : { path });
  await p.close();
};
// Ikon ponsel: tanpa sudut bulat (dipotong sendiri oleh iOS dan Android). Muka KA berada di zona aman 80%.
for (const s of [192, 512])
  await shot(
    s,
    s,
    `<div style="line-height:0">${svg.replace(' rx="26"', '')}</div>`,
    `public/icon-${s}.png`,
  );
// Pratinjau tautan (JPEG agar di bawah 300 KB, batas aman WhatsApp): siluet KA yang sama dengan header aplikasi (src/index.html dan css/base.css).
const logo = readFileSync('docs/logo-teman-komuter.svg', 'utf8')
  .replaceAll('#0a2340', '#fff')
  .replace('<svg ', '<svg style="display:block;width:720px" ');
const css = readFileSync('src/css/base.css', 'utf8');
const ka = readFileSync('src/index.html', 'utf8').match(/<svg class="ha"[\s\S]*?<\/svg>/)[0];
await shot(
  1200,
  630,
  `<style>${css}
  .og{height:630px;box-sizing:border-box;padding:92px 80px;position:relative;overflow:hidden;color:#fff;
    background:radial-gradient(circle at 85% 75%,#2a9bdb,transparent 620px),linear-gradient(100deg,#0a3f94,#0b74c0)}
  .og .ha{width:2700px;height:273px;bottom:0;animation:none;mask-image:linear-gradient(90deg,transparent 56%,#000 80%)}</style>
  <div class="og">${logo}
  <div style="font-size:44px;font-weight:600;line-height:1.35;margin-top:24px">Jadwal KRL dalam sekali lihat</div>
  <div style="font-size:28px;margin-top:20px;opacity:.92">Delapan lin · Pindah KA · Posisi KA di peta · Aplikasi tidak resmi</div>${ka}</div>`,
  'public/og.jpg',
);
await b.close();
