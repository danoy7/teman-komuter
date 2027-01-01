// Uji singkat di WebKit, mesin Safari di iPhone: alur utama dari mencari sampai peta, tanpa galat.
// Jalankan: npx playwright install webkit (sekali), lalu npm run build && npm run test:webkit
// PERAMBAN=chromium menjalankan langkah yang sama di Chromium.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { startServer } from '../../scripts/serve.js';

const pw = createRequire(import.meta.url)('playwright');
const server = await startServer();
const browser = await pw[process.env.PERAMBAN || 'webkit'].launch();
const { viewport, userAgent, deviceScaleFactor } = pw.devices['iPhone 15'];
const c = await browser.newContext({
  viewport,
  deviceScaleFactor,
  userAgent,
  hasTouch: true,
  isMobile: true,
  serviceWorkers: 'block',
});
await c.route('https://tile.openstreetmap.org/**', (r) =>
  r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>' }),
);
await c.route('**/_vercel/**', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
const p = await c.newPage();
p.setDefaultTimeout(10_000);
const galat = [];
p.on('pageerror', (e) => galat.push(String(e)));
p.on('console', (m) => m.type() == 'error' && galat.push(m.text()));
const lebar = async (di) =>
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    `${di} melebar`,
  );
const langkah = async (nama, fn) => {
  await fn();
  await lebar(nama);
  console.log('ok  -', nama);
};

await p.clock.install({ time: new Date('2026-12-08T07:20:00+07:00') });
await langkah('dibuka', async () => {
  await p.goto(server.url);
  await p.waitForSelector('main:not(.booting)');
  assert.ok((await p.locator('#aw .r').count()) > 0);
});
await langkah('memilih stasiun dengan mengetik', async () => {
  await p.tap('#a');
  await p.fill('#pkq', 'tn abang');
  await p.tap('#pkl li[data-c="THB"]');
  assert.equal(await p.textContent('#a b'), 'Tanah Abang');
});
await langkah('mencari dan membuka kartu', async () => {
  await p.tap('#go');
  await p.locator('#o details.r > summary').first().tap();
  await p.waitForSelector('#o .r[open] li.o');
  assert.ok(await p.isVisible('#fsm'));
});
await langkah('Mode Perjalanan', async () => {
  await p.locator('#o .r[open] .jm').first().tap();
  await p.waitForSelector('#vj:not([hidden])');
  await p.goBack();
  await p.waitForSelector('#vc:not([hidden])');
});
await langkah('Kembali membuka formulir', async () => {
  await p.goBack();
  await p.waitForFunction(() => !document.querySelector('#o .r'));
  assert.ok(await p.isVisible('#go'));
});
await langkah('Per Stasiun dan Jadwal Seharian', async () => {
  await p.tap('#mn [data-m="vs"]');
  await p.waitForSelector('#pbd .fbr');
  await p.tap('#pm [data-pm="L"]');
  await p.waitForSelector('#pp .tr');
});
await langkah('Peta dengan KA berjalan', async () => {
  await p.tap('#mn [data-m="vp"]');
  await p.waitForSelector('#mpbox .mt', { state: 'attached' });
  assert.match(await p.textContent('#mpc'), /\d+ KA berjalan/);
  // KA Anda, lalu KA berikutnya di stasiun yang diketuk
  await p.waitForSelector('#mpi .kta');
  await p.locator('.ms[aria-label="Stasiun Manggarai"]').dispatchEvent('click');
  await p.waitForSelector('#mpi .kts button');
  await p.tap('#mix');
});
await langkah('Daftar Lin', async () => {
  await p.tap('#mn [data-m="vl"]');
  await p.waitForSelector('#lns .lnc');
});
assert.deepEqual(galat, []);
console.log('ok  - tanpa galat');
await browser.close();
await server.close();
