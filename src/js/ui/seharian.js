// ===== Jadwal Seharian: tab kedua Per Stasiun, untuk satu lin dan arah =====
let PG = ''; // kelompok lin|arah yang dipilih
let PX = false; // KA yang sudah lewat ditampilkan
let JAM = ''; // jam yang terakhir dilompati
let SDI = ''; // stasiun yang terakhir digambar
let SARG = []; // jadwal, jenis hari, dan tanggal dari aplikasi
const kunci = (g) => g.line + '|' + g.dir;

// trips, day, date: jadwal, jenis hari, dan tanggal yang aktif di aplikasi. baru: layarnya baru dibuka.
function seharian(trips, day, date, baru) {
  SARG = [trips, day, date];
  const o = PS.dataset.c;
  if (o != SDI) PG = '';
  if (o != SDI || baru) {
    PX = false;
    JAM = '';
  }
  SDI = o;
  const pagi = dawnDay();
  const iso = pagi || (day == typeOf(viewDate()) ? date : ''); // tanggal yang ditampilkan, bila bukan hari ini
  const G = groups(o, pagi ? forDay(T, typeOf(pagi), pagi) : trips);
  if (!G.length) {
    $('pg').innerHTML = '';
    $('pn').textContent = '';
    $('pp').innerHTML = `<p class="n">Tidak ada KA yang berangkat dari ${esc(N[o])}.</p>`;
    return;
  }
  // Selama belum dipilih, arahnya mengikuti rute terakhir pengguna.
  const g = G.find((x) => kunci(x) == PG) || searah(G)[0] || G[0];
  PG = kunci(g);
  pilihan(G, g);
  $('pn').innerHTML =
    (iso
      ? esc(dateShort(iso))
      : `Jadwal ${day == 'L' ? 'Sabtu, Minggu, dan libur' : 'hari kerja'}`) +
    (date ? '<button type="button" class="lnk" id="pnr">Lihat Jadwal Hari Ini</button>' : '');

  const n0 = nowMin();
  const kini = opMin(n0) + nowF() - n0;
  const n = pagi || date ? 0 : kini; // tanggal lain: tidak ada yang sudah lewat
  const nx = g.list.findIndex((x) => x.m > n - 1);
  const lewat = nx < 0 ? g.list.length : nx;
  const jam = (x) => fm(x.m).slice(0, 2);
  const baris = g.list.map((x, k) => {
    const past = k < lewat;
    if (past && !PX) return '';
    const dekat = n > 0 && k == nx;
    return kaRow(boardRow(x, n), {
      cls: ` tr${past ? ' gone' : ''}${dekat ? ' nxt dk ut' : ''}`,
      attr: k && jam(g.list[k - 1]) == jam(x) && (PX || k != nx) ? '' : ` data-h="${jam(x)}"`,
      pula:
        (k ? '' : '<span class="kb">KA Pertama</span>') +
        (x.t.wd ? '<span class="kb wd">Hanya Hari Kerja</span>' : ''),
      sisa: dekat,
    });
  });
  // Lewat tengah malam: KA malam ini yang belum berangkat mendahului jadwal hari berikutnya.
  const malam = pagi
    ? (groups(o, nowTrips()).find((x) => kunci(x) == PG)?.list || []).filter((x) => x.m > kini - 1)
    : [];
  if (malam.length)
    baris.unshift(
      '<h3 class="hrb">Masih Malam Ini</h3>',
      ...malam.map((x, k) =>
        kaRow(boardRow(x, kini), { cls: k ? ' tr' : ' tr nxt dk ut', sisa: !k }),
      ),
      `<h3 class="hrb">${esc(dateShort(pagi))}</h3>`,
    );
  // Tombol KA terlewat berada tepat di atas KA berikutnya, jadi tempatnya tidak berubah saat ditekan.
  if (lewat)
    baris.splice(
      lewat,
      0,
      `<button type="button" class="lnk" id="pxb" aria-expanded="${PX}">${PX ? 'Sembunyikan' : 'Tampilkan'} ${lewat} KA Terlewat</button>`,
      nx < 0 ? habis(g) : '',
    );

  const ujung = (nama, x) =>
    `<div><small>${nama}</small> <b>${fm(x.m)}</b><small>sampai ${esc(N[x.e])}</small></div>`;
  const pp = $('pp');
  const ada = [...new Set(g.list.map(jam))];
  const pilih = JAM || (nx < 0 || malam.length ? '' : jam(g.list[nx]));
  const atas =
    `<div class="hfl">${ujung('KA Pertama', g.list[0])}${ujung('KA Terakhir', g.list.at(-1))}</div>` +
    `<div class="hj" role="group" aria-label="Lompat ke pukul">${ada.map((h) => `<button type="button" data-j="${h}"${h == pilih ? ' aria-current="true"' : ''}>${h}</button>`).join('')}</div>`;
  const isi = `<div class="fb" style="--lc:${lc(g.line)}">${G.length > 1 ? '' : kepalaArah(g)}${baris.join('')}</div>`;
  if (pp._isi == atas + isi && !baru) return;
  pp._isi = atas + isi;
  const geser = baru || pp._k != o + PG ? -1 : pp.querySelector('.hj').scrollLeft;
  pp._k = o + PG;
  redraw(pp, atas + isi);
  // Deretan jam mulai dari jam KA berikutnya, bukan dari pagi.
  const hj = pp.querySelector('.hj');
  hj.scrollLeft = geser < 0 ? (hj.querySelector('[aria-current]')?.offsetLeft ?? 0) - 16 : geser;
}

