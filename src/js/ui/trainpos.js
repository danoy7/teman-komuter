// ===== Animasi posisi KA di daftar perhentian (seperti aplikasi Jalur Bekasi) =====
// Penanda ▼ kuning bergerak halus di antara dua stasiun menurut jadwal; ruas yang sedang dilalui
// diberi garis putus-putus berjalan, dan jejak di belakang KA berupa batang kuning + panah berjalan.
// Diperbarui tiap 5 detik untuk kartu yang sedang terbuka.
const TP_STEP = 5000;
const tpNow = () => {
  const t = nowF();
  return t < DAY_CUT ? t + 1440 : t;
};
function tpClear(ol) {
  ol.querySelectorAll(':scope > .trn, :scope > .sgm, :scope > .fill, :scope > .fm').forEach((x) =>
    x.remove(),
  );
  if (!ol.closest('#o')) tpNote(ol, '');
  delete ol.dataset.k;
}
function unfold(ol) {
  if (!ol || !ol.classList.contains('fold')) return;
  ol.classList.remove('fold');
  const m = ol.querySelector(':scope > li.in.more');
  if (m) m.remove();
}
function tpEl(ol, cls, tag = 'div') {
  let e = ol.querySelector(':scope > .' + cls);
  if (!e) {
    e = document.createElement(tag);
    e.className = cls;
    e.setAttribute('aria-hidden', 'true');
    ol.appendChild(e);
  }
  return e;
}
const tpName = (li) => (li ? li.querySelector(':scope > span').firstChild.textContent : '');

// Satu kalimat dan satu aturan untuk posisi KA di kartu tertutup, kartu terbuka, dan Mode Perjalanan. Peta memakai
// perhitungan yang sama (positions). Kosong bila KA belum berangkat atau sudah sampai di stasiun akhirnya.
const kataKa = (henti, nama) => `KA ${henti ? 'berhenti di' : 'menuju'} ${nama}`;
function posisiKa(t, n) {
  const p = positions([t], n, DWELL)[0];
  return p ? kataKa(p.at || p.a == p.b, N[p.at || p.b]) : '';
}
const tandaKa = (teks) =>
  `<i class="tmk" aria-hidden="true"></i>${esc(teks)} <small>· perkiraan</small>`;
// Baris posisi KA tepat di atas daftar stasiunnya; html kosong menghapusnya.
function tpNote(ol, html) {
  let st = ol.previousElementSibling;
  if (!st?.matches('.trs')) {
    if (!html) return;
    ol.insertAdjacentHTML('beforebegin', '<p class="trs"></p>');
    st = ol.previousElementSibling;
  }
  if (!html) st.remove();
  else if (st.dataset.h != html) st.innerHTML = st.dataset.h = html;
}

function tpOne(ol, t) {
  if (ol.closest('details:not([open])')) return tpClear(ol); // kartu atau rincian tertutup
  const L = [...ol.querySelectorAll(':scope > li')].filter((l) => l.dataset.m !== '');
  if (!L.length) return tpClear(ol);
  const M = L.map((l) => +l.dataset.m);
  // Tandai stasiun yang sudah dilewati KA, hanya selama KA itu sedang berjalan hari ini. Untuk
  // perjalanan yang sudah selesai atau jadwal hari lain, semua stasiun tampil normal.
  const main = ol.parentElement.matches('details.pre') ? ol.parentElement.nextElementSibling : ol;
  const ends = main
    ? [...main.querySelectorAll(':scope > li')]
        .filter((l) => l.dataset.m !== '')
        .map((l) => +l.dataset.m)
    : M;
  const running = t < Math.max(...ends, ...M);
  let passed = false;
  for (const li of ol.querySelectorAll(':scope > li')) {
    if (li.dataset.m !== '') passed = running && +li.dataset.m < Math.floor(t);
    li.classList.toggle('lw', passed);
  }
  // KA belum berangkat dari stasiun awalnya: tanpa penanda. Jamnya sudah ada di stasiun naik.
  if (ol.dataset.p === '' && t < M[0]) return tpClear(ol);
  // Titik stasiun ada di baris namanya, setinggi jamnya
  const jam = (l) => l.firstElementChild.offsetTop + l.firstElementChild.offsetHeight / 2;
  const c = (l) => l.offsetTop + jam(l);
  // Titik maya di atas daftar = stasiun sebelumnya (KA sedang menuju stasiun pertama daftar ini).
  // Bila rincian "Menuju …" di atasnya terbuka, titik itu = stasiun terakhirnya agar jejak menyambung.
  const P = ol.dataset.p !== '' ? +ol.dataset.p : null;
  // Penanda posisi butuh semua stasiun terlihat: buka lipatan selama KA berjalan di daftar ini.
  const inn = L.filter((l) => l.classList.contains('in'));
  if (t >= (P != null ? Math.min(P, M[0]) : M[0]) && inn.length && t < +inn.at(-1).dataset.m)
    unfold(ol);
  let py = 0;
  const pre = ol.previousElementSibling;
  if (P != null && pre && pre.matches('details.pre[open]')) {
    const last = pre.querySelector('ol.d > li:last-of-type');
    if (last) {
      py = last.getBoundingClientRect().top + jam(last) - ol.getBoundingClientRect().top;
    }
  }
  const pts = (P != null ? [[P, py, null]] : []).concat(
    // Stasiun sesudah turun yang masih dilipat tidak punya letak, jadi KA tidak digambar di sana.
    L.filter((l) => l.offsetHeight).map((l) => [+l.dataset.m, c(l), l]),
  );
  if (pts.length < 2 || t < pts[0][0] || t >= pts[pts.length - 1][0]) return tpClear(ol);
  let k = 0;
  while (k < pts.length - 2 && t >= pts[k + 1][0]) k++;
  const [m0, y0] = pts[k];
  const [m1, y1, l1] = pts[k + 1];
  // Penanda berhenti di stasiun selama kalimat posisinya berkata "berhenti" (aturan yang sama dengan positions)
  const henti = l1 == L.at(-1) ? 0 : Math.min(DWELL, (m1 - m0) / 4);
  const f = Math.min(1, Math.max(0, (t - m0) / (m1 - m0 - henti || 1)));
  const y = y0 + (y1 - y0) * f;

  const sg = tpEl(ol, 'sgm');
  const fl = tpEl(ol, 'fill');
  const fmv = tpEl(ol, 'fm');
  const tr = tpEl(ol, 'trn', 'i');
  tr.title = 'Perkiraan posisi KA menurut jadwal';
  // Pindah ruas (atau baru dibuat): langsung loncat tanpa transisi.
  const jump = ol.dataset.k != String(k);
  ol.dataset.k = k;
  if (jump) [fl, fmv, tr].forEach((x) => (x.style.transition = 'none'));
  sg.style.top = y0 + 'px';
  sg.style.height = y1 - y0 + 'px';
  const half = Math.max(0, y - y0) / 2;
  fl.style.top = y0 + 'px';
  fl.style.height = half + 'px';
  fmv.style.top = y0 + half + 'px';
  fmv.style.height = Math.max(0, half - 6) + 'px';
  tr.style.top = y - 8 + 'px';
  if (jump) {
    void tr.offsetHeight;
    [fl, fmv, tr].forEach((x) => (x.style.transition = ''));
  }

  if (!ol.closest('#o')) tpNote(ol, tandaKa(kataKa(f == 1, tpName(l1)))); // kartu hasil: tpKartu
}

