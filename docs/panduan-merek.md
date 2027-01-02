# Panduan Merek: Teman Komuter

## Nama dan janji

- Nama: **Teman Komuter**, juga di bawah ikon ponsel (keputusan pemilik, 30 Desember 2026; sebelumnya "Jadwal Commuter Line").
- Tagline: **Teman perjalanan Anda** (ditegaskan pemilik, 2 Januari 2027). Tampil di bawah nama pada kepala aplikasi, kecuali di ponsel mendatar.
- Deskripsi (sama di `index.html` dan `manifest.webmanifest`): "Teman perjalanan Anda: jadwal Commuter Line sembilan belas lin di Jabodetabek, Yogyakarta, dan Jawa Timur menurut Gapeka 2026, rute dengan pindah KA, panduan hingga tiba, papan tiap stasiun, dan peta posisi KA. Aplikasi tidak resmi."
- Keterangan wajib di Bantuan dan pratinjau tautan: "Aplikasi tidak resmi, tidak berafiliasi dengan KAI Commuter."
- Jangan memakai logo KAI atau KAI Commuter. "Commuter Line" hanya ditulis untuk nama layanan, bukan
  nama aplikasi. Keterangan "Aplikasi tidak resmi" wajib tetap terlihat.

## Gaya bahasa

Jelas, jujur, tenang, hemat kata. Sapa pengguna dengan "Anda".

| Pakai                    | Jangan                          |
| ------------------------ | ------------------------------- |
| lin (Lin Bogor)          | lintas, line, jalur Bogor       |
| KA (satu perjalanan)     | kereta, KRL untuk satu nomor KA |
| pindah KA                | transit, oper                   |
| ketuk                    | klik, tap, tekan                |
| pukul 07.14              | jam 07:14                       |
| Perkiraan menurut jadwal | posisi langsung, real-time      |
| KA tambahan              | kereta tambahan, KLB            |
| Akhir Pekan/Libur        | Sabtu, Minggu, dan Libur        |
| koneksi internet         | sambungan internet              |
| sesudah, agar            | setelah, supaya                 |

Bila data berupa perkiraan, katakan.

### Penulisan

