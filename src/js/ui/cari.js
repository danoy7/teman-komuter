// ===== Cari Jadwal: KA langsung atau rute dengan pindah KA =====
const A = $('a'),
  B = $('b'),
  t1 = $('t1'),
  t2 = $('t2'),
  t3 = $('t3');
let LZ = null; // ada pencarian aktif (dipakai untuk mencari ulang saat pilihan berubah)
let GV = ''; // filter rute: '' semua, '1' langsung, '2' pindah KA
const ca = () => A.dataset.c;
const cb = () => B.dataset.c;

function setRoute(a, b) {
  setStp(A, a);
  setStp(B, b);
  if (!LZ) awUi();
}
A.onclick = () =>
  openPicker('Stasiun Asal', ca(), null, (c) => {
    if (c == cb()) setStp(B, ca());
    setStp(A, c);
    gantiRute();
  });
B.onclick = () =>
  openPicker('Stasiun Tujuan', cb(), null, (c) => {
    if (c == ca()) setStp(A, cb());
    setStp(B, c);
    gantiRute();
  });
// Hasil yang sedang tampil, atau KA berikutnya di layar awal, mengikuti pilihan baru.
const refresh = () => (LZ ? go() : awUi());
// Rute diganti saat hasil tampil: hasilnya langsung diperbarui dan formulirnya menciut lagi.
const gantiRute = () => (LZ ? keHasil() : awUi());
// Umpan balik singkat pada ikon yang baru ditekan
const goyang = (e, ...transform) =>
  CALM.matches || e.animate({ transform }, { duration: 200, easing: 'ease-out' });
$('sw').onclick = () => {
  goyang($('sw').firstElementChild, 'none', 'rotate(180deg)');
  setRoute(cb(), ca());
  if (LZ) keHasil();
};
function setGv(v) {
  GV = v;
  document.querySelectorAll('#g button').forEach((x) => x.classList.toggle('on', x.dataset.v == v));
}
document.querySelectorAll('#g button').forEach(
  (b) =>
    (b.onclick = () => {
      setGv(b.dataset.v);
      if (LZ) go();
    }),
);

// Rentang jam dalam menit hari operasi. Jam 00.00-02.59 dianggap lanjutan malam sebelumnya.
function windowMin() {
  let lo = mn((t1.value || '00:00').replace(':', ''));
  let hi = mn((t2.value || '23:59').replace(':', ''));
  if (lo < DAY_CUT) lo += 1440;
  if (hi < DAY_CUT || hi < lo) hi += 1440;
  return [lo, hi];
}
// Rentang pencarian paling lama 1 jam agar daftar ringkas dan mudah dibaca.
const SPAN = 60;
const plus2 = () => {
  const q = (t1.value || '').split(':').map(Number);
  if (q.length < 2 || isNaN(q[0]) || isNaN(q[1])) return;
  t2.value = fmIn(q[0] * 60 + q[1] + SPAN);
};
// Selama jam belum diubah pengguna, pencarian selalu berarti "mulai sekarang".
let AUTO = true;
function syncNow() {
  const m = nowMin();
  // defaultValue: tujuan tombol "Reset" di pemilih waktu iPhone.
  t1.value = t1.defaultValue = fmIn(m);
  t2.value = t2.defaultValue = fmIn(m + SPAN);
}
[t1, t2].forEach((x) => x.addEventListener('input', () => (AUTO = false)));
t1.addEventListener('input', plus2);
t1.addEventListener('change', plus2);
// Pukul 00.00–02.59, waktu mulai pukul 03.00 berarti pagi nanti, bukan hari operasi semalam yang sudah
// lewat. Tanggalnya digeser sendiri, dan kembali bila waktunya diubah lagi.
const forMorning = () => {
  const t = t3.value || (AUTO ? '' : t1.value);
  return !!t && nowMin() < DAY_CUT && mn(t.replace(':', '')) >= DAY_CUT;
};
// true: tanggal berubah, dan hasil sudah diperbarui lewat DAYCB.
function dawnDate() {
  const on = forMorning();
  if (on ? VDATE : !GESER) return false;
  setDate(on ? addDays(opDate(), 1) : '', on);
  return true;
}
[t1, t3].forEach((x) => x.addEventListener('input', dawnDate));
// Tiga cara mengisi waktu: 'n' sekarang, 'd' pilih jam berangkat, 'a' tiba sebelum jam tertentu.
function setMode(k) {
  if (k == 'n') {
    AUTO = true;
    syncNow();
    if (VDATE) setDate(''); // "Sekarang" selalu berarti hari ini
  }
  if (k != 'a') t3.value = '';
  else if (!t3.value) t3.value = fmIn(Math.ceil((nowMin() + 2 * SPAN) / 15) * 15);
  document
    .querySelectorAll('#tmk button')
    .forEach((x) => x.classList.toggle('on', x.dataset.k == k));
  $('tmd').hidden = k != 'd';
  $('tma').hidden = k != 'a';
  timeLine();
}
// Isi kartu Waktu dalam satu baris, mis. "Sekarang · Rabu, 6 Januari". Kartunya dilipat selama belum perlu diubah.
function timeLine() {
  const jam = (x) => x.value.replace(':', '.');
  const kapan = !$('tma').hidden
    ? `Tiba sebelum ${jam(t3)}`
    : $('tmd').hidden
      ? 'Sekarang'
      : `${jam(t1)}–${jam(t2)}`;
  const lain =
    DAY == autoDay() ? '' : DAY == 'L' ? ' · Jadwal Akhir Pekan/Libur' : ' · Jadwal Hari Kerja';
  const [kini, nanti] = dayNames();
  // Pukul 00.00–02.59 tanggalnya masih tanggal kemarin, jadi disebut malamnya
  const hari =
    VDATE || nanti == 'Besok'
      ? dateShort(viewDate())
      : `${kini} (jadwal ${dateShort(opDate()).split(', ')[1]})`;
  $('tmr').textContent = `${kapan} · ${hari}${lain}`;
}
[t1, t2, t3].forEach((x) => x.addEventListener('input', timeLine));
$('tmk').onclick = (e) => {
  const x = e.target.closest('button');
  if (!x) return;
  setMode(x.dataset.k);
  if (!dawnDate()) refresh();
};

