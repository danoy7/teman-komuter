// ===== Rute favorit =====
// Tersimpan di perangkat ini saja. Satu favorit berlaku untuk dua arah (berangkat dan pulang).
let FAV = LS.get('rute', []);
FAV = (Array.isArray(FAV) ? FAV : []).filter((r) => r && isSt(r.a) && isSt(r.b) && r.a != r.b);
const favAt = (a, b) => FAV.findIndex((r) => (r.a == a && r.b == b) || (r.a == b && r.b == a));
// Arah yang biasa dicari pada paruh hari ini (sebelum atau sesudah pukul 12.00), dipelajari dari pencarian di
// perangkat ini. Paginya A ke B berarti sorenya B ke A, sampai pengguna berkali-kali mencari sebaliknya.
const HAB = LS.get('arah', null) || {};
const half = () => +(opMin(nowMin()) >= 720);
const hab = (a, b, h) => HAB[a + '-' + b]?.[h] || 0;
function arah({ a, b }, h = half()) {
  const s = (x, y) => hab(x, y, h) + hab(y, x, 1 - h);
  return s(b, a) - s(a, b) > 1 ? { a: b, b: a } : { a, b };
}
let HALF = half();
function favUi() {
  const on = favAt(ca(), cb()) >= 0;
  $('fav').setAttribute('aria-pressed', on);
  $('fav').title = on ? 'Hapus dari rute favorit' : 'Simpan sebagai rute favorit';
  $('favs').hidden = !FAV.length;
  petaAtas();
  $('favl').innerHTML = FAV.map((r) => arah(r))
    .map(({ a, b }, n) => {
      const [x, y] = [esc(N[a]), esc(N[b])];
      return `<li><button type="button" data-n="${n}"><span>${x} → ${y}</span><small></small></button><button type="button" class="fvr" data-n="${n}" data-r="1" aria-label="Arah sebaliknya: ${y} → ${x}">⇄</button></li>`;
    })
    .join('');
  favNext();
}
// KA berikutnya di tiap rute favorit. Dicari ulang hanya bila KA itu sudah berangkat atau jadwalnya berganti.
const FNX = new Map();
function favNext() {
  if (HALF != half()) {
    HALF = half();
    if (!LZ) {
      const { a, b } = arah({ a: ca(), b: cb() });
      setRoute(a, b);
    }
    return favUi();
  }
  const n = opMin(nowMin());
  $('favl')
    .querySelectorAll('small')
    .forEach((e, k) => {
      const { a, b } = arah(FAV[k]);
      const id = [a, b, DAY, viewDate()].join();
      let z = isToday() ? FNX.get(id) : { x: n, h: '' };
      if (!z || n > z.x) {
        const [u] = upcoming(a, b, n, 1);
        const v = u ? { dep: u.x, arr: u.y } : bestJourney(netOf(a, b), a, b, n, pindahFor(a, b));
        const w = v || nextFirst(a, b);
        z = {
          x: v ? v.dep : 1 / 0,
          h: v ? `${fm(v.dep)}–${fm(v.arr)}` : w ? `KA pertama ${w.day}: ${fm(w.dep)}` : '',
          v,
        };
        FNX.set(id, z);
      }
      e.textContent =
        z.h + (z.v ? (z.x > n ? ` · Berangkat ${dm(z.x - n)} lagi` : ' · Berangkat sekarang') : '');
      // Rute yang KA berikutnya sudah tampil di bawah formulir tidak diulang di sini
      e.closest('li').hidden = !$('aw').hidden && favAt(ca(), cb()) == k;
    });
  $('favs').hidden = !$('favl').querySelector('li:not([hidden])');
}
$('fav').onclick = () => {
  const n = favAt(ca(), cb());
  if (n >= 0) FAV.splice(n, 1);
  else FAV.push({ a: ca(), b: cb() });
  LS.set('rute', FAV);
  favUi();
  goyang($('fav').firstElementChild, 'none', 'scale(1.3)', 'none');
};
// Ketuk favorit: langsung cari KA dari sekarang.
$('favl').onclick = (e) => {
  const x = e.target.closest('button');
  if (!x) return;
  const { a, b } = arah(FAV[x.dataset.n]);
  if (x.dataset.r) setRoute(b, a);
  else setRoute(a, b);
  searchNow();
};