Ejaan mengikuti [EYD V](https://ejaan.kemendikdasmen.go.id/eyd/) dan kosakata mengikuti KBBI. EYD mengatur huruf kapital
pada judul karya, bukan pada tombol atau kartu, jadi aturan di bawah ini pilihan gaya aplikasi: **nama ditulis dengan huruf
kapital di tiap kata; keadaan, keterangan, dan kalimat hanya di awal.**

| Jenis teks                                    | Aturan                                             | Benar                   | Salah                   |
| --------------------------------------------- | -------------------------------------------------- | ----------------------- | ----------------------- |
| Judul, tombol, tab, label isian, nama lipatan | Kapital di tiap kata, kecuali kata tugas           | Cari Jadwal dari Sini   | Cari jadwal Dari Sini   |
| Nama pada bilah kartu, lencana, istilah menu  | Sama seperti judul                                 | KA Pertama              | KA pertama              |
| Keadaan dan hitung mundur, juga pada bilah    | Kapital di awal, tanpa titik                       | Segera berangkat        | Segera Berangkat        |
| Keterangan dan pesan                          | Kapital di awal; titik hanya untuk kalimat lengkap | Tidak ada perjalanan    | Tidak Ada Perjalanan    |
| Pertanyaan, termasuk pada tombol              | Kapital di awal, diakhiri tanda tanya              | Terlewat atau salah KA? | Terlewat atau Salah KA? |
| Label untuk pembaca layar                     | Seperti keterangan                                 | Tukar asal dan tujuan   | Tukar Asal Dan Tujuan   |

- Kata tugas: di, ke, dari, dan, atau, yang, untuk, pada, dengan, per, sampai. Huruf kecil kecuali di awal.
- Nama menu tetap berhuruf kapital di dalam kalimat: "lalu ketuk Mulai Perjalanan".
- Dua kalimat dipisahkan titik, bukan koma: "Besok akhir pekan. Jadwal rute ini sama."
- Waktu memakai titik (07.14), rentang memakai "–" tanpa spasi (17.00–18.00).
- Sengaja berbeda dari EYD: bilangan pada teks sekilas tetap angka ("8 stasiun lagi") karena lebih cepat dibaca.
- Sudah benar, jangan diubah: antar-KA, antarstasiun, KA-nya, Idulfitri, Iduladha, Isra Mikraj, tanpa sinyal pun. "Kereta"
  dipakai untuk bendanya ("Tetap di Kereta"). "Tambah ke Layar Utama" (iPhone) dan "Tambahkan ke layar utama" (Android)
  mengikuti tulisan di ponsel.

Istilah terlarang serta huruf kapital judul, tombol, dan lencana dijaga `tests/tulisan.test.js`.

## Warna

Kode warna hanya ditulis di `:root` dalam `src/css/base.css`. Di tempat lain pakai tokennya; tes menolak kode warna
langsung, token mati, dan pasangan warna yang kontrasnya kurang.

| Token             | Warna                 | Dipakai untuk                                                      |
| ----------------- | --------------------- | ------------------------------------------------------------------ |
| `--pri`           | `#0c6fd6`             | Tombol utama, tingkat Info                                         |
| `--hl`            | `#0b5cc2`             | Teks tautan, teks pilihan aktif                                    |
| `--pilih`         | campuran `--pri` 14%  | Latar pilihan aktif: menu, tab, dan filter                         |
| `--bg` / `--card` | `#eef6fb` / `#ffffff` | Latar halaman / kartu                                              |
| `--soft`          | `#e9f4fb`             | Latar tenang di dalam kartu                                        |
| `--tx` / `--mu`   | `#0a2340` / `#44617c` | Teks / teks sekunder                                               |
| `--on`            | `#ffffff`             | Teks di atas warna penuh                                           |
| `--ok`            | `#0b7a4c`             | Berangkat, tersingkat, tiba                                        |
| `--warn`          | `#9c4f00`             | Tingkat Penting, KA terakhir, tidak berhenti                       |
| `--bad`           | `#d23434`             | Tingkat Gangguan, kesalahan, hapus                                 |
| `--yel`           | `#ffb800`             | Posisi KA, bintang, angka baru; teks di atasnya selalu `--tx`      |
| `--yel-m`         | `#ffe38f`             | Awal gradasi baris pengumuman (ke `--yel`); teks di atasnya `--tx` |
| `--ungu`          | `#6a4cc7`             | Lencana "Paling dekat" dengan jam tiba                             |
| `--ac`            | `#14b4c8`             | Campuran tipis untuk latar sambutan dan saran; bukan untuk teks    |
| `--okbg`          | campuran `--ok` 10%   | Latar KA berikutnya                                                |
| `--warnbg`        | campuran `--warn` 12% | Latar KA terakhir, "Segera", dan peringatan; teksnya `--warn`      |

Satu makna satu warna: pemberitahuan Penting berwarna `--warn` di daftarnya; baris pengumuman di Cari Jadwal selalu kuning.

Pengumuman bertema: isi `"theme": "tahunbaru"` di `pemberitahuan.json` untuk warna merah Tahun Baru (`--thb-1` sampai
`--thb-5`). Teks hanya memakai atau berada di atas `--thb-4` dan `--thb-5`; tiga warna yang lebih muda untuk hiasan. Tema
yang acaranya sudah lewat dihapus bersama tokennya.

Kepala aplikasi mengikuti waktu Jakarta: fajar 04.30, siang 06.30, senja 17.00, malam 18.30. Tiap waktu punya tiga
token (`--fajar-1` sampai `-3`, `--senja-…`, `--malam-…`; siang `--hd1` sampai `--hd3`): kiri, kanan, dan cahaya. Teks
putih di atas dua yang pertama harus berkontras minimal 4,5:1. Isi halaman selalu terang.

Warna lin hanya untuk informasi lin, bukan hiasan atau status: Bogor `#E21F26`, Cikarang `#27AAE1`,
Rangkasbitung `#8CC63F`, Tangerang `#B5651D`, Tanjung Priok `#E24A96`, Bandara `#262262`, Merak `#00A651`,
Walahar `#7A3E9D`, Garut `#00838F`, Bandung Raya `#5B6BD6`; Yogyakarta `#D32F2F`, Prameks `#C06A00`, Bandara YIA `#2F3A8F`; Dhoho `#5B8C4A`, Penataran `#1E5B33`, Arjonegoro `#B3541E`, Blorasura `#4A4AA0`, Supas `#008F7A`, Jenggala `#8E3FA8`. Warna dan singkatan lin Yogyakarta dan Jawa Timur ditetapkan di aplikasi ini, bukan warna resmi KAI Commuter. PDF resmi memakai huruf C untuk Garut dan B untuk Bandung
Raya, sama dengan Cikarang dan Bogor, jadi di sini ikonnya `LG` dan `LB`. Sebagian terlalu terang untuk
teks, jadi warnanya hanya untuk cincin ikon, garis, dan batang (batang grafik bertepi `--lct`, warna lin yang digelapkan, agar kontrasnya minimal 3:1); huruf di dalam ikon memakai `--tx`. Kontras teks minimal 4,5:1. Tema selalu terang.

## Huruf dan sudut

Huruf bawaan perangkat (`system-ui`), kecuali nama aplikasi di kepala, yang berupa logo tulisan. Skala ada di `src/css/base.css`; tes menolak ukuran di luar skala.

- Huruf: 13 (keterangan pendek), 15 (teks isi), 16, 18, 20, 24 px, ditulis dalam rem agar mengikuti setelan huruf
  browser. Ukuran 12 px hanya di dalam grafik, lencana kecil, dan atribusi peta.
- Tebal (700) hanya untuk jam, nama stasiun, judul, dan tombol utama. Nomor KA, tombol lain, lencana, label, dan menu aktif 600.
- Jarak antarbaris: `--l-rapat` 1,2 (judul, jam, tombol), `--l-sedang` 1,4 (teks umum), `--l-isi` 1,5 (paragraf).
- Sudut: 4 (elemen kecil), 12 (tombol sekunder dan kolom), 16 (kartu dan tombol biru penuh bertulisan), 999 (pil).
- Garis pemisah 1 px; panah buka/tutup 2 px.

- Jarak: 2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 28 px.
- Bayangan: `--lift` untuk kartu, `--lift-2` untuk kartu yang terbuka, `--lift-btn` untuk tombol utama, `--lift-nav`
  untuk menu bawah.
- Garis batas kolom isian: `--bdk` (`#6f8aa1`), kontras minimal 3:1. Garis batas lain: `--bd`.
- Fokus keyboard: garis 3 px `--fokus`, biru tua di latar terang dan putih di kepala.
- Respons: semua tombol dan baris lipat menggelap tipis (`--sorot`) saat disorot mouse dan lebih gelap (`--tekan`)
  saat ditekan. Pada kartu rute dan kartu lin, seluruh kartunya; yang terbuka tidak menggelap saat disorot. Nonaktif: `--o-mati` tanpa respons. Penunjuk mouse
  menjadi tangan pada semua yang dapat diketuk. Aturannya satu, di `base.css`; jangan membuat gaya sendiri per tombol.

- Ketebalan huruf: 400, 500, 600, 700.
- Jam KA: 18 px tebal (700) untuk KA terdekat, 18 px 600 di kartu hasil lain, 16 px 600 di baris lain. Sisa waktunya 15 px 600 di
  bilah atau lencana berlatar penuh.
- Isi kartu mulai 14 px dari tepi kartu. Jarak antarkartu 12 px; di daftar KA yang panjang 8 px.
- Lama gerak: `--g-cepat` 0,15 detik (panah, warna, isi kartu) dan `--g-pindah` 0,28 detik (menu dan jendela). Ikon yang
  baru ditekan (tukar arah, bintang) bergerak 0,2 detik. Yang boleh berbeda hanya kereta di kepala, penanda posisi KA, dan
  gerak berulang.
- Transparansi: `--o-mati` (tombol dan ikon nonaktif), `--o-redup` (titik peta), `--o-samar` (stasiun di
  luar perjalanan). Yang sudah lewat tetapi perlu dibaca memakai teks `--mu`, bukan transparansi.
- Lapisan: `--z-…`. Angka 1 sampai 5 hanya untuk urutan di dalam satu komponen.

## Komponen

| Komponen         | Kelas                        | Kapan dipakai                                                                                                                                  |
| ---------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Tombol utama     | `.go`                        | Satu per layar, untuk aksi terpenting. Biru penuh, sudut 16; di Cari Jadwal hanya Lihat Jadwal                                                 |
| Tombol sekunder  | `.ghost`                     | Aksi pendamping. Latar putih, teks `--hl`, bergaris                                                                                            |
| Tombol teks      | `.lnk`                       | Pindah halaman atau bantuan; tinggi sentuh tetap 44 px                                                                                         |
| Pilihan          | `.seg` + `.on`               | Memilih satu dari beberapa. Yang aktif `--pilih` dan teks `--hl` tebal                                                                         |
| Kolom isian      | `input`, `select`            | Huruf 16 px (lebih kecil membuat iPhone memperbesar halaman), garis `--bdk`, sudut 12                                                          |
| Kartu            | `.f`, `.r`, `.fb`            | Latar `--card`, sudut 16, bayangan `--lift`, tanpa garis tepi; lin dikenali dari ikonnya. Yang istimewa ditandai lencana, bukan garis berwarna |
| Kartu redup      | `.r.gone` `.r.hid`           | Sudah berangkat atau kalah cepat: latar lebih redup, jam dan nomor KA `--mu`                                                                   |
| Lencana penuh    | `.kb` `.kb.fast` `.lo` `.am` | Hal yang membedakan satu KA dari yang lain; paling banyak satu atau dua per kartu                                                              |
| Label keterangan | `.lsw`, `.tg span`           | "Tidak berhenti di …" dan sifat KA. Latar `--soft`, sudut 12 karena dapat lebih dari satu baris                                                |
| Lencana tenang   | `.kb.ol` `.wd`, `.stt`       | Keterangan dan hitung mundur                                                                                                                   |

Warna lencana: "KA Pertama" dan acara `--pri`, "KA Terakhir" `--warn`, "Berangkat … lagi" `--ok`, "Paling dekat"
`--ungu`, "Hanya Hari Kerja" dan "Segera" `--warnbg` dengan teks `--warn`, "Tetap di kereta sampai …" `--soft` dengan teks `--tx`.
Semuanya 13 px, tebal 600, dan bukan tombol.

Warna tidak boleh menjadi satu-satunya pembeda: selalu sertai dengan teks atau ikon.

### Hierarki visual

Setiap layar menjawab satu pertanyaan dahulu; yang lain mengalah.

- Jadwal mendahului pengaturan: keterangan dan pilihan di atas papan secukupnya, masing-masing satu baris.
- Satu layar hanya punya satu hal yang paling menonjol (tingkat 1). Aturannya sama di semua menu:

  | Tingkat | Isi                                       | Tampilan                                                                    |
  | ------- | ----------------------------------------- | --------------------------------------------------------------------------- |
  | 1       | Sisa waktu KA terdekat, perintah saat ini | Latar penuh dengan huruf 15 px 600, **atau** huruf 20–24 px 700 tanpa latar |
  | 2       | Jam, tujuan, nama stasiun                 | 16–18 px 700                                                                |
  | 3       | KA lain, nomor KA, keterangan             | 13–16 px 400–600, `--mu` untuk sisa waktu dan keterangannya                 |

- Yang sudah menonjol karena latarnya tidak perlu diperbesar. Artinya tidak boleh bergantung pada warna saja: kata "Segera"
  atau "sekarang" selalu ikut.
- Di layar awal dan di hasil, KA terdekat adalah kartu utama: bilah penuh di tepi atasnya berisi "Berangkat" di kiri dan sisa
  waktu di kanan, dengan huruf yang sama besar. Bilahnya `--tx`; 3 menit terakhir `--warn`; saat berangkat `--ok`. Di bawahnya
  latar biru muda (`--pilih` ke `--soft`), bukan warna lin, karena merah muda terkesan peringatan.
- Biru `--hl` berarti dapat diketuk atau sedang dipilih. Judul, kepala tabel, jam, dan hitung mundur tidak memakainya.
- Satu keterangan cukup sekali: saat kartu terbuka, posisi KA hanya ada di atas daftar stasiunnya, dari sebelum berangkat
  sampai tiba, juga pada rute dengan pindah KA. Kalimatnya sama di kartu tertutup, kartu terbuka, dan Mode Perjalanan:
  "KA mendekati …" atau "KA berhenti di …" (`posisiKa` di `trainpos.js`). Segitiga kuningnya digambar, bukan huruf ▼.
- Stasiun yang hanya dilewati cukup ikon lin terhubungnya; nama lengkap hanya di stasiun turun, supaya stasiun naik dan
  turun terlihat bersama. Jumlah stasiun singgah ada di tombol pembukanya, tidak di baris sendiri.
- Di kartu terbuka, urutannya: tombol, stasiun naik dan turun (700), lalu keterangan 13 px. Posisi KA `--tx`,
  dan pembuka daftar stasiun tulisan biru tanpa latar, agar "Mulai Perjalanan" paling menonjol.
- Jam, titik, dan label di daftar stasiun sejajar dengan nama stasiunnya, bukan di tengah baris.
- Di kartu lin, kepalanya menjawab seberapa sering KA datang dan di stasiun mana (15 px). Masa yang sedang berlaku lebih besar
  daripada KA pertama dan terakhir. Isinya berurutan: arah, stasiun, KA pertama
  dan terakhir, jarak waktu, lalu yang dilipat (grafik, rute, daftar stasiun).
- Di Per Stasiun, baris KA sama di kedua tab (`kaRow`), tanpa judul kolom. KA terdekat tiap arah (`.dk`): jam 18 px dan tujuan
  16 px tebal; KA sesudahnya 16 px dan 15 px 600, sisa waktunya tanpa latar. Hanya KA terdekat di arah teratas (`.ut`) yang
  berlatar biru muda dengan lencana penuh, warnanya sama dengan bilah kartu utama. Sisa waktu yang tidak muat turun ke bawah tujuannya, tidak menutupinya. Di Jadwal Seharian hanya KA berikutnya
  yang memakai sisa waktu, latar, dan lencana penuh itu.
- Nama arah paling banyak dua tujuan dan sama di semua menu. Arah yang tidak bisa dipilih tidak dibuatkan tombol.
- Yang sering dipakai berada di jangkauan jempol: mengetuk Cari Jadwal lagi saat hasil tampil membuka formulirnya, dan
  Akhiri Perjalanan ada di bawah "KA terlambat?", bukan di ujung halaman.
- Di dalam kartu, aksi terpenting (`.jm`) memakai latar `--pilih`; aksi di sampingnya `.ghost`. Biru penuh hanya untuk
  satu tombol utama per layar, jadi tombol tukar (`.sw`) dan tombol di kartu peta (`#mif`, `#mjs`) juga memakai `--pilih`.
- Hasil mendahului formulir: mengganti rute saat hasil tampil langsung mencari dan menciutkan formulirnya lagi, dan Waktu
  tetap dilipat saat formulir dibuka.
- Peta di atas formulir (ponsel tegak) hanya untuk dilihat; ketukannya membuka menu Peta. Tingginya sisa layar, sehingga
  tombol "Lihat Jadwal" dan jam KA terdekat tetap terlihat. Kartu sambutan dan Rute Favorit didahulukan: bila ada, petanya
  tidak tampil. Sesudah jadwal dicari, petanya hilang; membuka formulir
  lagi (Ubah atau menu Cari Jadwal) menampilkannya kembali.
- Layar awal: KA sesudah kartu utama cukup baris ringkas. Rute yang sama tidak ditampilkan dua kali.
- Kabar di bawah kartu utama berganti menurut waktu (`kabar.js`) dan tidak ada sebelum pukul 12.00. Pukul 12.00–19.59: KA
  terakhir dua arah. Mulai pukul 20.00: KA terakhir rute ini, lalu "Besok pagi" dengan arah dan waktu yang biasa. Jenis hari
  besok yang lain selalu disertai apakah jadwal rute ini sama atau berbeda, menurut perbandingan, bukan anggapan.
- "KA mendekati …" dipakai untuk stasiun berikutnya, "→ …" untuk tujuan akhir, supaya keduanya tidak tertukar. Jalur
  ("via …") tidak ditulis bila sama dengan tujuan akhirnya.
- Ikon lin selalu bernama bagi pembaca layar (`role="img"`), kecuali bila nama linnya tertulis tepat di sampingnya.
- Setiap menu berisi sesuatu yang berguna saat itu, juga saat kosong: Catatan menyebut KA yang biasa dinaiki, Pemberitahuan
  menyebut 7 hari ke depan dan tempat memeriksa gangguan, peta larut malam menghitung mundur ke KA pertama, dan Bantuan
  menjelaskan kartu dengan KA berikutnya milik pengguna. Isinya dari jadwal dan catatan di perangkat, tanpa gerak tambahan.
- Siluet KA per jam di kartu lin yang tertutup hanya gambaran; angkanya ada di kalimat dan di grafik lengkap.
- Gerak: kereta di kepala meluncur masuk sekali saat aplikasi dibuka. Setiap gerak menyampaikan informasi atau menanggapi
  ketukan. Paling banyak satu gerak berulang dalam satu layar, di luar kereta di peta: titik stasiun yang dituju di kartu
  utama atau di Mode Perjalanan. Kereta di daftar stasiun berpindah 0,28 detik lalu diam; tidak ada gerak yang terus
  mengubah tata letak. Kartu utama dan "Lihat Jadwal" tidak bergeser karenanya.
- Garis kedatangan di kartu utama: tiga stasiun terakhir dan stasiun naik, dengan kereta di letaknya menurut jadwal.
  Garis yang sama (`garis` di `hidup.js`) dipakai pada baris Per Stasiun yang dibuka, dan di Mode Perjalanan dari stasiun
  naik sampai stasiun turun.
- Di Per Stasiun, KA yang berangkat melaju ke kanan 0,45 detik, lalu KA sesudahnya naik 0,28 detik (`geser`). Arah yang
  sudah habis menampilkan hitung mundur ke KA pertama.
- Isi yang diganti pengguna (tab, stasiun, arah, jenis hari) muncul 0,15 detik di tempatnya (`timbul`), sekali.
- Daftar Lin menyebut keadaan saat ini: jarak antar-KA satu jam ke depan, atau KA berikutnya bila jarang. Masa yang sedang
  berlaku di tabel berlatar `--pilih`, dan grafik menunjuk jam ini. Jenis hari lain memakai ringkasan seharian.
- Peta: hanya KA yang berwarna penuh. Gambar OpenStreetMap menjadi abu-abu muda, jalur lin tipis dengan kepekatan 0,55 (0,7
  bila linnya dipilih, 1 pada rute yang ditonjolkan), dan badan KA sewarna linnya, bukan perak. KA selalu bertepi putih lalu
  gelap tipis (`--tx`), supaya lin berwarna muda tetap berkontras 3:1; KA yang dipilih bertepi kuning.
- Kartu KA di peta menyebut (20 px) sisa waktu ke stasiun naik pengguna, lalu stasiun turunnya; di luar rutenya, stasiun berikutnya.
  Di bawahnya garis dengan empat stasiun (lima di layar lebar) dan waktunya. Kartu KA Anda ringkas di peta yang pendek.
- **KA Anda** selalu kuning (`--yel`) dan bertulisan, tidak hanya berbeda warna. Tulisannya menempel pada keretanya; bila
  keretanya di luar layar, di tepi dengan panah. Stasiun naik, pindah, dan turun bertulisan "Naik", "Pindah", "Turun".
- Panah di depan KA berarti melaju ke arah itu; titik stasiun kuning berarti KA sedang berhenti. Keduanya tidak berkedip.
- Peta hanya bergeser sendiri sekali saat dibuka atau rutenya diganti, saat KA atau stasiun yang diketuk tertutup kartunya,
  dan selama "Ikuti" dinyalakan pengguna. Dengan pengurangan gerak, peta langsung berpindah.
- Malam hari (langit `malam`) dasar petanya lebih gelap; nama stasiun dan kartu tetap di atas putih.
- Nama stasiun tidak boleh bertindih: yang kurang penting disembunyikan sampai peta diperbesar.
- Arti tanda peta cukup satu baris dan dibuka bila perlu. "Perkiraan menurut jadwal, bukan GPS" selalu terlihat di atas peta.
- Memuat yang lebih dari 0,4 detik diberi keterangan ("Memuat jadwal…"), bukan layar kosong.
- Sisa waktu berganti tepat pada menitnya. Tiga menit terakhir berbunyi "Segera berangkat", sama dengan
  "Segera, … menit" di Per Stasiun. Batasnya bukan 5 menit, supaya pada jam sibuk peringatannya tidak terus-menerus tampil. Bila tidak ada KA dalam 1 jam, yang tampil hitung mundur ke KA berikutnya atau KA pertama.
- Di samping judul KA Berikutnya: jarak antar-KA satu jam ke depan, lalu jenis waktunya (jam sibuk, akhir pekan,
  libur nasional) bila muat sebaris.
- Penanda Mode Perjalanan (`#jb`) di semua menu memakai latar `--pilih`, bukan biru penuh.
- Mode Perjalanan: sisa waktu adalah tulisan terbesar (24 px), juga saat angkanya bergulir; 3 menit terakhir sebelum naik
  berlatar `--tx`. Saat bersiap turun dan tiba, perintahnya yang 24 px. Keterlambatan isian pengguna disebut di samping jamnya. Kartu utamanya menjawab tiga hal
  berurutan: apa yang dilakukan sekarang, berapa lama lagi, dan langkah sesudahnya beserta waktu sampai di tujuan akhir.
  Di bawah garis perjalanan selalu ada letak KA dengan kata-kata dan nama stasiunnya.
- Pada menit keberangkatan semua menu menulis "Sekarang". Penumpang baru dianggap di dalam KA sesudah menit itu lewat.
- Keterlambatan hanya berasal dari pengguna, jadi selalu ditulis "menurut isian Anda" atau "isian Anda" di Peta dan Per
  Stasiun. Jadwal Seharian, Daftar Lin, dan hasil pencarian tetap memuat jadwal resminya.
- "Jangan salah naik" berlatar `--warnbg` dengan tulisan `--tx`, satu kotak di bawah tombol kartu dan di bawah kartu utama Mode
  Perjalanan. Hanya tampil bila memang ada KA yang mirip, dan selalu menyebut nomor, pukul, dan akibatnya.
- "Tertinggal KA ini?" cukup satu baris sampai KA berangkat. Waktu pindah di bawah 4 menit selalu disebut.
- Tindakan yang mengganti atau mengakhiri perjalanan langsung berlaku, dengan "Urungkan" selama 6 detik di atas menu
  (`pesan` di `perjalanan.js`), bukan pertanyaan "Anda yakin?".

## Logo dan ikon

- Logo tulisan: nama dengan huruf "o" pada "Komuter" sebagai titik stasiun dan garis rel yang menuju kereta. Hurufnya digambar
  sendiri, bukan dari jenis huruf. `public/logo.svg` (putih, garis rel panjang) untuk kepala aplikasi, dan
  `docs/logo-teman-komuter.svg` (`--tx`, garis rel pendek) untuk latar terang dan bahan promosi; di latar gelap ubah menjadi
  putih. Selalu satu warna, tanpa bayangan, gradasi, atau gerak. Lebar minimal 110 px; di bawah itu tulis namanya biasa.
- Kata "Teman Komuter" di dalam kalimat tetap ditulis biasa, bukan dengan logo.
- Kereta di kepala (`src/index.html`, kelas `.ha`) mengikuti kereta di poster KA Tambahan Tahun Baru 2027: muka berwarna
  (`--ka` dan turunannya), badan samping tetap siluet yang memudar ke arah judul. Logo KAI di kacanya tidak ikut digambar.
  Pantograf di atapnya menempel pada kabel listrik; bila kabel digeser, geser juga pantografnya.
- Ikon: `public/favicon.svg` (tab peramban, ikon ponsel, pratinjau tautan). Gambarnya muka KRL yang sama dengan siluet
  di header (`src/index.html`, kelas `.ha`), tanpa logo KAI. Bila siluetnya berubah, sesuaikan ikonnya.
- `node tools/merek.mjs` membuat ulang `icon-192.png`, `icon-512.png`, dan `og.jpg`.
- Jangan mengubah warna atau memutar ikon. Muka KRL harus tetap di dalam zona aman 80% (ikon bulat Android).
