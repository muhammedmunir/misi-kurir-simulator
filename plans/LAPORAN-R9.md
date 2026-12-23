# Laporan R9: kelancaran, larian dan ikon

Cabang `r9-lancar`, di atas `master` 4c06356.

## Punca lag

1. Pada cip AMD terbina, beban utama ialah bilangan segi tiga, bukan bilangan objek. Dunia tidak dilukis serentak: bangunan, kereta dan rumput di luar pandangan sudah ditapis, tetapi yang tinggal masih terlalu terperinci.
2. Pada RTX, satu shader daun disusun di tengah permainan dan menyekat gambar selama 199 ms. Warna instans pokok hanya wujud apabila jenis pokok itu mula-mula didekati, jadi versi yang disusun di belakang tirai bukan versi yang digunakan.

## Perubahan

- Rumput dan bunga: satu mesh berinstans bagi setiap lapisan (4 arahan lukis, dahulu 270).
- Kereta parkir, kereta trafik dan haiwan yang jauh memakai geometri ringkas (`ringkas.ts`).
- Tanah dan bukit dipecah kepada petak supaya bahagian di luar pandangan tidak dilukis.
- Bangunan mempunyai sempadan sebenar, jadi peta bayang dekat dan pantulan jalan melangkau yang jauh.
- Warna daun wujud sejak awal, jadi tiada shader disusun selepas tirai dibuka.

## Ukuran

1920 x 1080, jam 10:00, komputer pemilik.

| | AMD sebelum | AMD selepas | RTX sebelum | RTX selepas |
|---|---|---|---|---|
| Berlari | 57 FPS | 58 FPS pada aras 2, 71 FPS pada aras 3 | 92 FPS | 105 FPS |
| Menunggang | tidak diukur | 67 FPS | tidak diukur | 126 FPS |
| Bingkai paling lambat menunggang | tidak diukur | 37 ms | 219 ms | 25 ms |
| Segi tiga sebingkai (AMD, aras 3) | 3.56 juta | 2.12 juta | | |

Aras kualiti dipilih sendiri oleh permainan. Aras 2 lebih tajam daripada aras 3, jadi keuntungan pada AMD boleh muncul sebagai gambar lebih tajam dan bukan FPS lebih tinggi.

## Larian

Lutut hampir tidak naik, tapak rapat dengan jalan dan badan tidak melambung, jadi larian nampak seperti berkuda-kuda. Lengkung sendi dalam `sudut/alat/susun-watak.mjs` dibina semula: paha naik hingga 64 darjah, lutut dilipat hingga 112 darjah, dan lambungan badan ditambah.

![Sebelum](gambar-r9/lari-sebelum.jpg)
![Selepas](gambar-r9/lari-selepas.jpg)

## Ikon

`favicon.svg`, `apple-touch-icon.png`, `icon-192.png` dan `icon-512.png` dibina oleh `sudut/alat/susun-ikon.mjs`. Fail itu dirujuk sejak awal tetapi tidak pernah wujud.

## Keputusan ujian akhir (d8b9bb4)

| Suite | Keputusan |
|---|---|
| Unit | 1,595 lulus |
| Playwright desktop | 110 lulus, 17 dilangkau |
| Playwright Pixel 7 | 95 lulus, 32 dilangkau |
| Online tempatan, online kekal | 11 lulus, 4 lulus |
| Rupa realistik pada GPU | 33 lulus, 5 dilangkau |

Dua larian perlu diulang kerana alat ujian, bukan permainan. Pelayan tiruan larian online pertama tertinggal pada port 8787. Satu ujian realistik menganggap port 5180 sedangkan suite itu berjalan pada 5175.
