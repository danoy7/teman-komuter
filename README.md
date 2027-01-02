# Teman Komuter

_Teman perjalanan Anda._ Sebelumnya bernama "Jadwal Commuter Line" (sampai versi 2.1.1); dengan nama baru, nomor versinya dimulai lagi dari 1.0.

> Aplikasi tidak resmi, tidak berafiliasi dengan KAI Commuter.

Aplikasi web satu halaman (bahasa Indonesia) berisi jadwal KRL **semua lin** berdasarkan Gapeka 2026 (versi berkas 26 Desember 2026): Lin Bogor, Cikarang, Rangkasbitung, Tangerang, Tanjung Priok, Bandara, Merak, Walahar, Garut, dan Bandung Raya; di wilayah Yogyakarta: Lin Yogyakarta, Prameks, dan Bandara YIA; di Jawa Timur: Dhoho, Penataran, Arjonegoro, Blorasura, Supas, dan Jenggala. Penerus aplikasi Jadwal Commuter Line Bekasi dengan arsitektur yang sama (core murni + UI, data terpisah berhash, CSP ketat, hemat kuota); berbeda dari pendahulunya, aplikasi ini tetap bisa dibuka tanpa sinyal.

Fitur:

- **Cari Jadwal** antarstasiun di lin mana pun. Bila tidak ada KA langsung, aplikasi menyusun rute dengan **pindah KA** (maksimal 2 kali, atau 4 kali dari Lin Bandara, Merak, Walahar, Garut, dan Bandung Raya serta untuk pasangan yang tidak terjangkau dengan 2 kali pindah, mis. Lin Tangerang ke JIS; minimal 4 menit untuk pindah peron), lengkap dengan stasiun transit dan waktu tunggu. Mode "harus tiba paling lambat" dan rute awal Bekasi–Manggarai (atau pencarian terakhir). Rute tidak ditulis di alamat; tautan lama (`#r=BKS-THB`) tetap bisa dibuka, lalu alamatnya dibersihkan. KA Bandara (tiketnya berbeda) hanya ditawarkan untuk rute bandara atau bila menjadi satu-satunya KA langsung, mis. Sudirman Baru–Bogor. Saringan "Semua Rute / Langsung / Pindah KA" hanya muncul bila rute itu punya keduanya.
- **Pilihan wilayah** (Jabodetabek, Yogyakarta, Jawa Timur) di Peta, Daftar Lin, dan pemilih stasiun, tersimpan di perangkat (`jkrl_wil`, `wilayah` di `util.js`). Wilayah tiap lin diambil dari `area` di `jadwal.json` (kosong berarti Jabodetabek). Mengetik nama di pemilih stasiun hanya mencari di wilayah yang dipilih; bila stasiunnya ada di wilayah lain, wilayah itu disebut. Asal dan tujuan harus satu wilayah: pemilih tujuan mengikuti wilayah asalnya, dan asal di wilayah lain baru dipakai sesudah tujuannya dipilih (`pilihTujuan` di `ui/cari.js`).
- **KA berikutnya di layar awal**: sebelum mencari, tiga KA berikutnya untuk rute yang tertera sudah tampil; ketuk satu KA untuk melihat semua jadwal dengan kartu KA itu langsung terbuka.
- **Stasiun terdekat**: di pemilih stasiun, jarak lurus dari lokasi pengguna (`core/jarak.js`, koordinat dari `geo.json`).
- **Rute favorit**: bintang di atas hasil menyimpan rute di perangkat (localStorage `jkrl_rute`, tanpa server); tiap rute menampilkan KA berikutnya (atau KA pertama besok bila sudah habis); satu ketukan mencari KA dari sekarang, dengan tombol arah pulang.
- **Tidak memutar lewat cabang lain Lin Cikarang**: untuk rute di dalam Manggarai–Kampung Bandan, atau antara Cikarang–Jatinegara (dan Matraman) dan Manggarai–Tanah Abang, dua arah, KA lewat Pasar Senen tidak ditawarkan (`detour` di `core/route.js`). Sebaliknya, antara Rajawali–Pondok Jati dan Jatinegara–Cikarang, dua arah, KA lewat Manggarai tidak ditawarkan. Pada keduanya, KA yang memutar tetap tampil larut malam, sesudah semua pilihan lain habis (`lastResort`). Rute pindah KA yang lebih cepat ikut tampil di Semua Rute.
- **Dini hari**: pukul 00.00–01.59 masih hari operasi semalam, tetapi pencarian untuk pukul 02.00 ke atas memakai tanggal hari itu (`dawnDate` di `cari.js`). Bila KA sudah habis, layar awal menampilkan KA pertama.
- Pada jam yang sama, **Jadwal Seharian** dan **Daftar Lin** menampilkan hari yang akan dimulai (`dawnDay` di `util.js`), bukan hari operasi semalam.
- **KA terakhir** untuk rute yang dicari disebut di bawah hasil (`lastRow` di `kartu.js`, dihitung oleh `lastJourney` di `route.js`). Bila KA langsung sudah habis tetapi masih bisa dengan pindah KA, keduanya dibedakan.
- **Sinyal lemah**: sesudah 8 detik jadwal belum juga termuat, muncul pesan dan tombol "Coba Lagi" (`bootSlow` di `boot.js`); pemuatannya tetap berjalan.
- **Nama lin**: tombol "Nama Lin" di Peta dan pemilih stasiun menampilkan nama di samping ikon.
- **Selalu terkini**: jam formulir mengikuti waktu sampai diubah pengguna; hasil dan jenis hari diperbarui saat aplikasi dilihat lagi atau hari operasi berganti pukul 02.00 (`dayCheck` di `nav.js`, `refreshStale` di `hasil.js`).
- **Pencarian stasiun** menerima singkatan ("jkt kota") dan salah ketik ringan ("mangarai"). Daftar singkatan ada di `src/js/core/cocok.js`.
- **Kabar menurut waktu** (`src/js/ui/kabar.js`, bagian dari `assets/jalan.*`): KA terakhir dua arah sejak pukul 12.00, lalu sejak pukul 20.00 KA terakhir rute ini dan "Besok pagi" satu ketukan. Arah dan waktunya dari Catatan Perjalanan atau kebiasaan mencari; bila belum ada, kebalikan arah malam ini mulai pukul 06.00. Berkas yang sama mengisi 7 Hari ke Depan di Pemberitahuan, KA yang biasa dinaiki di Catatan, KA pertama di Peta larut malam, dan cara membaca kartu di Bantuan.
- **Nama tempat**: pemilih stasiun juga menerima nama tempat (Kota Tua, GBK, Blok M) dan menawarkan stasiun untuk menuju ke sana, termasuk penjelasan bahwa KRL tidak berhenti di Gambir. Daftarnya di `src/js/core/tempat.js` (bagian dari `assets/jalan.*`): disusun sendiri dari jarak di peta dan sumber umum, **bukan data resmi**, jadi periksa lagi setiap kali ada stasiun baru.
- **Tombol Kembali**: pindah menu, pemilih stasiun, dan hasil pencarian masuk riwayat browser (`histPush` di `util.js`, `popstate` di `nav.js`). Kembali dari hasil membuka formulirnya lagi (`tutupHasil` di `hasil.js`); fokus papan ketik kembali ke tombol yang membuka peta atau ke ringkasan rute.
- **Muat ulang** menampilkan hasil yang sama: rute, cara mengisi waktu, waktu, tanggal, dan jenis hari disimpan di entri riwayat (`rencana` dan `pulihkan` di `hasil.js`). Rencana untuk tanggal yang sudah lewat kembali ke "Sekarang".
- **Tanpa sinyal**: sesudah sekali terbuka, aplikasi dan jadwalnya bisa dibuka tanpa internet (`src/sw.js`). Jaringan selalu didahulukan; salinan dipakai bila jaringan gagal atau belum menjawab dalam 4 detik, dan pengguna diberi tahu bahwa jadwalnya salinan terakhir. Gambar peta tidak disimpan.
- **Layar lebar** (mulai 1000 px, `src/css/wide.css`): menu di kiri, isi menu di sebelahnya, dan peta selalu tampil di kanan. Di ponsel peta adalah menu tersendiri, dan dipinjam ke atas formulir sampai jadwal dicari, dan lagi saat formulirnya dibuka (`petaAtas` di `peta.js`): hanya bila pernah mencari rute, tidak punya rute favorit, layar tegak setinggi 600 px atau lebih (762 px bila ada pemberitahuan), tidak sedang dalam Mode Perjalanan, tidak luring, dan tidak di jaringan lambat atau mode hemat data.
- **Per Stasiun**: "Berangkat Terdekat" (papan keberangkatan langsung per lin dan arah) dan "Jadwal Seharian" (KA pertama dan terakhir, lompatan per jam, dibuka dari KA berikutnya; lewat tengah malam, sisa KA malam ini mendahului jadwal hari berikutnya). Arah rute terakhir pengguna paling atas (`searah` di `ui/stasiun.js`). KA terakhir ditandai juga untuk tujuan yang KA terakhirnya lebih awal (`groups` di `core/board.js`).
- **Peta**: jalur rel dan stasiun di atas OpenStreetMap yang dibuat abu-abu muda, dengan rangkaian KRL tampak atas sewarna linnya (8 sampai 12 kereta menurut lin, diatur di `src/js/core/rangkaian.js`) yang bergerak menurut jadwal (bukan GPS) dan saringan per lin. Panah di depan KA menunjukkan arahnya, dan titik stasiun menyala kuning saat KA berhenti. Nama yang bertindih disembunyikan sampai peta diperbesar; malam hari dasarnya lebih gelap. Bila satu lin dipilih, jarak antar-KA satu jam ke depan ikut tampil.
- **KA Anda di Peta** (`src/js/ui/peta-hidup.js`, bagian dari `assets/jalan.*`): letak KA terdekat pada rute terakhir pengguna, atau KA pada Mode Perjalanan, beserta sisa waktunya, jalur di depannya, dan stasiun naik, pindah, serta turunnya. Mengetuk KA menampilkan beberapa stasiun berikutnya; mengetuk stasiun menampilkan KA berikutnya ke tiap arah, dan tombol **Jadwal** membuka Per Stasiun. Modul itu memakai peta lewat objek `PT` di `peta.js`.
- **Tampilan**: selalu terang, biru sebagai warna aplikasi, warna lin untuk informasi. Aturannya ada di `docs/panduan-merek.md`. Ikon layanan bercincin: B, C, R, T, TP, A, LM, LW, M, S, BK, CB.
- **Mode Perjalanan**: tombol **Mulai Perjalanan** di dalam kartu (hanya untuk jadwal hari ini). Menuntun naik, sisa stasiun, bersiap turun, pindah, dan KA pengganti; keterlambatan dapat diisi sendiri, juga sesudah waktu tibanya lewat: per menit, dengan **KA Belum Datang** dan **Saya Sudah Naik**, atau dengan memilih stasiun tempat KA berada sekarang. Keterlambatan itu juga menggeser KA tersebut di Peta dan Per Stasiun (`TLT` di `util.js`). **Terlewat atau Salah KA?** menyusun rute baru dari stasiun yang dipilih. Selama perjalanan, penandanya (`#jb`) tampil di semua menu. Logikanya di `core/perjalanan.js`, tampilannya di `ui/perjalanan.js` dan `css/perjalanan.css`, dibangun bersama `ui/hidup.js`, `ui/peta-hidup.js`, `ui/lintas.js`, dan `ui/seharian.js` menjadi `assets/jalan.*` yang diunduh `ui/jalan.js` sesudah aplikasi tersusun. Nama fungsi aplikasi yang dipakainya didaftar di `TRIP_NAMES` (`scripts/build.js`). Perjalanan disimpan di perangkat (`jkrl_jalan`) sampai diakhiri atau 60 menit sesudah tiba. Aplikasi web tidak bisa memberi peringatan saat ditutup.
- **Halaman pertama yang hidup** (`ui/hidup.js`; semuanya hanya tersimpan di perangkat):
  - **Arah pagi dan sore**: arah yang dicari dicatat per paruh hari (`jkrl_arah`, paling banyak sekali per paruh hari). Sesudah dua kali, rute terakhir dan favorit berbalik sendiri pada paruh hari lainnya (`arah` di `ui/favorit.js`).
  - **Posisi KA** pada kartu KA terdekat yang belum berangkat, di KA Berikutnya dan di hasil pencarian, dengan garis kedatangan (tiga stasiun terakhir dan letak keretanya): perkiraan menurut jadwal, bukan GPS.
  - **Sambutan** untuk pengguna baru (`jkrl_sapa`) dan **Hal Baru pada Aplikasi** di bagian akhir Bantuan, tidak di halaman utama. Isinya di `ui/hidup.js`. Nomor versi di footer diambil dari `version` di `package.json`.
  - **Pasang di Layar Utama**: ditawarkan di ponsel mulai hari kedua, atau begitu ada favorit atau catatan, sampai ditutup (`jkrl_pasang`). Safari menghapus data situs sesudah 7 hari pemakaian tanpa interaksi dengan situsnya; aplikasi di Layar Utama tidak, tetapi datanya terpisah dari Safari.
  - **Petunjuk** yang masing-masing tampil sekali (`jkrl_tips`), **Lihat di Peta** di dalam kartu, dan baris **Catatan Perjalanan** yang selalu ada.