// Setelah ada pencarian, perubahan jam langsung memperbarui hasil agar kartu tidak basi. Diberi jeda
// supaya tidak mencari di tengah pengetikan. "Sampai Pukul" menunggu sampai selesai diisi karena
// go() bisa memotong nilainya menjadi 1 jam.
let RERUN = 0;
const rerun = (ms) => {
  clearTimeout(RERUN);
  if (LZ && t1.value) RERUN = setTimeout(go, ms);
};
let t2Dirty = false;
t1.addEventListener('input', () => rerun(600));
t3.addEventListener('input', () => rerun(600));
t2.addEventListener('input', () => (t2Dirty = true));
t2.addEventListener('blur', () => {
  if (t2Dirty) rerun(250);
  t2Dirty = false;
});

// Formulir diciutkan menjadi satu baris setelah ada hasil; ketuk baris itu untuk mengubah pencarian.
function foldForm(on) {
  PTA.ubah = false;
  $('vc').classList.toggle('fold', on);
  $('fsr').hidden = !on;
  if (on) $('tmf').open = false; // saat dibuka lagi, hasilnya tetap dekat; waktunya terbaca di satu baris
}
function formLine() {
  timeLine();
  const auto = DAY == autoDay();
  const day = DAY == 'L' ? 'Akhir Pekan/Libur' : 'Hari Kerja';
  const time = t3.value
    ? `Tiba paling lambat pukul ${t3.value.replace(':', '.')}`
    : `${t1.value.replace(':', '.')}–${t2.value.replace(':', '.')}`;
  $('fsm').classList.toggle('warn', !auto);
  $('fsm').classList.toggle('lain', !!VDATE);
  // Tanggal lain disebut lebih dulu; jenis harinya cukup terwakili oleh tanggalnya.
  const besok = VDATE == addDays(opDate(), 1) && dayNames()[1];
  const [kini] = dayNames();
  const tgl = besok
    ? `${besok}, ${dateShort(VDATE).split(', ')[1]}`
    : VDATE
      ? dateShort(VDATE)
      : kini == 'Hari Ini'
        ? `${kini}, ${dateShort(opDate()).split(', ')[1]}`
        : kini;
  const info = !auto
    ? `${time} · Bukan jadwal ${VDATE ? tgl : 'hari ini'}: ${day}`
    : VDATE || !AUTO || t3.value
      ? `${tgl} · ${time}`
      : `${time} · ${day}`;
  $('fsmt').innerHTML = `<b>${esc(N[ca()])} → ${esc(N[cb()])}</b><small>${esc(info)}</small>`;
}
$('fsm').onclick = () => {
  foldForm(false);
  PTA.ubah = true;
  petaAtas();
  A.focus();
};
// Cari, ciutkan formulir bila ada hasil, lalu gulir ke hasilnya.
function submit() {
  if (!LZ && ca() != cb()) histPush(); // Kembali membuka formulirnya lagi
  keHasil();
}
function keHasil() {
  PTA.ubah = false;
  go();
  if ($('o').querySelector('.r')) {
    foldForm(true);
    $('fsm').focus({ preventScroll: true });
    // Pemberitahuan ikut terlihat utuh, tidak terpotong di balik jam iPhone
    ($('nban').firstChild ? $('nban') : $('fsr')).scrollIntoView();
  } else if ($('s').getBoundingClientRect().top > window.innerHeight * 0.6)
    $('s').scrollIntoView({ block: 'center' });
}
$('go').onclick = submit;
function searchNow() {
  setMode('n');
  submit();
}
$('basx').onclick = searchNow;
// Rentang waktu yang dipilih sudah lewat hari ini: tawarkan waktu yang sama besok.
$('basx').insertAdjacentHTML(
  'afterend',
  '<button id="basb" type="button" hidden>Lihat Jadwal Besok</button>',
);
$('basb').onclick = () => {
  pickDate(addDays(opDate(), 1));
  $('fsm').focus({ preventScroll: true });
};

// ===== Rute favorit =====
// Tersimpan di perangkat ini saja. Satu favorit berlaku untuk dua arah (berangkat dan pulang).
let FAV = LS.get('rute', []);
FAV = (Array.isArray(FAV) ? FAV : []).filter((r) => r && isSt(r.a) && isSt(r.b) && r.a != r.b);
const favAt = (a, b) => FAV.findIndex((r) => (r.a == a && r.b == b) || (r.a == b && r.b == a));
// Arah yang biasa dicari pada paruh hari ini (sebelum atau sesudah pukul 12.00), dipelajari dari pencarian di
// perangkat ini. Paginya A ke B berarti sorenya B ke A, sampai pengguna berkali-kali mencari sebaliknya.
const HAB = LS.get('arah', null) || {};
const half = () => +(opMin(nowMin()) >= 720);
const hab = (a, b, h) => HAB[a + '-' + b]?.[h] || 0;
function arah({ a, b }) {
  const h = half();
  const s = (x, y) => hab(x, y, h) + hab(y, x, 1 - h);
  return s(b, a) - s(a, b) > 1 ? { a: b, b: a } : { a, b };
}
let HALF = half();
function favUi() {
  const on = favAt(ca(), cb()) >= 0;
  $('fav').setAttribute('aria-pressed', on);
  $('fav').title = on ? 'Hapus dari rute favorit' : 'Simpan sebagai rute favorit';
  $('favs').hidden = !FAV.length;
  petaAtas();
  $('favl').innerHTML = FAV.map(arah)
    .map(({ a, b }, n) => {
      const [x, y] = [esc(N[a]), esc(N[b])];
      return `<li><button type="button" data-n="${n}"><span>${x} → ${y}</span><small></small></button><button type="button" class="fvr" data-n="${n}" data-r="1" aria-label="Arah sebaliknya: ${y} → ${x}">⇄</button></li>`;
    })
    .join('');
  favNext();
}
// KA berikutnya di tiap rute favorit. Dicari ulang hanya bila KA itu sudah berangkat atau jadwalnya berganti.
const FNX = new Map();
function favNext() {
  if (HALF != half()) {
    HALF = half();
    if (!LZ) {
      const { a, b } = arah({ a: ca(), b: cb() });
      setRoute(a, b);
    }
    return favUi();
  }
  const n = opMin(nowMin());
  $('favl')
    .querySelectorAll('small')
    .forEach((e, k) => {
      const { a, b } = arah(FAV[k]);
      const id = [a, b, DAY, viewDate()].join();
      let z = isToday() ? FNX.get(id) : { x: n, h: '' };
      if (!z || n > z.x) {
        const [u] = upcoming(a, b, n, 1);
        const v = u ? { dep: u.x, arr: u.y } : bestJourney(netOf(a, b), a, b, n, legsFor(a, b));
        const w = v || nextFirst(a, b);
        z = {
          x: v ? v.dep : 1 / 0,
          h: v ? `${fm(v.dep)}–${fm(v.arr)}` : w ? `KA pertama ${w.day}: ${fm(w.dep)}` : '',
          v,
        };
        FNX.set(id, z);
      }
      e.textContent =
        z.h + (z.v ? (z.x > n ? ` · Berangkat ${dm(z.x - n)} lagi` : ' · Berangkat sekarang') : '');
      // Rute yang KA berikutnya sudah tampil di bawah formulir tidak diulang di sini
      e.closest('li').hidden = !$('aw').hidden && favAt(ca(), cb()) == k;
    });
  $('favs').hidden = !$('favl').querySelector('li:not([hidden])');
}
$('fav').onclick = () => {
  const n = favAt(ca(), cb());
  if (n >= 0) FAV.splice(n, 1);
  else FAV.push({ a: ca(), b: cb() });
  LS.set('rute', FAV);
  favUi();
  goyang($('fav').firstElementChild, 'none', 'scale(1.3)', 'none');
};
// Ketuk favorit: langsung cari KA dari sekarang.
$('favl').onclick = (e) => {
  const x = e.target.closest('button');
  if (!x) return;
  const { a, b } = arah(FAV[x.dataset.n]);
  if (x.dataset.r) setRoute(b, a);
  else setRoute(a, b);
  searchNow();
};

