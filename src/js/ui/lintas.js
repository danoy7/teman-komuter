// ===== Daftar Lin: jarak waktu antar-KA, KA pertama dan terakhir, grafik per jam, dan stasiun tiap lin =====
let LV = {}; // jenis hari dan KA yang sedang diringkas
let LPICK = null; // { d, key }: jenis hari yang dipilih di sini; pencarian, papan, dan peta tidak ikut berubah

const jam2 = (h) => String(h % 24).padStart(2, '0');
const hourTxt = (h, v) => `${jam2(h)}.00–${jam2(h)}.59: ${v} KA`;
const tiap = (v) => `rata-rata tiap ${Math.round(60 / v)} menit`;

// Grafik batang KA per jam untuk satu arah: [h0, h1] jam pertama dan terakhir yang ada KA-nya di lin itu.
// Skala tinggi dan jamnya dipakai bersama oleh kedua arah. Hurufnya HTML biasa, jadi tidak ikut melebar.
// Bagi keyboard dan pembaca layar, grafik adalah penggeser jam: panah kiri/kanan, Home, End.
function hourBars(d, ymax, h0, h1) {
  const top = Math.max(...d.hours);
  const busy = d.hours.indexOf(top);
  const sibuk = (h) =>
    LV.day == 'K' &&
    PERIODS.some((p) => p.label.startsWith('Sibuk') && h * 60 >= p.from && h * 60 < p.to);
  let bars = '';
  for (let h = h0; h <= h1; h++) {
    const v = d.hours[h];
    const cls = [sibuk(h) && 'sbk', h == busy && 'on'].filter(Boolean).join(' ');
    bars += `<span class="${cls}" data-h="${h}" data-v="${v}" style="--v:${(v / ymax).toFixed(3)}"><i></i>${h % 4 == 1 ? `<small>${jam2(h)}</small>` : ''}</span>`;
  }
  return `<div class="hb" tabindex="0" role="slider" aria-label="Jumlah KA per jam, arah ${esc(d.dir)}" aria-valuemin="${h0}" aria-valuemax="${h1}" aria-valuenow="${busy}" aria-valuetext="${hourTxt(busy, top)}, paling banyak">${bars}</div>`;
}

// Stasiun hitungan per lin yang dipilih pengguna ('' = yang paling banyak KA).
const HWAT = {};
const DSEL = {}; // arah yang dipilih per lin
const LOPEN = new Set(); // lin yang sedang dibuka

// Rute pengguna: asal dan tujuan di Cari Jadwal, hanya bila pernah mencari (bukan rute bawaan).
const ruteku = () => (LS.get('last', null) ? [ca(), cb()] : []);
const asalDi = (k) => (STL[ruteku()[0]]?.includes(k) ? ca() : '');
// Arah awal: yang searah dengan rute pengguna; bila tidak ada, yang berangkat dari stasiun hitungan.
function arahAwal(k, ds, at) {
  const [a, b] = ruteku();
  const i = (t, c) => t.st.findIndex((z) => z[0] == c && z[1] != null);
  const searah = (d) =>
    LV.trips.some((t) => t.line == k && t.dir == d.dir && i(t, a) >= 0 && i(t, a) < i(t, b));
  const n = ds.findIndex(searah);
  return n >= 0 ? n : Math.max(0, at ? ds.findIndex((d) => !d.arrive && !d.auto) : 0);
}

// Daftar relasi (stasiun awal -> akhir): jumlah KA, porsi, jam, dan apakah ikut terhitung.
function relRows(d) {
  const ref = N[d.ref];
  const max = d.rel[0] ? d.rel[0].n : 1;
  const row = (r) => {
    const verb = d.arrive ? 'tiba di' : 'berangkat dari';
    const note =
      r.via == 0
        ? `tidak ${verb} ${esc(ref)}, tidak dihitung`
        : r.via < r.n
          ? `${r.via} KA ${verb} ${esc(ref)}`
          : '';
    return `<li class="${r.via ? '' : 'nv'}"><span class="rn">${esc(N[r.from])} → ${esc(N[r.to])}</span><span class="rb"><i style="--w:${((r.n / max) * 100).toFixed(1)}%"></i></span><b>${r.n} KA</b><small>${fm(r.first)}${r.n > 1 ? '–' + fm(r.last) : ''}${note ? ' · ' + note : ''}</small></li>`;
  };
  const top = d.rel.slice(0, 4),
    more = d.rel.slice(4);
  return `<div class="rel"><p class="relh">Waktu di bawah rute: keberangkatan pertama dan terakhir dari stasiun awal.</p><ul>${top.map(row).join('')}</ul>${
    more.length
      ? `<details><summary>${more.length} rute lainnya · ${more.reduce((n, r) => n + r.n, 0)} KA</summary><ul>${more.map(row).join('')}</ul></details>`
      : ''
  }</div>`;
}

