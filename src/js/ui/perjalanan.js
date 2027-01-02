// ===== Mode Perjalanan (berkas terpisah, dimuat oleh ui/jalan.js) =====
// Menuntun penumpang selama perjalanan: naik di mana, berapa stasiun lagi, kapan bersiap turun, pindah ke
// mana, dan KA pengganti bila tertinggal. Semuanya dihitung dari jadwal, bukan dari lokasi ponsel.
let trip = null; // { d: tanggal hari operasi, legs: [{ t, i, j }], late: [menit] }
let nets = null; // jaringan jadwal hari ini untuk mencari KA pengganti
let was = ''; // tahap terakhir, untuk getar saat berganti
let lock = null; // kunci layar menyala
let wantLock = false;
const code = (l, k) => l.t.st[k][0];
const time = (l, k) => l.t.st[k][1];
// KA dengan semua waktunya digeser d menit (keterlambatan), untuk daftar stasiunnya
const shift = (t, d) =>
  d ? { ...t, tl: d, st: t.st.map(([c, m, ...x]) => [c, m == null ? m : m + d, ...x]) } : t;
const today = () => [T, TC].flatMap((x) => forDay(x, dayType(), opDate()));
const goal = () => {
  const l = trip.legs[trip.legs.length - 1];
  return code(l, l.j);
};

// ---- Tampilan: satu halaman tersendiri dan satu baris di Cari Jadwal ----
$('vh').insertAdjacentHTML(
  'beforebegin',
  `<section id="vj" hidden aria-label="Mode Perjalanan">
<h2 class="vt" id="jh" tabindex="-1"></h2>
<div id="jx">
<div class="jp" id="jp"><b id="jt" role="status"></b><p id="js"></p><div id="jo"><span class="posg" id="jg" aria-hidden="true"></span><span id="jz"></span></div><p id="jf"></p></div>
<div id="jw"></div>
<div class="jl" id="jl" role="group" aria-label="Keterlambatan KA"><span id="jq"></span><button type="button" data-n="-1" aria-label="Kurangi 1 menit">−</button><output id="jn"></output><button type="button" data-n="1" aria-label="Tambah 1 menit">+</button><div id="jy"></div></div>
<div id="jct" hidden></div><div class="ja"><button class="ghost" id="jk" type="button" aria-pressed="false">Jaga Layar Menyala</button><button class="ghost" id="je" type="button">Akhiri Perjalanan</button><button class="ghost" id="jr" type="button">Terlewat atau salah KA?</button></div>
<div class="r jr" id="jd"></div>
<p class="n">Perkiraan menurut jadwal, bukan GPS. Biarkan aplikasi terbuka dan tetap perhatikan pengumuman di kereta dan stasiun.</p>
</div>
<button class="lnk" id="jc" type="button">‹ Cari Jadwal</button>
</section>`,
);
// Terlihat di semua menu, kecuali saat halamannya sendiri terbuka (css/perjalanan.css)
$('mn').insertAdjacentHTML(
  'afterend',
  '<button id="jb" type="button" hidden></button><div id="ju" role="status"></div>',
);
VW.push('vj');
viewEnd('vj');
// Digambar lagi sesudah tampil: penanda posisi KA butuh letak daftar stasiunnya.
const tampil = (...x) => {
  showV('vj', ...x);
  draw();
};
$('jb').onclick = () => tampil();
$('jc').onclick = () => showV('vc');
$('je').onclick = () => {
  const lama = potret();
  const layar = wantLock;
  const selesai = tripState(trip.legs, trip.late, tpNow()).f == 'tiba';
  stop();
  showV('vc');
  if (selesai) return;
  pesan('Perjalanan diakhiri.', () => {
    pulih(lama);
    if (layar) $('jk').click();
    tampil();
  });
};
// Penumpang turun lebih awal, terlewat stasiun, atau salah KA: rute baru dari stasiun tempat ia berada
$('jr').onclick = () =>
  openPicker(
    'Stasiun Anda Sekarang',
    '',
    goal(),
    (c) => {
      if (!trip) return;
      const b = goal();
      const j = backup(bestJourney, jaring(c, b), c, b, Math.ceil(tpNow()) + PINDAH);
      if (!j) return pesan(`Tidak ada KA lagi dari ${N[c]} ke ${N[b]} hari ini.`);
      const lama = potret();
      // Perjalanan yang sudah tercatat tidak dicatat dua kali
      trip = { ok: trip.ok, c: trip.c, d: trip.d, legs: j.legs, late: [] };
      segar();
      pesan(`Rute baru dari ${N[c]}.`, () => pulih(lama));
    },
    goal(),
  );