// Ikon kecil (garis) yang dipakai di kartu.
const IC = {
  more: '<svg class="si" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
  info: '<svg class="si" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
  clock:
    '<svg class="si" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  cal: '<svg class="si" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  bolt: '<svg class="si" viewBox="0 0 24 24"><path d="M13 3 5 14h6l-1 7 8-11h-6z"/></svg>',
  swap: '<svg class="si" viewBox="0 0 24 24"><path d="M7 7h11l-3-3M17 17H6l3 3"/></svg>',
};
const durTxt = (x, y) => dm(y - x);
const badge = (r) => (r.badge ? `<span class="kb ${r.badge[0]}">${esc(r.badge[1])}</span>` : '');
// Baris pertama kartu: waktu berangkat, lama perjalanan (dan tanda Tersingkat), waktu tiba. Hitung mundur
// tepat di bawah waktu berangkat, sehingga jelas yang dihitung adalah keberangkatan.
const times = (x, y, fast) =>
  `<div class="kj"><b class="kjt"><span class="sr">Berangkat </span>${fm(x)}</b><span class="kjd${fast ? ' fast' : ''}"><span class="sr">, ${durTxt(x, y)}${fast ? ' (tersingkat)' : ''}, </span><small aria-hidden="true">${durTxt(x, y)}${fast ? `<span>${IC.bolt}Tersingkat</span>` : ''}</small></span><b class="kjt"><span class="sr">tiba </span>${fm(y)}</b><span class="cdn cd" data-x="${x}"></span></div>`;
// Baris kedua: keterangan KA atau rantai pindah, lencana, dan panah buka/tutup.
const infoRow = (html, r) =>
  `<div class="ki"><span class="sr">. </span><div class="kix">${html}</div><span class="kbs">${badge(r)}<i class="chv" aria-hidden="true"></i></span></div>`;
// Saran satu baris: keberangkatan lain (o) yang tibanya sama atau lebih cepat.
const tip = (o, arr) =>
  `<div class="hidn">${IC.info}<span>${
    o.arr == arr
      ? `Bisa berangkat pukul <b>${fm(o.dep)}</b>, tiba tetap pukul ${fm(arr)}`
      : `Berangkat pukul <b>${fm(o.dep)}</b>, tiba lebih cepat, yaitu pukul ${fm(o.arr)}`
  }</span></div>`;
// Tunggu lama saat pindah KA: sarankan keberangkatan paling lambat. Sarannya satu tombol di atas semua
// kartu yang tibanya sama, bukan diulang di tiap kartu.
const LONGWAIT = 60;
const lateBtn = (o, arr, last) =>
  `<button type="button" class="hidn sar" data-at="${o.dep}">${IC.info}<span>${
    o.arr == arr
      ? `Cukup berangkat pukul <b>${fm(o.dep)}</b>${last ? ' (KA terakhir)' : ''}, tiba tetap pukul ${fm(arr)}`
      : `Berangkat pukul <b>${fm(o.dep)}</b>${last ? ' (KA terakhir)' : ''}, tiba lebih cepat, yaitu pukul ${fm(o.arr)}`
  }</span><i class="chv" aria-hidden="true"></i></button>`;
// Di bawah hasil: KA terakhir untuk rute ini, supaya yang pulang malam tahu batasnya sejak siang.
function lastRow(a, b, direct1, hi) {
  const z = endOf(a, b, direct1);
  if (!z || z.x <= hi || (GV && (GV == '1') != (z.n == 1))) return '';
  const how = z.n > 1 && direct1.length ? ' (pindah KA)' : '';
  return `<button type="button" class="hidn sar akhir" data-at="${z.x}">${IC.clock}<span>KA terakhir${how} berangkat pukul <b>${fm(z.x)}</b>, tiba pukul ${fm(z.y)}</span><i class="chv" aria-hidden="true"></i></button>`;
}
const listHead =
  '<div class="oh" aria-hidden="true"><span>Berangkat</span><span>Lama</span><span>Tiba</span></div>';

// Posisi KA saat ini menurut jadwal: indeks perhentian terakhir yang dilewati dan pecahan
// jarak ke perhentian berikutnya (untuk penanda kuning di daftar stasiun).
function trainAt(t) {
  const n = opMin(nowMin());
  const s = t.st;
  const timed = s.map((z, k) => [k, z[1]]).filter((x) => x[1] != null);
  if (n < timed[0][1] || n >= timed[timed.length - 1][1]) return null;
  for (let q = 0; q < timed.length - 1; q++) {
    const [k0, m0] = timed[q];
    const [k1, m1] = timed[q + 1];
    if (n >= m0 && n < m1) {
      const f = (n - m0) / (m1 - m0);
      const pos = k0 + (k1 - k0) * f; // posisi di indeks daftar (stasiun Ls ikut dihitung)
      const k = Math.floor(pos);
      return { k, f: pos - k };
    }
  }
  return null;
}

