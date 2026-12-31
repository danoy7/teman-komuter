// ===== Per Stasiun: papan keberangkatan langsung dan jadwal seharian =====
const PS = $('ps');
let PM = 'B'; // B = papan, L = seharian
let PG = ''; // kelompok lintas|arah yang dipilih di tampilan seharian

PS.onclick = () => openPicker('Pilih Stasiun', PS.dataset.c, null, (c) => showStation(c));
function showStation(c) {
  setStp(PS, c);
  LS.set('st', c);
  PG = '';
  PX = false;
  SOPEN.clear();
  $('pbd')._sig = null;
  stInfo();
  ppr();
}

// Kode di kartu stasiun; layanan lain dan tautan pencarian dalam satu baris, supaya papannya cepat terlihat.
function stInfo() {
  const c = PS.dataset.c;
  PS.querySelector('small').textContent = `Stasiun · Kode ${scode(c)}`;
  $('shi').innerHTML =
    (TRN[c] ? `<span class="sb tx"><span class="xl">Terhubung</span>${modeChips(c)}</span>` : '') +
    '<button type="button" class="lnk" id="dari">Cari Jadwal dari Sini ›</button>';
}
// Stasiun ini menjadi asal pencarian; langkah berikutnya tinggal memilih tujuan.
$('shi').addEventListener('click', (e) => {
  if (!e.target.closest('#dari')) return;
  const c = PS.dataset.c;
  setRoute(c, cb() == c ? ca() : cb());
  showV('vc');
  refresh();
  foldForm(false);
  B.focus({ preventScroll: true });
  B.click();
});

function ppr() {
  if ($('vs').hidden) return;
  if (PM == 'B') brd();
  else daylist();
}

// Tujuan KA beserta lanjutannya: "Kampung Bandan → Bekasi" bila KA berganti nomor dan lanjut.
// Kata terakhirnya (.uj) menyatu dengan panah buka/tutup, supaya panahnya tidak turun baris sendirian.
const tip2 = (x) => esc(x).replace(/\S+$/, '<span class="uj">$&</span>');
const dstHtml = (dst, thr) =>
  thr ? `<b>${esc(dst)}</b><i class="thx"> → ${tip2(thr.dst)}</i>` : `<b>${tip2(dst)}</b>`;
const thrNote = (thr) =>
  thr ? `<span class="kb ol">Tetap di kereta · menjadi KA ${esc(thr.no)}</span>` : '';

// Sisa waktu satu baris: 1 jam atau lebih ditulis tanpa "lagi" (tetap dibacakan pembaca layar).
const stt = (x) => x.replace(/^(\d+ jam.*)( lagi)$/, '$1<span class="sr">$2</span>');

// Satu KA bisa dibuka untuk melihat stasiun berikutnya. Isinya baru dibuat saat dibuka, dan KA yang
// terbuka tetap terbuka saat papan digambar ulang.
const SOPEN = new Set(); // nomor KA yang sedang dibuka
function stopsAfter(no) {
  const o = PS.dataset.c;
  const t = T.find((x) => x.no == no);
  const i = t ? t.st.findIndex((z) => z[0] == o && z[1] != null) : -1;
  if (i < 0) return '';
  const end = t.st.length - 1;
  const li = t.st.slice(i).map(([c, m], k) => {
    const n = i + k;
    if (m == null && !serves(t.line, c)) return ''; // selalu dilewati, mis. Gambir
    const cls = `in${n == i ? ' e o' : n == end ? ' e x' : ''}${m == null ? ' ls' : ''}`;
    const note =
      m == null
        ? '<em class="lsp">Tidak Berhenti</em>'
        : n > i
          ? `<em class="el">+${m - t.st[i][1]} menit</em>`
          : '';
    const x = n > i && m != null ? xferChips(c, t.line) : '';
    return `<li class="${cls}"><b>${m == null ? '–' : fm(m)}</b><span>${esc(N[c])}${x ? `<span class="sb tx">${x}</span>` : ''}</span>${note}</li>`;
  });
  return `<ol class="d" style="--lc:${lc(t.line)}">${li.join('')}</ol>`;
}
const trainRow = (no, cls, sum, attr = '') =>
  `<details class="${cls}" data-no="${esc(no)}"${attr}${SOPEN.has(no) ? ' open' : ''}><summary>${sum}</summary>${SOPEN.has(no) ? stopsAfter(no) : ''}</details>`;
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
    if (!d.querySelector('ol')) d.insertAdjacentHTML('beforeend', stopsAfter(d.dataset.no));
  },
  true,
);

