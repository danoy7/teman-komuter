// ===== Peta OpenStreetMap dengan jalur rel asli dan perkiraan posisi KA =====
// Leaflet dan geo.json (koordinat stasiun, jalur rel) baru diunduh saat menu Peta pertama dibuka.
let MPF = new Set(LKW()); // lintas yang ditampilkan
let MSEL = null; // nomor KA yang dipilih
let MJAUH = false; // peta pernah pergi mengikuti KA sejak terakhir memuat rute
let ASAL = null; // tombol yang membuka peta: fokus kembali ke sana
let MFOL = null; // nomor KA yang diikuti; berlaku selama KA itu juga yang dipilih
let MZ = false; // sedang diperbesar atau diperkecil
let MAP = null; // peta Leaflet setelah siap
let MGEO = null; // { stations: { kode: [lintang, bujur] }, tracks: { 'A-B': [[lintang, bujur], ...] } }
let MWAIT = null; // janji pemuatan peta, dipakai bersama
const MLN = []; // garis rel: { line, seg, el }
const MLY = []; // semua garis, titik, dan nama stasiun wilayah yang tampil
const MNM = {}; // kode stasiun -> nama stasiun di peta
let MRT = null; // rute hasil pencarian yang ditonjolkan (layar lebar): { key, codes, segs, ends }
const segKey = (a, b) => [a, b].sort().join('-');
const MTRN = new Map(); // nomor KA -> penanda KA
const MOWN = () => LKW().filter((k) => LINES[k].extra); // lin di luar KRL: tempat transitnya diberi ikon
const OSM = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

// Stasiun yang namanya tetap tampil saat peta diperkecil.
const BOLD = new Set(
  ['TNG', 'DU', 'THB', 'KPB', 'JAKK', 'TPK', 'MRI', 'JNG', 'BKS', 'CKR'].concat(
    ['CTA', 'DP', 'BOO', 'NMO', 'SRP', 'RK', 'BST', 'SG', 'CLG', 'MER', 'KW', 'CKP', 'PWK'],
    ['PDL', 'BD', 'CCL', 'CB', 'GRT'], // ujung lin dan stasiun besar di luar pusat kota
    ['PL', 'SLO', 'KT', 'YK', 'WT', 'YIA', 'KTA', 'KM'],
    ['SB', 'SBI', 'WO', 'SDA', 'MR', 'JG', 'KTS', 'KD', 'TA', 'BL', 'KPN', 'ML', 'BG', 'PS', 'PB'],
    ['IDO', 'LMG', 'BBT', 'BJ', 'CU'],
  ),
);

const FARL = new Set([
  'TNG',
  'TPK',
  'THB',
  'BKS',
  'CKR',
  'DP',
  'BOO',
  'RK',
  'BST',
  'SG',
  'MER',
  'KW',
  'PWK',
  'PDL',
  'BD',
  'GRT',
  ...['PL', 'SLO', 'KT', 'YK', 'YIA', 'KTA', 'KM', 'SB', 'SDA', 'MR', 'KTS', 'KD', 'BL', 'ML'],
  ...['PS', 'PB', 'IDO', 'BBT', 'BJ', 'CU'],
]); // tampil juga dari jauh
// Letak nama: kiri atau bawah titik bila di kanan akan menimpa tetangganya.
const LBL = {
  JAKK: 'lf',
  SUDB: 'lf',
  DU: 'lf',
  THB: 'lf',
  MRI: 'lf',
  AK: 'lf',
  TNG: 'lf',
  PWK: 'lf',
  MTR: 'dn',
};

// Batas geser dan titik tengah awal peta tiap wilayah.
const BATAS = {
  Jabodetabek: [
    [-7.45, 105.75],
    [-5.75, 108.25],
    [-6.2, 106.835],
  ],
  Yogyakarta: [
    [-8.6, 109.05],
    [-6.95, 111.55],
    [-7.77, 110.4],
  ],
  'Jawa Timur': [
    [-8.75, 111],
    [-6.6, 113.75],
    [-7.3, 112.72],
  ],
};

// Titik-titik rel antara dua stasiun bertetangga, searah a ke b.
function railPts(a, b) {
  const g = MGEO.tracks;
  if (g[a + '-' + b]) return g[a + '-' + b];
  if (g[b + '-' + a]) return [...g[b + '-' + a]].reverse();
  return [MGEO.stations[a], MGEO.stations[b]];
}

