// ===== KA berikutnya di layar awal =====
// Sebelum tombol Lihat Jadwal ditekan, beberapa KA berikutnya untuk rute yang tertera sudah tampil.
$('form').insertAdjacentHTML('beforeend', '<div id="aw" hidden></div>');
// Rute pindah KA (j) yang ditampilkan bersama KA langsung (all): tiba 10 menit lebih awal, atau lebih, daripada KA
// langsung mana pun yang masih terkejar. Bila KA yang memutar disembunyikan (lihat detour) atau KA langsungnya hanya
// KA Bandara (air), semuanya ditampilkan.
const unggul = (a, b, all, air, j) =>
  air || detour(a, b).size || !all.some((z) => z.x >= j.dep && z.y < j.arr + 10);
function upcoming(a, b, n, max = 3) {
  const all = markSlower(directOf(a, b, TK, TCK));
  const air = all.some((z) => !useful(a, b)(z.t));
  // Pilihan terakhir (lateOf) hanya ada larut malam; pada jam lain tidak perlu dihitung.
  const late = n < 21 * 60 ? [] : lateOf(a, b, all);
  const inn = (m) => m >= n && m <= n + SPAN;
  const R = all.filter((z) => inn(z.x) && !z.dom).map((z) => ({ ...z, air }));
  const js = [
    ...journeys(netOf(a, b), a, b, n, n + SPAN, pindahFor(a, b)).filter(
      (j) => !R.length || unggul(a, b, all, air, j),
    ),
    ...late.filter((j) => inn(j.dep)),
  ];
  for (const j of js)
    if (j.legs.length > 1) R.push({ x: j.dep, y: j.arr, jn: j });
    else if (!all.some((z) => z.x == j.dep)) R.push({ ...j.legs[0], x: j.dep, y: j.arr });
  R.sort((p, q) => p.x - q.x || p.y - q.y);
  const z = R[R.length - 1];
  if (z && z.x >= endOf(a, b, all).x && !late.some((j) => j.dep > z.x))
    z.badge = ['lo', 'KA Terakhir'];
  return R.slice(0, max);
}
let AWK = ''; // rute yang sedang tampil di KA Berikutnya
let AWR = []; // KA Berikutnya, yang teratas lebih dulu
// Rute pada kartu hasil nomor k, atau pada kartu teratas KA Berikutnya
const awTop = (k, z = AWR[0]) => (k ? SHOWN[k] : z && (z.jn?.legs || [z]));
const ringkasRow = (x, y) =>
  `<div class="rkj"><b><span class="kjt"><span class="sr">Berangkat </span>${fm(x)}</span><span class="sr">, ${durTxt(x, y)}, </span><span aria-hidden="true">–</span><span class="kjt"><span class="sr">tiba </span>${fm(y)}</span></b><span class="cdn cd" data-x="${x}"></span></div>`;
