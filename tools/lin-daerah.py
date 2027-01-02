"""Tambahkan lin Yogyakarta (3) dan Jawa Timur (6) dari tiga PDF KAI Commuter ke src/data/jadwal.json.

Pemakaian (tiap perintah swift menghasilkan satu berkas teks per halaman):
  swift tools/pdf-teks.swift YK-PL_Prameks.pdf /tmp/yk
  swift tools/pdf-teks.swift YIA.pdf /tmp/yia
  swift tools/pdf-teks.swift Wilayah_8.pdf /tmp/w
  python3 -I tools/lin-daerah.py /tmp/yk1.txt /tmp/yia1.txt /tmp/w1.txt /tmp/w2.txt /tmp/w3.txt /tmp/w4.txt /tmp/w5.txt src/data/jadwal.json
Jalankan setelah tools/lin-bandung.py; baris lama kesembilan lin ini diganti seluruhnya.
"""
import json
import re
import sys

YK, JT = "Yogyakarta", "Jawa Timur"
# Ikon D, P, J, SP, dan Y mengikuti PDF. Arjonegoro (A) dan Blorasura (B) diberi AR dan BL karena A dan B
# sudah dipakai Lin Bandara dan Lin Bogor; ikon Prameks dan Bandara YIA tidak ada di PDF.
LINES = {
    "Y": {"name": "Lin Yogyakarta", "short": "Yogyakarta", "icon": "Y", "color": "#D32F2F",
          "route": "Yogyakarta–Palur", "extra": True, "area": YK},
    "X": {"name": "Lin Prameks", "short": "Prameks", "icon": "PR", "color": "#C06A00",
          "route": "Yogyakarta–Kutoarjo/Kebumen", "extra": True, "area": YK},
    "I": {"name": "Lin Bandara YIA", "short": "Bandara YIA", "icon": "YA", "color": "#2F3A8F",
          "route": "Yogyakarta–Bandara YIA", "extra": True, "only": True, "area": YK},
    "H": {"name": "Lin Dhoho", "short": "Dhoho", "icon": "D", "color": "#5B8C4A",
          "route": "Surabaya Kota–Kertosono–Blitar–Malang–Surabaya Kota", "extra": True, "area": JT},
    "N": {"name": "Lin Penataran", "short": "Penataran", "icon": "P", "color": "#1E5B33",
          "route": "Surabaya Kota–Malang–Blitar–Kertosono–Surabaya Kota", "extra": True, "area": JT},
    "V": {"name": "Lin Arjonegoro", "short": "Arjonegoro", "icon": "AR", "color": "#B3541E",
          "route": "Bojonegoro/Babat–Surabaya Pasar Turi–Sidoarjo", "extra": True, "area": JT},
    "O": {"name": "Lin Blorasura", "short": "Blorasura", "icon": "BL", "color": "#4A4AA0",
          "route": "Cepu–Surabaya Pasar Turi", "extra": True, "area": JT},
    "U": {"name": "Lin Supas", "short": "Supas", "icon": "SP", "color": "#008F7A",
          "route": "Surabaya Kota–Pasuruan/Probolinggo", "extra": True, "area": JT},
    "J": {"name": "Lin Jenggala", "short": "Jenggala", "icon": "J", "color": "#8E3FA8",
          "route": "Babat/Indro–Surabaya Pasar Turi–Sidoarjo/Mojokerto", "extra": True, "area": JT},
}
STATIONS = {
    "PL": "Palur", "SK": "Solo Jebres", "SLO": "Solo Balapan", "PWS": "Purwosari", "GW": "Gawok",
    "DL": "Delanggu", "CE": "Ceper", "KT": "Klaten", "SWT": "Srowot", "BBN": "Brambanan", "MGW": "Maguwo",
    "LPN": "Lempuyangan", "YK": "Yogyakarta",
    "PTN": "Patukan", "RWL": "Rewulu", "STL": "Sentolo", "WT": "Wates", "KDG": "Kedundang", "WJ": "Wojo",
    "JN": "Jenar", "KTA": "Kutoarjo", "BTH": "Butuh", "PRB": "Prembun", "KWN": "Kutowinangun",
    "WNS": "Wonosari", "KM": "Kebumen", "YIA": "Bandara YIA",
    "SB": "Surabaya Kota", "SGU": "Surabaya Gubeng", "WO": "Wonokromo", "SPJ": "Sepanjang", "BH": "Boharan",
    "KRN": "Krian", "KDN": "Kedinding", "TRK": "Tarik", "MR": "Mojokerto", "CRM": "Curahmalang",
    "SBO": "Sumobito", "PTR": "Peterongan", "JG": "Jombang", "SMB": "Sembung", "KTS": "Kertosono",
    "PWA": "Purwoasri", "PPR": "Papar", "KD": "Kediri", "NDL": "Ngadiluwih", "KRS": "Kras", "NJG": "Ngujang",
    "TA": "Tulungagung", "SBL": "Sumbergempol", "NT": "Ngunut", "RJ": "Rejotangan", "BL": "Blitar",
    "GRM": "Garum", "TAL": "Talun", "WG": "Wlingi", "KSB": "Kesamben", "PGJ": "Pogajih", "SBP": "Sumberpucung",
    "NB": "Ngebruk", "KPN": "Kepanjen", "PSI": "Pakisaji", "MLK": "Malang Kota Lama", "ML": "Malang",
    "BMG": "Blimbing", "SGS": "Singosari", "LW": "Lawang", "BG": "Bangil", "PR": "Porong",
    "TGA": "Tanggulangin", "SDA": "Sidoarjo", "GDG": "Gedangan", "WR": "Waru",
    "CU": "Cepu", "BJ": "Bojonegoro", "KPS": "Kapas", "SRJ": "Sumberrejo", "BWO": "Bowerno", "BBT": "Babat",
    "PC": "Pucuk", "LMG": "Lamongan", "DD": "Duduk", "CME": "Cerme", "BNW": "Benowo", "KDA": "Kandangan",
    "TES": "Tandes", "SBI": "Surabaya Pasar Turi", "PS": "Pasuruan", "PB": "Probolinggo", "IDO": "Indro",
    "TLN": "Tulangan",
}
# Panjang rel antarstasiun (km) menurut OpenStreetMap.
KM = [
    ["PL", "SK", 4.11],
    ["SK", "SLO", 2.19],
    ["SLO", "PWS", 2.82],
    ["PWS", "GW", 6.59],
    ["GW", "DL", 5.59],
    ["DL", "CE", 6.26],
    ["CE", "KT", 9.27],
    ["KT", "SWT", 6.69],
    ["SWT", "BBN", 5.84],
    ["BBN", "MGW", 7.91],
    ["MGW", "LPN", 6.79],
    ["YK", "PTN", 4.22],
    ["PTN", "RWL", 4.57],
    ["RWL", "STL", 9.06],
    ["STL", "WT", 10.15],
    ["WT", "KDG", 6.73],
    ["KDG", "WJ", 6.9],
    ["WJ", "JN", 8.26],
    ["JN", "KTA", 13.69],
    ["KTA", "BTH", 5.33],
    ["BTH", "PRB", 6.7],
    ["PRB", "KWN", 7.28],
    ["KWN", "WNS", 4.06],
    ["WNS", "KM", 4.67],
    ["KDG", "YIA", 5.35],
    ["SB", "SGU", 3.42],
    ["SGU", "WO", 4.38],
    ["WO", "SPJ", 6.75],
    ["SPJ", "BH", 9.8],
    ["BH", "KRN", 4.35],
    ["KRN", "KDN", 4.92],
    ["KDN", "TRK", 4.35],
    ["TRK", "MR", 9.77],
    ["MR", "CRM", 8.09],
    ["CRM", "SBO", 3.59],
    ["SBO", "PTR", 7.02],
    ["PTR", "JG", 5.37],
    ["JG", "SMB", 7.75],
    ["SMB", "KTS", 7.62],
    ["KTS", "PWA", 7.18],
    ["PWA", "PPR", 5.98],
    ["PPR", "KD", 15.48],
    ["KD", "NDL", 9.52],
    ["NDL", "KRS", 6.34],
    ["KRS", "NJG", 7.76],
    ["NJG", "TA", 6.43],
    ["TA", "SBL", 5.18],
    ["SBL", "NT", 7.78],
    ["NT", "RJ", 7.88],
    ["RJ", "BL", 13.09],
    ["BL", "GRM", 7.21],
    ["GRM", "TAL", 8.28],
    ["TAL", "WG", 3.7],
    ["WG", "KSB", 9.28],
    ["KSB", "PGJ", 7.56],
    ["PGJ", "SBP", 8.47],
    ["SBP", "NB", 4.35],
    ["NB", "KPN", 6.97],
    ["KPN", "PSI", 7.64],
    ["PSI", "MLK", 9.04],
    ["MLK", "ML", 2.08],
    ["ML", "BMG", 4.33],
    ["BMG", "SGS", 5.8],
    ["SGS", "LW", 8.08],
    ["LW", "BG", 31.18],
    ["BG", "PR", 12.39],
    ["PR", "TGA", 3.54],
    ["TGA", "SDA", 5.55],
    ["SDA", "GDG", 7.83],
    ["GDG", "WR", 4.01],
    ["WR", "WO", 5.77],
    ["BJ", "KPS", 6.48],
    ["KPS", "SRJ", 7.92],
    ["SRJ", "BWO", 12.21],
    ["BWO", "BBT", 8.43],
    ["BBT", "PC", 11.21],
    ["PC", "LMG", 16.8],
    ["LMG", "DD", 12.17],
    ["DD", "CME", 9.75],
    ["CME", "BNW", 5.22],
    ["BNW", "KDA", 5.12],
    ["KDA", "TES", 3.25],
    ["TES", "SBI", 5.31],
    ["SBI", "SGU", 4.89],
    ["CU", "BJ", 35.78],
    ["BG", "PS", 15.9],
    ["PS", "PB", 38.47],
    ["IDO", "KDA", 9.71],
    ["SDA", "TLN", 7.54],
    ["TLN", "TRK", 14.46],
    ["LPN", "YK", 1.32],
]

