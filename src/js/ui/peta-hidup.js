// ===== Peta: KA Anda, kartu KA, kartu stasiun, dan petunjuk di tepi (berkas terpisah, satu paket dengan ui/hidup.js) =====
let PST = null; // stasiun yang diketuk
let PKA = null; // KA Anda, lihat kaAnda()
let PKEY = '';
let PRUTE = ''; // rute yang petanya sudah diarahkan ke KA Anda
let PTUTUP = ''; // rute yang kartu KA Anda-nya ditutup
let PISI = '';
let PLIH = null; // KA atau stasiun yang dipilih pada detik sebelumnya
let PNAMA = ''; // nama stasiun yang bertanda Naik, Pindah, atau Turun
let PRAPI = ''; // tingkat perbesaran dan tanda yang nama-namanya sudah dirapikan
// Tulisan yang menempel pada KA Anda, dan petunjuk ke stasiun berikutnya: tombol, jadi bisa diketuk dan dijangkau papan ketik
const PPL = ['ka', 'st'].map((k) => {
  const b = Object.assign(document.createElement('button'), {
    type: 'button',
    hidden: true,
    className: 'ppl ' + k,
  });
  b.innerHTML = '<span></span><i aria-hidden="true"></i>';
  for (const x of ['click', 'dblclick', 'mousedown', 'pointerdown', 'touchstart', 'keydown'])
    b.addEventListener(x, (e) => e.stopPropagation());
  $('mpbox').append(b);
  return b;
});

const diPeta = (lin) => LKW().includes(lin); // lin di wilayah yang sedang tampil

// KA yang dinaiki pengguna: { t, i, j, ke, rute, tanda, ikut, tahan }. i dan j: perhentian naik dan turun. ke: perhentian yang
// ditunggu sekarang (naik, atau turun bila sudah di dalam KA). Selama Mode Perjalanan, KA pada perjalanan itu; selain itu
// dari kartu hasil yang terbuka, atau KA terdekat pada rute yang tertera.
function kaAnda(n) {
  let legs;
  let k = 0;
  let s = {};
  let key = '';
  const d = document.querySelector('#o details.r[open]');
  if (trip) {
    legs = trip.legs;
    s = tripState(legs, trip.late, n);
    k = s.k;
    if (s.f == 'tiba' || s.f == 'lepas') return (PKA = null);
  } else {
    if (!LS.get('last', null) || !isToday()) return (PKA = null);
    key = [ca(), cb(), Math.floor(n), d?.dataset.k, LKW()[0]].join();
    if (key == PKEY) return PKA;
    legs = awTop(d?.dataset.k, upcoming(ca(), cb(), Math.floor(n), 1)[0]);
    k = legs ? legs.findIndex((x) => x.t.st[x.i][1] >= Math.floor(n)) : -1;
  }
  PKEY = key;
  const l = legs?.[k];
  if (!l || !diPeta(l.t.line)) return (PKA = null);
  const kode = (x, y) => x.t.st[x[y]][0];
  // KA Full Racket (dua nomor): bagian yang berhenti di stasiun naik
  const [t] = TLT.f([l.t.legs ? l.t.legs[l.i < l.t.cut ? 0 : 1] : l.t]);
  const di = (c) => t.st.findIndex((x) => x[0] == c && x[1] != null);
  const i = di(kode(l, 'i'));
  const j = di(kode(l, 'j'));
  const ikut = s.f == 'ikut' || s.f == 'siap';
  const tanda = {};
  for (const x of legs.slice(k + 1)) tanda[kode(x, 'i')] = 'pd';
  if (!ikut) tanda[kode(l, 'i')] = 'nk';
  tanda[kode(legs.at(-1), 'j')] = 'tr';
  return (PKA = {
    t,
    i,
    j: j < 0 ? t.st.length - 1 : j,
    ke: ikut && j >= 0 ? j : i,
    rute: trip ? 'jalan' + goal() : ca() + cb(),
    tanda,
    ikut,
    tahan: !!trip && trip.tahan == k,
  });
}
// Rute yang sedang berlaku, juga bila KA-nya sudah habis
const ruteKini = () => PKA?.rute || ca() + cb();
const sisa = (m, n) => (Math.ceil(m - n) > 0 ? dm(Math.ceil(m - n)) : 'sekarang');