const loadTag = (tag, props) =>
  new Promise((ok, no) => {
    const e = Object.assign(document.createElement(tag), props, { onload: ok, onerror: no });
    document.head.appendChild(e);
  });

// Koordinat stasiun dan jalur rel; dipakai peta dan pencarian stasiun terdekat.
let GEOP = null;
const geoData = () =>
  (GEOP ||= fetch('{{GEO_URL}}')
    .then((r) => {
      if (!r.ok) throw new Error('geo ' + r.status);
      return r.json();
    })
    .catch((e) => {
      GEOP = null; // boleh dicoba lagi
      throw e;
    }));

// Memuat Leaflet dan data rel sekali saja. Bila gagal, tampilkan tombol untuk mencoba lagi.
function mapReady() {
  if (MWAIT) return MWAIT;
  $('mpm').hidden = false;
  $('mpm').textContent = 'Memuat peta…';
  const slow = setTimeout(
    () => ($('mpm').textContent = 'Koneksi lambat. Peta masih dimuat…'),
    8000,
  );
  MWAIT = Promise.all([
    geoData(),
    window.L || loadTag('script', { src: '{{LEAFLET_JS}}' }),
    loadTag('link', { rel: 'stylesheet', href: '{{LEAFLET_CSS}}' }),
  ]).then(([g]) => {
    clearTimeout(slow);
    MGEO = g;
    drawMap();
    $('mpm').hidden = true;
  });
  MWAIT.catch(() => {
    clearTimeout(slow);
    MWAIT = null;
    // Tab lama setelah versi baru terbit: berkas petanya sudah tidak ada, hanya muat ulang yang menolong.
    $('mpm').innerHTML =
      (navigator.onLine
        ? 'Peta belum bisa dimuat. Coba lagi atau muat ulang halaman ini.'
        : 'Peta belum tersimpan di perangkat ini. Buka sekali saat ada internet; sesudah itu peta bisa dibuka tanpa sinyal.') +
      '<br><button type="button">Coba Lagi</button>';
    $('mpm').querySelector('button').onclick = mapUpd;
  });
  return MWAIT;
}

// Papan ketik: semua stasiun menjadi satu pemberhentian Tab, begitu pula semua KA. Tombol panah memindahkan
// fokus ke penanda terdekat searah panah. Tanpa ini ada lebih dari 180 pemberhentian di peta.
const kindOf = (e) => (e.classList.contains('mt') ? 'mt' : 'ms');
const ARROW = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
function rovePins() {
  const box = MAP.getPane('markerPane');
  const only = (e) => {
    box.querySelectorAll(`.${kindOf(e)}[tabindex="0"]`).forEach((x) => (x.tabIndex = -1));
    e.tabIndex = 0;
  };
  box.addEventListener('focusin', (ev) => only(ev.target));
  box.addEventListener('keydown', (ev) => {
    const to = ARROW[ev.key];
    if (!to) return;
    ev.preventDefault();
    ev.stopPropagation(); // peta tidak ikut bergeser
    const mid = (e) => {
      const r = e.getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    };
    const [x, y] = mid(ev.target);
    let best = null;
    let least = Infinity;
    for (const e of box.querySelectorAll(`.${kindOf(ev.target)}[tabindex]`)) {
      const [p, q] = mid(e);
      const ahead = (p - x) * to[0] + (q - y) * to[1];
      const side = Math.abs((p - x) * to[1] + (q - y) * to[0]);
      if (ahead < 1 || side > 2 * ahead) continue;
      if (ahead + 2 * side < least) [best, least] = [e, ahead + 2 * side];
    }
    best?.focus();
  });
}

// Penanda berbasis HTML: warna mengikuti tema dan bisa dijangkau papan ketik.
function mapPin(at, cls, html, label, size, onTap) {
  const first = !$('mpbox').querySelector(`.${cls.split(' ')[0]}[tabindex="0"]`);
  const m = window.L.marker(at, {
    icon: window.L.divIcon({ className: cls, html, iconSize: [size, size] }),
    keyboard: !!onTap,
    interactive: !!onTap,
  }).addTo(MAP);
  if (onTap) {
    const e = m.getElement();
    e.setAttribute('aria-label', label);
    e.tabIndex = first ? 0 : -1;
    m.on('click', onTap);
    m.on('keypress', (e) => /^(Enter| )$/.test(e.originalEvent.key) && onTap());
  }
  return m;
}