const pLabel = (p) => (LV.day == 'K' ? p.label : p.label.replace('Sibuk ', ''));

// Bagian yang dilipat di dalam kartu lin; pilihan buka/tutup diingat per lin selama aplikasi terbuka.
const LSUB = new Set();
const fold = (l, k, title, html) =>
  `<details class="lsd" data-s="${k}"${LSUB.has(l + k) ? ' open' : ''}><summary>${title} <i class="chev"></i></summary>${html}</details>`;

const SPARSE = 10; // KA sehari di satu stasiun

// Seberapa sering, untuk kepala kartu: "Tiap 6–7 menit di Citayam".
function sering(d) {
  if (d.counted <= SPARSE) return `${d.counted} KA sehari`;
  const m = d.periods.flatMap((p) => p.hw?.avg ?? []);
  const [x, y] = rata(d) ? [rata(d), rata(d)] : [Math.min(...m), Math.max(...m)];
  return m.length ? `Tiap ${x == y ? x : x + '–' + y} menit` : `${d.counted} KA sehari`;
}

// Satu arah: KA pertama dan terakhir, lalu jarak waktu antar-KA; grafik per jam dan daftar rute dilipat.
function dirBlock(k, d, ymax, h0, h1, off) {
  const at = asalHitung(k);
  const st = `Stasiun ${esc(N[d.ref])}`;
  const verb = d.arrive ? 'tiba di' : 'berangkat dari';
  const kosong = at && d.auto ? `Tidak ada KA arah ini di Stasiun ${esc(N[at])}. ` : '';
  const ev = LV.trips.filter((t) => t.line == k && t.dir == d.dir && t.ev);
  const khusus = ev.length
    ? ` Termasuk ${ev.length} ${esc(ev[0].ev.name)}, hanya ${dateShort(LV.iso)}.`
    : '';
  const wrap = (html) =>
    `<div class="hd2" data-l="${k}"${off ? ' hidden' : ''}>${html}${fold(k, 'r', `Rute KA Arah Ini (${d.rel.length})`, relRows(d))}</div>`;
  // KA sedikit (mis. Lin Merak dan Lin Walahar): daftar jamnya lebih jelas daripada rata-rata selang.
  if (d.counted <= SPARSE)
    return wrap(
      `<p class="hflat">${kosong}${d.counted} KA sehari ${verb} <b>${st}</b>, pukul <b>${d.times.map(fm).join(', ')}</b>.${khusus}</p>`,
    );
  const ujung = (judul, m, c) =>
    `<div><small>${judul}${d.arrive ? ' Tiba' : ''}</small><b>${fm(m)}</b><small>${d.arrive ? 'dari' : 'sampai'} ${esc(N[c])}</small></div>`;
  const awal = `<div class="hfl">${ujung('KA Pertama', d.first, d.firstTo)}${ujung('KA Terakhir', d.last, d.lastTo)}</div>`;
  // Stasiun yang dipilih sudah tertulis di kolomnya; yang dijelaskan hanya yang tidak terlihat di sana.
  const ket = `${kosong}${d.auto || d.arrive ? `Dihitung dari KA yang ${verb} <b>${st}</b>.` : ''}${khusus}`;
  const src = ket && `<p class="hsrc">${ket}</p>`;
  const n = rata(d);
  if (n)
    return wrap(
      `${awal}<p class="hflat">KA datang kira-kira <b>tiap ${n} menit</b> sepanjang hari${d.gap > n * 1.1 ? `, terlama ${d.gap} menit` : ''}.</p>${src}`,
    );
  const rows = d.periods
    .map(
      (p) =>
        `<tr><th scope="row">${esc(pLabel(p))} <small>${p.txt}</small></th>${p.hw ? `<td><b>${p.hw.avg}</b> menit</td><td>${p.hw.max} menit</td>` : `<td colspan="2">${p.n ? p.n + ' KA' : 'Tidak ada KA'}</td>`}</tr>`,
    )
    .join('');
  const tabel = `<table class="hwt"><thead><tr><th scope="col">Jarak Waktu Antar-KA</th><th scope="col">Rata-rata</th><th scope="col">Terlama</th></tr></thead><tbody>${rows}</tbody></table>`;
  const chart = `${hourBars(d, ymax, h0, h1)}<p class="hcap">Ketuk atau geser pada grafik untuk melihat jumlah KA tiap jam.${LV.day == 'K' ? ' Latar biru muda: jam sibuk.' : ''}</p>`;
  return wrap(awal + tabel + src + fold(k, 'g', 'Grafik KA per Jam', chart));
}

