// Ringkasan headway (selang antar-KA) per lintas dan arah, dihitung dari jadwal.
// Headway diukur di stasiun acuan: stasiun yang paling banyak dilalui KA lintas dan arah itu,
// sehingga cabang (mis. Bogor dan Nambo) ikut terhitung pada ruas bersama.

// Waktu yang dipakai untuk ringkasan (menit hari operasi).
export const PERIODS = [
  { k: 'pagi', label: 'Sibuk Pagi', from: 360, to: 540, txt: '06.00–09.00' },
  { k: 'siang', label: 'Siang', from: 600, to: 900, txt: '10.00–15.00' },
  { k: 'sore', label: 'Sibuk Sore', from: 960, to: 1140, txt: '16.00–19.00' },
  { k: 'malam', label: 'Malam', from: 1200, to: 1440, txt: '20.00–24.00' },
];

// Stasiun acuan: paling banyak keberangkatan (bukan stasiun akhir) untuk KA yang diberikan.
export function refStation(trips) {
  const n = new Map();
  for (const t of trips)
    for (let k = 0; k < t.st.length - 1; k++)
      if (t.st[k][1] != null) n.set(t.st[k][0], (n.get(t.st[k][0]) || 0) + 1);
  let best = null;
  for (const [c, v] of n) if (!best || v > best[1]) best = [c, v];
  return best && best[0];
}

// Jam keberangkatan KA dari stasiun c (KA yang berakhir di c tidak dihitung), urut.
// Dengan arrive = true: jam KA tiba/singgah, termasuk yang berakhir di c (untuk stasiun ujung).
export function departuresAt(trips, c, arrive = false) {
  const m = [];
  for (const t of trips) {
    const k = t.st.findIndex((z) => z[0] == c && z[1] != null);
    if (k >= 0 && (arrive || k < t.st.length - 1)) m.push(t.st[k][1]);
  }
  return m.sort((a, b) => a - b);
}

// Jumlah keberangkatan per jam (indeks jam 0-27; lewat tengah malam tetap berurutan).
export function hourly(mins) {
  const h = new Array(28).fill(0);
  for (const m of mins) h[Math.min(27, Math.floor(m / 60))]++;
  return h;
}

// Headway rata-rata (dibulatkan) dan terpanjang untuk KA yang berangkat dalam [from, to).
export function headway(mins, from, to) {
  const w = mins.filter((m) => m >= from && m < to);
  if (w.length < 2) return null;
  const gaps = w.slice(1).map((m, i) => m - w[i]);
  return {
    avg: Math.round(gaps.reduce((s, g) => s + g, 0) / gaps.length),
    max: Math.max(...gaps),
    n: w.length,
  };
}

// Stasiun awal dan akhir (yang punya jam) sebuah perjalanan.
const ends = (t) => {
  const s = t.st.filter((z) => z[1] != null);
  return [s[0], s[s.length - 1]];
};

// Relasi (stasiun awal -> akhir) beserta jumlah KA, jam pertama/terakhir, dan apakah
// berapa KA relasi itu berangkat dari stasiun acuan c (ikut terhitung dalam headway).
export function relations(trips, c, arrive = false) {
  const g = new Map();
  for (const t of trips) {
    const [a, b] = ends(t);
    const k = a[0] + '>' + b[0];
    if (!g.has(k)) g.set(k, { from: a[0], to: b[0], n: 0, first: a[1], last: a[1], via: 0 });
    const r = g.get(k);
    r.n++;
    r.first = Math.min(r.first, a[1]);
    r.last = Math.max(r.last, a[1]);
    const i = t.st.findIndex((z) => z[0] == c && z[1] != null);
    if (i >= 0 && (arrive || i < t.st.length - 1)) r.via++;
  }
  return [...g.values()].sort((x, y) => y.n - x.n || x.first - y.first);
}

// Letak terakhir yang memenuhi syarat, atau -1 (findLastIndex belum ada di Chrome 96 dan Safari 15.3).
export const letakAkhir = (l, f) => l.reduce((k, x, i) => (f(x) ? i : k), -1);

// Jadwal rata: KA per jam selisihnya paling banyak 1 dan rata-rata keempat waktunya hampir sama (15%).
// Hasil: rata-rata selang sepanjang hari, atau 0 bila tidak rata.
export function rata(d) {
  const a = d.hours.findIndex((v) => v);
  const act = d.hours.slice(a, letakAkhir(d.hours, (v) => v) + 1);
  const avg = d.periods.map((p) => p.hw?.avg);
  if (d.counted < 2 || avg.includes(undefined)) return 0;
  if (Math.max(...act) - Math.min(...act) > 1) return 0;
  const n = Math.round((d.last - d.first) / (d.counted - 1));
  return Math.max(...avg) - Math.min(...avg) > n * 0.15 ? 0 : n;
}

// Ringkasan satu lintas: per arah, stasiun acuan, KA per jam, headway per periode, dan relasi.
// `at` (opsional) = stasiun pilihan pengguna; bila arah itu tidak punya keberangkatan di sana,
// dipakai stasiun tersibuk.
export function lineHeadway(trips, line, at) {
  const ts = trips.filter((t) => t.line == line);
  const dirs = [...new Set(ts.map((t) => t.dir))];
  return dirs.map((dir) => {
    const d = ts.filter((t) => t.dir == dir);
    // Stasiun pilihan yang merupakan ujung arah ini (tidak ada keberangkatan): hitung kedatangan.
    const ok = at && departuresAt(d, at, true).length;
    const ref = ok ? at : refStation(d);
    const arrive = !!ok && !departuresAt(d, at).length;
    const mins = departuresAt(d, ref, arrive);
    // Tujuan KA yang lewat pada menit m (atau asalnya, bila yang dihitung kedatangan).
    const ujung = (m) => {
      const t = d.find((x) => departuresAt([x], ref, arrive)[0] == m);
      return t && ends(t)[arrive ? 0 : 1][0];
    };
    return {
      dir,
      ref,
      auto: ref != at,
      arrive,
      trips: d.length,
      counted: mins.length,
      times: mins,
      first: mins[0],
      last: mins[mins.length - 1],
      firstTo: ujung(mins[0]),
      lastTo: ujung(mins[mins.length - 1]),
      gap: Math.max(0, ...mins.slice(1).map((m, i) => m - mins[i])),
      hours: hourly(mins),
      periods: PERIODS.map((p) => ({
        ...p,
        hw: headway(mins, p.from, p.to),
        n: mins.filter((m) => m >= p.from && m < p.to).length,
      })),
      rel: relations(d, ref, arrive),
    };
  });
}