- **Catatan Perjalanan** (`ui/catatan.js`, `css/catatan.css`, bagian dari `assets/jalan.*`): bertambah setiap kali Mode Perjalanan sampai di tujuan, lalu diberitahukan di layar tiba. Halamannya berisi sampul bulan, paling banyak tiga kalimat cerita, kalender dengan rincian tiap tanggal, tampilan setahun, dan **Jejak Stasiun**. Satu catatan dapat dihapus dan diurungkan. Perjalanan yang ditinggalkan sebelum tiba ditanyakan dahulu (`jkrl_tanya`). **Kilas** menawarkan rangkuman bulan lalu pada tanggal 1–7 dan tahun lalu sepanjang Januari, masing-masing sekali (`jkrl_kilas`). Bentuk datanya `[tanggal, asal, tujuan, menit, [[nomor KA, lin, asal, tujuan, berangkat, tiba], …]]`, paling banyak 2.000; catatan lama tanpa bagian terakhir tetap terbaca. Semua angka dihitung dari catatan dan jadwal: tanpa jarak, biaya, hari beruntun, atau target.
- **Browser lama**: aplikasi terbuka mulai Chrome 92 dan Safari 15.4. Browser yang belum mengenal `color-mix()` (sebelum Chrome 111 dan Safari 16.2) memuat satu berkas gaya pengganti, `assets/lama.*.css`, yang dibuat otomatis saat build (`scripts/lama.js`). Browser lain tidak mengunduhnya.
- **Jika tertinggal**: di bawah tiap titik pindah pada kartu, KA berikutnya dan pukul tibanya (`backup` di `core/perjalanan.js`).
- **Penanda jalur**: bila suatu rute dilayani lewat Manggarai dan juga Pasar Senen (mis. Bekasi–Angke), kartu menulis "via Manggarai" atau "via Pasar Senen" sebagai pengganti tujuan KA (tujuannya ada di dalam kartu), dan papan Per Stasiun menulisnya di baris nomor KA (`lewat` di `core/trips.js`).
- **Jangan salah naik**: bila dari stasiun naik ada KA searah lewat jalur lain, tujuan KA disertai jalurnya ("Kampung Bandan via Manggarai", `viaBeda` di `util.js`). Kartu yang dibuka dan Mode Perjalanan menyebut paling banyak dua KA yang berangkat dalam 15 menit sebelumnya ke arah yang sama, tetapi tidak sampai di tujuan atau tiba lebih dari 10 menit sesudahnya (`tertukar` di `ui/perjalanan.js`). Peringatannya hilang begitu KA itu berangkat.
- **Waktu pindah KA**: di atas hasil yang memuat pindah KA, minimal 4 atau 10 menit (`jkrl_lega`, `pindahFor` di `util.js`). Berlaku juga untuk baris KA terakhir; KA pengganti di Mode Perjalanan tetap dihitung dengan 4 menit.
- **Sudah di dalam KA?**: di atas hasil "Sekarang", daftar paling banyak empat KA yang sedang berjalan di rute itu; memilihnya langsung memulai Mode Perjalanan (`dalam` di `ui/perjalanan.js`).
- **Ikuti KA**: tombol **Ikuti** di kartu rincian KA pada Peta. Peta bergeser bersama KA itu (`follow` di `peta.js`) sampai peta digeser sendiri, KA lain dipilih, atau KA tiba. Posisinya tetap perkiraan menurut jadwal.
- **Daftar Lin**: seberapa sering KA datang, KA pertama/terakhir per arah beserta tujuannya, grafik per jam, daftar stasiun termasuk cabang. Pilihan jenis harinya hanya berlaku di layar itu; Per Stasiun dan Peta selalu memakai jadwal hari ini.
- **Jenis hari**: KA di daftar `weekdayOnly` (bertanda "Hanya Hari Kerja") tidak beroperasi pada Sabtu, Minggu, dan Libur Nasional. Dipilih otomatis dari tanggal, termasuk libur nasional (daftar `HOLIDAYS` di `src/js/core/time.js`, dari SKB 3 Menteri 2026 dan 2027; cuti bersama tetap hari kerja). Perbarui daftar itu setiap SKB baru terbit. Waktu dihitung sebagai UTC+7 tetap, jadi tidak terpengaruh zona waktu perangkat.
- Full Racket dan KA yang berganti nomor (mis. 2115 → 5776 di Duri) ditampilkan sebagai satu perjalanan "tetap di kereta".