// Letak pada layar peta
const titik = (c) => PT.map.latLngToContainerPoint(PT.geo.stations[c]);
// Ponsel mendatar: bilah jam melayang di atas peta
const atasPeta = () =>
  Math.max(
    0,
    document.querySelector('.mpbar').getBoundingClientRect().bottom -
      $('mpbox').getBoundingClientRect().top,
  );
// Peta bergerak sampai semua titik terlihat di atas kartu
function pandang(at, max = 15) {
  if (!at.length) return;
  PT.map.flyToBounds(at, {
    paddingTopLeft: [96, 48 + atasPeta()],
    paddingBottomRight: [64, $('mpi').offsetHeight + 44],
    maxZoom: max,
    duration: 0.6,
    animate: !CALM.matches,
  });
}
const letakKaPeta = (no) => PT.pin.get(no)?.getLatLng();

// ---- Kartu KA ----
function kartuKa(no, P, n) {
  const t = P.find((x) => x.t.no == no)?.t || TLT.f(nowTrips()).find((x) => x.no == no);
  if (!t) return '';
  const p = P.find((x) => x.t.no == no);
  const s = t.st.filter((z) => z[1] != null);
  const end = s.at(-1);
  const anda = PKA?.t.no == no;
  const lalu = n > end[1];
  const nx = p ? p.next : s[0];
  // Ponsel: KA Anda cukup ringkas supaya petanya terlihat; diketuk, kartunya lengkap
  const ringkas = anda && PT.sel != no && $('mpbox').clientHeight < 480;
  const banyak = Math.min(s.length, $('mpbox').clientWidth > 520 ? 5 : 4);
  // Dari stasiun yang baru dilewati sampai beberapa stasiun berikutnya
  const k = Math.min(p ? s.indexOf(t.st[p.i]) : 0, s.length - banyak);
  const w = s.slice(k, k + banyak);
  const tuju = anda && t.st[PKA.ke];
  const naik = !(anda && PKA.ikut) && tuju;
  const judul = lalu
    ? `<b class="mis">Sudah tiba di ${esc(N[end[0]])}</b>`
    : anda && PKA.tahan
      ? `<b class="mis">Belum datang di ${esc(N[naik[0]])}, menurut Anda</b>`
      : naik && Math.floor(n) == naik[1]
        ? `<b class="mis">Berangkat sekarang dari ${esc(N[naik[0]])}</b>`
        : naik && naik == s[0]
          ? `<b class="mis">Berangkat dari ${esc(N[naik[0]])} <span>${sisa(naik[1], n)} lagi</span></b>`
          : sisaKa(no, s, nx, n, tuju, anda && PKA.ikut);
  const isi = `<small>${anda ? '<b class="kb kta">KA Anda</b> ' : ''}${ico(t.line, 'xs')} KA ${noKa(no)} → ${esc(dst(t))}${ringkas ? '' : ' ' + fm(end[1])}</small>${judul}`;
  const bawah = lalu
    ? ''
    : p
      ? `<div class="ktg" style="--n:${w.length - 1}"><span class="posg" aria-hidden="true" data-a="${t.st.indexOf(w[0])}" data-b="${t.st.indexOf(w.at(-1))}"></span><ol>${w
          .map(
            ([c, m], i) =>
              `<li${k + i <= s.indexOf(t.st[p.i]) ? ' class="lw"' : (anda ? PKA.tanda[c] : c == ca() || c == cb()) ? ' class="ua"' : ''}><b>${fm(m)}</b> ${esc(N[c])}</li>`,
          )
          .join('')}</ol></div>`
      : `<small class="ktb">Berangkat dari ${esc(N[s[0][0]])} pukul ${fm(s[0][1])}</small>`;
  return `<div class="mic kt" style="--lc:${lc(t.line)}"><div class="kth">${ringkas ? `<button class="ktd" type="button" data-ka="${esc(no)}">${isi}<span class="sr"> Lihat rincian</span></button>` : `<div>${isi}</div>`}${p ? `<button id="mif" type="button">${PT.fol == no ? 'Berhenti<span class="sr"> mengikuti KA</span>' : 'Ikuti<span class="sr"> KA</span>'}</button>` : ''}<button class="pkx" id="mix" type="button" aria-label="Tutup">✕</button></div>${ringkas ? '' : bawah + tags(t)}</div>`;
}