function drawMap() {
  const L = window.L;
  MAP = L.map('mpbox', {
    zoomControl: false,
    minZoom: 9,
    maxZoom: 18,
    maxBoundsViscosity: 0.8,
  });
  if (PTA.di) pusatkan();
  else tengah();
  MAP.attributionControl.setPrefix(false);
  // Hanya ubin peta yang mengirim nama situs (bukan alamat lengkap); diwajibkan oleh OpenStreetMap.
  const tiles = L.tileLayer(OSM, {
    maxZoom: 19,
    referrerPolicy: 'strict-origin-when-cross-origin',
    attribution:
      '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">Kontributor OpenStreetMap</a>',
  }).addTo(MAP);
  tiles.on('tileload', () => ($('mpe').hidden = true));
  tiles.on('tileerror', () => ($('mpe').hidden = false));

  gambarWil();
  trainLayer();
  rovePins();
  const lod = () => {
    const z = MAP.getZoom();
    $('mpbox').classList.toggle('z1', z < 13);
    $('mpbox').classList.toggle('z0', z < 11);
    $('zi').disabled = z >= MAP.getMaxZoom();
    $('zo').disabled = z <= MAP.getMinZoom();
  };
  MAP.on('zoomstart', () => {
    MZ = true;
    $('mpbox').classList.remove('run');
  });
  MAP.on('zoomend', () => {
    MZ = false;
    lod();
  });
  // Peta digeser sendiri (jari, tetikus, atau tombol panah): berhenti mengikuti KA.
  MAP.on('dragstart', () => follow(null));
  $('mpbox').addEventListener('keydown', (e) => ARROW[e.key] && follow(null));
  lod();
  lineUi();
  fitRoute(false);
}
function tengah() {
  const z = $('mpbox').clientWidth < 600 ? 12 : 13;
  MAP.setView(BATAS[WIL][2], WIL == WILS[0] ? z : z - 1, { animate: false });
}

// Jalur dan stasiun wilayah yang dipilih; wilayah sebelumnya dihapus.
function gambarWil() {
  const L = window.L;
  const di = (x) => (MLY.push(x.addTo(MAP)), x);
  MLY.splice(0).forEach((x) => x.remove());
  MLN.length = 0;
  for (const c in MNM) delete MNM[c];
  MAP.setMaxBounds(BATAS[WIL].slice(0, 2));
  // Garisnya tipis dan lembut supaya KA menonjol; kepekatannya diatur lineUi.
  // Petak yang dipakai dua lin digambar berlapis: lin pertama lebih tebal, berikutnya di atasnya.
  const seg = {};
  const dekat = {}; // stasiun -> tetangganya
  for (const p of Object.values(PAT).filter((x) => wilLin(x.line) == WIL))
    p.st.slice(1).forEach((b, i) => {
      const a = p.st[i];
      (seg[segKey(a, b)] ||= new Set()).add(p.line);
      (dekat[a] ||= new Set()).add(b);
      (dekat[b] ||= new Set()).add(a);
    });
  const lin = (c) => (STL[c] || []).join('');
  for (const [k, ls] of Object.entries(seg)) {
    const pts = railPts(...k.split('-'));
    [...ls].forEach((line, i) => {
      const el = di(
        L.polyline(pts, {
          color: lc(line),
          weight: ls.size < 2 ? 3 : i ? 2 : 5,
          interactive: false,
        }),
      );
      MLN.push({ line, seg: k, el });
    });
  }
  const own1 = MOWN();
  for (const [c, at] of Object.entries(MGEO.stations)) {
    if (!dekat[c]) continue;
    const on = STL[c] || [];
    // Lin Garut dan Bandung Raya berbagi semua stasiunnya: bukan tempat pindah ke jaringan lain.
    // Di luar Jabodetabek banyak lin berbagi rel: tempat pindah adalah tempat susunan linnya berubah.
    const tr =
      on.length > 1 &&
      lin(c) != 'GD' &&
      (!LINES[on[0]].area || [...dekat[c]].some((x) => lin(x) != lin(c)));
    const own = tr ? on.filter((k) => own1.includes(k)).map((k) => ico(k, 'xs')) : [];
    const open = on.length ? (e) => viaStasiun(e) || bukaStasiun(c) : null;
    const titik = mapPin(
      at,
      `ms${tr ? ' tr2' : ''}${on.length ? '' : ' fd'}`,
      `<i style="--lc:${on.length ? lc(on[0]) : 'var(--mu)'}"></i>`,
      'Stasiun ' + N[c],
      30,
      open,
    );
    MLY.push(titik);
    const pin = titik.getElement();
    // Nama stasiun di lapisan tersendiri di atas ikon KRL, supaya tidak tertutup.
    const name = L.marker(at, {
      icon: L.divIcon({
        className: `ml${BOLD.has(c) ? ' bd' : ''}${FARL.has(c) ? ' mj' : ''} ${LBL[c] || ''}${on.length ? '' : ' fd'}`,
        html: `<span>${esc(N[c])}${own.join('')}</span>`,
        iconSize: [0, 0],
      }),
      keyboard: false,
      interactive: !!open,
    });
    di(name);
    if (open) name.on('click', open);
    name.getElement().setAttribute('aria-hidden', 'true');
    MNM[c] = name.getElement();
    // Dari jauh hanya stasiun besar yang bernama; yang lain muncul saat ditunjuk atau difokus.
    const show = (v) => () => name.getElement().classList.toggle('show', v);
    pin.addEventListener('mouseenter', show(true));
    pin.addEventListener('focus', show(true));
    pin.addEventListener('mouseleave', show(false));
    pin.addEventListener('blur', show(false));
    // Papan ketik mulai dari tengah peta
    if (c == 'MRI') {
      $('mpbox')
        .querySelectorAll('.ms[tabindex="0"]')
        .forEach((x) => (x.tabIndex = -1));
      pin.tabIndex = 0;
    }
  }
}
$('mpbox').setAttribute(
  'aria-label',
  'Peta OpenStreetMap jalur KRL. Tombol panah memindahkan pilihan antarstasiun atau antar-KA.',
);
$('zi').onclick = () => MAP && MAP.zoomIn();
$('zo').onclick = () => MAP && MAP.zoomOut();