// Papan keberangkatan: beberapa KA berikutnya per lin dan arah, diperbarui tiap detik.
function brd() {
  const bx = $('pbd');
  if ($('vs').hidden || PM != 'B') return;
  const o = PS.dataset.c;
  const nf0 = nowF();
  const n0 = nowMin();
  const n = opMin(n0);
  const nf = n + (nf0 - n0);
  const clk = fm(n0) + '.' + String(Math.floor(nf0 * 60) % 60).padStart(2, '0');
  const G = boardRows(o, n, nf, nowTrips());
  const [kini] = dayNames();
  const sig = DAY + kini + JSON.stringify(G.map((g) => g.rows.map((r) => [r.no, r.st])));
  if (bx._sig !== sig) {
    bx._sig = sig;
    // Arah yang sudah habis: KA pertama pada hari operasi berikutnya, yang jenis harinya bisa berbeda.
    const iso = addDays(opDate(), 1);
    const nx = G.every((g) => g.rows.length) ? [] : groups(o, forDay(T, typeOf(iso), iso));
    const first = (g) => {
      const x = nx.find((y) => y.line == g.line && y.dir == g.dir);
      return x ? ` KA pertama ${esc(dateShort(iso))}, pukul <b>${fm(x.list[0].m)}</b>.` : '';
    };
    const html = G.length
      ? `<div class="pclk">Sekarang pukul <b class="fbc"></b></div>` +
        G.map(
          (g, q) =>
            `<div class="fb" style="--lc:${lc(g.line)}"><div class="fbh"><b role="heading" aria-level="3">${ico(g.line, 'sm')}Lin ${esc(LINES[g.line].short)} · ke ${lab(g.lab)}</b></div>${q ? '' : '<div class="fbg"><span>Pukul</span><span>Tujuan · Waktu Tiba</span><span>Berangkat</span></div>'}${
              g.rows.length
                ? g.rows
                    .map((r) => {
                      const chips =
                        thrNote(r.thr) +
                        (r.ev ? `<span class="kb">${esc(r.ev.name)}</span>` : '') +
                        (r.la ? '<span class="kb lo">KA Terakhir</span>' : '') +
                        (r.ls.length
                          ? `<span class="lsw">Tidak berhenti di ${esc(r.ls.join(', '))}</span>`
                          : '');
                      return trainRow(
                        r.no,
                        'fbr',
                        `<span class="fr1"><b class="ti">${r.k}</b><span class="dn">${dstHtml(r.dst, r.thr)}<small>KA ${esc(r.no)} · tiba ${r.ar}${viaTag(r.via)}</small></span><span class="stt ${r.st[0]}">${stt(r.st[1])}</span>${chips ? `<span class="tbt">${chips}</span>` : ''}</span>`,
                      );
                    })
                    .join('')
                : `<div class="fbs">Tidak ada KA lagi ${kini.toLowerCase()}.${first(g)}</div>`
            }</div>`,
        ).join('')
      : `<div class="n">Tidak ada KA yang berangkat dari ${esc(N[o])}.</div>`;
    redraw(bx, html);
  }
  bx.querySelectorAll('.fbc').forEach((e) => (e.textContent = clk));
}