// Daftar perhentian indeks from..to; i = naik, j = turun. next: KA berikutnya bila turun untuk pindah.
function stopList(t, from, to, i, j, next) {
  const s = t.st;
  let h = '';
  // Lipat stasiun di antara naik dan turun, begitu pula stasiun sesudah turun, bila ada 2 atau lebih,
  // agar kartu tidak terlalu panjang. Hanya untuk daftar yang memuat stasiun naik.
  const ns = to >= j && from <= i ? nStops(t, i, j) : 0;
  const fold = ns >= 2 ? ns : 0;
  const rest = from <= i ? s.slice(j + 1, to + 1).filter((z) => z[1] != null).length : 0;
  const tail = rest >= 2;
  for (let n = from; n <= to; n++) {
    const z = s[n];
    if (t.legs && n == t.cut - 1 && n != i && n != j) continue; // stasiun sambungan cukup sekali
    const ls = z[1] == null;
    if (ls && STL[z[0]] && !serves(t.line, z[0])) continue; // dilintasi, bukan stasiun lin ini
    const inn = n >= i && n <= j;
    const jn = t.legs && n == t.cut;
    const cls = [
      inn ? 'in' : n < i ? 'pre' : 'post',
      n == i ? 'e o' : '',
      n == j ? 'e x' : '',
      ls ? 'ls' : '',
    ].join(' ');
    const lineHere = t.legs ? t.legs[n < t.cut ? 0 : 1].line : t.line;
    const em =
      n == i
        ? '<em class="naik">Naik</em>'
        : n == j
          ? '<em class="turun">Turun</em>'
          : ls
            ? '<em class="lsp">Tidak Berhenti</em>'
            : inn && n > i
              ? `<em class="el">+${z[1] - s[i][1]} menit</em>`
              : '';
    // Di stasiun naik tidak perlu keterangan: penumpang sudah memilih KA ini.
    const ic = ls || n == i ? '' : n == j && next ? '' : xferChips(z[0], lineHere, n != j);
    const sub =
      jn && inn ? `<small class="sb">Berganti nomor menjadi KA ${esc(t.legs[1].no)}</small>` : '';
    h += `<li class="${cls}" data-m="${ls ? '' : z[1]}"><b>${ls ? '–' : fm(z[1])}</b><span>${esc(N[z[0]])}${sub}</span>${em}${ic ? `<span class="sb tx hub">${ic}</span>` : ''}</li>`;
    // Setelah stasiun naik: tombol untuk membuka stasiun singgah yang dilipat.
    if (n == i && fold)
      h += `<li class="in more" data-m=""><button type="button">${IC.more}Lihat ${ns} Stasiun Singgah</button></li>`;
    if (n == j && tail)
      h += `<li class="post more" data-m=""><button type="button">${IC.more}${rest} Stasiun Sesudah ${esc(N[z[0]])}</button></li>`;
  }
  // data-p: jam di stasiun sebelum daftar ini, agar KA yang sedang menuju stasiun pertama tetap tampil.
  let p = '';
  for (let q = from - 1; q >= 0 && p === ''; q--) if (s[q][1] != null) p = s[q][1];
  return `<ol class="d${fold ? ' fold' : ''}${tail ? ' ujung' : ''}" style="--lc:${lc(t.line)}" data-p="${p}">${h}</ol>`;
}

const lsWarn = (t, i, j) => {
  const l = t.st
    .slice(i, j + 1)
    .filter((z) => z[1] == null && serves(t.line, z[0]))
    .map((z) => N[z[0]]);
  return l.length ? `<span class="lsw">Tidak berhenti di ${esc(l.join(', '))}</span>` : '';
};
const nStops = (t, i, j) =>
  t.st.slice(i + 1, j).filter((s, n) => s[1] != null && !(t.legs && n + i + 1 == t.cut - 1)).length;
// Tujuan yang tertulis di kereta; KA yang berganti nomor menyebut lanjutannya juga.
const signDst = (t) => (t.legs ? `${dst(t.legs[0])} → ${trainDst(t)}` : trainDst(t));

// Rute satu KA (atau KA lanjutan tanpa pindah kereta) beserta daftar stasiunnya.
function legBody(t, i, j, withPre, next) {
  // Nama stasiun naik dan turun sudah ada di daftar; lama perjalanan KA langsung sudah ada di kartu.
  const ns = nStops(t, i, j);
  // Jumlah stasiun singgah KA langsung ada di tombol pembukanya.
  const ket = !withPre
    ? `${ns ? ns + ' stasiun singgah' : 'Tanpa singgah'} · ${durTxt(t.st[i][1], t.st[j][1])}`
    : viaOf(t, i, j) && `Tujuan KA: ${esc(signDst(t))}`;
  let h = ket ? `<div class="dh">${ket}</div>` : '';
  if (withPre && i > 0) {
    // Selalu dilipat supaya stasiun naik langsung terlihat. Judul netral; selama KA belum melewati stasiun naik, ui/trainpos.js menggantinya dengan status KA.
    const from = N[t.st.find((z) => z[1] != null)[0]];
    const naik = esc(N[t.st[i][0]]);
    h += `<details class="pre"><summary><span class="pt" data-sr="Stasiun sebelum ${naik}">Stasiun sebelum ${naik}<small> · dari ${esc(from)}</small></span></summary>${stopList(t, 0, i - 1, i, j)}</details>`;
  }
  h += stopList(t, i, withPre ? t.st.length - 1 : j, i, j, next);
  return h;
}

// KA yang memutar tetapi menjadi satu-satunya pilihan pada larut malam (lihat lastResort).
const altNote = (z) =>
  z.alt || z.air
    ? `<span class="lsw">${z.air ? 'Memakai tiket KA Bandara' : 'Memutar lewat ' + z.alt}</span>`
    : '';

