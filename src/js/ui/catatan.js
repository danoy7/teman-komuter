// ===== Catatan Perjalanan: halaman tersendiri, diisi Mode Perjalanan setiap kali tiba =====
// Satu catatan: [tanggal, asal, tujuan, menit di kereta, KA?]. KA: [[nomor, lin, asal, tujuan, berangkat, tiba]];
// catatan dari versi sebelumnya tanpa KA, dan tetap terbaca. Semua angka dihitung dari catatan ini, tidak ada yang dikira-kira.
const HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const sah = (x) =>
  Array.isArray(x) &&
  /^\d{4}-\d\d-\d\d$/.test(x[0]) &&
  Date.parse(x[0]) > 0 && // tanggal yang tidak ada, mis. bulan ke-13
  isSt(x[1]) &&
  isSt(x[2]) &&
  x[3] > 0;
// KA yang isinya rusak diabaikan; perjalanannya sendiri tetap dihitung
const kaSah = (k) =>
  Array.isArray(k) &&
  k.length > 0 &&
  k.every((z) => Array.isArray(z) && own(LINES, z[1]) && z[4] >= 0 && z[5] >= z[4]);
const BATAS = 2000; // sekitar tiga tahun pulang pergi setiap hari kerja
const semuaCatatan = () =>
  daftar('catat')
    .filter(sah)
    .map((x) => (x[4] && !kaSah(x[4]) ? x.slice(0, 4) : x))
    .sort((p, q) => (p[0] < q[0] ? -1 : +(p[0] > q[0])));
const jumlah = (l) => l.reduce((s, x) => s + x[3], 0);
const kePekan = (iso) => (new Date(iso + 'T00:00Z').getUTCDay() + 6) % 7;
// Lama yang tidak terbelah di ujung baris
const lama1 = (m) => dm(m).replace(/ /g, '\u00a0');
const rel = (a, b) => `${esc(N[a])} → ${esc(N[b])}`;
let bulan = ''; // yang ditampilkan: bulan '2026-12', atau tahun '2026'
let versiCatat = 0; // bertambah setiap kali catatannya berubah
let tgl = ''; // tanggal yang dipilih

$('vh').insertAdjacentHTML(
  'beforebegin',
  '<section id="vk" hidden aria-label="Catatan Perjalanan"><h2 class="vt" tabindex="-1">Catatan Perjalanan</h2><div id="kk"></div><button class="lnk" type="button" id="kc">‹ Cari Jadwal</button></section>',
);
VW.push('vk');
viewEnd('vk');
$('o').insertAdjacentHTML(
  'afterend',
  '<div id="kt" hidden></div><button type="button" id="kb"></button>',
);
$('kb').onclick = () => bukaCatatan('', $('kb').dataset.k);
$('kc').onclick = () => showV('vc');
function bukaCatatan(iso, kilas) {
  tgl = iso || semuaCatatan().at(-1)?.[0] || '';
  bulan = kilas || (tgl || opDate()).slice(0, 7);
  if (kilas) {
    LS.set('kilas', kilas);
    catatUi(); // tawarannya sudah dibuka: kembali menjadi baris biasa
  }
  buku();
  showV('vk');
}
const simpanCatat = (l) => {
  if (!LS.set('catat', l.slice(-BATAS)))
    pesan('Catatan tidak tersimpan: penyimpanan penuh atau diblokir.');
  versiCatat++;
  catatUi();
};

const catat = (x) => sah(x) && x[3] < 600 && simpanCatat([...daftar('catat'), x]);
// Aplikasi ditutup sebelum tiba: belum tentu jadi naik, jadi ditanyakan dahulu (satu pertanyaan, yang terakhir)
function tanyakan(x) {
  if (sah(x) && x[3] < 600) LS.set('tanya', x);
}
// Menghapus satu catatan, selalu dapat diurungkan
function buang(x, teks) {
  const lama = daftar('catat');
  // Dicocokkan tanpa KA-nya bila KA itu rusak dan tadi diabaikan
  const isi = JSON.stringify(x);
  const k = letakAkhir(
    lama,
    (y) => isi == JSON.stringify(y) || (!x[4] && sah(y) && isi == JSON.stringify(y.slice(0, 4))),
  );
  if (k < 0) return;
  simpanCatat(lama.filter((_, i) => i != k));
  pesan(teks, () => simpanCatat(lama));
}

