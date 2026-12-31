// Logika papan keberangkatan per stasiun (tanpa DOM, sehingga bisa diuji).
import { N, LK, THR } from './data.js';
import { fm, dm } from './time.js';
import { serves, lewat, duaJalur, last } from './trips.js';

// Semua KA yang berangkat (bukan berakhir) dari stasiun o, urut jam.
export function departures(o, trips) {
  const by = new Map(trips.map((t) => [t.no, t]));
  const a = [];
  trips.forEach((t) => {
    const i = t.st.findIndex((z) => z[0] == o && z[1] != null);
    if (i < 0 || i == t.st.length - 1) return;
    const e = t.st[t.st.length - 1];
    const nx = THR[t.no] && by.get(THR[t.no]);
    // KA lanjutan yang kembali ke stasiun ini, atau ke stasiun yang sudah dilewati, tidak disebut.
    const akhir = nx && last(nx)[0];
    const maju = nx && !t.st.slice(0, i + 1).some((z) => z[0] == akhir);
    a.push({
      m: t.st[i][1],
      t,
      i,
      e: e[0],
      ar: e[1],
      thr: maju ? { no: nx.no, dst: N[akhir] } : null,
      ls: t.st
        .slice(i + 1)
        .filter((z) => z[1] == null && serves(t.line, z[0])) // Gambir selalu dilewati, tidak perlu diingatkan
        .map((z) => N[z[0]]),
    });
  });
  return a.sort((x, y) => x.m - y.m || x.t.no.localeCompare(y.t.no));
}

// Ada KA di kelompok ini yang sesudahnya singgah di stasiun yang memenuhi f.
export const menuju = (g, f) =>
  g.list.some((d) => d.t.st.some(([c, m], k) => k > d.i && m != null && f(c)));

// Kelompok per lintas dan arah, urut sesuai urutan lintas.
export function groups(o, trips) {
  const g = new Map();
  for (const d of departures(o, trips)) {
    const k = d.t.line + '|' + d.t.dir;
    if (!g.has(k)) g.set(k, { line: d.t.line, dir: d.t.dir, list: [] });
    g.get(k).list.push(d);
  }
  for (const { list } of g.values()) {
    const v = list.map(({ t }) =>
      lewat(
        t,
        t.st.findIndex((s) => s[0] == o),
        t.st.length - 1,
      ),
    );
    if (duaJalur(v)) list.forEach((d, k) => (d.via = v[k]));
  }
  for (const x of g.values()) {
    // Nama arah sama dengan di Daftar Lin; bagian yang tidak dituju satu KA pun dari sini dilepas, mis. dari
    // Bekasi arahnya hanya "Cikarang".
    x.lab =
      x.dir
        .split('/')
        .filter((n) => menuju(x, (c) => N[c] == n))
        .join('/') || x.dir;
    // KA terakhir (la), dan KA yang lebih awal tetapi terakhir ke tujuannya sendiri (lk): sesudahnya tidak ada
    // lagi KA yang singgah di sana, mis. ke Jakarta Kota sebelum KA terakhir yang hanya sampai Depok.
    const nanti = new Set();
    for (const d of [...x.list].reverse()) {
      if (!nanti.size) d.la = true;
      else if (!nanti.has(d.e)) d.lk = true;
      d.t.st.slice(d.i + 1).forEach(([c, m]) => m != null && nanti.add(c));
    }
  }
  return [...g.values()].sort(
    (x, y) => LK.indexOf(x.line) - LK.indexOf(y.line) || x.dir.localeCompare(y.dir),
  );
}

// Status: Sekarang sampai 1 menit setelah jam berangkat, Segera bila sisa <= 3 menit.
export function rowStatus(depMin, nf) {
  const dd = Math.ceil(depMin - nf);
  if (depMin <= nf) return ['now', 'Sekarang'];
  if (dd <= 3) return ['sg', `Segera, ${dd} menit`];
  return ['', dm(dd) + ' lagi'];
}

// Satu baris papan dari satu keberangkatan. nf = menit sekarang (dengan detik) pada hari operasi.
export const boardRow = (x, nf) => ({
  k: fm(x.m),
  m: x.m,
  no: x.t.no,
  dst: N[x.e],
  thr: x.thr,
  via: x.via,
  ev: x.t.ev,
  la: x.la,
  lk: x.lk,
  st: rowStatus(x.m, nf),
  ar: fm(x.ar),
  ls: x.ls,
});

// Beberapa KA berikutnya per kelompok.
export function boardRows(o, nf, trips, max = 4) {
  return groups(o, trips).map((g) => ({
    ...g,
    rows: g.list
      .filter((x) => x.m > nf - 1)
      .slice(0, max)
      .map((x) => boardRow(x, nf)),
  }));
}