S = list(STATIONS)
seg = lambda a, b: S[S.index(a): S.index(b) + 1]
YKT = seg("PL", "YK")
PRX = ["YK", *seg("PTN", "KM")]
YIA = ["YK", "PTN", "RWL", "STL", "WT", "KDG", "YIA"]
BARAT = seg("SB", "KTS")  # Surabaya Kota-Mojokerto-Kertosono
TIMUR = [*seg("KTS", "WR"), "WO", "SGU", "SB"]  # Kertosono-Blitar-Malang-Sidoarjo-Surabaya Kota
CEPU = seg("CU", "SBI")
BABAT = CEPU[CEPU.index("BBT"):]
INDRO = ["IDO", "KDA", "TES", "SBI"]
LURUS = ["SGU", "WO", "SPJ", "BH", "KRN", "KDN", "TRK", "MR"]  # lewat Sepanjang
MUTAR = ["SGU", "WO", "WR", "GDG", "SDA", "TLN", "TRK", "MR"]  # lewat Tulangan
SUPAS = ["SB", "SGU", "WO", "WR", "GDG", "SDA", "TGA", "PR", "BG", "PS", "PB"]
ARJ = [*CEPU[1:], "SGU", "WO", "WR", "GDG", "SDA"]
JM, JB = "Mojokerto/Sidoarjo", "Babat/Indro"