// ---- Kartu stasiun: KA berikutnya ke tiap arah ----
function pertama(c) {
  const iso = addDays(opDate(), 1);
  const m = Math.min(...groups(c, forDay(T, typeOf(iso), iso)).map((g) => g.list[0].m));
  return m < Infinity ? `KA pertama pukul ${fm(m)}` : 'Tidak dilayani';
}
function kartuSt(c, n) {
  const G = boardRows(c, n, TLT.f(nowTrips()), 2).filter((g) => g.rows.length);
  const z = searah(G, c);
  G.sort((x, y) => z.includes(y) - z.includes(x) || x.rows[0].m - y.rows[0].m);
  return `<div class="mic kt"><div class="kth"><div><b class="mis">${esc(N[c])}</b><small>${G.length ? 'KA berikutnya ke tiap arah' : pertama(c)}</small></div><button id="mjs" type="button">Jadwal<span class="sr"> Stasiun ${esc(N[c])}</span></button><button class="pkx" id="mix" type="button" aria-label="Tutup">✕</button></div><div class="kts">${G.map(
    (g) => {
      const [r, r2] = g.rows;
      return `<button type="button" data-ka="${esc(r.no)}">${ico(g.line, 'sm')}<span><small>${lab(g.lab)}</small><b${r.st[0] == 'sg' ? ' class="sg"' : ''}>${r.st[0] == 'now' ? 'Sekarang' : sisa(r.m, n)}</b>${r2 ? `<small class="ktl">, lalu ${r2.k}</small>` : ''}</span></button>`;
    },
  ).join('')}</div></div>`;
}
function bukaSt(c) {
  PST = c;
  PT.pilih(null);
}

// Letak peta dari atas halaman bergantung pada huruf perangkat dan bilah perjalanan. Di layar pendek tinggi petanya
// mengikuti (css/map.css), supaya kartu KA tidak tertutup menu.
let PATAS = 0;
function ukurPeta() {
  const box = $('mpbox');
  let y = 0;
  for (let e = box; e; e = e.offsetParent) y += e.offsetTop;
  if ($('vp').hidden || y == PATAS) return;
  PATAS = y;
  box.style.setProperty('--atas', y + 'px');
  PT.map.invalidateSize({ animate: false });
}

// Dipanggil tiap detik oleh mapUpd
function peta(P, n) {
  ukurPeta();
  const anda = kaAnda(n);
  const rute = ruteKini();
  if (PT.sel || !PT.nama[PST]) PST = null; // stasiunnya juga hilang saat wilayahnya diganti
  const no = PT.sel || (!PST && PTUTUP != rute && anda?.t.no);
  const h = PST
    ? kartuSt(PST, n)
    : no
      ? kartuKa(no, P, n)
      : PTUTUP == rute || !diPeta(STL[ca()][0])
        ? ''
        : kartuNanti(n);
  const e = $('mpi');
  if (h != PISI) {
    const f = document.activeElement;
    const id = e.contains(f) && (f.id || `[data-ka="${f.dataset.ka}"]`);
    const y = e.querySelector('.kts')?.scrollTop;
    e.innerHTML = PISI = h;
    if (y) e.querySelector('.kts').scrollTop = y;
    // Tombolnya sudah tidak ada di kartu yang baru: fokus papan ketik pindah ke tombol pertamanya
    if (id)
      (e.querySelector(id[0] == '[' ? id : '#' + id) || e.querySelector('#mif, #mjs, #mix'))?.focus(
        {
          preventScroll: true,
        },
      );
  }
  const g = e.querySelector('.posg');
  // KA atau stasiun yang baru dipilih tertutup kartunya: peta bergeser secukupnya
  const pilih = PST || PT.sel;
  const at = PST ? PT.geo.stations[PST] : letakKaPeta(pilih);
  if (pilih && pilih != PLIH && !PT.fol && at)
    PT.map.panInside(at, {
      paddingTopLeft: [60, 50],
      paddingBottomRight: [60, e.offsetHeight + 60],
      animate: !CALM.matches,
    });
  PLIH = pilih;
  if (g) garis(g, TLT.f([P.find((x) => x.t.no == no).t])[0], +g.dataset.a, +g.dataset.b, n);
  namai(anda?.tanda || {});
  seringLin(n);
  // Peta dibuka, atau rutenya diganti: KA Anda dan stasiun naiknya langsung terlihat bersama
  if (!$('vp').hidden && anda && PRUTE != rute && !PT.sel && !PST) {
    PRUTE = rute;
    if (!PT.rute) keKaAnda(); // layar lebar: petanya sudah memuat seluruh rute hasil pencarian (fitRoute)
  }
}
function keKaAnda() {
  const c = PKA.t.st[PKA.ke][0];
  PT.map.invalidateSize({ animate: false });
  pandang([letakKaPeta(PKA.t.no), PT.geo.stations[c]].filter(Boolean));
}
PPL[0].onclick = () => {
  PST = null;
  PTUTUP = '';
  PT.pilih(null);
  keKaAnda();
};
PPL[1].onclick = () =>
  PPL[1].at && PT.map.panTo(PT.geo.stations[PPL[1].at], { animate: !CALM.matches });