// Pilihan lin: satu baris ikon. Nama lin yang dipilih tampil di bilah status di bawahnya.
const isiMpf = () =>
  isiLin(
    $('mpf'),
    '<button class="on" type="button" data-l="" aria-pressed="true">Semua</button>' + lineBtns('l'),
  );
isiMpf();
WILCB.push(() => {
  isiMpf();
  MRT = null;
  MSEL = MFOL = null;
  MPF = new Set(LKW());
  if (MAP) {
    gambarWil();
    if (PTA.di && wilSt(ca()) == WIL) pusatkan();
    else tengah();
    mapUpd();
  }
  lineUi();
});
// Di ponsel pilihan "Semua" tidak ada di baris ikon; gantinya tombol di atas peta selama ada lin yang disaring.
$('mpm').insertAdjacentHTML(
  'afterend',
  '<button id="mpa" type="button" hidden>Tampilkan Semua Lin</button>',
);
$('mpa').onclick = () => pickLine('');
$('mpf').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) pickLine(b.dataset.l);
});
function pickLine(k, keep) {
  if (!keep) MRT = null;
  if (!k) MPF = new Set(LKW());
  else if (MPF.size == LKW().length) MPF = new Set([k]);
  else if (MPF.has(k)) MPF.delete(k);
  else MPF.add(k);
  if (!MPF.size) MPF = new Set(LKW());
  lineUi();
  // Lin yang dipilih di luar layar (mis. Lin Merak dan Lin Garut): peta digeser agar seluruh jalurnya terlihat.
  const el = MLN.filter((x) => MPF.has(x.line)).map((x) => x.el);
  if (el.length && !el.some((x) => MAP.getBounds().intersects(x.getBounds())))
    MAP.fitBounds(window.L.featureGroup(el).getBounds(), { padding: [24, 24] });
  mapUpd();
}
// Tombol lin, kepekatan garis, dan nama stasiun mengikuti saringan lin atau rute yang ditonjolkan.
function lineUi() {
  const all = MPF.size == LKW().length;
  $('mpf').classList.toggle('sebagian', !all);
  $('mpa').hidden = all;
  showNames($('mpn'), $('mpf'), false);
  $('mpf')
    .querySelectorAll('button')
    .forEach((x) => {
      const on = x.dataset.l ? !all && MPF.has(x.dataset.l) : all && !MRT;
      x.classList.toggle('on', on);
      x.setAttribute('aria-pressed', on);
    });
  for (const { line, seg, el } of MLN) {
    const on = MRT ? MRT.segs.has(seg + line) : MPF.has(line);
    el.setStyle({ opacity: on ? (MRT ? 1 : all ? 0.55 : 0.7) : MRT ? 0.25 : 0.15 });
  }
  for (const c in MNM) MNM[c].classList.toggle('rt', !!MRT?.ends.has(c));
}
// Layar lebar: peta di samping hasil mengikuti perjalanan pada kartu (legs). Tombol "Semua" mengembalikan semua lin.
function mapRoute(legs) {
  if (!legs || !WIDE.matches) {
    if (MRT) {
      MRT = null;
      lineUi();
    }
    return;
  }
  const codes = [];
  const segs = new Set();
  const ends = new Set();
  for (const { t, i, j } of legs) {
    ends.add(t.st[i][0]).add(t.st[j][0]);
    for (let n = i; n <= j; n++) {
      const c = t.st[n][0];
      const p = codes.at(-1);
      if (n > i && p != c)
        segs.add(segKey(p, c) + (t.legs ? t.legs[n < t.cut ? 0 : 1].line : t.line));
      codes.push(c);
    }
  }
  const key = [...segs].join();
  // Rute yang sama: letak peta pilihan pengguna tidak diubah, kecuali petanya pergi mengikuti KA.
  if (MRT?.key == key) return MJAUH && keRute();
  MRT = { key, codes, segs, ends };
  MPF = new Set(LKW());
  lineUi();
  if (!MAP) return; // drawMap menyusul
  keRute();
  mapUpd();
}
// Berhenti mengikuti KA, lalu peta kembali memuat seluruh rute yang ditonjolkan.
function keRute() {
  follow(null);
  MJAUH = false;
  fitRoute(!CALM.matches);
}
function fitRoute(animate) {
  if (!MRT) return;
  // Leaflet mengabaikan perintah selama peta masih memperbesar diri
  if (MZ) return MAP.once('zoomend', () => fitRoute(animate));
  const pts = MRT.codes.slice(1).flatMap((c, n) => railPts(MRT.codes[n], c));
  if (pts.length)
    MAP.fitBounds(pts, {
      paddingTopLeft: [56, 56],
      paddingBottomRight: [110, 56], // nama stasiun di kanan titiknya
      maxZoom: 14,
      animate,
    });
}
$('o').addEventListener(
  'toggle',
  (e) => e.target.open && e.target.dataset.k && mapRoute(SHOWN[e.target.dataset.k]),
  true,
);
$('mlg').innerHTML = nameBtn('mpn'); // keterangan tandanya diisi ui/peta-hidup.js
$('mpn').onclick = () => showNames($('mpn'), $('mpf'));