// Posisi KA di kartu hasil: satu kalimat di atas daftar stasiunnya. Bila ada rincian "Stasiun sebelum …" (KA langsung),
// kalimat itu menjadi judulnya; pada rute dengan pindah KA, satu baris sendiri di atas daftar KA itu.
// KA lanjutan baru disebut setelah meninggalkan stasiun sebelum tempat Anda naik.
function tpKartu(card, t) {
  const legs = SHOWN[card.dataset.k];
  if (!legs) return;
  const lists = card.querySelectorAll('ol.d:not(details.pre ol)');
  legs.forEach(({ t: ka, i, j }, n) => {
    const ol = lists[n];
    if (!ol) return;
    const atas = ol.previousElementSibling;
    const pt = atas?.matches('details.pre') && atas.querySelector('.pt');
    const [c0, m0] = ka.st.find((z) => z[1] != null);
    let h = posisiKa(ka, t);
    if ((n && t < +(ol.dataset.p || m0)) || (legs.length > 1 && t >= ka.st[j][1])) h = '';
    // Selama hitung mundurnya "Berangkat sekarang", KA belum disebut menuju stasiun berikutnya
    if (h && Math.floor(t) == ka.st[i][1]) h = `KA berangkat dari ${N[ka.st[i][0]]}`;
    if (h) h = tandaKa(h);
    else if (!n && i && t < m0)
      h = `KA belum berangkat dari ${esc(N[c0])} <small>· berangkat pukul ${fm(m0)}, ${dm(Math.ceil(m0 - t))} lagi</small>`;
    if (pt) {
      pt.dataset.base ??= pt.innerHTML;
      h = h ? `${h}<span class="sr">. ${esc(pt.dataset.sr)}</span>` : pt.dataset.base;
      if (pt.dataset.h != h) pt.innerHTML = pt.dataset.h = h;
    } else tpNote(ol, h);
  });
}

function trainPos() {
  const t = tpNow();
  // Posisi KA hanya bermakna untuk jadwal hari ini. Bila jenis hari dipilih manual dan berbeda
  // dengan hari ini (merencanakan hari lain), tidak ada penanda, keterangan, atau stasiun pudar.
  if (!isToday()) {
    document.querySelectorAll('#o details.r ol.d').forEach((ol) => {
      tpClear(ol);
      ol.querySelectorAll(':scope > li.lw').forEach((li) => li.classList.remove('lw'));
    });
    document.querySelectorAll('#o .trs').forEach((e) => e.remove());
    document.querySelectorAll('#o details.pre .pt[data-base]').forEach((pt) => {
      pt.innerHTML = pt.dataset.h = pt.dataset.base;
    });
    return;
  }
  document.querySelectorAll('#o details.r ol.d').forEach((ol) => tpOne(ol, t));
  document.querySelectorAll('#o details.r[open]').forEach((r) => tpKartu(r, t));
}
document.addEventListener(
  'toggle',
  (e) => {
    if (e.target.matches && e.target.matches('details.r, details.pre')) trainPos();
  },
  true,
);
setInterval(trainPos, TP_STEP);
