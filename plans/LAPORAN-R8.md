# Laporan R8: mutu mengikut peranti

2026-12-23 · Cabang `r8-mutu-peranti` (mengandungi R5, R6, R7, pakej UI dan online) · Menunggu semakan pemilik

Buka: `npm run dev`, kemudian http://localhost:5173/ . `?rupa=baharu` dan `?rupa=asas` tidak lagi diperlukan, tetapi masih berfungsi untuk ujian.

Tiada muat turun baharu.

## Apa yang dibina

| Perkara | Sekarang |
|---|---|
| Pemilihan automatik | Komputer dengan kad grafik mendapat rupa realistik. Telefon dan komputer tanpa kad grafik mendapat rupa ringan |
| Tetapan "Rupa dunia" | Automatik, Realistik atau Ringan. Permainan disimpan dahulu, kemudian halaman dimuat semula |
| Peranti yang tidak mampu | Jika rupa realistik kekal di bawah 30 FPS pada mutu paling rendah, pemain diberitahu dan rupa ringan dipakai pada lain kali. Jika pemain memilih Realistik sendiri, pilihan itu dihormati |
| Rupa ringan | Awan pada langit, aspal retak halus, turapan berjubin dan rumput lebih semula jadi, tanpa draw call tambahan |
| Saiz laman | Aset yang diterbitkan turun daripada 42.8 MB kepada 25.0 MB. Bahan halaman percubaan `sudut` tidak lagi diterbitkan |

Dalam kedua-dua rupa, susunan bandar, alamat, pelanggaran, simpanan dan bilik online adalah sama.

## Hasil

| Semakan | Keputusan |
|---|---|
| Permainan disimpan dalam rupa realistik, dibuka dalam rupa ringan, dan sebaliknya | wang dan kedudukan kekal |
| Bilik online campuran: komputer realistik dengan telefon ringan | kedua-duanya nampak pemain lain di tempat yang sama, dengan jam yang sama |
| Draw call rupa ringan, komputer | 59 hingga 62 (had 110) |
| Draw call rupa ringan, saiz telefon | 48 hingga 50 (had 80) |
| FPS rupa ringan tanpa kad grafik (SwiftShader, di stesen minyak) | R7 3.6 hingga 3.8, R8 3.6 hingga 3.7 |

## Gate

| Semakan | Keputusan |
|---|---|
| `npx tsc --noEmit`, Biome, `npm run typecheck:server` | bersih |
| Ujian unit dan kontrak | 1,591 lulus |
| Playwright desktop, rupa ringan | 110 lulus, 17 dilangkau, 0 gagal |
| Playwright Pixel 7, rupa ringan | 95 lulus, 32 dilangkau, 0 gagal |
| Online tempatan | 11 lulus, 0 gagal |
| Online kekal | 4 lulus, 0 gagal |
| Permainan dalam rupa realistik, RTX 3060 | 33 lulus, 5 dilangkau, 0 gagal |
| Knip | tidak dapat dijalankan: `Cannot find native binding` |

Larian desktop pertama mempunyai dua kegagalan, kedua-duanya disiasat sebelum larian di atas:

- `kenderaan.spec.ts` (Kapcai kehabisan minyak): penapis tekstur jalan baharu memperlahankan pelukis perisian kira-kira 10%. Penapis itu kini 1 pada pelukis perisian dan kekal 4 pada GPU. Had ujian tidak diubah, tetapi jarak keselamatannya memang nipis pada komputer ini: kegagalan yang sama pernah dicatat dalam 057c.
- `vertical-slice.spec.ts`: alamat parsel rawak, dan dua parsel ke rumah yang sama kini diserah dalam satu lawatan dengan bayaran dijumlahkan. Ujian diubah supaya memilih dua alamat berbeza. Permainan tidak diubah.

## Yang masih lemah

- Rupa ringan kekal lebih ringkas daripada rupa realistik: bangunan dan orangnya model lama.
- Pada telefon yang kuat, pemain boleh memilih Realistik sendiri, tetapi ia belum diuji pada telefon sebenar.

Gambar dalam `gambar-r8/`: `sebelum-*` dan `selepas-*` (jalan, simpang, pekan), `ringan-hujan`, `ringan-telefon`, `tetapan`, `bilik-campuran`.
