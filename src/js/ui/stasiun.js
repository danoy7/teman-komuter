// ===== Per Stasiun: papan keberangkatan langsung. Jadwal seharian ada di ui/seharian.js (berkas kedua) =====
const PS = $('ps');
let PM = 'B'; // B = papan, L = seharian

PS.onclick = () => openPicker('Pilih Stasiun', PS.dataset.c, null, (c) => showStation(c));
function showStation(c) {
  setStp(PS, c);
  LS.set('st', c);
  SOPEN.clear();
  $('pbd')._sig = null;
  stInfo();
  ppr();
  timbul($('pbd'), $('pls'));
}

function stInfo() {
  const x = modeChips(PS.dataset.c);
  $('shi').innerHTML = x && `<span class="sb tx"><span class="xl">Terhubung</span>${x}</span>`;
}
// Stasiun ini menjadi asal pencarian; langkah berikutnya tinggal memilih tujuan.
$('dari').onclick = () => {
  const c = PS.dataset.c;
  const sama = wilSt(c) == wilSt(cb());
  if (sama) setRoute(c, cb() == c ? ca() : cb());
  showV('vc');
  refresh();
  foldForm(false);
  B.focus({ preventScroll: true });
  pilihTujuan(c, !sama);
};

// $('pbd')._sig kosong = layarnya baru dibuka atau stasiunnya diganti: urutan arah dan jam pilihan mulai lagi.
async function ppr() {
  if ($('vs').hidden) return;
  if (PM == 'B') return brd();
  if (!SIAP) {
    $('pn').textContent = '';
    $('pp').innerHTML ||= tunggu('Memuat jadwal…');
    await jalan();
    if (PM == 'B' || $('vs').hidden) return; // sudah pindah selagi menunggu
  }
  const baru = !$('pbd')._sig;
  $('pbd')._sig = 'L';
  if (SIAP) SIAP.seharian(TK, DAY, VDATE, baru);
  else
    $('pp').innerHTML =
      '<p class="n">Jadwal seharian tidak bisa dimuat. Periksa koneksi internet, lalu coba lagi.</p>';
}

// Kata terakhir nama tujuan (.uj) menyatu dengan panah buka/tutup, supaya panahnya tidak turun baris sendirian.
const dstHtml = (x) => `<b>${esc(x).replace(/\S+$/, '<span class="uj">$&</span>')}</b>`;

// Sisa waktu satu baris: 1 jam atau lebih ditulis tanpa "lagi" (tetap dibacakan pembaca layar).
const stt = (x) => x.replace(/^(\d+ jam.*)( lagi)$/, '$1<span class="sr">$2</span>');

// Satu KA bisa dibuka untuk melihat stasiun berikutnya. Isinya baru dibuat saat dibuka, dan KA yang
// terbuka tetap terbuka saat papan digambar ulang.
const SOPEN = new Set(); // nomor KA yang sedang dibuka
function stopsAfter(no, lanjut) {
  const o = PS.dataset.c;
  const L = TLT.f(T);
  const t = L.find((x) => x.no == no);
  const i = t ? t.st.findIndex((z) => z[0] == o && z[1] != null) : -1;
  if (i < 0) return '';
  // KA yang berganti nomor (Full Racket): perhentiannya diteruskan sampai tujuan akhirnya.
  const b = L.find((x) => x.no == lanjut);
  const st = [...t.st.slice(i), ...(b ? b.st.slice(1) : [])];
  const ganti = b ? t.st.length - 1 - i : -1;
  const li = st.map(([c, m], n) => {
    if (m == null && !serves(t.line, c)) return ''; // selalu dilewati, mis. Gambir
    const cls = `in${n ? (n == st.length - 1 ? ' e x' : '') : ' e o'}${m == null ? ' ls' : ''}`;
    const note =
      m == null
        ? '<em class="lsp">Tidak Berhenti</em>'
        : n
          ? `<em class="el">+${m - st[0][1]} menit</em>`
          : '';
    const x =
      (n == ganti
        ? `<span class="xl">Lanjut pukul ${fm(b.st[0][1])} sebagai KA ${noKa(b.no)}</span>`
        : '') + (n && m != null ? xferChips(c, t.line) : '');
    return `<li class="${cls}"><b>${m == null ? '–' : fm(m)}</b><span>${esc(N[c])}${x ? `<span class="sb tx">${x}</span>` : ''}</span>${note}</li>`;
  });
  return `<ol class="d" style="--lc:${lc(t.line)}">${li.join('')}</ol>`;
}
// Satu baris KA, sama di kedua tab: jam, tujuan, nomor KA dan waktu tiba, lalu sisa waktu dan lencana.
// `pula`: lencana tambahan. Sisa waktu yang tidak muat di samping tujuan turun sendiri ke bawahnya.
function kaRow(r, { cls = '', attr = '', pula = '', sisa = true } = {}) {
  const chips =
    pula +
    (r.thr ? `<span class="kb ol">Tetap di Kereta sampai ${esc(r.thr.dst)}</span>` : '') +
    (r.ev ? `<span class="kb">${esc(r.ev.name)}</span>` : '') +
    (r.la ? '<span class="kb lo">KA Terakhir</span>' : '') +
    (r.lk ? `<span class="kb lo">KA Terakhir ke ${esc(r.dst)}</span>` : '') +
    (r.ls.length ? `<span class="lsw">Tidak berhenti di ${esc(r.ls.join(', '))}</span>` : '');
  const buka = SOPEN.has(r.no);
  return `<details class="fbr${cls}" data-no="${esc(r.no)}"${r.thr ? ` data-l="${esc(r.thr.no)}"` : ''}${attr}${buka ? ' open' : ''}><summary><span class="fr1"><b class="ti">${r.k}</b><span class="fr2"><span class="dn">${dstHtml(r.dst)}<small>KA ${noKa(r.no)} · tiba\u00a0${r.ar}${viaTag(r.via)}</small></span>${sisa ? `<span class="stt ${r.st[0]}">${stt(r.st[1])}</span>` : ''}${chips ? `<span class="tbt">${chips}</span>` : ''}</span></span></summary>${buka ? stopsAfter(r.no, r.thr?.no) : ''}</details>`;
}
const kepalaArah = (g) =>
  `<div class="fbh"><b role="heading" aria-level="3">${ico(g.line, 'sm').replace('role="img"', 'aria-hidden="true"')}Lin ${esc(LINES[g.line].short)} · ke ${lab(g.lab)}</b></div>`;
