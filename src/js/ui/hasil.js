// ===== Hasil pencarian: isi daftar, riwayat, saran bila kosong, dan hitung mundur =====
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
  wilayah(wilSt(a));
  LS.set('last', { a, b });
  formLine();
  favUi();
  const net = netOf(a, b);
  const far = pindahFor(a, b);
  const all = markSlower(directOf(a, b, TK, TCK));
  // Satu-satunya KA langsung adalah KA Bandara yang tiketnya berbeda: rute KRL tetap ikut ditampilkan.
  const air = all.some((z) => !useful(a, b)(z.t));
  // Pilihan terakhir larut malam; dicari di siang hari, KA ini tidak disebut.
  const alt = jalurAlt(a, b);
  const akhir = AR ? '' : lastRow(a, b, all, hi);
  const LT = lateOf(a, b, all)
    .filter((j) => j.after <= (AR ? T3 : hi))
    .map((j, n, l) => ({ ...j, alt: alt + (n == l.length - 1 ? ': pilihan terakhir' : '') }));
  for (const j of LT)
    if (j.legs.length == 1) all.push({ ...j.legs[0], x: j.dep, y: j.arr, alt: j.alt });
  // Rute memutar pada dini hari
  const DN = diniOf(a, b);
  for (const j of DN)
    if (j.legs.length == 1 && !all.some((z) => z.x == j.dep))
      all.push({ ...j.legs[0], x: j.dep, y: j.arr, alt: j.alt });
  all.sort((p, q) => p.x - q.x);
  // Rute pindah KA dalam rentang m-n, termasuk pilihan terakhir dan dini hari.
  const jr = (m, n, opt) => [
    ...journeys(net, a, b, m, n, opt),
    ...[...DN, ...LT].filter((j) => j.legs.length > 1 && j.dep >= m && j.dep <= n),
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
  // Rute pindah KA yang tiba lebih awal daripada menunggu KA langsung berikutnya (mis. dari Cikarang, pindah di Bekasi).
  if (GV == '' && R.length) {
    const X = jr(AR ? T3 - 240 : lo, AR ? T3 : hi, far)
      .filter(
        (j) =>
          j.legs.length > 1 &&
          (!AR || (j.arr <= T3 && j.arr >= T3 - SPAN)) &&
          (j.after || unggul(a, b, all, air, j)),
      )
      .map((j) => ({ x: j.dep, y: j.arr, jn: j }));
    R = [...R, ...X].sort((p, q) => (AR ? q.y - p.y : p.x - q.x || p.y - q.y));
  }
  let J = [];
  const dekat = (l) => `${l.length} jadwal, dari yang waktu tibanya paling dekat`;
  // Sudah telanjur naik: KA yang sedang berjalan di rute ini (ui/perjalanan.js)
  const dalam =
    AUTO && !AR && isToday()
      ? '<button class="lnk dlm" type="button">Sudah di dalam KA?</button>'
      : '';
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
      // Rute dengan pindah KA bisa berangkat jauh lebih pagi daripada KA langsung pertama.
      if (r === f)
        r.badge = [
          '',
          (DN[0] || earliest(net, a, b, 0, far))?.dep < f.x ? 'Langsung Pertama' : 'KA Pertama',
        ];
      if (r === l && !LT.some((j) => j.dep > l.x))
        r.badge = ['lo', endOf(a, b, all).x > l.x ? 'Langsung Terakhir' : 'KA Terakhir'];
    });
    S.textContent = AR ? dekat(R) : `${R.length} jadwal`;
    o.innerHTML =
      palang((R.some((r) => r.jn) ? longgar() : '') + dalam) +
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
        : J.some((x) => x.legs.length == 1) // Tiba Sebelum: KA langsungnya tiba lebih dari 1 jam sebelum batasnya
          ? dekat(J)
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
    o.innerHTML =
      palang(longgar() + dalam) +
      listHead +
      cards.join('') +
      (J.some((x) => x.late && isEnd(x.late)) ? '' : akhir);
  } else {
    const { text, act } = AR
      ? {
          act: '<button type="button" class="ghost" data-noar>Cari Tanpa Batas Waktu Tiba</button>',
        }
      : nextInfo(a, b, LT, hi);
    S.textContent = AR
      ? `Tidak ada perjalanan yang tiba sebelum pukul ${fm(T3)}.`
      : endOf(a, b, all)
        ? 'Tidak ada jadwal pada rentang waktu ini.' + text
        : wilSt(a) != wilSt(b)
          ? `Tidak ada Commuter Line dari ${N[a]} ke ${N[b]}. Wilayah ${wilSt(a)} dan ${wilSt(b)} tidak tersambung.`
          : 'Perjalanan ini tidak bisa selesai dalam satu hari dengan jadwal yang ada.'; // mis. Garut ke Merak
    S.className = 'n nil';
    // Waktu pindah 10 menit bisa menjadi sebabnya, jadi tetap dapat diubah dari sini
    o.innerHTML =
      (LEGA > 4 && !all.length ? palang(longgar()) : '') +
      (act && `<div class="nila">${act}</div>`);
  }
  mapRoute(SHOWN[0]); // perjalanan pada kartu pertama ditonjolkan di peta
  if (clip)
    S.textContent += ` (Rentang waktu paling lama 1 jam sehingga dicari sampai pukul ${fm(hi)}.)`;
  tick();
}

