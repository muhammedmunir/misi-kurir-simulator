# Pelan 029: lebih hampir dengan kenyataan, dalam bajet telefon

Arahan pemilik, 29 Disember 2026: sasaran utama ialah telefon, dan rupa realistik perlu lebih hampir dengan kenyataan. Ujian pada telefon sebenar dibuat apabila pemilik bersedia.

## Dapatan

- Muat turun rupa realistik sebelum menu: 27.6 MB pada 0.30.0, 19.6 MB pada binaan 0.31.0. Rupa ringan 3.8 MB pada 0.30.0.
- Pada Poco M8 Pro, menu mengambil 27 hingga 32 saat. Bahagian terbesar ialah kira-kira 71 program shader besar, sekitar 170 ms setiap satu. Bilangannya yang penting, bukan panjangnya.
- Kos setiap bingkai di jalan pada Poco: orang 6.7 hingga 7.1 ms, tanah 4.0 ms, daun 3.5 ms, rumput 2.6 ms. Bangunan dan kenderaan hampir percuma, jadi butiran baharu patut diletakkan di situ.
- Yang paling membezakan gambar permainan daripada foto: permukaan terlalu bersih, jalan kosong, siang kelabu, dan benda yang tidak bersentuh dengan tanah.

## Susunan

1. **Permukaan, siang dan saiz muat turun.** Siap dalam 0.31.0.
2. **Jalan yang dihuni.** Motosikal parkir siap dalam 0.31.0. Barang kaki lima, papan menu berdiri, poster, paip hujan, kabel, kotak meter dan piring satelit siap pada cawangan `realistik-030`, belum terbit. Belum diukur pada Poco.
3. **Menu lebih cepat.** Kurangkan bilangan program shader, terutama bahan yang berbeza hanya pada satu pilihan. **Siap 2026-12-30, belum diukur pada telefon sebenar:** 165 → 104 program; binaan produksi di komputer 12.1 → 9.9 s (dua ukuran setiap satu), dan 26.8 → 21.5 s dengan CPU diperlahankan 4 kali (satu ukuran).
4. **Orang lebih murah.** Lukis orang jauh secara berkumpulan dengan gerakan yang disimpan dalam tekstur. Bajet yang dibebaskan dipakai untuk lebih ramai orang. Menunggu ujian pada telefon sebenar: komputer terlalu laju untuk menunjukkan bezanya.
5. **Hujan dan malam.** Pantulan jalan basah, cahaya kedai pada kaki lima, warna malam. **Siap 2026-12-30, kos pada telefon belum diukur:** lampu jalan menerangi dinding; pantulan jalan basah memanjang; simen dan kaki lima basah turut memantul; hujan dikira dalam shader dan tinggal dalam ruang dunia.
6. **Kemasan model.** Bampar dan tiang van, van kecil, lampu sedan.

Setiap langkah: gambar sebelum dan selepas dari sudut yang sama pada saiz telefon, dan muat turun tidak melebihi 20 MB.
