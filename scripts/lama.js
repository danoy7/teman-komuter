// Gaya untuk browser sebelum Chrome 111 dan Safari 16.2, yang belum mengenal color-mix(), dan sebelum Chrome 108, yang
// belum mengenal svh dan dvh. Dibuat dari gaya yang sama saat build, jadi tidak ada warna yang ditulis dua kali.
const POLA = /color-mix\(in srgb, (var\(--[\w-]+\)) (\d+)%, (var\(--[\w-]+\)|transparent)\)/g;

export function gayaLama(css, base) {
  const akar = Object.fromEntries(
    [
      .../:root \{([^}]*)\}/.exec(base)[1].matchAll(/(--[\w-]+): (#[0-9a-f]+|var\(--[\w-]+\));/g),
    ].map((m) => [m[1], m[2]]),
  );
  // Token yang nilainya berganti (langit, warna lin) tidak dapat dihitung di muka
  const tetap = (n) => [...css.matchAll(new RegExp(`[\\s;{]${n}:`, 'g'))].length == 1;
  const rgba = (v) => {
    if (v == 'transparent') return [0, 0, 0, 0];
    if (v?.[0] == '#') {
      const h = v.length == 4 ? [...v.slice(1)].map((x) => x + x).join('') : v.slice(1);
      return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(1);
    }
    const n = v && v.slice(4, -1);
    return n && tetap(n) ? rgba(akar[n]) : null;
  };
  const campur = (_, a, persen, b) => {
    const [x, y, p] = [rgba(a), rgba(b), persen / 100];
    if (!x || !y) return p < 0.5 ? b : a; // yang bagiannya lebih besar
    const t = x[3] * p + y[3] * (1 - p);
    const [r, g, u] = [0, 1, 2].map((i) =>
      Math.round((x[i] * x[3] * p + y[i] * y[3] * (1 - p)) / t),
    );
    return `rgba(${r}, ${g}, ${u}, ${+t.toFixed(3)})`;
  };
  return css.replace(POLA, campur).replace(/(\d)[sd]vh\b/g, '$1vh');
}