$('mpi').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id == 'mix') {
    if (!PST && (!PT.sel || PT.sel == PKA?.t.no)) PTUTUP = ruteKini();
    PST = null;
    PT.pilih(null);
    $('mpbox').focus({ preventScroll: true });
  } else if (b.id == 'mif') PT.ikuti(PT.sel || PKA.t.no);
  else if (b.id == 'mjs') PT.papan(PST);
  else if (b.dataset.ka) {
    const c = PST || PKA.t.st[PKA.ke][0];
    PT.pilih(b.dataset.ka);
    pandang([letakKaPeta(b.dataset.ka), PT.geo.stations[c]].filter(Boolean));
  }
});

// ---- Nama stasiun ----
// Stasiun naik, pindah, dan turun bertanda
function namai(tanda) {
  const key = JSON.stringify(tanda);
  if (key == PNAMA) return;
  PNAMA = key;
  for (const c in PT.nama)
    for (const k of ['nk', 'pd', 'tr']) PT.nama[c].classList.toggle(k, tanda[c] == k);
}
WILCB.unshift(() => (PNAMA = '')); // wilayah berganti: namanya digambar ulang, jadi tandanya dipasang lagi
// Nama yang bertindih: yang kurang penting disembunyikan sampai peta diperbesar. Letak antarnama hanya berubah bersama
// tingkat perbesaran, jadi cukup dihitung sekali tiap kali itu berganti.
const PENTING = ['nk', 'pd', 'tr', 'rt', 'mj', 'bd'];
function rapi() {
  const box = $('mpbox');
  const key =
    PT.map.getZoom() +
    box.className.replace('run', '') +
    PNAMA +
    box.querySelectorAll('.ml.rt').length;
  if (key == PRAPI || box.querySelector('.leaflet-zoom-anim')) return;
  PRAPI = key;
  const nilai = (e) => (PENTING.findIndex((k) => e.classList.contains(k)) + 7) % 7;
  const L = Object.values(PT.nama)
    .map((e) => [e, e.firstChild.getBoundingClientRect(), nilai(e)])
    .filter((x) => x[1].width)
    .sort((x, y) => x[2] - y[2]);
  const ada = [];
  for (const [e, r] of L) {
    const tindih = ada.some(
      (q) => r.left < q.right && q.left < r.right && r.top < q.bottom && q.top < r.bottom,
    );
    e.classList.toggle('tmp', tindih);
    if (!tindih) ada.push(r);
  }
}

// ---- Keterangan di sekitar peta ----
// Satu lin dipilih: seberapa sering KA datang satu jam ke depan, di stasiun yang sama dengan di Daftar Lin
document
  .querySelector('.mpc')
  .lastElementChild.insertAdjacentHTML('beforebegin', '<small id="mpj" hidden></small>');
function seringLin(n) {
  const k = PT.lin.size == 1 && [...PT.lin][0];
  const key = k + Math.floor(n);
  const e = $('mpj');
  if (e.dataset.k == key) return;
  e.dataset.k = key;
  const d = k && lineHeadway(nowTrips(), k, asalDi(k) || undefined).find((x) => !x.arrive);
  const m = d ? d.times.filter((x) => x >= n && x <= n + 60) : [];
  e.hidden = m.length < 3;
  if (!e.hidden)
    e.textContent = `Tiap ±${Math.round((m.at(-1) - m[0]) / (m.length - 1))} menit di ${N[d.ref]}`;
}
// Arti tanda: satu baris, dibuka bila perlu
const contoh = (isi, teks) =>
  `<span><svg viewBox="-16 -16 32 32" aria-hidden="true">${isi}</svg>${teks}</span>`;
