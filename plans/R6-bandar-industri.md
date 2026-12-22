# Pelan R6: kawasan industri, stesen dan pinggir bandar

Status: siap, menunggu semakan pemilik ([laporan](LAPORAN-R6.md)). Cawangan `r6-industri` di atas `r5-bangunan`, sudah dipush.

## Matlamat

Semua bangunan yang masih memakai model kotak lama dalam `?rupa=baharu` diganti dengan kit R5: tiga kilang, Pusat
Industri Timur, stesen minyak, stesen cas, stesen tukar bateri, 12 lot pinggir bandar dan pagar industri.

## Kontrak yang tidak berubah

- Kedudukan, kotak pelanggaran, petak dok, pam dan titik interaksi dibaca daripada data dunia asal.
- Rupa lama di `/` tidak berubah. `src/world`, `src/vehicles`, `src/lib` dan `src/store` tidak disentuh.
- Stesen tidak menambah kotak pelanggaran baharu selain kedai yang sedia ada.

## Kerja

1. `bangunan/industri.ts`: Kilang Papan Jaya (bumbung gigi gergaji, siklon habuk), Gudang Sejuk Timur (panel putih,
   dok bergetah, pemeluwap), Kilang Tekstil Seri Murni (bata, tingkat cahaya, cerobong, menara air), Pusat Industri
   Timur, pagar kawat duri, kontena, forklift dan palet.
2. `bangunan/stesen.ts`: pam, kanopi, kedai serbaneka berisi, pengecas, panel suria dan kabinet lapan slot.
3. `bangunan/kejiranan.ts`: gerai, kedai kampung, surau, taman permainan, padang dan parkir.
4. `bangunan/susun-industri.ts`: susunan daripada data dunia, melalui pelukis R5 yang sama (dua tahap jarak, bayang
   ringan, pudaran). Kedai dan kanopi stesen memudar apabila menghalang pandangan.
5. Perabot pejal: kontena, halaman kilang, serta gol, tiang dan batas daripada R5 kini mempunyai pelanggar.
6. Lampu malam di stesen dan dok kilang dalam kolam lampu yang sama.

Pengedar ialah halaman dalam panel gudang dan tiada tempatnya sendiri di dunia, jadi tiada bangunan dibuat.

## Kriteria siap

1. Kontrak `R6-industri` lulus; ujian lama tidak berubah.
2. Setiap kilang, stesen dan jenis lot dilihat siang, senja dan malam dengan sekurang-kurangnya tiga pusingan baiki.
3. Hantar palet dengan lori, isi minyak, cas dan tukar bateri berjalan dalam rupa baharu.
4. FPS dan masa muat tidak lebih buruk daripada R5 pada kedua-dua GPU.
5. Gate penuh.