// Ikuti KA: peta bergeser bersama KA yang dipilih, juga sesudah diperbesar atau diperkecil.
function follow(no) {
  if (MFOL == no) return;
  MFOL = no;
  if (no) MJAUH = true;
  if (no && MAP.getZoom() < 15) {
    MZ = true; // sampai zoomend
    MAP.setView(MTRN.get(no).getLatLng(), 15, { animate: !CALM.matches });
  }
  mapUpd();
}

// Dari kartu jadwal: buka peta dan langsung ikuti KA itu.
async function trackKa(no) {
  ASAL = document.activeElement;
  wilayah(wilLin(T.find((t) => t.no == no).line));
  if (!WIDE.matches) showV('vp');
  pickLine('', true);
  await mapUpd();
  if (!MTRN.has(no)) return;
  MSEL = no;
  follow(no);
}

// Menggeser peta agar titik [x, y] (piksel di layar peta) menuju tengah ruang di atas kartu rincian.
function followPan(x, y, part) {
  const z = MAP.getZoom();
  const half = MAP.getSize().divideBy(2);
  const to = MAP.containerPointToLatLng([x, y + half.y - $('mpi').offsetTop / 2]);
  // Dibatasi tepi peta, supaya tidak berebut dengan batas geser Leaflet.
  const at = MAP._limitCenter(to, z, MAP.options.maxBounds);
  const d = MAP.latLngToContainerPoint(at).subtract(half).multiplyBy(part).round();
  if (d.x || d.y) MAP.panBy(d, { animate: false });
}