// Baris di Cari Jadwal: selalu ada, supaya catatannya mudah ditemukan
const GB =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h11a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2V5a1 1 0 0 1 1-1zM5 18a2 2 0 0 1 2-2h12M9 8h6M9 11h4"/></svg>';
function catatUi() {
  const l = semuaCatatan();
  const ini = l.filter((x) => x[0].slice(0, 7) == opDate().slice(0, 7));
  const akhir = l.at(-1);
  const kilas = kilasBaru(l);
  const r = kilas && ruteUtama(l.filter((x) => x[0].startsWith(kilas)))[0];
  $('kb').dataset.k = kilas;
  $('kb').classList.toggle('ct-kil', !!kilas);
  $('kb').innerHTML =
    `${GB}<span><b>${kilas ? `Kilas ${namaMasa(kilas)}` : 'Catatan Perjalanan'}</b><small>${
      kilas
        ? `Paling sering ${esc(N[r.a])} ⇄ ${esc(N[r.b])}`
        : ini.length
          ? `${ini.length} perjalanan bulan ini`
          : akhir
            ? `Terakhir ${rel(akhir[1], akhir[2])}, ${fdate(akhir[0]).replace(/ \d{4}$/, '')}`
            : 'Terisi sendiri setiap kali Anda tiba'
    }</small></span><i class="chv ct-kn" aria-hidden="true"></i>`;
  if (!$('vk').hidden) buku();
  // Perjalanan yang belum pasti jadi
  const t = LS.get('tanya', null);
  const ada = sah(t);
  $('kt').hidden = !ada;
  $('kt').innerHTML = ada
    ? `<p>Jadi naik <b>${rel(t[1], t[2])}</b> pada ${dateShort(t[0])}?</p><div class="ja"><button type="button" class="ghost" data-j="1">Ya, Catat</button><button type="button" class="ghost" data-j="">Tidak</button></div>`
    : '';
  tibaUi();
}
$('kt').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const x = LS.get('tanya', null);
  LS.set('tanya', null);
  if (b.dataset.j) catat(x);
  else catatUi();
  $('kb').focus({ preventScroll: true });
};

// ---- Kilas: rangkuman bulan lalu (tanggal 1–7) atau tahun lalu (sepanjang Januari), ditawarkan sekali ----
const namaMasa = (m) =>
  m.length == 4
    ? m
    : fdate(m + '-01')
        .slice(2)
        .replace(/ \d{4}$/, '');
const bulanDi = (l, th) =>
  new Set(l.filter((x) => x[0].startsWith(th)).map((x) => x[0].slice(0, 7))).size;
function kilasBaru(l) {
  const [y, m, d] = opDate().split('-').map(Number);
  const sudah = LS.get('kilas', '');
  const th = String(y - 1);
  if (m == 1 && bulanDi(l, th) > 1) return sudah == th ? '' : th;
  const lalu = geserB(opDate().slice(0, 7), -1);
  return d < 8 && sudah != lalu && l.filter((x) => x[0].startsWith(lalu)).length > 4 ? lalu : '';
}
function geserB(b, d) {
  const t = new Date(b + '-01T00:00Z');
  t.setUTCMonth(t.getUTCMonth() + d);
  return t.toISOString().slice(0, 7);
}
// Rute dihitung untuk dua arah sekaligus; arah yang ditulis adalah perjalanan pertamanya, biasanya dari rumah
function ruteUtama(l) {
  const per = new Map();
  for (const [, a, b] of l) {
    const c = [a, b].sort().join();
    if (per.has(c)) per.get(c).n++;
    else per.set(c, { a, b, n: 1 });
  }
  return [...per.values()].sort((p, q) => q.n - p.n);
}

