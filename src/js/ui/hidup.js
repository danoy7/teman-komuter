// ===== Halaman pertama yang hidup (berkas terpisah, satu paket dengan ui/perjalanan.js) =====
// Sambutan untuk pengguna baru, Hal Baru untuk pengguna lama, petunjuk sekali tampil, posisi KA di kartu
// teratas, dan catatan perjalanan. Semuanya hanya tersimpan di perangkat.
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
<li><b>KA Anda di Peta</b>: letak KA pada rute Anda dan sisa waktunya.</li>
<li><b>Mode Perjalanan</b>: buka kartu jadwal, lalu tekan Mulai Perjalanan.</li>
<li><b>Posisi KA</b> yang akan datang tampil di kartu jadwal terdekat.</li>
<li><b>Arah pulang otomatis</b>: rute yang biasa Anda cari berbalik sendiri pagi dan sore.</li>
<li><b>Tanpa sinyal</b>: jadwal terakhir tetap bisa dibuka.</li>
<li><b>Jika tertinggal</b>: KA penggantinya ada di setiap tempat pindah.</li>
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
    // Hasil pencarian: KA yang berangkat paling dekat
    let dekat = Infinity;
    for (const e of $('o').querySelectorAll('.r[data-k]:not(.hid)')) {
      const l = awTop(e.dataset.k);
      const m = l[0].t.st[l[0].i][1];
      if (m >= n && m < dekat) [dekat, box, legs] = [m, e.querySelector('summary'), l];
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

// ---- Catatan perjalanan: diisi Mode Perjalanan setiap kali tiba ----
function catat(d, a, b, m) {
  if (!isSt(a) || !isSt(b) || !(m > 0 && m < 600)) return;
  LS.set('catat', [...daftar('catat'), [d, a, b, m]].slice(-500));
  catatUi();
}
const jumlah = (l) => l.reduce((s, x) => s + x[3], 0);
const ringkas = (l) => `${l.length} perjalanan, ${dm(jumlah(l))} di kereta`;
let bulan = ''; // bulan yang ditampilkan, '2026-12'
function catatUi() {
  const buka = document.querySelector('.ctt')?.open;
  document.querySelector('.ctt')?.remove();
  const semua = daftar('catat').filter(
    (x) =>
      Array.isArray(x) && /^\d{4}-\d\d-\d\d$/.test(x[0]) && isSt(x[1]) && isSt(x[2]) && x[3] > 0,
  );
  if (!semua.length) return;
  const dari = (b) => semua.filter((x) => x[0].slice(0, 7) == b);
  const kini = dari(opDate().slice(0, 7));
  const ada = [...new Set(semua.map((x) => x[0].slice(0, 7)))].sort();
  if (!ada.includes(bulan)) bulan = ada[ada.length - 1];
  const ini = dari(bulan);

  // Menit di kereta tiap tanggal
  const [y, m] = bulan.split('-').map(Number);
  const hari = Array.from({ length: new Date(Date.UTC(y, m, 0)).getUTCDate() }, (_, k) => {
    const iso = `${bulan}-${String(k + 1).padStart(2, '0')}`;
    const l = ini.filter((x) => x[0] == iso);
    return { iso, l, m: jumlah(l) };
  });
  const top = Math.max(...hari.map((h) => h.m));
  // Rute dihitung untuk dua arah sekaligus; arah yang ditulis adalah perjalanan terakhirnya.
  const per = new Map();
  for (const [, a, b] of ini) {
    const k = [a, b].sort().join();
    per.set(k, { a, b, n: (per.get(k)?.n || 0) + 1 });
  }
  const rute = [...per.values()].sort((p, q) => q.n - p.n).slice(0, 3);
  const angka = (n, teks) => `<div><b>${n}</b><small>${teks}</small></div>`;
  const pindah = (d, tanda, teks) => {
    const b = ada[ada.indexOf(bulan) + d];
    return `<button type="button" data-b="${b || ''}" aria-label="${teks}"${b ? '' : ' disabled'}>${tanda}</button>`;
  };
  $('o').insertAdjacentHTML(
    'afterend',
    `<details class="ctt"${buka ? ' open' : ''}><summary><b>Catatan Perjalanan</b><small>Bulan ini ${kini.length ? ringkas(kini) : 'belum ada'}</small></summary>
<div class="cb">${pindah(-1, '‹', 'Bulan sebelumnya')}<h3>${fdate(bulan + '-01').slice(2)}</h3>${pindah(1, '›', 'Bulan berikutnya')}</div>
<div class="ca">${angka(ini.length, 'perjalanan')}${angka(dm(jumlah(ini)).replace(' jam', '<i> jam</i>').replace(' menit', '<i> menit</i>'), 'di kereta')}${angka(hari.filter((h) => h.m).length, 'hari')}</div>
<h4>Lama di Kereta per Hari <small>Terlama ${dm(top)}</small></h4>
<div class="cg" tabindex="0" role="slider" aria-label="Lama di kereta per hari" aria-valuemin="1" aria-valuemax="${hari.length}">${hari.map((h) => `<i${h.m ? ` style="--t:${((h.m / top) * 100).toFixed(1)}%"` : ''}></i>`).join('')}</div>
<div class="cx" aria-hidden="true">${hari.map((h, k) => `<span>${k % 7 ? '' : k + 1}</span>`).join('')}</div>
<p class="ck"></p>
<h4>Rute Tersering</h4>
<ul class="cr">${rute.map((r) => `<li><button type="button" data-a="${r.a}" data-z="${r.b}"><span>${esc(N[r.a])} ⇄ ${esc(N[r.b])}</span><small>${r.n} kali</small><i style="--t:${((r.n / rute[0].n) * 100).toFixed(1)}%"></i></button></li>`).join('')}</ul>
<p class="cn">Sejak ${fdate(semua[0][0])}: ${ringkas(semua)}. Dihitung dari Mode Perjalanan dan hanya tersimpan di perangkat ini.</p>
<button type="button" class="ghost" id="chp">Hapus Catatan</button></details>`,
  );
  const box = document.querySelector('.ctt');

  // Grafik: ketuk, geser, atau tombol panah untuk memilih tanggal
  const g = box.querySelector('.cg');
  let pilih = 0;
  const sorot = (k) => {
    pilih = Math.min(hari.length - 1, Math.max(0, k));
    const h = hari[pilih];
    [...g.children].forEach((e, n) => e.classList.toggle('on', n == pilih));
    const judul = `${dateShort(h.iso)}: ${h.l.length ? dm(h.m) : 'tidak ada perjalanan'}`;
    g.setAttribute('aria-valuenow', pilih + 1);
    g.setAttribute('aria-valuetext', judul);
    box.querySelector('.ck').innerHTML =
      `<b>${judul}</b>` +
      h.l.map((x) => `<span>${esc(N[x[1]])} → ${esc(N[x[2]])}, ${dm(x[3])}</span>`).join('');
  };
  sorot(hari.findLastIndex((h) => h.m));
  const ke = (e) => {
    const r = g.getBoundingClientRect();
    sorot(Math.floor(((e.clientX - r.left) / r.width) * hari.length));
  };
  g.onpointerdown = ke;
  g.onpointermove = (e) => (e.pointerType == 'mouse' || e.buttons) && ke(e);
  g.onkeydown = (e) => {
    const k = {
      ArrowLeft: pilih - 1,
      ArrowDown: pilih - 1,
      ArrowRight: pilih + 1,
      ArrowUp: pilih + 1,
      Home: 0,
      End: hari.length - 1,
    }[e.key];
    if (k == null) return;
    e.preventDefault();
    sorot(k);
  };
  box.querySelector('.cb').onclick = (e) => {
    const x = e.target.closest('button');
    if (!x) return;
    bulan = x.dataset.b;
    const teks = x.getAttribute('aria-label');
    catatUi();
    const f = document.querySelector(`.cb [aria-label="${teks}"]`);
    (f.disabled ? document.querySelector('.cb button:enabled') : f)?.focus({ preventScroll: true });
  };
  box.querySelector('.cr').onclick = (e) => {
    const x = e.target.closest('button');
    if (!x) return;
    const r = arah({ a: x.dataset.a, b: x.dataset.z });
    setRoute(r.a, r.b);
    searchNow();
    $('fsm').scrollIntoView({ block: 'center' });
  };
  $('chp').onclick = (e) => {
    const x = e.target;
    if (x.dataset.y) {
      LS.set('catat', []);
      catatUi();
    } else {
      x.dataset.y = 1;
      x.textContent = 'Ketuk Lagi untuk Menghapus';
    }
  };
}
catatUi();