## Deploy

Langkah lengkap dari membuat repo GitHub, pull request, sampai deploy ke Vercel ada di `DEPLOY.md`.

## Struktur

```
src/
  index.html            kerangka halaman ({{CSS_URL}}, {{JS_URL}}, {{CSP}} diisi saat build)
  data/
    jadwal.json         lin, pola lintasan, stasiun, jarak, Full Racket, lanjutan, KA batal libur, baris Gapeka
    transit.json        moda lain per stasiun (MRT, LRT)
    geo.json            koordinat stasiun dan jalur rel dari OpenStreetMap (dibuat oleh tools/geo.py)
    kode.json           kode dan nomor stasiun peta resmi
  vendor/               Leaflet 1.9.4 (BSD-2), dimuat saat peta tampil
  sw.js                 service worker (salinan untuk dibuka tanpa sinyal)
  js/core/              logika murni tanpa DOM, diuji otomatis
    data, time, trips          jadwal, jenis hari, dan daftar KA
    route, board               pencarian rute dan papan stasiun
    position, rangkaian, jarak posisi KA, gambar rangkaian, dan stasiun terdekat
    perjalanan, headway        Mode Perjalanan dan jarak antar-KA (berkas kedua)
    cocok, notice              pencocokan nama stasiun dan pemberitahuan
    validate, escape           pemeriksaan data dan teks aman
  js/ui/                lapisan tampilan
    cari, favorit, kartu, berikutnya, hasil   menu Cari Jadwal
    stasiun, peta, rangkaian, trainpos, notice, nav, picker, util
    jalan                      pemuat berkas kedua: perjalanan, hidup, lintas, seharian, noticecard
  css/                  base (token), components, board, map, skin, pemberitahuan, kartu-pemberitahuan, daftar-lin, seharian, cards, wide, mendatar, pemilih, huruf-besar
tools/                  extract.py (PDF -> tabel), convert.py (tabel -> jadwal.json), lin-tambahan.py (Lin Bandara, Merak, dan Walahar), lin-bandung.py dan pdf-teks.swift (Lin Garut dan Bandung Raya), lin-daerah.py (Yogyakarta dan Jawa Timur), geo.py (jalur rel dari OSM), merek.mjs (ikon dan gambar pratinjau)
docs/                   panduan-merek.md
promosi/                video dan gambar promosi beserta skripnya (hanya di komputer, tidak masuk Git)
public/                 manifest, ikon, logo.svg (nama di kepala aplikasi), og.jpg (pratinjau tautan), 404.html, robots.txt
scripts/                build.js, headers.js, serve.js
tests/                  uji unit (node:test); e2e/ uji browser (Playwright), sepuluh berkas dengan alat bersama alat.mjs
```

