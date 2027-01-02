// Nama tempat yang sering dicari, dan stasiun untuk menuju ke sana (bagian dari assets/jalan.*).
// Bukan data resmi: diperiksa dengan jarak di peta dan sumber umum pada Januari 2027. Tempat yang belum pasti
// stasiunnya jangan ditambahkan. Susunannya: nama | sebutan lain | kode stasiun | lanjut naik (bila jauh dari stasiun).
import { norm, expand } from './cocok.js';

export const TEMPAT = `Kota Tua|Fatahillah,Museum Bank Indonesia,Museum Bahari|JAKK
Monas|Monumen Nasional|JUA,GDD
Masjid Istiqlal|Istiqlal,Katedral|JUA
Pasar Baru|Passer Baroe|JUA
Bundaran HI|Grand Indonesia,Plaza Indonesia|SUD
Sarinah|Thamrin|GDD
Dukuh Atas||SUD
Taman Ismail Marzuki|TIM|CKI
Gelora Bung Karno|GBK,Senayan|PLM|kendaraan
SCBD||SUD|MRT
Blok M||SUD|MRT
Lebak Bulus||SUD|MRT
MRT Jakarta|MRT|SUD|MRT
Kota Kasablanka|Kokas,Casablanca|TEB|kendaraan
Kampung Melayu|Terminal Kampung Melayu|JNG,TEB|kendaraan
Mangga Dua|ITC Mangga Dua,WTC Mangga Dua|KPB,JAKK
Glodok|Petak Sembilan,Pecinan|JAKK
Dufan|Dunia Fantasi|AC|kendaraan
JIExpo Kemayoran|PRJ,Jakarta Fair|RJW
Central Park|Mal Taman Anggrek,Neo Soho|GRG|kendaraan
Taman Mini|TMII|TNT|kendaraan
Ragunan|Kebun Binatang Ragunan|TNT,PSM|kendaraan
Margo City|Depok Town Square,Detos|POC
Kebun Raya Bogor||BOO
Terminal Pulo Gebang||CUK|kendaraan
Summarecon Bekasi|Summarecon Mall Bekasi|BKS
Bintaro|Bintaro Xchange|JMU,PDJ
ICE BSD|Indonesia Convention Exhibition|CSK|kendaraan
BSD|BSD City|RU,SRP,CSK|kendaraan
Stasiun Whoosh Halim|Whoosh,Kereta Cepat,Halim|CW|LRT
Gambir|Stasiun Gambir|GDD,JUA`
  .split('\n')
  .map((x) => x.split('|'))
  .map(([nama, lain, st, naik = '']) => ({
    nama,
    naik,
    st: st.split(','),
    kunci: [nama, ...lain.split(',')].map(norm).filter(Boolean),
  }));

// Tempat yang sebutannya berawalan kata kunci; kurang dari 3 huruf tidak dicari.
export function cariTempat(teks) {
  const q = [norm(teks), expand(teks)].filter((x) => x.length > 2);
  return TEMPAT.filter((t) => t.kunci.some((k) => q.some((x) => k.startsWith(x))));
}