$('jk').hidden = !navigator.wakeLock;
$('jk').onclick = () => {
  wantLock = !wantLock;
  awake();
};
async function awake() {
  $('jk').setAttribute('aria-pressed', wantLock);
  $('jk').classList.toggle('on', wantLock);
  try {
    if (!wantLock) await lock?.release();
    else if (!document.hidden) lock = await navigator.wakeLock.request('screen');
  } catch (e) {
    wantLock = false; // ditolak, mis. mode hemat daya
    $('jk').setAttribute('aria-pressed', false);
    $('jk').classList.remove('on');
  }
}

// ---- Satu baris pesan di atas menu, dengan Urungkan selama 6 detik ----
let habisPesan = 0;
function pesan(teks, batal) {
  const e = $('ju');
  const tutup = () => {
    // Tombolnya sedang dipilih dengan papan ketik: jangan hilang dari bawah jari
    if (e.contains(document.activeElement)) return (habisPesan = setTimeout(tutup, 2000));
    e.innerHTML = '';
  };
  clearTimeout(habisPesan);
  e.innerHTML = teks
    ? `<span>${esc(teks)}</span>${batal ? '<button type="button">Urungkan</button>' : ''}`
    : '';
  if (!teks) return;
  habisPesan = setTimeout(tutup, 6000);
  if (batal)
    e.lastChild.onclick = () => {
      pesan();
      batal();
      $('jh').focus({ preventScroll: true });
    };
}
const potret = () => ({ ...trip, legs: [...trip.legs], late: [...trip.late] });
// Rutenya baru saja diganti: jaringan pencarian dan tahapnya dihitung lagi
function segar() {
  nets = null;
  was = '';
  save();
  draw();
}
function pulih(lama) {
  trip = lama;
  segar();
}

// ---- Data ----
// Isi Catatan Perjalanan untuk perjalanan ini (ui/catatan.js)
const catatanKu = () => {
  const ka = trip.legs.map((l) => [
    l.t.no,
    l.t.line,
    code(l, l.i),
    code(l, l.j),
    time(l, l.i),
    time(l, l.j),
  ]);
  return [trip.d, ka[0][2], goal(), ka.reduce((s, z) => s + z[5] - z[4], 0), ka];
};
const save = () =>
  LS.set(
    'jalan',
    trip && {
      ok: trip.ok,
      m: trip.legs.reduce((x, l) => x + time(l, l.j) - time(l, l.i), 0),
      d: trip.d,
      late: trip.late,
      tahan: trip.tahan,
      c: trip.c,
      legs: trip.legs.map((l) => [l.t.no, l.i, l.j, code(l, l.i), code(l, l.j)]),
      x: catatanKu(),
    },
  );