## Perintah

| Perintah              | Fungsi                                                                       |
| --------------------- | ---------------------------------------------------------------------------- |
| `npm run build`       | membuat `dist/` (kerangka HTML, aset berhash, data terpisah)                 |
| `npm run serve`       | melayani `dist/` di http://127.0.0.1:8080                                    |
| `npm test`            | uji unit logika inti dan validasi data                                       |
| `npm run test:e2e`    | uji di browser sungguhan (jalankan build dulu)                               |
| `npm run test:webkit` | uji singkat di WebKit, mesin Safari (`npx playwright install webkit` sekali) |
| `npm run lint`        | ESLint                                                                       |
| `npm run check`       | lint, tes, lalu build                                                        |

## Format data

Baris Gapeka: `<no KA> <pola> <stasiun awal> <jam HHMM atau Ls ...>`, misalnya `1125 B1 DP 0405 0409 ... Ls ... 0504`.
`patterns` berisi urutan stasiun tiap pola (per lin dan arah); jam di baris dipetakan berurutan mulai dari stasiun awal. `Ls` berarti KA tidak berhenti. Jam yang lebih kecil dari sebelumnya berarti lewat tengah malam.

## Mencoba di iOS Simulator

```
npm run build && npm run serve
open -a Simulator
xcrun simctl openurl booted http://127.0.0.1:8080/
```