// Jadwal seharian satu kelompok (lin + arah). Dibuka dari KA berikutnya; KA yang sudah lewat
// bisa ditampilkan, dan ada lompatan per jam.
let PX = false; // tampilkan KA yang sudah lewat
function daylist() {
  const o = PS.dataset.c;
  const pagi = dawnDay();
  const iso = pagi || (DAY == autoDay() ? VDATE : ''); // tanggal yang ditampilkan, bila bukan hari ini
  const G = groups(o, pagi ? forDay(T, typeOf(pagi), pagi) : TK);
  if (!G.length) {
    $('pg').innerHTML = '';
    $('pn').textContent = 'Tidak ada KA yang berangkat dari ' + N[o] + '.';
    $('pp').innerHTML = '';
    return;
  }
  if (!G.some((g) => g.line + '|' + g.dir == PG)) PG = G[0].line + '|' + G[0].dir;
  // Lin dan arah dalam satu baris: tombol bila stasiunnya dilayani satu lin, daftar pilihan bila lebih.
  const kunci = (x) => esc(x.line + '|' + x.dir);
  const g = G.find((x) => x.line + '|' + x.dir == PG);
  const isi = G.some((x) => x.line != g.line)
    ? `<label class="arh">${ico(g.line, 'sm')}<select aria-label="Pilih lin dan arah">${G.map(
        (x) =>
          `<option value="${kunci(x)}"${x == g ? ' selected' : ''}>${esc(LINES[x.line].short)} · ke ${lab(x.lab)}</option>`,
      ).join('')}</select></label>`
    : `<div class="seg sm" role="group" aria-label="Pilih arah">${G.map(
        (x) =>
          `<button class="${x == g ? 'on' : ''}" aria-pressed="${x == g}" type="button" data-g="${kunci(x)}">ke ${lab(x.lab)}</button>`,
      ).join('')}</div>`;
  // Digambar ulang hanya bila berubah, supaya daftar yang sedang dibuka tidak tertutup sendiri
  if (daylist.isi != isi || !$('pg').innerHTML) $('pg').innerHTML = daylist.isi = isi;
  const n = VDATE || pagi ? 0 : opMin(nowMin()); // tanggal lain: tidak ada yang sudah lewat
  const nx = g.list.find((x) => x.m >= n);
  const nPast = nx ? g.list.indexOf(nx) : g.list.length;
  const hide = !PX && nx && nPast > 0;
  $('pn').innerHTML =
    `${g.list.length} KA · ${iso ? esc(dateTxt(iso)) : DAY == 'L' ? 'Sabtu, Minggu, dan libur' : 'hari kerja'}.` +
    (VDATE ? ' <button type="button" class="lnk" id="pnr">Lihat Jadwal Hari Ini</button>' : '') +
    (nx ? '' : ' <b>Tidak ada KA lagi hari ini.</b>') +
    (hide
      ? ` <button type="button" class="lnk" id="pxb">Tampilkan ${nPast} KA Terlewat</button>`
      : '');
  const hours = [...new Set(g.list.map((x) => fm(x.m).slice(0, 2)))];
  const rows = g.list
    .map((x, k) => {
      const past = x.m < n,
        isn = n > 0 && x === nx;
      if (hide && past) return '';
      const odd = x.e != g.main;
      const chips =
        (isn
          ? `<span class="kb fast">Berangkat ${x.m - n ? dm(x.m - n) + ' lagi' : 'sekarang'}</span>`
          : '') +
        (k == 0 ? '<span class="kb">KA Pertama</span>' : '') +
        (k == g.list.length - 1 ? '<span class="kb lo">KA Terakhir</span>' : '') +
        thrNote(x.thr) +
        (x.t.wd ? '<span class="kb wd">Hanya Hari Kerja</span>' : '') +
        (x.t.ev ? `<span class="kb">${esc(x.t.ev.name)}</span>` : '') +
        (x.ls.length ? `<span class="lsw">Tidak berhenti di ${esc(x.ls.join(', '))}</span>` : '');
      const h = fm(x.m).slice(0, 2);
      const first = k == 0 || fm(g.list[k - 1].m).slice(0, 2) != h;
      return trainRow(
        x.t.no,
        `tr${past ? ' gone' : ''}${isn ? ' nxt' : ''}${k == g.list.length - 1 ? ' lst' : ''}${odd ? ' odd' : ''}`,
        `<b>${fm(x.m)}</b><span class="dn">${dstHtml(N[x.e], x.thr)} <small>KA ${esc(x.t.no)}${viaTag(x.via)}</small></span><span>${fm(x.ar)}</span>${chips ? `<span class="tbt">${chips}</span>` : ''}`,
        first ? ` data-h="${h}"` : '',
      );
    })
    .join('');
  const hj = $('pp').querySelector('.hj')?.scrollLeft || 0;
  redraw(
    $('pp'),
    `<div class="hj" role="group" aria-label="Lompat ke pukul">${hours.map((h) => `<button type="button" data-j="${h}">${h}</button>`).join('')}</div>` +
      `<div class="tb"><div><span>Pukul</span><span>Tujuan</span><span>Tiba di Tujuan</span></div>${rows}</div>`,
  );
  $('pp').querySelector('.hj').scrollLeft = hj;
}
$('pp').addEventListener('click', (e) => {
  const j = e.target.closest('.hj button');
  if (!j) return;
  let r = $('pp').querySelector(`.tb > [data-h="${j.dataset.j}"]`);
  if (!r) {
    PX = true;
    daylist();
    r = $('pp').querySelector(`.tb > [data-h="${j.dataset.j}"]`);
  }
  if (r) r.scrollIntoView({ block: 'start', behavior: 'smooth' });
});
$('pn').addEventListener('click', (e) => {
  if (e.target.closest('#pnr')) setDate('');
  if (e.target.closest('#pxb')) {
    PX = true;
    daylist();
  }
});
function pilihArah(v) {
  PG = v;
  PX = false;
  daylist();
}
$('pg').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  pilihArah(b.dataset.g);
  $('pg').querySelector(`[data-g="${PG}"]`)?.focus({ preventScroll: true });
});
$('pg').addEventListener('change', (e) => {
  pilihArah(e.target.value);
  $('pg').querySelector('select')?.focus({ preventScroll: true });
});
document.querySelectorAll('#pm button').forEach(
  (b) =>
    (b.onclick = () => {
      PM = b.dataset.pm;
      document.querySelectorAll('#pm button').forEach((y) => y.classList.toggle('on', y == b));
      $('pbd').hidden = PM != 'B';
      $('pls').hidden = PM != 'L';
      $('pbd')._sig = null;
      ppr();
    }),
);
setInterval(brd, 1000);
setInterval(() => {
  if (!$('vs').hidden && PM == 'L') daylist();
}, 30000);