// Bila jalurnya perlu dibedakan, "via ..." menggantikan tujuan KA; tujuannya pindah ke dalam kartu.
function directInfo({ t, i, j }) {
  const via = viaOf(t, i, j);
  const no = t.legs ? t.legs.map((x) => x.no).join(' → ') : t.no;
  return `${legLines(t)
    .map((k) => ico(k, 'sm'))
    .join(
      '',
    )}<span><b>KA ${esc(no)}</b>${via || `${t.legs ? ' · arah' : '<span class="sr"> tujuan</span> →'} ${esc(signDst(t))}`}</span>`;
}
function directCard(z) {
  const t = z.t;
  return `<details class="r${z.dom ? ' hid' : ''}" style="--lc:${lc(t.line)}" data-no="${esc(t.no)}" data-k="${SHOWN.push([z]) - 1}"><summary>${times(z.x, z.y, z.fast)}${infoRow(directInfo(z), z)}${z.dom ? tip(z.dom, z.y) : ''}${lsWarn(t, z.i, z.j)}${altNote(z)}</summary>
${tags(t)}${legBody(t, z.i, z.j, true)}</details>`;
}

function journeyCard(j) {
  const w = waits(j);
  let body = '';
  j.legs.forEach((l, n) => {
    if (n)
      body += `<div class="tz xf">${IC.swap}<span>Pindah KA di <b>${esc(N[l.t.st[l.i][0]])}</b> · Tunggu ${dm(w[n - 1])}</span></div>`;
    body += `<div class="leg"><div class="lgh">${ico(l.t.line, 'sm')}<b>KA ${esc(l.t.no)}</b><span>${esc(LINES[l.t.line].name)} · tujuan ${esc(signDst(l.t))}</span></div>${tags(l.t)}${lsWarn(l.t, l.i, l.j)}${legBody(l.t, l.i, l.j, false, j.legs[n + 1]?.t)}</div>`;
  });
  return `<details class="r j${j.dom ? ' hid' : ''}" style="--lc:${lc(j.legs[0].t.line)}" data-k="${SHOWN.push(j.legs) - 1}"><summary>${times(j.dep, j.arr, j.fast)}${infoRow(journeyInfo(j), j)}${j.dom && !j.late ? tip(j.dom, j.arr) : ''}${altNote(j)}</summary>${body}</details>`;
}
// Rantai: ikon lin, lalu stasiun tempat pindah ke lin berikutnya.
function journeyInfo(j) {
  const w = waits(j);
  const chain = j.legs
    .map((l, n) => {
      const nx = j.legs[n + 1];
      return `<span>${ico(l.t.line, 'sm')}${viaOf(l.t, l.i, l.j)}${nx ? `<b>${esc(N[nx.t.st[nx.i][0]])}</b><i class="ar">›</i>` : ''}</span>`;
    })
    .join('');
  return `<span class="kch">${chain}</span><span class="kwt"><span class="sr">${j.legs.length - 1} kali pindah, </span>${IC.clock}${w.length > 1 ? 'Total tunggu' : 'Tunggu'} ${dm(w.reduce((s, x) => s + x, 0))}</span>`;
}

// ===== KA berikutnya di layar awal =====
// Sebelum tombol Lihat Jadwal ditekan, beberapa KA berikutnya untuk rute yang tertera sudah tampil.
$('form').insertAdjacentHTML('beforeend', '<div id="aw" hidden></div>');
function upcoming(a, b, n, max = 3) {
  const all = markSlower(directOf(a, b, TK, TCK));
  const net = netOf(a, b);
  const air = all.some((z) => !useful(a, b)(z.t));
  // Pilihan terakhir (lateOf) hanya ada larut malam; pada jam lain tidak perlu dihitung.
  const late = n < 21 * 60 ? [] : lateOf(a, b, all);
  const inn = (m) => m >= n && m <= n + SPAN;
  const R = all.filter((z) => inn(z.x) && !z.dom).map((z) => ({ ...z, air }));
  const js = [
    ...(!R.length || air || detour(a, b).size
      ? journeys(net, a, b, n, n + SPAN, legsFor(a, b))
      : []),
    ...late.filter((j) => inn(j.dep)),
  ];
  for (const j of js)
    if (j.legs.length > 1) R.push({ x: j.dep, y: j.arr, jn: j });
    else if (!all.some((z) => z.x == j.dep)) R.push({ ...j.legs[0], x: j.dep, y: j.arr });
  R.sort((p, q) => p.x - q.x || p.y - q.y);
  const z = R[R.length - 1];
  if (z && z.x >= endOf(a, b, all).x && !late.some((j) => j.dep > z.x))
    z.badge = ['lo', 'KA Terakhir'];
  return R.slice(0, max);
}
let AWR = []; // KA Berikutnya, yang teratas lebih dulu
// Rute pada kartu hasil nomor k, atau pada kartu teratas KA Berikutnya
const awTop = (k, z = AWR[0]) => (k ? SHOWN[k] : z && (z.jn?.legs || [z]));
const ringkasRow = (x, y) =>
  `<div class="rkj"><b><span class="kjt"><span class="sr">Berangkat </span>${fm(x)}</span><span class="sr">, ${durTxt(x, y)}, </span><span aria-hidden="true">–</span><span class="kjt"><span class="sr">tiba </span>${fm(y)}</span></b><span class="cdn cd" data-x="${x}"></span></div>`;