// Arah yang sudah habis: KA pertama pada hari operasi berikutnya, yang jenis harinya bisa berbeda.
function habis(g) {
  const iso = addDays(opDate(), 1);
  const x = groups(PS.dataset.c, forDay(T, typeOf(iso), iso)).find(
    (y) => y.line == g.line && y.dir == g.dir,
  );
  if (!x) return `<div class="fbs">Tidak ada KA lagi ${dayNames()[0].toLowerCase()}.</div>`;
  const m = x.list[0].m;
  return `<div class="fbs"><b>KA pertama ${dm(m + 1440 - opMin(nowMin()))} lagi</b><br>${esc(dateShort(iso))} pukul ${fm(m)}</div>`;
}

// Arah yang searah dengan rute terakhir pengguna: ke tujuannya, atau pulang bila papannya di stasiun tujuan.
// Bila tidak ada KA langsung, arah yang melewati stasiun tempat pindah ke lin tujuan. Belum pernah mencari: tidak ada.
function searah(G, o = PS.dataset.c) {
  const c = o == cb() ? ca() : cb();
  if (!LS.get('last', null) || o == c) return [];
  const Z = G.filter(useful(o, c));
  const z = Z.filter((g) => menuju(g, (x) => x == c));
  return z.length
    ? z
    : Z.filter((g) => menuju(g, (x) => STL[x].some((k) => STL[c].includes(k) && !LINES[k].only)));
}
// Menulis ulang daftar tanpa menghilangkan fokus papan ketik.
function redraw(box, html) {
  const f = document.activeElement?.closest?.('details[data-no]');
  const no = f && box.contains(f) ? f.dataset.no : '';
  box.innerHTML = html;
  if (no)
    box
      .querySelector(`details[data-no="${CSS.escape(no)}"] > summary`)
      ?.focus({ preventScroll: true });
}
$('vs').addEventListener(
  'toggle',
  (e) => {
    const d = e.target;
    if (!d.matches('details[data-no]')) return;
    if (!d.open) return SOPEN.delete(d.dataset.no);
    SOPEN.add(d.dataset.no);
    if (!d.querySelector('ol'))
      d.insertAdjacentHTML('beforeend', stopsAfter(d.dataset.no, d.dataset.l));
  },
  true,
);

// Papan keberangkatan: beberapa KA berikutnya per lin dan arah, diperbarui tiap detik. Arah pengguna paling
// atas, lalu yang berangkat lebih dahulu. Urutannya tetap selama papan dibuka, supaya kartunya tidak bertukar tempat.
let URUT = [];
function brd() {
  const bx = $('pbd');
  if ($('vs').hidden || PM != 'B') return;
  const n0 = nowMin();
  const nf = opMin(n0) + nowF() - n0;
  const G = boardRows(PS.dataset.c, nf, TLT.f(nowTrips()));
  if (!bx._sig) {
    const z = searah(G);
    const awal = (g) => g.rows[0]?.m ?? 1e4;
    URUT = [...G]
      .sort((x, y) => z.includes(y) - z.includes(x) || awal(x) - awal(y))
      .map((g) => g.line + g.dir);
    $('pn').innerHTML = 'Pukul <b class="fbc"></b>';
  }
  const no = (g) => URUT.indexOf(g.line + g.dir);
  G.sort((x, y) => no(x) - no(y));
  const sig =
    DAY +
    dayNames()[0] +
    JSON.stringify(G.map((g) => (g.rows.length ? g.rows.map((r) => [r.no, r.st]) : n0)));
  if (bx._sig !== sig) {
    const sesudah = bx._sig && SIAP?.geser(bx);
    bx._sig = sig;
    let ke = 0; // arah teratas yang masih punya KA: KA terdekatnya satu-satunya yang berlatar penuh
    redraw(
      bx,
      G.map(
        (g) =>
          `<div class="fb" data-g="${esc(g.line + g.dir)}" style="--lc:${lc(g.line)}">${kepalaArah(g)}${g.rows.map((r, k) => kaRow(r, { cls: k ? '' : ke++ ? ' dk' : ' dk ut' })).join('') || habis(g)}</div>`,
      ).join('') ||
        `<div class="n">Tidak ada KA yang berangkat dari ${esc(N[PS.dataset.c])}.</div>`,
    );
    sesudah?.();
  }
  $('pn').querySelector('.fbc').textContent =
    fm(n0) + '.' + String(Math.floor(nowF() * 60) % 60).padStart(2, '0');
}
document.querySelectorAll('#pm button').forEach(
  (b) =>
    (b.onclick = () => {
      PM = b.dataset.pm;
      document.querySelectorAll('#pm button').forEach((y) => y.classList.toggle('on', y == b));
      $('pbd').hidden = PM != 'B';
      $('pls').hidden = PM != 'L';
      $('pbd')._sig = null;
      ppr();
      timbul($('pbd'), $('pls'));
    }),
);
setInterval(brd, 1000);
setInterval(() => PM == 'L' && ppr(), 30000);
