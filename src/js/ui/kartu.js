// ===== Kartu hasil: KA langsung, rute dengan pindah KA, dan daftar perhentiannya =====
// Ikon kecil (garis) yang dipakai di kartu.
const IC = {
  more: '<svg class="si" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
  info: '<svg class="si" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
  clock:
    '<svg class="si" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  cal: '<svg class="si" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  bolt: '<svg class="si" viewBox="0 0 24 24"><path d="M13 3 5 14h6l-1 7 8-11h-6z"/></svg>',
  swap: '<svg class="si" viewBox="0 0 24 24"><path d="M7 7h11l-3-3M17 17H6l3 3"/></svg>',
};
const durTxt = (x, y) => dm(y - x);
const badge = (r) => (r.badge ? `<span class="kb ${r.badge[0]}">${esc(r.badge[1])}</span>` : '');
// Baris pertama kartu: waktu berangkat, lama perjalanan (dan tanda Tersingkat), waktu tiba. Hitung mundur
// tepat di bawah waktu berangkat, sehingga jelas yang dihitung adalah keberangkatan.
const times = (x, y, fast) =>
  `<div class="kj"><b class="kjt"><span class="sr">Berangkat </span>${fm(x)}</b><span class="kjd${fast ? ' fast' : ''}"><span class="sr">, ${durTxt(x, y)}${fast ? ' (tersingkat)' : ''}, </span><small aria-hidden="true">${durTxt(x, y)}${fast ? `<span>${IC.bolt}Tersingkat</span>` : ''}</small></span><b class="kjt"><span class="sr">tiba </span>${fm(y)}</b><span class="cdn cd" data-x="${x}"></span></div>`;
// Baris kedua: keterangan KA atau rantai pindah, lencana, dan panah buka/tutup.
const infoRow = (html, r) =>
  `<div class="ki"><span class="sr">. </span><div class="kix">${html}</div><span class="kbs">${badge(r)}<i class="chv" aria-hidden="true"></i></span></div>`;
// Saran satu baris: keberangkatan lain (o) yang tibanya sama atau lebih cepat.
const tip = (o, arr) =>
  `<div class="hidn">${IC.info}<span>${
    o.arr == arr
      ? `Bisa berangkat pukul <b>${fm(o.dep)}</b>, tiba tetap pukul ${fm(arr)}`
      : `Berangkat pukul <b>${fm(o.dep)}</b>, tiba lebih cepat, yaitu pukul ${fm(o.arr)}`
  }</span></div>`;
// Tunggu lama saat pindah KA: sarankan keberangkatan paling lambat. Sarannya satu tombol di atas semua
// kartu yang tibanya sama, bukan diulang di tiap kartu.
const LONGWAIT = 60;
const lateBtn = (o, arr, last) =>
  `<button type="button" class="hidn sar" data-at="${o.dep}">${IC.info}<span>${
    o.arr == arr
      ? `Cukup berangkat pukul <b>${fm(o.dep)}</b>${last ? ' (KA terakhir)' : ''}, tiba tetap pukul ${fm(arr)}`
      : `Berangkat pukul <b>${fm(o.dep)}</b>${last ? ' (KA terakhir)' : ''}, tiba lebih cepat, yaitu pukul ${fm(o.arr)}`
  }</span><i class="chv" aria-hidden="true"></i></button>`;
// Di bawah hasil: KA terakhir untuk rute ini, supaya yang pulang malam tahu batasnya sejak siang.
function lastRow(a, b, direct1, hi) {
  const z = endOf(a, b, direct1);
  if (!z || z.x <= hi || (GV && (GV == '1') != (z.n == 1))) return '';
  const how = z.n > 1 && direct1.length ? ' (pindah KA)' : '';
  return `<button type="button" class="hidn sar akhir" data-at="${z.x}">${IC.clock}<span>KA terakhir${how} berangkat pukul <b>${fm(z.x)}</b>, tiba pukul ${fm(z.y)}</span><i class="chv" aria-hidden="true"></i></button>`;
}
const listHead =
  '<div class="oh" aria-hidden="true"><span>Berangkat</span><span>Lama</span><span>Tiba</span></div>';

// Posisi KA saat ini menurut jadwal: indeks perhentian terakhir yang dilewati dan pecahan
// jarak ke perhentian berikutnya (untuk penanda kuning di daftar stasiun).
function trainAt(t) {
  const n = opMin(nowMin());
  const s = t.st;
  const timed = s.map((z, k) => [k, z[1]]).filter((x) => x[1] != null);
  if (n < timed[0][1] || n >= timed[timed.length - 1][1]) return null;
  for (let q = 0; q < timed.length - 1; q++) {
    const [k0, m0] = timed[q];
    const [k1, m1] = timed[q + 1];
    if (n >= m0 && n < m1) {
      const f = (n - m0) / (m1 - m0);
      const pos = k0 + (k1 - k0) * f; // posisi di indeks daftar (stasiun Ls ikut dihitung)
      const k = Math.floor(pos);
      return { k, f: pos - k };
    }
  }
  return null;
}