def pair(k, a, b, st):
    line = k[0]
    n = int(k[1:])
    return {f"{line}{n}": {"line": line, "dir": a, "st": st}, f"{line}{n + 1}": {"line": line, "dir": b, "st": st[::-1]}}


PATTERNS = {
    **pair("Y1", "Yogyakarta", "Palur", YKT),
    **pair("X1", "Kutoarjo/Kebumen", "Yogyakarta", PRX),
    **pair("I1", "Bandara YIA", "Yogyakarta", YIA),
    # Dhoho dan Penataran mengelilingi jalur yang sama berlawanan arah dan berganti nomor di Kertosono.
    "H1": {"line": "H", "dir": "Kertosono", "st": BARAT},
    "H2": {"line": "H", "dir": "Blitar/Malang/Surabaya Kota", "st": TIMUR},
    "N1": {"line": "N", "dir": "Malang/Blitar/Kertosono", "st": TIMUR[::-1]},
    "N2": {"line": "N", "dir": "Surabaya Kota", "st": BARAT[::-1]},
    **pair("V1", "Surabaya Pasar Turi/Sidoarjo", "Babat/Bojonegoro", ARJ),
    **pair("O1", "Surabaya Pasar Turi", "Cepu", CEPU),
    **pair("U1", "Pasuruan/Probolinggo", "Surabaya Kota", SUPAS),
    **pair("J1", JM, JB, BABAT + LURUS),
    **pair("J3", JM, JB, INDRO + LURUS),
    **pair("J5", JM, JB, INDRO + MUTAR),
}
EVENTS = [
    {"name": "KA Tambahan Akhir Tahun", "trains": ["731F", "732F", "734F", "710F"],
     "dates": [f"2026-12-{d}" for d in range(18, 32)] + [f"2027-01-0{d}" for d in range(1, 4)]},
    {"name": "KA Tambahan 26-27 Desember", "trains": ["723F", "733F", "724F"],
     "dates": ["2026-12-26", "2026-12-27"]},
]
TIME = re.compile(r"^(\d\d:\d\d|Ls|-)$")
ALL = re.compile(r"\d\d:\d\d")
# Waktu tiba di Surabaya Pasar Turi tidak ada di PDF ("Lanjut"); dari pemilik aplikasi, Januari 2027. KA itu berganti nomor di sana.
TIBA_SBI = {"466/467": "06:30", "470/471": "14:38"}


