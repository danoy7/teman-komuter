// ===== Kabar menurut waktu, KA yang biasa dinaiki, tujuh hari ke depan, dan cara membaca kartu (berkas kedua) =====
const langsung = (a, b, iso, d = typeOf(iso)) =>
  directOf(a, b, forDay(T, d, iso), forDay(TC, d, iso));
const tanda1 = (a, b, iso) =>
  langsung(a, b, iso)
    .map((z) => z.x + '-' + z.y)
    .join();
// Jadwal rute ini pada tanggal lain: 'sama', 'berbeda', atau '' bila tidak ada KA langsung untuk dibandingkan
function banding(a, b, iso) {
  const x = tanda1(a, b, opDate());
  return x && (x == tanda1(a, b, iso) ? 'sama' : 'berbeda');
}
// Waktu berangkat pagi yang biasa menurut catatan di perangkat ini, dibulatkan ke bawah per 30 menit; bila belum ada, 06.00
function jamPagi(a, b) {
  const m = semuaCatatan()
    .filter((x) => x[1] == a && x[2] == b && x[4] && x[4][0][4] < 720)
    .map((x) => x[4][0][4])
    .sort((p, q) => p - q);
  return m.length && Math.floor(m[m.length >> 1] / 30) * 30;
}
const KBR = { k: '', h: '' };
// hi: menit berangkat KA terakhir yang sudah tampil. hari: jenis hari yang aktif. auto: jenis hari itu menurut tanggalnya.
// Pukul 12.00–19.59: KA terakhir dua arah. Mulai pukul 20.00: KA terakhir rute ini, lalu KA besok pagi.
function kabar(a, b, hi, hari, auto) {
  const n = opMin(nowMin());
  if (n < 720) return '';
  const malam = n >= 1200;
  const iso = addDays(opDate(), 1);
  const k = [
    a,
    b,
    iso,
    hari,
    auto,
    malam ? hi : Math.floor(n / 5),
    n < 1440,
    LS.get('lega', 0),
  ].join();
  if (KBR.k == k) return KBR.h;
  const ujung = (x, y) => endOf(x, y, langsung(x, y, opDate(), hari));
  let h = '';
  if (malam) {
    const z = ujung(a, b);
    if (z && z.x > hi)
      h = `<button type="button" class="hidn sar akhir" data-at="${z.x}">${IC.clock}<span>KA terakhir${z.n > 1 ? ' (pindah KA)' : ''} berangkat pukul <b>${fm(z.x)}</b>, tiba pukul ${fm(z.y)}</span><i class="chv" aria-hidden="true"></i></button>`;
  } else {
    const arahnya = (x, y) => {
      const z = ujung(x, y);
      if (!z) return '';
      const isi = (ket) => `<small>ke ${esc(N[y])}${ket}</small><b>${fm(z.x)}</b>`;
      return z.x < n
        ? `<span>${isi(', sudah berangkat')}</span>`
        : `<button type="button" data-at="${z.x}" data-r="${x},${y}">${isi(z.n > 1 ? ', pindah KA' : '')}</button>`;
    };
    h = `<div class="kbr" role="group" aria-label="KA terakhir"><small aria-hidden="true">KA Terakhir</small>${arahnya(a, b)}${arahnya(b, a)}</div>`;
  }
  const lain = auto && typeOf(iso) != hari;
  const why = esc(reasonOf(iso) || 'hari kerja');
  const sama = lain && banding(a, b, iso);
  const tombol = (data, isi) =>
    `<button type="button" class="hidn sar bsk" ${data}>${IC.cal}<span>${isi}</span><i class="chv" aria-hidden="true"></i></button>`;
  if (malam && auto) {
    // Arah pagi: menurut catatan, lalu kebiasaan mencari; bila belum ada, kebalikan arah malam ini
    const p = jamPagi(a, b) ? { a, b } : jamPagi(b, a) ? { a: b, b: a } : arah({ a: b, b: a }, 0);
    const m = jamPagi(p.a, p.b) || 360;
    const ket = lain ? ` (${why}${sama && `, jadwal ${sama}`})` : '';
    h += tombol(
      `data-at="${m}" data-date="${iso}" data-r="${p.a},${p.b}"`,
      `<b>${n < 1440 ? 'Besok pagi' : 'Pagi ini'}</b>${ket}: ${rel(p.a, p.b)} mulai pukul <b>${fm(m)}</b>`,
    );
  } else if (lain)
    h += tombol('data-vn="1"', `Besok <b>${why}</b>.${sama && ` Jadwal rute ini ${sama}.`}`);
  KBR.k = k;
  return (KBR.h = h);
}
// Tombol kabar dapat membawa rutenya sendiri (data-r)
$('aw').addEventListener(
  'click',
  (e) => {
    const r = e.target.closest('[data-r]')?.dataset.r;
    if (r) setRoute(...r.split(','));
    if (e.target.closest('[data-vn]')) {
      e.stopImmediatePropagation();
      showV('vn');
    }
  },
  true,
);
if (!$('aw').hidden) setTimeout(refresh);