// Satu baris kabar, hanya bila perlu: malam hari KA terakhir, atau sejak siang jadwal besok yang berbeda.
function kabar(a, b, R) {
  const n = opMin(nowMin());
  const akhir = n < 20 * 60 ? '' : lastRow(a, b, directOf(a, b, TK, TCK), R[R.length - 1].x);
  if (akhir || !DAYAUTO || n < 720 || n >= 1440) return akhir;
  const besok = addDays(opDate(), 1);
  if (typeOf(besok) == DAY) return '';
  const why = reasonOf(besok);
  return `<div class="hidn">${IC.cal}<span>Besok <b>${esc(why || 'hari kerja')}</b>, jadwalnya berbeda.</span></div>`;
}
let SEPI = {}; // isi layar awal saat tidak ada KA dalam 1 jam
function awUi() {
  petaAtas();
  const [a, b] = [ca(), cb()];
  const on = !LZ && a && b && a != b && isToday() && $('tmd').hidden && $('tma').hidden;
  const R = on ? upcoming(a, b, opMin(nowMin())) : [];
  $('aw').hidden = !on;
  AWR = R;
  if (!LZ) $('s').textContent = on ? '' : 'Pilih stasiun asal dan tujuan, lalu tekan Lihat Jadwal.';
  const info = (z) => infoRow(z.jn ? journeyInfo(z.jn) : directInfo(z), z) + altNote(z);
  // KA terdekat menjadi kartu utama; sesudahnya cukup baris ringkas.
  const [z0, ...lain] = R;
  let h = z0
    ? `<button type="button" class="r uta">${times(z0.x, z0.y)}${info(z0)}</button>` +
      (lain.length
        ? `<div class="rks">${lain.map((z) => `<button type="button" class="r">${ringkasRow(z.x, z.y)}${info(z)}</button>`).join('')}</div>`
        : '') +
      kabar(a, b, R)
    : '';
  if (on && !h) {
    const n = opMin(nowMin());
    // awUi dipanggil tiap 20 detik, sedangkan jawabannya tetap sama selama jam ini.
    const key = [a, b, DAY, viewDate(), Math.floor(n / 60)].join();
    if (key != SEPI.key) {
      const late = n < 21 * 60 ? [] : lateOf(a, b, directOf(a, b, TK, TCK));
      const { text, act } = nextInfo(a, b, late, n + SPAN);
      SEPI = {
        key,
        h: `<p>Tidak ada KA dalam 1 jam ke depan.${text}</p><div class="nila">${act}</div>`,
      };
    }
    h = SEPI.h;
  }
  if ($('aw')._h !== h)
    $('aw').innerHTML =
      ($('aw')._h = h) &&
      `<h2>KA Berikutnya${favAt(a, b) < 0 ? '' : ' <small>★ Rute Favorit</small>'}</h2>${h}`;
  tick();
}
$('aw').onclick = (e) => {
  const x = e.target.closest('button');
  if (!x) return;
  if (x.dataset.at) return jumpTo(x);
  // KA yang diketuk langsung terbuka di hasilnya
  const nos = (l) => l.map((z) => z.t.no).join();
  const no = nos(awTop('', AWR[[...$('aw').querySelectorAll('.r')].indexOf(x)]));
  submit();
  const d = [...$('o').querySelectorAll('.r')].find((q) => nos(SHOWN[q.dataset.k]) == no);
  if (!d) return;
  d.open = true;
  const s = d.firstElementChild;
  s.focus({ preventScroll: true });
  if (s.getBoundingClientRect().bottom > window.innerHeight / 2) d.scrollIntoView();
};

// Ikon petir (waktu tempuh paling singkat) bila durasi berbeda-beda.
function markFastest(R, dep, arr) {
  if (R.length < 2) return;
  const d = R.map((r) => arr(r) - dep(r));
  const md = Math.min(...d);
  if (d.some((x) => x > md) && d.filter((x) => x == md).length <= 2)
    R.forEach((r, n) => (r.fast = d[n] == md));
}

// Rute (r) dan waktunya (w) disimpan di entri riwayat, bukan di alamat: alamat tetap bersih, dan muat ulang tetap
// menampilkan hasil yang sama. w kosong berarti "Sekarang". Entri tanpa r adalah formulir sebelum mencari.
const cleanUrl = () => location.pathname + location.search;
const rencana = () =>
  LZ && {
    r: [ca(), cb()],
    w:
      AUTO && !t3.value && !VDATE && DAYAUTO
        ? 0
        : [
            t3.value ? 'a' : AUTO ? 'n' : 'd',
            t1.value,
            t2.value,
            t3.value,
            viewDate(),
            DAYAUTO ? '' : DAY,
          ],
  };
function saveRoute() {
  try {
    history.replaceState({ v: VIEW, ...history.state, ...rencana() }, '', cleanUrl());
  } catch (e) {
    /* bingkai tertentu menolak perubahan alamat; pencarian tetap jalan */
  }
}

// Menampilkan lagi hasil dari entri riwayat. Rencana untuk tanggal yang sudah lewat diganti "Sekarang".
function pulihkan({ r, w }) {
  setRoute(...r);
  setMode('n');
  if (w && w[4] >= opDate()) {
    setMode(w[0]);
    if (w[0] == 'd') {
      AUTO = false;
      [t1.value, t2.value] = [w[1], w[2]];
    }
    t3.value = w[3];
    setDate(w[4]);
    if (w[5]) setDay(w[5]);
  }
  go();
  foldForm(!!$('o').querySelector('.r'));
}
// Kembali dari hasil: formulirnya terbuka lagi dengan isian terakhir.
function tutupHasil() {
  clearTimeout(RERUN);
  LZ = null;
  SHOWN = [];
  $('o').innerHTML = $('w').textContent = '';
  $('s').className = 'n';
  $('g').hidden = true;
  setGv('');
  foldForm(false);
  mapRoute();
  awUi();
  favUi();
  $('go').focus({ preventScroll: true });
  scroller().scrollTo(0, 0);
}