Server lokal melepas `upgrade-insecure-requests` dari CSP karena Safari memaksa HTTPS juga di localhost; header produksi tetap memuatnya.

## Memperbarui Gapeka dari PDF KAI Commuter

Butuh Python 3.11 atau lebih baru dan pdfplumber 0.11.9 atau lebih baru. Versi sebelumnya memakai pdfminer.six yang bisa menjalankan kode dari PDF jahat (CVE-2025-64512 dan CVE-2025-70559). Olah hanya PDF dari KAI Commuter.

```
python3 -I -c "import sys, pdfplumber; print(sys.version.split()[0], pdfplumber.__version__)"   # periksa versinya
python3 -I tools/extract.py Jadwal.pdf /tmp/raw.json
cp src/data/jadwal.json /tmp/lama.json
python3 -I tools/convert.py /tmp/raw.json src/data/jadwal.json /tmp/lama.json
python3 -I tools/lin-tambahan.py Basoetta.pdf Merak.pdf Wilayah_2.pdf src/data/jadwal.json   # Lin Bandara, Merak, dan Walahar
swift tools/pdf-teks.swift Wilayah_2_Bandung.pdf /tmp/w                                      # hanya di macOS
python3 -I tools/lin-bandung.py /tmp/w1.txt /tmp/w2.txt src/data/jadwal.json                # Lin Garut dan Bandung Raya
python3 -I tools/lin-daerah.py yk1.txt yia1.txt w81.txt w82.txt w83.txt w84.txt w85.txt src/data/jadwal.json   # Yogyakarta dan Jawa Timur; berkas .txt dari pdf-teks.swift
npm test && npm run build
```

