"""Tambahkan Lin Garut (G) dan Lin Bandung Raya (D) dari PDF "Wilayah 2" KAI Commuter ke src/data/jadwal.json.

Pemakaian:
  swift tools/pdf-teks.swift Wilayah_2.pdf /tmp/w
  python3 -I tools/lin-bandung.py /tmp/w1.txt /tmp/w2.txt src/data/jadwal.json
Halaman 1 berisi Lin Garut (satu baris per KA), halaman 2 Lin Bandung Raya (satu kolom per KA).
Jalankan setelah tools/lin-tambahan.py; baris lama kedua lin diganti seluruhnya.
"""
import json
import re
import sys

LINES = {
    # PDF memakai huruf C dan B, sama dengan Lin Cikarang dan Lin Bogor. Di sini diberi LG dan LB.
    "G": {"name": "Lin Garut", "short": "Garut", "icon": "LG", "color": "#00838F",
          "route": "Purwakarta/Padalarang–Cibatu/Garut", "extra": True},
    "D": {"name": "Lin Bandung Raya", "short": "Bandung Raya", "icon": "LB", "color": "#5B6BD6",
          "route": "Padalarang–Cicalengka", "extra": True},
}
STATIONS = {
    "CA": "Ciganea", "SUT": "Sukatani", "PLD": "Plered", "CD": "Cikadongdong", "RH": "Rendeh",
    "MSI": "Maswati", "SKT": "Sasaksaat", "CLE": "Cilame", "PDL": "Padalarang", "GK": "Gadobangkong",
    "CMI": "Cimahi", "CMD": "Cimindi", "CIR": "Ciroyom", "BD": "Bandung", "CTH": "Cikudapateuh",
    "KAC": "Kiaracondong", "GDB": "Gedebage", "CMK": "Cimekar", "RCK": "Rancaekek",
    "HRP": "Haurpugur",  # PDF menulis "Haupugur"
    "CCL": "Cicalengka", "NG": "Nagreg", "LL": "Leles", "KRAI": "Karangsari", "LO": "Leuwigoong",
    "CB": "Cibatu", "PSJ": "Pasirjengkol", "WNR": "Wanaraja", "GRT": "Garut",
}
# Panjang rel antarstasiun (km) menurut OpenStreetMap.
KM = [
    ["PWK", "CA", 6.54],
    ["CA", "SUT", 6.99],
    ["SUT", "PLD", 4.06],
    ["PLD", "CD", 11.42],
    ["CD", "RH", 3.07],
    ["RH", "MSI", 4.08],
    ["MSI", "SKT", 4.61],
    ["SKT", "CLE", 7.02],
    ["CLE", "PDL", 7.16],
    ["PDL", "GK", 3.23],
    ["GK", "CMI", 3.35],
    ["CMI", "CMD", 3.05],
    ["CMD", "CIR", 3.78],
    ["CIR", "BD", 1.3],
    ["BD", "CTH", 2.68],
    ["CTH", "KAC", 2.32],
    ["KAC", "GDB", 5.1],
    ["GDB", "CMK", 2.62],
    ["CMK", "RCK", 5.12],
    ["RCK", "HRP", 5.05],
    ["HRP", "CCL", 4.16],
    ["CCL", "NG", 8.47],
    ["NG", "LL", 12.13],
    ["LL", "KRAI", 4.47],
    ["KRAI", "LO", 3.46],
    ["LO", "CB", 2.71],
    ["CB", "PSJ", 4.68],
    ["PSJ", "WNR", 4.4],
    ["WNR", "GRT", 10.27],
]
GRT = ["PWK", *STATIONS]
BDR = GRT[GRT.index("PDL"): GRT.index("CCL") + 1]
PATTERNS = {
    "G1": {"line": "G", "dir": "Cibatu/Garut", "st": GRT},
    "G2": {"line": "G", "dir": "Padalarang/Purwakarta", "st": GRT[::-1]},
    "D1": {"line": "D", "dir": "Cicalengka", "st": BDR},
    # Satu KA malam (403) berlanjut dari Padalarang sampai Purwakarta.
    "D2": {"line": "D", "dir": "Padalarang/Purwakarta", "st": GRT[: GRT.index("CCL") + 1][::-1]},
}
TIME = re.compile(r"^(\d\d:\d\d|Ls)$")
# PDFKit membuang salah satu angka kembar pada nomor KA ini.
NOMOR = {"38": "388"}


def check(no, toks):
    m = [int(t[:2]) * 60 + int(t[3:]) for t in toks if t != "Ls"]
    m = [x + 1440 if x < m[0] else x for x in m]  # lewat tengah malam
    assert toks[0] != "Ls" and toks[-1] != "Ls", (no, toks)
    assert all(a < b for a, b in zip(m, m[1:])), (no, toks)


def row(no, pat, a, toks):
    check(no, toks)
    return " ".join([no, pat, a] + [t.replace(":", "") for t in toks])


def garut(path):
    code = {n: c for c, n in {**STATIONS, "PWK": "Purwakarta"}.items()}
    rows, no = [], None
    for line in open(path, encoding="utf-8"):
        txt = line.split()
        toks = [t for t in txt if TIME.match(t)]
        if re.match(r"^\d+ \d{2,3} Com", line):
            no = NOMOR.get(txt[1], txt[1])
        if not toks:
            continue
        a, b = (code[x] for x in txt[-len(toks) - 1].split("-"))
        st = PATTERNS["G1"]["st"]
        pat = ("D" if "Raya" in txt else "G") + ("1" if st.index(a) < st.index(b) else "2")
        st = PATTERNS[pat]["st"]
        assert len(toks) == st.index(b) - st.index(a) + 1, (no, len(toks))
        rows.append(row(no, pat, a, toks))
    return rows


def bandung(path):
    rows, nos, table = [], [], []
    for line in open(path, encoding="utf-8"):
        txt = line.split()
        nos += [t for t in txt if re.match(r"^\d{3}$", t)]
        toks = [t for t in txt if TIME.match(t)]
        if not toks:
            continue
        table.append((re.search(r"\((\w+)\)", line)[1], toks))
        if len(table) < len(BDR):
            continue
        st = [c for c, _ in table]
        pat = "D1" if st == BDR else "D2"
        assert st in (BDR, BDR[::-1]) and {len(t) for _, t in table} == {len(nos)}, (st, nos)
        rows += [row(no, pat, st[0], list(col)) for no, col in zip(nos, zip(*(t for _, t in table)))]
        nos, table = [], []
    assert not table and not nos
    return rows


def main(f1, f2, dst):
    d = json.load(open(dst, encoding="utf-8"))
    g, b = garut(f1), bandung(f2)
    assert len(g) == 7 and len(b) == 37, (len(g), len(b))
    old = {r.split()[0] for r in d["rows"] if r.split()[1][0] in LINES}
    d["lines"] = {**{k: v for k, v in d["lines"].items() if k not in LINES}, **LINES}
    d["stations"].update(STATIONS)
    d["patterns"] = {**{k: v for k, v in d["patterns"].items() if v["line"] not in LINES}, **PATTERNS}
    have = {frozenset(e[:2]) for e in KM}
    d["distance"] = [e for e in d["distance"] if frozenset(e[:2]) not in have] + KM
    d["rows"] = [r for r in d["rows"] if r.split()[0] not in old] + g + b
    nos = [r.split()[0] for r in d["rows"]]
    assert len(nos) == len(set(nos)), "nomor KA ganda"
    with open(dst, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, indent=2)
    print("Garut dan Bandung Raya", len(g) + len(b), "KA | semua", len(nos))


if __name__ == "__main__":
    main(*sys.argv[1:4])