// ---- Peta saat KA pada rute pengguna belum ada: hitung mundur ke KA berikutnya atau KA pertama ----
const NAN = { k: '', x: 0 };
function kartuNanti(n) {
  const [a, b] = [ca(), cb()];
  if (trip || !LS.get('last', null) || !isToday() || a == b) return '';
  const k = [a, b, opDate(), Math.floor(n / 30)].join();
  if (NAN.k != k || NAN.x < n) {
    const late = n < 1260 ? [] : lateOf(a, b, langsung(a, b, opDate()));
    const z = nextInfo(a, b, late, n);
    Object.assign(NAN, {
      k,
      x: z.x || 0,
      kata: z.k == 'KA Pertama' ? 'KA pertama' : 'KA berikutnya',
    });
  }
  const { x, kata } = NAN;
  if (x < n) return '';
  return `<div class="mic kt"><div class="kth"><div><small>${rel(a, b)} pukul ${fm(x)}</small><b class="mis">${kata} <span>${sisa(x, n)} lagi</span></b></div><button class="pkx" id="mix" type="button" aria-label="Tutup">✕</button></div></div>`;
}

// ---- Catatan: KA yang biasa dinaiki hari ini; bila belum ada catatan, KA berikutnya pada rute terakhir ----
function biasa() {
  if (!isToday()) return null;
  const n = opMin(nowMin());
  const wd = dayType();
  const per = {};
  for (const x of semuaCatatan().slice(-60))
    if (x[4] && typeOf(x[0]) == wd && +(x[4][0][4] >= 720) == half()) {
      const k = [x[1], x[2], x[4][0][0]].join();
      (per[k] ||= { a: x[1], b: x[2], no: x[4][0][0], n: 0 }).n++;
    }
  const p = Object.values(per)
    .filter((x) => x.n > 1)
    .sort((x, y) => y.n - x.n)
    .map((x) => ({ ...x, z: upcoming(x.a, x.b, n, 9).find((z) => !z.jn && z.t.no == x.no) }))
    .find((x) => x.z);
  if (p) return { ...p, judul: `KA yang biasa Anda naiki ${half() ? 'sore' : 'pagi'} hari` };
  if (!LS.get('last', null) || ca() == cb()) return null;
  const [z] = upcoming(ca(), cb(), n, 1);
  return z && { a: ca(), b: cb(), z, judul: 'KA berikutnya pada rute Anda' };
}
function kartuBiasa() {
  const p = biasa();
  const e = $('ky');
  e.hidden = !p;
  if (!p) return;
  const w = Math.max(0, p.z.x - opMin(nowMin()));
  const h = `<small>${p.judul}</small><b>${w ? `Berangkat ${dm(w)} lagi` : 'Berangkat sekarang'}</b><span>${rel(p.a, p.b)} · ${fm(p.z.x)}–${fm(p.z.y)}</span><i class="chv" aria-hidden="true"></i>`;
  e.at = p;
  if (e._h != h) e.innerHTML = e._h = h;
}
$('kk').insertAdjacentHTML('beforebegin', '<button type="button" id="ky" hidden></button>');
// Mengetuk kartunya membuka KA itu di hasil pencarian
$('ky').onclick = () => {
  const { a, b, z } = $('ky').at;
  setRoute(a, b);
  showV('vc');
  searchNow();
  const no = z.jn ? z.jn.legs[0].t.no : z.t.no;
  const d = [...$('o').querySelectorAll('details.r')].find((x) => x.dataset.no == no);
  if (d) d.open = true;
};