Lin Bandara (`A`), Lin Merak (`L`), dan Lin Walahar (`W`, PDF "Wilayah 2") punya PDF dan tata letak sendiri. `convert.py` tidak membawanya, jadi `lin-tambahan.py` selalu dijalankan sesudahnya. Stasiun KRL yang dilintasi KA Bandara dicatat `Ls` agar jalurnya di peta mengikuti rel; aplikasi tidak menyebutnya sebagai stasiun yang dilewati (`serves` di `trips.js`). Di `lines`, `extra` berarti lin di luar jaringan KRL (dari ujungnya perjalanan boleh lebih dari 3 KA), dan `only` berarti lin itu hanya ditawarkan bila asal atau tujuan cuma dilayani lin itu.

Lin wilayah Yogyakarta (`Y` Yogyakarta, `X` Prameks, `I` Bandara YIA) dan Jawa Timur (`H` Dhoho, `N` Penataran, `V` Arjonegoro, `O` Blorasura, `U` Supas, `J` Jenggala) berasal dari empat PDF Gapeka 2026 dan dibaca `lin-daerah.py`. `area` di `lines` menentukan wilayahnya. PDF Bandara YIA tidak memuat nomor KA: pengenalnya `Y`, arah (1 dan 2 biasa, 3 dan 4 YIA Xpress), lalu waktu berangkat, dan ditampilkan sebagai nama dan waktu (`noKa` di `util.js`). Waktu tiba di Kertosono pada KA yang berganti nomor tidak ada di PDF; yang dicatat waktu berangkatnya. Di Surabaya Pasar Turi PDF menulis "Lanjut" untuk salah satu waktu. Waktu tiba KA 466/467 (06.30) dan 470/471 (14.38) diberikan pemilik aplikasi pada 2 Januari 2027 (`TIBA_SBI` di `lin-daerah.py`), sehingga KA itu dicatat per nomor dan disambung lewat `through`. Untuk KA 468/469 dan 472/473 "Lanjut" ada di kolom Datang: waktu tibanya belum diketahui; yang dicatat waktu berangkatnya (09.06 dan 18.43). Jarak antarstasiunnya dihitung dari panjang rel di OpenStreetMap, bukan dari KAI.

Lin Garut (`G`) dan Lin Bandung Raya (`D`) berasal dari PDF "Jadwal Commuter Line Wilayah 2" dan dibaca `lin-bandung.py`. PDF itu memakai huruf C dan B, sama dengan Lin Cikarang dan Bogor, jadi ikonnya di sini `LG` dan `LB`. PDF menulis "Haupugur"; aplikasi memakai nama yang benar, Haurpugur. Jalur relnya ditambahkan dengan `geo.py … --tambah`.

`extract.py` membaca posisi setiap jam di halaman dan memetakannya ke kolom stasiun terdekat, sehingga sel kosong (stasiun yang tidak dilalui) tidak menggeser data. `convert.py` memeriksa jam tidak mundur, relasi cocok dengan stasiun awal/akhir, dan setiap ruas punya jarak. Bila jumlah KA berubah, sesuaikan angka di `tests/data.test.js`, `tests/build.test.js`, dan `tests/boot.test.js`.

Sesuaikan `UPDATED` dan `EFFECTIVE` di `convert.py`. Lin yang tidak ada di PDF diambil dari berkas lama.

Kereta luar biasa (KLB) disimpan di `events`: `{ "name", "dates": ["2026-12-31"], "trains": ["D1/10008"] }`.
KA itu hanya tampil pada tanggalnya (hari operasi, jadi pukul 00.35 malam itu ikut tanggal sebelumnya).
Setelah acaranya lewat, KLB tidak tampil lagi dan boleh dihapus.

Cukup unggah dua berkas baru: `dist/data/jadwal.<hash>.json` dan `dist/data/version.json`.

Catatan dari PDF versi 26 Desember 2026 (dibuat KAI Commuter untuk konser BTS):

- PDF tidak memuat Lin Tanjung Priok; datanya tetap dari berkas 3 Desember 2026.
- KA 1175F tertulis relasi `Clt - Jakk`, tetapi jamnya mulai dari kolom Bogor (06.11). Aplikasi mengikuti jam di tabel.
- KA 5707 tertulis relasi `Mri-Ak`, tetapi ada jam di Kampung Bandan (06.44). Aplikasi mengikuti jam di tabel.
- Catatan lanjutan KA Tangerang tercetak di antara dua baris; pasangannya ditetapkan di `convert.py` (2115 → 5776, 5747 → 2124).

## Pemberitahuan (info gangguan, perubahan jadwal)

Pemberitahuan dibaca dari `data/pemberitahuan.json` setiap aplikasi dibuka (nama tetap, tanpa cache
lama). Tampil sebagai satu baris di Cari Jadwal; mengetuknya membuka halaman
Pemberitahuan. Hanya yang berlaku pada tanggal hari ini (WIB) yang tampil; Gangguan dan Penting di atas.

Cara memperbarui (tidak ada menu pengelola; semua lewat deploy berkas):