$('mlg').insertAdjacentHTML(
  'afterbegin',
  '<button id="mka" class="nlb" type="button" aria-expanded="false" aria-controls="mks">Arti Tanda<i class="chv" aria-hidden="true"></i></button>',
);
$('mlg').insertAdjacentHTML(
  'beforeend',
  `<div id="mks" hidden>${[
    '<span class="k-tr"><svg viewBox="0 0 54 14" aria-hidden="true"><path class="bd" d="M1 5a3 3 0 0 1 3-3h13v10H4a3 3 0 0 1-3-3zM19 2h15v10H19zM36 2h10a7 5 0 0 1 0 10H36z"/><path class="at" d="M6 4.5h10v5H6zM20 4.5h13v5H20zM37 4.5h7v5h-7z"/><path class="gl" d="M46 4h2.5v6H46z"/></svg>KA berjalan (ukuran ilustrasi)</span>',
    contoh('<path class="k-ar" d="M14 0L-8-11L-2 0L-8 11z"/>', 'Arah jalan KA'),
    contoh('<circle r="11" class="k-st hn"/>', 'KA berhenti di stasiun'),
    contoh('<circle r="11" class="k-st"/>', 'Stasiun'),
    contoh('<circle r="11" class="k-st fd"/>', 'Pudar: tidak dilayani'),
    '<span id="mkp"></span>',
    '<span><b class="kb kta">KA Anda</b> KA terdekat pada rute terakhir Anda</span>',
  ].join('')}</div>`,
);
const tandaPindah = () => {
  const l = MOWN();
  const nama = l.map((k) => LINES[k].short);
  const akhir = nama.pop();
  $('mkp').innerHTML =
    `${l.map((k) => ico(k, 'xs')).join('')}Pindah ke Lin ${nama.join(', ')}, dan ${akhir}`;
};
tandaPindah();
WILCB.push(tandaPindah);
$('mka').onclick = () => {
  const buka = $('mks').hidden;
  $('mks').hidden = !buka;
  $('mka').setAttribute('aria-expanded', buka);
  if (buka) $('mlg').scrollIntoView({ block: 'nearest' });
};