// ---- Pemberitahuan: tujuh hari ke depan ----
$('nsrc').insertAdjacentHTML('afterend', '<section class="n7" id="n7"></section>');
function pekan() {
  const [a, b] = [ca(), cb()];
  // Sebelum pukul 02.00 hari pertama masih jadwal malam sebelumnya
  const nama = nowMin() < DAY_CUT ? ['Malam Ini', 'Hari Ini'] : ['Hari Ini'];
  const baris = Array.from({ length: 7 }, (_, i) => addDays(opDate(), i))
    .filter((iso) => iso <= $('dt').max)
    .map((iso, i) => {
      const why = reasonOf(iso) || 'hari kerja';
      const ev = T.find((t) => t.ev?.dates.includes(iso) && wilLin(t.line) == wilSt(a))?.ev;
      const beda = i && banding(a, b, iso) == 'berbeda';
      return `<li><button type="button" data-d="${i ? iso : ''}"><b>${nama[i] || dateShort(iso)}</b><span${why == 'hari kerja' ? '' : ' class="lb"'}>${esc(why[0].toUpperCase() + why.slice(1) + (ev ? ` · ${ev.name}` : ''))}</span><em>${beda ? 'Jadwal berbeda' : ''}</em><i class="chv" aria-hidden="true"></i></button></li>`;
    })
    .join('');
  const ket = baris.includes('Jadwal berbeda')
    ? `Dibandingkan dengan jadwal ${nama[0].toLowerCase()} untuk ${rel(a, b)}. `
    : tanda1(a, b, opDate())
      ? `Jadwal ${rel(a, b)} tidak berubah selama 7 hari ke depan. `
      : '';
  $('n7').innerHTML =
    `<h3>7 Hari ke Depan</h3><p>${ket}Ketuk satu hari untuk melihat jadwalnya.</p><ul>${baris}</ul>`;
}
$('n7').onclick = (e) => {
  const x = e.target.closest('[data-d]');
  if (!x) return;
  showV('vc');
  const { d } = x.dataset;
  // Dini hari, jadwal hari lain dibuka mulai pagi
  if (d) jumpTo({ dataset: { at: nowMin() < DAY_CUT ? 360 : nowMin(), date: d } });
  else searchNow();
};

// ---- Bantuan: cara membaca kartu, dengan KA berikutnya milik pengguna ----
const BACA = [
  ['.cdn', 'Sisa waktu', 'Dihitung menurut jadwal. KA yang terlambat mungkin belum datang.'],
  [
    '.kj',
    'Berangkat dan tiba',
    'Kiri: berangkat dari stasiun asal. Kanan: tiba di stasiun tujuan. Tengah: lama perjalanan.',
  ],
  [
    '.kix',
    'KA yang dinaiki',
    'Cocokkan nama sesudah tanda panah dengan tulisan di kereta atau peron. “via” menyebut jalur yang dilewati.',
  ],
  ['.posk, .posg', 'Letak KA', 'Perkiraan menurut jadwal, bukan GPS.'],
];
function baca(k) {
  const e = $('bc');
  const c = e.querySelector('.r');
  e.querySelectorAll('[data-b]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.b == k));
  c.querySelectorAll('.tj').forEach((x) => x.classList.remove('tj'));
  c.querySelectorAll(BACA[k][0]).forEach((x) => x.classList.add('tj'));
  e.querySelector('.bcx').textContent = BACA[k][2];
}
// Kartu yang ditiru: kartu utama di layar awal, atau kartu teratas di hasil pencarian
const tiru = () =>
  $('aw').querySelector('.uta') || $('o').querySelector('.r:not(.gone, .hid) > summary');
const bagian = (u) => BACA.map((x, i) => (u.querySelector(x[0]) ? i : -1)).filter((i) => i >= 0);
function bacaUi() {
  const u = tiru();
  $('bc').hidden = !u;
  if (!u) return;
  const ada = bagian(u);
  $('bc').innerHTML =
    `<h3>Cara Membaca Kartu</h3><p>Ini KA berikutnya pada rute Anda. Ketuk bagian yang ingin diketahui.</p><div class="bck"><div class="r uta" style="--lc:${getComputedStyle(u).getPropertyValue('--lc')}" aria-hidden="true">${u.innerHTML}</div></div><div class="bcb">${ada.map((i) => `<button type="button" data-b="${i}">${BACA[i][1]}</button>`).join('')}</div><p class="bcx" role="status"></p>`;
  baca(ada[0]);
}
// Sisa waktunya ikut berjalan; bagian yang baru muncul (letak KA) ikut ditambahkan
function bacaKini() {
  const u = tiru();
  const c = $('bc').querySelector('.r');
  if (!u || !c || bagian(u).length != $('bc').querySelectorAll('[data-b]').length) return bacaUi();
  const [x, y] = [u, c].map((e) => e.querySelector('.cdn'));
  if (x && y && x.innerHTML != y.innerHTML) y.innerHTML = x.innerHTML;
}
$('vh')
  .querySelector('.vt')
  .insertAdjacentHTML('afterend', '<section class="n7" id="bc" hidden></section>');
$('bc').onclick = (e) => {
  const b = e.target.closest('[data-b]');
  if (b) baca(+b.dataset.b);
  else {
    const u = e.target.closest('.r');
    const i = u ? BACA.findIndex((x) => e.target.closest(x[0])) : -1;
    if (i >= 0) baca(i);
  }
};
for (const [v, f] of [
  ['vn', pekan],
  ['vh', bacaUi],
  ['vk', kartuBiasa],
]) {
  const u = () => $(v).hidden || f();
  new MutationObserver(u).observe($(v), { attributes: true, attributeFilter: ['hidden'] });
  u();
}
setInterval(() => {
  if (document.hidden) return;
  if (!$('vk').hidden) kartuBiasa();
  if (!$('vh').hidden) bacaKini();
}, 5000);