// Daftar perhentian indeks from..to; i = naik, j = turun. next: KA berikutnya bila turun untuk pindah.
function stopList(t, from, to, i, j, next) {
  const s = t.st;
  let h = '';
  // Lipat stasiun di antara naik dan turun, begitu pula stasiun sesudah turun, bila ada 2 atau lebih,
  // agar kartu tidak terlalu panjang. Hanya untuk daftar yang memuat stasiun naik.
  const ns = to >= j && from <= i ? nStops(t, i, j) : 0;
  const fold = ns >= 2 ? ns : 0;
  const rest = from <= i ? s.slice(j + 1, to + 1).filter((z) => z[1] != null).length : 0;
  const tail = rest >= 2;
  for (let n = from; n <= to; n++) {
    const z = s[n];
    if (t.legs && n == t.cut - 1 && n != i && n != j) continue; // stasiun sambungan cukup sekali
    const ls = z[1] == null;
    if (ls && (STL[z[0]] || LINES[t.line].extra) && !serves(t.line, z[0])) continue; // dilintasi, bukan stasiun lin ini
    const inn = n >= i && n <= j;
    const jn = t.legs && n == t.cut;
    const cls = [
      inn ? 'in' : n < i ? 'pre' : 'post',
      n == i ? 'e o' : '',
      n == j ? 'e x' : '',
      ls ? 'ls' : '',
    ].join(' ');
    const lineHere = t.legs ? t.legs[n < t.cut ? 0 : 1].line : t.line;
    const em =
      n == i
        ? '<em class="naik">Naik</em>'
        : n == j
          ? '<em class="turun">Turun</em>'
          : ls
            ? '<em class="lsp">Tidak Berhenti</em>'
            : inn && n > i
              ? `<em class="el">+${z[1] - s[i][1]} menit</em>`
              : '';
    // Di stasiun naik tidak perlu keterangan: penumpang sudah memilih KA ini.
    const ic = ls || n == i ? '' : n == j && next ? '' : xferChips(z[0], lineHere, n != j);
    const sub =
      jn && inn ? `<small class="sb">Berganti nomor menjadi KA ${noKa(t.legs[1].no)}</small>` : '';
    h += `<li class="${cls}" data-m="${ls ? '' : z[1]}"><b>${ls ? '–' : fm(z[1])}</b><span>${esc(N[z[0]])}${sub}</span>${em}${ic ? `<span class="sb tx hub">${ic}</span>` : ''}</li>`;
    // Setelah stasiun naik: tombol untuk membuka stasiun singgah yang dilipat.
    if (n == i && fold)
      h += `<li class="in more" data-m=""><button type="button">${IC.more}Lihat ${ns} Stasiun Singgah</button></li>`;
    if (n == j && tail)
      h += `<li class="post more" data-m=""><button type="button">${IC.more}${rest} Stasiun Sesudah ${esc(N[z[0]])}</button></li>`;
  }
  // data-p: jam di stasiun sebelum daftar ini, agar KA yang sedang menuju stasiun pertama tetap tampil.
  let p = '';
  for (let q = from - 1; q >= 0 && p === ''; q--) if (s[q][1] != null) p = s[q][1];
  return `<ol class="d${fold ? ' fold' : ''}${tail ? ' ujung' : ''}" style="--lc:${lc(t.line)}" data-p="${p}">${h}</ol>`;
}

const lsWarn = (t, i, j) => {
  const l = t.st
    .slice(i, j + 1)
    .filter((z) => z[1] == null && serves(t.line, z[0]))
    .map((z) => N[z[0]]);
  return l.length ? `<span class="lsw">Tidak berhenti di ${esc(l.join(', '))}</span>` : '';
};
const nStops = (t, i, j) =>
  t.st.slice(i + 1, j).filter((s, n) => s[1] != null && !(t.legs && n + i + 1 == t.cut - 1)).length;
// Tujuan yang tertulis di kereta; KA yang berganti nomor menyebut lanjutannya juga.
const signDst = (t) => (t.legs ? `${dst(t.legs[0])} → ${trainDst(t)}` : trainDst(t));