function load() {
  try {
    const s = LS.get('jalan', null);
    if (s.d != opDate()) {
      // Aplikasi ditutup sebelum tiba dan baru dibuka hari berikutnya
      if (!s.ok) tanyakan(s.x || [s.d, s.legs[0][3], s.legs[s.legs.length - 1][4], s.m]);
      LS.set('jalan', null);
      return null;
    }
    const by = new Map(today().map((t) => [t.no, t]));
    const legs = s.legs.map(([no, i, j, a, b]) => {
      const l = { t: by.get(no), i, j };
      // Jadwal bisa berganti sejak disimpan
      if (code(l, i) != a || code(l, j) != b || !(time(l, i) < time(l, j))) throw 0;
      return l;
    });
    return legs.length
      ? { ok: s.ok, c: s.c, d: s.d, legs, late: s.late.map((x) => +x || 0), tahan: s.tahan }
      : null;
  } catch (e) {
    return null;
  }
}
function stop() {
  trip = nets = null;
  if (wantLock) {
    wantLock = false;
    awake();
  }
  save();
  draw();
}
function start(legs) {
  trip = { d: opDate(), legs, late: [] };
  pesan();
  segar();
  tampil();
  if (!save())
    pesan('Penyimpanan penuh atau diblokir. Jangan tutup aplikasi agar panduan tetap ada.');
}
const jaring = (a, b) => {
  const ts = today().filter(useful(a, b));
  return [network(ts, detour(a, b)), network(ts)];
};
const mine = () => (nets ||= jaring(code(trip.legs[0], trip.legs[0].i), goal()));

// "KA 1203 pukul 07.50, tiba 08.22 (pindah di Citayam)"
const say = (j) => {
  const [f, x] = j.legs;
  return `<b>KA ${noKa(f.t.no)} pukul ${fm(j.dep)}</b>, tiba di ${esc(N[code(j.legs[j.legs.length - 1], j.legs[j.legs.length - 1].j)])} pukul ${fm(j.arr)}${x ? ` (pindah di ${esc(N[code(x, x.i)])})` : ''}`;
};
const none = 'tidak ada KA pengganti lagi hari ini';

