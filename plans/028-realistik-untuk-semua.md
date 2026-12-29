# Pelan 028: rupa realistik yang lancar, tajam dan meyakinkan

Arahan pemilik, 28 Disember 2026. Didahulukan sebelum Pelan 027 peringkat 2. **Disetujui pemilik 28 Disember 2026.**

## Dapatan

Diukur pada tetapan Poco M8 Pro (924×427 CSS, nisbah 3, sentuh) dengan GPU komputer. FPS tidak dipakai kerana ujian lain sedang berjalan; telefon sebenar belum diukur.

- 1.35 hingga 2.15 juta segi tiga dan 256 hingga 392 panggilan lukis setiap bingkai, termasuk bayang dan cermin.
- Adegan: bangunan 437 ribu, rumput 234 ribu, tanah 122 ribu, banjaran 67 ribu. Pembuang bayang 816 ribu.
- Kanvas dihadkan pada nisbah 1.5 (1386×640), kemudian dunia bermula pada skala 0.78 (`arasMula` memberi aras 2 kepada semua telefon). Skrin 2772×1280 menerima kira-kira 15% pikselnya.
- `mutu.ts` menurunkan resolusi walaupun puncanya segi tiga, jadi permainan boleh menjadi kabur tanpa menjadi lancar.
- Pandangan memandu: satu kabin (`kabin.glb`, 195 KB) untuk semua kereta. Tiang bergerigi, papan pemuka rata tanpa tekstur, radio dan cermin terapung, meter terpotong stereng, tangan tidak menggenggam ketika membelok.
- Watak ada 16 klip asas. Belum disemak satu demi satu dalam gerakan.
- Satu halaman ujian ranap sekali semasa bertukar kenderaan dengan beberapa pelayar GPU berjalan. Ulangan sport-250 tidak ranap. Punca belum diketahui.

## Susunan

1. **Lancar dan tajam pada telefon.** Versi jauh bagi bangunan, tanah dan banjaran; bayang memakai bentuk ringkas; mutu menurunkan geometri dahulu dan resolusi terakhir. Sasaran: bawah 500 ribu segi tiga, sekurang-kurangnya 60% resolusi skrin pada setiap paksi, 40 FPS ke atas pada Poco.
2. **Pandangan memandu.** Satu kereta contoh dahulu, pemilik lihat, kemudian hatchback, sedan, van, lori dan motor.
3. **Gerakan kenderaan dan watak.** Rakam setiap gerakan sebagai jalur gambar, senaraikan kecacatan, baiki mengikut keutamaan.
4. **Aras Jimat untuk telefon lemah, kemudian buang rupa ringan.** Hanya selepas aras Jimat dibuktikan pada telefon lemah sebenar.
5. **Kemasan sinematik.** Cahaya, pantulan jalan basah, warna dan malam. Kabur gerakan dan TAA pada komputer sahaja.

Setiap langkah: gambar sebelum dan selepas dari sudut kamera yang sama, komputer dan saiz Poco.

## Keadaan

- Langkah 1 (separuh, cabang `realistik-030`): purata segi tiga setiap bingkai pada saiz Poco turun daripada 1,687 ribu kepada 883 hingga 1,121 ribu, dan resolusi naik daripada 1081×499 kepada 1663×769. Sasaran 500 ribu belum tercapai; FPS belum diukur pada Poco sebenar.
  - Diukur pada Poco M8 Pro sebenar (2026-12-29, berdiri di gudang, kanvas 1702×786): 33 kepada 40 FPS; masa ke menu 37 saat kepada 17 hingga 20 saat.
  - Di jalan raya yang sama, pandangan belakang: 36 FPS ketika telefon sejuk, 31 FPS ketika bateri 38 °C. Selepas kebun, muka kenderaan dan daun baharu: 37 hingga 38 FPS pada 31 °C. Sasaran 40 belum tercapai di jalan. Diuji dan ditolak kerana tiada faedah: had jarak orang 60 m, satu rangka tulang bagi setiap orang, menyusun shader secara beratur, shader aspal lebih ringkas. Melukis orang mengambil kira-kira 7 ms.
  - Had GPU telefon ini ialah piksel, bukan segi tiga: penapis bayang 17 sampel diganti 4, anisotropi 4 kepada 2.
  - Masa muat ialah bilangan shader: telefon ini tidak menyusunnya serentak, kira-kira 170 ms setiap satu. 40 shader disusun sebelum persekitaran langit wujud lalu disusun semula; kini menunggu. Shader pokok dikongsi antara jenis.