// Pilihan arah: tombol bila stasiunnya dilayani satu lin, daftar pilihan bila lebih. Satu arah saja: tidak ada
// yang perlu dipilih, arahnya menjadi judul daftar. Digambar ulang hanya bila berubah, supaya daftar yang
// sedang dibuka tidak tertutup sendiri.
function pilihan(G, g) {
  const isi =
    G.length < 2
      ? ''
      : G.some((x) => x.line != g.line)
        ? `<label class="arh">${ico(g.line, 'sm')}<select aria-label="Pilih lin dan arah">${G.map(
            (x) =>
              `<option value="${esc(kunci(x))}"${x == g ? ' selected' : ''}>${esc(LINES[x.line].short)} · ke ${esc(x.lab)}</option>`,
          ).join('')}</select></label>`
        : `<div class="seg sm" role="group" aria-label="Pilih arah">${G.map(
            (x) =>
              `<button class="${x == g ? 'on' : ''}" aria-pressed="${x == g}" type="button" data-g="${esc(kunci(x))}">ke ${lab(x.lab)}</button>`,
          ).join('')}</div>`;
  if (pilihan.isi != isi) $('pg').innerHTML = pilihan.isi = isi;
}
function pilihArah(v, fokus) {
  PG = v;
  seharian(...SARG, true);
  timbul($('pp'));
  $('pg').querySelector(fokus)?.focus({ preventScroll: true });
}
$('pg').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) pilihArah(b.dataset.g, '.on');
});
$('pg').addEventListener('change', (e) => pilihArah(e.target.value, 'select'));
$('pn').addEventListener('click', (e) => {
  if (e.target.closest('#pnr')) setDate('');
});

$('pp').addEventListener('click', (e) => {
  const x = e.target.closest('#pxb');
  if (x) {
    const y = x.getBoundingClientRect().top;
    PX = !PX;
    seharian(...SARG);
    const b = $('pxb');
    b.focus({ preventScroll: true });
    scroller().scrollTop += b.getBoundingClientRect().top - y;
    return;
  }
  const j = e.target.closest('.hj button');
  if (!j) return;
  JAM = j.dataset.j;
  const ke = () => $('pp').querySelector(`.tr[data-h="${JAM}"]`);
  // Jam yang semua KA-nya sudah lewat: yang terlewat ikut ditampilkan.
  if (!ke()) PX = true;
  seharian(...SARG);
  const r = ke();
  // Berhenti di bawah deretan jam, yang tingginya mengikuti ukuran huruf.
  const hj = $('pp').querySelector('.hj');
  const atas = Math.max(0, parseFloat(getComputedStyle(hj).top));
  r.style.scrollMarginTop = Math.ceil(hj.offsetHeight + atas) + 'px';
  r.scrollIntoView({ block: 'start', behavior: CALM.matches ? 'auto' : 'smooth' });
  // Fokus ikut pindah, supaya tombol Tab melanjutkan dari KA itu dan tidak kembali ke atas.
  r.querySelector('summary').focus({ preventScroll: true });
});