// ---- Halaman ----
const perHari = (l) => {
  const h = {};
  for (const x of l) (h[x[0]] ||= []).push(x);
  return h;
};
const pindahMasa = (ke, ada, tanda, teks) =>
  `<button type="button" data-b="${ke}" aria-label="${teks}"${ada ? '' : ' disabled'}>${tanda}</button>`;
function buku() {
  const semua = semuaCatatan();
  const k = $('kk');
  if (!semua.length) {
    k.innerHTML = `<div class="ct-ks ct-ksk"><small>Halaman pertama</small><b class="ct-kj">Belum ada perjalanan</b><div class="posg ct-kg" style="--lc:var(--pri)"><b style="--v:0"></b><b style="--v:1"></b><i style="--v:0">${KRL}</i></div><p>Buka satu jadwal, lalu ketuk <b>Mulai Perjalanan</b>. Sesudah tiba, perjalanan Anda tercatat di sini.</p></div><p class="ct-kn2">Hanya tersimpan di perangkat ini.</p>`;
    return;
  }
  const th = bulan.slice(0, 4);
  const tahunan = bulan.length == 4;
  const ini = semua.filter((x) => x[0].startsWith(bulan));
  const [awal, sini] = [semua[0][0], opDate()].map((x) => x.slice(0, bulan.length));
  const masa = tahunan ? 'Tahun' : 'Bulan';
  const [lalu, nanti] = [-1, 1].map((d) => (tahunan ? String(+th + d) : geserB(bulan, d)));
  const nama = tahunan ? th : fdate(bulan + '-01').slice(2);
  const kaki = tahunan
    ? `<button type="button" class="ghost ct-kthn" data-b="${semua[letakAkhir(semua, (x) => x[0].startsWith(th))]?.[0].slice(0, 7) || sini}">Lihat per Bulan</button>`
    : bulanDi(semua, th) > 1
      ? `<button type="button" class="ghost ct-kthn" data-b="${th}">Lihat Tahun ${th}</button>`
      : '';
  k.innerHTML = `<div class="ct-kb1">${pindahMasa(lalu, lalu >= awal, '‹', masa + ' sebelumnya')}<h3 aria-live="polite">${nama}</h3>${pindahMasa(nanti, nanti <= sini, '›', masa + ' berikutnya')}</div>
<div class="ct-kw"><div>${sampul(ini, semua)}</div>
<div>${tahunan ? bulanBulan(ini, th) : kalender(ini, nama)}${kaki}</div></div>
<section class="ct-kl ct-jj" id="kj"></section>
<p class="ct-kn2">Sejak ${fdate(semua[0][0])}: ${semua.length} perjalanan. Dicatat dari Mode Perjalanan menurut jadwal dan hanya tersimpan di perangkat ini.</p>
<div id="kx"><button type="button" class="ghost" data-x="1">Hapus Semua Catatan</button></div>`;
  if (!tahunan) rinci();
  jejak(semua);
}
// Sampul: jumlah perjalanan, rute utama, dan paling banyak tiga kalimat
function sampul(ini, semua) {
  const nm = namaMasa(bulan);
  const kepala = (judul, isi) =>
    `<div class="ct-ks"><small>${nm} Anda</small><b class="ct-kj">${judul}</b>${isi}</div>`;
  if (!ini.length)
    return opDate().startsWith(bulan)
      ? kepala(
          'Halaman baru',
          `<p>Perjalanan pertama ${bulan.length == 4 ? 'tahun' : 'bulan'} ini akan tampil di sini.</p>`,
        )
      : kepala(
          'Tidak ada perjalanan',
          `<p>Tidak ada perjalanan yang tercatat pada ${bulan.length == 4 ? 'tahun' : 'bulan'} ini.</p>`,
        );
  const hari = perHari(ini);
  const [r] = ruteUtama(ini);
  const nh = Object.keys(hari).length;
  return `${kepala(
    `${ini.length} perjalanan${ini.length > 1 ? ` dalam ${nh} hari` : ''}`,
    `<button type="button" class="ct-kr" data-a="${r.a}" data-z="${r.b}" aria-label="Cari jadwal ${esc(N[r.a])} dan ${esc(N[r.b])}. Rute utama, ${r.n} perjalanan"><span class="ct-kp"><b>${esc(N[r.a])}</b><b>${esc(N[r.b])}</b></span><span class="posg ct-kg" style="--lc:${linRute(ini, r)}"><b style="--v:0"></b><b style="--v:1"></b><i style="--v:1">${KRL}</i></span><small>Rute utama, ${r.n} perjalanan</small></button><small>${lama1(jumlah(ini))} di kereta menurut jadwal</small>`,
  )}<ul class="ct-kf">${kisah(semua, ini, hari)
    .map((x) => `<li>${x}</li>`)
    .join('')}</ul>`;
}
// Satu kereta kecil per perjalanan; lebih dari tiga ditulis dengan angka
const keretaKecil = (n) => (n > 3 ? `<em>${n}×</em>` : `<i>${'<u></u>'.repeat(n)}</i>`);
function kalender(ini, nama) {
  const hari = perHari(ini);
  const [y, m] = bulan.split('-').map(Number);
  if (!tgl.startsWith(bulan) || !hari[tgl]) tgl = Object.keys(hari).at(-1) || '';
  const sel = Array.from({ length: new Date(Date.UTC(y, m, 0)).getUTCDate() }, (_, i) => {
    const iso = `${bulan}-${String(i + 1).padStart(2, '0')}`;
    const n = hari[iso]?.length || 0;
    const kini = iso == opDate();
    return `<button type="button" data-t="${iso}" aria-label="${dateShort(iso)}${kini ? ', hari ini' : ''}, ${n ? n + ' perjalanan' : 'tidak ada perjalanan'}" aria-pressed="${iso == tgl}"${n ? '' : ' disabled'}${kini ? ' class="kini"' : ''}${i ? '' : ` style="grid-column:${kePekan(iso) + 1}"`}><span>${i + 1}</span>${keretaKecil(n)}</button>`;
  }).join('');
  return `<div class="ct-kl"><div class="ct-kh" aria-hidden="true">${HARI.map((h) => `<span>${h.slice(0, 3)}</span>`).join('')}</div><div class="ct-kt" role="group" aria-label="Kalender perjalanan ${nama}">${sel}</div>${ini.length ? '<p class="ct-kk1"><u></u> satu perjalanan</p>' : ''}<div id="kd" aria-live="polite"></div></div>`;
}
// Dua belas bulan dalam setahun; ketuk untuk membuka bulannya
function bulanBulan(ini, th) {
  const n = Array.from({ length: 12 }, (_, i) => {
    const b = `${th}-${String(i + 1).padStart(2, '0')}`;
    return [b, ini.filter((x) => x[0].startsWith(b)).length];
  });
  const top = Math.max(1, ...n.map((x) => x[1]));
  return `<div class="ct-kl ct-kbl" role="group" aria-label="Perjalanan per bulan, ${th}">${n
    .map(
      ([b, j]) =>
        `<button type="button" data-b="${b}" aria-label="${namaMasa(b)}, ${j ? j + ' perjalanan' : 'tidak ada perjalanan'}"${j ? '' : ' disabled'}><span>${namaMasa(b).slice(0, 3)}</span><b>${j || '–'}</b><i style="--t:${Math.round((j / top) * 100)}%"></i></button>`,
    )
    .join('')}</div>`;
}
// Warna linnya hanya bila nomor KA-nya tercatat dan perjalanannya tanpa pindah KA
const linRute = (l, r) => {
  const x =
    l[
      letakAkhir(
        l,
        (z) => z[4]?.length == 1 && [z[1], z[2]].sort().join() == [r.a, r.b].sort().join(),
      )
    ];
  return x ? lc(x[4][0][1]) : 'var(--pri)';
};
// Paling banyak tiga kalimat, semuanya dihitung dari catatan
function kisah(semua, ini, hari) {
  const o = [];
  const tahunan = bulan.length == 4;
  // Stasiun yang baru pertama kali tercatat
  const dulu = semua.filter((x) => x[0] < ini[0][0].slice(0, bulan.length));
  const ke = (l) => new Set(l.flatMap((x) => [x[1], x[2]]));
  if (dulu.length) {
    const kenal = ke(dulu);
    const baru = [...ke(ini)].filter((c) => !kenal.has(c)).map((c) => `<b>${esc(N[c])}</b>`);
    if (baru.length)
      o.push(
        `Pertama kali tercatat di ${baru.length > 2 ? `${baru.slice(0, 2).join(', ')}, dan ${baru.length - 2} stasiun lain` : baru.join(' dan ')}`,
      );
  } else if (tahunan)
    o.push(`Catatan pertama Anda <b>${dateShort(ini[0][0])}</b>: ${rel(ini[0][1], ini[0][2])}`);
  const d = Object.keys(hari);
  if (d.length > 4) {
    // Disebut hanya bila bedanya jelas
    const w = HARI.map((h, i) => [
      h,
      d.filter((x) => kePekan(x) == i).reduce((s, x) => s + hari[x].length, 0),
    ]).sort((p, q) => q[1] - p[1]);
    if (w[0][1] > w[1][1] + 1) o.push(`Paling sering naik KA pada hari <b>${w[0][0]}</b>`);
    const [t, l] = Object.entries(hari).sort((p, q) => jumlah(q[1]) - jumlah(p[1]))[0];
    o.push(`Paling lama di kereta <b>${dateShort(t)}</b>, ${lama1(jumlah(l))}`);
  }
  // Dibandingkan sampai tanggal yang sama, supaya bulan yang belum selesai tidak tampak kurang
  if (!tahunan) {
    const lalu = geserB(bulan, -1);
    const jalan = opDate().startsWith(bulan);
    const n = semua.filter(
      (x) => x[0].startsWith(lalu) && (!jalan || x[0].slice(8) <= opDate().slice(8)),
    ).length;
    if (n)
      o.push(`${jalan ? 'Sampai tanggal yang sama bulan' : 'Bulan'} lalu: <b>${n} perjalanan</b>`);
  }
  return o.slice(0, 3);
}
function rinci() {
  const l = semuaCatatan().filter((x) => x[0] == tgl);
  $('kd').innerHTML = !l.length
    ? ''
    : `<h4>${dateShort(tgl)}</h4><ul>${l
        .map(
          (x, i) =>
            `<li><div>${x[4] ? `<b>${fm(x[4][0][4])}–${fm(x[4].at(-1)[5])}</b>` : ''}<span>${rel(x[1], x[2])}</span><small>${x[4] ? x[4].map((z) => `${ico(z[1], 'sm')}KA ${noKa(z[0])}`).join(' ') : ''}<span>${lama1(x[3])}</span></small></div><button type="button" data-h="${i}" aria-label="Hapus catatan ${rel(x[1], x[2])}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12M10.5 10.5v5M13.5 10.5v5"/></svg></button></li>`,
        )
        .join('')}</ul>`;
}
// ---- Jejak Stasiun: semua stasiun tempat pengguna pernah naik atau turun, pada bentuk jaringan yang sebenarnya ----
async function jejak(semua) {
  const n = {};
  for (const x of semua) for (const c of [x[1], x[2]]) n[c] = (n[c] || 0) + 1;
  const l = Object.entries(n).sort((p, q) => q[1] - p[1]);
  const isi = (peta) =>
    ($('kj').innerHTML =
      `<h3>Jejak Stasiun</h3><p>Pernah naik atau turun di ${l.length} stasiun</p>${peta}<ul>${l
        .slice(0, 5)
        .map(([c, k]) => `<li><b>${esc(N[c])}</b> ${k} kali</li>`)
        .join('')}${l.length > 5 ? `<li>dan ${l.length - 5} stasiun lain</li>` : ''}</ul>`);
  isi('');
  // Tanpa sinyal dan petanya belum pernah dibuka: daftarnya saja sudah cukup
  const g = await geoData().catch(() => null);
  if (!g || !$('kj')) return;
  const P = ([y, x]) => [x * Math.cos(0.11), -y]; // bujur diciutkan menurut lintang Jakarta
  const ada = l.filter(([c]) => g.stations[c]).map(([c, k]) => [c, k, ...P(g.stations[c])]);
  if (!ada.length) return;
  // Bingkai 320 satuan: memuat semua jejak dengan ruang untuk namanya
  const [W, H, TEPI] = [320, 220, 56];
  const [xs, ys] = [2, 3].map((i) => ada.map((a) => a[i]));
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const s = Math.min(
    (W - 2 * TEPI) / Math.max(x1 - x0, 0.06),
    (H - 2 * 28) / Math.max(y1 - y0, 0.04),
  );
  const ke = ([x, y]) => [W / 2 + (x - (x0 + x1) / 2) * s, H / 2 + (y - (y0 + y1) / 2) * s];
  const rel = Object.values(g.tracks)
    .map((t) =>
      t.map((q) =>
        ke(P(q))
          .map((v) => v.toFixed(1))
          .join(' '),
      ),
    )
    .map((t) => 'M' + t.join('L'))
    .join('');
  const kotak = [];
  const tindih = (k) =>
    k[0] < 2 ||
    k[2] > W - 2 ||
    k[1] < 2 ||
    k[3] > H - 2 ||
    kotak.some((q) => k[0] < q[2] && q[0] < k[2] && k[1] < q[3] && q[1] < k[3]);
  const titik = ada.map(([c, k, x, y]) => {
    const r = 4 + 3 * Math.sqrt(k / ada[0][1]);
    const [a, b] = ke([x, y]);
    kotak.push([a - r, b - r, a + r, b + r]);
    return [c, a, b, r];
  });
  // Nama di kanan, kiri, atas, atau bawah titiknya; yang tetap bertindih cukup ada di daftar
  const nama = titik.map(([c, a, b, r]) => {
    const p = N[c].length * 7.2 + 4;
    for (const [dx, dy, j] of [
      [r + 4, 4.5, 'start'],
      [-r - 4, 4.5, 'end'],
      [0, -r - 5, 'middle'],
      [0, r + 14, 'middle'],
    ]) {
      const kiri = a + dx - (j == 'end' ? p : j == 'middle' ? p / 2 : 0);
      const q = [kiri, b + dy - 11, kiri + p, b + dy + 3];
      if (tindih(q)) continue;
      kotak.push(q);
      return `<text x="${(a + dx).toFixed(1)}" y="${(b + dy).toFixed(1)}" text-anchor="${j}">${esc(N[c])}</text>`;
    }
    return '';
  });
  isi(
    `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="${rel}"/>${titik.map(([, a, b, r]) => `<circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="${r.toFixed(1)}"/>`).join('')}${nama.join('')}</svg><small>Makin sering, makin besar titiknya. Jalur rel © Kontributor OpenStreetMap</small>`,
  );
}
$('kk').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.b) {
    bulan = d.b;
    const teks = b.getAttribute('aria-label');
    buku();
    const f = teks && $('kk').querySelector(`.ct-kb1 [aria-label="${teks}"]:enabled`);
    (f || $('vk').querySelector('.vt')).focus({ preventScroll: true });
    // Dari tombol di bawah kalender: mulai lagi dari sampulnya
    if (!b.closest('.ct-kb1')) scroller().scrollTop = 0;
  } else if (d.t) {
    tgl = d.t;
    $('kk')
      .querySelectorAll('[data-t]')
      .forEach((x) => x.setAttribute('aria-pressed', x == b));
    rinci();
  } else if (d.a) {
    const r = arah({ a: d.a, b: d.z });
    setRoute(r.a, r.b);
    showV('vc');
    searchNow();
  } else if (d.h) {
    const x = semuaCatatan().filter((z) => z[0] == tgl)[d.h];
    buang(x, `Catatan ${N[x[1]]} → ${N[x[2]]} dihapus.`);
    // Fokus papan ketik tetap di halaman: ke tanggalnya, atau ke judul bila tanggal itu kini kosong
    (
      $('kk').querySelector('[data-t][aria-pressed=true]:enabled') || $('vk').querySelector('.vt')
    ).focus({ preventScroll: true });
  } else if (d.x) {
    const n = semuaCatatan().length;
    $('kx').innerHTML =
      d.x == 1
        ? `<p>Hapus ${n} perjalanan dari perangkat ini?</p><button type="button" class="ghost ct-kz" data-x="3">Hapus ${n} Catatan</button><button type="button" class="ghost" data-x="2">Batal</button>`
        : '<button type="button" class="ghost" data-x="1">Hapus Semua Catatan</button>';
    if (d.x == 3) {
      const lama = daftar('catat');
      simpanCatat([]);
      pesan('Semua catatan dihapus.', () => simpanCatat(lama));
      $('vk').querySelector('.vt').focus({ preventScroll: true });
    } else $('kx').querySelector('button:last-child').focus({ preventScroll: true });
  }
});