1. Ubah `src/data/pemberitahuan.json`, di komputer atau langsung di GitHub (ikon pensil).
2. Buat pull request. `npm run build` menolak isian yang salah, jadi situs yang tayang tetap aman.
3. Merge; Vercel men-deploy sendiri dan penumpang melihatnya saat membuka aplikasi.

Isi (`body`): tiap baris menjadi paragraf; baris berawalan `- ` menjadi daftar. Untuk acara dengan KLB, isi
`"event"` dengan nama acara di `jadwal.json` (mis. `"KA Tambahan Tahun Baru"`): tanggal dan jam KA ditampilkan
otomatis, jadi tidak perlu diketik ulang. `"theme": "tahunbaru"` memberi warna merah Tahun Baru. Bila acaranya tidak sama dengan masa tampil pengumuman, isi `"dates"`
(mis. `["2026-12-31", "2027-01-01"]`): tanggal itu yang ditulis di kartu. Bila ada beberapa pengumuman, judulnya digabung dalam satu
baris di Cari Jadwal; isi `"short"` (maks. 32 huruf, mis. `"Tarif Rp1"`) agar judul itu ringkas.

Contoh satu butir di dalam `items`:

```json
{
  "id": "gangguan-manggarai-5-jan",
  "level": "gangguan",
  "title": "Gangguan Sinyal di Manggarai",
  "body": "Perjalanan Lin Bogor dan Lin Cikarang terlambat.",
  "lines": ["B", "K"],
  "from": "2027-01-05",
  "until": "2027-01-05"
}
```

- `id`: huruf kecil, angka, dan tanda hubung; harus unik. Pakai `id` baru agar tampil lagi sebagai "Baru".
- `level`: `info`, `penting`, atau `gangguan`. `title` paling panjang 90 huruf, `body` 600 huruf (`\n` = baris baru).
- `lines`: `B` Bogor, `K` Cikarang, `R` Rangkasbitung, `T` Tangerang, `P` Tanjung Priok, `A` Bandara, `L` Merak, `W` Walahar, `G` Garut, `D` Bandung Raya, `Y` Yogyakarta, `X` Prameks, `I` Bandara YIA, `H` Dhoho, `N` Penataran, `V` Arjonegoro, `O` Blorasura, `U` Supas, `J` Jenggala; `[]` bila umum.
- `from` dan `until`: `YYYY-MM-DD`, boleh `""`. Tanggal mengikuti hari operasi, yang berganti pukul 02.00.
  `until` boleh memakai jam WIB, mis. `2026-12-30T04:00`: pengumuman hilang tepat pada jam itu.
- `updated`: tanggal berkas terakhir diubah.

Isi divalidasi ketat (`src/js/core/notice.js`) dan selalu ditampilkan sebagai teks.

## Daftar Lin dan headway

Kode dan gayanya (`ui/lintas.js`, `core/headway.js`, `css/daftar-lin.css`) berada di berkas kedua bersama Mode Perjalanan, diunduh sesudah aplikasi tampil.

Daftar Lin menghitung headway (di aplikasi: "Jarak Waktu Antar-KA") dari Gapeka, per lin dan arah
(`src/js/core/headway.js`): rata-rata dan selang terlama untuk sibuk pagi 06.00–09.00, siang
10.00–15.00, sibuk sore 16.00–19.00, dan malam 20.00–24.00, ditambah KA pertama dan terakhir beserta
tujuannya, dan grafik jumlah KA per jam (dari jam KA pertama sampai jam KA terakhir lin itu).

- **Stasiun hitungan** mulai dari stasiun asal terakhir pengguna bila dilalui lin itu, dan arahnya mengikuti
  rutenya. Selain itu dipakai stasiun yang paling banyak keberangkatan KA-nya, dan namanya ditulis. Pilihan
  pengguna di layar ini berlaku selama aplikasi terbuka.
- Di stasiun ujung (mis. Bogor untuk arah Bogor) yang dihitung adalah kedatangan.
- **Jadwal rata** (`rata`): bila keempat waktunya hampir sama (selisih paling banyak 15%), cukup satu kalimat
  "tiap … menit sepanjang hari". Paling banyak 10 KA sehari: semua jamnya ditulis.
- KA yang hanya beroperasi pada tanggal tertentu ikut dihitung pada tanggal itu dan disebutkan jumlahnya.
- Daftar relasi (stasiun awal → akhir) menunjukkan jumlah KA tiap relasi dan menandai relasi yang
  tidak lewat stasiun hitung, mis. KA Depok → Jakarta Kota tidak terhitung di Citayam.

## Jaringan, kuota, dan banyak pengguna sekaligus

Aplikasi ini sepenuhnya statis: tidak ada server aplikasi, basis data, atau API yang bisa kewalahan.
Semua berkas dilayani CDN Vercel dari lokasi terdekat pengguna, jadi lonjakan pengguna (jam sibuk,
gangguan besar) ditangani CDN, bukan oleh satu server.