- Langkah 2: hatchback, sedan, van dan lori siap (papan pemuka, tiang, cermin, tangan mengikut stereng). Panel pintu, tiang dan bumbung dalam hanya dilukis dalam pandangan pemandu, kerana ia menembusi badan apabila dilihat dari luar. Pembetulan 2026-12-29: semakan genggaman yang terdahulu salah, ibu jari tidak melilit hendal; dibaiki dan difoto semula dari dekat, lurus dan membelok. Cermin basikal dibina semula. Baki: segi tiga gelap kecil di pangkal tiang depan van dari luar.
- Langkah 3, senarai kecacatan daripada jalur gambar (ikut keutamaan):
  1. [siap] Motor dan basikal yang rebah tegak sendiri. Kini kurier membongkok, memegang dan mengangkatnya; topi keledar kekal di kepala.
  2. [siap] Topi keledar muncul dan hilang serta-merta. Kini kurier memakai dan menanggalkannya dengan dua tangan dalam masa naik dan turun yang sama (1.8 saat).
  3. [bukan kecacatan] Pintu kereta: dirakam dari sebelah pemandu, tangan memegang pemegang sebelum pintu terbuka dan ketika menutupnya, semasa masuk dan keluar.
  4. [siap] Berhenti dari larian: lutut menyerap berat dan badan tegak semula. Berdiri diam: berat berpindah kaki dan dada bernafas, tapak kaki dikunci.
  5. [siap] Kenderaan menunduk lebih jelas ketika brek dan mendongak ketika memecut; roda depan lori mendapat lengkung roda di dalam ambang pintu.
  6. Naik dan turun van dan lori, dan membawa parsel: disemak, tiada kecacatan.
  7. Memuat parsel ke peti, serahan, pusing di tempat, kurier wanita dan topi di atas tudung: disemak, tiada kecacatan. Pejalan kaki hanya dilihat sebagai latar.
  8. [siap] Tapak kaki tenggelam kira-kira 12 cm apabila badan merendah (kecacatan daripada nombor 4). Kini kekal di tanah, dengan ujian.
  9. [siap] Tayar semua kereta, van dan lori berlubang di bahagian yang terlindung dan kelihatan apabila berpusing. `roda-kereta.ts` membina semula tayar dan mengekalkan muka rim. Bayang sentuh kini juga dalam rupa realistik.
  10. Badan lori senget di selekoh: disemak. Belum disemak: penunggang dan pemandu trafik, haiwan, penduduk dari dekat.
- Penggilapan model: cat kenderaan, normal badan, warna bayang siang, papan harga, pintu gulung, papan alat bengkel, rumput di tiang elektrik dan kad stesen radio siap. Baki: sisi sedan kusam, lencana van kosong, tepi lengkung roda lori, bahagian mekanikal motor-150, lampu depan dan belakang.
- Langkah 5 (bermula): cahaya langit dalam rimbunan ketika matahari rendah, dedahan pagi dan petang, pancaran matahari dan kabur laju (komputer sahaja, mati apabila kurang gerakan dihidupkan). Kos pada komputer tidak dapat dikesan.
- Langkah 4, diukur pada Redmi 9 sebenar dengan binaan produksi (2026-12-29):
  - Rupa realistik asal menghabiskan memori semasa memuat: 773 MB tekstur. `tekstur-jimat.ts` menurunkannya kepada 410 MB pada telefon bermemori kecil; permainan kini dimuat dengan sekurang-kurangnya 281 MB bebas.
  - FPS di jalan, waktu malam: kanvas 2x 5 hingga 6, kanvas 1x (`telefonJimat`) 17. Rupa ringan 30.
  - Dengan bayang, pantulan, orang, rumput dan pokok dimatikan dan resolusi 0.15, kanvas 1x masih 31 ms sebingkai; tanpa lukisan 25 ms. Lebih laju memerlukan kurang lukisan dan kurang kerja CPU, bukan resolusi lebih rendah.
  - Rupa ringan belum boleh dibuang. Telefon seperti ini kekal mendapatnya secara automatik.

## Rujukan pemilik

- World Night Ride: Three.js r187 WebGPU. GENG Online: Three.js r186. Kedua-duanya hanya sampai skrin memuat dalam pelayar ujian. Desk Battle: Three.js r170, menu sahaja dilihat. Roost gagal dimuat.
- Humanoit: alat menyunting watak dalam pelayar komputer, kod MIT, mengeluarkan GLB; aset pihak ketiganya berlesen berasingan.
- arXiv 2407.12501 (EmoFace): animasi muka daripada suara, bukan badan atau kenderaan.
- Berpindah ke WebGPU memerlukan shader khas dan pasca-proses ditulis semula; tidak dicadangkan sekarang.