function go() {
  clearTimeout(RERUN);
  // Waktu yang dikosongkan (tombol Hapus di pemilih waktu Android) diisi lagi, bukan dibaca pukul 00.00.
  if (!$('tma').hidden) setMode('a');
  else if (AUTO || !t1.value) syncNow();
  else if (!t2.value) plus2();
  if (dawnDate() && LZ) return;
  const a = ca(),
    b = cb(),
    S = $('s'),
    o = $('o');
  S.className = 'n';
  $('w').textContent = '';
  if (a == b) {
    S.textContent = 'Pilih stasiun asal dan tujuan yang berbeda.';
    o.innerHTML = '';
    return;
  }
  const AR = !!t3.value;
  const T3 = AR ? opMin(mn(t3.value.replace(':', ''))) : 0;
  let [lo, hi] = windowMin();
  let clip = false;
  if (!AR && hi - lo > SPAN) {
    hi = lo + SPAN;
    t2.value = fmIn(hi);
    clip = true;
  }
  LZ = true;
  SHOWN = [];
  $('aw').hidden = true;
  $('aw').innerHTML = $('aw')._h = ''; // tidak ikut dihitung di tick()
  saveRoute();
  LS.set('last', { a, b });
  formLine();
  favUi();
  const net = netOf(a, b);
  const far = legsFor(a, b);
  const all = markSlower(directOf(a, b, TK, TCK));
  // Satu-satunya KA langsung adalah KA Bandara yang tiketnya berbeda: rute KRL tetap ikut ditampilkan.
  const air = all.some((z) => !useful(a, b)(z.t));
  // Pilihan terakhir larut malam; dicari di siang hari, KA ini tidak disebut.
  const alt = detour(a, b).has('MRI') ? N.MRI : N.PSE;
  const akhir = AR ? '' : lastRow(a, b, all, hi);
  const LT = lateOf(a, b, all)
    .filter((j) => j.after <= (AR ? T3 : hi))
    .map((j, n, l) => ({ ...j, alt: alt + (n == l.length - 1 ? ': pilihan terakhir' : '') }));
  for (const j of LT)
    if (j.legs.length == 1) all.push({ ...j.legs[0], x: j.dep, y: j.arr, alt: j.alt });
  // Rute pindah KA dalam rentang m-n, termasuk pilihan terakhir.
  const jr = (m, n, opt) => [
    ...journeys(net, a, b, m, n, opt),
    ...LT.filter((j) => j.legs.length > 1 && j.dep >= m && j.dep <= n),
  ];
  const direct1 = all.filter((z) => (AR ? z.y <= T3 && z.y >= T3 - SPAN : z.x >= lo && z.x <= hi));
  const semua = AR
    ? jr(T3 - 600, T3, far).filter((x) => x.arr <= T3)
    : jr(lo, hi, { keepDominated: true, ...far });
  const pindah = semua.filter((x) => x.legs.length > 1);
  // Saringan hanya muncul bila pada waktu ini memang ada KA langsung dan juga rute dengan pindah KA.
  $('g').hidden = !(direct1.length && pindah.length);
  if ($('g').hidden) setGv('');
  let R = GV == '2' ? [] : direct1;
  if (AR) R.sort((p, q) => q.y - p.y);
  // KA yang memutar lewat cabang lain (lihat detour) tidak ditawarkan; gantinya rute pindah KA yang tiba lebih cepat
  // daripada menunggu KA langsung berikutnya (mis. dari Cikarang, pindah di Bekasi).
  if (GV == '' && R.length && (air || detour(a, b).size)) {
    const X = jr(AR ? T3 - 240 : lo, AR ? T3 : hi, far)
      .filter((j) => j.legs.length > 1 && (!AR || (j.arr <= T3 && j.arr >= T3 - SPAN)))
      .map((j) => ({ x: j.dep, y: j.arr, jn: j }));
    R = [...R, ...X].sort((p, q) => (AR ? q.y - p.y : p.x - q.x || p.y - q.y));
  }
  let J = [];
  if (GV == '2' || (GV == '' && !R.length)) {
    J = GV == '2' ? pindah : semua;
    J = AR ? J.slice(-5).reverse() : J.slice(0, 10);
    if (!AR)
      for (const j of J)
        if (waits(j).some((w) => w >= LONGWAIT)) {
          // Perjalanan yang tibanya sama punya keberangkatan paling lambat yang sama.
          const same = J.find((x) => x.late && x.arr == j.arr && x.legs.length == j.legs.length);
          const o = same ? same.late : latest(net, a, b, j, far);
          if (o && o.dep >= j.dep + 15) j.late = o;
        }
  }
  if (R.length) {
    if (AR) R[0].badge = ['am', 'Paling dekat ' + fm(T3)];
    markFastest(
      R,
      (r) => r.x,
      (r) => r.y,
    );
    if (air) R.forEach((r) => (r.air = !r.jn));
    const f = all[0],
      l = all[all.length - 1];
    R.forEach((r) => {
      if (r.badge || (air && !GV)) return;
      if (r === f) r.badge = ['', 'KA Pertama'];
      if (r === l && !LT.some((j) => j.dep > l.x))
        r.badge = ['lo', endOf(a, b, all).x > l.x ? 'Langsung Terakhir' : 'KA Terakhir'];
    });
    S.textContent = AR
      ? `${R.length} jadwal, dari yang tibanya paling dekat`
      : `${R.length} jadwal`;
    o.innerHTML =
      listHead +
      R.map((r) =>
        r.jn ? journeyCard({ ...r.jn, badge: r.badge, fast: r.fast }) : directCard(r),
      ).join('') +
      akhir;
    lsNote(a, b, lo, hi, AR);
  } else if (J.length) {
    if (AR) J[0].badge = ['am', 'Paling dekat ' + fm(T3)];
    markFastest(
      J.filter((x) => !x.dom && !x.late),
      (x) => x.dep,
      (x) => x.arr,
    );
    const nd = !AR && all.find((z) => z.x > hi);
    S.textContent =
      GV == '2'
        ? `${J.length} rute dengan pindah KA`
        : all.length
          ? `Tidak ada KA langsung pada waktu ini${nd ? `; berikutnya pukul ${fm(nd.x)}` : ''}. Pilihan dengan pindah KA:`
          : 'Tidak ada KA langsung. Pilihan dengan pindah KA:';
    // Saran berangkat paling lambat bisa jadi KA terakhir juga: cukup disebut sekali.
    const isEnd = (z) => z.dep == endOf(a, b, all)?.x;
    let last = '';
    const cards = J.map((x) => {
      if (x.legs.length == 1) return directCard({ ...x, ...x.legs[0], x: x.dep, y: x.arr });
      const sar = x.late ? lateBtn(x.late, x.arr, isEnd(x.late)) : '';
      const h = (sar == last ? '' : sar) + journeyCard(x);
      last = sar;
      return h;
    });
    o.innerHTML = listHead + cards.join('') + (J.some((x) => x.late && isEnd(x.late)) ? '' : akhir);
  } else {
    const { text, act } = AR
      ? {
          act: '<button type="button" class="ghost" data-noar>Cari Tanpa Batas Waktu Tiba</button>',
        }
      : nextInfo(a, b, LT, hi);
    S.textContent = AR
      ? `Tidak ada perjalanan yang tiba sebelum pukul ${fm(T3)}.`
      : 'Tidak ada jadwal pada rentang waktu ini.' + text;
    S.className = 'n nil';
    o.innerHTML = act && `<div class="nila">${act}</div>`;
  }
  mapRoute(SHOWN[0]); // perjalanan pada kartu pertama ditonjolkan di peta
  if (clip)
    S.textContent += ` (Rentang waktu paling lama 1 jam sehingga dicari sampai pukul ${fm(hi)}.)`;
  tick();
}

// Tombol yang mencari ulang mulai jam m. Yang biru penuh hanya Lihat Jadwal.
const atBtn = (label, m, date = '') =>
  `<button type="button" class="ghost" data-at="${m}" data-date="${date}">${label} ${fm(m)}</button>`;
