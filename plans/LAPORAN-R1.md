# Laporan R1: satu sudut jalan

2026-12-22 · Cabang `r1-sudut-jalan` · Diterima pemilik 2026-12-22

Buka: `npx vite --config sudut/vite.config.mjs`, kemudian http://localhost:5190/

Kawalan: WASD berjalan, Shift lebih laju, E naik atau turun motor, Space brek, seret tetikus atau jari untuk memusing kamera, roda atau cubit untuk zum.

## Hasil

| Perkara | Sasaran | Diukur |
|---|---|---|
| Kadar bingkai 1920×1080, RTX 3060 Laptop | 60, minimum 45 | berdiri 88.5, berjalan 92, memandu 88.7. Bingkai paling lambat 22 ms |
| Muat turun halaman | ≤ 25 MB | kira-kira 24.6 MB (JS dikira selepas gzip) |
| Sedia dimainkan (setempat) | | 3.5 s |
| Permainan sebenar | tidak disentuh | tiada fail di luar `sudut/` dan `plans/` berubah |
| Ujian | lulus | `npx tsc --noEmit`, Biome bagi `sudut/` (kecuali dua pustaka dalam `vendor/`), 1,308 ujian unit |
| Kawalan | | `node sudut/alat/main.mjs`: kamera, zum, berjalan, naik, memecut, membelok, brek, turun. Tiada ralat halaman |

Knip tidak dapat dijalankan: Windows Application Control menyekat komponen asalnya. Playwright penuh tidak dijalankan kerana permainan tidak disentuh.

## Gambar

- Pusingan pertama: `gambar-r1/pusingan-1-luas.jpg`. Pusingan ketiga: `gambar-r1/pusingan-3-gerai.jpg`.
- Akhir: `akhir-luas`, `akhir-memandu`, `akhir-watak`, `akhir-belakang`, `akhir-bengkel`.
- Jalur gerakan: `jalur-naik` (naik motor) dan `jalur-jalan` (berjalan, kemudian laju).

Gambar pusingan dirakam mengikut sudut yang sedang dibaiki, bukan tiga sudut tetap bagi setiap langkah seperti dalam pelan.

## Apa yang membuat perbezaan

1. Matahari rendah dengan bayang 4096, langit HDR sebagai sumber cahaya, AO dan ACES.
2. Tekstur foto dengan kotoran, plaster terkopek dan lopak yang memantul.
3. Watak imbasan berkadar sebenar dengan animasi rakaman, bukan bentuk yang dijana kod.
4. Adegan kecil yang padat. Bangunan kod kelihatan baik kerana kedalaman sebenar: tingkap, bidai, birai, kaki lima dan barang.

## Yang masih lemah

- Deret kedai jauh (model AI) kelihatan cair jika didekati. Tujuh rumah kedai utama dibina dengan kod dan tahan dilihat dekat.
- Van dan kereta sederhana sahaja; roda kereta yang bergerak tidak berpusing.
- Tiada klip berlari atau menunggang dalam pakej animasi. Kedua-duanya dibina dengan kod dan IK.
- Rumput jauh kelihatan seperti ladang di bawah cahaya emas; tepi hutan ialah gambar rata.
- Belum ada bunyi, misi atau kawalan bergerak untuk telefon. Kamera sahaja menerima sentuhan.
- Diuji pada RTX 3060 sahaja. Telefon dan komputer tanpa GPU kuat akan memerlukan tahap mutu yang lebih rendah.
