// ===== Halaman pertama yang hidup (berkas terpisah, satu paket dengan ui/perjalanan.js) =====
// Sambutan untuk pengguna baru, Hal Baru untuk pengguna lama, petunjuk sekali tampil, posisi KA di kartu
// teratas. Semuanya hanya tersimpan di perangkat.
const daftar = (k) => {
  const v = LS.get(k, []);
  return Array.isArray(v) ? v : [];
};

// ---- Dibuka tanpa sinyal: jadwalnya dari salinan (src/sw.js) ----
if (salinan) {
  $('mn').insertAdjacentHTML(
    'afterend',
    '<p class="lur" role="status"><b>Tidak ada sinyal.</b> Jadwal ini salinan terakhir di perangkat Anda.</p>',
  );
  const cek = async () => {
    if (document.hidden || !(await cekVersi().catch(() => 0))) return;
    clearInterval(ulang);
    document.querySelector('.lur')?.remove();
  };
  const ulang = setInterval(cek, 10000); // sinyal yang baru kembali sering belum langsung bisa dipakai
  window.addEventListener('online', cek);
  document.addEventListener('visibilitychange', cek);
}

// ---- Petunjuk: tiap petunjuk hanya muncul sekali ----
function petunjuk(id, teks) {
  const l = daftar('tips');
  if (l.includes(id)) return '';
  LS.set('tips', [...l, id]);
  return `<p class="tip" data-tip="${id}"><span>${teks}</span><button type="button" data-tutup aria-label="Tutup petunjuk">✕</button></p>`;
}
document.addEventListener('click', (e) => {
  const x = e.target.closest('[data-tutup]');
  if (x) x.closest('.tip, .sapa, .baru').remove();
});
// Rute yang sama dicari lagi pada kesempatan lain: tawarkan bintang.
new MutationObserver(() => {
  const n = LS.get('arah', null)?.[ca() + '-' + cb()];
  if (!Array.isArray(n) || n[0] + n[1] < 2 || $('fsr').hidden) return;
  if ($('fav').getAttribute('aria-pressed') == 'true') return;
  $('fsr').insertAdjacentHTML(
    'afterend',
    petunjuk(
      'bintang',
      'Sering lewat sini? Ketuk bintang agar rute ini langsung tampil saat dibuka.',
    ),
  );
}).observe($('o'), { childList: true });
// Peta dibuka pertama kali dan sudah siap (#mpm tersembunyi). Tempatnya sama dengan rincian KA, jadi hilang begitu satu KA diketuk.
{
  const lihat = () => {
    if ($('vp').hidden || $('mpi').innerHTML || !$('mpm').hidden) return;
    $('mpi').insertAdjacentHTML(
      'afterend',
      petunjuk(
        'peta',
        'Ketuk kereta untuk melihat perjalanannya, atau stasiun untuk melihat KA berikutnya.',
      ),
    );
  };
  for (const id of ['vp', 'mpm'])
    new MutationObserver(lihat).observe($(id), { attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(() => document.querySelector('[data-tip=peta]')?.remove()).observe(
    $('mpi'),
    { childList: true },
  );
  lihat();
}

// ---- Asal dan tujuan ditukar: kedua namanya bertukar tempat ----
function tukar(...tombol) {
  const [p, q] = tombol.map((e) => e.querySelector('b'));
  const jarak = q.getBoundingClientRect().left - p.getBoundingClientRect().left;
  goyang(p, `translateX(${jarak}px)`, 'none');
  goyang(q, `translateX(${-jarak}px)`, 'none');
}

// ---- Hasil pencarian bergerak masuk ----
// Kartu utama berpindah dari layar awal (utama: letaknya tadi) ke tempatnya di hasil; kartu lain menyusul satu per satu.
function masuk(utama) {
  if (CALM.matches) return;
  [...$('o').querySelectorAll('.r:not(.hid)')].slice(0, 6).forEach((e, k) => {
    const u = e.querySelector('.cdn.on');
    e.animate(
      u
        ? { transform: [`translateY(${utama - e.getBoundingClientRect().top}px)`, 'none'] }
        : { opacity: [0, 1], transform: ['translateY(16px)', 'none'] },
      {
        duration: u ? 280 : 220,
        delay: u ? 0 : 60 + k * 40,
        easing: 'ease-out',
        fill: 'backwards',
      },
    );
  });
}

// ---- Pemilih stasiun: nama tempat dan stasiun untuk menuju ke sana. kec: stasiun yang tidak boleh dipilih ----
function tempat(teks, kec) {
  return cariTempat(teks)
    .slice(0, 3)
    .map((t) => {
      const l = t.st.filter((c) => c != kec);
      const n = esc(t.nama);
      if (!l.length) return '';
      const kata =
        t.nama == 'Gambir'
          ? 'KRL tidak berhenti di Gambir. Stasiun terdekatnya:'
          : t.naik
            ? `Ke ${n}: turun di sini, lalu lanjut naik ${t.naik}`
            : `Stasiun terdekat dari ${n}`;
      return `<li class="gh">${kata}</li>` + l.map((c) => pkRow(c)).join('');
    })
    .join('');
}

// ---- Pasang di Layar Utama: Safari menghapus data situs yang 7 hari tidak dibuka, aplikasi di Layar Utama tidak ----
// Ditawarkan di ponsel mulai hari kedua, atau begitu ada favorit atau catatan, sampai ditutup. Di iPhone datanya
// terpisah dari Safari, jadi yang sudah punya favorit diberi tahu untuk menyimpannya lagi.
if (navigator.standalone || matchMedia('(display-mode: standalone)').matches)
  navigator.storage?.persist?.().catch(() => {});
else if (matchMedia('(pointer: coarse)').matches) {
  const tawar = () => {
    const isi = FAV.length || daftar('catat').length;
    const mulai = LS.get('pasang', '');
    if (!mulai) LS.set('pasang', opDate());
    if (mulai == 1 || document.querySelector('.psg') || (!isi && (!mulai || mulai == opDate())))
      return;
    const ios = 'standalone' in navigator;
    $('kb').insertAdjacentHTML(
      'afterend',
      `<div class="tip psg"><span><b>Pasang di Layar Utama</b> ${
        ios
          ? `agar favorit dan catatan Anda tidak mudah terhapus. Ketuk ikon Bagikan di Safari, lalu Tambah ke Layar Utama.${isi ? ' Favorit dan catatan di sini tidak ikut pindah, jadi simpan lagi di sana.' : ''}`
          : 'agar cepat dibuka. Buka menu browser, lalu pilih Tambahkan ke layar utama.'
      }</span><button type="button" data-tutup aria-label="Tutup petunjuk memasang aplikasi">✕</button></div>`,
    );
    document
      .querySelector('.psg [data-tutup]')
      .addEventListener('click', () => LS.set('pasang', 1));
  };
  setTimeout(tawar); // sesudah baris Catatan Perjalanan (ui/catatan.js) tersusun
  $('fav').addEventListener('click', tawar);
}

// ---- Arah pagi dan sore: dicatat setiap kali pengguna mencari (dipakai arah() di ui/favorit.js) ----
function ingatArah() {
  const [a, b, h] = [ca(), cb(), half()];
  const id = [opDate(), h, a, b].join();
  if (!$('tmd').hidden || !$('tma').hidden || !isToday() || a == b || HAB.t == id) return; // sekali per paruh hari
  HAB.t = id;
  for (const [k, d] of [
    [a + '-' + b, 1],
    [b + '-' + a, -1],
  ]) {
    HAB[k] ||= [0, 0];
    HAB[k][h] = Math.min(9, Math.max(0, HAB[k][h] + d));
  }
  LS.set('arah', HAB);
}
$('go').addEventListener('click', ingatArah);
$('favl').addEventListener('click', ingatArah);
$('aw').addEventListener('click', ingatArah);

// ---- Sambutan (pengguna baru) atau Hal Baru (pengguna lama, sekali per pembaruan) ----
if (LS.get('baru', '') != BARU) {
  const lama = LS.get('last', null) || daftar('rute').length;
  if (lama)
    $('nban').insertAdjacentHTML(
      'afterend',
      `<div class="baru"><details><summary>Hal Baru pada Aplikasi</summary><ul>
<li><b>KA Terakhir</b> dua arah tampil sejak siang, dan jadwal <b>Besok Pagi</b> cukup satu ketukan pada malam hari.</li>
<li><b>7 Hari ke Depan</b> di Pemberitahuan: hari libur dan hari yang jadwal rute Anda berbeda.</li>
<li><b>Catatan Perjalanan</b> menampilkan KA yang biasa Anda naiki.</li>
<li><b>Jangan salah naik</b>: kartu jadwal memperingatkan KA lain yang mirip.</li>
<li><b>Sudah di dalam KA?</b> Pilih KA Anda di hasil pencarian, lalu langsung dipandu.</li>
<li><b>Waktu Pindah KA</b> dapat diperpanjang menjadi minimal 10 menit.</li>
<li><b>Nama Tempat</b>: cari Kota Tua, Monas, atau GBK, lalu pilih stasiunnya.</li>
</ul></details><button type="button" data-tutup aria-label="Tutup Hal Baru pada Aplikasi">✕</button></div>`,
    );
  // Tampil sampai ditutup atau dibaca; pengguna baru tidak perlu melihatnya.
  const sudah = () => LS.set('baru', BARU);
  if (lama) {
    const e = document.querySelector('.baru');
    e.querySelector('[data-tutup]').addEventListener('click', sudah);
    e.querySelector('details').addEventListener('toggle', sudah);
  } else sudah();
}
// Ikon tombol sambutan: lokasi (sama dengan di pemilih stasiun) dan penanda stasiun
const IKS = [
  '<circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  '<path d="M12 21s-7-6-7-11.5a7 7 0 0 1 14 0C19 15 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.2"/>',
].map((d) => `<svg class="si" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`);
if (
  !LS.get('last', null) &&
  !daftar('rute').length &&
  !LS.get('sapa', 0) &&
  $('o').innerHTML == ''
) {
  $('form').insertAdjacentHTML(
    'afterbegin',
    `<div class="sapa"><b>Biasanya naik dari mana?</b><small>Rute Anda diingat di perangkat ini.</small><button type="button" data-tutup aria-label="Tutup sambutan">✕</button><div><button type="button" id="sp1">${IKS[0]}Stasiun Terdekat</button><button type="button" id="sp2">${IKS[1]}Pilih Stasiun</button></div></div>`,
  );
  const sapa = document.querySelector('.sapa');
  const selesai = () => {
    LS.set('sapa', 1);
    sapa.remove();
  };
  const tujuan = () =>
    openPicker('Stasiun Tujuan', '', ca(), (c) => {
      setStp($('b'), c);
      refresh();
      selesai();
    });
  const asal = () =>
    openPicker('Stasiun Asal', '', null, (c) => {
      if (c == cb()) setStp($('b'), ca());
      setStp($('a'), c);
      refresh();
      sapa.querySelector('b').textContent = `Dari ${N[c]} mau ke mana?`;
      sapa.querySelector('div').innerHTML =
        `<button type="button" id="sp3">${IKS[1]}Pilih Tujuan</button>`;
      $('sp3').onclick = tujuan;
      // Tujuan langsung ditanyakan, sesudah entri riwayat pemilih asal selesai ditutup
      if (HOK) window.addEventListener('popstate', tujuan, { once: true });
      else tujuan();
    });
  $('sp2').onclick = asal;
  $('sp1').onclick = () => {
    asal();
    $('pkn').click();
  };
  sapa.querySelector('[data-tutup]').addEventListener('click', selesai);
  $('go').addEventListener('click', selesai, { once: true });
}

// ---- Kartu hidup: posisi KA yang akan datang, pada kartu KA terdekat yang belum berangkat ----
// Dua kereta tampak atas, sama gayanya dengan di peta (drawCar di ui/rangkaian.js): ekor di kiri, kepala di kanan.
const KRL =
  '<svg viewBox="0 0 60 16" aria-hidden="true">' +
  '<path class="tp" d="M6 2.5h48a5 5.5 0 0 1 0 11H6a5 5.5 0 0 1 0-11z"/>' + // tepi
  '<path class="bd" d="M6 2.5h22.5a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a5 5.5 0 0 1 0-11zM31.5 2.5H54a5 5.5 0 0 1 0 11H31.5a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z"/>' +
  '<path class="at" d="M9 4.2h20v7.6H9zM31 4.2h20v7.6H31z"/>' + // atap
  '<path class="tga" d="M9 7h20v2H9zM31 7h20v2H31z"/>' +
  '<path class="ac" d="M11 5.7h4v4.6h-4zM23 5.7h4v4.6h-4zM33.5 5.7h4v4.6h-4zM44 5.7h4v4.6h-4z"/>' + // pendingin udara
  '<path class="pt" d="M17 8l2-2.5L21 8l-2 2.5zM19 4.8v6.4"/>' + // pantograf
  '<path class="kc" d="M4.6 4.6h2.2v6.8H4.6zM53.2 4.6h2.2v6.8h-2.2z"/>' + // kaca kabin
  '<path class="ek" d="M2 4.8h1.6v1.8H2zM2 9.4h1.6v1.8H2z"/><path class="lp" d="M56.4 4.8H58v1.8h-1.6zM56.4 9.4H58v1.8h-1.6z"/></svg>';
// Garis dari perhentian ke-a sampai ke-b pada KA t, dan kereta di letaknya menurut jadwal. Dipakai di kartu KA terdekat,
// di Mode Perjalanan, dan pada baris Per Stasiun yang dibuka.
function garis(e, t, a, b, n) {
  const s = t.st.filter((x) => x[1] != null);
  const [d, z] = [s.indexOf(t.st[a]), s.indexOf(t.st[b])];
  const ruas = z - d;
  const id = [t.no, a, b].join();
  if (e.dataset.id != id) {
    e.dataset.id = id;
    e.style.setProperty('--lc', lc(t.line));
    e.classList.toggle('rapat', ruas > 12);
    e.innerHTML =
      s
        .slice(d, z + 1)
        .map((_, k) => `<b style="--v:${ruas ? k / ruas : 1}"></b>`)
        .join('') + `<i>${KRL}</i>`;
  }
  const q = positions([t], n, DWELL)[0];
  const di = q && s.indexOf(t.st[q.i]);
  // Belum terlihat (-0.5) sampai mendekat; di stasiun awalnya, atau sesudah stasiun terakhir, kereta di ujung garis
  let v = !ruas || n >= s[z][1] ? 1 : -0.5;
  if (ruas && q) v = Math.min(1, Math.max(v, (di + q.f - d) / ruas));
  e.lastChild.style.setProperty('--v', v);
  const tuju = q && !q.at ? di + 1 - d : -1;
  const lalu = n >= s[z][1] ? ruas : q ? di - d : -1;
  e.querySelectorAll('b').forEach((x, k) => {
    x.classList.toggle('tuju', k == tuju);
    x.classList.toggle('lalu', k <= lalu);
  });
}
// Tiga stasiun terakhir sebelum stasiun i
function sebelum(t, i) {
  let a = i;
  for (let k = i - 1, m = 0; k >= 0 && m < 3; k--) if (t.st[k][1] != null) [a, m] = [k, m + 1];
  return a;
}
// Garis tiga stasiun terakhir dan satu kalimat posisi KA t yang akan tiba di perhentian ke-i, di dalam kotak box.
const POS =
  '<span class="posg" aria-hidden="true"></span><span class="posk"><span></span><small><span>Perkiraan</span> <span>menurut jadwal</span></small></span>';
// Kalimat posisi KA t bagi yang menunggu di perhentian ke-i, dan apakah itu perkiraan
function letakKa(t, i, n) {
  const awal = t.st.find((s) => s[1] != null);
  const p =
    n >= t.st[i][1] ? `KA berangkat dari ${N[t.st[i][0]]}` : awal != t.st[i] && posisiKa(t, n);
  return [
    p ||
      (awal == t.st[i]
        ? `KA ini berawal dari ${N[awal[0]]}`
        : `KA berangkat dari ${N[awal[0]]} pukul ${fm(awal[1])}`),
    !!p,
  ];
}
function posisi(box, t, i, n) {
  if (!box.querySelector('.posg')) box.insertAdjacentHTML('beforeend', POS);
  [t] = TLT.f([t]); // KA penumpang yang terlambat: letaknya sama dengan di Mode Perjalanan
  garis(box.querySelector('.posg'), t, sebelum(t, i), i, n);
  const [letak, p] = letakKa(t, i, n);
  const teks = letak + (t.tl ? `, terlambat ${dm(t.tl)}` : '');
  const e = box.querySelector('.posk');
  if (e.firstChild.textContent != teks) e.firstChild.textContent = teks;
  e.lastChild.hidden = !p; // stasiun awal dan waktu berangkat adalah jadwal, bukan perkiraan
}
function hidup() {
  if (document.hidden) return;
  const n = tpNow();
  // Per Stasiun: baris yang dibuka
  if (!$('vs').hidden) {
    const L = TLT.f(nowTrips());
    for (const t of L.filter((x) => x.tl)) {
      const e = $('pbd').querySelector(`.fbr[data-no="${CSS.escape(t.no)}"] .fr2`);
      if (e && !e.querySelector('.tlt'))
        e.insertAdjacentHTML(
          'beforeend',
          `<span class="tbt tlt"><span class="kb lo">Terlambat ${dm(t.tl)}, isian Anda</span></span>`,
        );
    }
    for (const e of $('pbd').querySelectorAll('details[open]:not(.pgi)')) {
      const t = nowTrips().find((x) => x.no == e.dataset.no);
      const i = t ? t.st.findIndex((z) => z[0] == PS.dataset.c && z[1] != null) : -1;
      if (i < 0) continue;
      if (!e.querySelector('.pbk'))
        e.firstElementChild.insertAdjacentHTML('afterend', '<div class="pbk"></div>');
      posisi(e.querySelector('.pbk'), t, i, n);
    }
  }
  if ($('vc').hidden) return;
  let box = $('aw').querySelector('.r');
  let legs = box && awTop();
  if (!box && isToday()) {
    // Hasil pencarian: KA yang berangkat paling dekat, sampai menit berangkatnya lewat (sama dengan kartu utama)
    let dekat = Infinity;
    for (const e of $('o').querySelectorAll('.r[data-k]:not(.hid)')) {
      const l = awTop(e.dataset.k);
      const m = l[0].t.st[l[0].i][1];
      if (m > n - 1 && m < dekat) [dekat, box, legs] = [m, e.querySelector('summary'), l];
    }
  }
  // KA yang tadi terdekat sudah berangkat
  document
    .querySelectorAll('#vc :is(.posk, .posg)')
    .forEach((e) => e.parentNode != box && e.remove());
  if (box && legs) posisi(box, legs[0].t, legs[0].i, n);
}
for (const id of ['aw', 'o', 'pbd'])
  new MutationObserver(hidup).observe($(id), { childList: true });
$('pbd').addEventListener('toggle', hidup, true);
setInterval(hidup, 5000);
document.addEventListener('visibilitychange', hidup);
hidup();

// ---- Per Stasiun: KA yang berangkat melaju ke kanan, lalu KA sesudahnya naik ke tempatnya ----
// Dipanggil sebelum papannya ditulis ulang; hasilnya dipanggil sesudahnya.
function geser(bx) {
  if (CALM.matches || $('vs').hidden) return null;
  const letak = (f) => [...f.querySelectorAll('.fbr:not(.pgi)')].map((e) => [e.dataset.no, e]);
  const lama = new Map();
  for (const f of bx.querySelectorAll('.fb'))
    lama.set(f.dataset.g, new Map(letak(f).map(([no, e]) => [no, [e, e.offsetTop]])));
  return () => {
    for (const f of bx.querySelectorAll('.fb')) {
      const dulu = lama.get(f.dataset.g) || new Map();
      const kini = new Map(letak(f));
      const pergi = [...dulu.values()].filter(([e]) => !kini.has(e.dataset.no) && !e.open);
      if (!pergi.length) continue;
      let dy = 0; // KA yang baru masuk daftar ikut naik bersama KA di atasnya
      for (const [no, e] of kini) {
        if (dulu.has(no)) dy = dulu.get(no)[1] - e.offsetTop;
        e.animate(
          { transform: [`translateY(${dy}px)`, 'none'] },
          { duration: 280, delay: 200, fill: 'backwards', easing: 'ease-out' },
        );
      }
      for (const [e, y] of pergi) {
        e.classList.add('pgi');
        e.style.top = y + 'px';
        e.inert = true;
        f.append(e);
        e.animate(
          { transform: 'translateX(60%)', opacity: 0 },
          { duration: 450, easing: 'cubic-bezier(.3,0,.2,1)' },
        ).onfinish = () => e.remove();
      }
    }
  };
}

// ---- Peta: sisa waktu di kartu KA yang diketuk ----
let MSIS = []; // KA dan stasiunnya, menit, dan tulisan menit sebelumnya
// Sisa waktu KA sampai stasiun yang penting bagi pengguna: asal rutenya, lalu tujuannya sesudah asal itu lewat;
// di luar rutenya, stasiun berikutnya.
// ke: stasiun yang sudah pasti ditunggu (KA Anda). turun: pengguna sudah di dalam KA.
function sisaKa(no, s, nx, n, ke, turun) {
  const nanti = (c) => s.find((z) => z[0] == c && z[1] > n);
  const i = (c) => s.findIndex((z) => z[0] == c);
  const [a, b] = LS.get('last', null) ? [ca(), cb()] : [];
  const [c, m] = ke || (i(a) >= 0 && i(a) < i(b) && (nanti(a) || nanti(b))) || nx;
  const w = Math.ceil(m - n);
  const [{ tl }] = TLT.f([{ no, st: [] }]);
  // Angkanya bergulir saat menit berganti, seperti di kartu KA Berikutnya
  if (MSIS[0] != no + c || w > MSIS[1]) MSIS = [no + c, w, ''];
  else if (w < MSIS[1]) MSIS = [no + c, w, dm(MSIS[1])];
  const kini = MSIS[2] ? `<span class="gl" data-l="${MSIS[2]}">${dm(w)}</span>` : dm(w);
  return `<b class="mis">${turun ? 'Turun' : 'Tiba'} di ${esc(N[c])} <span>${w > 0 ? `${kini} lagi` : 'sekarang'}</span></b>${tl ? `Terlambat ${dm(tl)}, menurut isian Anda.<br>` : ''}`;
}