def row(no, pat, a, toks):
    """Satu baris jadwal, diperiksa: waktu selalu maju, ujungnya bukan Ls, dan panjangnya sesuai pola."""
    st = PATTERNS[pat]["st"]
    assert len(toks) <= len(st) - st.index(a), (no, pat, len(toks))
    m = [int(t[:2]) * 60 + int(t[3:]) for t in toks if t != "Ls"]
    m = [x + 1440 if x < m[0] else x for x in m]  # lewat tengah malam
    assert toks[0] != "Ls" and toks[-1] != "Ls", (no, toks)
    assert all(x < y for x, y in zip(m, m[1:])), (no, toks)
    return " ".join([no, pat, a] + [t.replace(":", "") for t in toks])


def baris(path):
    """Baris 'nomor KA ... waktu' dari halaman yang memuat satu KA per baris."""
    txt = re.sub(r"\(via\n", "(via ", open(path, encoding="utf-8").read())
    for line in txt.split("\n"):
        w = line.split()
        if len(w) > 9 and re.match(r"^\d{3}(-\d{3}|F)?$", w[1]) and w[0].isdigit():
            yield w[1].replace("-", "/"), line, [t for t in w if TIME.match(t)]


def yogya(path):
    rows = []
    for no, line, t in baris(path):
        a, b = re.search(r"([A-Z]{2,3}) - ([A-Z]{2,3}) \d", line).groups()
        k = "X" if "PRAMEKS" in line else "Y"
        pat = next(p for p in (k + "1", k + "2") if PATTERNS[p]["st"].index(a) < PATTERNS[p]["st"].index(b))
        st = PATTERNS[pat]["st"]
        t = [x for x in t if x != "-"]  # tanda hubung pada relasi "PL - YK"
        assert len(t) == st.index(b) - st.index(a) + 1, (no, len(t))
        rows.append(row(no, pat, a, t))
    return rows


