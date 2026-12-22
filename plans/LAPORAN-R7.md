# Laporan R7: dunia hidup, malam dan cuaca

2026-12-23 · Cabang `r7-dunia-hidup` · Menunggu semakan pemilik

Buka: `npm run dev`, kemudian http://localhost:5173/?rupa=baharu

Tiada muat turun baharu. Bahagian online dalam cabang yang sama mempunyai [laporan sendiri](LAPORAN-ONLINE.md).

## Apa yang dibina

| Perkara | Sekarang |
|---|---|
| Hujan | Orang membuka payung atau berjalan lebih cepat. Riak pada lopak dan percikan di sekitar pemain |
| Kedai, gerai, kafe dan warung | Penjaga di belakang kaunter. Pelanggan duduk tegak di kerusi dan diterangi lampu kedai pada waktu malam |
| Haiwan | Kucing, ayam dan merpati yang lari apabila pemain dekat |
| Pokok | Daun gugur mengikut angin |
| Bunyi | Tapak kaki berbeza di jalan, rumput, simen dan air. Hujan kedengaran pada bumbung |
| Senja | Lebih terang, dan lampu dihidupkan lebih awal |
| Penanda alamat | Pin, papan arah hijau dan peta memakai lambang serta warna yang sama. Diperiksa siang dan malam |

## Pepijat yang ditemui dan dibaiki

- Daun sayur dengan bucu rosak menjadi kotak hitam besar. Ujian baharu memeriksa setiap model bangunan dan kebun.
- FPS jatuh 10 hingga 14% dalam binaan awal R7, kerana dunia dilukis dua kali lebih daripada yang perlu. Kini lebih laju daripada R6 pada RTX.
- Ralat apabila pemain menekan butang menu sebelum dunia siap dimuat.

## Hasil

1920×1080, komputer riba pemilik, R6 dan R7 diukur berselang-seli, dua kali setiap satu. Unit: FPS.

| Laluan | RTX 3060: R6 | RTX 3060: R7 | AMD terbina: R6 | AMD terbina: R7 |
|---|---|---|---|---|
| Berlari | 89 dan 93 | 106 dan 108 | 60 dan 58 | 56 dan 57 |
| Di jalan | 86 dan 97 | 115 dan 112 | 69 dan 70 | 68 dan 69 |
| Pusat bandar | 99 dan 103 | 118 dan 135 | 72 dan 71 | 71 dan 70 |
| Bangunan tinggi | 99 dan 105 | 110 dan 121 | 59 dan 63 | 58 dan 58 |

| Perkara | R6 | R7 |
|---|---|---|
| Buka halaman hingga dunia siap | 7.2 hingga 8.1 s | 7.4 hingga 8.1 s |
| Bingkai paling lambat semasa berlari | 26 hingga 45 ms | 26 hingga 63 ms |
| Shader yang disediakan semasa bermain | 0 | 0 |
| Bingkai paling lambat apabila hujan bermula atau berhenti | tidak diukur | RTX 53 ms, AMD 34 ms |

| Kriteria | Keputusan |
|---|---|
| Kontrak R7 lulus, ujian lama tidak diubah | dicapai |
| Hujan siang, hujan malam, senja dan pagi, tiga pusingan baiki | dicapai |
| FPS tidak lebih rendah daripada R6 | RTX dicapai. **AMD hampir**: 1 hingga 5% lebih rendah, dalam lingkungan variasi ukuran |
| Hujan mula tidak menyentak | dicapai: paling banyak satu bingkai melebihi 33 ms |
| Tiada shader lewat | dicapai |

## Gate

| Semakan | Keputusan |
|---|---|
| `npx tsc --noEmit`, Biome, `npm run typecheck:server` | bersih |
| Ujian unit dan kontrak | 1,584 lulus |
| Playwright desktop, rupa ringan | 110 lulus, 17 dilangkau, 0 gagal |
| Playwright Pixel 7, rupa ringan | 95 lulus, 32 dilangkau, 0 gagal |
| Online tempatan | 11 lulus, 0 gagal |
| Online kekal (rekod pemain, bandar awam, kod pemulihan) | 4 lulus, 0 gagal |
| Permainan dalam rupa realistik, RTX 3060 | 38 ujian: 32 lulus, 5 dilangkau, 1 gagal kemudian lulus |
| Knip | tidak dapat dijalankan: `Cannot find native binding` |

Kegagalan dalam rupa realistik ialah `naik-turun-motor`. Salinan ujian itu bermula sebelum permainan baharu selesai dicipta, jadi kenderaannya kembali menjadi basikal. Selepas ia menunggu HUD, 27 ulangan lulus. Satu ulangan lain gagal dalam larian yang dipotong oleh had masa; ia tidak berulang dan puncanya tidak dipastikan. Ujian dalam repo tidak diubah.

## Yang masih lemah

- Daun sayur masih nampak bersegi apabila kamera sangat dekat, dan kebun agak jarang.
- Kawasan perumahan gelap pada waktu malam di antara dua tiang lampu.
- Pelanggan tidak masuk atau keluar dari kedai. Mereka kekal di tempat masing-masing.

Gambar dalam `gambar-r7/`: `hujan`, `hujan-malam`, `kopitiam-malam`, `kafe`, `kedai-runcit`, `kucing`, `penanda-siang`, `penanda-malam`.