- Kunjungan pertama sekitar 99 KB terkompresi (data jadwal ~37 KB, Mode Perjalanan dan Daftar Lin ~20 KB); batasnya dijaga `tests/build.test.js`.
- Aset dan data jadwal berhash di-cache satu tahun (`immutable`): dari browser yang sama tidak
  diminta lagi sampai Gapeka/aplikasi berubah.
- `index.html`, `version.json` (~100 byte), dan `pemberitahuan.json` divalidasi ulang dengan ETag
  (`no-cache`); bila tidak berubah, jawabannya 304 tanpa isi.
- Peta mengunduh Leaflet dan jalur rel (~52 KB, sekali saja) serta gambar peta OpenStreetMap sesuai area yang dilihat. Di ponsel, kunjungan pertama tidak memuatnya; sesudah pernah mencari rute, peta di atas formulir memuatnya setengah detik setelah jadwal siap. Di layar lebar peta langsung dimuat.
- Server gambar OSM gratis tanpa jaminan layanan ([aturan pemakaian](https://operations.osmfoundation.org/policies/tiles/)). Bila pengguna sudah banyak, ganti `OSM` di `src/js/ui/peta.js` dan `img-src` di `scripts/headers.js` ke penyedia berbayar.
- Pencarian rute, papan, peta, dan headway dihitung di perangkat pengguna, tidak ada beban di server.
- Service worker (`dist/sw.js`, ±0,8 KB) menyimpan halaman, kode, dan jadwal dari cache browser, jadi hampir tidak menambah unduhan. Tiap build memakai nama salinan baru dan menghapus yang lama. Untuk mematikannya, ganti isi `src/sw.js` dengan kode yang memanggil `self.registration.unregister()`; jangan sekadar menghapus berkasnya.
- Tab yang lama terbuka hanya mengecek `version.json` paling sering tiap 30 menit.

Header cache dan keamanan dibuat dari `scripts/headers.js` menjadi `dist/vercel.json` dan `dist/_headers`.

## Keamanan

Ringkasnya (rincian di `SECURITY.md`):

- **SQL injection tidak berlaku**: tidak ada basis data, server, atau kueri. Data hanya berkas JSON
  statis yang dibaca, divalidasi ketat (fail-closed), dan tidak pernah dieksekusi.
- **XSS**: CSP ketat (`script-src 'self'`, `script-src-attr 'none'`, tanpa `eval`/inline script),
  semua teks data lewat `esc()`, masukan alamat (`#r=`) dan `localStorage` dicek terhadap kode stasiun
  yang sah (termasuk menolak `__proto__`).
- **Clickjacking & penyusupan bingkai**: `frame-ancestors 'none'` dan `X-Frame-Options: DENY`.
- **Data rusak/diubah**: hash SHA-256 jadwal dicek sebelum dipakai; pemberitahuan divalidasi per kolom.
- **Transport**: HSTS satu tahun, `upgrade-insecure-requests`, `Referrer-Policy: no-referrer`,
  `Permissions-Policy` mematikan kamera, mikrofon, dll. Lokasi hanya untuk situs ini, diminta saat tombol Stasiun Terdekat ditekan, dihitung di perangkat, dan tidak disimpan atau dikirim.
- **Rantai pasok**: satu pustaka runtime, Leaflet, disimpan di repo (`src/vendor/`) dan disajikan dari situs sendiri; npm hanya untuk alat build dan uji. Keutuhan Leaflet dijaga `tests/security.test.js`; `npm audit` dan Dependabot tidak memantaunya, jadi periksa celahnya di NVD sesekali.
- **Kunjungan**: Vercel Web Analytics menghitung jumlah kunjungan. Rute di belakang `#` dibuang sebelum dikirim (`privateVisits` di `boot.js`).
- **Pihak luar lain**: gambar peta dari `tile.openstreetmap.org`, saat peta tampil (menu Peta dan di atas formulir di ponsel; langsung di layar lebar). Server OSM menerima alamat IP pengguna, area peta yang dilihat (di atas formulir: sekitar stasiun asal), dan nama situs (tanpa rute).
- **Pelaporan celah**: `/.well-known/security.txt`.

## Batasan

- Aplikasi tidak menampilkan tarif. Tabel jarak hanya dipakai untuk membuat dan memeriksa data, dan tidak ikut dikirim ke pengguna (jarak terpendek di jaringan; beberapa ruas, seperti Maja–Rangkasbitung dan Lin Tanjung Priok, memakai nilai perkiraan).
- Posisi KA di peta adalah perkiraan dari Gapeka, bukan GPS. KA dianggap melaju rata di antara dua perhentian.
- Gangguan dan keterlambatan hari ini tidak tampil.
- Daftar libur nasional diisi manual sampai akhir 2027; tambahkan tahun berikutnya setelah SKB terbit.