def yia(path):
    """PDF tidak memuat nomor KA. Pengenal buatan sendiri: Y, arah (1 ke YIA, 2 ke Yogyakarta; 3 dan 4 untuk
    YIA Xpress), lalu waktu berangkat. Aplikasi menampilkannya sebagai nama dan waktu, bukan nomor."""
    rows, arah = [], 0
    for line in open(path, encoding="utf-8"):
        t = ALL.findall(line)
        if line.strip() in ("Yogyakarta", "YIA") and not rows:
            arah = 0
        if not t:
            continue
        if not rows or (len(rows) == 25):
            arah += 1
        xp = len(t) == 2  # tidak berhenti di Wates
        assert len(t) in (2, 3), line
        wt = "Ls" if xp else t[1]
        # Kereta melintasi stasiun-stasiun ini tanpa berhenti.
        toks = [t[0], "Ls", "Ls", "Ls", wt, "Ls", t[-1]] if arah == 1 else [t[0], "Ls", wt, "Ls", "Ls", "Ls", t[-1]]
        rows.append(row(f"Y{arah + 2 * xp}{t[0].replace(':', '')}", f"I{arah}", "YK" if arah == 1 else "YIA", toks))
    return rows


def lingkar(no, line, toks, a):
    """Satu kolom tabel Dhoho atau Penataran; dipecah di Kertosono bila nomornya berganti."""
    p1, p2 = line + "1", line + "2"
    nos = no.split("-")
    if len(nos) == 1:
        pat = p1 if line == "H" and a == "SB" or line == "N" and a == "SB" else p2
        return [row(no, pat, a, toks)], {}
    st = PATTERNS[p1]["st"]
    n = len(st) - st.index(a)
    return [row(nos[0], p1, a, toks[:n]), row(nos[1], p2, "KTS", toks[n - 1:])], {nos[0]: nos[1]}


def dhoho(path):
    t = ALL.findall(open(path, encoding="utf-8").read())
    # Teksnya urut per kolom: nomor KA, stasiun awal, jumlah waktu.
    kolom = [("446", "ML", 13), ("448", "BL", 24), ("435-436", "SB", 49), ("437-438", "SB", 49), ("439-440", "SB", 49),
             ("441-442", "SB", 37), ("443-444", "SB", 26), ("445", "SB", 15)]
    assert len(t) == sum(k[2] for k in kolom), len(t)
    rows, thr = [], {}
    for no, a, n in kolom:
        r, x = lingkar(no, "H", t[:n], a)
        t = t[n:]
        rows += r
        thr.update(x)
    return rows, thr


def penataran(path):
    table = [ALL.findall(x) for x in open(path, encoding="utf-8") if ALL.search(x)]
    nos = ["460", "449-450", "451-452", "453-454", "455-456", "457-458", "459", "461"]
    # Baris pertama dan terakhir (1-49) yang terisi pada tiap kolom.
    isi = [(35, 49), (24, 49), (13, 49), (1, 49), (1, 49), (1, 49), (1, 24), (1, 13)]
    st = PATTERNS["N1"]["st"] + PATTERNS["N2"]["st"][1:]
    assert len(table) == len(st) == 49
    col = [[] for _ in nos]
    for i, t in enumerate(table, 1):
        ada = [c for c, (x, y) in enumerate(isi) if x <= i <= y]
        assert len(ada) == len(t), (i, t)
        for c, v in zip(ada, t):
            col[c].append(v)
    rows, thr = [], {}
    for no, (x, _), c in zip(nos, isi, col):
        r, y = lingkar(no, "N", c, st[x - 1])
        rows += r
        thr.update(y)
    return rows, thr


def turi(path):
    """Arjonegoro dan Blorasura. Di Surabaya Pasar Turi PDF hanya memuat waktu berangkat ("Lanjut")."""
    rows, thr = [], {}
    for no, line, t in baris(path):
        k = "V" if "Arjonegoro" in line else "O"
        code = {n: c for c, n in STATIONS.items()}
        a = code[re.search(r"(?:Arjonegoro|Blorasura) (.+?)–", line)[1]]
        b = code[re.search(r"–([^–]+?) \d\d:", line)[1]]
        pat = next(p for p in (k + "1", k + "2") if PATTERNS[p]["st"].index(a) < PATTERNS[p]["st"].index(b))
        st = PATTERNS[pat]["st"]
        assert len(t) == st.index(b) - st.index(a) + 1, (no, len(t))
        if no in TIBA_SBI:
            n, (x, y) = st.index("SBI") - st.index(a), no.split("/")
            rows += [row(x, pat, a, t[:n] + [TIBA_SBI[no]]), row(y, pat, "SBI", t[n:])]
            thr[x] = y
        else:
            rows.append(row(no, pat, a, t))
    return rows, thr