const tapKa = (no) => {
  MSEL = no;
  mapUpd();
};
// Ketukan tepat di titik stasiun (12 px) membuka stasiunnya, walau di atasnya sedang ada KA.
function viaStasiun(e) {
  if (!e?.originalEvent.detail) return false; // papan ketik atau pembaca layar
  const p = MAP.mouseEventToContainerPoint(e.originalEvent);
  let best = 12;
  let c = null;
  for (const k in STL) {
    const d = MAP.latLngToContainerPoint(MGEO.stations[k]).distanceTo(p);
    if (d <= best) [best, c] = [d, k];
  }
  if (c) bukaStasiun(c);
  return !!c;
}
const bukaStasiun = (c) => (SIAP ? SIAP.bukaSt(c) : PT.papan(c));

async function mapUpd() {
  if (petaMati()) return;
  try {
    await mapReady();
  } catch (e) {
    return; // pesan dan tombol coba lagi sudah tampil
  }
  if (petaMati()) return;
  MAP.invalidateSize({ animate: false });
  const n0 = nowF();
  const n = opMin(Math.floor(n0)) + (n0 % 1);
  const P = positions(
    TLT.f(nowTrips()).filter((t) => MPF.has(t.line)),
    n,
    DWELL,
  );
  trainsSet(
    P.map((p) => p.t),
    n,
  );
  // Gambar KA ada di kanvas (ui/rangkaian.js). Penanda tak terlihat di tengah rangkaian membuat KA bisa
  // diketuk dan dijangkau papan ketik; ia meluncur mengikuti gambar, dimatikan selama peta diperbesar atau diperkecil.
  $('mpbox').classList.add('run');
  const seen = new Set();
  for (const p of P) {
    const no = p.t.no;
    seen.add(no);
    const cars = trainCars(p, MAP.getZoom());
    const mid = cars[cars.length >> 1];
    const at = MAP.layerPointToLatLng([mid[0], mid[1]]);
    let m = MTRN.get(no);
    if (!m) {
      m = mapPin(at, 'mt', '', `KA ${noKa(no)} tujuan ${dst(p.t)}`, 34, (e) => {
        if (!viaStasiun(e)) tapKa(no);
      });
      m.getElement().dataset.no = no;
      m.getElement().dataset.l = p.t.line;
      MTRN.set(no, m);
    }
    m.setLatLng(at);
    const e = m.getElement();
    e.classList.toggle('sel', MSEL == no);
  }
  for (const [no, m] of MTRN)
    if (!seen.has(no)) {
      if (m.getElement() == document.activeElement) $('mpbox').focus({ preventScroll: true });
      m.remove();
      MTRN.delete(no);
    }
  const pins = [...MTRN.values()].map((m) => m.getElement());
  if (pins.length && !pins.some((e) => e.tabIndex == 0)) pins[0].tabIndex = 0;
  const only = [...MPF];
  const which =
    only.length == 1
      ? ` di ${LINES[only[0]].name}`
      : only.length < LKW().length
        ? ` di ${only.length} lin`
        : '';
  const sum =
    `${fm(Math.floor(n0))} · ` +
    (P.length
      ? `${P.length} KA berjalan${which}`
      : `Tidak ada KA berjalan${which}. KA berikutnya pukul ${fm(nextStart(n))}`);
  if ($('mpc').textContent != sum) $('mpc').textContent = sum;
  $('ptc').textContent = P.length ? `${P.length} KA berjalan · perkiraan` : 'Tidak ada KA berjalan';
  if (MFOL && !seen.has(MFOL)) follow(null);
  SIAP?.peta(P, n);
}

// Tidak ada KA di jalur: keberangkatan pertama sesudah menit n, hari ini atau pada hari operasi berikutnya.
function nextStart(n) {
  const after = (list, m) =>
    Math.min(
      ...list
        .filter((t) => MPF.has(t.line))
        .map((t) => t.st.find((s) => s[1] != null)[1])
        .filter((x) => x > m),
    );
  const m = after(nowTrips(), n);
  if (m < Infinity) return m;
  const iso = addDays(opDate(), 1);
  return after(forDay(T, typeOf(iso), iso), 0);
}

// KA Anda, kartu KA, dan kartu stasiun (ui/peta-hidup.js, berkas kedua) memakai peta lewat objek ini.
const PT = {
  get map() {
    return MAP;
  },
  get geo() {
    return MGEO;
  },
  get sel() {
    return MSEL;
  },
  get fol() {
    return MFOL;
  },
  get ink() {
    return TINK;
  },
  get drawn() {
    return TDRAWN;
  },
  get lin() {
    return MPF;
  },
  get rute() {
    return MRT;
  },
  pin: MTRN,
  nama: MNM,
  kini: trainNow,
  lintasan,
  // Memilih KA; null menutup kartunya
  pilih(no) {
    MSEL = no;
    if (!no && MFOL) keRute();
    else mapUpd();
  },
  ikuti(no) {
    MSEL = no;
    if (MFOL == no) keRute();
    else follow(no);
  },
  papan(c) {
    showStation(c);
    showV('vs');
  },
};
setInterval(() => MAP && !document.hidden && mapUpd(), 1000);