// Semua keberangkatan sehari untuk rute ini.
const departuresOf = (a, b, net) => journeys(net, a, b, 0, 1440 + DAY_CUT, legsFor(a, b));
// Sesudah KA terakhir: KA pertama pada hari operasi berikutnya. Bila jenis hari dipilih sendiri, jadwal
// yang sama dipakai karena tanggalnya tidak diketahui.
function nextFirst(a, b) {
  const date = DAY == autoDay() ? addDays(viewDate(), 1) : '';
  const d = date ? typeOf(date) : DAY;
  const ts = [...forDay(T, d, date), ...forDay(TC, d, date)].filter(useful(a, b));
  const [x] = departuresOf(a, b, network(ts, detour(a, b)));
  return x ? { dep: x.dep, date, day: date ? dateShort(date) : 'pada jenis hari ini' } : null;
}
// Tidak ada KA sampai menit hi: kalimat dan tombol menuju KA berikutnya, atau KA pertama hari berikutnya
// bila sudah habis. Tombol KA terakhir hanya ada selama KA itu belum berangkat.
function nextInfo(a, b, late, hi) {
  const deps = [...departuresOf(a, b, netOf(a, b)), ...late];
  if (!deps.length) return { text: '', act: '' };
  const nx = deps.find((x) => x.dep > hi);
  if (nx)
    return {
      text: ` Perjalanan berikutnya berangkat pukul ${fm(nx.dep)} (tiba pukul ${fm(nx.arr)}).`,
      act: atBtn('Lihat KA Berikutnya', nx.dep),
    };
  const last = deps[deps.length - 1].dep;
  const gone = isToday() && last < opMin(nowMin());
  const ed = nextFirst(a, b);
  return {
    text:
      ` KA terakhir ${gone ? 'sudah ' : ''}berangkat pukul ${fm(last)}.` +
      (ed ? ` KA pertama ${ed.day} berangkat pukul ${fm(ed.dep)}.` : ''),
    act:
      (ed ? atBtn('Lihat KA Pertama', ed.dep, ed.date) : '') +
      (gone ? '' : atBtn('KA Terakhir', last)),
  };
}

// Peringatan KA yang melintas tanpa berhenti di stasiun asal/tujuan.
function lsNote(a, b, lo, hi, AR) {
  if (AR) return;
  const ls = new Set();
  let n = 0;
  TK.forEach((t) => {
    if (!serves(t.line, a) || !serves(t.line, b)) return;
    const i = t.st.findIndex((z) => z[0] == a);
    const j = t.st.findIndex((z, k) => k > i && z[0] == b);
    if (i < 0 || j < 0) return;
    const p = t.st[i],
      q = t.st[j];
    if (p[1] != null && q[1] != null) return;
    const m = p[1] != null ? p[1] : q[1];
    if (m != null && m >= lo && m <= hi + 60) {
      n++;
      if (p[1] == null) ls.add(N[a]);
      if (q[1] == null) ls.add(N[b]);
    }
  });
  if (n)
    $('w').textContent =
      `Ada ${n} KA yang melintas tanpa berhenti di ${[...ls].join(' atau ')} dan tidak ditampilkan.`;
}

// ===== Hitung mundur =====
function tick() {
  favNext();
  const n = opMin(nowMin());
  const today = isToday(); // hitung mundur hanya masuk akal untuk jadwal hari ini
  let left = 0;
  const dekat = new Set(); // daftar yang KA terdekatnya sudah ditandai
  document.querySelectorAll('#o .cd, #aw .cd').forEach((e) => {
    const w = +e.dataset.x - n,
      r = e.closest('details');
    const gone = today && w < 0;
    let t = '';
    if (!today) t = '';
    else if (w > 0 && w <= SPAN) t = `Berangkat ${dm(w)} lagi`;
    else if (w == 0) t = 'Berangkat sekarang';
    else if (gone) t = 'Sudah berangkat';
    e.innerHTML = t ? `<span class="sr">. </span>${t}` : '';
    // Hanya KA teratas yang masih bisa dinaiki yang ditonjolkan, supaya mata langsung ke sana
    const list = e.closest('#o, #aw');
    const on = !!t && !gone && !dekat.has(list) && !e.closest('.r.hid');
    if (on) dekat.add(list);
    e.classList.toggle('on', on);
    if (r) r.classList.toggle('gone', gone);
    if (gone) left++;
  });
  // Hasil mulai basi: tawarkan pencarian baru, tanpa mengubah daftar yang mungkin sedang dibaca.
  const all = document.querySelectorAll('#o .cd').length;
  $('bas').hidden = !(left >= 3 || (left && left == all));
  $('basb').hidden = AUTO || left < all || nowMin() < DAY_CUT;
  $('bast').textContent =
    left == all
      ? 'Semua KA di daftar ini sudah berangkat.'
      : `Ada ${left} KA di daftar ini yang sudah berangkat.`;
}
setInterval(tick, 20000);
// Aplikasi dilihat lagi setelah ditinggal: hasil "mulai sekarang" dicari ulang, kecuali ada kartu yang
// sedang dibuka (mungkin dipakai memantau perjalanan).
function refreshStale() {
  if (!LZ) {
    if (AUTO && ![t1, t2].includes(document.activeElement)) syncNow();
    awUi();
  } else if (
    AUTO &&
    !t3.value &&
    $('o').querySelector('.gone') &&
    !$('o').querySelector('.r[open]')
  )
    go();
  else tick();
}

// Tombol di hasil: cari mulai waktu tertentu (data-at, data-date), atau tanpa batas waktu tiba.
function jumpTo(x) {
  if (x.dataset.at) {
    if (x.dataset.date) setDate(x.dataset.date);
    GESER = false; // tanggalnya kini pilihan pengguna: KA lewat tengah malam tetap pada tanggal itu
    setMode('d');
    AUTO = false;
    t1.value = fmIn(+x.dataset.at);
    plus2();
  } else setMode(AUTO ? 'n' : 'd');
  submit();
}
// Buka stasiun singgah yang dilipat.
$('o').addEventListener('click', (e) => {
  const x = e.target.closest('.nila button, .sar');
  if (x) return jumpTo(x);
  const m = e.target.closest('li.more button');
  if (!m) return;
  if (m.closest('.post')) {
    m.closest('ol').classList.remove('ujung');
    m.closest('li').remove();
    trainPos();
  } else unfold(m.closest('ol'));
});
