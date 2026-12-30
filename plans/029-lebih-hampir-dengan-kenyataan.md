# Pelan 029: lebih hampir dengan kenyataan, dalam bajet telefon

Arahan pemilik, 29 Disember 2026: sasaran utama ialah telefon, dan rupa realistik perlu lebih hampir dengan kenyataan. Ujian pada telefon sebenar dibuat apabila pemilik bersedia.

## Dapatan

- Muat turun rupa realistik sebelum menu: 27.6 MB pada 0.30.0, 19.6 MB pada binaan 0.31.0. Rupa ringan 3.8 MB pada 0.30.0.
- Pada Poco M8 Pro, menu mengambil 27 hingga 32 saat. Bahagian terbesar ialah kira-kira 71 program shader besar, sekitar 170 ms setiap satu. Bilangannya yang penting, bukan panjangnya.
- Kos setiap bingkai di jalan pada Poco: orang 6.7 hingga 7.1 ms, tanah 4.0 ms, daun 3.5 ms, rumput 2.6 ms. Bangunan dan kenderaan hampir percuma, jadi butiran baharu patut diletakkan di situ.
- Yang paling membezakan gambar permainan daripada foto: permukaan terlalu bersih, jalan kosong, siang kelabu, dan benda yang tidak bersentuh dengan tanah.

## Susunan

1. **Permukaan, siang dan saiz muat turun.** Siap dalam 0.31.0.
2. **Jalan yang dihuni.** Motosikal parkir siap dalam 0.31.0. Barang kaki lima, papan menu berdiri, poster, paip hujan, kabel, kotak meter dan piring satelit siap dalam 0.32.0.
3. **Menu lebih cepat.** Kurangkan bilangan program shader, terutama bahan yang berbeza hanya pada satu pilihan. **Siap dalam 0.32.0:** 165 → 104 program; binaan produksi di komputer 12.1 → 9.9 s (dua ukuran setiap satu), dan 26.8 → 21.5 s dengan CPU diperlahankan 4 kali (satu ukuran).
4. **Orang lebih murah.** Lukis orang jauh secara berkumpulan dengan gerakan yang disimpan dalam tekstur. Bajet yang dibebaskan dipakai untuk lebih ramai orang. Menunggu ujian pada telefon sebenar: komputer terlalu laju untuk menunjukkan bezanya.
5. **Hujan dan malam.** Pantulan jalan basah, cahaya kedai pada kaki lima, warna malam. **Siap dalam 0.32.0:** lampu jalan menerangi dinding; pantulan jalan basah memanjang; simen dan kaki lima basah turut memantul; hujan dikira dalam shader dan tinggal dalam ruang dunia.
6. **Kemasan model.** Bampar dan tiang van, van kecil, lampu sedan.

Setiap langkah: gambar sebelum dan selepas dari sudut yang sama pada saiz telefon, dan muat turun tidak melebihi 20 MB.

## Ukuran Poco M8 Pro, 2026-12-30

Binaan pengeluaran, kanvas 1702×786, telefon 38–41 °C. Suhu mengubah bacaan 2–4 FPS, jadi 0.31.0 dan 0.32.0 diukur dalam susunan A-B kemudian B-A.

| Keadaan | 0.31.0 | 0.32.0 |
|---|---|---|
| Siang | 37.6 / 33.9 FPS | 34.9 / 36.0 FPS |
| Siang hujan | 35.5 / 33.4 | 32.4 / 34.0 |
| Malam hujan | 38.4 / 36.1 | 38.0 / 37.9 |
| Malam | 39.5 / 38.4 | 37.7 / 37.8 |

- Masa ke menu berubah-ubah: 32–47 s pada 0.31.0 dan 18–36 s pada 0.32.0, bergantung pada suhu dan cache shader pelayar.
- Dengan cache shader dikosongkan: 39.2 s pada 0.32.0, dan 34.6 s serta 36.3 s dengan pagar GPU (`susun-shader.ts`), satu ukuran bagi setiap satu.
- Chrome pada Adreno 810 tiada `KHR_parallel_shader_compile`. 97 program disusun satu demi satu selama 20.6 s; bahan paling ringkas pun kira-kira 210 ms.
- Dalam satu program, pantulan sekitar menyumbang kira-kira 90 ms, lampu titik 55 ms dan bayang 35 ms daripada 335 ms. Tiada satu punca besar.

- FPS di jalan (Kafe Kampung, 42.7 °C) dihadkan oleh CPU: kira-kira 26 ms JavaScript daripada 30 ms sebingkai. Profil: lukisan `three.js` 53% (tetapan bahan dan program 28%), pose orang 8%.
- Dicuba dan dibuang: melangkau matriks dan tekstur tulang bagi orang yang posenya tidak berubah. Ditukar hidup/mati 20 kali dalam satu halaman, 25.9 lawan 26.1 ms, jadi tiada kesan. Sasaran seterusnya ialah bilangan panggilan lukisan dan bahan, bukan tulang.

- Langkah 4 siap untuk 0.33: orang lebih jauh daripada 12 m ialah satu jaring seorang (`public/aset/orang-jauh/semua.glb`, dijana oleh `scripts/bakar-orang-jauh.mjs`), dengan warna pada bucu dan satu bahan dikongsi. Tiga lukisan seorang menjadi satu. Di Kafe Kampung, ditukar lama/baharu 20 kali dalam satu halaman: 30.7 → 34.8 FPS dan 27.7 → 24.4 ms CPU sebingkai. Telefon sahaja memuatkannya (1.1 MB). Jalankan skrip itu semula apabila model `awam-*`, `terima-*` atau `chef-*` berubah.

Pilihan seterusnya bagi masa menu:

1. Satukan bahan biasa yang berbeza satu baris sahaja (kira-kira 10 program, dianggar 2 s).
2. Buka menu selepas shader yang kelihatan di menu siap, dan susun bakinya di belakang menu. Ini mungkin menyentak menu pada kunjungan pertama, dan pemilik mahu skrin pembuka memuat semuanya, jadi ia perlu keputusan pemilik.