// ---- Jangan salah naik ----
// KA yang berangkat sebelum KA penumpang dari stasiun yang sama ke arah yang sama, tetapi tidak sampai, atau baru
// sampai sesudah memutar. Dicari dalam 15 menit sebelum KA-nya; n: menit sekarang.
function tertukar(l, n) {
  const [a, m] = l.t.st[l.i];
  const b = code(l, l.j);
  const ok = useful(a, b);
  const ke = lanjut(l.t, l.i);
  const hari = [T, TC].map((x) => forDay(x, dayType(), viewDate()).filter(ok));
  const sampai = (t, i) => t.st.find((s, k) => k > i && s[0] == b && s[1] != null)?.[1];
  return hari[0]
    .map((t) => [
      t,
      t.st.findIndex(([c, x]) => c == a && x != null && x >= n && x >= m - 15 && x < m),
    ])
    .filter(([t, i]) => i >= 0 && lanjut(t, i) == ke)
    .map(([t, i]) => ({
      t,
      i,
      y: [t, ...hari[1].filter((c) => c.legs[0].no == t.no)]
        .map((x) => sampai(x, i))
        .find((x) => x),
    }))
    .filter((z) => !(z.y <= time(l, l.j) + 10))
    .sort((x, y) => y.t.st[y.i][1] - x.t.st[x.i][1])
    .slice(0, 2)
    .reverse();
}
const awas = (l, n) => {
  const z = tertukar(l, n);
  if (!z.length) return '';
  const b = esc(N[code(l, l.j)]);
  return `<div class="awas">${IC.info}<div><b>Jangan salah naik</b>${z
    .map(({ t, i, y }) => {
      const v = lewat(t, i, t.st.length);
      const sama = dst(t) == dst(l.t.legs ? l.t.legs[0] : l.t);
      return `<p><b>KA ${noKa(t.no)}</b> pukul ${fm(time({ t }, i))}${sama ? ' juga' : ''} ke ${esc(dst(t))}${y ? `, tetapi memutar lewat ${esc(N[v] || 'jalur lain')} dan baru tiba di ${b} pukul ${fm(y)}` : ` dan tidak sampai ${b}`}.</p>`;
    })
    .join('')}</div></div>`;
};
// ---- Sudah di dalam KA: KA yang sedang berjalan di rute yang dicari, untuk langsung dipandu ----
function dalam(k) {
  const [a, b] = [ca(), cb()];
  const n = tpNow();
  const ok = useful(a, b);
  const ada = new Set();
  const Z = today()
    .filter(ok)
    .flatMap((t) => {
      const i = t.st.findIndex(([c, m]) => c == a && m != null && m <= n && m > n - 90);
      const j = i < 0 ? -1 : t.st.findIndex(([c, m], q) => q > i && c == b && m > n);
      const no = (t.legs?.[0] || t).no;
      if (j < 0 || ada.has(no) || (t.legs && i >= t.cut - 1)) return [];
      ada.add(no);
      return [{ legs: [{ t, i, j }] }];
    });
  // Rute dengan pindah KA: KA pertamanya masih berjalan
  if (!Z.length)
    for (let m = Math.floor(n); m > n - 60; m--) {
      const j = bestJourney(netOf(a, b), a, b, m);
      const f = j?.legs[0];
      if (!f || time(f, f.i) > n || time(f, f.j) <= n || ada.has(f.t.no)) continue;
      ada.add(f.t.no);
      Z.push(j);
    }
  Z.sort((x, y) => time(y.legs[0], y.legs[0].i) - time(x.legs[0], x.legs[0].i)).splice(4);
  const e = document.createElement('div');
  e.className = 'dla';
  e.innerHTML = Z.length
    ? `<b id="dlb" tabindex="-1">Anda di KA yang mana?</b>${Z.map(({ legs: [l] }, q) => `<button type="button" data-q="${q}">${ico(l.t.line, 'sm')}<span><b>KA ${noKa((l.t.legs?.[0] || l.t).no)}</b> → ${esc(dst(l.t.legs?.[0] || l.t))}${viaBeda(l.t, l.i)}<small>Berangkat ${fm(time(l, l.i))} · ${esc(posisiKa(l.t, n))}</small></span><i class="chv" aria-hidden="true"></i></button>`).join('')}<small>Posisi KA adalah perkiraan menurut jadwal. Nomor KA diumumkan di kereta dan stasiun.</small>`
    : `<b id="dlb" tabindex="-1">Tidak ada KA yang sedang berjalan</b><small>Menurut jadwal, belum ada KA dari ${esc(N[a])} ke ${esc(N[b])} yang masih di jalan.</small>`;
  e.onclick = (x) => {
    const q = x.target.closest('button');
    if (q) start(Z[q.dataset.q].legs);
  };
  k.closest('.plh').after(e);
  k.remove();
  $('dlb').focus({ preventScroll: true });
}