// Stasiun hitungan: pilihan pengguna di sini, atau stasiun dari rutenya bila ada di lin ini.
const asalHitung = (k) => HWAT[k] ?? asalDi(k);

// Pilihan stasiun hitung: urut sepanjang lin (ruas utama lalu cabang).
function hwOptions(k) {
  const seen = new Set();
  const at = asalHitung(k);
  const list = lineSections(k)
    .flatMap((x) => x.st.map((y) => y[0]))
    .filter((c) => !seen.has(c) && seen.add(c));
  return (
    `<option value="">Paling Banyak KA</option>` +
    list
      .map((c) => `<option value="${c}"${at == c ? ' selected' : ''}>${esc(N[c])}</option>`)
      .join('')
  );
}

function lineCard(k) {
  const L = LINES[k];
  const at = asalHitung(k);
  const ds = lineHeadway(LV.trips, k, at || undefined);
  const ymax = Math.max(...ds.flatMap((d) => d.hours));
  const h0 = Math.min(...ds.map((d) => d.hours.findIndex((v) => v)));
  const h1 = Math.max(...ds.map((d) => d.hours.findLastIndex((v) => v)));
  const secs = lineSections(k);
  const nst = new Set(secs.flatMap((x) => x.st.map((y) => y[0]))).size;
  const li = (c, j) =>
    `<li${j ? ' class="jn"' : ''}><button type="button" data-c="${c}"><span class="cd2">${esc((MCODE[c] || {})[k] || '')}</span><span class="nm">${esc(N[c])}</span><span class="ics">${otherLines(c, k)}${modes(c)}</span></button></li>`;
  const body = secs
    .map((x, n) => {
      const ends = x.st.filter((y) => y[1]).map((y) => N[y[0]]);
      const h = n
        ? `<div class="bh">Cabang${ends.length ? ', bergabung di ' + esc(ends.join(' dan ')) : ''}</div>`
        : '';
      return h + `<ol class="lst">${x.st.map(([c, j]) => li(c, j)).join('')}</ol>`;
    })
    .join('');
  const dsel = (DSEL[k] ??= arahAwal(k, ds, at));
  const ringkas = ds
    .map(
      (d, n) =>
        `<span class="lf"${n == dsel ? '' : ' hidden'}>${sering(d)} di ${esc(N[d.ref])}</span>`,
    )
    .join('');
  const arahnya = ds
    .map(
      (d, n) =>
        `<button type="button" data-dir="${n}" class="${n == dsel ? 'on' : ''}" aria-pressed="${n == dsel}">ke ${lab(d.dir)}</button>`,
    )
    .join('');
  return `<details class="lnc" data-l="${k}" style="--lc:${L.color}"${LOPEN.has(k) ? ' open' : ''}><summary><header>${ico(k)}<span><b role="heading" aria-level="3">${esc(L.name)}</b><small>${lab(L.route)}</small><small class="lsum">${ringkas}</small></span><i class="chev"></i></header></summary><div class="lnb"><div class="seg sm ldir" role="group" aria-label="Pilih arah">${arahnya}</div><label class="hsel"><span>Stasiun</span><select data-l="${k}" aria-label="Stasiun untuk menghitung jarak waktu antar-KA ${esc(L.name)}">${hwOptions(k)}</select></label>${ds.map((d, n) => dirBlock(k, d, ymax, h0, h1, n != dsel)).join('')}${fold(k, 's', `Daftar Stasiun (${nst})`, `<div class="lsw2">${body}</div>`)}</div></details>`;
}

