# Laporan R2: cahaya, kamera dan tanah

2026-12-22 · Cabang `r2-dunia-sebenar` · Menunggu semakan pemilik

Buka: `npm run dev`, kemudian http://localhost:5173/?rupa=baharu

Tanpa `?rupa=baharu`, permainan kekal dengan rupa lama. Kamera boleh dipusing dalam kedua-dua rupa: seret tetikus atau jari untuk memusing, roda atau cubit untuk zum.

## Hasil

| Perkara | Sasaran | Diukur (1920×1080, RTX 3060 Laptop) |
|---|---|---|
| Lapan tempat, 17:45 | purata ≥ 60 FPS, 95% bingkai ≤ 20 ms | 81 hingga 151 FPS, 95% ≤ 13.4 ms |
| Lapan tempat, 21:00 | sama | 81 hingga 148 FPS, 95% ≤ 13.4 ms |
| Memandu hatchback merentas bandar hingga 90 km/j | sama | 124 FPS, 95% ≤ 10.1 ms, paling lambat 30 ms |
| Memandu lori | sama | 123 FPS, 95% ≤ 10.1 ms, paling lambat 30 ms |
| Tepi hutan (tempat paling berat ditemui) | sama | 60.5 hingga 67 FPS, 95% ≤ 16.8 ms. Tepat pada had |
| Muat turun sebelum bermain (binaan produksi) | ≤ 30 MB | 16.2 MB |
| Sedia dimainkan (binaan produksi, setempat) | ≤ 6 s | 5.8 dan 6.1 s dalam dua larian terakhir. Tepat pada had |

## Gate

| Semakan | Keputusan |
|---|---|
| `npx tsc --noEmit`, Biome `src` | bersih |
| Ujian unit dan kontrak | 1,327 lulus |
| Playwright desktop, rupa lama | 109 lulus, 17 dilangkau, 1 gagal |
| Playwright Pixel 7, rupa lama | 94 lulus, 32 dilangkau, 1 gagal |
| Online tempatan | 11 lulus |
| Draw call tertinggi yang dicatat, rupa lama | desktop 75 (had 110), Pixel 7 49 (had 80) |
| Halaman R1 selepas aset dipindahkan | dibuka tanpa ralat |

Kegagalan itu sama pada kedua-dua profil dan disebabkan oleh R2: pustaka pokok membawa tiga gambar base64 dalam JS. Gambar itu dikeluarkan ke `public/aset/pokok/`. Selepas pembaikan, fail ujian `bundle` dan `kamera-watak` diulang pada kedua-dua profil dan lulus. Playwright penuh tidak diulang.

Playwright menguji rupa lama sahaja, kerana SwiftShader tidak mampu melukis rupa baharu. Rupa baharu diuji dengan bermain pada GPU sebenar: berjalan, naik basikal, memandu hatchback dan lori, memusing kamera.

Knip masih tidak dapat dijalankan (Smart App Control menyekat komponennya).

## Apa yang berubah

- **Langit dan cahaya:** lima langit gambar sebenar bertukar beransur mengikut jam permainan. Matahari, kabus dan warna bayang mengikutnya. Bayang dua lapis: 4096 di sekeliling pemain, 2048 hingga 135 m.
- **Jalan:** aspal foto dengan retak, tampalan, garisan haus, penutup lurang dan longkang bergril. Hujan membasahkannya, lopak memantulkan bangunan, kemudian ia kering beransur.
- **Kaki lima:** bebendul sebenar setinggi 12 cm yang merendah di laluan masuk. Kaki dan tayar berpijak pada ketinggian yang dilukis.
- **Tanah:** rumput berhelai yang bergoyang dan rebah apabila dipijak, bunga liar, tanah gondol, simen dan denai.
- **Tumbuhan:** kira-kira 8,000 pokok dan semak: pokok teduhan, kelapa, semak berbunga, ladang sawit di selatan, hutan yang memanjat lereng, dan dua banjaran bukit.
- **Malam:** kolam cahaya di bawah setiap lampu jalan, tingkap menyala dan pantulan pada jalan basah.
- **Kamera:** boleh dipusing dan dizum. Berjalan kaki lebih rendah dan dekat.
- **Pepijat lama:** model yang lewat dimuat kini mempunyai bayang dalam semua pratetap.

## Pusingan pembaikan

1. Rumput tumbuh di atas jalan, helai hitam, permainan tersekat 11 s pada bingkai pertama.
2. Belang pada dinding (tekstur lepaan lama), rumput berkelompok, tengah hari pucat, tepi hutan 41 FPS. Daun kini dilukis kedalamannya dahulu, dan tempat itu naik ke 67 FPS.
3. Bandar gondol tanpa pokok, kabus hujan lebih terang daripada langit, senja terlalu gelap, kawasan kilang bersimen kosong.

Gambar: `gambar-r2/akhir-siang.jpg`, `akhir-petang.jpg`, `akhir-malam-hujan.jpg`. Keadaan sebelum: `asas-1.jpg`, `asas-2.jpg`.

## Yang masih lemah

- Kurier dan orang masih model lama. Ini kerja R3.
- Kereta parkir dan trafik masih bentuk lama. Ini kerja R4.
- Bangunan masih kotak dengan tingkap yang dilukis. Dengan cahaya baharu, perbezaannya lebih ketara. Ini kerja R5 dan R6.
- Pokok tidak mempunyai pelanggar. Pemain boleh berjalan menembusi batang, seperti pokok lama.
- Kamera belum menjadikan pokok lut sinar sepenuhnya; hanya daun dalam 2 m dari kamera dipudarkan.
- Banyak pokok menggunakan bentuk daun yang sama. Jenisnya boleh ditambah kemudian.
- Rumput kuning berceracak di kaki sesetengah tiang elektrik ialah objek lama yang belum dibuang.
- Pekan pada waktu malam masih gelap di tempat yang jauh dari lampu. Lampu kenderaan yang sebenar masuk dalam R4 dan R7.
