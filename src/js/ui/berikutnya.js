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
    ...journeys(netOf(a, b), a, b, n, n + SPAN, legsFor(a, b)).filter(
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
let SEPI = {}; // isi layar awal saat tidak ada KA dalam 1 jam
function awUi() {
  petaAtas();
  const [a, b] = [ca(), cb()];
  const on = !LZ && a && b && a != b && isToday() && $('tmd').hidden && $('tma').hidden;
  const R = on ? upcoming(a, b, opMin(nowMin())) : [];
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
    // awUi dipanggil tiap 20 detik, sedangkan jawabannya tetap sama selama jam ini.
    const key = [a, b, DAY, viewDate(), Math.floor(n / 60)].join();
    if (key != SEPI.key) {
      const late = n < 21 * 60 ? [] : lateOf(a, b, directOf(a, b, TK, TCK));
      const { text, act } = nextInfo(a, b, late, n + SPAN);
      SEPI = {
        key,
        h: `<p>Tidak ada KA dalam 1 jam ke depan.${text}</p><div class="nila">${act}</div>`,
      };
    }
    h = SEPI.h;
  }
  if ($('aw')._h !== h)
    $('aw').innerHTML =
      ($('aw')._h = h) &&
      `<h2>KA Berikutnya${favAt(a, b) < 0 ? '' : ' <small>★ Rute Favorit</small>'}</h2>${h}`;
  tick();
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