// ===== Peta di atas formulir (ponsel tegak) =====
// Peta yang sama dengan menu Peta dipinjam ke atas formulir sampai jadwal dicari, dan lagi saat formulirnya dibuka. Formulir menutupinya saat halaman
// digulir. Tidak tampil untuk pengguna baru dan pemilik rute favorit (kartunya didahulukan), selama Mode Perjalanan,
// bila ruangnya sempit, saat luring, di jaringan lambat, dan dalam mode hemat data.
const RUANG = matchMedia('(min-height: 640px) and (orientation: portrait)');
const PTA = {
  boleh:
    navigator.onLine &&
    !navigator.connection?.saveData &&
    !/[23]g/.test(navigator.connection?.effectiveType),
  siap: false, // formulir dan jadwal dahulu, baru peta
  ubah: false, // formulir dibuka lagi sesudah mencari
  di: false, // peta sedang dipinjam
  pusat: '', // stasiun asal yang ditampilkan
  // Dengan bilah pemberitahuan, sisa ruangnya kurang dari 140 px (css/map.css). Diukur sekali: tinggi layar di iPhone
  // berubah saat digulir.
  sempit: window.innerHeight < 762,
};
// Peta di atas formulir digeser sedikit (stasiun asal tetap terlihat) supaya cukup 2 × 2 gambar peta, bukan 2 × 3 atau 3 × 3.
function pusatkan() {
  const p = MAP.project(MGEO.stations[ca()], 12);
  const s = MAP.getSize();
  for (const k of ['x', 'y']) {
    const batas = Math.round(p[k] / 256) * 256; // tepi gambar peta terdekat
    const sisa = Math.max(0, 255 - s[k] / 2);
    p[k] = Math.min(batas + sisa, Math.max(batas - sisa, p[k]));
  }
  MAP.setView(MAP.unproject(p, 12), 12, { animate: false });
}
function petaAtas() {
  const ada =
    PTA.boleh &&
    RUANG.matches &&
    !WIDE.matches &&
    (!LZ || PTA.ubah) &&
    !FAV.length &&
    !LS.get('jalan', null) && // penanda Mode Perjalanan didahulukan
    LS.get('last', null) &&
    !(PTA.sempit && $('nban').firstChild);
  $('pta').hidden = !ada;
  $('lbr').classList.toggle('lbr', !!ada);
  const di = !!ada && PTA.siap && VIEW == 'vc';
  if (di != PTA.di) {
    PTA.di = di;
    PTA.pusat = '';
    $('ptx').inert = di; // hanya untuk dilihat
    (di ? $('ptx') : document.querySelector('.mpx')).prepend($('mpbox'));
  }
  if (!di || PTA.pusat == ca()) return;
  PTA.pusat = ca();
  mapReady().then(
    () => {
      if (!PTA.di) return;
      if (!PK) wilayah(wilSt(ca())); // selama pemilih terbuka, wilayahnya dipilih pengguna
      MSEL = MFOL = null;
      MAP.invalidateSize({ animate: false });
      pusatkan();
      mapUpd();
    },
    () => {
      PTA.boleh = false;
      petaAtas();
    },
  );
}
// Peta tidak digambar selama tidak terlihat: menunya tertutup, dan yang di atas formulir sudah tertutup formulir.
const petaMati = () =>
  $('vp').hidden && !(PTA.di && $('pk').hidden && scroller().scrollTop < $('lbr').offsetTop - 24);
RUANG.addEventListener('change', () => {
  PTA.sempit = window.innerHeight < 762;
  petaAtas();
});
setTimeout(() => {
  PTA.siap = true;
  petaAtas();
}, 500);
$('ptb').onclick = () => showV('vp');
$('ptn').onclick = () =>
  scroller().scrollTo({
    top: scroller().scrollTop > 40 ? 0 : $('lbr').offsetTop,
    behavior: CALM.matches ? 'auto' : 'smooth',
  });
