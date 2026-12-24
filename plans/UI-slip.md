# 0.16.0: kotak kuning dan slip penghantaran

**Status: terbit dalam 0.16.0 pada 2026-12-24.** Diluluskan pemilik pada hari yang sama selepas melihat gambar contoh.

Sebab: menu lama (papan hijau lebuh raya, butang ambar, pautan di bawah) sama dengan game lain, https://kgbakarbatu.naimlud.workers.dev/. Arah ini menggantikan papan lebuh raya dalam [UI-moden.md](UI-moden.md) untuk menu dan panel.

## Arah

Bacaan: antara muka simulasi kurier untuk pemain Malaysia di komputer dan telefon, dalam bahasa **barang kurier sebenar**: kotak penghantaran, label, resit dan cop. Dial: ENERGY 3, RHYTHM 2, MOTION 2.

| Keputusan | Sebab |
|---|---|
| Menu ialah sisi kotak kuning, bertulis "MISI KURIR / SAMPAI SELAMAT" | Kotak yang sama ada di belakang kenderaan pemain; tiada game lain mempunyainya |
| Pilihan menu ialah baris pada label putih yang dilekat sedikit senget | Label ialah benda yang kurier pegang setiap hari |
| Warna: kuning `#ffc21a`, kertas `#ffffff`, dakwat `#151515` | Satu aksen. Hitam atas kuning 11.5:1 |
| Biru jaket `#1f49b6` untuk cop sahaja | Dakwat cop sebenar; muncul hanya apabila sesuatu diterima |
| Kod bar menjadi bar muatan | Kemajuan sebenar dibaca daripada benda dalam dunia game |
| Papan hijau untuk arah jalan sahaja | Di situ ia memang papan tanda |
| HUD hitam, tugas semasa pada slip putih | Status tidak bersaing dengan dunia; perkara tentang parsel sentiasa di atas kertas |
| Barlow Condensed 800 untuk tajuk | Huruf cetakan kotak; keluarga yang sama dengan teks lain |
| Gerakan: label dilekat, cop dihentak, resit dicetak | Setiap satu menunjukkan hasil tindakan pemain. `prefers-reduced-motion` mematikannya |

## Langkah

1. Token dan komponen asas: kotak, label, kod bar, cop, butang.
2. Skrin pembuka dan menu utama.
3. Permainan Baru, Tetapan, lobi, Kedudukan, Maklum balas.
4. HUD: status, tugas, gesaan, notis, kawalan sentuh, tutorial.
5. Panel: gudang, telefon di kaunter, stesen, bengkel, serah terima, peta, profil.
6. Resit tamat hari dan cop.
7. Semakan: semua skrin pada 1280×720, 844×390 dan potret; kontras; papan kekunci; suite penuh.

## Peraturan

- Data pada label dan slip mesti sebenar. Tiada nombor hiasan.
- Label nama butang yang diuji kekal sama (lihat kontrak).
- Teks ≥ 4.5:1, sasaran sentuh ≥ 44 px.