// Rute satu KA (atau KA lanjutan tanpa pindah kereta) beserta daftar stasiunnya.
function legBody(t, i, j, withPre, next) {
  // Nama stasiun naik dan turun sudah ada di daftar; lama perjalanan KA langsung sudah ada di kartu.
  const ns = nStops(t, i, j);
  // Jumlah stasiun singgah KA langsung ada di tombol pembukanya.
  const ket = !withPre
    ? `${ns ? ns + ' stasiun singgah' : 'Tanpa singgah'} · ${durTxt(t.st[i][1], t.st[j][1])}`
    : viaOf(t, i, j) && `Tujuan KA: ${esc(signDst(t))}`;
  let h = ket ? `<div class="dh">${ket}</div>` : '';
  if (withPre && i > 0) {
    // Selalu dilipat supaya stasiun naik langsung terlihat. Judul netral; selama KA belum melewati stasiun naik, ui/trainpos.js menggantinya dengan status KA.
    const from = N[t.st.find((z) => z[1] != null)[0]];
    const naik = esc(N[t.st[i][0]]);
    h += `<details class="pre"><summary><span class="pt" data-sr="Stasiun sebelum ${naik}">Stasiun sebelum ${naik}<small> · dari ${esc(from)}</small></span></summary>${stopList(t, 0, i - 1, i, j)}</details>`;
  }
  h += stopList(t, i, withPre ? t.st.length - 1 : j, i, j, next);
  return h;
}

// KA yang memutar tetapi menjadi satu-satunya pilihan pada larut malam (lihat lastResort).
const altNote = (z) =>
  z.alt || z.air
    ? `<span class="lsw">${z.air ? 'Memakai tiket KA Bandara' : 'Memutar lewat ' + z.alt}</span>`
    : '';

// Bila jalurnya perlu dibedakan, "via ..." menggantikan tujuan KA; tujuannya pindah ke dalam kartu.
function directInfo({ t, i, j }) {
  const via = viaOf(t, i, j);
  const no = t.legs ? t.legs.map((x) => x.no).join(' → ') : t.no;
  return `${legLines(t)
    .map((k) => ico(k, 'sm'))
    .join(
      '',
    )}<span><b>KA ${noKa(no)}</b>${via || `${t.legs ? ' · arah' : '<span class="sr"> tujuan</span> →'} ${esc(signDst(t))}${viaBeda(t, i)}`}</span>`;
}
function directCard(z) {
  const t = z.t;
  return `<details class="r${z.dom ? ' hid' : ''}" style="--lc:${lc(t.line)}" data-no="${esc(t.no)}" data-k="${SHOWN.push([z]) - 1}"><summary>${times(z.x, z.y, z.fast)}${infoRow(directInfo(z), z)}${z.dom ? tip(z.dom, z.y) : ''}${lsWarn(t, z.i, z.j)}${altNote(z)}</summary>
${tags(t)}${legBody(t, z.i, z.j, true)}</details>`;
}

function journeyCard(j) {
  const w = waits(j);
  let body = '';
  j.legs.forEach((l, n) => {
    if (n)
      body += `<div class="tz xf">${IC.swap}<span>Pindah KA di <b>${esc(N[l.t.st[l.i][0]])}</b> · Tunggu ${dm(w[n - 1])}</span></div>`;
    body += `<div class="leg"><div class="lgh">${ico(l.t.line, 'sm')}<b>KA ${noKa(l.t.no)}</b><span>${esc(LINES[l.t.line].name)} · tujuan ${esc(signDst(l.t))}</span></div>${tags(l.t)}${lsWarn(l.t, l.i, l.j)}${legBody(l.t, l.i, l.j, false, j.legs[n + 1]?.t)}</div>`;
  });
  return `<details class="r j${j.dom ? ' hid' : ''}" style="--lc:${lc(j.legs[0].t.line)}" data-k="${SHOWN.push(j.legs) - 1}"><summary>${times(j.dep, j.arr, j.fast)}${infoRow(journeyInfo(j), j)}${j.dom && !j.late ? tip(j.dom, j.arr) : ''}${altNote(j)}</summary>${body}</details>`;
}
// Rantai: ikon lin, lalu stasiun tempat pindah ke lin berikutnya.
function journeyInfo(j) {
  const w = waits(j);
  const chain = j.legs
    .map((l, n) => {
      const nx = j.legs[n + 1];
      return `<span>${ico(l.t.line, 'sm')}${viaOf(l.t, l.i, l.j)}${nx ? `<b>${esc(N[nx.t.st[nx.i][0]])}</b><i class="ar">›</i>` : ''}</span>`;
    })
    .join('');
  return `<span class="kch">${chain}</span><span class="kwt"><span class="sr">${j.legs.length - 1} kali pindah, </span>${IC.clock}${w.length > 1 ? 'Total tunggu' : 'Tunggu'} ${dm(w.reduce((s, x) => s + x, 0))}</span>`;
}
