// ===== Pemuat berkas kedua: Mode Perjalanan, halaman pertama yang hidup, Daftar Lin, Jadwal Seharian, dan kartu pemberitahuan =====
// Kode dan gayanya (ui/perjalanan.js, ui/hidup.js, ui/peta-hidup.js, ui/catatan.js, ui/lintas.js, ui/seharian.js, ui/noticecard.js, ui/kabar.js, dan css-nya) berkas terpisah, diunduh sesudah aplikasi
// tersusun, supaya kunjungan pertama tetap ringan.
const BARU = '2027-01-03'; // ganti saat isi Hal Baru di ui/hidup.js diperbarui
let SHOWN = []; // rute tiap kartu hasil (data-k)
let JLN = null;
let SIAP = null; // isi berkas kedua sesudah terunduh
function jalan() {
  JLN ||= Promise.all([
    loadTag('script', { src: '{{JALAN_JS}}' }),
    loadTag('link', { rel: 'stylesheet', href: '{{JALAN_CSS}}' }),
  ]).then(
    () =>
      // Nama-nama fungsi aplikasi yang dipinjam, diisi scripts/build.js dari daftar TRIP_NAMES.
      (SIAP = window.modePerjalanan(...PINJAMAN)),
  );
  // Gagal diunduh: kartu tetap lengkap tanpa tambahannya, dan dicoba lagi saat kartu dibuka.
  return JLN.catch(() => (JLN = null));
}
// Daftar Lin digambar berkas kedua. Bila berkasnya gagal diunduh, dicoba lagi saat menunya dibuka lagi.
async function lintas() {
  if (!SIAP) {
    $('lns').innerHTML = tunggu('Memuat daftar lin…');
    await jalan();
  }
  if (SIAP) SIAP.lintas(DAY);
  else
    $('lns').innerHTML =
      '<p class="n">Daftar lin tidak bisa dimuat. Periksa koneksi internet, lalu buka lagi menu ini.</p>';
}
WILCB.push(() => $('vl').hidden || lintas());
$('o').addEventListener(
  'toggle',
  (e) => {
    const d = e.target;
    if (d.open && d.dataset.k) jalan().then((x) => x && x(d, SHOWN[d.dataset.k]));
  },
  true,
);