const longgar = () =>
  `<select class="lga" aria-label="Waktu pindah KA">${[4, 10].map((m) => `<option value="${m}"${LEGA == m ? ' selected' : ''}>Pindah minimal ${m} menit</option>`).join('')}</select>`;
const palang = (isi) => `<div class="plh">${isi}</div>`;
// Tombol yang mencari ulang mulai jam m. Yang biru penuh hanya Lihat Jadwal.
const atBtn = (label, m, date = '') =>
  `<button type="button" class="ghost" data-at="${m}" data-date="${date}">${label} ${fm(m)}</button>`;
const urutBerangkat = (p, q) => p.dep - q.dep;
// Semua keberangkatan sehari untuk rute ini.
const departuresOf = (a, b, net) => journeys(net, a, b, 0, 1440 + DAY_CUT, pindahFor(a, b));
// Sesudah KA terakhir: KA pertama pada hari operasi berikutnya. Bila jenis hari dipilih sendiri, jadwal
// yang sama dipakai karena tanggalnya tidak diketahui.
function nextFirst(a, b) {
  const date = DAY == autoDay() ? addDays(viewDate(), 1) : '';
  const d = date ? typeOf(date) : DAY;
  const ts = [...forDay(T, d, date), ...forDay(TC, d, date)].filter(useful(a, b));
  const net = network(ts, detour(a, b));
  const [x] = [
    ...departuresOf(a, b, net),
    ...(detour(a, b).size ? firstResort(net, network(ts), a, b, pindahFor(a, b)) : []),
  ].sort(urutBerangkat);
  return x ? { dep: x.dep, date, day: date ? dateShort(date) : 'jadwal ini' } : null;
}
// Tidak ada KA sampai menit hi: kalimat dan tombol menuju KA berikutnya, atau KA pertama hari berikutnya
// bila sudah habis. Tombol KA terakhir hanya ada selama KA itu belum berangkat. Untuk layar awal: x, k, dan ket
// adalah menit berangkat, sebutan, dan keterangan KA itu (hitung mundurnya di tick).
function nextInfo(a, b, late, hi) {
  const deps = [...diniOf(a, b), ...departuresOf(a, b, netOf(a, b)), ...late].sort(urutBerangkat);
  if (!deps.length) return { text: '', act: '' };
  const nx = deps.find((x) => x.dep > hi);
  if (nx)
    return {
      text: ` Perjalanan berikutnya berangkat pukul ${fm(nx.dep)} (tiba pukul ${fm(nx.arr)}).`,
      act: atBtn('Lihat KA Berikutnya', nx.dep),
      x: nx.dep,
      k: 'Berangkat',
      ket: `Berangkat pukul ${fm(nx.dep)}, tiba pukul ${fm(nx.arr)}.`,
    };
  const last = deps[deps.length - 1].dep;
  const gone = isToday() && last < opMin(nowMin());
  const ed = nextFirst(a, b);
  return {
    text:
      ` KA terakhir ${gone ? 'sudah ' : ''}berangkat pukul ${fm(last)}.` +
      (ed ? ` KA pertama berangkat pukul ${fm(ed.dep)} pada ${ed.day}.` : ''),
    act:
      (ed ? atBtn('Lihat KA Pertama', ed.dep, ed.date) : '') +
      (gone ? '' : atBtn('Lihat KA Terakhir', last)),
    ...(gone &&
      ed?.date && {
        x: ed.dep + 1440,
        k: 'KA Pertama',
        ket: `Berangkat pukul ${fm(ed.dep)} pada ${ed.day}. KA terakhir sudah berangkat pukul ${fm(last)}.`,
      }),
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
    const { k } = e.dataset; // sebutan KA yang masih lama (lihat nextInfo)
    // Hanya KA teratas yang masih bisa dinaiki yang ditonjolkan, supaya mata langsung ke sana
    const list = e.closest('#o, #aw');
    const on = today && w >= 0 && (w <= SPAN || !!k) && !dekat.has(list) && !e.closest('.r.hid');
    const segera = on && w <= 3; // sama dengan "Segera" di Per Stasiun
    let t = '';
    if (!today) t = '';
    else if (w > 0 && (w <= SPAN || k))
      t = `${k || (segera ? 'Segera berangkat,' : 'Berangkat')} ${dm(w)} lagi`;
    else if (w == 0) t = 'Berangkat sekarang';
    else if (gone) t = 'Sudah berangkat';
    if (e._t != t) {
      // Angka yang berganti bergulir; yang pertama kali tampil tidak.
      const lama = e._t?.match(/\d.*(?= lagi)/);
      // Di kartu utama kedua bagiannya berada di kedua ujung bilah; komanya hanya untuk pembaca layar.
      e.innerHTML =
        t &&
        '<span class="sr">. </span>' +
          (lama ? t.replace(/\d.*(?= lagi)/, `<span class="gl" data-l="${lama}">$&</span>`) : t)
            .replace(',', '<span class="sr">,</span>')
            .replace(/ (?=<span class="gl|\d|sekarang)(.*)/, ' <span>$1</span>');
      e._t = t;
    }
    if (on) dekat.add(list);
    e.classList.toggle('on', on);
    e.classList.toggle('sgr', segera);
    e.classList.toggle('kini', on && !w);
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
// Tepat saat menit berganti, supaya sisa waktunya sama dengan jam di ponsel
const menit = () =>
  setTimeout(
    () => {
      menit();
      if (LZ) tick();
      else awUi();
    },
    60050 - (Date.now() % 60000),
  );
menit();
// Aplikasi dilihat lagi setelah ditinggal: hasil "mulai sekarang" dicari ulang, kecuali ada kartu yang
// sedang dibuka (mungkin dipakai memantau perjalanan).
function refreshStale() {
  if (!LZ) {
    if (AUTO && ![t1, t2].includes(document.activeElement)) syncNow();
    awUi();
  } else if (
    AUTO &&
    !t3.value &&
    ($('o').querySelector('.gone') ||
      // Hasil kosong: KA berikutnya yang disebut kini masuk dalam 1 jam
      $('o').querySelector('[data-at][data-date=""]')?.dataset.at <= opMin(nowMin()) + SPAN) &&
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
$('o').addEventListener('change', (e) => {
  if (!e.target.matches('.lga')) return;
  LEGA = +e.target.value;
  LS.set('lega', LEGA > 4);
  go();
  $('o').querySelector('.lga')?.focus({ preventScroll: true });
});
// Buka stasiun singgah yang dilipat.
$('o').addEventListener('click', (e) => {
  const x = e.target.closest('.nila button, .sar');
  if (x) return jumpTo(x);
  const k = e.target.closest('.dlm');
  if (k) return jalan().then(() => SIAP?.dalam(k));
  const m = e.target.closest('li.more button');
  if (!m) return;
  if (m.closest('.post')) {
    m.closest('ol').classList.remove('ujung');
    m.closest('li').remove();
    trainPos();
  } else unfold(m.closest('ol'));
});