// ---- Isi halaman ----
const put = (id, h) => {
  if ($(id)._h !== h) $(id).innerHTML = $(id)._h = h;
};
let sub = null; // KA pengganti yang sedang ditawarkan
// KA penumpang dengan keterlambatannya, untuk Peta dan Per Stasiun. KA gabungan: kedua nomornya.
TLT.f = (daftarKa) => {
  const geserKa = new Map();
  trip?.late.forEach((d, k) => {
    const t = d && trip.legs[k]?.t;
    if (t) for (const x of t.legs || [t]) geserKa.set(x.no, d);
  });
  return geserKa.size ? daftarKa.map((t) => shift(t, geserKa.get(t.no))) : daftarKa;
};
function draw() {
  const n = tpNow();
  // "KA Belum Datang": keterlambatannya bertambah sendiri sampai penumpang naik
  if (trip?.tahan != null) {
    const x = trip.legs[trip.tahan];
    const m = Math.min(90, Math.floor(n - time(x, x.i)));
    if (m > (trip.late[trip.tahan] || 0)) trip.late[trip.tahan] = m;
    if (m == 90) trip.tahan = null;
  }
  if (trip) {
    const x = tripState(trip.legs, trip.late, n);
    const lewat = trip.d != opDate() || n > tripState(trip.legs, trip.late, 1e9).arr + 60;
    if (!trip.ok && lewat) tanyakan(catatanKu());
    else if (!trip.ok && x.f == 'tiba') {
      trip.ok = 1;
      trip.c = catatanKu();
      save();
      catat(trip.c);
    }
    if (lewat) {
      trip = nets = null;
      save();
      catatUi();
    }
  }
  tibaUi();
  $('jb').hidden = !trip;
  $('jx').hidden = !trip;
  put('jh', trip ? `Perjalanan ke ${esc(N[goal()])}` : 'Tidak ada perjalanan');
  if (!trip) return;
  const { legs, late } = trip;
  const s = tripState(legs, late, n);
  const l = legs[s.k];
  const nx = legs[s.k + 1];
  const at = (c) => esc(N[c]);
  const wait = (m) => {
    const w = Math.ceil(m - n);
    // Sisa waktu yang berganti pada tahap yang sama bergulir, seperti di kartu KA Berikutnya
    const kini = w > 0 ? dm(w) : '';
    if (draw.f != s.f + s.k) [draw.f, draw.w, draw.l] = [s.f + s.k, kini, ''];
    else if (draw.w != kini) [draw.l, draw.w] = [draw.w, kini];
    if (trip.tahan == s.k)
      return `<b class="jsw">${late[s.k] ? `Terlambat ${dm(late[s.k])}` : 'Sekarang'}</b>`;
    return `<b class="jsw">${kini ? `${draw.l ? `<span class="gl" data-l="${draw.l}">${kini}</span>` : kini} lagi` : 'Sekarang'}</b>`;
  };
  const off = at(code(l, l.j));
  const kaOf = (x) =>
    `${ico(x.t.line, 'sm')}<span>${esc(LINES[x.t.line].name)} · tujuan ${esc(signDst(x.t))}${viaBeda(x.t, x.i)}</span>`;
  // Jam di kartu ini sudah termasuk keterlambatan isian penumpang; sebabnya disebut, kecuali sudah tertulis besar
  const telat = late[s.k] && trip.tahan != s.k ? `, terlambat ${dm(late[s.k])}` : '';
  let t, d;
  if (s.f == 'naik') {
    t = `${trip.tahan == s.k ? 'Menunggu' : s.k ? 'Pindah ke' : 'Naik ke'} KA ${noKa(l.t.no)} di ${at(code(l, l.i))}`;
    d = `${wait(s.dep)}<span class="br">Berangkat pukul <b>${fm(s.dep)}</b>${telat}</span>${kaOf(l)}`;
  } else if (s.f == 'tiba') {
    t = `Anda sudah tiba di ${off}`;
    d = '<span>Periksa kembali barang bawaan Anda sebelum turun.</span>';
  } else if (s.f == 'lepas') {
    t = `KA ${noKa(nx.t.no)} sudah berangkat`;
    d = `<span>KA itu berangkat dari ${off} sebelum Anda tiba.</span>`;
  } else {
    t =
      s.f == 'siap'
        ? `Bersiap turun di ${off}${s.left > 1 ? `, sesudah ${at(s.next[0])}` : ''}`
        : `Turun di ${off}, ${s.left > 1 ? s.left + ' stasiun lagi' : 'stasiun berikutnya'}`;
    d = `${wait(s.arr)}<span class="br">Tiba pukul <b>${fm(s.arr)}</b>${telat}</span>`;
  }
  $('jp').className = `jp ${s.f}${s.f == 'naik' && s.dep - n <= 3 ? ' sgr' : ''}`;
  put('jt', t);
  put('js', d);
  $('jo').hidden = $('jf').hidden = s.f == 'tiba' || s.f == 'lepas';
  // Langkah sesudah ini, dan waktu sampai di tujuan akhir
  const z = legs[legs.length - 1];
  const sampai2 = `sampai di <b>${at(goal())}</b> pukul <b>${fm(time(z, z.j) + (late[legs.length - 1] || 0))}</b>`;
  const sempit = s.sela > 0 && s.sela < PINDAH;
  const kilat = `<b>waktu pindah hanya ${dm(s.sela)}</b>, `;
  put(
    'jf',
    s.miss
      ? `Sambungan ke KA ${noKa(nx.t.no)} di ${off} tidak terkejar`
      : s.f == 'naik'
        ? nx
          ? `Turun di <b>${off}</b> pukul ${fm(s.arr)}, ${sempit ? kilat : ''}${sampai2}`
          : `S${sampai2.slice(1)}`
        : nx
          ? `Lalu pindah ke <b>KA ${noKa(nx.t.no)}</b> pukul ${fm(time(nx, nx.i) + (late[s.k + 1] || 0))}, ${sempit ? kilat : ''}${sampai2}`
          : '',
  );
  if (!$('jo').hidden) {
    const ka = shift(l.t, late[s.k]);
    if (s.f == 'naik') garis($('jg'), ka, sebelum(ka, l.i), l.i, n);
    else garis($('jg'), ka, l.i, l.j, n);
    if (trip.tahan == s.k) $('jg').lastChild.style.setProperty('--v', -0.5); // keretanya belum terlihat
    const [teks, kira] =
      trip.tahan == s.k
        ? ['Belum datang, menurut Anda']
        : s.f == 'naik'
          ? letakKa(ka, l.i, n)
          : [posisiKa(ka, n), posisiKa(ka, n)];
    put(
      'jz',
      `<span>${esc(teks)}${kira ? ' <small>· perkiraan</small>' : ''}</span><b>${s.f == 'naik' ? at(code(l, l.i)) : off}</b>`,
    );
  }
  // Di menu lain: sisa waktu sampai langkah berikutnya, dan garis kemajuan seluruh perjalanan
  const sisa =
    s.f == 'tiba' || s.f == 'lepas' ? '' : Math.ceil((s.f == 'naik' ? s.dep : s.arr) - n);
  const [mulai, sampai] = [tripState(legs, late, 0).dep, tripState(legs, late, 1e9).arr];
  $('jb').style.setProperty('--v', Math.min(1, Math.max(0, (n - mulai) / (sampai - mulai))));
  put(
    'jb',
    `<b>Perjalanan ke ${at(goal())}</b>${sisa === '' ? '' : `<b class="jbs">${sisa > 0 ? dm(sisa) + ' lagi' : 'Sekarang'}</b>`}<span>${t}</span>`,
  );
  if (was && was != s.f + s.k && (s.f == 'siap' || (s.f == 'naik' && s.k)))
    navigator.vibrate?.([200, 100, 200]);
  was = s.f + s.k;

  // KA pengganti: sambungan yang tidak terkejar, atau KA yang sedang ditunggu (atau baru saja berangkat).
  const fresh = s.f == 'naik' || (s.next && s.next === firstOf(l));
  const m = s.miss || (sempit && !fresh) ? s.k + 1 : fresh ? s.k : -1;
  let w = '';
  sub = null;
  if (m >= 0) {
    const x = legs[m];
    const from = Math.max(
      time(x, x.i) + 1,
      Math.ceil(s.miss && s.f != 'lepas' ? s.arr + PINDAH : n),
    );
    const key = [m, x.t.no, from, s.dep].join();
    if (key != draw.key) {
      const cari = (t0) => backup(bestJourney, mine(), code(x, x.i), goal(), t0);
      draw.key = key;
      draw.j = cari(from);
      // KA yang ditunggu terlambat, dan KA lain berangkat lebih dahulu. Bila tibanya tidak lebih awal, carikan yang sesudahnya.
      draw.awal = m == s.k && draw.j?.dep < s.dep;
      if (draw.awal && draw.j.arr > time(z, z.j) + (late[legs.length - 1] || 0)) {
        draw.awal = false;
        draw.j = cari(Math.floor(s.dep) + 1);
      }
    }
    const { j, awal } = draw;
    if (j) sub = { m, legs: j.legs };
    const why = !s.miss
      ? m > s.k
        ? `Jika tertinggal KA ${noKa(x.t.no)}, penggantinya`
        : awal
          ? 'Ada KA yang lebih awal:'
          : 'Tertinggal KA ini?'
      : s.f == 'lepas'
        ? 'Penggantinya'
        : `Karena terlambat, KA ${noKa(x.t.no)} pukul ${fm(time(x, x.i))} di ${off} tidak terkejar. Penggantinya`;
    const lipat = s.f == 'naik' && !s.miss && !awal;
    const ganti = `<span>${lipat ? 'Naik' : why} ${j ? say(j) : none}.</span>${j && (s.miss || m == s.k) ? `<button class="ghost" type="button">Ganti ke KA ${noKa(j.legs[0].t.no)}</button>` : ''}`;
    // Belum berangkat: belum ada yang tertinggal, jadi cukup satu baris
    w = !lipat
      ? `<div class="jg${m > s.k ? ' warn' : ''}">${ganti}</div>`
      : j
        ? `<details class="jg"><summary>Tertinggal KA ini?</summary>${ganti}</details>`
        : `<div class="jg warn"><span><b>KA terakhir</b> ke ${at(goal())} hari ini.</span></div>`;
  }
  put('jw', (s.f == 'naik' ? awas(l, Math.floor(n)) : '') + w);
  // Menyamakan aplikasi dengan keadaan sebenarnya, tanpa menghitung menit
  put(
    'jy',
    trip.tahan == s.k
      ? '<button type="button" class="ghost" data-y="naik">Saya Sudah Naik</button>'
      : (s.f == 'naik' && n >= s.dep) || (s.next && fresh)
        ? '<button type="button" class="ghost" data-y="tahan">KA Belum Datang</button>'
        : s.next
          ? `<select aria-label="Samakan dengan stasiun sekarang"><option value="">Samakan Posisi KA</option>${l.t.st
              .map((x, q) =>
                q > l.i && q < l.j && x[1] != null
                  ? `<option value="${q}">${at(x[0])}</option>`
                  : '',
              )
              .join('')}</select>`
          : '',
  );

  // Keterlambatan berlaku untuk KA yang ditunggu atau dinaiki; terlihat juga pada penanda posisi. Sesudah waktu
  // tiba pun masih bisa diisi, karena KA yang terlambat belum tentu sudah sampai.
  $('jl').hidden = s.f == 'lepas';
  $('jr').hidden = !s.k && s.f == 'naik'; // belum naik: cukup cari jadwal lagi
  $('jq').textContent = s.f == 'tiba' ? 'Belum sampai? KA terlambat' : 'KA terlambat?';
  const dl = late[s.k] || 0;
  $('jn').textContent = dl ? `${dl} menit` : 'Tepat waktu';
  $('jl').querySelector('button').disabled = !dl;

  put(
    'jd',
    legs
      .slice(s.k)
      .map((x, q) => {
        const nxt = legs[s.k + q + 1];
        return `${q ? `<div class="tz xf">${IC.swap}<span>Pindah KA di <b>${at(code(x, x.i))}</b></span></div>` : ''}<div class="leg" style="--lc:${lc(x.t.line)}"><div class="lgh">${kaOf(x).replace('<span>', `<b>KA ${noKa(x.t.no)}</b><span>`)}</div>${stopList(shift(x.t, late[s.k + q]), x.i, x.j, x.i, x.j, nxt?.t)}</div>`;
      })
      .join(''),
  );
  const ol = $('jd').querySelector('ol');
  unfold(ol);
  // Belum berangkat menurut kartu utama: daftarnya juga belum menganggap KA di jalan
  if (!$('vj').hidden)
    tpOne(ol, trip.tahan == s.k ? -1 : s.f == 'naik' ? Math.min(n, s.dep - 0.01) : n);
}
const firstOf = (l) => ahead(l, time(l, l.i))[0];
$('jw').onclick = (e) => {
  if (!e.target.closest('button') || !sub) return;
  const lama = potret();
  trip.tahan = null;
  trip.legs = [...trip.legs.slice(0, sub.m), ...sub.legs];
  trip.late.length = Math.min(trip.late.length, sub.m);
  const no = sub.legs[0].t.no;
  save();
  draw();
  pesan(`KA diganti ke KA ${no}.`, () => pulih(lama));
  $('jh').focus({ preventScroll: true });
};
$('jl').onchange = (e) => {
  const n = tpNow();
  const { k } = tripState(trip.legs, trip.late, n);
  trip.late[k] = Math.min(90, Math.max(0, Math.floor(n - trip.legs[k].t.st[+e.target.value][1])));
  $('jy')._h = '';
  save();
  draw();
};
$('jl').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const n = tpNow();
  if (b.dataset.y) {
    const { k } = tripState(trip.legs, trip.late, n);
    const m = Math.floor(n - time(trip.legs[k], trip.legs[k].i));
    trip.late[k] = Math.max(0, b.dataset.y == 'naik' ? m - 1 : m);
    trip.tahan = b.dataset.y == 'naik' ? null : k;
    save();
    return draw();
  }
  const { k, f, arr } = tripState(trip.legs, trip.late, n);
  // Sudah lewat waktu tiba: satu ketukan + langsung menyusul waktu sekarang, dan panduannya berlanjut.
  const susul = f == 'tiba' && b.dataset.n > 0 ? Math.floor(n - arr) : 0;
  trip.late[k] = Math.min(90, Math.max(0, (trip.late[k] || 0) + susul + +b.dataset.n));
  save();
  draw();
};
$('jd').onclick = (e) => {
  if (e.target.closest('li.more button')) unfold(e.target.closest('ol'));
};