def supas(path):
    rows = []
    for no, _, t in baris(path):
        t = [x for x in t if x != "-"]
        ke = int(no) % 2 == 1
        rows.append(row(no, "U1" if ke else "U2", "SB" if ke else ("PB" if len(t) == 11 else "PS"), t))
    return rows


def jenggala(path):
    """Urutan kolom PDF memuat kedua cabang sekaligus; tanda '-' berarti cabang itu tidak dilalui."""
    semua = BABAT[:6] + ["IDO"] + BABAT[6:] + ["SGU", "WO", "WR", "GDG", "SDA", "TLN", "SPJ", "BH", "KRN", "KDN", "TRK", "MR"]
    rows, notes = [], {}
    for no, line, t in baris(path):
        ke = re.search(r"Jenggala (\w+)", line)[1]
        kol = semua if int(re.split("/", no)[0]) % 2 == 0 and ke in ("Babat", "Indro") else semua[::-1]
        awal = {"Babat": "BBT", "Indro": "IDO", "Mojokerto": "MR", "Sidoarjo": "SDA", "Surabaya": "SBI"}[ke]
        isi = [(c, x) for c, x in zip(kol[kol.index(awal):], t) if x != "-"]
        st = [c for c, _ in isi]
        pat = next(p for p, v in PATTERNS.items() if p[0] == "J" and " ".join(st) in " ".join(v["st"]))
        rows.append(row(no, pat, st[0], [x for _, x in isi]))
        if "via" in line:
            notes[no] = "Lewat " + line.split()[-1]
    return rows, notes


def main(yk, ya, w1, w2, w3, w4, w5, dst):
    d = json.load(open(dst, encoding="utf-8"))
    (h, t1), (n, t2), (v, t3), (j, notes) = dhoho(w1), penataran(w2), turi(w3), jenggala(w5)
    grup = {"Yogyakarta dan Prameks": (yogya(yk), 44), "Bandara YIA": (yia(ya), 50), "Dhoho": (h, 13),
            "Penataran": (n, 13), "Arjonegoro dan Blorasura": (v, 11), "Supas": (supas(w4), 8), "Jenggala": (j, 13)}
    baru = []
    for nama, (r, jml) in grup.items():
        assert len(r) == jml, (nama, len(r))
        baru += r
    old = {r.split()[0] for r in d["rows"] if r.split()[1][0] in LINES}
    d["lines"] = {**{k: v for k, v in d["lines"].items() if k not in LINES}, **LINES}
    d["stations"].update(STATIONS)
    d["patterns"] = {**{k: v for k, v in d["patterns"].items() if v["line"] not in LINES}, **PATTERNS}
    have = {frozenset(e[:2]) for e in KM}
    d["distance"] = [e for e in d["distance"] if frozenset(e[:2]) not in have] + KM
    d["through"] = {**{a: b for a, b in d["through"].items() if a not in old}, **t1, **t2, **t3}
    d["notes"] = {**{a: b for a, b in d["notes"].items() if a not in old}, **notes}
    nama = {e["name"] for e in EVENTS}
    d["events"] = [e for e in d["events"] if e["name"] not in nama] + EVENTS
    d["rows"] = [r for r in d["rows"] if r.split()[0] not in old] + baru
    nos = [r.split()[0] for r in d["rows"]]
    assert len(nos) == len(set(nos)), "nomor KA ganda"
    with open(dst, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, indent=2)
    print({k: len(r) for k, (r, _) in grup.items()}, "| semua", len(nos))


if __name__ == "__main__":
    main(*sys.argv[1:9])