// ---- Saat tiba: perjalanan yang baru saja tercatat masuk ke pekan ini ----
function tibaUi() {
  const e = $('jct');
  if (!e) return; // Mode Perjalanan belum tersusun
  const tiba = trip?.c && tripState(trip.legs, trip.late, tpNow()).f == 'tiba';
  const kunci = tiba ? JSON.stringify(trip.c) + versiCatat : '';
  if (e.dataset.k == kunci) return;
  e.dataset.k = kunci;
  const isi = JSON.stringify(trip?.c);
  const x =
    tiba &&
    semuaCatatan()
      .filter((y) => JSON.stringify(y) == isi)
      .at(-1);
  e.hidden = !x;
  if (!x) return;
  const l = semuaCatatan();
  const n = l.filter((y) => y[0].slice(0, 7) == x[0].slice(0, 7)).length;
  const sen = new Date(new Date(x[0] + 'T00:00Z') - kePekan(x[0]) * 864e5);
  const pekan = HARI.map((h, i) => {
    const iso = new Date(+sen + i * 864e5).toISOString().slice(0, 10);
    const c = l.filter((y) => y[0] == iso).length;
    return `<span${iso == x[0] ? ' class="kini"' : ''}><small>${h.slice(0, 3)}</small><i>${c > 3 ? `<em>${c}×</em>` : '<u></u>'.repeat(c)}</i></span>`;
  }).join('');
  e.innerHTML = `<b>${l.length == 1 ? 'Perjalanan pertama Anda tercatat' : `Tercatat: perjalanan ke-${n} bulan ini`}</b><p>${rel(x[1], x[2])}, ${lama1(x[3])} di kereta menurut jadwal</p><div class="ct-kq" aria-hidden="true">${pekan}</div><div class="ja"><button type="button" class="ghost" id="jcl">Lihat Catatan</button><button type="button" class="ghost" id="jcb">Hapus dari Catatan</button></div>`;
  $('jcl').onclick = () => bukaCatatan(x[0]);
  $('jcb').onclick = () => {
    buang(x, 'Perjalanan ini dihapus dari catatan.');
    $('jh').focus({ preventScroll: true });
  };
}