trip = load();
draw();
setInterval(() => trip && !document.hidden && draw(), 5000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  draw();
  if (wantLock) awake(); // browser melepas kunci layar saat aplikasi ditinggal
});
// Halaman dimuat ulang di tengah perjalanan: langsung kembali ke Mode Perjalanan.
if (trip) {
  const { f, dep } = tripState(trip.legs, trip.late, tpNow());
  if (f != 'tiba' && dep - tpNow() < 15) tampil(false, true);
}

// Melengkapi kartu hasil yang dibuka; dipanggil ui/jalan.js.
const lengkapi = (card, legs) => {
  if (!legs || card.querySelector('.jm')) return;
  const e = legs[legs.length - 1];
  const b = code(e, e.j);
  const now = isToday();
  if (now && time(e, e.j) > tpNow()) {
    // KA pertama di rute ini yang sedang berjalan, untuk diikuti di peta
    const jln = legs.flatMap(({ t }) => t.legs || [t]).find(trainAt);
    card
      .querySelector('summary')
      .insertAdjacentHTML(
        'afterend',
        `<div class="jmr"><button class="ghost jm" type="button">Mulai Perjalanan</button>${jln ? '<button class="ghost jpt" type="button">Lihat di Peta</button>' : ''}</div>${petunjuk('kartu', 'Mulai Perjalanan memandu Anda: kapan bersiap turun, pindah ke mana, dan KA penggantinya jika tertinggal.')}`,
      );
    card.querySelector('.jm').onclick = () => start(legs);
    if (jln) card.querySelector('.jpt').onclick = () => trackKa(jln.no);
  }
  const hati = awas(legs[0], now ? Math.floor(tpNow()) : 0);
  if (hati)
    (card.querySelector('.jmr') || card.querySelector('summary')).insertAdjacentHTML(
      'afterend',
      hati,
    );
  if (card.querySelector('.jt')) return;
  const a = code(legs[0], legs[0].i);
  card.querySelectorAll('.xf').forEach((x, k) => {
    const l = legs[k + 1];
    const j = backup(
      bestJourney,
      [netOf(a, b), netOf(a, b, new Set())],
      code(l, l.i),
      b,
      time(l, l.i) + 1,
    );
    x.insertAdjacentHTML(
      'afterend',
      `<p class="jt">Jika tertinggal, ${j ? 'naik ' + say(j) : none}.</p>`,
    );
  });
};

catatUi();