// ---- Gambar di kanvas ----
// Jalur di depan KA: garis penuh bersisik panah, dari kepala KA sampai stasiun tujuannya
function jalur(g, P, tl) {
  const no = PT.sel || (!PST && PKA?.t.no);
  const p = P.find((x) => x.t.no == no);
  if (!p) return;
  const path = PT.lintasan(p.t);
  const k = 2 ** PT.map.getZoom();
  const o = PT.map.getPixelOrigin();
  const s0 = path.at[p.i] + (path.at[p.j] - path.at[p.i]) * p.f;
  const s1 = PKA?.t.no == no && p.i < PKA.ke ? path.at[PKA.ke] : path.d.at(-1);
  const q = [];
  const di = (i) => [path.x[i] * k - o.x - tl.x, path.y[i] * k - o.y - tl.y];
  for (let i = 1; i < path.d.length; i++) {
    if (path.d[i] < s0 || path.d[i - 1] > s1) continue;
    q.push(di(i - 1), di(i));
  }
  if (!q.length) return;
  // Potong awal tepat di KA
  const f = path.d.findIndex((d) => d >= s0);
  const r = f ? (s0 - path.d[f - 1]) / (path.d[f] - path.d[f - 1] || 1) : 0;
  q[0] = [q[0][0] + (q[1][0] - q[0][0]) * r, q[0][1] + (q[1][1] - q[0][1]) * r];
  g.lineJoin = g.lineCap = 'round';
  for (const [w, c] of [
    [11, PT.ink.tepi],
    [7, lc(p.t.line)],
  ]) {
    g.beginPath();
    q.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.lineWidth = w;
    g.strokeStyle = c;
    g.stroke();
  }
  // Sisik panah tiap 26 px searah jalan
  g.beginPath();
  let sisaJarak = 20;
  for (let i = 1; i < q.length; i++) {
    const [x, y] = q[i - 1];
    const [u, v] = [q[i][0] - x, q[i][1] - y];
    const d = Math.hypot(u, v);
    if (!d) continue;
    const [a, b] = [u / d, v / d];
    for (; sisaJarak < d; sisaJarak += 26) {
      const [m, l] = [x + a * sisaJarak, y + b * sisaJarak];
      if (m < -9 || l < -9 || m > 3000 || l > 3000) continue;
      g.moveTo(m - a * 2 - b * 2.6, l - b * 2 + a * 2.6);
      g.lineTo(m + a * 1.6, l + b * 1.6);
      g.lineTo(m - a * 2 + b * 2.6, l - b * 2 - a * 2.6);
    }
    sisaJarak -= d;
  }
  g.lineWidth = 1.6;
  g.strokeStyle = PT.ink.tepi;
  g.stroke();
}
// Letak tulisan b di atas [x, y]; bila titiknya di luar layar, tulisannya menempel di tepi dengan panah ke arahnya.
// hindar: titik stasiun yang namanya tidak boleh tertutup.
function pil(b, x, y, teks, hindar) {
  const S = PT.map.getSize();
  const vp = !$('vp').hidden;
  const atas = 20 + (vp ? ($('mpa').hidden ? atasPeta() : 54) : 36); // di atas formulir: di bawah jumlah KA
  const bawah = (vp && $('mpi').firstChild ? $('mpi').offsetTop : S.y - 18) - 20;
  const luar = x < 0 || y < 0 || x > S.x || y > bawah + 16;
  if (b.firstChild.textContent != teks) b.firstChild.textContent = teks;
  b.hidden = false;
  b.classList.toggle('luar', luar);
  if (b.dari != teks + luar) [b.dari, b.lebar] = [teks + luar, b.offsetWidth];
  const l = b.lebar / 2 + 8;
  let cx = Math.min(S.x - l, Math.max(l, x));
  let cy = Math.min(bawah, Math.max(atas, luar ? y : y - 26));
  if (hindar && Math.abs(cx - hindar.x) < 150 && Math.abs(cy - hindar.y) < 30) {
    const [naik, turun] = [hindar.y - 30 >= atas, hindar.y + 30 <= bawah];
    if (naik && (cy < hindar.y || !turun)) cy = hindar.y - 30;
    else if (turun) cy = hindar.y + 30;
    else [cx, cy] = [Math.max(l, hindar.x - 130 - l), hindar.y]; // tidak muat: di samping namanya
  }
  // Ditulis hanya bila bergeser satu piksel: hemat baterai
  const letak = [
    Math.round(cx),
    Math.round(cy),
    luar && Math.atan2(y - cy, x - cx).toFixed(1),
  ].join();
  if (b.letak == letak) return;
  b.letak = letak;
  b.style.transform = `translate(${Math.round(cx)}px, ${Math.round(cy)}px) translate(-50%, -50%)`;
  if (luar) b.lastChild.style.transform = `rotate(${Math.atan2(y - cy, x - cx)}rad)`;
}
function tanda(P) {
  const n = PT.kini();
  rapi();
  const [ka, st] = PPL;
  const S = PT.map.getSize();
  const p = P.find((x) => x.t.no == PT.sel);
  const c = p && titik(p.next[0]);
  const jauh = c && (c.x < 0 || c.y < 0 || c.x > S.x || c.y > S.y);
  if (!jauh) st.hidden = true;
  else {
    st.at = p.next[0];
    pil(st, c.x, c.y, `${N[p.next[0]]} · ${sisa(p.next[1], n)}`);
  }
  const a = PKA && letakKaPeta(PKA.t.no);
  const [c0, m0] = PKA ? PKA.t.st[PKA.ke] : [];
  // KA Anda belum berjalan: tulisannya di stasiun naik, hanya selama kartunya tidak tampil
  const kartu = !PST && (!PT.sel || PT.sel == PKA?.t.no) && PTUTUP != ruteKini();
  ka.hidden = !a && (!PKA || kartu);
  if (ka.hidden) return;
  const d = PT.drawn.find((x) => x[0] == PKA.t.no)?.[1];
  const q = d
    ? { x: d[d.length >> 1][0], y: d[d.length >> 1][1] }
    : a
      ? PT.map.latLngToContainerPoint(a)
      : titik(c0);
  pil(
    ka,
    q.x,
    q.y,
    `KA Anda · ${PKA.tahan ? 'belum datang' : (PKA.ikut ? 'turun ' : '') + sisa(m0, n)}`,
    titik(c0),
  );
}