// Satu baris kabar, hanya bila perlu: malam hari KA terakhir, atau sejak siang jadwal besok yang berbeda.
function kabar(a, b, R) {
  const n = opMin(nowMin());
  const akhir = n < 20 * 60 ? '' : lastRow(a, b, directOf(a, b, TK, TCK), R[R.length - 1].x);
  if (akhir || !DAYAUTO || n < 720 || n >= 1440) return akhir;
  const besok = addDays(opDate(), 1);
  if (typeOf(besok) == DAY) return '';
  const why = reasonOf(besok);
  return `<div class="hidn">${IC.cal}<span>Besok <b>${esc(why || 'hari kerja')}</b>, jadwalnya berbeda.</span></div>`;
}
// Seberapa sering KA datang pada jam ini, dan jenis waktunya: "KA tiap ±6 menit · jam sibuk"
function irama(a, b, n) {
  const x = directOf(a, b, TK, TCK)
    .filter((z) => useful(a, b)(z.t) && z.x >= n && z.x <= n + SPAN)
    .map((z) => z.x)
    .sort((p, q) => p - q);
  const jeda = x.length > 2 && Math.round((x.at(-1) - x[0]) / (x.length - 1));
  const why = reasonOf(opDate());
  const saat = why
    ? /^libur/.test(why)
      ? 'Libur nasional'
      : 'Akhir pekan'
    : sibuk(n)
      ? 'Jam sibuk'
      : '';
  if (!jeda) return saat;
  return `<span>KA tiap ±${jeda} menit</span>${saat && ` <span>· ${saat.toLowerCase()}</span>`}`;
}
let SEPI = {}; // isi layar awal saat tidak ada KA dalam 1 jam
function awUi() {
  petaAtas();
  const [a, b] = [ca(), cb()];
  const on = !LZ && a && b && a != b && isToday() && $('tmd').hidden && $('tma').hidden;
  const R = on ? upcoming(a, b, opMin(nowMin())) : [];
  // KA teratas pada rute yang sama baru saja berangkat: kartunya melaju ke kanan, KA berikutnya muncul di tempat yang sama.
  const pergi =
    VIEW == 'vc' &&
    !CALM.matches &&
    AWK == a + b &&
    R[0] &&
    AWR[0]?.x < R[0].x &&
    $('aw').querySelector('.uta');
  AWK = a + b;
  $('aw').hidden = !on;
  AWR = R;
  if (!LZ) $('s').textContent = on ? '' : 'Pilih stasiun asal dan tujuan, lalu tekan Lihat Jadwal.';
  const info = (z) => infoRow(z.jn ? journeyInfo(z.jn) : directInfo(z), z) + altNote(z);
  // KA terdekat menjadi kartu utama; sesudahnya cukup baris ringkas.
  const [z0, ...lain] = R;
  let h = z0
    ? `<button type="button" class="r uta">${times(z0.x, z0.y)}${info(z0)}</button>` +
      (lain.length
        ? `<div class="rks">${lain.map((z) => `<button type="button" class="r">${ringkasRow(z.x, z.y)}${info(z)}</button>`).join('')}</div>`
        : '') +
      kabar(a, b, R)
    : '';
  if (on && !h) {
    const n = opMin(nowMin());
    // awUi dipanggil tiap menit, sedangkan jawabannya tetap sama selama jam ini.
    const key = [a, b, DAY, viewDate(), Math.floor(n / 60)].join();
    if (key != SEPI.key) {
      const late = n < 21 * 60 ? [] : lateOf(a, b, directOf(a, b, TK, TCK));
      const { text, act, x, k, ket } = nextInfo(a, b, late, n + SPAN);
      SEPI = {
        key,
        h: x
          ? `<div class="nanti"><b class="cdn cd" data-x="${x}" data-k="${k}"></b><p>${ket}</p><div class="nila">${act}</div></div>`
          : `<p>Tidak ada KA dalam 1 jam ke depan.${text}</p><div class="nila">${act}</div>`,
      };
    }
    h = SEPI.h;
  }
  if ($('aw')._h !== h)
    $('aw').innerHTML =
      ($('aw')._h = h) &&
      `<h2>KA Berikutnya${favAt(a, b) < 0 ? '' : ' <small>★ Rute Favorit</small>'} <small class="irm"></small></h2>${h}`;
  const irm = $('aw').querySelector('.irm');
  if (irm) irm.innerHTML = z0 ? irama(a, b, opMin(nowMin())) : '';
  tick();
  if (!pergi) return;
  const k = $('aw').querySelector('.uta');
  Object.assign(pergi.style, { position: 'absolute', top: k.offsetTop + 'px', zIndex: 1 });
  pergi.inert = true;
  $('aw').append(pergi);
  const gerak = { duration: 450, easing: 'cubic-bezier(.3,0,.2,1)' };
  pergi.animate({ transform: 'translateX(60%)', opacity: 0 }, gerak).onfinish = () =>
    pergi.remove();
  k.animate({ opacity: [0, 1] }, gerak);
}
$('aw').onclick = (e) => {
  const x = e.target.closest('button');
  if (!x) return;
  if (x.dataset.at) return jumpTo(x);
  // KA yang diketuk langsung terbuka di hasilnya
  const nos = (l) => l.map((z) => z.t.no).join();
  const no = nos(awTop('', AWR[[...$('aw').querySelectorAll('.r')].indexOf(x)]));
  submit();
  const d = [...$('o').querySelectorAll('.r')].find((q) => nos(SHOWN[q.dataset.k]) == no);
  if (!d) return;
  d.open = true;
  const s = d.firstElementChild;
  s.focus({ preventScroll: true });
  if (s.getBoundingClientRect().bottom > window.innerHeight / 2) d.scrollIntoView();
};
