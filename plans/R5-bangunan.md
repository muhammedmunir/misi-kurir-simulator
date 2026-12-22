# R5: bangunan pusat bandar dan gudang

**Status: siap, menunggu semakan pemilik ([laporan](LAPORAN-R5.md))** · Cabang `r5-bangunan` dari `ui-moden` (`ad898d8`) · Pelaksana: Claude · Semakan: pemilik

Skop asal dalam [R2-dunia-sebenar.md](R2-dunia-sebenar.md). Tiada muat turun baharu: semua bangunan dibina daripada kod dan tekstur Poly Haven (CC0) yang sudah ada.

## Inventori (diukur daripada susun atur sebenar)

| Jenis | Bilangan | Tapak (m) |
|---|---|---|
| Rumah dua tingkat | 118 | 8 × 8 dan 9.9 × 8 |
| Rumah setingkat | 11 | 11.1 × 11.1 |
| Kedai dua dan tiga tingkat | 34 | 6.9 × 7.3 hingga 8.5 |
| Bangunan tengah lot | 23 | 6.6 hingga 10.6, tinggi 7 hingga 42.7 |
| Alamat (kecuali kilang) | 8 | ikut premis |
| Gudang | 1 | 20 × 14 |

## Keputusan

- **Tapak, ketinggian, pelanggar dan alamat tidak berubah.** Kontrak `R5-bangunan.test.ts` membandingkan setiap bangunan dengan kotak pelanggarannya.
- **Kit mengikut jenis, jadi baki bandar turut berubah.** Rumah dan kedai yang sama dipakai di dalam dan di luar 60 m. Membiarkan separuh bandar dengan rupa lama akan kelihatan lebih teruk. R6 menambah watak kawasan, industri dan stesen.
- **Satu bahan, satu lukisan bagi setiap susunan.** Lima tekstur disimpan dalam satu tekstur bertingkat. Shader memilih plaster, genting, zink, konkrit, kayu, kaca atau besi mengikut nombor pada bucu.
- **Tingkap mempunyai bilik.** Shader mengikut sinar pandangan ke dinding belakang, lantai, siling dan langsir. Pada waktu malam kira-kira separuh bilik menyala.
- **Dua tahap.** Barang kecil (jeriji, pasu, kerusi, buah, rak) dilukis dalam 46 m. Geometri dekat dibina satu demi satu apabila pemain menghampiri 80 m.
- **Pelutsinaran** memakai indeks yang sama. Bangunan di antara kamera dan pemain dilukis dengan satu daripada empat piksel, tanpa lukisan tambahan.

## Selesai apabila

1. Kontrak lulus dan ujian lama tidak berubah dalam rupa lama.
2. Lapan tempat dirakam pada siang, petang dan malam, dibaiki sekurang-kurangnya tiga pusingan.
3. Kurier berjalan di hadapan setiap premis tanpa menembusi bahagian bangunan.
4. FPS tidak lebih rendah daripada pakej UI pada kedua-dua GPU, diukur berselang-seli pada masa yang sama.
5. Masa muat tidak lebih lama daripada pakej UI.