// hari: jenis hari yang aktif di aplikasi ('K' atau 'L').
function lintas(hari) {
  const pagi = dawnDay();
  const iso = pagi || viewDate();
  const key = hari + iso; // pilihan di sini berlaku sampai hari atau jenis harinya berganti
  if (LPICK?.key != key) LPICK = null;
  const day = LPICK ? LPICK.d : pagi ? typeOf(iso) : hari;
  LV = { day, key, hari, iso, trips: forDay(T, day, day == typeOf(iso) ? iso : '') };
  document
    .querySelectorAll('#lday button')
    .forEach((b) => b.classList.toggle('on', b.dataset.d == day));
  $('lns').innerHTML = LK.map(lineCard).join('');
}
$('lns').addEventListener('change', (e) => {
  const sel = e.target.closest('select[data-l]');
  if (!sel) return;
  const k = sel.dataset.l;
  HWAT[k] = isSt(sel.value) ? sel.value : '';
  const old = sel.closest('details.lnc');
  old.outerHTML = lineCard(k);
  const nw = $('lns').querySelector(`details.lnc[data-l="${k}"]`);
  nw.querySelector('select').focus();
});
$('lday').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-d]');
  if (!b || b.dataset.d == LV.day) return;
  LPICK = { d: b.dataset.d, key: LV.key };
  lintas(LV.hari);
});
$('lns').addEventListener(
  'toggle',
  (e) => {
    const d = e.target;
    if (d.matches('.lsd'))
      return void LSUB[d.open ? 'add' : 'delete'](d.closest('.lnc').dataset.l + d.dataset.s);
    if (!d.matches('details.lnc')) return;
    if (d.open) LOPEN.add(d.dataset.l);
    else LOPEN.delete(d.dataset.l);
  },
  true,
);
$('lns').addEventListener('click', (e) => {
  const dr = e.target.closest('.ldir button[data-dir]');
  if (dr) {
    const card = dr.closest('details.lnc');
    const pilih = (DSEL[card.dataset.l] = +dr.dataset.dir);
    card.querySelectorAll('.ldir button').forEach((x) => {
      x.classList.toggle('on', x == dr);
      x.setAttribute('aria-pressed', x == dr);
    });
    for (const q of ['.lf', '.hd2'])
      card.querySelectorAll(q).forEach((x, n) => (x.hidden = n != pilih));
    // Grafik dan rute yang terbuka di satu arah ikut terbuka di arah lainnya.
    card.querySelectorAll('.lsd').forEach((x) => (x.open = LSUB.has(card.dataset.l + x.dataset.s)));
    return;
  }
  const b = e.target.closest('button[data-c]');
  if (b) {
    showStation(b.dataset.c);
    showV('vs');
    return;
  }
  const g = e.target.closest('.hb [data-h]');
  if (g) pickHour(g);
});
// Jari atau mouse yang digeser di atas grafik ikut memindahkan jam pilihan.
$('lns').addEventListener('pointermove', (e) => {
  const hb = e.buttons && e.target.closest('.hb');
  if (!hb) return;
  const { left, width } = hb.getBoundingClientRect();
  const g = hb.children[Math.floor(((e.clientX - left) / width) * hb.children.length)];
  if (g && !(hb.classList.contains('pilih') && g.classList.contains('on'))) pickHour(g);
});

function pickHour(g) {
  const hb = g.closest('.hb');
  const { h, v } = g.dataset;
  if (v == 0) return;
  hb.querySelector('.on')?.classList.remove('on');
  g.classList.add('on');
  hb.classList.add('pilih');
  hb.nextElementSibling.textContent = `Pukul ${hourTxt(h, v)} (${tiap(v)}).`;
  hb.setAttribute('aria-valuenow', h);
  hb.setAttribute('aria-valuetext', `${hourTxt(h, v)}, ${tiap(v)}`);
}
$('lns').addEventListener('keydown', (e) => {
  const hb = e.target.closest('.hb');
  if (!hb) return;
  const all = [...hb.children].filter((x) => x.dataset.v != 0);
  const i = all.findIndex((x) => x.classList.contains('on'));
  const to = {
    ArrowRight: i + 1,
    ArrowUp: i + 1,
    ArrowLeft: i - 1,
    ArrowDown: i - 1,
    Home: 0,
    End: all.length - 1,
  }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  // Belum ada yang dipilih: mulai dari jam yang disebut pembaca layar (jam tersibuk).
  const first = !hb.classList.contains('pilih') && e.key.startsWith('Arrow');
  pickHour(first ? all[i] : all[Math.min(Math.max(to, 0), all.length - 1)]);
});
