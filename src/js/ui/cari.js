// ===== Cari Jadwal: formulir asal, tujuan, dan waktu =====
// Sisanya di favorit.js, kartu.js, berikutnya.js (sebelum mencari), dan hasil.js (sesudahnya).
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
  // Kedua nama bertukar tempat
  const [p, q] = [A, B].map((e) => e.querySelector('b'));
  const jarak = q.getBoundingClientRect().left - p.getBoundingClientRect().left;
  goyang(p, `translateX(${jarak}px)`, 'none');
  goyang(q, `translateX(${-jarak}px)`, 'none');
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
// Cari, ciutkan formulir bila ada hasil, lalu gulir ke hasilnya. Dengan tombol Lihat Jadwal (e), hasilnya bergerak masuk;
// tidak bila kartu KA Berikutnya yang diketuk, karena letak kartunya langsung diukur.
function submit(e) {
  if (!LZ && ca() != cb()) histPush(); // Kembali membuka formulirnya lagi
  keHasil(e);
}
function keHasil(e) {
  PTA.ubah = false;
  const utama = e && $('aw').querySelector('.uta')?.getBoundingClientRect().top;
  go();
  if ($('o').querySelector('.r')) {
    foldForm(true);
    $('fsm').focus({ preventScroll: true });
    // Pemberitahuan ikut terlihat utuh, tidak terpotong di balik jam iPhone
    ($('nban').firstChild ? $('nban') : $('fsr')).scrollIntoView();
    // Kartu utama berpindah dari layar awal ke tempatnya di hasil; kartu lain menyusul satu per satu.
    if (utama && !CALM.matches)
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
